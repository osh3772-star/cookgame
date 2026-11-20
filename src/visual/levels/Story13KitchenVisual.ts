// Story 1-3 (Sushi Wash) 식당 환경 시각. 바닥/배수구/식물/간판 등 환경 요소만 생성.
// 기존 Story 1-1의 RestaurantEnvironmentAsset 비동기 반입 패턴을 재사용한다.
//
// 공개 API: Story13KitchenVisual, root, constructor(includeFallbackExtinguisher?), getEnvironmentLoadStatus(), dispose().
//
// 바닥 7.8x7.0, 높이 0. floorPatch 3x3 배치 (2.6/7/3 축척), Y=0.
// 배수구: STORY13_FLOOR_DRAINS_DEV, 얇은 높이.
// 화분: STORY13_PLANTERS_DEV, 0.5~0.6x bambooPot (셰프/조리대 가림 방지).
// 북쪽 배경, 좌측/우측 식당 통로(플레이 영역 외곽), 검은 차양/짙은 석벽/작은 붉은 조명.
// 오른쪽 위 청록 'SUSHI' 간판(직접 CanvasTexture/단순 형상, 원본 픽셀 미사용).
// 중앙 출입문 배경 유지, 아래 두 구역 연결 통로 비움. 아래 전경만 낮은 연석, 높은 간판/벽 금지.
// 좌우 외부 테이블/식물은 조리 공간 밖. 상하부 조리대/카운터 중복 생성 금지.
// includeFallbackExtinguisher !== false 시 STORY13_EXTINGUISHER_STAND_XZ_DEV 위 작은 빨간 소화기.
// dispose: idempotent, late-arriving asset 미부착/정리, dispose는 인스턴스 제거 후 library dispose, fallback/CanvasTexture 해제.

import * as THREE from 'three';
import {
  RestaurantEnvironmentAsset,
  loadRestaurantEnvironmentAsset,
  RestaurantEnvironmentPart,
} from './RestaurantEnvironmentAsset';
import {
  STORY13_FLOOR_DRAINS_DEV,
  STORY13_PLANTERS_DEV,
  STORY13_EXTINGUISHER_STAND_XZ_DEV,
  STORY13_INTERACTIVE_STATIONS,
} from './Story13KitchenCourse';

export class Story13KitchenVisual {
  public readonly root: THREE.Group;

  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];

  private restaurantAsset: RestaurantEnvironmentAsset | null = null;
  private loadPromise: Promise<RestaurantEnvironmentAsset> | null = null;
  private loadSuccess = false;
  private loadFailed = false;
  private disposed = false;
  private environmentGroup: THREE.Group | null = null;
  private persistentDetails: THREE.Group | null = null;

  // Fallback group (shown before restaurant environment loads)
  private fallbackGroup: THREE.Group | null = null;

  private northBackGroup: THREE.Group | null = null;
  private lowerCurbGroup: THREE.Group | null = null;
  private leftRightCorridorsGroup: THREE.Group | null = null;
  private externalTablesGroup: THREE.Group | null = null;
  private managedAmbientLight: THREE.AmbientLight | null = null;
  private originalAmbientIntensity: number | null = null;

  constructor(options?: { includeFallbackExtinguisher?: boolean }) {
    this.root = new THREE.Group();
    this.root.name = 'Story13KitchenVisual';

    // Create a single fallback group to hold all fallback objects
    this.fallbackGroup = new THREE.Group();
    this.fallbackGroup.name = 'FallbackGroup';
    this.persistentDetails = new THREE.Group();
    this.persistentDetails.name = 'RestaurantDetails';

    this.northBackGroup = new THREE.Group();
    this.northBackGroup.name = 'NorthBack';

    this.lowerCurbGroup = new THREE.Group();
    this.lowerCurbGroup.name = 'LowerCurb';

    this.leftRightCorridorsGroup = new THREE.Group();
    this.leftRightCorridorsGroup.name = 'LeftRightCorridors';

    this.externalTablesGroup = new THREE.Group();
    this.externalTablesGroup.name = 'ExternalTables';

    this._createFallbackFloor();
    this._createFallbackDrains();
    this._createFallbackPlanters();
    this._createFallbackSignage();
    if (options?.includeFallbackExtinguisher !== false) {
      this._createFallbackExtinguisher();
    }
    this._createStationGroundingPlinths();
    this._createNorthBackground();
    this._createLowerCurb();
    this._createLeftRightCorridors();
    this._createExternalTablesAndPlants();

    this.root.add(this.fallbackGroup, this.persistentDetails);
    this.root.add(this.northBackGroup);
    this.root.add(this.lowerCurbGroup);
    this.root.add(this.leftRightCorridorsGroup);
    this.root.add(this.externalTablesGroup);

    // Load restaurant environment asynchronously; on success, instances replace fallback.
    void this._loadRestaurantEnvironmentAsync();
  }

  /**
   * Lowers the scene's existing ambient light so the night-market red accent and lanterns read
   * without washing the dark backdrop out. Adds no light of its own; `dispose()` restores the
   * original intensity. Call after this visual's root is attached to the scene graph.
   */
  public tuneAmbientLight(parent?: THREE.Object3D): void {
    let curr: THREE.Object3D | null = parent ?? this.root.parent;
    while (curr) {
      for (const child of curr.children) {
        if ((child as THREE.AmbientLight).isAmbientLight) {
          const ambient = child as THREE.AmbientLight;
          if (this.managedAmbientLight !== ambient) {
            this.managedAmbientLight = ambient;
            this.originalAmbientIntensity = ambient.intensity;
            ambient.intensity = Math.max(0.55, Math.min(0.76, ambient.intensity * 0.82));
          }
          return;
        }
      }
      curr = curr.parent;
    }
  }

  public getEnvironmentLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    if (this.loadSuccess) return 'loaded';
    if (this.loadFailed) return 'failed';
    return 'loading';
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.managedAmbientLight && this.originalAmbientIntensity !== null) {
      this.managedAmbientLight.intensity = this.originalAmbientIntensity;
      this.managedAmbientLight = null;
      this.originalAmbientIntensity = null;
    }

    this.environmentGroup?.removeFromParent();
    this.environmentGroup = null;
    this.persistentDetails?.removeFromParent();
    this.persistentDetails = null;
    this.root.removeFromParent();

    // Release the library only after detaching its instances.
    if (this.restaurantAsset) {
      this.restaurantAsset.dispose();
      this.restaurantAsset = null;
    }

    // Remove fallback group
    if (this.fallbackGroup) {
      this.fallbackGroup.removeFromParent();
      this.fallbackGroup = null;
    }

    // Remove other groups
    if (this.northBackGroup) {
      this.northBackGroup.removeFromParent();
      this.northBackGroup = null;
    }
    if (this.lowerCurbGroup) {
      this.lowerCurbGroup.removeFromParent();
      this.lowerCurbGroup = null;
    }
    if (this.leftRightCorridorsGroup) {
      this.leftRightCorridorsGroup.removeFromParent();
      this.leftRightCorridorsGroup = null;
    }
    if (this.externalTablesGroup) {
      this.externalTablesGroup.removeFromParent();
      this.externalTablesGroup = null;
    }

    // Release owned geometries/materials/textures
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures.length = 0;
  }

  /**
   * Low grounding pad and high-contrast countertop rims under each interactive station
   * so chopping boards, sinks, serving counter, and prep stations read clearly above the floor.
   */
  private _createStationGroundingPlinths(): void {
    const plinthMat = this._makeMaterial(0x2c303a, 0.92);
    const plinthGeo = this.trackGeo(new THREE.BoxGeometry(0.74, 0.03, 0.74));
    const topGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.68));

    const servingTopMat = this._makeMaterial(0xf8fafc, 0.3, 0.1);
    const boardTopMat = this._makeMaterial(0xfef3c7, 0.45);
    const sinkTopMat = this._makeMaterial(0x7dd3fc, 0.25);
    const standardTopMat = this._makeMaterial(0xf5efe6, 0.35);

    for (const station of STORY13_INTERACTIVE_STATIONS) {
      const isServing = station.equipmentKey === 'serving' || station.simKind === 'serving_station';
      const isBoard = station.equipmentKey === 'chopping_board' || station.simKind === 'chopping_board';
      const isSink = station.equipmentKey === 'sink' || station.simKind === 'sink';

      const topMat = isServing
        ? servingTopMat
        : isBoard
        ? boardTopMat
        : isSink
        ? sinkTopMat
        : standardTopMat;

      const [sx, sy, sz] = station.position;
      void sy;
      const pad = this.makeMesh(
        plinthGeo,
        plinthMat,
        [sx, 0.015, sz],
        undefined,
        true
      );
      pad.name = `Story13StationPlinth_${station.stationId}`;
      const topRim = this.makeMesh(
        topGeo,
        topMat,
        [sx, 0.79, sz],
        undefined,
        true
      );
      topRim.name = `Story13StationTop_${station.stationId}`;
      this.root.add(pad, topRim);
    }
  }

  private _createFallbackFloor(): void {
    // Procedural fallback floor 7.8x7.0, height 0.
    // Bright stone restaurant tile floor with clearly visible grout seams (0xb4 - 0x88 = 0x2c > 0x12)
    const floorMat = this._makeMaterial(0x888b94, 0.88, 0.1);
    const tileMat = this._makeMaterial(0xb4b0a4, 0.8, 0.08);
    const tileGeo = this.trackGeo(new THREE.PlaneGeometry(0.68, 0.68));
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(7.8, 7.0));

    const floorMesh = this.makeMesh(floorGeo, floorMat, [0, 0, 0], [-Math.PI / 2, 0, 0]);
    this.fallbackGroup!.add(floorMesh);

    const step = 0.68;
    for (let ix = -5; ix <= 5; ix += 1) {
      for (let iz = -4; iz <= 4; iz += 1) {
        if ((ix + iz) % 2 === 0) continue;
        const tx = ix * step;
        const tz = iz * step;
        if (Math.abs(tx) > 3.9 || Math.abs(tz) > 3.5) continue;
        const tileMesh = this.makeMesh(tileGeo, tileMat, [tx, 0.002, tz]);
        this.fallbackGroup!.add(tileMesh);
      }
    }
  }

  private _createFallbackDrains(): void {
    const frameMat = this._makeMaterial(0x424954, 0.55, 0.4);
    const slotMat = this._makeMaterial(0x161c26, 0.8, 0.1);
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.004, 0.5));
    const barGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.006, 0.045));

    const [dx, dz] = STORY13_FLOOR_DRAINS_DEV[0];
    const frameMesh = this.makeMesh(frameGeo, frameMat, [dx, 0.002, dz], undefined, true);
    this.fallbackGroup!.add(frameMesh);
    for (let i = -2; i <= 2; i += 1) {
      const barMesh = this.makeMesh(barGeo, slotMat, [dx, 0.003, dz + i * 0.09]);
      this.fallbackGroup!.add(barMesh);
    }
  }

  private _createFallbackPlanters(): void {
    const mat = this._makeMaterial(0x7cb342, 0.7, 0.2);
    const soilMat = this._makeMaterial(0x3a2e0b, 0.85, 0.05);
    const potGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.3, 12);
    const soilGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12);

    for (const [x, z] of STORY13_PLANTERS_DEV) {
      const potMesh = this.makeMesh(potGeo, mat, [x, 0.15, z]);
      this.fallbackGroup!.add(potMesh);
      const soilMesh = this.makeMesh(soilGeo, soilMat, [x, 0.14, z]);
      this.fallbackGroup!.add(soilMesh);
    }
  }

  private _createFallbackSignage(): void {
    // CanvasTexture for cyan "SUSHI" sign (right top)
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUSHI', 128, 72);

    const tex = new THREE.CanvasTexture(canvas);
    this.ownedTextures.push(tex);

    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    this.ownedMaterials.push(mat);
    const plane = this.trackGeo(new THREE.PlaneGeometry(2.4, 1.2));
    const mesh = new THREE.Mesh(plane, mat);
    mesh.position.set(0, 0.2, -4.2);
    mesh.rotation.y = Math.PI;
    mesh.visible = false;
    this.persistentDetails!.add(mesh);
  }

  private _createFallbackExtinguisher(): void {
    const group = new THREE.Group();
    group.name = 'FallbackExtinguisher';

    const bodyMat = this._makeMaterial(0xcc2222, 0.5, 0.3, 0x000000, 0.2);
    const handleMat = this._makeMaterial(0x333333, 0.6, 0.2);
    const bodyGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16);
    const headGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.08, 12);
    const handleGeo = new THREE.TorusGeometry(0.04, 0.015, 6, 8);

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.15;
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.y = 0.32;
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(0, 0.28, 0);

    group.add(body);
    group.add(head);
    group.add(handle);

    const [x, z] = STORY13_EXTINGUISHER_STAND_XZ_DEV;
    group.position.set(x, 0.05, z);

    this.persistentDetails!.add(group);
  }

  private _createNorthBackground(): void {
    // Dark stone wall / black awning backdrop (north of play bounds)
    const wallMat = this._makeMaterial(0x181824, 0.85, 0.2, 0x000000, 0.0);
    const awningMat = this._makeMaterial(0x0b0d12, 0.65, 0.15);
    const wallGeo = this.trackGeo(new THREE.BoxGeometry(7.8, 1.8, 1.2));
    const awningGeo = this.trackGeo(new THREE.BoxGeometry(7.8, 0.3, 1.2));
    const wallMesh = this.makeMesh(wallGeo, wallMat, [0, 0.9, 4.6]);
    this.northBackGroup!.add(wallMesh);
    const awningMesh = this.makeMesh(awningGeo, awningMat, [0, 1.05, 4.6]);
    this.northBackGroup!.add(awningMesh);

    // Small red lighting accent (static, no new lights)
    const redLightMat = this._makeMaterial(0xcc1f1a, 0.35, 0.05, 0xff281e, 0.95);
    const redLightGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 0.6, 0.6));
    const redLightMesh = this.makeMesh(redLightGeo, redLightMat, [0, 1.2, 4.3]);
    this.northBackGroup!.add(redLightMesh);
  }

  private _createLowerCurb(): void {
    // Thin low curb along the bottom edge (lower foreground only)
    const curbMat = this._makeMaterial(0x22242a, 0.8, 0.15);
    const curbGeo = this.trackGeo(new THREE.BoxGeometry(7.8, 0.08, 0.2));
    const curbMesh = this.makeMesh(curbGeo, curbMat, [0, 0.04, -4.0]);
    this.lowerCurbGroup!.add(curbMesh);
  }

  private _createLeftRightCorridors(): void {
    // Left/right restaurant corridors outside play bounds (play: x in [-3.9, 3.9], z in [-3.5, 3.5])
    const corridorMat = this._makeMaterial(0x1c1e28, 0.75, 0.15, 0x000000, 0.0);
    const corridorGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 0.1, 2.0));
    const leftX = -4.7;
    const rightX = 4.7;
    const zPositions = [-3.5, 0, 3.5];
    for (const z of zPositions) {
      const leftMesh = this.makeMesh(corridorGeo, corridorMat, [leftX, 0.05, z]);
      this.leftRightCorridorsGroup!.add(leftMesh);
      const rightMesh = this.makeMesh(corridorGeo, corridorMat, [rightX, 0.05, z]);
      this.leftRightCorridorsGroup!.add(rightMesh);
    }
  }

  private _createExternalTablesAndPlants(): void {
    // Left/right external tables and plants outside cooking space
    const tableMat = this._makeMaterial(0x42362a, 0.88, 0.1);
    const tableTopGeo = this.trackGeo(new THREE.BoxGeometry(0.8, 0.06, 0.8));
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 0.3, 0.05));
    const leafGeo = this.trackGeo(new THREE.SphereGeometry(0.1, 6, 6));

    // Right external table (positive X)
    const rightTable = new THREE.Group();
    const rightTableTop = this.makeMesh(tableTopGeo, tableMat, [3.95, 0.12, 0], undefined, false);
    rightTableTop.userData.proceduralOwned = true;
    rightTable.add(rightTableTop);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const x = 3.95 + Math.cos(angle) * 0.35;
      const z = 0 + Math.sin(angle) * 0.35;
      const leg = this.makeMesh(legGeo, tableMat, [x, 0.03, z]);
      rightTable.add(leg);
    }
    rightTable.position.set(3.95, 0.15, 0);
    this.externalTablesGroup!.add(rightTable);

    // Left external table (negative X)
    const leftTable = new THREE.Group();
    const leftTableTop = this.makeMesh(tableTopGeo, tableMat, [-3.95, 0.12, 0], undefined, false);
    leftTableTop.userData.proceduralOwned = true;
    leftTable.add(leftTableTop);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const x = -3.95 + Math.cos(angle) * 0.35;
      const z = 0 + Math.sin(angle) * 0.35;
      const leg = this.makeMesh(legGeo, tableMat, [x, 0.03, z]);
      leftTable.add(leg);
    }
    leftTable.position.set(-3.95, 0.15, 0);
    this.externalTablesGroup!.add(leftTable);

    // Bamboo plants on sides (outside cooking space)
    const potGeo = this.trackGeo(new THREE.CylinderGeometry(0.15, 0.18, 0.25, 6));
    const bambooPotMat = this._makeMaterial(0x567e2e, 0.65, 0.1);
    const leafMat = this._makeMaterial(0x3c6422, 0.55, 0.1);
    for (const [x, z] of [[-4.3, -3.0], [-4.3, 0], [-4.3, 3.0], [4.3, -3.0], [4.3, 0], [4.3, 3.0]]) {
      const pot = this.makeMesh(potGeo, bambooPotMat, [x, 0.1, z]);
      this.externalTablesGroup!.add(pot);
      const leaf = this.makeMesh(leafGeo, leafMat, [x, 0.28, z], [0, 0, Math.random() * Math.PI * 2]);
      this.externalTablesGroup!.add(leaf);
    }
  }

  private async _loadRestaurantEnvironmentAsync(): Promise<void> {
    let asset: RestaurantEnvironmentAsset;
    try {
      asset = await this._ensureRestaurantEnvironment();

    } catch (err) {
      console.error('[Story13KitchenVisual] Restaurant environment load failed:', err);
      this.loadFailed = true;
      // Fallback remains visible; no retry
      return;
    }

    if (this.disposed) {
      asset.dispose();
      return;
    }

    // Temp group for all restaurant environment instances
    const group = new THREE.Group();

    // 1. Floor patch 3x3 (7.8x7.0 room, Y=0)
    const floorPatch = asset.create(RestaurantEnvironmentPart.floorPatch);
    if (!floorPatch) {
      asset.dispose();
      this.loadFailed = true;
      return;
    }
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

    // 2. Drain (thin height)
    const [dx, dz] = STORY13_FLOOR_DRAINS_DEV[0];
    const drain = asset.create(RestaurantEnvironmentPart.drain);
    if (drain) {
      drain.position.set(dx, 0.006, dz);
      group.add(drain);
    }

    // 3. Planter (bambooPot 0.55x)
    const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
    if (pot) {
      for (const [x, z] of STORY13_PLANTERS_DEV) {
        const clone = pot.clone(true);
        clone.position.set(x, 0.07, z);
        clone.scale.set(0.55, 0.55, 0.55);
        group.add(clone);
      }
    }

    // 4. Left/right restaurant corridor (outside play bounds)
    // North backdrop (dark umbrella, black awning, red lighting)
    // Wall panel is not placed here (scene handles upper counters)

    // Attach instances to root
    this.root.add(group);
    this.environmentGroup = group;
    this.restaurantAsset = asset;
    this.loadSuccess = true;

    // Hide procedural fallback
    if (this.fallbackGroup) {
      this.fallbackGroup.visible = false;
    }
  }

  private _ensureRestaurantEnvironment(): Promise<RestaurantEnvironmentAsset> {
    if (this.disposed) {
      throw new Error('Story13KitchenVisual disposed');
    }
    if (this.restaurantAsset) return Promise.resolve(this.restaurantAsset);
    if (this.loadPromise) return this.loadPromise;

    const promise = loadRestaurantEnvironmentAsset().catch((err) => {
      console.error('[Story13KitchenVisual] Restaurant environment load failed:', err);
      throw err;
    });

    this.loadPromise = promise;

    return promise.finally(() => {
      this.loadPromise = null;
    });
  }

  private _makeMaterial(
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

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private makeMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: readonly [number, number, number],
    rot?: readonly [number, number, number],
    receiveShadow = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) {
      mesh.rotation.set(rot[0], rot[1], rot[2]);
    }
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}
