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
  private externalBackgroundGroup: THREE.Group | null = null;

  private readonly fallbackShells: THREE.Group[] = [];
  private asset: LoadedStory22SkyAsset | null = null;
  private loadError: string | null = null;

  // Own geometry/material tracking (dispose releases each once)
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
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
    this._createExternalBackground();

    if (this.cloudsGroup) this.root.add(this.cloudsGroup);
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

    // Release own geometries/materials (each once; shared ones tracked once)
    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.clear();
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.clear();

    this.skyMesh = null;
    this.cloudsGroup = null;
    this.cloudBaseX = [];
    this.farBalloons = [];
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
    const skyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x87ceeb,
        roughness: 0.9,
        metalness: 0,
      })
    );
    const skyGeo = this.trackGeo(new THREE.PlaneGeometry(40, 24));
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(0, 2, -8);
    this.skyMesh.rotation.x = 0;
    this.skyMesh.castShadow = false;
    this.root.add(this.skyMesh);

    // Clouds group (dynamically shifted by setSkyTravel)
    this.cloudsGroup = new THREE.Group();
    this.cloudsGroup.name = 'Story22Clouds';
    const cloudMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1,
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

  private _createExternalBackground(): void {
    this.externalBackgroundGroup = new THREE.Group();
    this.externalBackgroundGroup.name = 'Story22ExternalBackground';
    this.root.add(this.externalBackgroundGroup);

    // Light separate background: audience dining area left of serving basket.
    // No extra floor overlap that would cause floor height/clipping.
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5a4a3a,
        roughness: 0.85,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    const wallGeo = this.trackGeo(new THREE.PlaneGeometry(3.2, 2.4));
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(-8.0, 0.05, 1.5);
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
    seat.position.set(-7, 0.09, 1.0);
    this.externalBackgroundGroup.add(seat);

    // Chair legs at the four seat corners (square cross-section: no rotation.y)
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.04, 0.06, 0.04));
    const legCorners: [number, number][] = [
      [-7.25, 0.8],
      [-6.75, 0.8],
      [-7.25, 1.2],
      [-6.75, 1.2],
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