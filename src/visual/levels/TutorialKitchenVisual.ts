/**
 * Tutorial (Onion King's castle intro kitchen) — course surfaces, warm castle lighting and the
 * already-shipped Blender castle environment.
 *
 * Planar fallback (always built, AGENTS.md: no invented procedural prop models): the warm stone
 * hall floor, the red royal runner along the service lane, and warm point lights for two
 * chandeliers and a west-wall hearth.
 *
 * Shipped GLBs (mounted asynchronously by `ShippedCastleEnvironment`, exported here for the World 6
 * visuals too): `story31-castle-backdrop-v1.glb` as the outer castle hall placed wholly north of
 * `TUTORIAL_ROOM_BOUNDS_DEV`, and `story33-floor-seam-8x4.glb` fitted to the hall floor just under
 * y = 0 (the planar hall plane is hidden only once the stone floor is in; the runner stays on top).
 * If a GLB fails (or there is no browser runtime, e.g. Node tests), the planar fallback stays.
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the hearth / chandelier
 * flicker is driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import { TUTORIAL_FLOOR_RECTS_DEV, TUTORIAL_ROOM_BOUNDS_DEV, type TutorialRectDev } from './TutorialKitchenCourse';
import { loadStory31CastleBackdropAsset, type LoadedStory31CastleBackdropAsset } from './Story31CastleAssetLoader';
import { Story32CastleAssetLoader } from './Story32CastleAssetLoader';
import { Story34CastleAssetLoader } from './Story34CastleAssetLoader';
import { loadStory33StoneFloorAsset, type LoadedStory33StoneFloorAsset } from './Story33StoneFloorAssetLoader';
import type { Story33FloorRectDev } from './Story33KitchenLayout';

// ---------------------------------------------------------------------------------------------
// Shared shipped-environment mount (Tutorial + World 6 visuals)
// ---------------------------------------------------------------------------------------------

/** Already-shipped `/assets/astra/` castle backdrops (each with its existing loader). */
export type ShippedCastleBackdropId =
  | 'story31_castle_backdrop'
  | 'story32_castle_library'
  | 'story34_castle_backdrop';

export type ShippedAssetLoadState = 'skipped' | 'loading' | 'loaded' | 'failed' | 'disposed';

export interface ShippedEnvironmentRect {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ShippedEnvironmentBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ShippedStoneFloorTarget {
  /** Walkable floor rect covered by the stone floor (top just under `floorTopY`). */
  readonly rect: ShippedEnvironmentRect;
  /** Planar fallback meshes hidden once this stone patch is mounted (avoids z-fighting). */
  readonly hides: readonly THREE.Object3D[];
}

export interface ShippedCastleEnvironmentOptions {
  readonly name: string;
  readonly backdrop: ShippedCastleBackdropId;
  /** Course room bounds; the backdrop is placed wholly north of `minZ` (never inside the room). */
  readonly roomBounds: ShippedEnvironmentBounds;
  readonly stoneFloors: readonly ShippedStoneFloorTarget[];
  readonly floorTopY?: number;
}

export interface ShippedCastleEnvironmentStatus {
  readonly backdrop: ShippedCastleBackdropId;
  readonly backdropState: ShippedAssetLoadState;
  /** Translation applied to the authored backdrop (x centred, pushed north of the room). */
  readonly backdropOffset: readonly [number, number, number] | null;
  readonly stoneFloorState: ShippedAssetLoadState;
  readonly stoneFloorPatchCount: number;
  readonly error: string | null;
}

/** Gap between the room's north bound and the backdrop's nearest point. */
export const SHIPPED_BACKDROP_ROOM_MARGIN = 0.25;
/** Stone floor top sits this far under the course floor so thin runner / trim planes stay on top. */
const STONE_FLOOR_SINK = 0.003;

/** GLB loading needs a browser runtime (fetch + DOM image decoding); Node tests keep the fallback. */
function canLoadShippedGlbs(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Mounts one shipped castle backdrop and the shipped stone floor for a course visual.
 *
 * Backdrop safety: the three castle GLBs are material-batched sets that span their own room
 * interior (tables, shelves, counters). They are therefore never placed over this course: after
 * loading, the backdrop's bounding box is measured, centred on x and translated so its whole
 * footprint lies north of `roomBounds.minZ - SHIPPED_BACKDROP_ROOM_MARGIN` (outer castle walls
 * behind the kitchen). Backdrop meshes do not cast shadows into the kitchen.
 *
 * All async work is caught; results arriving after `dispose()` are released immediately.
 */
export class ShippedCastleEnvironment {
  public readonly root = new THREE.Group();
  private readonly options: ShippedCastleEnvironmentOptions;
  private readonly placement = new THREE.Group();
  private backdropState: ShippedAssetLoadState;
  private stoneFloorState: ShippedAssetLoadState;
  private backdropOffset: [number, number, number] | null = null;
  private stoneFloorPatchCount = 0;
  private error: string | null = null;
  private story31Asset: LoadedStory31CastleBackdropAsset | null = null;
  private castleLoader: Story32CastleAssetLoader | Story34CastleAssetLoader | null = null;
  private stoneAsset: LoadedStory33StoneFloorAsset | null = null;
  private disposed = false;

  constructor(options: ShippedCastleEnvironmentOptions) {
    this.options = options;
    this.root.name = options.name;
    this.placement.name = `${options.name}_Backdrop`;
    const live = canLoadShippedGlbs();
    this.backdropState = live ? 'loading' : 'skipped';
    this.stoneFloorState = live && options.stoneFloors.length > 0 ? 'loading' : 'skipped';
    if (!live) return;
    void this.loadBackdrop();
    if (options.stoneFloors.length > 0) void this.loadStoneFloor();
  }

  private async loadBackdrop(): Promise<void> {
    try {
      let content: THREE.Object3D;
      if (this.options.backdrop === 'story31_castle_backdrop') {
        const asset = await loadStory31CastleBackdropAsset();
        if (this.disposed) {
          asset.dispose();
          return;
        }
        this.story31Asset = asset;
        content = asset.backdrop;
      } else {
        const loader =
          this.options.backdrop === 'story32_castle_library'
            ? new Story32CastleAssetLoader()
            : new Story34CastleAssetLoader();
        this.castleLoader = loader;
        const loaded = await loader.load();
        // dispose() already released the loader; it resolves null and frees what it parsed.
        if (this.disposed) return;
        if (!loaded) {
          this.failBackdrop(loader.getLoadError()?.message ?? 'castle backdrop load failed');
          return;
        }
        content = loader.root;
      }
      this.placeBackdrop(content);
    } catch (error) {
      if (!this.disposed) this.failBackdrop(errorMessage(error));
    }
  }

  private placeBackdrop(content: THREE.Object3D): void {
    // Measure in placement-local space (detached), then translate wholly north of the room.
    this.placement.removeFromParent();
    this.placement.position.set(0, 0, 0);
    this.placement.add(content);
    content.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = false;
    });
    this.placement.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.placement);
    if (box.isEmpty()) {
      this.failBackdrop('castle backdrop has no measurable meshes');
      return;
    }
    const dx = -(box.min.x + box.max.x) / 2;
    const dz = this.options.roomBounds.minZ - SHIPPED_BACKDROP_ROOM_MARGIN - box.max.z;
    this.placement.position.set(dx, 0, dz);
    this.placement.updateMatrixWorld(true);
    this.backdropOffset = [dx, 0, dz];
    this.root.add(this.placement);
    this.backdropState = 'loaded';
  }

  private failBackdrop(message: string): void {
    this.backdropState = 'failed';
    this.error = this.error ?? `backdrop: ${message}`;
    this.placement.removeFromParent();
  }

  private async loadStoneFloor(): Promise<void> {
    try {
      const asset = await loadStory33StoneFloorAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.stoneAsset = asset;
      const topY = (this.options.floorTopY ?? 0) - STONE_FLOOR_SINK;
      for (const target of this.options.stoneFloors) {
        const r = target.rect;
        const width = r.maxX - r.minX;
        const depth = r.maxZ - r.minZ;
        if (!(width > 0.05 && depth > 0.05)) continue;
        const mainFloor: Story33FloorRectDev = {
          id: 'main',
          x: (r.minX + r.maxX) / 2,
          y: topY,
          z: (r.minZ + r.maxZ) / 2,
          width,
          depth,
          minX: r.minX,
          maxX: r.maxX,
          minZ: r.minZ,
          maxZ: r.maxZ
        };
        const fitted = asset.createFittedFloor({ mainFloor, ovenAlcoves: [] });
        fitted.name = `${this.options.name}_StoneFloor_${r.id}`;
        this.root.add(fitted);
        this.stoneFloorPatchCount += fitted.children.length;
        for (const plane of target.hides) plane.visible = false;
      }
      this.stoneFloorState = 'loaded';
    } catch (error) {
      if (this.disposed) return;
      this.stoneFloorState = 'failed';
      this.error = this.error ?? `stone floor: ${errorMessage(error)}`;
    }
  }

  public getStatus(): ShippedCastleEnvironmentStatus {
    return {
      backdrop: this.options.backdrop,
      backdropState: this.backdropState,
      backdropOffset: this.backdropOffset,
      stoneFloorState: this.stoneFloorState,
      stoneFloorPatchCount: this.stoneFloorPatchCount,
      error: this.error
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.story31Asset?.dispose();
    this.story31Asset = null;
    this.castleLoader?.dispose();
    this.castleLoader = null;
    this.stoneAsset?.dispose();
    this.stoneAsset = null;
    this.placement.clear();
    this.placement.removeFromParent();
    this.root.clear();
    this.root.removeFromParent();
    this.backdropState = 'disposed';
    this.stoneFloorState = 'disposed';
  }
}

// ---------------------------------------------------------------------------------------------
// Tutorial visual
// ---------------------------------------------------------------------------------------------

const STONE_FLOOR_COLOR = '#b9a283';
const ROYAL_RUNNER_COLOR = '#a3242e';
const CHANDELIER_COLOR = '#ffd59a';
const HEARTH_COLOR = '#ff8a3a';
const CHANDELIER_INTENSITY = 0.9;
const HEARTH_INTENSITY = 0.8;

/** Light anchors (course-local): two chandeliers over the hall, a hearth glow by the west wall. */
const LIGHT_ANCHORS_DEV: readonly {
  readonly id: string;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly position: readonly [number, number, number];
  readonly phase: number;
  readonly flicker: number;
}[] = [
  { id: 'chandelier_west', color: CHANDELIER_COLOR, intensity: CHANDELIER_INTENSITY, distance: 7, position: [-2.8, 2.8, 0], phase: 0, flicker: 0.03 },
  { id: 'chandelier_east', color: CHANDELIER_COLOR, intensity: CHANDELIER_INTENSITY, distance: 7, position: [2.8, 2.8, 0], phase: 1.7, flicker: 0.03 },
  { id: 'hearth_west', color: HEARTH_COLOR, intensity: HEARTH_INTENSITY, distance: 3.5, position: [-5.8, 0.9, 0], phase: 2.9, flicker: 0.12 }
];

export interface TutorialVisualSummary {
  readonly surfaceCount: number;
  readonly lightCount: number;
  readonly disposed: boolean;
}

export class TutorialKitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly lights: {
    readonly light: THREE.PointLight;
    readonly base: number;
    readonly phase: number;
    readonly flicker: number;
  }[] = [];
  private readonly environment: ShippedCastleEnvironment;
  private surfaceCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'TutorialKitchenVisual';

    const hall = this.addSurface(TUTORIAL_FLOOR_RECTS_DEV.hall, this.material(STONE_FLOOR_COLOR, 0.9), 0);
    this.addSurface(TUTORIAL_FLOOR_RECTS_DEV.royalRunner, this.material(ROYAL_RUNNER_COLOR, 0.95), 0.003);

    for (const anchor of LIGHT_ANCHORS_DEV) {
      const light = new THREE.PointLight(anchor.color, anchor.intensity, anchor.distance, 2);
      light.name = `TutorialLight_${anchor.id}`;
      light.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
      light.castShadow = false;
      this.root.add(light);
      this.lights.push({ light, base: anchor.intensity, phase: anchor.phase, flicker: anchor.flicker });
    }

    this.environment = new ShippedCastleEnvironment({
      name: 'TutorialShippedCastle',
      backdrop: 'story31_castle_backdrop',
      roomBounds: TUTORIAL_ROOM_BOUNDS_DEV,
      stoneFloors: [{ rect: TUTORIAL_FLOOR_RECTS_DEV.hall, hides: [hall] }]
    });
    this.root.add(this.environment.root);
    this.update(0);
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: TutorialRectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `TutorialSurface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Deterministic candle / hearth flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const entry of this.lights) {
      const wobble = Math.sin(t * 4.7 + entry.phase) * 0.6 + Math.sin(t * 9.1 + entry.phase * 2) * 0.4;
      entry.light.intensity = entry.base * (1 - entry.flicker + entry.flicker * wobble);
    }
  }

  public getSummary(): TutorialVisualSummary {
    return { surfaceCount: this.surfaceCount, lightCount: this.lights.length, disposed: this.disposed };
  }

  /** Shipped castle backdrop / stone floor mount state (separate from the planar summary). */
  public getEnvironmentStatus(): ShippedCastleEnvironmentStatus {
    return this.environment.getStatus();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.environment.dispose();
    for (const entry of this.lights) entry.light.dispose();
    this.lights.length = 0;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
