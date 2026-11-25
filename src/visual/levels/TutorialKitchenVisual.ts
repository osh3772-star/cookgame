/**
 * Tutorial (Onion King's castle intro kitchen) — course surfaces, warm castle lighting, grounded
 * courtyard surround, and flush Blender 5.3 royal castle north-wall GLB.
 *
 * Shared `ShippedCastleEnvironment` (also used by World 6 visuals): mounts a flush, width-fitted
 * Blender north-wall GLB right against `roomBounds.minZ` (replacing the old detached full-room
 * Story 3-x shells that floated north across an empty void) plus `story33-floor-seam-8x4.glb`
 * under `y = 0`. Headless Node-safe and cleanly disposable.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TUTORIAL_FLOOR_RECTS_DEV, TUTORIAL_ROOM_BOUNDS_DEV, type TutorialRectDev } from './TutorialKitchenCourse';
import { loadStory33StoneFloorAsset, type LoadedStory33StoneFloorAsset } from './Story33StoneFloorAssetLoader';
import type { Story33FloorRectDev } from './Story33KitchenLayout';
import { fitAndPlaceNorthWallGlb, KitchenRoomFrame, resolveNorthWallGlbUrl } from './KitchenRoomFrame';

// ---------------------------------------------------------------------------------------------
// Shared shipped-environment mount (Tutorial + World 6 visuals)
// ---------------------------------------------------------------------------------------------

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
  readonly rect: ShippedEnvironmentRect;
  readonly hides: readonly THREE.Object3D[];
}

export interface ShippedCastleEnvironmentOptions {
  readonly name: string;
  readonly backdrop: ShippedCastleBackdropId;
  readonly roomBounds: ShippedEnvironmentBounds;
  readonly stoneFloors: readonly ShippedStoneFloorTarget[];
  readonly floorTopY?: number;
  readonly hasSideWalls?: boolean;
}

export interface ShippedCastleEnvironmentStatus {
  readonly backdrop: ShippedCastleBackdropId;
  readonly backdropState: ShippedAssetLoadState;
  readonly backdropOffset: readonly [number, number, number] | null;
  readonly stoneFloorState: ShippedAssetLoadState;
  readonly stoneFloorPatchCount: number;
  readonly error: string | null;
}

export const SHIPPED_BACKDROP_ROOM_MARGIN = 0.02;
const STONE_FLOOR_SINK = 0.003;

function canLoadShippedGlbs(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function disposeGlbSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of list) {
      if (m) materials.add(m);
    }
  });
  for (const m of materials) m.dispose();
  for (const g of geometries) g.dispose();
}

export class ShippedCastleEnvironment {
  public readonly root = new THREE.Group();
  private readonly options: ShippedCastleEnvironmentOptions;
  private readonly placement = new THREE.Group();
  private readonly roomFrame: KitchenRoomFrame;
  private backdropState: ShippedAssetLoadState;
  private stoneFloorState: ShippedAssetLoadState;
  private backdropOffset: [number, number, number] | null = null;
  private stoneFloorPatchCount = 0;
  private error: string | null = null;
  private mountedNorthWall: THREE.Object3D | null = null;
  private stoneAsset: LoadedStory33StoneFloorAsset | null = null;
  private disposed = false;

  constructor(options: ShippedCastleEnvironmentOptions) {
    this.options = options;
    this.root.name = options.name;
    this.placement.name = `${options.name}_Backdrop`;

    const isTutorial = /tutorial/i.test(options.name);
    const theme = isTutorial ? 'royal_castle' : 'dark_fortress';
    const glbUrl = resolveNorthWallGlbUrl(theme);

    // Grounded outer stone courtyard + procedural perimeter walls (flush on all sides, no dark void).
    // RoomFrame provides walls/apron immediately but does NOT mount the detailed north-wall GLB
    // (includeNorthWallGlb: false) — ShippedCastleEnvironment loads it itself for status reporting,
    // and hides the procedural north fallback wall only once its own GLB has mounted (see placeBackdrop).
    this.roomFrame = new KitchenRoomFrame({
      name: `${options.name}_Frame`,
      theme,
      roomBounds: options.roomBounds,
      floorTopY: options.floorTopY ?? 0,
      includeNorthWallGlb: false,
      includeOuterApron: true,
      includeSideWalls: options.hasSideWalls !== false,
    });
    this.root.add(this.roomFrame.root);

    const live = canLoadShippedGlbs();
    this.backdropState = live ? 'loading' : 'skipped';
    this.stoneFloorState = live && options.stoneFloors.length > 0 ? 'loading' : 'skipped';
    if (!live) return;
    void this.loadBackdrop(glbUrl);
    if (options.stoneFloors.length > 0) void this.loadStoneFloor();
  }

  private async loadBackdrop(url: string): Promise<void> {
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      if (this.disposed) {
        disposeGlbSubtree(gltf.scene);
        return;
      }
      this.mountedNorthWall = gltf.scene;
      this.placeBackdrop(gltf.scene);
    } catch (error) {
      if (!this.disposed) this.failBackdrop(errorMessage(error));
    }
  }

  private placeBackdrop(content: THREE.Object3D): void {
    this.placement.removeFromParent();
    this.placement.position.set(0, 0, 0);
    this.placement.add(content);
    const [dx, dy, dz] = fitAndPlaceNorthWallGlb(
      content,
      this.options.roomBounds,
      this.options.floorTopY ?? 0
    );
    this.placement.updateMatrixWorld(true);
    this.backdropOffset = [dx, dy, dz];
    this.roomFrame.hideNorthFallback();
    this.root.add(this.placement);
    this.backdropState = 'loaded';
    this.roomFrame.hideNorthFallback();
  }

  private failBackdrop(message: string): void {
    this.backdropState = 'failed';
    this.error = this.error ?? `backdrop: ${message}`;
    // The procedural north fallback wall stays visible — a plain wall beats an empty north side.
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
    this.roomFrame.dispose();
    if (this.mountedNorthWall) {
      this.mountedNorthWall.removeFromParent();
      disposeGlbSubtree(this.mountedNorthWall);
      this.mountedNorthWall = null;
    }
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
