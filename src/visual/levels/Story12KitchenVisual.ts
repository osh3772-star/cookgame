import * as THREE from 'three';
import {
  STORY12_EXTINGUISHER_STAND_XZ_DEV,
  STORY12_FLOOR_DRAIN_XZ_DEV,
  STORY12_PLATE_RETURN_SPOT_XZ_DEV,
  STORY12_ROOM_BOUNDS_DEV,
} from './Story12KitchenCourse';
import {
  Story12WatersideLanternAsset,
  loadStory12WatersideLanternAsset,
} from './Story12WatersideLanternAssetLoader';

/**
 * Authored development spots for the two waterside lanterns (unchanged from the previous
 * procedural boxes). The same authentic lantern GLB is cloned into both.
 */
const STORY12_LANTERN_POSITIONS_DEV: readonly (readonly [number, number, number])[] = [
  [3.62, 1.15, -2.35],
  [-3.62, 1.15, 2.05],
] as const;

/**
 * Stylized procedural Three.js waterside restaurant decor for Story 1-2 ("스토리 1-2 · 물가의 초밥 주방").
 * Builds turquoise water lagoon, lily pads & blossoms, stone deck foundation & checkered tiles,
 * flat floor drain grate, stone west/east parapet walls, exterior decorative wooden bridges & patrons'
 * dining hints (never connected as chef paths), upper terracotta roof eaves, purple plate-return pad,
 * and low unobstructive bottom edge trim. The two warm lantern boxes are replaced by the authentic
 * Fubuki waterside lantern GLB when it loads; the boxes stay as the failure fallback.
 * Uses no timers, RAFs, or audio.
 */
export class Story12KitchenVisual {
  public readonly root: THREE.Group;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly proceduralLanterns: THREE.Mesh[] = [];
  private readonly lanternInstances: THREE.Object3D[] = [];
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private lanternLoadStatus: 'loading' | 'loaded' | 'failed' = 'loading';
  private disposed = false;

  constructor(options?: { readonly includeFallbackExtinguisher?: boolean }) {
    this.root = new THREE.Group();
    this.root.name = 'Story12KitchenVisual';

    this.buildWaterAndLilies();
    this.buildDeckAndTileFloor();
    this.buildFloorDrain();
    this.buildExtinguisherStand(options?.includeFallbackExtinguisher === true);
    this.buildPlateReturnIndicator();
    this.buildCenterIslandPlinth();
    this.buildWatersideSurround();
    void this.loadWatersideLanternsAsync();
  }

  /** GLB 랜턴 로드 상태 조회. 게임 UI에 기술 상태 노출 없음(내부용). */
  public getLanternLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    return this.lanternLoadStatus;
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

  private buildWaterAndLilies(): void {
    const waterMat = this.makeMaterial(0x166d91, 0.25, 0.12);
    const padMat = this.makeMaterial(0x4f9d3a, 0.72);
    const flowerMat = this.makeMaterial(0xa855f7, 0.55);

    const waterGeo = this.trackGeo(new THREE.PlaneGeometry(20, 16));
    this.root.add(this.makeMesh(waterGeo, waterMat, [0, -0.26, 0], [-Math.PI / 2, 0, 0], true));

    const padGeo = this.trackGeo(new THREE.CircleGeometry(0.26, 14));
    const flowerGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.12, 7));
    for (const [lx, lz, hasFlower] of [
      [-4.9, -2.4, true],
      [-5.5, -1.65, false],
      [-4.85, 2.25, true],
      [-5.6, 2.8, false],
      [4.75, -1.85, false],
      [5.4, -2.55, true],
      [5.55, 2.25, true],
    ] as const) {
      this.root.add(this.makeMesh(padGeo, padMat, [lx, -0.245, lz], [-Math.PI / 2, 0, 0]));
      if (hasFlower) {
        this.root.add(this.makeMesh(flowerGeo, flowerMat, [lx + 0.04, -0.19, lz]));
      }
    }
  }

  private buildDeckAndTileFloor(): void {
    const skirtMat = this.makeMaterial(0x69727e, 0.88);
    const floorLightMat = this.makeMaterial(0xe9e0cf, 0.82);
    const floorDarkMat = this.makeMaterial(0xd4c8b4, 0.85);

    const skirtGeo = this.trackGeo(new THREE.BoxGeometry(7.72, 0.34, 6.92));
    // Visual only: the skirt's top sat exactly at y=0, coplanar with the floor plane below and
    // z-fighting across the whole kitchen; its top now sits 0.004 under the floor.
    this.root.add(this.makeMesh(skirtGeo, skirtMat, [0, -0.174, 0], undefined, true));

    const baseFloorGeo = this.trackGeo(new THREE.PlaneGeometry(7.6, 6.8));
    this.root.add(
      this.makeMesh(baseFloorGeo, floorLightMat, [0, 0, 0], [-Math.PI / 2, 0, 0], true)
    );

    const step = STORY12_ROOM_BOUNDS_DEV.gridStep;
    const tileGeo = this.trackGeo(new THREE.PlaneGeometry(step * 0.96, step * 0.96));
    for (let ix = -5; ix <= 5; ix += 1) {
      for (let iz = -4; iz <= 4; iz += 1) {
        if ((ix + iz) % 2 === 0) continue;
        const tx = ix * step;
        const tz = iz * step;
        if (Math.abs(tx) > 3.25 || Math.abs(tz) > 3.0) continue;
        this.root.add(
          this.makeMesh(tileGeo, floorDarkMat, [tx, 0.002, tz], [-Math.PI / 2, 0, 0], true)
        );
      }
    }
  }

  private buildFloorDrain(): void {
    const [dx, dz] = STORY12_FLOOR_DRAIN_XZ_DEV;
    const frameMat = this.makeMaterial(0x525d6b, 0.5, 0.45);
    const slotMat = this.makeMaterial(0x1e293b, 0.75, 0.15);
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 0.004, 0.5));
    const barGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.006, 0.045));

    this.root.add(this.makeMesh(frameGeo, frameMat, [dx, 0.002, dz], undefined, true));
    for (let i = -2; i <= 2; i += 1) {
      this.root.add(this.makeMesh(barGeo, slotMat, [dx, 0.003, dz + i * 0.09]));
    }
  }

  private buildExtinguisherStand(includeFallbackExtinguisher: boolean): void {
    const [ex, ez] = STORY12_EXTINGUISHER_STAND_XZ_DEV;
    const bodyMat = this.makeMaterial(0x8f6543, 0.7);
    const topMat = this.makeMaterial(0xd2a878, 0.55);
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.76, 0.68));
    const topGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.7));

    this.root.add(
      this.makeMesh(bodyGeo, bodyMat, [ex, 0.38, ez]),
      this.makeMesh(topGeo, topMat, [ex, 0.77, ez])
    );

    if (includeFallbackExtinguisher) {
      const redMat = this.makeMaterial(0xb91c1c, 0.38, 0.25);
      const darkMetalMat = this.makeMaterial(0x1e293b, 0.45, 0.65);
      const tankGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 12));
      const domeGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 12, 8));
      const nozzleGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.05));
      this.root.add(
        this.makeMesh(tankGeo, redMat, [ex, 0.99, ez]),
        this.makeMesh(domeGeo, redMat, [ex, 1.18, ez]),
        this.makeMesh(nozzleGeo, darkMetalMat, [ex + 0.05, 1.24, ez])
      );
    }
  }

  private buildPlateReturnIndicator(): void {
    const [rx, rz] = STORY12_PLATE_RETURN_SPOT_XZ_DEV;
    const purpleMat = this.makeMaterial(0x7c3aed, 0.45, 0.1, 0x6d28d9, 0.28);
    const discMat = this.makeMaterial(0xdbeafe, 0.4, 0.05);
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.28, 24));
    const discGeo = this.trackGeo(new THREE.CircleGeometry(0.22, 24));

    this.root.add(
      this.makeMesh(discGeo, discMat, [rx, 0.842, rz], [-Math.PI / 2, 0, 0]),
      this.makeMesh(ringGeo, purpleMat, [rx, 0.844, rz], [-Math.PI / 2, 0, 0])
    );
  }

  private buildCenterIslandPlinth(): void {
    const plinthMat = this.makeMaterial(0x785233, 0.78);
    const matGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 0.04, 0.72));
    this.root.add(this.makeMesh(matGeo, plinthMat, [0, 0.02, 0]));
  }

  private buildWatersideSurround(): void {
    const stoneWallMat = this.makeMaterial(0x7c8591, 0.86);
    const railRedBrownMat = this.makeMaterial(0x7c3b2d, 0.78);
    const woodDeckMat = this.makeMaterial(0x9a6d43, 0.82);
    const roofTileMat = this.makeMaterial(0xc26c34, 0.72);
    const facadeStoneMat = this.makeMaterial(0x88919e, 0.88);
    const lanternGlowMat = this.makeMaterial(0xfef08a, 0.4, 0.05, 0xfbbf24, 0.55);
    const blossomMat = this.makeMaterial(0xf472b6, 0.85);
    const bottomEdgeMat = this.makeMaterial(0x9d5329, 0.82);

    // West & East stone parapet walls sealing interior kitchen sides from decorative bridges
    const sideWallGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.88, 6.84));
    const copingGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.1, 6.9));
    this.root.add(
      this.makeMesh(sideWallGeo, stoneWallMat, [-3.54, 0.44, 0]),
      this.makeMesh(copingGeo, railRedBrownMat, [-3.54, 0.9, 0]),
      this.makeMesh(sideWallGeo, stoneWallMat, [3.54, 0.44, 0]),
      this.makeMesh(copingGeo, railRedBrownMat, [3.54, 0.9, 0])
    );

    // Non-walkable decorative exterior wooden bridges on left & right over water
    const bridgeDeckGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 0.14, 1.9));
    const bridgeRailGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 0.42, 0.18));
    for (const bx of [-5.25, 5.25]) {
      this.root.add(
        this.makeMesh(bridgeDeckGeo, woodDeckMat, [bx, 0.04, 0], undefined, true),
        this.makeMesh(bridgeRailGeo, railRedBrownMat, [bx, 0.28, -0.95]),
        this.makeMesh(bridgeRailGeo, railRedBrownMat, [bx, 0.28, 0.95])
      );
    }

    // Upper stone restaurant facade + warm terracotta roof eaves strictly behind north wall (z <= -3.12)
    const backWallGeo = this.trackGeo(new THREE.BoxGeometry(7.35, 1.35, 0.3));
    const eavesGeo = this.trackGeo(new THREE.BoxGeometry(7.55, 0.18, 0.78));
    const servingCanopyGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 0.24, 0.72));
    this.root.add(
      this.makeMesh(backWallGeo, facadeStoneMat, [0, 0.9, -3.28]),
      this.makeMesh(eavesGeo, roofTileMat, [0, 1.48, -3.14], [0.28, 0, 0]),
      this.makeMesh(servingCanopyGeo, roofTileMat, [2.38, 1.38, -2.96], [0.22, 0, 0])
    );

    // Warm lanterns flanking right serving side and left walkway edge.
    // Procedural boxes stay as the load-failure fallback; the authentic Fubuki GLB
    // (same file reused twice) replaces them at these authored spots on success.
    const lanternGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.36, 0.22));
    for (const [lx, ly, lz] of STORY12_LANTERN_POSITIONS_DEV) {
      const lantern = this.makeMesh(lanternGeo, lanternGlowMat, [lx, ly, lz]);
      this.proceduralLanterns.push(lantern);
      this.root.add(lantern);
    }

    // Low blossom accents + minimal low front roof edge strictly outside/behind bottom row (zero occlusion)
    const bushGeo = this.trackGeo(new THREE.SphereGeometry(0.32, 10, 8));
    this.root.add(
      this.makeMesh(bushGeo, blossomMat, [-2.7, 0.16, 3.68]),
      this.makeMesh(bushGeo, blossomMat, [2.7, 0.16, 3.68])
    );
    const lowCurbGeo = this.trackGeo(new THREE.BoxGeometry(7.9, 0.1, 0.42));
    this.root.add(this.makeMesh(lowCurbGeo, bottomEdgeMat, [0, 0.05, 3.66], undefined, true));
  }

  private async loadWatersideLanternsAsync(): Promise<void> {
    try {
      const asset = await loadStory12WatersideLanternAsset();
      if (this.disposed) {
        // Course left before the load finished: release the library once, attach nothing.
        asset.dispose();
        return;
      }

      const group = new THREE.Group();
      group.name = 'Story12WatersideLanterns';
      for (const [lx, ly, lz] of STORY12_LANTERN_POSITIONS_DEV) {
        const lantern = asset.create();
        if (!lantern) continue;
        lantern.position.set(lx, ly, lz);
        group.add(lantern);
        this.lanternInstances.push(lantern);
      }
      if (this.lanternInstances.length === 0) {
        asset.dispose();
        throw new Error('Story 1-2 waterside lantern asset produced no instances');
      }

      this.root.add(group);
      for (const procedural of this.proceduralLanterns) {
        procedural.visible = false;
      }
      this.lanternAsset = asset;
      this.lanternLoadStatus = 'loaded';
    } catch (error) {
      if (!this.disposed) this.lanternLoadStatus = 'failed';
      console.error('[Story12KitchenVisual] Waterside lantern load failed:', error);
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    // Detach GLB lantern instances before releasing the shared library resources.
    for (const instance of this.lanternInstances) {
      instance.removeFromParent();
    }
    this.lanternInstances.length = 0;
    if (this.lanternAsset) {
      this.lanternAsset.dispose();
      this.lanternAsset = null;
    }

    while (this.root.children.length > 0) {
      this.root.children[0].removeFromParent();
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
