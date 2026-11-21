import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { Story16StageSceneBuilder } from '../Story16StageSceneBuilder';
import { Story16StateEngine } from '../Story16StateEngine';
import {
  STORY16_STATION_GLB_BUNDLE_URLS,
  Story16StationGlbLibrary,
  story16StationFacingYaw,
  type Story16StationGlbBundleId,
  type Story16StationGlbSource
} from '../Story16StationGlbLibrary';
import { getStageLayout } from '../story-1-6-config';
import type {
  Story16StateSnapshot,
  Story16StationKind,
  Story16StationRuntimeState,
  Story16StationSpec
} from '../story-1-6-types';

const ROOT = process.cwd();

/** `/assets/...` URL -> file below `public/` (the same files vite serves in the browser). */
async function loadPublicScene(url: string): Promise<THREE.Object3D> {
  const bytes = fs.readFileSync(path.join(ROOT, 'public', url));
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  return gltf.scene;
}

async function makeLibrary(bundles: readonly Story16StationGlbBundleId[]): Promise<Story16StationGlbLibrary> {
  return Story16StationGlbLibrary.load({ bundles, loadScene: loadPublicScene });
}

function boxOf(object: THREE.Object3D): THREE.Box3 {
  object.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object);
}

function stationOfKind(stage: 'balloon' | 'sushi_restaurant_after_crash', kind: Story16StationKind): Story16StationSpec {
  const station = getStageLayout(stage).stations.find((s) => s.kind === kind);
  if (!station) throw new Error(`no ${kind} station in ${stage}`);
  return station;
}

function namesOf(object: THREE.Object3D): string[] {
  const names: string[] = [];
  object.traverse((node) => {
    names.push(node.name);
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) names.push(mat?.name ?? '');
    }
  });
  return names;
}

describe('station GLB replacement (v1 counter / crate / board + equipment fallbacks)', () => {
  it('the three v1 station GLBs are served from public/assets/astra', () => {
    for (const url of STORY16_STATION_GLB_BUNDLE_URLS.v1) {
      expect(fs.existsSync(path.join(ROOT, 'public', url)), url).toBe(true);
    }
  });

  describe('Story16StationGlbLibrary', () => {
    it('is headless-safe: load() fetches nothing and returns an empty library without a browser', async () => {
      const library = await Story16StationGlbLibrary.load();
      expect(library.getStatus().state).toBe('skipped');
      expect(library.getStatus().rootNames).toEqual([]);
      expect(library.createStationModel('crate')).toBeNull();
      expect(library.createV1StationRoot('anchor_station_crate')).toBeNull();
    });

    it('collects load failures instead of throwing', async () => {
      const library = await Story16StationGlbLibrary.load({
        bundles: ['v1'],
        loadScene: () => Promise.reject(new Error('404'))
      });
      expect(library.getStatus().state).toBe('failed');
      expect(library.getStatus().errors).toHaveLength(3);
      expect(library.createStationModel('counter')).toBeNull();
    });

    it('builds a floor-level, grid-fitting model for every kind except hazard_fire', async () => {
      const library = await makeLibrary(['v1', 'equipment', 'appliances']);
      expect(library.getStatus().state).toBe('loaded');
      const kinds: Story16StationKind[] = [
        'counter',
        'plate_spawn',
        'crate',
        'chopping_board',
        'sink',
        'stove_pot',
        'service_pass',
        'plate_return',
        'trash'
      ];
      for (const kind of kinds) {
        expect(library.hasStation(kind), kind).toBe(true);
        const model = library.createStationModel(kind)!;
        expect(model, kind).not.toBeNull();
        const box = boxOf(model.object);
        const size = box.getSize(new THREE.Vector3());
        // Base on the floor, footprint under the 1.00 station pitch, showcase offset discarded.
        expect(box.min.y, `${kind} base`).toBeGreaterThanOrEqual(-0.001);
        expect(box.min.y, `${kind} base`).toBeLessThan(0.03);
        expect(size.x, `${kind} width`).toBeLessThan(1.0);
        expect(size.z, `${kind} depth`).toBeLessThan(1.0);
        expect(Math.abs((box.min.x + box.max.x) / 2), `${kind} centre x`).toBeLessThan(0.06);
        expect(Math.abs((box.min.z + box.max.z) / 2), `${kind} centre z`).toBeLessThan(0.06);
        // Item surface is at the model top (counter slab 0.80 -> anchor 0.805, crate floor 0.85 ->
        // anchor 0.86: never buried and never floating high).
        expect(model.itemAnchor[1], `${kind} item anchor`).toBeGreaterThan(0.7);
        expect(model.itemAnchor[1], `${kind} item anchor`).toBeLessThanOrEqual(model.topY + 0.05);
        expect(model.topY).toBeCloseTo(box.max.y, 5);
      }
      expect(library.createStationModel('hazard_fire')).toBeNull();
    });

    it('strips the baked plate from counters, keeps the board knife, and has no baked lettuce in crates', async () => {
      const library = await makeLibrary(['v1']);
      for (const kind of ['counter', 'plate_spawn'] as const) {
        const model = library.createStationModel(kind)!;
        expect(model.object.getObjectByName('PlateRest'), kind).toBeUndefined();
        expect(model.topY).toBeLessThan(0.82);
      }
      const board = library.createStationModel('chopping_board')!;
      expect(board.knifeRest?.name).toBe('KnifeRest');
      expect(board.object.getObjectByName('KnifeRest')).toBe(board.knifeRest);
      const crate = library.createStationModel('crate')!;
      expect(namesOf(crate.object).join('|')).not.toMatch(/lettuce/i);
      // The crate floor (0.85) must be under the ingredient icon height.
      expect(crate.topIconY).toBeGreaterThan(0.85);
      expect(crate.topY).toBeGreaterThan(0.9);
    });

    it('mounts the equipment pot on the hob and raises the sink / bar heights above the faucet', async () => {
      const library = await makeLibrary(['equipment']);
      const stove = library.createStationModel('stove_pot')!;
      const pot = stove.object.getObjectByName('pot')!;
      expect(pot).toBeTruthy();
      expect(boxOf(pot).min.y).toBeCloseTo(0.864, 2);
      expect(stove.topY).toBeCloseTo(1.112, 2);
      expect(stove.itemAnchor[1]).toBeGreaterThan(1.05);
      expect(stove.progressBarY).toBeGreaterThan(stove.topY);

      const sink = library.createStationModel('sink')!;
      expect(sink.topY).toBeCloseTo(1.122, 2);
      expect(sink.progressBarY).toBeGreaterThan(sink.topY);
      expect(sink.itemAnchor).toEqual([0, 0.82, 0.036]);
    });

    it('serves independent deep clones that survive library disposal', async () => {
      const library = await makeLibrary(['v1']);
      const a = library.createStationModel('crate')!;
      const b = library.createStationModel('crate')!;
      const geometryOf = (o: THREE.Object3D) => {
        let g: THREE.BufferGeometry | null = null;
        o.traverse((n) => {
          if (!g && (n as THREE.Mesh).isMesh) g = (n as THREE.Mesh).geometry;
        });
        return g;
      };
      expect(geometryOf(a.object)).not.toBe(geometryOf(b.object));
      library.dispose();
      expect(library.createStationModel('crate')).toBeNull();
      expect(boxOf(a.object).isEmpty()).toBe(false);
    });

    it('turns models towards the chef stand point in quarter turns', () => {
      expect(story16StationFacingYaw([0, 0.8, -3.2], [0, -2.35])).toBe(0);
      expect(story16StationFacingYaw([-2.4, 0.8, 2.5], [-2.4, 1.65])).toBe(Math.PI);
      expect(story16StationFacingYaw([-2.4, 0.8, -1.5], [-1.55, -1.5])).toBeCloseTo(Math.PI / 2);
      expect(story16StationFacingYaw([2.5, 0.8, -1.2], [1.65, -1.2])).toBeCloseTo(-Math.PI / 2);
      expect(story16StationFacingYaw([1, 0.8, 1], [1, 1])).toBe(0);
    });
  });

  describe('Story16StageSceneBuilder', () => {
    it('uses the GLB path when a library is provided (v1 only: counters / crates / boards)', async () => {
      const library = await makeLibrary(['v1']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const scene = new THREE.Scene();
      const layout = getStageLayout('balloon');
      builder.syncLayout(layout, scene);

      const glbKinds = new Set<Story16StationKind>(['counter', 'plate_spawn', 'crate', 'chopping_board']);
      const glbCount = layout.stations.filter((s) => glbKinds.has(s.kind)).length;
      const stats = builder.getMountedStationStats();
      expect(glbCount).toBeGreaterThan(0);
      expect(stats.libraryStationCount).toBe(glbCount);
      expect(stats.externalStationCount).toBe(glbCount);
      expect(stats.proceduralFallbackCount).toBe(layout.stations.length - glbCount);

      for (const s of layout.stations) {
        const group = scene.getObjectByName(s.stationId)!;
        expect(group.position.toArray()).toEqual([s.position[0], 0, s.position[2]]);
        expect(group.getObjectByName(`anchor_${s.stationId}`), s.stationId).toBeTruthy();
        const isGlb = glbKinds.has(s.kind);
        expect(!!group.getObjectByName(`${s.stationId}_model`), s.stationId).toBe(isGlb);
      }
      builder.dispose();
    });

    it('uses every GLB (0 procedural fallbacks) when the equipment bundles are loaded too', async () => {
      const library = await makeLibrary(['v1', 'equipment', 'appliances']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const scene = new THREE.Scene();
      for (const stage of ['balloon', 'sushi_restaurant_after_crash'] as const) {
        const layout = getStageLayout(stage);
        builder.syncLayout(layout, scene);
        const stats = builder.getMountedStationStats();
        expect(stats.libraryStationCount, stage).toBe(layout.stations.length);
        expect(stats.proceduralFallbackCount, stage).toBe(0);
      }
      builder.dispose();
    });

    it('falls back to the box stations when no library is provided or it has nothing to offer', async () => {
      const scene = new THREE.Scene();
      const layout = getStageLayout('balloon');

      const plain = new Story16StageSceneBuilder();
      plain.syncLayout(layout, scene);
      expect(plain.getMountedStationStats()).toMatchObject({
        libraryStationCount: 0,
        externalStationCount: 0,
        proceduralFallbackCount: layout.stations.length
      });
      const box = scene.getObjectByName('balloon_chop_top')!.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
      expect(box.geometry).toBeInstanceOf(THREE.BoxGeometry);
      plain.dispose();

      const emptyLibrary = await Story16StationGlbLibrary.load({ bundles: ['v1'], loadScene: () => Promise.reject(new Error('x')) });
      const throwing: Story16StationGlbSource = {
        createStationModel: () => {
          throw new Error('boom');
        },
        overridesExternalStation: () => true
      };
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      try {
        for (const source of [emptyLibrary, throwing]) {
          const builder = new Story16StageSceneBuilder();
          builder.registerStationGlbSource(source);
          builder.syncLayout(layout, new THREE.Scene());
          expect(builder.getMountedStationStats().libraryStationCount).toBe(0);
          expect(builder.getMountedStationStats().proceduralFallbackCount).toBe(layout.stations.length);
          builder.dispose();
        }
        expect(warn).toHaveBeenCalled();
      } finally {
        warn.mockRestore();
      }
    });

    it('rebuilds already-mounted stations when a library is registered later (pack=0 fallback bundles)', async () => {
      const builder = new Story16StageSceneBuilder();
      const scene = new THREE.Scene();
      const layout = getStageLayout('balloon');
      builder.syncLayout(layout, scene);
      expect(builder.getMountedStationStats().libraryStationCount).toBe(0);

      const library = await makeLibrary(['v1', 'equipment', 'appliances']);
      builder.registerStationGlbSource(library, layout, scene);
      const stats = builder.getMountedStationStats();
      expect(stats.libraryStationCount).toBe(layout.stations.length);
      expect(stats.proceduralFallbackCount).toBe(0);
      builder.dispose();
    });

    it('lets the library win over stage-pack nodes only for crate / board / counter kinds', async () => {
      const library = await makeLibrary(['v1', 'equipment', 'appliances']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const packRoot = new THREE.Group();
      for (const id of ['balloon_chop_top', 'balloon_service_pass', 'balloon_crate_lettuce', 'balloon_sink']) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
        mesh.name = id;
        packRoot.add(mesh);
      }
      const layout = getStageLayout('balloon');
      const scene = new THREE.Scene();
      builder.syncLayout(layout, scene);
      builder.mountExternalStageRoot('balloon', packRoot, layout, scene);

      // A library station wraps an authored `anchor_station_*` GLB root; a pack station is the
      // (renamed) pack node itself, so it carries no such root.
      const isLibraryModel = (id: string): boolean => {
        let found = false;
        scene.getObjectByName(id)!.getObjectByName(`${id}_model`)?.traverse((node) => {
          if (node.name.startsWith('anchor_station_')) found = true;
        });
        return found;
      };
      // Library wins: the pack chop board / crate are replaced ...
      expect(isLibraryModel('balloon_chop_top')).toBe(true);
      expect(isLibraryModel('balloon_crate_lettuce')).toBe(true);
      // ... while the pack serving pass / sink stay as they are.
      expect(isLibraryModel('balloon_service_pass')).toBe(false);
      expect(isLibraryModel('balloon_sink')).toBe(false);
      expect(scene.getObjectByName('balloon_service_pass')!.getObjectByName('balloon_service_pass_model')).toBeTruthy();
      expect(scene.getObjectByName('balloon_sink')!.getObjectByName('balloon_sink_model')).toBeTruthy();
      const stats = builder.getMountedStationStats();
      expect(stats.proceduralFallbackCount).toBe(0);
      expect(stats.externalStationCount).toBe(layout.stations.length);
      expect(stats.libraryStationCount).toBe(layout.stations.length - 2);
      builder.dispose();
    });

    it('keeps item anchors, progress bars, crate icons and yaw working on the library stations', async () => {
      const library = await makeLibrary(['v1', 'equipment', 'appliances']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const scene = new THREE.Scene();
      builder.syncLayout(getStageLayout('balloon'), scene);

      // Counter family: item at 0.805 (slab top 0.80), no baked plate, yaw towards the stand point (chef north of it).
      const plate = scene.getObjectByName('balloon_plate_south_1')!;
      expect(plate.getObjectByName('anchor_balloon_plate_south_1')!.position.toArray()).toEqual([0, 0.805, 0]);
      expect(plate.getObjectByName('PlateRest')).toBeUndefined();
      expect(plate.getObjectByName('balloon_plate_south_1_model')!.rotation.y).toBeCloseTo(Math.PI);

      // Crate: ingredient icon rests on the crate floor (0.85) instead of being buried at 0.81.
      const crate = scene.getObjectByName('balloon_crate_tomato')!;
      const icon = crate.getObjectByName('story16_item_tomato_whole')!;
      expect(icon.position.y).toBeGreaterThan(0.85);
      expect(crate.getObjectByName('balloon_crate_tomato_model')!.rotation.y).toBeCloseTo(-Math.PI / 2);

      // Sink: the dirty-plate anchor follows the basin (z +0.036 rotated by the 180 degree yaw).
      const sinkAnchor = scene.getObjectByName('balloon_sink')!.getObjectByName('anchor_balloon_sink')!;
      expect(sinkAnchor.position.x).toBeCloseTo(0);
      expect(sinkAnchor.position.y).toBeCloseTo(0.82);
      expect(sinkAnchor.position.z).toBeCloseTo(-0.036);

      // Progress bars sit above the model tops.
      const sinkBar = scene.getObjectByName('balloon_sink')!.children.find(
        (c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).geometry instanceof THREE.BoxGeometry
      )!;
      expect(sinkBar.position.y).toBeGreaterThanOrEqual(1.25);
      builder.syncLayout(getStageLayout('sushi_restaurant_after_crash'), scene);
      const stoveSpec = stationOfKind('sushi_restaurant_after_crash', 'stove_pot');
      const stove = scene.getObjectByName(stoveSpec.stationId)!;
      expect(stove.getObjectByName('pot')).toBeTruthy();
      expect(stove.getObjectByName(`anchor_${stoveSpec.stationId}`)!.position.y).toBeGreaterThan(1.05);
      builder.dispose();
    });

    it('hides the knife lying on a board only while that board is being chopped', async () => {
      const library = await makeLibrary(['v1']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const scene = new THREE.Scene();
      const layout = getStageLayout('balloon');
      builder.syncLayout(layout, scene);
      const snapshot = new Story16StateEngine().getSnapshot();

      const board = stationOfKind('balloon', 'chopping_board');
      const knife = scene.getObjectByName(board.stationId)!.getObjectByName('KnifeRest')!;
      expect(knife).toBeTruthy();
      builder.syncDynamicState(snapshot, board, 0.016, false);
      expect(knife.visible).toBe(true);
      builder.syncDynamicState(snapshot, board, 0.016, true);
      expect(knife.visible).toBe(false);
      builder.syncDynamicState(snapshot, null, 0.016, true);
      expect(knife.visible).toBe(true);
      builder.dispose();
    });

    it('also hides the board knife whenever the board holds an item', async () => {
      const library = await makeLibrary(['v1']);
      const builder = new Story16StageSceneBuilder();
      builder.registerStationGlbSource(library);
      const scene = new THREE.Scene();
      builder.syncLayout(getStageLayout('balloon'), scene);
      const snapshot = new Story16StateEngine().getSnapshot();

      const board = stationOfKind('balloon', 'chopping_board');
      const knife = scene.getObjectByName(board.stationId)!.getObjectByName('KnifeRest')!;
      const withItem = (item: Story16StationRuntimeState['itemOnSurface']): Story16StateSnapshot => ({
        ...snapshot,
        stations: snapshot.stations.map((s) =>
          s.stationId === board.stationId ? { ...s, itemOnSurface: item } : s
        )
      });

      expect(snapshot.stations.some((s) => s.stationId === board.stationId)).toBe(true);
      builder.syncDynamicState(withItem({ kind: 'raw', ingredient: 'tomato_whole', chopCount: 0 }), null, 0.016, false);
      expect(knife.visible).toBe(false);
      builder.syncDynamicState(withItem(null), null, 0.016, false);
      expect(knife.visible).toBe(true);
      builder.dispose();
    });
  });
});
