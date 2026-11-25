// Story 2-3 left/right kitchens and moving service basket (guest basket) visual.
// API: new Story23SkyVisual(initialShuttleX: number)
//      public root, leftKitchenGroup, rightKitchenGroup, shuttleGroup
//      setShuttleX(x: number), setSkyTravel(distance: number), dispose().
//
// Decks:
//  - left/rightKitchenGroup : shared FIXED center (Story23KitchenLayout.DEV), raised in sky.
//  - shuttleGroup : (x, 0, 3.5) moves the entire behind-guest basket; floor Y0.
// Gemini adds kitchen equipment / center burner / delivery counter directly; no duplicate creation.
//
// Visual:
//  - Bright sky, far balloons / clouds.
//  - Left/right kitchens float; middle sky empty.
//  - Below guest basket: small check table / chair behind/side, background guest as simple
//    decorative silhouette only (no chef function / collision).
//  - Upper delivery desk approach face is interacted with both kitchens, so not covered with
//    railing / table.
//  - No walking bridge from kitchen to guest basket.
//  - No self RAF / timer / physics. setSkyTravel uses only sim distance.
//  - Resource dispose / late-callbacks, no unnecessary GLB load. Decorations lightly grouped.

import * as THREE from 'three';

// Deck sizes from Story23KitchenLayout (DEV)
import {
  STORY23_LEFT_KITCHEN_DEV,
  STORY23_RIGHT_KITCHEN_DEV,
  STORY23_SERVICE_BASKET_DEV,
} from './Story23KitchenLayout';
import {
  getStory23ShuttleBasketLoadError,
  getStory23ShuttleBasketLoadStatus,
  loadStory23ShuttleBasketAsset,
  type LoadedStory23ShuttleBasketAsset,
} from './Story23BasketAssetLoader';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

export class Story23SkyVisual {
  public readonly root: THREE.Group;
  public leftKitchenGroup: THREE.Group;
  public rightKitchenGroup: THREE.Group;
  public shuttleGroup: THREE.Group;

  // Background
  private skyMesh: THREE.Mesh | null = null;
  private cloudsGroup: THREE.Group | null = null;
  private farBalloons: THREE.Mesh[] = [];

  // Descendants
  private decorationsGroup: THREE.Group | null = null;
  private externalBackgroundGroup: THREE.Group | null = null;

  private disposed = false;
  private skyTravel = 0;

  // Story22 #10 방식: 이 파일에서 생성한 지오메트리/머티리얼만 추적해 해제한다.
  // (root traverse는 Gemini가 공개 덱 그룹에 붙인 외부 설비까지 dispose할 수 있어 채택 안 함)
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  // Story 2-3 basket skin GLB (optional). The procedural shell stays until the real skin is attached.
  private basketSkin: LoadedStory23ShuttleBasketAsset | null = null;
  private basketSkinLoad: Promise<void> | null = null;
  private basketSkinFailed = false;
  private basketShellFallbackGroup: THREE.Group | null = null;
  private readonly proceduralDiningTableMeshes: THREE.Mesh[] = [];
  private diningCheckeredAsset: LoadedOc2Glb25Asset | null = null;
  private diningCheckeredInstance: THREE.Group | null = null;
  // cloudsGroup에 옮긴 구름의 기준 x (setSkyTravel 순수 함수용)
  private cloudBaseX: number[] = [];

  constructor(initialShuttleX: number) {
    this.root = new THREE.Group();
    this.root.name = 'Story23SkyVisual';

    // Public deck groups: floor Y0
    this.leftKitchenGroup = new THREE.Group();
    this.leftKitchenGroup.name = 'Story23LeftKitchen';

    this.rightKitchenGroup = new THREE.Group();
    this.rightKitchenGroup.name = 'Story23RightKitchen';

    this.shuttleGroup = new THREE.Group();
    this.shuttleGroup.name = 'Story23Shuttle';

    this._createSkyBackground();
    this._createLeftKitchen();
    this._createRightKitchen();
    this._createShuttle();
    this._createBaseDecorations();
    this._createExternalBackground();

    // Apply initial shuttle pose
    this.setShuttleX(initialShuttleX);

    // Optional GLB skin: never blocks the scene; the procedural shell stays on any failure.
    this._startBasketSkinLoad();
    void this._loadDiningCheckeredGlb();
  }

  public setShuttleX(x: number): void {
    if (this.disposed) return;
    // Finite absolute position only; preserve existing children/equipment.
    if (Number.isFinite(x)) {
      this.shuttleGroup.position.set(x, 0, STORY23_SERVICE_BASKET_DEV.z);
    }
  }

  public setSkyTravel(distance: number): void {
    if (this.disposed) return;
    this.skyTravel = distance;
    // Express distant-cloud visual flow by shifting cloud positions.
    // No own motion/time progression; only visual feedback of sim distance.
    this._updateClouds(this.skyTravel);
  }

  /** Reports whether the Story 2-3 basket skin GLB finished loading (shared loader status). */
  public getGlbLoadStatus(): boolean {
    return getStory23ShuttleBasketLoadStatus();
  }

  /** Reports the last Story 2-3 basket skin load error, or null. */
  public getGlbLoadError(): string | null {
    return getStory23ShuttleBasketLoadError();
  }

  private _startBasketSkinLoad(): void {
    if (this.disposed || this.basketSkinLoad) return;
    const loadPromise = loadStory23ShuttleBasketAsset()
      .then((asset) => {
        if (this.disposed) {
          // Late-arriving skin after dispose: release it and do not attach.
          asset.dispose();
          return;
        }
        this.basketSkin = asset;
        // Attach to the moving shuttle parent so setShuttleX keeps carrying the skin.
        this.shuttleGroup.add(asset.skin);
        // Hide only the procedural shell; the deck and external stations stay untouched.
        if (this.basketShellFallbackGroup) {
          this.basketShellFallbackGroup.visible = false;
        }
      })
      .catch(() => {
        // GLB missing or failed: keep the procedural shell so play is never blocked.
        if (!this.disposed) this.basketSkinFailed = true;
      })
      .finally(() => {
        this.basketSkinLoad = null;
      });
    this.basketSkinLoad = loadPromise;
  }

  /** Main-lineage status API: loading until the skin attaches or fails; 'disposed' after dispose(). */
  public getShuttleBasketLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    if (this.basketSkin) return 'loaded';
    if (this.basketSkinFailed) return 'failed';
    return 'loading';
  }

  /** Main-lineage API: the mounted GLB skin root(s), empty until the skin is attached. */
  public getMountedProps(): readonly THREE.Object3D[] {
    return this.basketSkin ? [this.basketSkin.skin] : [];
  }

  /**
   * Minimum clearance between the S23_ShuttleBasket_Skin front edge (world Z = 3.5 - 1.341 = 2.159)
   * and the chef walking deck edge (world Z = 1.40): 2.159 - 1.40 = 0.759u.
   */
  public getShuttleBasketMinClearanceToChefDeck(): number {
    return 0.759;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Release the attached skin once; a late-arriving load releases itself in its own callback.
    if (this.basketSkin) {
      this.basketSkin.dispose();
      this.basketSkin = null;
    }
    this.basketSkinLoad = null;
    this.diningCheckeredInstance?.removeFromParent();
    this.diningCheckeredInstance = null;
    this.diningCheckeredAsset?.dispose();
    this.diningCheckeredAsset = null;
    this.proceduralDiningTableMeshes.length = 0;

    for (const geo of this.ownedGeometries) geo.dispose();
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedMaterials.length = 0;

    this.root.removeFromParent();
    this.root.clear();

    this.skyMesh = null;
    this.cloudsGroup = null;
    this.farBalloons = [];
    this.decorationsGroup = null;
    this.externalBackgroundGroup = null;
    this.basketShellFallbackGroup = null;
  }

  private _trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private _trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private _createSkyBackground(): void {
    // Bright sky plane behind the gondola (not a floor)
    const skyMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x87CEEB,
      roughness: 0.9,
      metalness: 0,
    }));
    const skyGeo = this._trackGeo(new THREE.PlaneGeometry(90, 42));
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    // 수직 배경막: 주석 "behind the gondola (not a floor)"과 일치
    this.skyMesh.position.set(0, 2, -12);
    this.skyMesh.castShadow = false;
    this.root.add(this.skyMesh);

    const horizonGeo = this._trackGeo(new THREE.PlaneGeometry(120, 90));
    const horizonMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0xaedbf5,
    }));
    const horizonBed = new THREE.Mesh(horizonGeo, horizonMat);
    horizonBed.name = 'Story23SkyHorizonBed';
    horizonBed.rotation.x = -Math.PI / 2;
    horizonBed.position.set(0, -3.2, 0);
    this.root.add(horizonBed);

    // Clouds group (dynamically shifted by setSkyTravel)
    this.cloudsGroup = new THREE.Group();
    this.cloudsGroup.name = 'Story23Clouds';
    this.root.add(this.cloudsGroup);

    // Far balloons
    const balloonMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.9,
      metalness: 0,
    }));
    const balloonGeo = this._trackGeo(new THREE.IcosahedronGeometry(0.7, 1));
    const balloonPositions: [number, number, number][] = [
      [-7, -1.2, -6.5],
      [0, -1.5, -7.5],
      [7, -1.2, -6.5],
      [-5, -1.8, 4.5],
      [5, -1.8, 4.5],
      [-2, -1.3, 6.8],
      [3, -1.3, 6.8],
    ];
    for (const [bx, by, bz] of balloonPositions) {
      const balloon = new THREE.Mesh(balloonGeo, balloonMat);
      balloon.position.set(bx, by, bz);
      balloon.scale.set(1.3, 0.55, 0.9);
      balloon.castShadow = false;
      this.root.add(balloon);
      this.farBalloons.push(balloon);
    }
  }

  private _createLeftKitchen(): void {
    // Floating left kitchen group: fixed center, floor surface flush at Y0 so chefs/items align.
    this.leftKitchenGroup.position.set(
      STORY23_LEFT_KITCHEN_DEV.x,
      0,
      STORY23_LEFT_KITCHEN_DEV.z
    );

    const group = new THREE.Group();
    group.name = 'Story23LeftKitchenShell';

    // Rectangular wooden floor flush at Y0 + wicker skirt below so perimeter never pierces stations.
    const deckGeo = this._trackGeo(
      new THREE.BoxGeometry(STORY23_LEFT_KITCHEN_DEV.width, 0.14, STORY23_LEFT_KITCHEN_DEV.depth)
    );
    const deckMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    }));
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.07;
    group.add(deck);

    const wickerMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x7c5a3c,
      roughness: 0.88,
      metalness: 0,
    }));
    const wickerGeo = this._trackGeo(new THREE.BoxGeometry(
      STORY23_LEFT_KITCHEN_DEV.width - 0.16,
      0.34,
      STORY23_LEFT_KITCHEN_DEV.depth - 0.16
    ));
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = -0.31;
    group.add(base);

    // Cream railing trim flush below Y0 along the outer deck rim (never protruding through stations).
    const railMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    }));
    const railXGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.24, 8).rotateZ(Math.PI / 2));
    const railZGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.24, 8).rotateX(Math.PI / 2));
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.24, 8));

    const northRail = new THREE.Mesh(railXGeo, railMat);
    northRail.position.set(0, -0.04, 2.12);
    group.add(northRail);
    const southRail = new THREE.Mesh(railXGeo, railMat);
    southRail.position.set(0, -0.04, -2.12);
    group.add(southRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(2.12, -0.04, 0);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-2.12, -0.04, 0);
    group.add(westRail);

    // Corner posts below deck top Y0
    const corners: [number, number][] = [
      [-2.12, -2.12],
      [2.12, -2.12],
      [-2.12, 2.12],
      [2.12, 2.12],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(cx, -0.12, cz);
      group.add(post);
    }

    this.leftKitchenGroup.add(group);
    this.root.add(this.leftKitchenGroup);
  }

  private _createRightKitchen(): void {
    // Floating right kitchen group: fixed center, floor surface flush at Y0 so chefs/items align.
    this.rightKitchenGroup.position.set(
      STORY23_RIGHT_KITCHEN_DEV.x,
      0,
      STORY23_RIGHT_KITCHEN_DEV.z
    );

    const group = new THREE.Group();
    group.name = 'Story23RightKitchenShell';

    // Rectangular wooden floor flush at Y0 + wicker skirt below so perimeter never pierces stations.
    const deckGeo = this._trackGeo(
      new THREE.BoxGeometry(STORY23_RIGHT_KITCHEN_DEV.width, 0.14, STORY23_RIGHT_KITCHEN_DEV.depth)
    );
    const deckMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    }));
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.07;
    group.add(deck);

    const wickerMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x7c5a3c,
      roughness: 0.88,
      metalness: 0,
    }));
    const wickerGeo = this._trackGeo(new THREE.BoxGeometry(
      STORY23_RIGHT_KITCHEN_DEV.width - 0.16,
      0.34,
      STORY23_RIGHT_KITCHEN_DEV.depth - 0.16
    ));
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = -0.31;
    group.add(base);

    // Cream railing trim flush below Y0 along the outer deck rim.
    const railMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    }));
    const railXGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.94, 8).rotateZ(Math.PI / 2));
    const railZGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.94, 8).rotateX(Math.PI / 2));
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.24, 8));

    const northRail = new THREE.Mesh(railXGeo, railMat);
    northRail.position.set(0, -0.04, 2.47);
    group.add(northRail);
    const southRail = new THREE.Mesh(railXGeo, railMat);
    southRail.position.set(0, -0.04, -2.47);
    group.add(southRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(2.47, -0.04, 0);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-2.47, -0.04, 0);
    group.add(westRail);

    // Corner posts below deck top Y0
    const corners: [number, number][] = [
      [-2.47, -2.47],
      [2.47, -2.47],
      [-2.47, 2.47],
      [2.47, 2.47],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(cx, -0.12, cz);
      group.add(post);
    }

    this.rightKitchenGroup.add(group);
    this.root.add(this.rightKitchenGroup);
  }

  private _createShuttle(): void {
    // Guest basket: golden wood floor at Y0, wicker basket, cream railing.
    // Upper delivery desk approach face is interacted with both kitchens, so not covered.
    this.shuttleGroup.position.set(0, 0, STORY23_SERVICE_BASKET_DEV.z);

    const group = new THREE.Group();
    group.name = 'Story23ShuttleProcedural';

    // Golden wooden floor (top Y0). The deck stays visible; the GLB skin replaces only the shell.
    const floorMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x8B6914,
      roughness: 0.9,
      metalness: 0,
    }));
    const floorGeo = this._trackGeo(new THREE.BoxGeometry(STORY23_SERVICE_BASKET_DEV.width, 0.12, STORY23_SERVICE_BASKET_DEV.depth));
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.06;
    group.add(floor);

    // Procedural shell fallback (wicker body + outer/south rim railing). Kept visible until the GLB skin
    // is loaded, validated and attached; then only this subgroup is hidden.
    const shellGroup = new THREE.Group();
    shellGroup.name = 'Story23ShuttleShellFallback';
    this.basketShellFallbackGroup = shellGroup;

    // Wicker basket underside skirt below the floor slab
    const wickerMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x8B7355,
      roughness: 0.85,
      metalness: 0,
    }));
    const wickerGeo = this._trackGeo(
      new THREE.BoxGeometry(STORY23_SERVICE_BASKET_DEV.width - 0.16, 0.28, STORY23_SERVICE_BASKET_DEV.depth - 0.16)
    );
    const base = new THREE.Mesh(wickerGeo, wickerMat);
    base.position.y = -0.26;
    shellGroup.add(base);

    // Cream railing trim: north(-Z) delivery approach face stays open; outer rims sit clear of stations.
    const railMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xF5E6C8,
      roughness: 0.9,
      metalness: 0,
    }));
    const railXGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 4.24, 8).rotateZ(Math.PI / 2));
    const railZGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.84, 8).rotateX(Math.PI / 2));
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.24, 8));

    const southGuestRail = new THREE.Mesh(railXGeo, railMat);
    southGuestRail.position.set(0, -0.04, 1.42);
    shellGroup.add(southGuestRail);
    const eastRail = new THREE.Mesh(railZGeo, railMat);
    eastRail.position.set(2.12, -0.04, 0);
    shellGroup.add(eastRail);
    const westRail = new THREE.Mesh(railZGeo, railMat);
    westRail.position.set(-2.12, -0.04, 0);
    shellGroup.add(westRail);

    // Corner posts outside deck bounds below Y0 (south approach corners only at +Z).
    const corners: [number, number][] = [
      [-2.12, 1.42],
      [2.12, 1.42],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(cx, -0.12, cz);
      shellGroup.add(post);
    }

    group.add(shellGroup);
    this.shuttleGroup.add(group);
    this.root.add(this.shuttleGroup);
  }

  private _createBaseDecorations(): void {
    this.decorationsGroup = new THREE.Group();
    this.decorationsGroup.name = 'Story23Decorations';
    this.root.add(this.decorationsGroup);

    // Place guest dining props cleanly inside the open center gap between kitchens (never inside left/right kitchens).
    const tableMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xE8D5B7,
      roughness: 0.8,
      metalness: 0,
    }));
    const tableTopGeo = this._trackGeo(new THREE.BoxGeometry(0.9, 0.04, 0.5));
    const tableTop = new THREE.Mesh(tableTopGeo, tableMat);
    tableTop.position.set(-0.35, 0.08, -3.65);
    this.proceduralDiningTableMeshes.push(tableTop);
    this.decorationsGroup.add(tableTop);
    const tableLegGeo = this._trackGeo(new THREE.BoxGeometry(0.04, 0.06, 0.04));
    const tableLegPositions: [number, number][] = [
      [-0.4, -0.2],
      [0.4, -0.2],
      [-0.4, 0.2],
      [0.4, 0.2],
    ];
    for (const [lx, lz] of tableLegPositions) {
      const tableLeg = new THREE.Mesh(tableLegGeo, tableMat);
      tableLeg.position.set(-0.35 + lx, 0.03, -3.65 + lz);
      this.proceduralDiningTableMeshes.push(tableLeg);
      this.decorationsGroup.add(tableLeg);
    }

    // Chair in open center gap facing table (clear of both left x<=-1.4 and right x>=0.7 kitchens)
    const chairMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xE8D5B7,
      roughness: 0.8,
      metalness: 0,
    }));
    const chairSeatGeo = this._trackGeo(new THREE.BoxGeometry(0.3, 0.02, 0.3));
    const chairLegGeo = this._trackGeo(new THREE.BoxGeometry(0.02, 0.06, 0.02));
    const seat = new THREE.Mesh(chairSeatGeo, chairMat);
    seat.position.set(-0.35, 0.07, -3.15);
    this.decorationsGroup.add(seat);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const leg = new THREE.Mesh(chairLegGeo, chairMat);
      leg.position.set(-0.35 + Math.cos(a) * 0.12, 0.03, -3.15 + Math.sin(a) * 0.12);
      this.decorationsGroup.add(leg);
    }

    // Background guest silhouette behind the open center table (clear of left/right kitchens and shuttle)
    const guestMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xF0E0C8,
      roughness: 0.9,
      metalness: 0,
    }));
    const body = new THREE.Mesh(
      this._trackGeo(new THREE.CylinderGeometry(0.15, 0.2, 0.4, 8)),
      guestMat
    );
    body.position.set(-0.35, 0.2, -4.12);
    body.scale.set(1, 1.3, 1);
    this.decorationsGroup.add(body);
    const head = new THREE.Mesh(
      this._trackGeo(new THREE.SphereGeometry(0.12, 8, 8)),
      guestMat
    );
    head.position.set(-0.35, 0.6, -4.12);
    this.decorationsGroup.add(head);
  }

  private _createExternalBackground(): void {
    this.externalBackgroundGroup = new THREE.Group();
    this.externalBackgroundGroup.name = 'Story23ExternalBackground';
    this.root.add(this.externalBackgroundGroup);

    // Far distant horizon ridges safely sunk far below kitchen altitude (`y = -4.2`) so sky stays clean.
    const hillMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0x6f8c73,
      roughness: 0.92,
      metalness: 0,
    }));
    const hillGeo = this._trackGeo(new THREE.CylinderGeometry(4.2, 4.8, 0.4, 20));
    const hill1 = new THREE.Mesh(hillGeo, hillMat);
    hill1.position.set(-5.5, -4.2, -10.5);
    hill1.scale.set(2.2, 1, 0.95);
    this.externalBackgroundGroup.add(hill1);
    const hill2 = new THREE.Mesh(hillGeo, hillMat);
    hill2.position.set(5.5, -4.2, -10.0);
    hill2.scale.set(2.0, 1, 0.9);
    this.externalBackgroundGroup.add(hill2);

    // Exterior southern guest dining terrace (`z = 3.35`, outside shuttle lane) supporting checkered dining set.
    const terraceGeo = this._trackGeo(new THREE.BoxGeometry(3.8, 0.28, 2.1));
    const terraceMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xb98d5b,
      roughness: 0.86,
      metalness: 0.02,
    }));
    const guestTerrace = new THREE.Mesh(terraceGeo, terraceMat);
    guestTerrace.name = 'Story23SouthGuestDiningTerrace';
    guestTerrace.position.set(0, -0.19, 3.35);
    guestTerrace.receiveShadow = true;
    this.externalBackgroundGroup.add(guestTerrace);

    // Distant mountains / cloud band
    const cloudMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xF0E8E0,
      roughness: 0.9,
      metalness: 0,
    }));
    const cloudGeo = this._trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 12));
    // 구름은 cloudsGroup 소속 (setSkyTravel이 움직임). 둘 다 root 자식이라 월드 위치 유지.
    const cloud1 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud1.position.set(-2, 0.015, -5);
    cloud1.scale.set(1.5, 1, 1.2);
    this.cloudsGroup?.add(cloud1);
    this.cloudBaseX.push(-2);
    const cloud2 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud2.position.set(2, 0.015, -5);
    cloud2.scale.set(1.2, 1, 1.0);
    this.cloudsGroup?.add(cloud2);
    this.cloudBaseX.push(2);
  }

  // distance 순수 함수 (Story22 #12 방식): 고정 증분 이동 없음, baseX 기준 [-10, 10) 래핑
  private _updateClouds(distance: number): void {
    if (!this.cloudsGroup) return;
    for (let i = 0; i < this.cloudsGroup.children.length; i += 1) {
      const cloud = this.cloudsGroup.children[i] as THREE.Mesh;
      if (!cloud?.isMesh) continue;
      const baseX = this.cloudBaseX[i] ?? 0;
      const raw = baseX - distance * 0.3;
      cloud.position.x = -10 + ((((raw + 10) % 20) + 20) % 20);
    }
  }

  private async _loadDiningCheckeredGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s23-dining-checkered-v01.glb');
    if (!asset) return;
    if (this.disposed || !this.decorationsGroup) {
      asset.dispose();
      return;
    }
    const table = asset.create();
    if (!table) {
      asset.dispose();
      return;
    }
    table.name = 'Story23DiningCheckeredGlb';
    table.position.set(0, -0.05, 3.35);
    table.scale.setScalar(1.0);
    this.decorationsGroup.add(table);
    this.diningCheckeredAsset = asset;
    this.diningCheckeredInstance = table;
    for (const mesh of this.proceduralDiningTableMeshes) {
      mesh.visible = false;
    }
  }
}