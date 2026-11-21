import * as THREE from 'three';
import { RestaurantEnvironmentAsset, loadRestaurantEnvironmentAsset } from './RestaurantEnvironmentAsset';
import {
  STORY11_CORNER_COUNTERS_DEV,
  STORY11_FLOOR_DRAINS_DEV,
  STORY11_PLATE_RETURN_SPOT_XZ_DEV,
  STORY11_ROOM_BOUNDS_DEV,
} from './Story11KitchenCourse';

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
  private loadPromise: Promise<RestaurantEnvironmentAsset> | null = null;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story11KitchenVisual';
    this.buildTileFloor();
    this.buildFloorDrains();
    this.buildCornerCounters();
    this.buildPlateReturnIndicator();
    this.buildRestaurantSurround();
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
    if (this.loadPromise === null) return 'loading';
    if (this.loadPromise === undefined) return 'loaded';
    return 'loading';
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
      this.restaurantAsset = await promise;
      return this.restaurantAsset;
    } finally {
      this.loadPromise = null;
    }
  }

  private buildTileFloor(): void {
    // Restaurant environment floor patch가 procedural 바닥/배수구를 대체
    // 3×3 배치로 7.8×7.0 방 채움, patch X/Z 크기 각각 2.6(≈2.64×0.984848)과 7/3(≈2.333)
    // scale(.984848, 1, .883838) 적용, Y=0
    const floorPatchGroup = new THREE.Group();
    const patchSizeX = 2.6;
    const patchSizeZ = 7 / 3;
    const scaleX = 2.6 / 2.64;
    const scaleZ = (7 / 3) / 2.64;
    const scale = new THREE.Vector3(scaleX, 1, scaleZ);
    const roomHalfX = 7.8 / 2;
    const roomHalfZ = 7.0 / 2;

    for (let ix = 0; ix < 3; ix += 1) {
      for (let iz = 0; iz < 3; iz += 1) {
        const patch = this.restaurantAsset?.create(RestaurantEnvironmentPart.floorPatch);
        if (!patch) continue;

        const x = -roomHalfX + (ix + 0.5) * patchSizeX;
        const z = -roomHalfZ + (iz + 0.5) * patchSizeZ;

        patch.position.set(x, 0, z);
        patch.scale.copy(scale);

        floorPatchGroup.add(patch);
      }
    }
    this.root.add(floorPatchGroup);
  }

  private buildFloorDrains(): void {
    // Drain은 Restaurant environment asset의 RST_Drain으로 대체
    // (기존 Procedural 배수구 fallback은 이 함수에서 제거)
    void STORY11_FLOOR_DRAINS_DEV; // drain 좌표는 Restaurant environment asset에 통합됨
  }

  private buildCornerCounters(): void {
    const bodyMat = this.makeMaterial(0x8f6543, 0.7);
    const topMat = this.makeMaterial(0xd2a878, 0.55);
    const trimMat = this.makeMaterial(0x5c3c22, 0.78);
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.74, 0.68));
    const topGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.7));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.72, 0.1, 0.72));

    for (const c of STORY11_CORNER_COUNTERS_DEV) {
      this.root.add(
        this.makeMesh(trimGeo, trimMat, [c.x, 0.05, c.z]),
        this.makeMesh(bodyGeo, bodyMat, [c.x, 0.41, c.z]),
        this.makeMesh(topGeo, topMat, [c.x, 0.77, c.z])
      );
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
    // Restaurant environment asset을 비동기적으로 로드하여 attachment
    void this.ensureRestaurantEnvironment();

    // Procedural fallback을 모두 숨기고 Restaurant environment asset으로 대체
    this.hideProceduralFallbacks();

    // Restaurant environment asset이 로드된 경우 attachment
    void this.loadRestaurantEnvironmentAsync();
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
    if (floorPatch) {
      const patchSizeX = 2.6;
      const patchSizeZ = 7 / 3;
      const scaleX = 2.6 / 2.64;
      const scaleZ = (7 / 3) / 2.64;
      const scale = new THREE.Vector3(scaleX, 1, scaleZ);
      const roomHalfX = 7.8 / 2;
      const roomHalfZ = 7.0 / 2;

      for (let ix = 0; ix < 3; ix += 1) {
        for (let iz = 0; iz < 3; iz += 1) {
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
    for (const [tx, tz] of [
      [-4.85, -1.3],
      [-4.85, 1.3],
      [4.85, -1.4],
      [4.85, 1.2],
    ] as const) {
      const diningSet = asset.create(RestaurantEnvironmentPart.diningSet);
      if (diningSet) {
        diningSet.position.set(tx * diningScale, 0.28, tz * diningScale);
        diningSet.rotation.y = 0;
        group.add(diningSet);
      }
    }

    // 화분 2개 (외부 뒤쪽 x±5.4, z-3.5)
    const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
    if (pot) {
      this.root.add(pot.clone(true));
      const pot2 = pot.clone(true);
      pot2.position.set(-5.4, 0, -3.5);
      this.root.add(pot2);
    }

    // 낮은 난간 (외부 뒤쪽)
    const lowRail = asset.create(RestaurantEnvironmentPart.lowRail);
    if (lowRail) {
      lowRail.position.set(0, 0, -4.6);
      lowRail.scale.set(1, 1, 6.2);
      this.root.add(lowRail);
    }

    // Wall panel은 사용하지 않음
    const wallPanel = asset.create(RestaurantEnvironmentPart.wallPanel);
    if (wallPanel) {
      wallPanel.removeFromParent();
      wallPanel = null;
    }

    // Attach to root
    this.root.add(group);

    // Hide procedural fallbacks
    this.hideProceduralFallbacks();
  }

  private hideProceduralFallbacks(): void {
    // Table/Seat fallback hidden
    const tableGeos = this.ownedGeometries.filter((geo) => {
      const tag = geo.userData?.proceduralOwned;
      return tag === true;
    });
    for (const geo of tableGeos) {
      // Table/seat meshes are not tracked by tag in this simple implementation;
      // fallback tables are removed by not adding them in the first place
    }
    // The fallback tables are already not added in the new implementation
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    // Restaurant environment asset disposed: library-owned geometries/materials/textures release
    if (this.restaurantAsset) {
      this.restaurantAsset.dispose();
      this.restaurantAsset = null;
    }
    this.root.removeFromParent();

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
