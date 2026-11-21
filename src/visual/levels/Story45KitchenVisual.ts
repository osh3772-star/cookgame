import * as THREE from 'three';
import type { Kitchen34AssetLibrary } from '../fx/Kitchen34AssetLibrary';
import type { Kitchen34StationPlacement } from '../kitchen/Kitchen34InteractiveScene';
import {
  loadRestaurantEnvironmentAsset,
  RestaurantEnvironmentPart,
  type RestaurantEnvironmentAsset
} from './RestaurantEnvironmentAsset';
import {
  STORY45_FLOOR_RECTS_DEV,
  STORY45_GRID_STEP_DEV,
  STORY45_MOVEMENT_BOUNDS_DEV,
  STORY45_ROOM_BOUNDS_DEV,
  STORY45_SPAWN_POSES_DEV,
  STORY45_STATIONS_DEV,
  STORY45_SURFACE_IDS,
  STORY45_WALL_COLLISION_BOXES_DEV
} from './Story45KitchenCourse';
import {
  loadStory45NeonSignAsset,
  type Story45NeonSignAsset
} from './Story45NeonSignAssetLoader';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

export type Story45EnvLoadStatus = 'loading' | 'loaded' | 'failed' | 'disposed' | 'disabled';
export type Story45NeonSignLoadStatus = Story45EnvLoadStatus;

export interface Story45KitchenVisualOptions {
  readonly loadEnvironmentGlb?: boolean;
  /** Load `story45-sushi-neon.glb` and place it on the north and east walls. */
  readonly loadNeonSignGlb?: boolean;
  readonly neonSignUrl?: string;
  readonly stationLibrary?: Kitchen34AssetLibrary | null;
}

export interface Story45NeonSignPlacementDev {
  readonly id: 'north' | 'east';
  /** Course-local Three.js position of the sign root (bottom-back centre of the housing). */
  readonly position: readonly [number, number, number];
  /** Yaw so the glyph face (+Z in the GLB) faces into the room. */
  readonly rotationYRad: number;
}

/**
 * Fubuki `STORY45_SIGN_PLACEMENT.md` / `placement_verification.json` candidates (DEV, Blender
 * check only, not measured from the game). Source: original game frame 02:16
 * (`STORY45_TWO_SIGN_SOURCE.jpg`): north sign centred over the north service wall, east sign on the
 * east wall facing west. The east sign runs off the right edge of that frame, so reusing the same
 * model there is a proposal; its end shape and exact length are unconfirmed.
 * Both backs sit on the room bounds side of the movement bounds (planar clearance 0.0842u).
 */
export const STORY45_NEON_SIGN_PLACEMENTS_DEV: readonly Story45NeonSignPlacementDev[] = [
  { id: 'north', position: [0, 1.55, -4.16], rotationYRad: 0 },
  { id: 'east', position: [6.26, 1.55, 0.55], rotationYRad: -Math.PI / 2 }
];

export interface Story45KitchenVisualState {
  readonly elapsedSeconds: number;
  readonly courseActive: boolean;
}

/**
 * Story 4-5 Sushi kitchen visual anchor & existing-asset coordinator.
 *
 * Reuses only already-shipped assets (`restaurant-environment-v1.glb` via
 * `RestaurantEnvironmentAsset`, plus optional shared `Kitchen34AssetLibrary` equipment) and
 * exposes neutral anchors grounded in `Story45KitchenLayout` / `Story45KitchenCourse` and
 * local stills (`work/references/base-story-4-5-y-97beWSP0Q/preview-1..3.jpg`).
 *
 * Fubuki-delivered Story 4-5 GLBs: `story45-sushi-neon-v02.glb` (bytes unchanged) is loaded once
 * via `Story45NeonSignAssetLoader` and cloned onto the north and east walls
 * (`STORY45_NEON_SIGN_PLACEMENTS_DEV`). Without it nothing replaces the signs (no procedural
 * stand-in).
 *
 * Other bespoke Story 4-5 3D models, GLBs, and replacement hooks are deferred to Fubuki; no
 * procedural box/cylinder kitchen or prop meshes are constructed here, while release-era
 * station fallbacks outside this module remain preserved in the central scene.
 *
 * Compact main-controller usage:
 *   const visual = new Story45KitchenVisual({ stationLibrary });
 *   visual.mount(parentGroup);
 *   visual.setStory45CourseActive(true);
 *   visual.getStationAnchor(stationId);
 *   visual.getStationWorkAnchor(stationId);
 *   visual.update(elapsedSeconds, { courseActive });
 *   visual.dispose();
 */
export class Story45KitchenVisual {
  public readonly root: THREE.Group;
  public readonly environmentGroup: THREE.Group;
  public readonly stationAnchorRoot: THREE.Group;
  public readonly spawnAnchorRoot: THREE.Group;
  public readonly wallMarkerRoot: THREE.Group;
  public readonly neonSignRoot: THREE.Group;

  private readonly stationAnchors = new Map<string, THREE.Group>();
  private readonly stationWorkAnchors = new Map<string, THREE.Group>();
  private readonly spawnAnchors = new Map<string, THREE.Group>();
  private readonly wallMarkers = new Map<string, THREE.Group>();

  private restaurantAsset: RestaurantEnvironmentAsset | null = null;
  private mosaicFloorAsset: LoadedOc2Glb25Asset | null = null;
  private readonly mosaicFloorPatches: THREE.Object3D[] = [];
  private readonly fallbackFloorPatches: THREE.Object3D[] = [];
  private envLoadStatus: Story45EnvLoadStatus;
  private neonSignAsset: Story45NeonSignAsset | null = null;
  private readonly neonSignInstances: THREE.Object3D[] = [];
  private readonly proceduralNeonInstances: THREE.Object3D[] = [];
  private readonly neonSignUrl: string;
  private neonSignLoadStatus: Story45NeonSignLoadStatus;
  private stationLibrary: Kitchen34AssetLibrary | null;
  private currentStations: readonly Kitchen34StationPlacement[] = STORY45_STATIONS_DEV;
  private courseActive = false;
  private disposed = false;

  constructor(options: Story45KitchenVisualOptions = {}) {
    this.root = new THREE.Group();
    this.root.name = 'Story45KitchenVisual';

    this.environmentGroup = new THREE.Group();
    this.environmentGroup.name = STORY45_SURFACE_IDS.mainFloor;

    this.stationAnchorRoot = new THREE.Group();
    this.stationAnchorRoot.name = 'Story45StationAnchors';

    this.spawnAnchorRoot = new THREE.Group();
    this.spawnAnchorRoot.name = 'Story45SpawnAnchors';

    this.wallMarkerRoot = new THREE.Group();
    this.wallMarkerRoot.name = 'Story45WallMarkers';

    this.neonSignRoot = new THREE.Group();
    this.neonSignRoot.name = 'Story45NeonSigns';

    this.stationLibrary = options.stationLibrary ?? null;
    this.neonSignUrl = options.neonSignUrl ?? '/assets/sets/map-tools-v0.1/story45-sushi-neon.glb';

    this.buildSpawnAnchors();
    this.buildWallMarkers();
    this.buildProceduralNeonSigns();
    this.mountStations(STORY45_STATIONS_DEV);

    this.root.add(
      this.environmentGroup,
      this.wallMarkerRoot,
      this.neonSignRoot,
      this.spawnAnchorRoot,
      this.stationAnchorRoot
    );

    if (options.loadEnvironmentGlb === false) {
      this.envLoadStatus = 'disabled';
    } else {
      this.envLoadStatus = 'loading';
      void this.loadRestaurantEnvironmentAsync();
      void this.loadMosaicFloorAsync();
    }

    if (options.loadNeonSignGlb === false) {
      this.neonSignLoadStatus = 'disabled';
    } else {
      this.neonSignLoadStatus = 'loading';
      void this.loadNeonSignsAsync();
    }
  }

  public mount(parent: THREE.Object3D): void {
    if (this.disposed) return;
    parent.add(this.root);
  }

  public activate(active = true): void {
    if (this.disposed) return;
    this.courseActive = active;
    this.root.visible = active;
  }

  public setStory45CourseActive(active: boolean): void {
    this.activate(active);
  }

  public isCourseActive(): boolean {
    return this.courseActive;
  }

  public getEnvironmentLoadStatus(): Story45EnvLoadStatus {
    return this.envLoadStatus;
  }

  public getNeonSignLoadStatus(): Story45NeonSignLoadStatus {
    return this.neonSignLoadStatus;
  }

  /** Placed sign instance (`north` / `east`) once the GLB has loaded, else procedural fallback sign. */
  public getNeonSign(id: Story45NeonSignPlacementDev['id']): THREE.Object3D | null {
    return (
      this.neonSignRoot.getObjectByName(`s45_neon_sign_${id}`) ??
      this.neonSignRoot.getObjectByName(`s45_neon_sign_fallback_${id}`) ??
      null
    );
  }

  /** Attaches or clears an externally owned shared `Kitchen34AssetLibrary`. */
  public attachStationLibrary(library: Kitchen34AssetLibrary | null): void {
    if (this.disposed) return;
    this.stationLibrary = library;
    this.mountStations(this.currentStations);
  }

  /** Creates neutral per-station anchors and optional shared GLB station equipment. */
  public mountStations(stations: readonly Kitchen34StationPlacement[] = STORY45_STATIONS_DEV): void {
    if (this.disposed) return;
    this.currentStations = stations;

    for (const anchor of this.stationAnchors.values()) {
      anchor.removeFromParent();
      anchor.clear();
    }
    this.stationAnchors.clear();
    this.stationWorkAnchors.clear();

    const boundsBox = new THREE.Box3();
    const boundsSize = new THREE.Vector3();

    for (const spec of stations) {
      const anchor = new THREE.Group();
      anchor.name = spec.stationId;
      anchor.userData.stationId = spec.stationId;
      anchor.userData.labelKo = spec.labelKo;
      anchor.userData.simKind = spec.simKind;
      anchor.userData.equipmentKey = spec.equipmentKey;
      anchor.userData.rotationY = spec.rotationY ?? 0;
      anchor.userData.workPoint = [...spec.workPoint];
      if (spec.defaultCrateIngredientId) {
        anchor.userData.defaultCrateIngredientId = spec.defaultCrateIngredientId;
      }
      if (spec.initialContainer) {
        anchor.userData.initialContainer = { ...spec.initialContainer };
      }
      anchor.position.set(spec.position[0], spec.position[1], spec.position[2]);

      if (this.stationLibrary && spec.equipmentKey !== 'dlc_appliance') {
        try {
          const model = this.stationLibrary.createEquipment(spec.equipmentKey);
          const modelWrap = new THREE.Group();
          modelWrap.name = `${spec.stationId}_model`;
          if (spec.rotationY) modelWrap.rotation.y = spec.rotationY;

          boundsBox.setFromObject(model).getSize(boundsSize);
          if (boundsSize.x > 0.05 && boundsSize.z > 0.05) {
            const maxSpan = Math.max(boundsSize.x, boundsSize.z);
            if (maxSpan > STORY45_GRID_STEP_DEV) {
              const scaleXZ = STORY45_GRID_STEP_DEV / maxSpan;
              modelWrap.scale.set(scaleXZ, 1, scaleXZ);
            }
          }
          modelWrap.add(model);
          anchor.add(modelWrap);
        } catch {
          // Leave neutral anchor bare when shared root is absent; central scene owns fallbacks.
        }
      }

      const workAnchor = new THREE.Group();
      workAnchor.name = `fx_anchor_${spec.stationId}`;
      workAnchor.position.set(0, spec.workPoint[1] - spec.position[1], 0);
      anchor.add(workAnchor);

      this.stationAnchorRoot.add(anchor);
      this.stationAnchors.set(spec.stationId, anchor);
      this.stationWorkAnchors.set(spec.stationId, workAnchor);
    }
  }

  public getStationAnchor(stationId: string): THREE.Group | null {
    return this.stationAnchors.get(stationId) ?? null;
  }

  public getStationWorkAnchor(stationId: string): THREE.Group | null {
    return this.stationWorkAnchors.get(stationId) ?? null;
  }

  public getSpawnAnchor(spawnId: string): THREE.Group | null {
    return this.spawnAnchors.get(spawnId) ?? null;
  }

  public getWallMarker(wallId: string): THREE.Group | null {
    return this.wallMarkers.get(wallId) ?? null;
  }

  public update(elapsedSeconds: number, state?: Partial<Story45KitchenVisualState>): void {
    if (this.disposed) return;
    void elapsedSeconds;
    if (state?.courseActive !== undefined) {
      this.activate(state.courseActive);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.envLoadStatus = 'disposed';
    this.neonSignLoadStatus = 'disposed';

    // Detach the sign clones before releasing the shared sign resources (loader rule).
    for (const instance of this.neonSignInstances) {
      instance.removeFromParent();
    }
    this.neonSignInstances.length = 0;
    if (this.neonSignAsset) {
      this.neonSignAsset.dispose();
      this.neonSignAsset = null;
    }

    // Clean up procedural fallback neon instances
    for (const inst of this.proceduralNeonInstances) {
      inst.removeFromParent();
      inst.traverse((n) => {
        if ((n as THREE.Mesh).isMesh) {
          const m = n as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
    }
    this.proceduralNeonInstances.length = 0;
    this.neonSignRoot.clear();

    this.stationAnchors.clear();
    this.stationWorkAnchors.clear();
    this.spawnAnchors.clear();
    this.wallMarkers.clear();
    this.stationLibrary = null;

    this.stationAnchorRoot.clear();
    this.spawnAnchorRoot.clear();
    this.wallMarkerRoot.clear();
    this.environmentGroup.clear();
    this.root.removeFromParent();
    this.root.clear();

    if (this.restaurantAsset) {
      this.restaurantAsset.dispose();
      this.restaurantAsset = null;
    }
    this.mosaicFloorPatches.length = 0;
    this.fallbackFloorPatches.length = 0;
    if (this.mosaicFloorAsset) {
      this.mosaicFloorAsset.dispose();
      this.mosaicFloorAsset = null;
    }
  }

  private buildSpawnAnchors(): void {
    for (const pose of STORY45_SPAWN_POSES_DEV) {
      const marker = new THREE.Group();
      marker.name = pose.spawnId;
      marker.userData.spawnId = pose.spawnId;
      marker.position.set(pose.x, pose.y, pose.z);
      marker.rotation.y = pose.yaw;
      this.spawnAnchors.set(pose.spawnId, marker);
      this.spawnAnchorRoot.add(marker);
    }
  }

  private buildWallMarkers(): void {
    for (const wall of STORY45_WALL_COLLISION_BOXES_DEV) {
      const marker = new THREE.Group();
      marker.name = `story45_wall_marker_${wall.id}`;
      marker.userData.wallId = wall.id;
      marker.userData.boundsXZ = {
        minX: wall.minX,
        maxX: wall.maxX,
        minZ: wall.minZ,
        maxZ: wall.maxZ
      };
      marker.position.set((wall.minX + wall.maxX) / 2, 0, (wall.minZ + wall.maxZ) / 2);
      marker.visible = false;
      this.wallMarkers.set(wall.id, marker);
      this.wallMarkerRoot.add(marker);
    }
  }

  private buildProceduralNeonSigns(): void {
    for (const placement of STORY45_NEON_SIGN_PLACEMENTS_DEV) {
      const signGroup = new THREE.Group();
      signGroup.name = `s45_neon_sign_fallback_${placement.id}`;
      signGroup.userData.story45NeonSign = placement.id;
      signGroup.userData.isProceduralFallback = true;
      signGroup.position.set(placement.position[0], placement.position[1], placement.position[2]);
      signGroup.rotation.y = placement.rotationYRad;

      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.385, 0.14),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 })
      );
      housing.position.set(0, 0.1925, 0.07);

      const neonFace = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.26, 0.04),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#06b6d4',
          emissiveIntensity: 1.4,
          roughness: 0.2
        })
      );
      neonFace.position.set(0, 0.1925, 0.15);

      signGroup.add(housing, neonFace);
      this.proceduralNeonInstances.push(signGroup);
      this.neonSignRoot.add(signGroup);
    }
  }

  private setProceduralNeonVisible(visible: boolean): void {
    for (const inst of this.proceduralNeonInstances) {
      inst.visible = visible;
    }
  }

  private async loadRestaurantEnvironmentAsync(): Promise<void> {
    try {
      const asset = await loadRestaurantEnvironmentAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.restaurantAsset = asset;
      this.mountRestaurantGlbParts(asset);
      this.envLoadStatus = 'loaded';
    } catch {
      if (this.disposed) return;
      this.envLoadStatus = 'failed';
    }
  }

  private async loadMosaicFloorAsync(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s45-lavender-mosaic-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.mosaicFloorAsset = asset;
    // Two recessed lavender mosaic courts inside the stone hall matching reference 4-5 layout.
    const mosaicZones = [
      { id: 'north_court', x: -1.05, z: -1.75, scaleX: 1.82, scaleZ: 1.25 },
      { id: 'south_court', x: 1.05, z: 1.75, scaleX: 1.82, scaleZ: 1.25 }
    ] as const;
    for (const zone of mosaicZones) {
      const tile = asset.create();
      if (!tile) continue;
      tile.name = `s45_lavender_mosaic_${zone.id}`;
      tile.scale.set(zone.scaleX, 1, zone.scaleZ);
      tile.position.set(zone.x, STORY45_FLOOR_RECTS_DEV.mainKitchen.topY + 0.005, zone.z);
      this.mosaicFloorPatches.push(tile);
      this.environmentGroup.add(tile);
    }
  }

  private async loadNeonSignsAsync(): Promise<void> {
    try {
      const asset = await loadStory45NeonSignAsset(this.neonSignUrl);
      if (this.disposed) {
        // Course left before the load finished: release the asset once, attach nothing.
        asset.dispose();
        return;
      }

      for (const placement of STORY45_NEON_SIGN_PLACEMENTS_DEV) {
        const sign = asset.create();
        if (!sign) continue;
        sign.name = `s45_neon_sign_${placement.id}`;
        sign.userData.story45NeonSign = placement.id;
        sign.userData.placementStatus = 'story45_sushi_neon_glb_mounted';
        sign.position.set(placement.position[0], placement.position[1], placement.position[2]);
        sign.rotation.y = placement.rotationYRad;
        this.neonSignInstances.push(sign);
      }
      if (this.neonSignInstances.length === 0) {
        asset.dispose();
        this.setProceduralNeonVisible(true);
        this.neonSignLoadStatus = 'failed';
        return;
      }

      this.setProceduralNeonVisible(false);
      for (const sign of this.neonSignInstances) {
        this.neonSignRoot.add(sign);
      }
      this.neonSignAsset = asset;
      this.neonSignLoadStatus = 'loaded';
    } catch {
      if (this.disposed) return;
      this.neonSignInstances.length = 0;
      this.setProceduralNeonVisible(true);
      this.neonSignLoadStatus = 'failed';
    }
  }

  private mountRestaurantGlbParts(asset: RestaurantEnvironmentAsset): void {
    // 1. Source-backed room floor extent tiled with shipped RST_FloorPatch (y = 0).
    const floor = STORY45_FLOOR_RECTS_DEV.mainKitchen;
    const patchSize = 2.64;
    const cols = 5;
    const rows = 3;
    const scaleX = floor.width / (cols * patchSize);
    const scaleZ = floor.depth / (rows * patchSize);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const patch = asset.create(RestaurantEnvironmentPart.floorPatch);
        if (!patch) continue;
        patch.name = `s45_floor_patch_${r}_${c}`;
        patch.scale.set(scaleX, 1, scaleZ);
        patch.position.set(
          floor.minX + (c + 0.5) * (floor.width / cols),
          floor.topY,
          floor.minZ + (r + 0.5) * (floor.depth / rows)
        );
        this.fallbackFloorPatches.push(patch);
        this.environmentGroup.add(patch);
      }
    }

    // 2. Existing RST_BambooPot placed at the four perimeter corners observed in preview-1..3.jpg,
    // The scaled foliage extends up to 0.173u from its center along X.
    const cornerX = STORY45_ROOM_BOUNDS_DEV.maxX + 0.4;
    const cornerZ = STORY45_MOVEMENT_BOUNDS_DEV.maxZ - 0.55;
    for (const [label, px, pz] of [
      ['nw', -cornerX, -cornerZ],
      ['ne', cornerX, -cornerZ],
      ['sw', -cornerX, cornerZ],
      ['se', cornerX, cornerZ]
    ] as const) {
      const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
      if (!pot) continue;
      pot.name = `s45_bamboo_pot_${label}`;
      pot.scale.setScalar(0.55);
      pot.position.set(px, 0, pz);
      this.environmentGroup.add(pot);
    }

    // 3. Existing RST_DiningSet placed at exterior north and SE patio zones visible in
    // preview-1..3.jpg, outside STORY45_ROOM_BOUNDS_DEV (unmeasured visual framing).
    for (const [label, tx, tz] of [
      ['north_west', -2.8, STORY45_ROOM_BOUNDS_DEV.minZ - 0.9],
      ['north_east', 2.9, STORY45_ROOM_BOUNDS_DEV.minZ - 0.9],
      ['south_east', STORY45_ROOM_BOUNDS_DEV.maxX + 0.85, 2.4]
    ] as const) {
      const dining = asset.create(RestaurantEnvironmentPart.diningSet);
      if (!dining) continue;
      dining.name = `s45_dining_set_${label}`;
      dining.scale.setScalar(0.78);
      dining.position.set(tx, 0, tz);
      this.environmentGroup.add(dining);
    }
  }
}
