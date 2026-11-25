// Story 2-6 rotating mine kitchen visual
// API: new Story26MineVisual()
//      public root, fixedKitchenGroup, turntableGroup
//      setTurntableAngle(yawRadians: number), setAtmosphereTime(simulationSeconds: number), dispose()
//
// 장칙:
//  - turntableGroup은 원점(0,0,0) pivot, local+z가 초기 남북 7칸 카트 방향
//  - fixedKitchenGroup은 world좌표 사용
//  - 외부 장비/재료 자식이 추가돼도 본인 만든 geometry/material만 dispose, 외부 것 숨기거나 파괴 금지
//  - 값은 Story26KitchenLayout.ts (미작성 시 copilot-story26-course-data.md의 DEV초안) 사용
//  - 원형 나무 광산 turntable radius 2.45 DEV, top Y0
//  - 레일 고리/목재 플랭크/중앙 가로 교차 철로, 남북 카트 몸통 4.9x0.7(7칸)과 작은 바퀴
//  - 밑받침은 카트와 같은 turntableGroup
//  - pan3/plate4/작업 대상 판 등 게임 station은 중앙 scene가 만드니 중복 생성 금지
//  - 회전 disc 밖은 황토 광산 바닥과 좌/우 통행 공간, 우하단 배식 spur
//  - 외곽 깊은 검은 틈·금맥·목재 기둥·광산 등·높은 배경 식당/레일
//  - 고정 싱크가 있는 좌측 가로 rail platform과 오른쪽 도마 옆 가로 rail은 원본 배경 구조로 표현, 장비 생성 금지
//  - floor/turntable을 같은 위치의 겹친 plane으로 그려 z-fighting 만들지 않도록 disc 영역을
//    고정 floor에서 제외하거나 시각적으로 겹치지 않게 만든다
//  - H255: mesh/material 재사용과 가벼운 장식, emission 위주 등/소수 pointlight(shadow off)
//  - 새로운 RAF/timer/renderer/camera 없음, sim 시간 작은 분위기 변화만
//  - 관찰되지 않은 싱크 이동/바닥 낙하/회전 각도 자동 주기는 추측 추가하지 않고, 자료 확정 후 Opus가 pose 제공
//
// 검증: 잠금/수락 변경 금지, 구현 완료/검증 대기 보고만.

import * as THREE from 'three';
import { STORY26_TURNTABLE_RADIUS_DEV, STORY26_SOUTH_TRACK_NOTCH_DEV } from './Story26KitchenLayout';
import {
  getStory26MineFloorLoadError,
  getStory26MineFloorLoadStatus,
  loadStory26MineFloorAsset,
  type LoadedStory26MineFloorAsset,
} from './Story26FloorAssetLoader';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset,
} from './Oc2Glb25AssetLoader';

// DEV draft dimensions not yet in the shared Layout; authored per copilot-story26-course-data.md
export const STORY26_CART_BODY_LEN_DEV = 4.9;
export const STORY26_CART_BODY_W_HALF_DEV = 0.35;
export const STORY26_TURNTABLE_PLANK_W_DEV = 1.0;
export const STORY26_TURNTABLE_PLANK_DEV = 0.7;
export const STORY26_TURNTABLE_RAIL_RADIUS_MIN_DEV = 2.2;
export const STORY26_TURNTABLE_RAIL_RADIUS_MAX_DEV = 2.6;
export const STORY26_TURNTABLE_CART_W_DEV = 4.9;
export const STORY26_FLOOR_MARGIN_DEV = 1.0;
/**
 * Fixed floor surface height. The turntable disc top is Y0, so the floor sits 2cm lower to keep the
 * disc proud and avoid coplanar z-fighting. The GLB floor (authored with its top at Y0) uses the same
 * offset, which is a height placement only - no rotation or scale change.
 */
export const STORY26_FLOOR_SURFACE_Y_DEV = -0.02;

export class Story26MineVisual {
  public readonly root: THREE.Group;
  public fixedKitchenGroup: THREE.Group;
  public turntableGroup: THREE.Group;

  private disposed = false;

  // Own materials (dispose only own materials on dispose)
  private materials = new Map<string, THREE.MeshStandardMaterial>();

  // Own geometries (dispose only own geometries on dispose)
  private ownedGeometries: THREE.BufferGeometry[] = [];

  // Story 2-6 mine floor GLB (optional). The procedural floor stays until the real floor is attached.
  private mineFloor: LoadedStory26MineFloorAsset | null = null;
  private mineFloorLoad: Promise<void> | null = null;
  private floorFallbackGroup: THREE.Group | null = null;

  private turntableMesh?: THREE.Mesh;
  private railRingMesh?: THREE.Mesh;
  private plankMesh?: THREE.Mesh;
  private turntableTrimAsset: LoadedOc2Glb25Asset | null = null;
  private turntableTrimInstance: THREE.Group | null = null;
  private centralRailMesh?: THREE.Mesh;
  private cartBodyMesh?: THREE.Mesh;
  private cartWheels?: THREE.Mesh[];

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story26MineVisual';

    this.fixedKitchenGroup = new THREE.Group();
    this.fixedKitchenGroup.name = 'FixedKitchen';
    this.turntableGroup = new THREE.Group();
    this.turntableGroup.name = 'Turntable';

    this._createMaterials();
    this._createFloor();
    this._createTurntable();
    this._createSouthTrackNotch();
    this._createFixedKitchen();

    this.root.add(this.fixedKitchenGroup);
    this.root.add(this.turntableGroup);

    // Optional GLB floor: never blocks the scene; the procedural floor stays on any failure.
    this._startMineFloorLoad();
    void this._startTurntableTrimLoad();
  }

  public setTurntableAngle(yawRadians: number): void {
    if (this.disposed) return;
    this.turntableGroup.rotation.y = yawRadians;
  }

  public setAtmosphereTime(_simulationSeconds: number): void {
    if (this.disposed) return;
    // API 유지용 빈 메서드: _atmosphereMat이 어떤 메시에도 붙지 않아 무동작이었음(뮤즈 0455 판단 3g). 호출부 변경 없음.
  }

  /** Reports whether the Story 2-6 mine floor GLB finished loading (shared loader status). */
  public getGlbLoadStatus(): boolean {
    return getStory26MineFloorLoadStatus();
  }

  /** Reports the last Story 2-6 mine floor load error, or null. */
  public getGlbLoadError(): string | null {
    return getStory26MineFloorLoadError();
  }

  private _startMineFloorLoad(): void {
    if (this.disposed || this.mineFloorLoad) return;
    const loadPromise = loadStory26MineFloorAsset()
      .then((asset) => {
        if (this.disposed) {
          // Late-arriving floor after dispose: release it and do not attach.
          asset.dispose();
          return;
        }
        this.mineFloor = asset;
        // Authored in level X/Z with its top at Y0; only the fixed floor surface height is applied.
        asset.floor.position.y = STORY26_FLOOR_SURFACE_Y_DEV;
        this.fixedKitchenGroup.add(asset.floor);
        // Hide only the procedural floor slab/vein; rails, turntable and station groups stay untouched.
        if (this.floorFallbackGroup) {
          this.floorFallbackGroup.visible = false;
        }
      })
      .catch(() => {
        // GLB missing or failed: keep the procedural floor so play is never blocked.
      })
      .finally(() => {
        this.mineFloorLoad = null;
      });
    this.mineFloorLoad = loadPromise;
  }

  private _trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Release the attached floor GLB once; a late-arriving load releases itself in its own callback.
    if (this.mineFloor) {
      this.mineFloor.dispose();
      this.mineFloor = null;
    }
    this.mineFloorLoad = null;

    if (this.turntableTrimInstance) {
      this.turntableTrimInstance.removeFromParent();
      this.turntableTrimInstance = null;
    }
    if (this.turntableTrimAsset) {
      this.turntableTrimAsset.dispose();
      this.turntableTrimAsset = null;
    }

    // Dispose own materials only
    for (const mat of this.materials.values()) {
      mat.dispose();
    }
    this.materials.clear();

    // Dispose own geometries (tracked at creation; shared wheel geometry tracked once)
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;

    // Clear groups (but don't dispose external children)
    this.fixedKitchenGroup.clear();
    this.turntableGroup.clear();
    this.root.clear();

    this.root.removeFromParent();
    this.floorFallbackGroup = null;
  }

  private _createMaterials(): void {
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x8B6914,
      roughness: 0.9,
      metalness: 0,
    });
    const turntableMat = new THREE.MeshStandardMaterial({
      color: 0x6B4226,
      roughness: 0.85,
      metalness: 0.1,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.95,
      metalness: 0.3,
    });
    const cartMat = new THREE.MeshStandardMaterial({
      color: 0xD4A017,
      roughness: 0.7,
      metalness: 0.1,
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a2a,
      roughness: 0.9,
      metalness: 0,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xFF8C00,
      roughness: 0.7,
      metalness: 0.1,
    });

    this.materials.set('floor', floorMat);
    this.materials.set('turntable', turntableMat);
    this.materials.set('rail', railMat);
    this.materials.set('cart', cartMat);
    this.materials.set('wheel', wheelMat);
    this.materials.set('ember', emberMat);
  }

  private _createFloor(): void {
    // Procedural floor fallback (ocher slab + gold vein). Hidden only after the GLB floor is attached;
    // the dark chasm ring below stays visible as the outer edge.
    const floorFallbackGroup = new THREE.Group();
    floorFallbackGroup.name = 'Story26FloorFallback';
    this.floorFallbackGroup = floorFallbackGroup;

    // Central ocher mine floor (outdoor disc area) — not the turntable disc area
    const floorGeo = this._trackGeo(
      new THREE.PlaneGeometry(
        (STORY26_TURNTABLE_RADIUS_DEV + STORY26_FLOOR_MARGIN_DEV) * 2,
        (STORY26_TURNTABLE_RADIUS_DEV + STORY26_FLOOR_MARGIN_DEV) * 2
      )
    );
    const floorMesh = new THREE.Mesh(floorGeo, this.materials.get('floor')!);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, STORY26_FLOOR_SURFACE_Y_DEV, 0);
    floorFallbackGroup.add(floorMesh);

    // Deep black gap outer ring (decorative, below floor Y)
    const gapGeo = this._trackGeo(
      new THREE.PlaneGeometry(
        (STORY26_TURNTABLE_RADIUS_DEV + STORY26_FLOOR_MARGIN_DEV) * 2 * 1.02,
        (STORY26_TURNTABLE_RADIUS_DEV + STORY26_FLOOR_MARGIN_DEV) * 2 * 1.02
      )
    );
    const gapMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a12,
      roughness: 1.0,
      metalness: 0,
    });
    this.materials.set('gap', gapMat);
    const gapMesh = new THREE.Mesh(gapGeo, gapMat);
    gapMesh.rotation.x = -Math.PI / 2;
    gapMesh.position.set(0, -0.04, 0);
    this.fixedKitchenGroup.add(gapMesh);

    // Gold vein decorative line (outer edge)
    const veinGeo = this._trackGeo(
      new THREE.PlaneGeometry(0.06, (STORY26_TURNTABLE_RADIUS_DEV + STORY26_FLOOR_MARGIN_DEV) * 2 * 0.95)
    );
    const veinMat = new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.95,
      metalness: 0.05,
      transparent: true,
      opacity: 0.35,
    });
    this.materials.set('vein', veinMat);
    const veinMesh = new THREE.Mesh(veinGeo, veinMat);
    veinMesh.rotation.x = -Math.PI / 2;
    veinMesh.position.set(0, -0.005, 0);
    floorFallbackGroup.add(veinMesh);

    this.fixedKitchenGroup.add(floorFallbackGroup);
  }

  private _createTurntable(): void {
    // Turntable disc (wooden)
    const discGeo = this._trackGeo(new THREE.CylinderGeometry(STORY26_TURNTABLE_RADIUS_DEV, STORY26_TURNTABLE_RADIUS_DEV, 0.3, 32));
    const discMat = this.materials.get('turntable')!;
    this.turntableMesh = new THREE.Mesh(discGeo, discMat);
    this.turntableMesh.position.y = -0.15;
    this.turntableGroup.add(this.turntableMesh);

    // Rail ring recessed flush with turntable surface (y <= 0 so rotating pans/chefs never clip)
    const railGeo = this._trackGeo(
      new THREE.TorusGeometry(
        STORY26_TURNTABLE_RAIL_RADIUS_MIN_DEV,
        0.03,
        8,
        24
      )
    );
    const railMat = this.materials.get('rail')!;
    this.railRingMesh = new THREE.Mesh(railGeo, railMat);
    this.railRingMesh.position.y = -0.03;
    this.railRingMesh.rotation.x = -Math.PI / 2;
    this.turntableGroup.add(this.railRingMesh);

    // Wooden plank flush below turntable top
    const plankGeo = this._trackGeo(new THREE.PlaneGeometry(STORY26_TURNTABLE_PLANK_W_DEV, STORY26_TURNTABLE_PLANK_DEV));
    const plankMat = this.materials.get('turntable')!;
    const plankMesh = new THREE.Mesh(plankGeo, plankMat);
    plankMesh.rotation.x = -Math.PI / 2;
    plankMesh.position.set(0, -0.005, 0);
    this.plankMesh = plankMesh;
    this.turntableGroup.add(plankMesh);

    // Central horizontal crossing rail recessed under disc top
    const crossRailGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8));
    const crossRailMat = this.materials.get('rail')!;
    this.centralRailMesh = new THREE.Mesh(crossRailGeo, crossRailMat);
    this.centralRailMesh.position.set(0, -0.04, 0);
    this.centralRailMesh.rotation.x = Math.PI / 2;
    this.turntableGroup.add(this.centralRailMesh);

    // Cart chassis tucked flush below Y0 (`[-0.18, 0]`) so all 7 turntable stations rest unobstructed on Y0
    const cartGeo = this._trackGeo(
      new THREE.BoxGeometry(
        STORY26_CART_BODY_W_HALF_DEV * 2 - 0.02,
        0.18,
        STORY26_CART_BODY_LEN_DEV - 0.04
      )
    );
    const cartMat = this.materials.get('cart')!;
    this.cartBodyMesh = new THREE.Mesh(cartGeo, cartMat);
    this.cartBodyMesh.position.set(0, -0.09, 0);
    this.turntableGroup.add(this.cartBodyMesh);

    // Cart wheels below turntable deck
    this.cartWheels = [];
    const wheelGeo = this._trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8));
    for (let i = 0; i < 2; i++) {
      const wheel = new THREE.Mesh(wheelGeo, this.materials.get('wheel')!);
      wheel.rotation.z = Math.PI / 2;
      const angle = (i / 2) * Math.PI * 2;
      const dist = STORY26_CART_BODY_W_HALF_DEV + 0.08;
      wheel.position.set(
        Math.cos(angle) * dist,
        -0.18,
        Math.sin(angle) * dist + STORY26_CART_BODY_LEN_DEV * 0.5 - 0.45
      );
      this.turntableGroup.add(wheel);
      this.cartWheels!.push(wheel);
    }

    // Base support under disc
    const baseGeo = this._trackGeo(new THREE.CylinderGeometry(0.8, 0.6, 0.1, 16));
    const baseMat = this.materials.get('turntable')!;
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, -0.25, 0);
    this.turntableGroup.add(baseMesh);

    // Ember glow tucked flush below center station Y0
    const emberGeo = this._trackGeo(new THREE.CircleGeometry(0.25, 12));
    const emberMesh = new THREE.Mesh(emberGeo, this.materials.get('ember')!);
    emberMesh.position.set(0, -0.004, 0.1);
    emberMesh.rotation.x = -Math.PI / 2;
    this.turntableGroup.add(emberMesh);

    // Small ambient point light (shadow off, no sudden flicker)
    const pointLight = new THREE.PointLight(0xFF8C00, 0.15, 3, 2);
    pointLight.position.set(0, 0.4, 0.1);
    this.turntableGroup.add(pointLight);
  }

  private async _startTurntableTrimLoad(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s26-turntable-rail-trim-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    const trim = asset.create();
    if (!trim) {
      asset.dispose();
      return;
    }
    trim.name = 'Story26TurntableRailTrimGlb';
    trim.position.set(0, 0, 0);
    trim.scale.setScalar(OC2_GLB25_DECISIONS.story26TurntableScale);
    this.turntableGroup.add(trim);
    this.turntableTrimAsset = asset;
    this.turntableTrimInstance = trim;
    if (this.railRingMesh) this.railRingMesh.visible = false;
    if (this.plankMesh) this.plankMesh.visible = false;
  }

  private _createSouthTrackNotch(): void {
    // South track notch visual: rail at the disc edge (world Z = maxZ = 2.8),
    // showing the gap where rails run off into the chasm (not floor).
    // minX/maxX/minZ/maxZ imported from Story26KitchenLayout (no duplication).
    const { minX, maxX, minZ, maxZ } = STORY26_SOUTH_TRACK_NOTCH_DEV;

    // Rail bar at the disc edge (z = maxZ)
    const railGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8));
    const railMat = this.materials.get('rail')!;
    for (let x = minX; x <= maxX; x += 0.35) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, 0.05, maxZ);
      this.fixedKitchenGroup.add(rail);
    }

    // Vertical support pillar inside the non-walkable notch, clear of turntable station pan_3 (`z <= 2.55`).
    const pillarGeo = this._trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8));
    const pillarMat = this.materials.get('rail')!;
    const pillarZ = Math.min(maxZ - 0.06, minZ + 0.21);
    for (let x = minX; x <= maxX; x += 0.7) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(x, -0.05, pillarZ);
      this.fixedKitchenGroup.add(pillar);
    }
  }

  private _createFixedKitchen(): void {
    // Fixed background rail structures placed strictly outside walkable/station footprints.
    this._createLeftRailPlatform();
    this._createRightCounterRail();
    this._createServiceSpur();
  }

  private _createLeftRailPlatform(): void {
    // Background mine rail beam strictly west of `minX = -5.6` (never on top of `s26_sink`).
    const railGeo = this._trackGeo(new THREE.BoxGeometry(0.14, 0.08, 2.2));
    const railMat = this.materials.get('rail')!;
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.name = 's26_exterior_west_rail';
    rail.position.set(-5.95, 0.025, 0);
    this.fixedKitchenGroup.add(rail);
  }

  private _createRightCounterRail(): void {
    // Background mine rail strictly north of `minZ = -2.8` (never piercing east boards/counters).
    const railGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 0.08, 0.14));
    const railMat = this.materials.get('rail')!;
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.name = 's26_exterior_north_rail';
    rail.position.set(2.8, 0.025, -3.5);
    this.fixedKitchenGroup.add(rail);
  }

  private _createServiceSpur(): void {
    // Background mine spur strictly east of `maxX = 5.6` (never on top of `s26_serving`/`s26_plate_return`).
    const spurGeo = this._trackGeo(new THREE.BoxGeometry(0.8, 0.08, 0.14));
    const spurMat = this.materials.get('rail')!;
    const spur = new THREE.Mesh(spurGeo, spurMat);
    spur.name = 's26_exterior_east_spur';
    spur.position.set(6.15, 0.025, 2.45);
    this.fixedKitchenGroup.add(spur);
  }
}
