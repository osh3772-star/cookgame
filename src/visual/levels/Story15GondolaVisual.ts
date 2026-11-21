import * as THREE from 'three';
import {
  STORY15_GONDOLA_GLB_URL,
  loadStory15GondolaAsset,
  type LoadedStory15GondolaAsset,
} from './Story15GondolaAsset';
import {
  STORY15_BRAZIER_XZ,
  STORY15_MAIN_DECK_BOUNDS,
  STORY15_PREP_BENCH_MOTION_DEV,
  STORY15_SERVING_DECK_BOUNDS,
  STORY15_SERVING_DECK_MOTION_DEV,
} from './Story15KitchenCourse';

export type Story15DeckZone = 'main' | 'prep' | 'serving';

export type Story15GlbLoadStatus = 'loading' | 'loaded' | 'failed' | 'disposed';

export interface Story15GondolaVisualOptions {
  /** Overrides GLB URL; pass `null` to skip fetching and keep the procedural fallback immediately. */
  readonly glbUrl?: string | null;
  readonly onGlbStatusChange?: (status: Story15GlbLoadStatus) => void;
}

/**
 * Stylized aerial wood gondola visual for Story 1-5 ("곤돌라 파스타").
 * Separates fixed `mainDeckGroup`, sliding `servingDeckGroup`, and sliding `prepBenchGroup` with
 * isolated procedural deck/rail/track/carrier subgroups. Asynchronously loads `S15_MainDeck`,
 * `S15_ServingDeck`, and `S15_PrepBench` from `/assets/astra/story15-gondola-v1.glb`, atomically
 * replaces only fallback deck/rail/carrier geometry once all three roots succeed, keeps sky/clouds,
 * center brazier, and equipment/station anchors visible, and disposes only self-owned resources.
 */
export class Story15GondolaVisual {
  readonly root: THREE.Group;
  readonly mainDeckGroup: THREE.Group;
  readonly servingDeckGroup: THREE.Group;
  readonly prepBenchGroup: THREE.Group;

  private readonly fallbackMainGroup: THREE.Group;
  private readonly fallbackServingGroup: THREE.Group;
  private readonly fallbackPrepGroup: THREE.Group;
  private readonly anchors = new Map<string, THREE.Object3D>();
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private glbAsset: LoadedStory15GondolaAsset | null = null;
  private glbStatus: Story15GlbLoadStatus;
  private glbError: string | null = null;
  private onGlbStatusChange?: (status: Story15GlbLoadStatus) => void;
  private disposed = false;

  constructor(
    initialPrepZ = STORY15_PREP_BENCH_MOTION_DEV.from,
    initialServingZ = STORY15_SERVING_DECK_MOTION_DEV.from,
    options: Story15GondolaVisualOptions = {}
  ) {
    this.root = new THREE.Group();
    this.root.name = 'Story15GondolaVisual';

    this.mainDeckGroup = new THREE.Group();
    this.mainDeckGroup.name = 'Story15MainDeck';
    this.fallbackMainGroup = new THREE.Group();
    this.fallbackMainGroup.name = 'Story15FallbackMainDeck';
    this.mainDeckGroup.add(this.fallbackMainGroup);

    this.servingDeckGroup = new THREE.Group();
    this.servingDeckGroup.name = 'Story15ServingDeck';
    this.servingDeckGroup.position.set(0, 0, initialServingZ);
    this.fallbackServingGroup = new THREE.Group();
    this.fallbackServingGroup.name = 'Story15FallbackServingDeck';
    this.servingDeckGroup.add(this.fallbackServingGroup);

    this.prepBenchGroup = new THREE.Group();
    this.prepBenchGroup.name = 'Story15PrepBench';
    this.prepBenchGroup.position.set(0, 0, initialPrepZ);
    this.fallbackPrepGroup = new THREE.Group();
    this.fallbackPrepGroup.name = 'Story15FallbackPrepBench';
    this.prepBenchGroup.add(this.fallbackPrepGroup);

    this.buildSkyAndClouds();
    this.buildMainDeck();
    this.buildMainDeckBrazier();
    this.buildServingDeck();
    this.buildPrepBenchCarrier();

    this.root.add(this.mainDeckGroup, this.servingDeckGroup, this.prepBenchGroup);

    this.onGlbStatusChange = options.onGlbStatusChange;
    if (options.glbUrl === null) {
      this.glbStatus = 'failed';
    } else {
      this.glbStatus = 'loading';
      void this.loadCandidateGlb(options.glbUrl ?? STORY15_GONDOLA_GLB_URL);
    }
  }

  getGlbLoadStatus(): Story15GlbLoadStatus {
    return this.glbStatus;
  }

  getGlbLoadError(): string | null {
    return this.glbError;
  }

  isCandidateLoaded(): boolean {
    return this.glbStatus === 'loaded';
  }

  registerAnchor(
    stationId: string,
    zone: Story15DeckZone,
    localX: number,
    y: number,
    localZ: number
  ): THREE.Group {
    const existing = this.anchors.get(stationId);
    if (existing) {
      existing.position.set(localX, y, localZ);
      return existing as THREE.Group;
    }
    const anchor = new THREE.Group();
    anchor.name = `story15_anchor_${stationId}`;
    anchor.position.set(localX, y, localZ);

    const parent =
      zone === 'prep'
        ? this.prepBenchGroup
        : zone === 'serving'
          ? this.servingDeckGroup
          : this.mainDeckGroup;
    parent.add(anchor);
    this.anchors.set(stationId, anchor);
    return anchor;
  }

  getAnchor(stationId: string): THREE.Object3D | undefined {
    return this.anchors.get(stationId);
  }

  setPoses(prepBenchZ: number, servingDeckZ: number): void {
    if (this.disposed) {
      return;
    }
    if (Number.isFinite(prepBenchZ)) {
      this.prepBenchGroup.position.z = prepBenchZ;
    }
    if (Number.isFinite(servingDeckZ)) {
      this.servingDeckGroup.position.z = servingDeckZ;
    }
  }

  /**
   * Detaches `root` and disposes only self-owned procedural geometry/materials and any loaded
   * Story 1-5 gondola GLB asset; externally owned equipment library clones remain untouched.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.glbStatus = 'disposed';
    this.onGlbStatusChange = undefined;

    if (this.glbAsset) {
      this.glbAsset.dispose();
      this.glbAsset = null;
    }

    this.root.removeFromParent();
    this.anchors.clear();

    for (const material of this.ownedMaterials) {
      material.dispose();
    }
    for (const geometry of this.ownedGeometries) {
      geometry.dispose();
    }
    this.ownedMaterials.length = 0;
    this.ownedGeometries.length = 0;
  }

  private async loadCandidateGlb(url: string): Promise<void> {
    try {
      const asset = await loadStory15GondolaAsset(url);
      if (this.disposed) {
        // Late completion after disposal must never attach into the torn-down scene graph.
        asset.dispose();
        return;
      }
      if (this.glbAsset) {
        this.glbAsset.dispose();
      }
      this.glbAsset = asset;
      this.mainDeckGroup.add(asset.mainDeck);
      this.servingDeckGroup.add(asset.servingDeck);
      this.prepBenchGroup.add(asset.prepBench);

      this.fallbackMainGroup.visible = false;
      this.fallbackServingGroup.visible = false;
      this.fallbackPrepGroup.visible = false;

      this.glbStatus = 'loaded';
      this.glbError = null;
    } catch (err) {
      if (this.disposed) {
        return;
      }
      // A partially attached GLB must not stay next to the re-shown fallback (double gondola).
      if (this.glbAsset) {
        this.glbAsset.mainDeck.removeFromParent();
        this.glbAsset.servingDeck.removeFromParent();
        this.glbAsset.prepBench.removeFromParent();
        this.glbAsset.dispose();
        this.glbAsset = null;
      }
      this.fallbackMainGroup.visible = true;
      this.fallbackServingGroup.visible = true;
      this.fallbackPrepGroup.visible = true;
      this.glbStatus = 'failed';
      this.glbError = err instanceof Error ? err.message : String(err);
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn(`[Story15GondolaVisual] GLB load failed, using fallback: ${this.glbError}`);
      }
      this.notifyGlbStatus('failed');
      return;
    }
    // Outside the attach try: an observer error can no longer re-show the fallback under the GLB.
    this.notifyGlbStatus('loaded');
  }

  private notifyGlbStatus(status: Story15GlbLoadStatus): void {
    try {
      this.onGlbStatusChange?.(status);
    } catch (error) {
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('[Story15GondolaVisual] GLB status observer failed:', error);
      }
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.push(geometry);
    return geometry;
  }

  private makeMaterial(
    color: number,
    roughness: number,
    metalness = 0.04,
    emissive = 0x000000,
    emissiveIntensity = 0
  ): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...(emissive ? { emissive, emissiveIntensity } : {}),
    });
    this.ownedMaterials.push(material);
    return material;
  }

  private makeMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position?: readonly [number, number, number],
    rotation?: readonly [number, number, number]
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (position) {
      mesh.position.set(position[0], position[1], position[2]);
    }
    if (rotation) {
      mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    }
    return mesh;
  }

  private buildSkyAndClouds(): void {
    const skyMat = this.makeMaterial(0x38bdf8, 0.95, 0);
    const cloudMat = this.makeMaterial(0xf8fafc, 0.92, 0);

    const skyGeo = this.trackGeo(new THREE.PlaneGeometry(24, 22));
    const sky = this.makeMesh(skyGeo, skyMat, [0, -1.9, 0], [-Math.PI / 2, 0, 0]);
    sky.castShadow = false;
    this.root.add(sky);

    const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.65, 1));
    const clouds: ReadonlyArray<readonly [number, number, number, number]> = [
      [-4.9, -0.95, -3.1, 1.3],
      [-4.5, -1.05, -2.5, 1.0],
      [-5.1, -0.85, 2.3, 1.4],
      [4.9, -0.95, -2.2, 1.25],
      [5.2, -1.05, 1.9, 1.4],
      [0.8, -1.25, -4.4, 1.5],
      [-1.8, -1.2, 4.5, 1.45],
      [3.1, -1.15, 4.2, 1.2],
    ];
    for (const [cx, cy, cz, scale] of clouds) {
      const puff = this.makeMesh(puffGeo, cloudMat, [cx, cy, cz]);
      puff.scale.set(scale * 1.4, scale * 0.55, scale);
      puff.castShadow = false;
      this.root.add(puff);
    }
  }

  private buildGondolaBasket(
    group: THREE.Group,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    openSides: { readonly eastOpen?: boolean; readonly westOpen?: boolean }
  ): void {
    const width = maxX - minX;
    const depth = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const plankMat = this.makeMaterial(0xd4a373, 0.8);
    const seamMat = this.makeMaterial(0x8c5a32, 0.85);
    const basketMat = this.makeMaterial(0x7c4a24, 0.88);
    const ropeMat = this.makeMaterial(0xe6ccb2, 0.9);
    const sailMat = this.makeMaterial(0xdc2626, 0.72);

    const floorGeo = this.trackGeo(new THREE.BoxGeometry(width, 0.14, depth));
    const hullGeo = this.trackGeo(new THREE.BoxGeometry(width - 0.16, 0.42, depth - 0.16));
    const seamGeoX = this.trackGeo(new THREE.BoxGeometry(width - 0.12, 0.004, 0.025));

    group.add(
      this.makeMesh(floorGeo, plankMat, [cx, -0.07, cz]),
      this.makeMesh(hullGeo, basketMat, [cx, -0.35, cz])
    );

    const seamCount = Math.max(3, Math.floor(depth / 0.65));
    for (let i = 1; i < seamCount; i += 1) {
      const sz = minZ + (depth * i) / seamCount;
      group.add(this.makeMesh(seamGeoX, seamMat, [cx, 0.002, sz]));
    }

    // Perimeter rim rails & rope trim sit just outside the deck hull & ±0.45u station bounds.
    const outX = 0.2;
    const outZ = 0.21;
    const railMinX = openSides.westOpen ? minX : minX - outX;
    const railMaxX = openSides.eastOpen ? maxX : maxX + outX;
    const railMinZ = minZ - outZ;
    const railMaxZ = maxZ + outZ;
    const railWidth = railMaxX - railMinX;
    const railDepth = railMaxZ - railMinZ;
    const railCx = (railMinX + railMaxX) * 0.5;
    const railCz = (railMinZ + railMaxZ) * 0.5;

    const railXGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, railWidth, 8).rotateZ(Math.PI / 2));
    const railZGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, railDepth, 8).rotateX(Math.PI / 2));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.07, 0.075, 0.36, 8));
    const ropeRingGeo = this.trackGeo(new THREE.TorusGeometry(0.078, 0.018, 6, 10).rotateX(Math.PI / 2));
    const strutXGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.08));
    const strutZGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.24));

    group.add(
      this.makeMesh(railXGeo, ropeMat, [railCx, 0.14, railMinZ]),
      this.makeMesh(railXGeo, ropeMat, [railCx, 0.14, railMaxZ])
    );
    if (!openSides.westOpen) {
      group.add(this.makeMesh(railZGeo, ropeMat, [railMinX, 0.14, railCz]));
    } else {
      const curbGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.03, depth));
      group.add(this.makeMesh(curbGeo, seamMat, [minX + 0.04, 0.01, cz]));
    }
    if (!openSides.eastOpen) {
      group.add(this.makeMesh(railZGeo, ropeMat, [railMaxX, 0.14, railCz]));
    } else {
      const curbGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.03, depth));
      group.add(this.makeMesh(curbGeo, seamMat, [maxX - 0.04, 0.01, cz]));
    }

    const corners: ReadonlyArray<readonly [number, number]> = [
      [railMinX, railMinZ],
      [railMaxX, railMinZ],
      [railMinX, railMaxZ],
      [railMaxX, railMaxZ],
    ];
    for (const [px, pz] of corners) {
      group.add(
        this.makeMesh(postGeo, basketMat, [px, 0.12, pz]),
        this.makeMesh(ropeRingGeo, ropeMat, [px, 0.18, pz]),
        this.makeMesh(strutZGeo, basketMat, [
          px === railMinX && !openSides.westOpen ? minX : px === railMaxX && !openSides.eastOpen ? maxX : px,
          -0.06,
          pz < cz ? minZ - outZ * 0.5 : maxZ + outZ * 0.5,
        ])
      );
      if ((px === railMinX && !openSides.westOpen) || (px === railMaxX && !openSides.eastOpen)) {
        group.add(
          this.makeMesh(strutXGeo, basketMat, [
            px < cx ? minX - outX * 0.5 : maxX + outX * 0.5,
            -0.06,
            pz < cz ? minZ : maxZ,
          ])
        );
      }
    }

    // Small exterior corner pennant/sail trim stays outside deck & station bounds.
    const pennantPoleGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.52, 6));
    const pennantGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.02));
    const px = !openSides.westOpen ? railMinX : railMaxX;
    group.add(
      this.makeMesh(pennantPoleGeo, seamMat, [px, 0.36, railMinZ]),
      this.makeMesh(pennantGeo, sailMat, [px + (!openSides.westOpen ? -0.14 : 0.14), 0.52, railMinZ])
    );
  }

  private buildMainDeck(): void {
    const b = STORY15_MAIN_DECK_BOUNDS;
    this.buildGondolaBasket(this.fallbackMainGroup, b.minX, b.maxX, b.minZ, b.maxZ, {
      eastOpen: true,
    });

    // Subtle inlaid floor tracks beneath the vertically sliding prep bench (replaced by GLB main deck).
    const trackMat = this.makeMaterial(0x5c3a1e, 0.75, 0.15);
    const trackGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.008, 5.65));
    this.fallbackMainGroup.add(
      this.makeMesh(trackGeo, trackMat, [-3.35, 0.004, 0]),
      this.makeMesh(trackGeo, trackMat, [-1.93, 0.004, 0])
    );

    // Underside decorative windmill rotor at south hull edge (replaced when GLB S15_MainDeck loads).
    const hubMat = this.makeMaterial(0x6f482b, 0.85);
    const bladeMat = this.makeMaterial(0xb91c1c, 0.72);
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 10).rotateX(Math.PI / 2));
    const bladeGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.82, 0.03));
    const hubPos: readonly [number, number, number] = [-1.4, -0.35, b.maxZ + 0.12];
    this.fallbackMainGroup.add(this.makeMesh(hubGeo, hubMat, hubPos));
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      this.fallbackMainGroup.add(
        this.makeMesh(
          bladeGeo,
          bladeMat,
          [hubPos[0] + Math.sin(a) * 0.42, hubPos[1] - Math.cos(a) * 0.42, hubPos[2] + 0.06],
          [0, 0, a]
        )
      );
    }
  }

  private buildMainDeckBrazier(): void {
    // Kept directly on mainDeckGroup so it stays visible even after GLB deck replacement.
    const standMat = this.makeMaterial(0x475569, 0.6, 0.35);
    const torchWoodMat = this.makeMaterial(0x5c3a1e, 0.85);
    const flameMat = this.makeMaterial(0xf59e0b, 0.35, 0.05, 0xf97316, 1.15);
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.42, 0.46));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.45, 8));
    const flameGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.18, 7));

    const [bx, bz] = STORY15_BRAZIER_XZ;
    this.mainDeckGroup.add(this.makeMesh(baseGeo, standMat, [bx, 0.21, bz]));
    for (const tz of [-0.11, 0.11]) {
      this.mainDeckGroup.add(
        this.makeMesh(postGeo, torchWoodMat, [bx, 0.62, bz + tz]),
        this.makeMesh(flameGeo, flameMat, [bx, 0.91, bz + tz])
      );
    }
  }

  private buildServingDeck(): void {
    const s = STORY15_SERVING_DECK_BOUNDS;
    this.buildGondolaBasket(
      this.fallbackServingGroup,
      s.minX,
      s.maxX,
      -s.halfDepthZ,
      s.halfDepthZ,
      { westOpen: true }
    );

    // Red-and-white life ring hung below the south rim (replaced when GLB S15_ServingDeck loads).
    const ringWhiteMat = this.makeMaterial(0xf8fafc, 0.6);
    const bagMat = this.makeMaterial(0x9a6b3e, 0.88);
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.16, 0.045, 8, 16));
    const bagGeo = this.trackGeo(new THREE.SphereGeometry(0.14, 10, 8));
    const sx = (s.minX + s.maxX) * 0.5;
    this.fallbackServingGroup.add(
      this.makeMesh(ringGeo, ringWhiteMat, [sx, -0.2, s.halfDepthZ + 0.08]),
      this.makeMesh(bagGeo, bagMat, [s.minX + 0.25, -0.25, s.halfDepthZ + 0.06]),
      this.makeMesh(bagGeo, bagMat, [s.maxX - 0.25, -0.25, s.halfDepthZ + 0.06])
    );
  }

  private buildPrepBenchCarrier(): void {
    // Procedural carrier beneath prep bench equipment (replaced cleanly when GLB S15_PrepBench loads).
    const carrierMat = this.makeMaterial(0x475569, 0.55, 0.45);
    const trimMat = this.makeMaterial(0xd97706, 0.45, 0.35);

    const railGeo = this.trackGeo(new THREE.BoxGeometry(2.26, 0.06, 0.56));
    const bumperGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.58));

    this.fallbackPrepGroup.add(
      this.makeMesh(railGeo, carrierMat, [-2.64, 0.03, 0]),
      this.makeMesh(bumperGeo, trimMat, [-3.74, 0.04, 0]),
      this.makeMesh(bumperGeo, trimMat, [-1.54, 0.04, 0])
    );
  }
}
