// Story 1-4 (Sushi Conveyors) 식당 환경 시각.
// 방 9.6x8.4 바닥, RestaurantEnvironmentAsset의 자체 floor/drain/bamboo/dining 재사용.
// floorPatch 축척/중심을 맞추고 기존 fallback 바닥·배수구·식물만 각각 교체.
// GLB 성공 때도 자체 간판/벨트/바위/불 장식을 유지.
// 공유 RING_CENTERS_DEV 두 곳 중앙에 낮은 바위와 불 장식.
// STORY14_FLOOR_BELTS_DEV의 위아래 2줄 검은 바닥 슬랫/가장자리. 벨트는 walkable floor, height .015.
// setBeltTravel: belt ID별 부호 있는 누적 이동거리(travel). 생성 시 0. 외부 controller가 simulation dt로 전달.
// includeFallbackExtinguisher !== false 시 공유 stand 위 작은 빨간 소화기.
// dispose: idempotent, late GLB attachment 방지, 공유 library 리소스와 자체 geometry/material/CanvasTexture 한 번 정리.

import * as THREE from 'three';
import {
  RestaurantEnvironmentAsset,
  loadRestaurantEnvironmentAsset,
  RestaurantEnvironmentPart,
} from './RestaurantEnvironmentAsset';
import {
  STORY14_FLOOR_BELTS_DEV,
  STORY14_FLOOR_DRAINS_DEV,
  STORY14_PLANTERS_DEV,
  STORY14_RING_CENTERS_DEV,
  STORY14_ROOM_BOUNDS_DEV,
  STORY14_EXTINGUISHER_STAND_XZ_DEV,
} from './Story14KitchenLayout';
import { STORY14_INTERACTIVE_STATIONS } from './Story14KitchenCourse';

export class Story14KitchenVisual {
  public readonly root: THREE.Group;

  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];

  private restaurantAsset: RestaurantEnvironmentAsset | null = null;
  private loadPromise: Promise<RestaurantEnvironmentAsset> | null = null;
  private loadSuccess = false;
  private loadFailed = false;
  private disposed = false;

  // Belt travel state (signed cumulative distance per belt ID)
  private beltTravel: Map<string, number> = new Map();

  // Fallback group (shown before restaurant environment loads)
  private fallbackGroup: THREE.Group | null = null;

  // Additional decorations/background groups
  private decorationsGroup: THREE.Group | null = null;
  private beltsGroup: THREE.Group | null = null;
  private signageGroup: THREE.Group | null = null;
  private externalDecorationsGroup: THREE.Group | null = null;
  // Procedural planters live in their own subgroup so GLB bambooPot can hide only them
  private planterGroup: THREE.Group | null = null;

  // Own textures (one per belt; see _createBeltStrips)
  private beltTextures: Map<string, THREE.Texture> = new Map();

  constructor(options?: { includeFallbackExtinguisher?: boolean }) {
    this.root = new THREE.Group();
    this.root.name = 'Story14KitchenVisual';

    // Create fallback group to hold all fallback objects
    this.fallbackGroup = new THREE.Group();
    this.fallbackGroup.name = 'FallbackGroup';

    // Create additional groups
    this.decorationsGroup = new THREE.Group();
    this.decorationsGroup.name = 'Decorations';

    this.beltsGroup = new THREE.Group();
    this.beltsGroup.name = 'Belts';

    this.signageGroup = new THREE.Group();
    this.signageGroup.name = 'Signage';

    this.externalDecorationsGroup = new THREE.Group();
    this.externalDecorationsGroup.name = 'ExternalDecorations';

    // Build fallback floor/drains/plants/extinguisher (fallback signage removed:
    // night signage is the intended sign; see _createNightSignage)
    this._createFallbackFloor();
    this._createFallbackDrains();
    this._createFallbackPlanters();
    if (options?.includeFallbackExtinguisher !== false) {
      this._createFallbackExtinguisher();
    }
    this._createStationGroundingPlinths();

    // Build own decorations: ring decorations, belt strips, night signage, external roads/planters
    this._createRingDecorations();
    this._createBeltStrips();
    this._createNightSignage();
    this._createExternalDecorations();

    // Attach all groups to root
    this.root.add(this.fallbackGroup);
    this.root.add(this.decorationsGroup);
    this.root.add(this.beltsGroup);
    this.root.add(this.signageGroup);
    this.root.add(this.externalDecorationsGroup);

    // Load restaurant environment asynchronously
    void this._loadRestaurantEnvironmentAsync();
  }

  public getEnvironmentLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    if (this.loadSuccess) return 'loaded';
    if (this.loadFailed) return 'failed';
    return 'loading';
  }

  public setBeltTravel(travel: Readonly<Record<string, number>>): void {
    if (this.disposed) return;

    // Update belt travel state
    for (const [beltId, dist] of Object.entries(travel)) {
      this.beltTravel.set(beltId, (this.beltTravel.get(beltId) ?? 0) + dist);
    }

    // Update belt surface texture offset based on travel
    for (const [beltId] of Object.entries(travel)) {
      const current = this.beltTravel.get(beltId) ?? 0;
      this._updateBeltTexture(beltId, current);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Restaurant environment asset first
    if (this.restaurantAsset) {
      this.restaurantAsset.dispose();
      this.restaurantAsset = null;
    }

    // Remove all instances from scene
    this.root.removeFromParent();

    // Remove fallback group
    if (this.fallbackGroup) {
      this.fallbackGroup.removeFromParent();
      this.fallbackGroup = null;
    }

    // Remove other groups
    if (this.decorationsGroup) {
      this.decorationsGroup.removeFromParent();
      this.decorationsGroup = null;
    }
    if (this.beltsGroup) {
      this.beltsGroup.removeFromParent();
      this.beltsGroup = null;
    }
    if (this.signageGroup) {
      this.signageGroup.removeFromParent();
      this.signageGroup = null;
    }
    if (this.externalDecorationsGroup) {
      this.externalDecorationsGroup.removeFromParent();
      this.externalDecorationsGroup = null;
    }
    if (this.planterGroup) {
      this.planterGroup.removeFromParent();
      this.planterGroup = null;
    }

    // Release owned geometries/materials/textures (includes per-belt textures)
    this.beltTextures.clear();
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

  // ---------- Fallback creation (procedural versions) ----------

  /**
   * Low grounding pad under each interactive station so the counters read as sitting on the tiled
   * floor. One shared geometry and material keeps this cheap.
   */
  private _createStationGroundingPlinths(): void {
    const plinthMat = this._makeMaterial(0x3a3f4a, 0.92);
    const plinthGeo = this.trackGeo(new THREE.BoxGeometry(0.74, 0.03, 0.74));
    for (const station of STORY14_INTERACTIVE_STATIONS) {
      const pad = this.makeMesh(
        plinthGeo,
        plinthMat,
        [station.position[0], 0.015, station.position[2]],
        undefined,
        true
      );
      pad.name = `Story14StationPlinth_${station.stationId}`;
      this.root.add(pad);
    }
  }

  private _createFallbackFloor(): void {
    // Procedural fallback floor 9.6x8.4, height 0.
    const floorMat = this._makeMaterial(0x7a7a7a, 0.9, 0.2);
    const tileMat = this._makeMaterial(0x6a6a6a, 0.85, 0.15);
    const tileGeo = this.trackGeo(new THREE.PlaneGeometry(0.66, 0.66));
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(9.6, 8.4));

    const floorMesh = this.makeMesh(floorGeo, floorMat, [0, 0, 0], [-Math.PI / 2, 0, 0]);
    this.fallbackGroup!.add(floorMesh);

    const step = 0.66;
    for (let ix = -7; ix <= 7; ix += 1) {
      for (let iz = -6; iz <= 6; iz += 1) {
        if ((ix + iz) % 2 === 0) continue;
        const tx = ix * step;
        const tz = iz * step;
        if (Math.abs(tx) > 4.8 || Math.abs(tz) > 4.2) continue;
        this.fallbackGroup!.add(this.makeMesh(tileGeo, tileMat, [tx, 0.002, tz]));
      }
    }
  }

  private _createFallbackDrains(): void {
    const frameMat = this._makeMaterial(0x525d6b, 0.5, 0.45);
    const slotMat = this._makeMaterial(0x1e293b, 0.75, 0.15);
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.004, 0.5));
    const barGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.006, 0.045));

    for (const [dx, dz] of STORY14_FLOOR_DRAINS_DEV) {
      const frameMesh = this.makeMesh(frameGeo, frameMat, [dx, 0.002, dz], undefined, true);
      this.fallbackGroup!.add(frameMesh);
      for (let i = -2; i <= 2; i += 1) {
        this.fallbackGroup!.add(this.makeMesh(barGeo, slotMat, [dx, 0.003, dz + i * 0.09]));
      }
    }
  }

  private _createFallbackPlanters(): void {
    const mat = this._makeMaterial(0x7cb342, 0.7, 0.2);
    const soilMat = this._makeMaterial(0x3a2e0b, 0.85, 0.05);
    const potGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 12));
    const soilGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12));

    for (const [x, z] of STORY14_PLANTERS_DEV) {
      this.fallbackGroup!.add(this.makeMesh(potGeo, mat, [x, 0.15, z]));
      this.fallbackGroup!.add(this.makeMesh(soilGeo, soilMat, [x, 0.14, z]));
    }
  }

  private _createFallbackExtinguisher(): void {
    const group = new THREE.Group();
    group.name = 'FallbackExtinguisher';

    const bodyMat = this._makeMaterial(0xcc2222, 0.5, 0.3, 0x000000, 0.2);
    const handleMat = this._makeMaterial(0x333333, 0.6, 0.2);
    const bodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16));
    const headGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.08, 12));
    const handleGeo = this.trackGeo(new THREE.TorusGeometry(0.04, 0.015, 6, 8));

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.15;
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.y = 0.32;
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(0, 0.28, 0);

    group.add(body);
    group.add(head);
    group.add(handle);

    const [x, z] = STORY14_EXTINGUISHER_STAND_XZ_DEV;
    group.position.set(x, 0.05, z);

    this.fallbackGroup!.add(group);
  }

  // ---------- Restaurant environment loading ----------

  private async _loadRestaurantEnvironmentAsync(): Promise<void> {
    let asset: RestaurantEnvironmentAsset;
    try {
      asset = await this._ensureRestaurantEnvironment();
      this.restaurantAsset = asset;
      this.loadSuccess = true;
    } catch (err) {
      console.error('[Story14KitchenVisual] Restaurant environment load failed:', err);
      this.loadFailed = true;
      return;
    }

    if (this.disposed) {
      asset.dispose();
      return;
    }

    // Temp group for all restaurant environment instances
    const group = new THREE.Group();

    // 1. Floor patch 3x3 (9.6x8.4 room, Y=0)
    // Room: 9.6 (X) x 8.4 (Z). Patches: (9.6/3) x (8.4/3) each.
    const floorPatch = asset.create(RestaurantEnvironmentPart.floorPatch);
    if (floorPatch) {
      const patchSizeX = 9.6 / 3;
      const patchSizeZ = 8.4 / 3;
      const scaleX = patchSizeX / 2.64;
      const scaleZ = patchSizeZ / 2.64;
      const scale = new THREE.Vector3(scaleX, 1, scaleZ);
      const roomHalfX = STORY14_ROOM_BOUNDS_DEV.halfX;
      const roomHalfZ = STORY14_ROOM_BOUNDS_DEV.halfZ;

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
    for (const [dx, dz] of STORY14_FLOOR_DRAINS_DEV) {
      const drain = asset.create(RestaurantEnvironmentPart.drain);
      if (drain) {
        drain.position.set(dx, 0.006, dz);
        group.add(drain);
      }
    }

    // 3. Planters (bambooPot)
    for (const [x, z] of STORY14_PLANTERS_DEV) {
      const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
      if (pot) {
        const clone = pot.clone(true);
        clone.position.set(x, 0.07, z);
        clone.scale.set(0.55, 0.55, 0.55);
        group.add(clone);
      }
    }

    // 4. Attach instances to root
    this.root.add(group);

    // Hide procedural fallback
    if (this.fallbackGroup) {
      this.fallbackGroup.visible = false;
    }

    // Hide procedural planters only (GLB bambooPot replaces them);
    // rock/flame in decorationsGroup stay visible
    if (this.planterGroup) {
      this.planterGroup.visible = false;
    }
  }

  private _ensureRestaurantEnvironment(): Promise<RestaurantEnvironmentAsset> {
    if (this.disposed) {
      throw new Error('Story14KitchenVisual disposed');
    }
    if (this.restaurantAsset) return Promise.resolve(this.restaurantAsset);
    if (this.loadPromise) return this.loadPromise;

    const promise = loadRestaurantEnvironmentAsset().catch((err) => {
      console.error('[Story14KitchenVisual] Restaurant environment load failed:', err);
      throw err;
    });

    this.loadPromise = promise;

    return promise.finally(() => {
      this.loadPromise = null;
    });
  }

  // ---------- Ring decorations (rock & fire) ----------

  private _createRingDecorations(): void {
    // Low rock (cylindrical rock shape) and fire (own mesh, separate from gameplay)
    const rockMat = this._makeMaterial(0x6a6a6a, 0.7, 0.1);
    const fireMat = this._makeMaterial(0xcc2222, 0.3, 0.1, 0x660000, 0.15);

    for (const [cx, cz] of STORY14_RING_CENTERS_DEV) {
      // Low rock within ring
      const rockGeo = this.trackGeo(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 12));
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(cx, 0.1, cz);
      rock.castShadow = true;
      this.decorationsGroup!.add(rock);

      // Fire (own mesh, no gameplay semantics)
      const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.4, 0.4, 8));
      const flame = new THREE.Mesh(flameGeo, fireMat);
      flame.position.set(cx, 0.3, cz);
      flame.castShadow = true;
      this.decorationsGroup!.add(flame);
    }
  }

  // ---------- Belt strips ----------

  private _createBeltStrips(): void {
    // Create belt texture (repeating black/dark pattern).
    // Each belt gets its own clone so north/south can scroll independently
    // in opposite directions; RepeatWrapping keeps offset scrolling seamless.
    // Headless test runs have no `document`; the belts then render untextured.
    let baseTex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = '#2a2a2a';
        ctx.fillRect(0, 0, 16, 16);
        ctx.fillRect(16, 16, 16, 16);
      }
      baseTex = new THREE.CanvasTexture(canvas);
      this.ownedTextures.push(baseTex);
    }

    for (const belt of STORY14_FLOOR_BELTS_DEV) {
      const width = belt.maxX - belt.minX;
      const depth = belt.maxZ - belt.minZ;
      const beltGeo = this.trackGeo(new THREE.BoxGeometry(width, 0.015, depth));
      const tex = baseTex ? baseTex.clone() : null;
      if (tex) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        this.ownedTextures.push(tex);
        this.beltTextures.set(belt.id, tex);
      }
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.9,
        metalness: 0.0,
      });
      this.ownedMaterials.push(mat);

      const beltMesh = new THREE.Mesh(beltGeo, mat);
      beltMesh.position.set(0, 0.0075, (belt.minZ + belt.maxZ) / 2);
      beltMesh.receiveShadow = true;
      this.beltsGroup!.add(beltMesh);

      // Store belt ID for texture phase updates
      this.beltTravel.set(belt.id, 0);
    }
  }

  private _updateBeltTexture(beltId: string, travel: number): void {
    const tex = this.beltTextures.get(beltId);
    if (!tex) return;

    const belt = STORY14_FLOOR_BELTS_DEV.find((b) => b.id === beltId);
    if (!belt) return;

    // Belt width in X
    const beltWidth = belt.maxX - belt.minX;
    // Texture phase: travel / beltWidth, wrapped to [0, 1)
    const phase = ((travel % beltWidth) + beltWidth) % beltWidth / beltWidth;

    const offset = new THREE.Vector2(phase, 0);
    tex.offset = offset;
    tex.needsUpdate = true;
  }

  // ---------- Night signage (cyan/red) ----------

  private _createNightSignage(): void {
    // Headless test runs have no `document`; the sign is then left out entirely.
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#00e5ff';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUSHI', 256, 72);
      ctx.fillStyle = '#cc2222';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('NIGHT', 256, 180);
    }

    const tex = new THREE.CanvasTexture(canvas);
    this.ownedTextures.push(tex);

    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    this.ownedMaterials.push(mat);
    const plane = this.trackGeo(new THREE.PlaneGeometry(4.8, 2.4));
    const mesh = new THREE.Mesh(plane, mat);
    mesh.position.set(0, 0.3, -3.5);
    mesh.rotation.y = Math.PI;
    this.signageGroup!.add(mesh);
  }

  // ---------- External decorations (roads, planters, tables) ----------

  private _createExternalDecorations(): void {
    // Low planters on left/right sides, in their own subgroup so GLB
    // bambooPot can hide only the planters (not rock/flame)
    this.planterGroup = new THREE.Group();
    this.planterGroup.name = 'ExternalPlanters';
    this.externalDecorationsGroup!.add(this.planterGroup);
    const planterMat = this._makeMaterial(0x7cb342, 0.7, 0.2);
    const soilMat = this._makeMaterial(0x3a2e0b, 0.85, 0.05);
    const potGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 12));
    const soilGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12));

    for (const [x, z] of STORY14_PLANTERS_DEV) {
      this.planterGroup.add(this.makeMesh(potGeo, planterMat, [x, 0.15, z]));
      this.planterGroup.add(this.makeMesh(soilGeo, soilMat, [x, 0.14, z]));
    }

    // External tables (two side tables): one top + four corner legs each
    const tableMat = this._makeMaterial(0x5a4a3a, 0.85, 0.15);
    const tableTopGeo = this.trackGeo(new THREE.BoxGeometry(0.8, 0.06, 0.8));
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 0.3, 0.05));

    for (const tableX of [4.4, -4.4]) {
      // Top: legs span y 0~0.3, top sits on them (0.3~0.36)
      this.externalDecorationsGroup!.add(this.makeMesh(tableTopGeo, tableMat, [tableX, 0.33, 0]));
      for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]] as const) {
        this.externalDecorationsGroup!.add(this.makeMesh(legGeo, tableMat, [tableX + dx, 0.15, dz]));
      }
    }
  }

  // ---------- Material/helper ----------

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