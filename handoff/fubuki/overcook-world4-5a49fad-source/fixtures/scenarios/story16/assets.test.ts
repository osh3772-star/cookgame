import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import contract from '../../../ops/domains/W/story-1-6-handoff-contracts.json';
import { Story16StagePack } from '../../../src/visual/fx/Story16StagePack';
import { Story16StageFx } from '../../../src/visual/fx/Story16StageFx';
import { TimelineClock } from '../../../src/visual/timeline/TimelineClock';
import { Story16StageSceneBuilder } from '../../../src/visual/story16/Story16StageSceneBuilder';
import { Story16StateEngine } from '../../../src/visual/story16/Story16StateEngine';
import { adaptExternalStageScene, Story16StageFxDirector } from '../../../src/visual/story16/Story16ExternalAdapter';
import { getStageLayout, STORY_1_6_REQUIRED_PROP_ROOT_IDS } from '../../../src/visual/story16/story-1-6-config';
import type { Story16StageId } from '../../../src/visual/story16/story-1-6-types';

async function load(name: string) {
  const bytes = await readFile('build/submissions/story-1-6/1/' + name + '.glb');
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

const rows = contract.astraE_requiredAssets;
const stages: Story16StageId[] = ['balloon', 'balloon_storm', 'descent', 'sushi_restaurant_after_crash', 'balloon'];

test('GLBs preserve the independent floor-level station mounts, palette, prop pivots and FX origins', async () => {
  const [balloon, restaurant, props] = await Promise.all(['balloon','restaurant','props'].map(load));
  for (const [tree, stations] of [[balloon, rows.balloonStations], [restaurant, rows.restaurantStations]] as const) {
    for (const s of stations) {
      const matches = tree.children.filter(n => n.name === s.stationId);
      expect(matches).toHaveLength(1);
      const [root] = matches;
      expect(root.position.distanceTo(new THREE.Vector3(s.position[0], 0, s.position[2]))).toBeLessThan(1e-5);
      const bounds = new THREE.Box3().setFromObject(root, true);
      expect(bounds.min.y).toBeCloseTo(.005, 3);
      expect(bounds.max.y).toBeGreaterThanOrEqual(s.position[1] - .001);
      expect(root.children.some(n => n instanceof THREE.Mesh && n.geometry.getAttribute('color'))).toBe(true);
    }
  }
  expect(props.children.map(n => n.name).sort()).toEqual([...rows.requiredNewPropRootIds].sort());
  for (const prop of props.children) {
    expect(prop.position.length()).toBe(0);
    expect(new THREE.Box3().setFromObject(prop, true).min.y).toBeCloseTo(0, 2);
  }
  for (const h of contract.astraM_fxHooks) {
    const tree = h.stage === 'sushi_restaurant_after_crash' ? restaurant : balloon;
    expect(tree.getObjectByName(h.fxHookId)!.position.distanceTo(new THREE.Vector3(...h.anchorPosition))).toBeLessThan(1e-5);
  }
});

test('actual W builder replaces every station, keeps item anchors, and releases outgoing backdrops on re-entry', async () => {
  const [balloon, restaurant, props] = await Promise.all(['balloon','restaurant','props'].map(load));
  const pack = new Story16StagePack(balloon, restaurant, props);
  const builder = new Story16StageSceneBuilder();
  const scene = new THREE.Scene();
  const engine = new Story16StateEngine();
  const clock = new TimelineClock();
  const director = new Story16StageFxDirector();
  builder.syncLayout(engine.getActiveLayout(), scene);
  pack.mount({
    engine, clock,
    registerExternalPropPack: root => builder.registerExternalPropPack(root, STORY_1_6_REQUIRED_PROP_ROOT_IDS),
    mountExternalStageScene(group, root) {
      builder.mountExternalStageRoot(group, root, engine.getActiveLayout(), scene);
      return adaptExternalStageScene(root, getStageLayout(group === 'restaurant' ? 'sushi_restaurant_after_crash' : 'balloon'));
    },
    setExternalFxHookHandler: handler => director.setExternalHookHandler(handler)
  });
  let previous: THREE.Object3D | undefined;
  for (const stage of stages) {
    engine.transitionToStage(stage);
    const layout = engine.getActiveLayout();
    builder.syncLayout(layout, scene);
    director.resetStageTransitions();
    const hooks = director.tickStageFx(.016, layout, engine.getSnapshot(), null, builder.getActiveExternalStageRoot());
    expect(hooks.every(h => h.source === 'external_node')).toBe(true);
    const stats = builder.getMountedStationStats();
    expect(stats.externalStationCount).toBe(layout.stations.length);
    expect(stats.proceduralFallbackCount).toBe(0);
    expect(stats.registeredPropIds).toHaveLength(7);
    expect(scene.getObjectByName('stage_floor_' + stage)?.visible).toBe(false);
    const backdrop = scene.getObjectByName('astra_backdrop_' + stage)!;
    expect(backdrop).toBeTruthy();
    const fxNames = backdrop.children.filter(n => n.name.startsWith('fx_')).map(n => n.name);
    expect(fxNames.sort()).toEqual(layout.fxHooks.map(h => h.fxHookId).sort());
    for (const s of layout.stations) {
      const obj = scene.getObjectByName(s.stationId)!;
      expect(obj.position.toArray()).toEqual([s.position[0], 0, s.position[2]]);
      expect(obj.getObjectByName('anchor_' + s.stationId)).toBeTruthy();
    }
    if (previous) expect(previous.parent).toBeNull();
    previous = backdrop;
  }
  builder.dispose();
  expect(previous?.parent).toBeNull();
  pack.dispose();
});

test('seven hook animations advance, seek deterministically and release their layers', async () => {
  const [balloon, restaurant] = await Promise.all(['balloon','restaurant'].map(load));
  const seen = new Set<string>();
  for (const stage of stages.slice(0, 4)) {
    const tree = stage === 'sushi_restaurant_after_crash' ? restaurant : balloon;
    const layout = getStageLayout(stage);
    const fx = new Story16StageFx(tree, layout);
    for (const h of layout.fxHooks) {
      const anchor = tree.getObjectByName(h.fxHookId)!;
      const mesh = anchor.children[0].children[0];
      const pose = (time: number) => {
        fx.sample(time);
        mesh.updateMatrix();
        return mesh.matrix.toArray();
      };
      const a = pose(.21);
      expect(pose(.47)).not.toEqual(a);
      expect(pose(.21)).toEqual(a);
      seen.add(h.fxHookId);
    }
    fx.dispose();
    for (const h of layout.fxHooks) expect(tree.getObjectByName(h.fxHookId)!.children).toHaveLength(0);
  }
  expect([...seen].sort()).toEqual(contract.astraM_fxHooks.map(h => h.fxHookId).sort());
});

