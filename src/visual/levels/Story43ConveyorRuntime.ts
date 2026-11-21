import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ,
  FLOOR_CONVEYOR_CHEF_RADIUS,
  FLOOR_CONVEYOR_ITEM_RADIUS,
  FLOOR_CONVEYOR_MAX_SUBSTEP_DIST,
  FloorConveyorMotion,
  type FloorConveyorChefPose,
  type FloorConveyorFloorItemPose
} from './FloorConveyorMotion';
import {
  STORY43_BELT_SPEED_DEV,
  STORY43_CONVEYOR_SEGMENTS_DEV,
  STORY43_COURSE_ID,
  STORY43_FLOOR_BELTS_DEV,
  STORY43_MOVEMENT_BOUNDS_DEV,
  type Story43ConveyorSegmentDev
} from './Story43KitchenLayout';
import {
  STORY43_COLLISION_BOXES_DEV,
  isStory43CourseWalkable
} from './Story43KitchenCourse';

/** Shipped Story 4-3 conveyor belt tile GLB asset URL. */
export const STORY43_BELT_TILE_GLB_URL = '/assets/sets/map-tools-v0.1/story43-belt-tile.glb';

/** Contract root node name in story43-belt-tile.glb. */
export const STORY43_BELT_TILE_ROOT_NAME = 'S43_BeltTile';

/**
 * Measured overall AABB for story43-belt-tile.glb in authored coordinates.
 * A 0.694m x 0.146m x 0.694m square conveyor belt tile with chevrons pointing along +X.
 */
export const STORY43_BELT_TILE_AABB = {
  min: [-0.347, -0.143, -0.347] as const,
  max: [0.347, 0.003, 0.347] as const,
  dimensions: [0.694, 0.146, 0.694] as const,
  tileSize: 0.7 as const
} as const;

export interface Story43BeltTilePlacement {
  readonly beltId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly index: number;
}

/**
 * Computes the 44 conveyor tile placements along the 4 segments (north, east, south, west),
 * aligning tile yaw with each segment's transport direction:
 * - North (moving east / +X): yaw = 0
 * - East (moving south / +Z): yaw = -Math.PI / 2
 * - South (moving west / -X): yaw = Math.PI
 * - West (moving north / -Z): yaw = Math.PI / 2
 */
export function computeStory43BeltTilePlacements(): readonly Story43BeltTilePlacement[] {
  const placements: Story43BeltTilePlacement[] = [];
  const tileSize = 0.7;
  const tileY = 0.01;

  // 1. North crossing: minX -5.6, maxX 5.6 (width 11.2m -> 16 tiles), Z center = -2.45, moving +X (yaw = 0)
  for (let i = 0; i < 16; i++) {
    const x = -5.6 + (i + 0.5) * tileSize;
    placements.push({ beltId: 's43_belt_north', x, y: tileY, z: -2.45, yaw: 0, index: i });
  }

  // 2. East return: X center = 5.95, minZ -2.1, maxZ 2.1 (depth 4.2m -> 6 tiles), moving +Z (yaw = -Math.PI / 2)
  for (let i = 0; i < 6; i++) {
    const z = -2.1 + (i + 0.5) * tileSize;
    placements.push({ beltId: 's43_belt_east', x: 5.95, y: tileY, z, yaw: -Math.PI / 2, index: i });
  }

  // 3. South crossing: minX -5.6, maxX 5.6 (width 11.2m -> 16 tiles), Z center = 2.45, moving -X (yaw = Math.PI)
  for (let i = 0; i < 16; i++) {
    const x = -5.6 + (i + 0.5) * tileSize;
    placements.push({ beltId: 's43_belt_south', x, y: tileY, z: 2.45, yaw: Math.PI, index: i });
  }

  // 4. West return: X center = -5.95, minZ -2.1, maxZ 2.1 (depth 4.2m -> 6 tiles), moving -Z (yaw = Math.PI / 2)
  for (let i = 0; i < 6; i++) {
    const z = -2.1 + (i + 0.5) * tileSize;
    placements.push({ beltId: 's43_belt_west', x: -5.95, y: tileY, z, yaw: Math.PI / 2, index: i });
  }

  return placements;
}

export type Story43ConveyorChefPose = FloorConveyorChefPose;
export type Story43ConveyorFloorItemPose = FloorConveyorFloorItemPose;

export interface Story43ConveyorStepResult {
  readonly elapsedSeconds: number;
  readonly paused: boolean;
  readonly travel: Readonly<Record<string, number>>;
  readonly movedChefs: readonly Story43ConveyorChefPose[];
  readonly movedFloorItems: readonly Story43ConveyorFloorItemPose[];
}

export interface Story43ConveyorRuntimeOptions {
  readonly maxSubstepDist?: number;
  readonly chefRadius?: number;
  readonly otherChefHalfXZ?: number;
  readonly itemRadius?: number;
}

export const STORY43_CONVEYOR_SPEED_DEV = STORY43_BELT_SPEED_DEV;
export const STORY43_CONVEYOR_RUNTIME_SPEED_STATUS_DEV =
  'Unmeasured DEV speed: uses STORY43_BELT_SPEED_DEV from the Story 4-3 course data; retail speed and transport behavior are not verified.' as const;
export const STORY43_CONVEYOR_RUNTIME_STATUS_DEV = 'implemented_dev_unverified' as const;
export const STORY43_CONVEYOR_RUNTIME_CONFIG_DEV = {
  beltCount: STORY43_CONVEYOR_SEGMENTS_DEV.length,
  speedUnitsPerSecondDev: STORY43_CONVEYOR_SPEED_DEV,
  speedStatusDev: STORY43_CONVEYOR_RUNTIME_SPEED_STATUS_DEV,
  maxSubstepDist: FLOOR_CONVEYOR_MAX_SUBSTEP_DIST,
  chefRadius: FLOOR_CONVEYOR_CHEF_RADIUS,
  otherChefHalfXZ: FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ,
  itemRadius: FLOOR_CONVEYOR_ITEM_RADIUS
} as const;

function positiveOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export class Story43ConveyorRuntime {
  private readonly motion: FloorConveyorMotion;
  private readonly chefRadius: number;
  private readonly otherChefHalfXZ: number;
  private readonly itemRadius: number;
  private elapsedClockSeconds = 0;
  private paused = false;

  public constructor(options: Story43ConveyorRuntimeOptions = {}) {
    this.motion = new FloorConveyorMotion(STORY43_FLOOR_BELTS_DEV, {
      maxSubstepDist: options.maxSubstepDist
    });
    this.chefRadius = positiveOr(options.chefRadius, FLOOR_CONVEYOR_CHEF_RADIUS);
    this.otherChefHalfXZ = positiveOr(options.otherChefHalfXZ, FLOOR_CONVEYOR_CHEF_BODY_HALF_XZ);
    this.itemRadius = positiveOr(options.itemRadius, FLOOR_CONVEYOR_ITEM_RADIUS);
  }

  public get courseId(): string {
    return STORY43_COURSE_ID;
  }

  public get elapsedSeconds(): number {
    return this.elapsedClockSeconds;
  }

  public get isPaused(): boolean {
    return this.paused;
  }

  public getBelts(): readonly Story43ConveyorSegmentDev[] {
    return STORY43_CONVEYOR_SEGMENTS_DEV;
  }

  public getColliders(): readonly StaticBoxXZ[] {
    return STORY43_COLLISION_BOXES_DEV;
  }

  public getMovementBounds(): typeof STORY43_MOVEMENT_BOUNDS_DEV {
    return STORY43_MOVEMENT_BOUNDS_DEV;
  }

  public getTravelRecord(): Readonly<Record<string, number>> {
    return this.motion.getTravelRecord();
  }

  public sampleBeltAt(x: number, z: number): Story43ConveyorSegmentDev | null {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    for (const belt of STORY43_CONVEYOR_SEGMENTS_DEV) {
      if (x >= belt.minX && x <= belt.maxX && z >= belt.minZ && z <= belt.maxZ) {
        return belt;
      }
    }
    return null;
  }

  public sampleVelocityAt(x: number, z: number): { readonly velocityX: number; readonly velocityZ: number } | null {
    const belt = this.sampleBeltAt(x, z);
    return belt ? { velocityX: belt.velocityX, velocityZ: belt.velocityZ } : null;
  }

  public isWalkable(x: number, z: number): boolean {
    return isStory43CourseWalkable(x, z);
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused === true;
  }

  public reset(): void {
    this.motion.reset();
    this.elapsedClockSeconds = 0;
    this.paused = false;
  }

  public step(
    dtSec: number,
    chefs: readonly Story43ConveyorChefPose[],
    floorItems: readonly Story43ConveyorFloorItemPose[] = []
  ): Story43ConveyorStepResult {
    if (this.paused || !Number.isFinite(dtSec) || dtSec <= 0) {
      return {
        elapsedSeconds: this.elapsedClockSeconds,
        paused: this.paused,
        travel: this.motion.getTravelRecord(),
        movedChefs: [],
        movedFloorItems: []
      };
    }

    this.elapsedClockSeconds += dtSec;
    const travel = this.motion.advanceTravel(dtSec);
    const chefStep = this.motion.stepChefs(
      chefs,
      dtSec,
      STORY43_COLLISION_BOXES_DEV,
      STORY43_MOVEMENT_BOUNDS_DEV,
      this.chefRadius,
      this.otherChefHalfXZ
    );
    const movedFloorItems = this.motion.stepFloorItems(
      floorItems,
      dtSec,
      STORY43_COLLISION_BOXES_DEV,
      STORY43_MOVEMENT_BOUNDS_DEV,
      this.itemRadius
    );

    return {
      elapsedSeconds: this.elapsedClockSeconds,
      paused: false,
      travel,
      movedChefs: chefStep.movedPoses,
      movedFloorItems
    };
  }

  private visualManager: Story43BeltVisualManager | null = null;

  /**
   * Attaches or returns the Story43BeltVisualManager managing the 44 conveyor belt tile meshes.
   * If parent is supplied, adds the visual group to the scene hierarchy.
   */
  public attachBeltVisuals(parent?: THREE.Group): Story43BeltVisualManager {
    if (!this.visualManager) {
      this.visualManager = new Story43BeltVisualManager(parent);
    } else if (parent && this.visualManager.group.parent !== parent) {
      parent.add(this.visualManager.group);
    }
    return this.visualManager;
  }

  public getVisualManager(): Story43BeltVisualManager | null {
    return this.visualManager;
  }

  public dispose(): void {
    this.visualManager?.dispose();
    this.visualManager = null;
  }
}

/**
 * Manages 44 conveyor belt tile instances across Story 4-3's four belt segments.
 * Loads story43-belt-tile.glb asynchronously with automatic procedural fallback,
 * orientation alignment (yaw matching transport direction), and resource cleanup.
 */
export class Story43BeltVisualManager {
  public readonly group = new THREE.Group();
  private readonly proceduralFallbackGroup = new THREE.Group();
  private readonly glbInstances: THREE.Group[] = [];
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private loadedGltfScene: THREE.Group | null = null;
  private isLoaded = false;
  private disposed = false;

  constructor(parent?: THREE.Group) {
    this.group.name = 'Story43BeltVisualGroup';
    this.proceduralFallbackGroup.name = 'Story43BeltProceduralFallback';
    this.group.add(this.proceduralFallbackGroup);
    if (parent) parent.add(this.group);

    this.buildProceduralFallback();
    void this.loadBeltTileGlbAsync();
  }

  public get isGlbLoaded(): boolean {
    return this.isLoaded;
  }

  private buildProceduralFallback(): void {
    const beltMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x1d2c3f,
        roughness: 0.65,
        metalness: 0.25
      })
    );
    const chevronMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf5a623,
        emissive: 0xd48810,
        emissiveIntensity: 0.2,
        roughness: 0.4
      })
    );
    const chevronGeo = this.trackGeometry(new THREE.ConeGeometry(0.12, 0.25, 3));
    const tileGeo = this.trackGeometry(new THREE.BoxGeometry(0.68, 0.04, 0.68));

    const placements = computeStory43BeltTilePlacements();
    for (const p of placements) {
      const tileMesh = new THREE.Mesh(tileGeo, beltMat);
      tileMesh.position.set(p.x, p.y, p.z);
      this.proceduralFallbackGroup.add(tileMesh);

      const marker = new THREE.Mesh(chevronGeo, chevronMat);
      marker.position.set(p.x, p.y + 0.025, p.z);
      marker.rotation.y = p.yaw - Math.PI / 2;
      marker.rotation.x = -Math.PI / 2;
      this.proceduralFallbackGroup.add(marker);
    }
  }

  private async loadBeltTileGlbAsync(): Promise<void> {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(STORY43_BELT_TILE_GLB_URL);
      if (this.disposed) {
        this.disposeObjectTree(gltf.scene);
        return;
      }

      // Detach procedural fallback meshes
      this.proceduralFallbackGroup.removeFromParent();

      // Mount 44 tiles sharing geometries and materials from the cached GLTF scene (zero duplicated GPU buffers)
      const placements = computeStory43BeltTilePlacements();
      for (const p of placements) {
        const clone = gltf.scene.clone(true);
        clone.name = `Story43BeltTile_${p.beltId}_${p.index}`;
        clone.position.set(p.x, p.y, p.z);
        clone.rotation.y = p.yaw;
        this.glbInstances.push(clone);
        this.group.add(clone);
      }

      this.loadedGltfScene = gltf.scene;
      this.isLoaded = true;
    } catch (err) {
      console.warn(
        '[Story43ConveyorRuntime] Failed to load belt tile GLB; retaining procedural fallback.',
        err
      );
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.removeFromParent();
    for (const inst of this.glbInstances) {
      inst.removeFromParent();
    }
    this.glbInstances.length = 0;
    if (this.loadedGltfScene) {
      this.disposeObjectTree(this.loadedGltfScene);
      this.loadedGltfScene = null;
    }
    for (const m of this.ownedMaterials) m.dispose();
    for (const g of this.ownedGeometries) g.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private trackMaterial<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}
