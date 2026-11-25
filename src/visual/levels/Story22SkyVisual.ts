// Story 2-2 sky gondola visual: three-basket shells over bright sky.
// Gemini creates equipment/center burner/chef/collision; this file creates the
// basket shells, sky/clouds/balloons, and handles setDeckPoses/setSkyTravel/dispose.
//
// Contract:
//  new Story22SkyVisual(initialPoses: Story22DeckPoses)
//  public root: THREE.Group
//  public serveDeckGroup: THREE.Group
//  public prepDeckGroup: THREE.Group
//  public cookDeckGroup: THREE.Group
//  setDeckPoses(poses: Story22DeckPoses): void
//  setSkyTravel(distance: number): void
//  dispose(): void
//
// Decks: serve/prep/cook. Floor Y0. Sizes from Story22KitchenLayout.
// Deck groups accept finite absolute {x,z} via setDeckPoses, preserving
// existing children/equipment. No new RAF/listener/timer; no own motion/time
// progression. setSkyTravel only drives distant-cloud visual flow.
// Material/geometry/texture sharing/disposal and repeated dispose safety
// are implemented here; no GPU/Q/A validation.

import * as THREE from 'three';
import { loadStory22SkyAsset, LoadedStory22SkyAsset } from './Story22SkyAsset';
import { loadOc2Glb25Asset, OC2_GLB25_DECISIONS, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';
import {
  STORY22_COOK_DECK_DEV,
  STORY22_PREP_DECK_DEV,
  STORY22_SERVE_DECK_DEV,
  type Story22DeckPoses,
} from './Story22KitchenLayout';

export class Story22SkyVisual {
  public readonly root: THREE.Group;
  public serveDeckGroup: THREE.Group;
  public prepDeckGroup: THREE.Group;
  public cookDeckGroup: THREE.Group;

  private skyMesh: THREE.Mesh | null = null;
  private cloudsGroup: THREE.Group | null = null;
  private farBalloons: THREE.Mesh[] = [];
  private decorationsGroup: THREE.Group | null = null;
  private externalBackgroundGroup: THREE.Group | null = null;

  private readonly fallbackShells: THREE.Group[] = [];
  private asset: LoadedStory22SkyAsset | null = null;
  private roofVentAsset: LoadedOc2Glb25Asset | null = null;
  private roofVentInstance: THREE.Group | null = null;
  private loadError: string | null = null;

  // Own geometry/material tracking (dispose releases each once)
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly ownedTextures: THREE.Texture[] = [];
  // Cloud base x positions (setSkyTravel is a pure function of distance)
  private cloudBaseX: number[] = [];

  private disposed = false;
  private skyTravel = 0;

  constructor(
    initialPoses: Story22DeckPoses,
    options?: { glbUrl?: string | null }
  ) {
    this.root = new THREE.Group();
    this.root.name = 'Story22SkyVisual';

    // Public deck groups: floor Y0, size from Story22KitchenLayout
    this.serveDeckGroup = new THREE.Group();
    this.serveDeckGroup.name = 'Story22ServeDeck';

    this.prepDeckGroup = new THREE.Group();
    this.prepDeckGroup.name = 'Story22PrepDeck';

    this.cookDeckGroup = new THREE.Group();
    this.cookDeckGroup.name = 'Story22CookDeck';

    this._createFallbackShell(this.serveDeckGroup, STORY22_SERVE_DECK_DEV);
    this._createFallbackShell(this.prepDeckGroup, STORY22_PREP_DECK_DEV);
    this._createFallbackShell(this.cookDeckGroup, STORY22_COOK_DECK_DEV);

    this._createSkyBackground();
    this._createBaseDecorations();
    this._createExternalBackground();

    if (this.cloudsGroup) this.root.add(this.cloudsGroup);
    if (this.decorationsGroup) this.root.add(this.decorationsGroup);
    if (this.externalBackgroundGroup) this.root.add(this.externalBackgroundGroup);
    this.root.add(this.serveDeckGroup);
    this.root.add(this.prepDeckGroup);
    this.root.add(this.cookDeckGroup);

    // Apply initial poses
    this.setDeckPoses(initialPoses);

    // Load GLB if provided
    if (options?.glbUrl) {
      void this._loadGlb(options.glbUrl);
    }
    void this._loadRoofVentGlb();
  }

  public setDeckPoses(poses: Story22DeckPoses): void {
    if (this.disposed) return;

    const setFinite = (group: THREE.Group, pose: { x: number; z: number }): void => {
      if (Number.isFinite(pose.x) && Number.isFinite(pose.z)) {
        group.position.set(pose.x, 0, pose.z);
      }
    };

    setFinite(this.serveDeckGroup, poses.serve);
    setFinite(this.prepDeckGroup, poses.prep);
    setFinite(this.cookDeckGroup, poses.cook);
  }

  public setSkyTravel(distance: number): void {
    if (this.disposed) return;
    this.skyTravel = distance;
    // Express distant-cloud visual flow by shifting cloud positions.
    // No own motion/time progression; only visual feedback of sim distance.
    this._updateClouds(this.skyTravel);
  }

  public getGlbLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    if (this.asset) return 'loaded';
    if (this.loadError) return 'failed';
    return 'loading';
  }

  public getGlbLoadError(): string | null {
    return this.loadError;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.root.removeFromParent();
    this._releaseFallbackShells();
    this.root.clear();

    if (this.asset) {
      this.asset.dispose();
      this.asset = null;
    }
    if (this.roofVentInstance) {
      this.roofVentInstance.removeFromParent();
      this.roofVentInstance = null;
    }
    if (this.roofVentAsset) {
      this.roofVentAsset.dispose();
      this.roofVentAsset = null;
    }

    // Release own geometries/materials/textures (each once; shared ones tracked once)
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.clear();
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.clear();
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures.length = 0;

    this.skyMesh = null;
    this.cloudsGroup = null;
    this.cloudBaseX = [];
    this.farBalloons = [];
    this.decorationsGroup = null;
    this.externalBackgroundGroup = null;
  }

  private _createFallbackShell(
    deck: THREE.Group,
    { width, depth }: { width: number; depth: number }
  ): void {
    const shell = new THREE.Group();
    shell.name = `${deck.name}FallbackShell`;
    this._buildBasketShell(shell, width, depth);
    deck.add(shell);
    this.fallbackShells.push(shell);
  }

  private _createSkyBackground(): void {
    // Bright sky plane behind the gondola (not a floor): stood upright,
    // behind the baskets (negative z)
    let skyTexture: THREE.CanvasTexture | undefined = undefined;
    if (typeof document !== 'undefined') {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0.0, '#2d7cb8'); // Zenith: deeper sky blue
          grad.addColorStop(0.35, '#5ea8dc');
          grad.addColorStop(0.70, '#9ad0f2');
          grad.addColorStop(1.0, '#e8f5fc'); // Horizon: bright warm haze
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 16, 256);
          skyTexture = new THREE.CanvasTexture(canvas);
          this.ownedTextures.push(skyTexture);
        }
      } catch {
        // Fallback for headless environments
      }
    }

    const skyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: skyTexture ?? undefined,
        color: skyTexture ? 0xffffff : 0x87ceeb,
        roughness: 1.0,
        metalness: 0,
      })
    );
    const skyGeo = this.trackGeo(new THREE.PlaneGeometry(90, 42));
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(0, 2, -12);
    this.skyMesh.rotation.x = 0;
    this.skyMesh.castShadow = false;
    this.root.add(this.skyMesh);

    // Full-coverage lower sky horizon plane under the isometric camera so no dark-navy void shows
    const horizonGeo = this.trackGeo(new THREE.PlaneGeometry(120, 90));
    const horizonMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xaedbf5,
      })
    );
    const horizonBed = new THREE.Mesh(horizonGeo, horizonMat);
    horizonBed.name = 'Story22SkyHorizonBed';
    horizonBed.rotation.x = -Math.PI / 2;
    horizonBed.position.set(0, -3.2, 0);
    this.root.add(horizonBed);

    // Clouds group (dynamically shifted by setSkyTravel)
    this.cloudsGroup = new THREE.Group();
    this.cloudsGroup.name = 'Story22Clouds';
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1.0,
        metalness: 0,
      })
    );
    const cloudGeo = this.trackGeo(new THREE.SphereGeometry(0.6, 8, 8));
    const cloudPositions: [number, number, number][] = [
      [-6, 3, -6],
      [0, 4, -7],
      [6, 3, -6],
      [-4, 3.5, 5],
      [4, 3.5, 5],
    ];
    for (const [cx, cy, cz] of cloudPositions) {
      const cloud = new THREE.Mesh(cloudGeo, cloudMat);
      cloud.position.set(cx, cy, cz);
      cloud.scale.set(1.6, 0.6, 1);
      cloud.castShadow = false;
      this.cloudsGroup.add(cloud);
      this.cloudBaseX.push(cx);
    }

    // Far balloons
    const balloonMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const balloonGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.7, 1));
    const balloonPositions: [number, number, number][] = [
      [-7, -1.2, -6.5],
      [0, -1.5, -7.5],
      [7, -1.2, -6.5],
      [-5, -1.8, 4.5],
      [5, -1.8, 4.5],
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

  private _buildBasketShell(
    group: THREE.Group,
    width: number,
    depth: number
  ): void {
    const halfW = width * 0.5;
    const halfD = depth * 0.5;

    // Ochre plank material (Story 1-5 style)
    const plankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a373,
        roughness: 0.8,
        metalness: 0,
      })
    );
    const basketMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c4a24,
        roughness: 0.88,
        metalness: 0,
      })
    );
    const seamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8c5a32,
        roughness: 0.85,
        metalness: 0,
      })
    );
    const ropeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6ccb2,
        roughness: 0.9,
        metalness: 0,
      })
    );

    const floorGeo = this.trackGeo(new THREE.BoxGeometry(width, 0.14, depth));
    const hullGeo = this.trackGeo(new THREE.BoxGeometry(width - 0.16, 0.42, depth - 0.16));
    const seamGeoX = this.trackGeo(new THREE.BoxGeometry(width - 0.12, 0.004, 0.025));

    // The walking surface is at Y0. The hull meets its underside.
    const floor = new THREE.Mesh(floorGeo, plankMat);
    floor.position.y = -0.07;
    const hull = new THREE.Mesh(hullGeo, basketMat);
    hull.position.y = -0.35;
    group.add(floor, hull);

    // Plank seams sit just above the floor.
    const seamCount = Math.max(3, Math.floor(depth / 0.65));
    for (let i = 1; i < seamCount; i += 1) {
      const sz = (depth * i) / seamCount - depth / 2;
      const seamMesh = new THREE.Mesh(seamGeoX, seamMat);
      seamMesh.position.set(0, 0.003, sz);
      group.add(seamMesh);
    }

    // Perimeter rail (rope trim)
    const railXGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.05, 0.05, width, 8).rotateZ(Math.PI / 2)
    );
    const railZGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.05, 0.05, depth, 8).rotateX(Math.PI / 2)
    );
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.07, 0.18, 8));
    const ropeRingGeo = this.trackGeo(
      new THREE.TorusGeometry(0.072, 0.016, 6, 10).rotateX(Math.PI / 2)
    );

    // Keep fallback rim rails/posts flush at or below Y0 outside the walkable/station footprint.
    const railY = -0.04;
    const eastRail = new THREE.Mesh(railXGeo, ropeMat);
    eastRail.position.set(0, railY, halfD + 0.01);
    group.add(eastRail);
    const westRail = new THREE.Mesh(railXGeo, ropeMat);
    westRail.position.set(0, railY, -halfD - 0.01);
    group.add(westRail);

    // South and north rails
    const southRail = new THREE.Mesh(railZGeo, ropeMat);
    southRail.position.set(halfW + 0.01, railY, 0);
    group.add(southRail);
    const northRail = new THREE.Mesh(railZGeo, ropeMat);
    northRail.position.set(-halfW - 0.01, railY, 0);
    group.add(northRail);

    // Corner posts
    const corners: [number, number][] = [
      [-halfW - 0.01, -halfD - 0.01],
      [halfW + 0.01, -halfD - 0.01],
      [-halfW - 0.01, halfD + 0.01],
      [halfW + 0.01, halfD + 0.01],
    ];
    for (const [px, pz] of corners) {
      const post = new THREE.Mesh(postGeo, basketMat);
      post.position.set(px, -0.09, pz);
      group.add(post);
      const ropeRing = new THREE.Mesh(ropeRingGeo, ropeMat);
      ropeRing.position.set(px, -0.02, pz);
      group.add(ropeRing);
    }
  }

  private _createBaseDecorations(): void {
    this.decorationsGroup = new THREE.Group();
    this.decorationsGroup.name = 'Story22Decorations';
    this.root.add(this.decorationsGroup);

    // Decorations around the three baskets: low bench under serve dish rack,
    // low flower box under prep board, small stone platform under cook pot.
    const benchMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5a4a3a,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    // Decorations around the three baskets positioned safely outside walking & station footprints:
    // 1. Low bench south of serve deck (Z = 2.45, 0.15m clearance from serve deck southern rail)
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(1.2, 0.06, 0.4));
    const bench = new THREE.Mesh(boxGeo, benchMat);
    bench.position.set(STORY22_SERVE_DECK_DEV.x, 0.03, STORY22_SERVE_DECK_DEV.z + 1.75);
    this.decorationsGroup.add(bench);

    // 2. Low flower box north of prep deck (Z = -2.5, 0.25m clearance from prep deck oscillation limit Z = -2.1)
    const flowerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4a373,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const flowerGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.08, 0.3));
    const flower = new THREE.Mesh(flowerGeo, flowerMat);
    flower.position.set(STORY22_PREP_DECK_DEV.x, 0.04, -2.5);
    this.decorationsGroup.add(flower);

    // 3. Small stone platform east of cook deck (X = 5.5, 0.1m clearance from cook deck eastern edge X = 4.9)
    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8a8a8a,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const stoneGeo = this.trackGeo(new THREE.BoxGeometry(1.0, 0.08, 1.0));
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(5.5, 0.04, STORY22_COOK_DECK_DEV.z);
    this.decorationsGroup.add(stone);
  }

  private _createExternalBackground(): void {
    this.externalBackgroundGroup = new THREE.Group();
    this.externalBackgroundGroup.name = 'Story22ExternalBackground';
    this.root.add(this.externalBackgroundGroup);

    // Audience dining area safely placed west of serve basket (clears X = -5.6 by 0.40m)
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5a4a3a,
        roughness: 0.85,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const wallGeo = this.trackGeo(new THREE.PlaneGeometry(6, 2.4));
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(-9.0, 0.05, 1.5);
    wall.rotation.y = 0;
    this.externalBackgroundGroup.add(wall);

    // Seating bench for audience (light)
    const seatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb8a99a,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.6, 0.06, 0.5));
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.position.set(-8.0, 0.09, 1.0);
    this.externalBackgroundGroup.add(seat);

    // Chair legs at the four seat corners (square cross-section: no rotation.y)
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.04, 0.06, 0.04));
    const legCorners: [number, number][] = [
      [-8.25, 0.8],
      [-7.75, 0.8],
      [-8.25, 1.2],
      [-7.75, 1.2],
    ];
    for (const [lx, lz] of legCorners) {
      const leg = new THREE.Mesh(legGeo, seatMat);
      leg.position.set(lx, 0.03, lz);
      this.externalBackgroundGroup.add(leg);
    }
  }

  private _updateClouds(distance: number): void {
    if (!this.cloudsGroup) return;
    // Pure function of distance: the same distance always yields the same
    // cloud positions (no accumulation, no own motion/time progression).
    const shift = (((distance * 0.3) % 20) + 20) % 20;
    for (let i = 0; i < this.cloudsGroup.children.length; i += 1) {
      const cloud = this.cloudsGroup.children[i] as THREE.Mesh;
      if (cloud?.isMesh) {
        let x = (this.cloudBaseX[i] ?? 0) - shift;
        if (x < -10) x += 20;
        cloud.position.x = x;
      }
    }
  }

  private async _loadRoofVentGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s22-roof-steam-vent-v01.glb');
    if (!asset) return;
    if (this.disposed || !this.externalBackgroundGroup) {
      asset.dispose();
      return;
    }
    const inst = asset.create();
    if (!inst) {
      asset.dispose();
      return;
    }
    const [rx, ry, rz] = OC2_GLB25_DECISIONS.story22RoofVentPosition;
    // Support rooftop ledge directly underneath s22-roof-steam-vent-v01.glb so it never floats in air.
    const ledgeGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 0.72, 1.9));
    const ledgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c5a3c,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    const roofLedge = new THREE.Mesh(ledgeGeo, ledgeMat);
    roofLedge.name = 'Story22RoofVentSupportLedge';
    roofLedge.position.set(rx, ry - 0.36, rz);
    roofLedge.receiveShadow = true;
    this.externalBackgroundGroup.add(roofLedge);

    inst.name = 'Story22RoofSteamVentGlb';
    inst.position.set(rx, ry, rz);
    this.externalBackgroundGroup.add(inst);
    this.roofVentAsset = asset;
    this.roofVentInstance = inst;
  }

  private async _loadGlb(url: string): Promise<void> {
    try {
      const asset = await loadStory22SkyAsset(url);
      if (this.disposed) {
        asset.dispose();
        return;
      }

      // The GLB roots carry their authored world poses (the deck world poses). The deck groups
      // already sit at those poses via setDeckPoses, so zero the root translation (as Story 2-1 does).
      asset.serveDeck.position.set(0, 0, 0);
      asset.prepDeck.position.set(0, 0, 0);
      asset.cookDeck.position.set(0, 0, 0);
      asset.serveDeck.updateMatrix();
      asset.prepDeck.updateMatrix();
      asset.cookDeck.updateMatrix();

      // The loader supplies all three roots. Mount them under the moving decks
      // before releasing the fallback shells, preserving the station holders.
      this.serveDeckGroup.add(asset.serveDeck);
      this.prepDeckGroup.add(asset.prepDeck);
      this.cookDeckGroup.add(asset.cookDeck);
      this.asset = asset;
      this._releaseFallbackShells();
    } catch (err) {
      if (this.disposed) return;
      this.loadError = err instanceof Error ? err.message : 'Unknown error';
      console.error('[Story22SkyVisual] GLB load failed, using fallback:', err);
    }
  }

  private _releaseFallbackShells(): void {
    for (const shell of this.fallbackShells) {
      shell.removeFromParent();
      shell.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (this.ownedGeometries.delete(mesh.geometry)) mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if (this.ownedMaterials.delete(material)) material.dispose();
        }
      });
    }
    this.fallbackShells.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }
}