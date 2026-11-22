import * as THREE from 'three';
import {
  RestaurantEnvironmentAsset,
  RestaurantEnvironmentPart,
  loadRestaurantEnvironmentAsset,
} from './RestaurantEnvironmentAsset';
import {
  STORY11_CORNER_COUNTERS_DEV,
  STORY11_FLOOR_DRAINS_DEV,
  STORY11_INTERACTIVE_STATIONS,
  STORY11_PLATE_RETURN_SPOT_XZ_DEV,
  STORY11_ROOM_BOUNDS_DEV,
} from './Story11KitchenCourse';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

export interface Story11KitchenVisualOptions {
  /**
   * Optional factory for a decorative corner counter model (floor-level origin). Returning null (or
   * throwing) keeps the procedural box counter. The model is fitted to the box footprint; the
   * factory owns its geometry / materials (they are not disposed by this visual).
   */
  readonly createCornerCounter?: () => THREE.Object3D | null;
}

/** Footprint / height of the procedural corner counter (trim 0.72 wide, top slab ends at 0.80). */
const CORNER_COUNTER_FOOTPRINT = 0.72;
const CORNER_COUNTER_HEIGHT = 0.8;

/**
 * Stylized procedural Three.js room decor for Story 1-1 ("스토리 1-1 · 사시미 주방").
 * Builds checkered kitchen tiles, flat floor drains, corner timber counters, purple clean-plate
 * return pad indicator, north restaurant doorway & awnings, outer dining deck hints, and a very low
 * unobstructive bottom foreground curb. Uses zero external assets, timers, RAFs, or audio.
 */
export class Story11KitchenVisual {
  public readonly root: THREE.Group;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private restaurantAsset: RestaurantEnvironmentAsset | null = null;
  private disposed = false;
  private loadStatus: 'loading' | 'loaded' | 'failed' = 'loading';
  private environmentGroup: THREE.Group | null = null;
  private fallbackFloor: THREE.Mesh | null = null;
  private loadPromise: Promise<RestaurantEnvironmentAsset> | null = null;
  private crateDisplayAssets: LoadedOc2Glb25Asset[] = [];
  private crateDisplayGroup: THREE.Group | null = null;

  private readonly createCornerCounter: (() => THREE.Object3D | null) | null;

  constructor(options: Story11KitchenVisualOptions = {}) {
    this.createCornerCounter = options.createCornerCounter ?? null;
    this.root = new THREE.Group();
    this.root.name = 'Story11KitchenVisual';
    this.buildTileFloor();
    this.buildFloorDrains();
    this.buildCornerCounters();
    this.buildStationGroundingPlinths();
    this.buildPlateReturnIndicator();
    this.buildRestaurantSurround();
    void this.loadCrateDisplaysAsync();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private makeMaterial(
    color: number,
    roughness: number,
    metalness = 0.05,
    emissive = 0x000000,
    emissiveIntensity = 0
  ): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
    });
    this.ownedMaterials.push(mat);
    return mat;
  }

  private makeMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: readonly [number, number, number],
    rot?: readonly [number, number, number],
    receiveShadow = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.proceduralOwned = true;
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) {
      mesh.rotation.set(rot[0], rot[1], rot[2]);
    }
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }

  /** Environment/asset loader 상태 조회. 게임 UI에 기술 상태 노출 없음(내부용). */
  public getEnvironmentLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    return this.loadStatus;
  }

  private async ensureRestaurantEnvironment(): Promise<RestaurantEnvironmentAsset> {
    if (this.restaurantAsset) return this.restaurantAsset;
    if (this.loadPromise) return this.loadPromise;

    const promise = loadRestaurantEnvironmentAsset().catch((err) => {
      // 로드 실패는 caller가 기존 Procedural fallback을 유지하도록 reject
      console.error('[Story11KitchenVisual] Restaurant environment load failed:', err);
      throw err;
    });

    this.loadPromise = promise;

    try {
      return await promise;
    } finally {
      this.loadPromise = null;
    }
  }

  private buildTileFloor(): void {
    const geo = this.trackGeo(new THREE.BoxGeometry(7.8, 0.08, 7.0));
    // Warm traditional Japanese restaurant ceramic tile floor
    const mat = this.makeMaterial(0x8c7e6c, 0.88);
    this.fallbackFloor = this.makeMesh(geo, mat, [0, -0.04, 0], undefined, true);
    this.fallbackFloor.name = 'Story11FallbackFloor';
    this.root.add(this.fallbackFloor);
  }

  private buildFloorDrains(): void {
    // Drain은 Restaurant environment asset의 RST_Drain으로 대체
    // (기존 Procedural 배수구 fallback은 이 함수에서 제거)
    void STORY11_FLOOR_DRAINS_DEV; // drain 좌표는 Restaurant environment asset에 통합됨
  }

  private buildCornerCounters(): void {
    const bodyMat = this.makeMaterial(0x513820, 0.85);
    const topMat = this.makeMaterial(0xf8fafc, 0.35, 0.08);
    const trimMat = this.makeMaterial(0x382312, 0.9);
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.74, 0.68));
    const topGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.7));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.72, 0.1, 0.72));

    for (const c of STORY11_CORNER_COUNTERS_DEV) {
      const model = this.tryCreateCornerCounterModel(c.id, c.x, c.z);
      if (model) {
        this.root.add(model);
        continue;
      }
      this.root.add(
        this.makeMesh(trimGeo, trimMat, [c.x, 0.05, c.z]),
        this.makeMesh(bodyGeo, bodyMat, [c.x, 0.41, c.z]),
        this.makeMesh(topGeo, topMat, [c.x, 0.77, c.z])
      );
    }
  }

  /** Wraps the injected counter model, fitted to the box footprint at the corner; null = box fallback. */
  private tryCreateCornerCounterModel(id: string, x: number, z: number): THREE.Object3D | null {
    if (!this.createCornerCounter) return null;
    let model: THREE.Object3D | null = null;
    try {
      model = this.createCornerCounter();
      if (!model) return null;
      model.position.set(0, 0, 0);
      model.scale.set(1, 1, 1);
      model.rotation.set(0, 0, 0);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      if (box.isEmpty() || size.x < 1e-4 || size.y < 1e-4 || size.z < 1e-4) return null;
      const center = box.getCenter(new THREE.Vector3());
      const sx = CORNER_COUNTER_FOOTPRINT / size.x;
      const sy = CORNER_COUNTER_HEIGHT / size.y;
      const sz = CORNER_COUNTER_FOOTPRINT / size.z;
      const wrapper = new THREE.Group();
      wrapper.name = `Story11CornerCounter_${id}`;
      wrapper.userData.proceduralOwned = false;
      wrapper.position.set(x, 0, z);
      wrapper.scale.set(sx, sy, sz);
      // Centre the model's footprint on the corner and rest its base on the floor.
      model.position.set(-center.x, -box.min.y, -center.z);
      wrapper.add(model);
      wrapper.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      return wrapper;
    } catch {
      model?.removeFromParent();
      return null;
    }
  }

  /**
   * Low grounding pad under each interactive station so the counters read as sitting on the tiled
   * floor instead of floating above it. One shared geometry and material keeps this cheap.
   */
  private buildStationGroundingPlinths(): void {
    const plinthMat = this.makeMaterial(0x3f4a55, 0.92);
    const plinthGeo = this.trackGeo(new THREE.BoxGeometry(0.74, 0.03, 0.74));
    for (const station of STORY11_INTERACTIVE_STATIONS) {
      const pad = this.makeMesh(
        plinthGeo,
        plinthMat,
        [station.position[0], 0.015, station.position[2]],
        undefined,
        true
      );
      pad.name = `Story11StationPlinth_${station.stationId}`;
      this.root.add(pad);
    }
  }

  private buildPlateReturnIndicator(): void {
    const [rx, rz] = STORY11_PLATE_RETURN_SPOT_XZ_DEV;
    const purpleMat = this.makeMaterial(0x7c3aed, 0.45, 0.1, 0x6d28d9, 0.28);
    const discMat = this.makeMaterial(0xdbeafe, 0.4, 0.05);
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.28, 24));
    const discGeo = this.trackGeo(new THREE.CircleGeometry(0.22, 24));

    this.root.add(
      this.makeMesh(discGeo, discMat, [rx, 0.842, rz], [-Math.PI / 2, 0, 0]),
      this.makeMesh(ringGeo, purpleMat, [rx, 0.844, rz], [-Math.PI / 2, 0, 0])
    );
  }

  private buildRestaurantSurround(): void {
    void this.loadRestaurantEnvironmentAsync().catch((err) => {
      if (!this.disposed) this.loadStatus = 'failed';
      console.error('[Story11KitchenVisual] Restaurant environment attach failed:', err);
    });
  }

  private async loadRestaurantEnvironmentAsync(): Promise<void> {
    const asset = await this.ensureRestaurantEnvironment();
    if (this.disposed) {
      asset.dispose();
      return;
    }

    // Restaurant environment instance를 temp group에 완성 후 한 번에 attachment
    const group = new THREE.Group();

    const floorPatch = asset.create(RestaurantEnvironmentPart.floorPatch);
    if (!floorPatch) {
      asset.dispose();
      throw new Error('Missing restaurant floor patch');
    }
    if (floorPatch) {
      const patchSizeX = 2.6;
      const patchSizeZ = 7 / 3;
      const scaleX = 2.6 / 2.64;
      const scaleZ = (7 / 3) / 2.64;
      const scale = new THREE.Vector3(scaleX, 1, scaleZ);
      const { halfX: roomHalfX, halfZ: roomHalfZ } = STORY11_ROOM_BOUNDS_DEV;

      // Extend the existing tilework beneath the two patios and the rear rail.
      for (let ix = -1; ix <= 3; ix += 1) {
        for (let iz = -1; iz < 3; iz += 1) {
          const patch = floorPatch.clone(true);
          const x = -roomHalfX + (ix + 0.5) * patchSizeX;
          const z = -roomHalfZ + (iz + 0.5) * patchSizeZ;
          patch.position.set(x, 0, z);
          patch.scale.copy(scale);
          group.add(patch);
        }
      }
    }

    // Drain 2개
    const drainPos = STORY11_FLOOR_DRAINS_DEV;
    for (const [dx, dz] of drainPos) {
      const drain = asset.create(RestaurantEnvironmentPart.drain);
      if (drain) {
        drain.position.set(dx, 0.004, dz);
        group.add(drain);
      }
    }

    // Dining set 4개
    const diningScale = 0.72;
    // The scaled set extends 0.583u from its center, leaving over 0.8u to the kitchen edge.
    const patioX = STORY11_ROOM_BOUNDS_DEV.halfX + 1.4;
    for (const [tx, tz] of [
      [-patioX, -1.3],
      [-patioX, 1.3],
      [patioX, -1.4],
      [patioX, 1.2],
    ] as const) {
      const diningSet = asset.create(RestaurantEnvironmentPart.diningSet);
      if (diningSet) {
        diningSet.scale.setScalar(diningScale);
        diningSet.position.set(tx, 0, tz);
        group.add(diningSet);
      }
    }

    // 화분 2개 (외부 뒤쪽 x±5.4, z-3.5)
    const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
    if (pot) {
      pot.position.set(5.4, 0, -3.5);
      group.add(pot);
      const pot2 = pot.clone(true);
      pot2.position.set(-5.4, 0, -3.5);
      group.add(pot2);
    }

    // 낮은 난간 (외부 뒤쪽)
    const lowRail = asset.create(RestaurantEnvironmentPart.lowRail);
    if (lowRail) {
      lowRail.position.set(0, 0, -4.6);
      // The GLB rail runs along local X. Leave its depth unscaled.
      lowRail.scale.set(6.2, 1, 1);
      group.add(lowRail);
    }

    this.root.add(group);
    this.environmentGroup = group;
    this.restaurantAsset = asset;
    if (this.fallbackFloor) this.fallbackFloor.visible = false;
    this.loadStatus = 'loaded';
  }

  private async loadCrateDisplaysAsync(): Promise<void> {
    const specs = [
      {
        glbName: 's11-crate-fish-display-v01.glb',
        stationId: 's11_crate_fish',
        position: [-3.4, 0, 0] as const,
        rotY: Math.PI / 2,
      },
      {
        glbName: 's11-crate-shrimp-display-v01.glb',
        stationId: 's11_crate_shrimp',
        position: [3.4, 0, 0] as const,
        rotY: -Math.PI / 2,
      },
    ];
    const loaded = await Promise.all(specs.map((spec) => loadOc2Glb25Asset(spec.glbName)));
    if (this.disposed) {
      for (const asset of loaded) asset?.dispose();
      return;
    }
    const group = new THREE.Group();
    group.name = 'Story11CrateDisplayOverlays';
    for (let i = 0; i < specs.length; i += 1) {
      const asset = loaded[i];
      if (!asset) continue;
      this.crateDisplayAssets.push(asset);
      const spec = specs[i];
      const inst = asset.create();
      if (!inst) continue;
      inst.name = `Story11CrateDisplay_${spec.stationId}`;
      inst.position.set(spec.position[0], 0.002, spec.position[2]);
      inst.rotation.y = spec.rotY;
      inst.scale.set(1, 1, 1);
      group.add(inst);
      this.hideExistingStationVisual(spec.stationId);
      queueMicrotask(() => {
        if (!this.disposed) this.hideExistingStationVisual(spec.stationId);
      });
    }
    if (group.children.length > 0) {
      this.crateDisplayGroup = group;
      this.root.add(group);
    }
  }

  private hideExistingStationVisual(stationId: string): void {
    const existingStation = this.root.parent?.getObjectByName(stationId);
    if (!existingStation) return;
    const existingModel = existingStation.getObjectByName(`${stationId}_model`);
    if (existingModel) existingModel.visible = false;
    existingStation.traverse((node) => {
      if (node.name.startsWith('crate_badge_')) node.visible = false;
    });
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    this.crateDisplayGroup?.removeFromParent();
    this.crateDisplayGroup?.clear();
    this.crateDisplayGroup = null;
    for (const asset of this.crateDisplayAssets) {
      asset.dispose();
    }
    this.crateDisplayAssets.length = 0;

    this.environmentGroup?.removeFromParent();
    this.environmentGroup = null;
    this.root.removeFromParent();

    // Detach instances before releasing library-owned resources.
    if (this.restaurantAsset) {
      this.restaurantAsset.dispose();
      this.restaurantAsset = null;
    }

    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
  }
}
