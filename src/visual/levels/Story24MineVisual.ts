// Story 2-4 mine mine floor / bridge / background (visual)
// API: new Story24MineVisual()
//      public root, leftLedgeGroup, rightLedgeGroup, bridgeGroup
//      setAtmosphereTime(simulationSeconds: number), dispose()
//
// 장칙: 각 그룹의 중심/치수는 Story24KitchenLayout.ts 그대로, 바닥Y0.
//  - LEFT_LEDGE_DEV   = { x: -2.8, z: 0, width: 3.5, depth: 6.3 }
//  - RIGHT_LEDGE_DEV  = { x: 2.8, z: 0, width: 3.5, depth: 6.3 }
//  - BRIDGE_DEV       = { x: 0, z: 2.8, width: 2.1, depth: 0.7 }
// 바닥Y0에 둔다. 장비/작업대/상자/배식·소화기/셰프는 다음 gameplay worker 소유.
//
// Visual:
//  - 좌우 황토빛 돌바닥(3.5x6.3)
//  - 중앙 어두운 깊은 틈(wide floorplane으로 메우지 않음)
//  - 아래 나무다리(폭2.1·깊이.7): 다리면은 실제 바닥Y0에 접하며 끝이 양쪽 ledge와 맞닿는다
//  - 거친단면 바위벽/낮은 흩어진 돌은 walkable footprint 밖/아래에 배치
//  - 우측 북쪽 바닥 파임은 장식으로만 비슷하게 만들되 공유충돌범위는 크게 깎지 않음
//  - 배경 철로/터널 실루엣, 뒤쪽 높이, 좌측 배식밖 손님식당 장식
//  - 따뜻한 광산 등: emissive 위주 + 작은 pointlight (shadow off, fast flicker 없음)
//  - setAtmosphereTime은 sim시간의 아주 작은 따뜻한빛 변화 정도, 기본 정적도 좋음
//  - 자체 RAF/timer/camera/renderer 없음. 주방이나 바닥을 움직이지 않음
//  - H255 대상: 장식 geometry/material 묶음과 dispose 안전성 구현 책임

import * as THREE from 'three';
import {
  STORY24_LEFT_LEDGE_DEV,
  STORY24_RIGHT_LEDGE_DEV,
  STORY24_BRIDGE_DEV,
} from './Story24KitchenLayout';
import {
  loadStory24MineShellAsset,
  getGlbLoadStatus,
  getGlbLoadError,
  type LoadedStory24MineShellAsset,
} from './Story24MineShellAssetLoader';

export class Story24MineVisual {
  public root: THREE.Group;
  public leftLedgeGroup: THREE.Group;
  public rightLedgeGroup: THREE.Group;
  public bridgeGroup: THREE.Group;

  // Deck geometry/material pools (shared, prevent double-dispose)
  private static readonly deckGeometry = new THREE.BoxGeometry(1, 0.15, 1);
  private static readonly rockGeometry = new THREE.CylinderGeometry(0.3, 0.4, 0.4, 6);

  private deckMaterial: THREE.MeshStandardMaterial | null = null;
  private rockMaterial: THREE.MeshStandardMaterial | null = null;
  private bridgeMaterial: THREE.MeshStandardMaterial | null = null;
  // Dark crevice floor (own material/geometry so dispose can release them)
  private creviceMaterial: THREE.MeshStandardMaterial | null = null;
  private creviceGeometry: THREE.BufferGeometry | null = null;

  private disposed = false;
  private asset?: LoadedStory24MineShellAsset;
  private _pendingAssetLoad?: Promise<LoadedStory24MineShellAsset>;
  private readonly proceduralMeshes = new Set<THREE.Mesh>();

  // Owned geometry/material tracking (Story22 decision 10 pattern):
  // every geometry/material created in this file is tracked so dispose()
  // has a single release path. The static shared deck/rock geometries are
  // class constants and are never disposed here; only their clones are tracked.
  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];

  constructor(asset?: LoadedStory24MineShellAsset) {
    this.root = new THREE.Group();
    this.root.name = 'Story24MineVisual';

    this.leftLedgeGroup = new THREE.Group();
    this.leftLedgeGroup.name = 'LeftLedge';
    this.rightLedgeGroup = new THREE.Group();
    this.rightLedgeGroup.name = 'RightLedge';
    this.bridgeGroup = new THREE.Group();
    this.bridgeGroup.name = 'Bridge';

    this._createMaterials();
    this._createGround();       // dark deep crevice floor
    this._createLeftLedge();
    this._createRightLedge();
    this._createBridge();
    this._createRockWalls();
    this._createScatteredRocks();
    this._createIronRail();
    this._createBackSilhouette();
    this._createTimberPillars();
    this._createMineLamp();
    this._createRestaurantDecor();

    this.asset = asset;

    // Collect procedural meshes before external code adds equipment to groups.
    // When the GLB loader resolves, only meshes in this Set are hidden; the
    // public leftLedgeGroup/rightLedgeGroup/bridgeGroup stay visible for
    // external device parent use, and asset.environment is never added here.
    this.root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        this.proceduralMeshes.add(node);
      }
    });
    this.leftLedgeGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        this.proceduralMeshes.add(node);
      }
    });
    this.rightLedgeGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        this.proceduralMeshes.add(node);
      }
    });
    this.bridgeGroup.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        this.proceduralMeshes.add(node);
      }
    });

    if (asset) {
      this._useAsset(asset);
    } else if (!this.disposed) {
      this._startAssetLoad();
    }
  }

  private _startAssetLoad(): void {
    if (this.disposed || this._pendingAssetLoad) {
      return;
    }
    const loadPromise = loadStory24MineShellAsset();
    this._pendingAssetLoad = loadPromise;
    loadPromise
      .then((resolvedAsset) => {
        if (this.disposed) {
          // Late-arriving asset after dispose: dispose it and do not attach.
          resolvedAsset.dispose();
          return;
        }
        this.asset = resolvedAsset;
        this._useAsset(resolvedAsset);
      })
      .catch(() => {
        // GLB missing or failed: keep existing procedural background; no error.
      })
      .finally(() => {
        this._pendingAssetLoad = undefined;
      });
  }

  public setAtmosphereTime(simulationSeconds: number): void {
    if (this.disposed) return;
    // Very small warm light change based on sim time; default static is fine.
    // Keep this purely visual, no RAF/timer/physics.
    const warmth = 0.85 + 0.15 * Math.sin(simulationSeconds * 0.02);
    this._updateLampWarmth(warmth);
  }

  /** Shared class-level loader status. */
  public getGlbLoadStatus(): boolean {
    return getGlbLoadStatus();
  }

  public getGlbLoadError(): string | null {
    return getGlbLoadError();
  }

  private _useAsset(asset: LoadedStory24MineShellAsset): void {
    // Use real GLB root as primary; hide only procedural meshes I created.
    // Public groups (leftLedgeGroup/rightLedgeGroup/bridgeGroup) may be used
    // as external device parent, so they stay visible.
    this.root.add(asset.environment);

    // Hide only the procedural meshes I created (collected in the constructor),
    // not the public group containers or asset.environment.
    for (const mesh of this.proceduralMeshes) {
      mesh.visible = false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Dispose the loader asset if it was used
    if (this.asset) {
      this.asset.dispose();
      this.asset = undefined;
    }

    // Remove all groups
    this.root.removeFromParent();

    // Release every tracked geometry/material once (Set dedup guards
    // against the same resource being tracked twice). This is the only
    // dispose path for file-owned resources; the static shared
    // deck/rock geometries are class constants and are not disposed.
    for (const geo of new Set(this.ownedGeometries)) {
      geo.dispose();
    }
    this.ownedGeometries.length = 0;
    for (const mat of new Set(this.ownedMaterials)) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    this.deckMaterial = null;
    this.rockMaterial = null;
    this.bridgeMaterial = null;
    this.creviceMaterial = null;
    this.creviceGeometry = null;
    this._lampMat = null;
    this._lampLight = null;
    this.proceduralMeshes.clear();

    // Clear groups
    this.leftLedgeGroup.clear();
    this.rightLedgeGroup.clear();
    this.bridgeGroup.clear();
    this.root.clear();

    this.leftLedgeGroup = null as unknown as THREE.Group;
    this.rightLedgeGroup = null as unknown as THREE.Group;
    this.bridgeGroup = null as unknown as THREE.Group;
    this.root = null as unknown as THREE.Group;
  }

  private _createMaterials(): void {
    // Deck material: ochre stone floor (left/right ledges)
    const deckMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xB87333,
      roughness: 0.85,
      metalness: 0,
    }));
    // Bridge material: wood
    const bridgeMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x8B6914,
      roughness: 0.9,
      metalness: 0,
    }));
    // Rock material: gray granite
    const rockMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x6a6a6a,
      roughness: 0.95,
      metalness: 0,
    }));

    this.deckMaterial = deckMat;
    this.rockMaterial = rockMat;
    this.bridgeMaterial = bridgeMat;

  }

  private _createGround(): void {
    // Central dark deep crevice floor (not a wide floorplane filling everything).
    // Laid flat (rotation.x = -PI/2) and slightly below Y0 so it reads as a
    // recessed dark gap between the ledges; dark material per header intent.
    this.creviceMaterial = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x14141c,
      roughness: 1,
      metalness: 0,
    }));
    this.creviceGeometry = this.trackGeo(new THREE.PlaneGeometry(4.2, 6.3));
    const creviceMesh = new THREE.Mesh(this.creviceGeometry, this.creviceMaterial);
    creviceMesh.position.set(0, -0.05, 0);
    creviceMesh.rotation.x = -Math.PI / 2;
    this.root.add(creviceMesh);
  }

  private _createLeftLedge(): void {
    // Ledge: floor Y0
    this.leftLedgeGroup.position.set(STORY24_LEFT_LEDGE_DEV.x, 0, STORY24_LEFT_LEDGE_DEV.z);

    const group = new THREE.Group();
    group.name = 'LeftLedgeDeck';

    const geo = this.trackGeo(Story24MineVisual.deckGeometry.clone());
    geo.scale(STORY24_LEFT_LEDGE_DEV.width, 1, STORY24_LEFT_LEDGE_DEV.depth);
    const mesh = new THREE.Mesh(geo, this.deckMaterial ?? undefined);
    mesh.position.y = -0.075;
    group.add(mesh);

    // Edge trim (small border)
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.9 }));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.04, 0.06));
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0, 0.02, STORY24_LEFT_LEDGE_DEV.depth / 2);
    group.add(trim);

    this.leftLedgeGroup.add(group);
    this.root.add(this.leftLedgeGroup);
  }

  private _createRightLedge(): void {
    // Ledge: floor Y0
    this.rightLedgeGroup.position.set(STORY24_RIGHT_LEDGE_DEV.x, 0, STORY24_RIGHT_LEDGE_DEV.z);

    const group = new THREE.Group();
    group.name = 'RightLedgeDeck';

    const geo = this.trackGeo(Story24MineVisual.deckGeometry.clone());
    geo.scale(STORY24_RIGHT_LEDGE_DEV.width, 1, STORY24_RIGHT_LEDGE_DEV.depth);
    const mesh = new THREE.Mesh(geo, this.deckMaterial ?? undefined);
    mesh.position.y = -0.075;
    group.add(mesh);

    // Edge trim (small border)
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.9 }));
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.04, 0.06));
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0, 0.02, STORY24_RIGHT_LEDGE_DEV.depth / 2);
    group.add(trim);

    this.rightLedgeGroup.add(group);
    this.root.add(this.rightLedgeGroup);
  }

  private _createBridge(): void {
    // Bridge: floor Y0, width 2.1, depth 0.7
    this.bridgeGroup.position.set(STORY24_BRIDGE_DEV.x, 0, STORY24_BRIDGE_DEV.z);

    const group = new THREE.Group();
    group.name = 'BridgeDeck';

    const geo = this.trackGeo(Story24MineVisual.deckGeometry.clone());
    geo.scale(STORY24_BRIDGE_DEV.width, 1, STORY24_BRIDGE_DEV.depth);
    const mesh = new THREE.Mesh(geo, this.bridgeMaterial ?? undefined);
    mesh.position.y = -0.075;
    group.add(mesh);

    // Rail posts along the bridge edges
    const postMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8 }));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6));
    const halfWidth = STORY24_BRIDGE_DEV.width / 2;
    const halfDepth = STORY24_BRIDGE_DEV.depth / 2;

    // Rail posts at the front and back edges
    const railPositions = [
      [-halfWidth, 0.1, -halfDepth],
      [halfWidth, 0.1, -halfDepth],
      [-halfWidth, 0.1, halfDepth],
      [halfWidth, 0.1, halfDepth],
    ];
    for (const pos of railPositions) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(pos[0], pos[1], pos[2]);
      group.add(post);
    }

    this.bridgeGroup.add(group);
    this.root.add(this.bridgeGroup);
  }

  private _createRockWalls(): void {
    // Rough rock walls / low scattered rocks placed outside/below walkable footprint
    const positions = [
      [-5.0, 0, -4.0],
      [5.0, 0, -4.0],
      [-4.5, 0, 4.0],
      [4.5, 0, 4.0],
      [-5.5, 0, 2.0],
      [5.5, 0, 2.0],
    ];
    for (const pos of positions) {
      const geo = this.trackGeo(Story24MineVisual.rockGeometry.clone());
      geo.scale(1.2, 1, 0.8);
      const mesh = new THREE.Mesh(geo, this.rockMaterial ?? undefined);
      mesh.position.set(pos[0], pos[1], pos[2]);
      this.root.add(mesh);
    }
  }

  private _createScatteredRocks(): void {
    // Low scattered rocks (decorative, below walkable footprint)
    const positions = [
      [-3.5, 0, -3.5],
      [3.5, 0, -3.5],
      [-3.5, 0, 3.5],
      [3.5, 0, 3.5],
      [0, 0, -3.5],
      [0, 0, 3.5],
    ];
    for (const pos of positions) {
      const geo = this.trackGeo(Story24MineVisual.rockGeometry.clone());
      geo.scale(0.7, 0.7, 0.5);
      const mesh = new THREE.Mesh(geo, this.rockMaterial ?? undefined);
      mesh.position.set(pos[0], pos[1], pos[2]);
      this.root.add(mesh);
    }
  }

  private _createIronRail(): void {
    // Back elevated iron rail / tunnel silhouette (not connected to bridge in front)
    const railMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.7, metalness: 0.3 }));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.15, 2.5, 12));
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 1.2, -6.5);
    this.root.add(rail);

    // Tunnel silhouette (dark, elevated)
    const tunnelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1a2a, roughness: 0.9, metalness: 0 }));
    const tunnelGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 1.2, 10));
    const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat);
    tunnel.position.set(0, 0.2, -6.8);
    this.root.add(tunnel);
  }

  private _createBackSilhouette(): void {
    // Back elevated iron/rail silhouette (if any)
    const mat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.8, metalness: 0 }));
    const geo = this.trackGeo(new THREE.BoxGeometry(0.3, 0.3, 1.5));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-2.5, 0.5, -5.0);
    this.root.add(mesh);

    const mesh2 = new THREE.Mesh(this.trackGeo(geo.clone()), mat);
    mesh2.position.set(2.5, 0.5, -5.0);
    this.root.add(mesh2);
  }

  private _createTimberPillars(): void {
    // Place mine timber supports strictly outside both kitchen ledges (`|x| > 4.55, |z| > 3.15`).
    const mat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 }));
    const geo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6));
    const positions = [
      [-5.05, 0.75, -3.65],
      [5.05, 0.75, -3.65],
      [-5.05, 0.75, 3.65],
      [5.05, 0.75, 3.65],
    ];
    for (const pos of positions) {
      const pillar = new THREE.Mesh(geo, mat);
      pillar.position.set(pos[0], pos[1], pos[2]);
      this.root.add(pillar);
    }

    // Safety rope spanning the north chasm edge strictly between `x in [-0.95, 0.95]` (`z = -3.35`).
    const ropeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 }));
    const ropeGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8));
    ropeGeo.rotateZ(Math.PI / 2);
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.position.set(0, 0.15, -3.35);
    this.root.add(rope);
  }

  private _createMineLamp(): void {
    // Warm mine lamp: emissive material + small point light (shadow off)
    const lampMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0xff8844,
      emissive: 0xff6633,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      metalness: 0.2,
    }));
    const lampGeo = this.trackGeo(new THREE.SphereGeometry(0.3, 12, 12));
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(-2.5, 2.0, -4.5);
    this.root.add(lamp);

    // Point light
    const light = new THREE.PointLight(0xff8844, 0.4, 3, 2);
    light.position.set(-2.5, 2.5, -4.5);
    this.root.add(light);

    // Light warmth update
    this._lampLight = light;
    this._lampMat = lampMat;
  }

  private _updateLampWarmth(warmth: number): void {
    if (this._lampMat) {
      this._lampMat.emissiveIntensity = 0.4 + 0.4 * warmth;
    }
    if (this._lampLight) {
      this._lampLight.intensity = 0.2 + 0.4 * warmth;
    }
  }

  private _createRestaurantDecor(): void {
    // Left serving-area outside guest restaurant decor strictly west of `minX = -4.55`.
    const mat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6a4a3a, roughness: 0.85 }));
    const geo = this.trackGeo(new THREE.BoxGeometry(0.8, 0.3, 1.2));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-5.65, 0.15, 1.75);
    this.root.add(mesh);

    // Sign board facing the kitchen serving hatch
    const signMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 }));
    const signGeo = this.trackGeo(new THREE.PlaneGeometry(0.8, 0.4));
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(-5.65, 0.45, 1.75);
    sign.rotation.y = Math.PI / 2;
    this.root.add(sign);
  }

  private _lampMat: THREE.MeshStandardMaterial | null = null;
  private _lampLight: THREE.PointLight | null = null;

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }
}
