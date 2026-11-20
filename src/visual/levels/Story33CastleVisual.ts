import * as THREE from 'three';
import {
  STORY33_ALCOVE_PARTITION_COLLIDERS_DEV
} from './Story33FloorGeometry';
import {
  getStory33OrbitSnapshot,
  type Story33OrbitSnapshot
} from './Story33IngredientOrbit';
import {
  STORY33_GRID_STEP_DEV,
  STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_MAIN_FLOOR_DEV,
  STORY33_ORBIT_PIVOT_DEV,
  STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_OVEN_ALCOVES_DEV,
  type Story33FloorRectDev
} from './Story33KitchenLayout';
import {
  loadStory33StoneFloorAsset,
  STORY33_STONE_FLOOR_GLB_URL,
  type LoadedStory33StoneFloorAsset
} from './Story33StoneFloorAssetLoader';

export type Story33FloorGlbStatus = 'loading' | 'loaded' | 'failed' | 'disabled' | 'disposed';

export interface Story33CastleVisualOptions {
  readonly loadFloorGlb?: boolean;
  readonly floorGlbUrl?: string | null;
  readonly onFloorGlbStatusChange?: (status: Story33FloorGlbStatus) => void;
}

const FLOOR_TILE_THICKNESS = 0.09;
const FLOOR_GROUT_GAP = 0.03;
const ABYSS_DEPTH_Y = -1.6;
const OUTER_RING_Y_OFFSET = 0.012;
const INNER_RING_Y_OFFSET = 0.015;
const CARRIER_PAD_Y_OFFSET = 0.022;

/**
 * Pure Three.js castle interior & magic orbit floor visual for Story 3-3 (no timers/RAF/GLB):
 * - Fixed stone castle floor union (`STORY33_MAIN_FLOOR_DEV` + lower-left/right `STORY33_OVEN_ALCOVES_DEV`)
 * - Source-visible inner alcove stone partition walls matching `STORY33_ALCOVE_PARTITION_COLLIDERS_DEV`
 * - Non-walkable castle masonry flanks, north stone wall, stained-glass windows, warm sconces
 * - Subtle magic floor orbit rings (`r = 0.7`, `r = 2.1`) + under-crate arcane carrier pads updated
 *   via `applyOrbitSnapshot(snapshot)`. Interactive counters/crates/ovens stay owned by scene mounts.
 */
export class Story33CastleVisual {
  public readonly root = new THREE.Group();
  public readonly floorGroup = new THREE.Group();
  public readonly orbitFxGroup = new THREE.Group();
  public readonly architectureGroup = new THREE.Group();

  private readonly substructureGroup = new THREE.Group();
  private readonly proceduralFloorTilesGroup = new THREE.Group();
  private readonly glbFloorGroup = new THREE.Group();
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly innerRingMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly outerRingMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly crateCarrierPads = new Map<
    string,
    { readonly mesh: THREE.Mesh; readonly mat: THREE.MeshBasicMaterial; readonly ring: 'inner' | 'outer' }
  >();
  private readonly torchFlameMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly torchLights: THREE.PointLight[] = [];
  private floorGlbStatus: Story33FloorGlbStatus = 'disabled';
  private floorGlbError: string | null = null;
  private stoneFloorAsset: LoadedStory33StoneFloorAsset | null = null;
  private onFloorGlbStatusChange?: (status: Story33FloorGlbStatus) => void;
  private disposed = false;

  constructor(options: Story33CastleVisualOptions = {}) {
    this.root.name = 'Story33CastleVisual';
    this.floorGroup.name = 'Story33CastleFloor';
    this.substructureGroup.name = 'Story33FloorSubstructure';
    this.proceduralFloorTilesGroup.name = 'Story33ProceduralFloorTiles';
    this.glbFloorGroup.name = 'Story33GlbStoneFloor';
    this.glbFloorGroup.visible = false;
    this.orbitFxGroup.name = 'Story33OrbitMagicFx';
    this.architectureGroup.name = 'Story33CastleArchitecture';

    this.floorGroup.add(this.substructureGroup, this.proceduralFloorTilesGroup, this.glbFloorGroup);
    this.root.add(this.floorGroup);
    this.root.add(this.orbitFxGroup);
    this.root.add(this.architectureGroup);

    this.createAbyssAndSubstructure();
    this.createWalkableFloorTiles();
    this.createMagicOrbitRingsAndPads();
    this.createCastleArchitecture();
    this.applyOrbitSnapshot(getStory33OrbitSnapshot(0));

    this.onFloorGlbStatusChange = options.onFloorGlbStatusChange;
    const shouldLoadGlb = options.loadFloorGlb !== false && options.floorGlbUrl !== null;
    if (shouldLoadGlb) {
      this.floorGlbStatus = 'loading';
      void this.loadStoneFloorGlbAsync(options.floorGlbUrl ?? STORY33_STONE_FLOOR_GLB_URL);
    } else {
      this.floorGlbStatus = 'disabled';
    }
  }

  public getFloorGlbStatus(): Story33FloorGlbStatus {
    return this.floorGlbStatus;
  }

  public getFloorGlbError(): string | null {
    return this.floorGlbError;
  }

  public applyOrbitSnapshot(snapshot: Story33OrbitSnapshot): void {
    if (this.disposed) return;
    for (const crate of snapshot.orderedCrates) {
      const entry = this.crateCarrierPads.get(crate.stationId);
      if (!entry) continue;
      entry.mesh.position.set(crate.x, crate.y + CARRIER_PAD_Y_OFFSET, crate.z);
    }

    for (const mat of this.innerRingMaterials) {
      mat.opacity = snapshot.inner.phase === 'turning' ? 0.56 : 0.24;
    }
    for (const mat of this.outerRingMaterials) {
      mat.opacity = snapshot.outer.phase === 'turning' ? 0.54 : 0.22;
    }
  }

  public setSimulationTime(simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;

    const pulse = 0.5 + 0.5 * Math.sin(simulationSeconds * 2.2);
    for (const entry of this.crateCarrierPads.values()) {
      entry.mat.opacity = (entry.ring === 'inner' ? 0.42 : 0.36) + pulse * 0.16;
    }

    const warmPulse = 0.5 + 0.5 * Math.sin(simulationSeconds * 3.4);
    for (const mat of this.torchFlameMaterials) {
      mat.emissiveIntensity = 0.86 + warmPulse * 0.24;
    }
    for (const light of this.torchLights) {
      light.intensity = 0.95 + warmPulse * 0.18;
    }
  }

  public setAtmosphereTime(simulationSeconds: number): void {
    this.setSimulationTime(simulationSeconds);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.floorGlbStatus = 'disposed';
    this.onFloorGlbStatusChange = undefined;
    if (this.stoneFloorAsset) {
      this.stoneFloorAsset.dispose();
      this.stoneFloorAsset = null;
    }
    this.glbFloorGroup.clear();
    this.root.removeFromParent();
    for (const geo of this.ownedGeometries) geo.dispose();
    this.ownedGeometries.clear();
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedMaterials.clear();
    this.innerRingMaterials.length = 0;
    this.outerRingMaterials.length = 0;
    this.crateCarrierPads.clear();
    this.torchFlameMaterials.length = 0;
    this.torchLights.length = 0;
  }

  private async loadStoneFloorGlbAsync(url: string): Promise<void> {
    try {
      const asset = await loadStory33StoneFloorAsset(url);
      if (this.disposed) {
        asset.dispose();
        return;
      }
      const fittedFloor = asset.createFittedFloor();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.stoneFloorAsset = asset;
      this.glbFloorGroup.clear();
      this.glbFloorGroup.add(fittedFloor);
      this.glbFloorGroup.visible = true;
      this.proceduralFloorTilesGroup.visible = false;
      this.floorGlbStatus = 'loaded';
      this.floorGlbError = null;
      this.onFloorGlbStatusChange?.('loaded');
    } catch (error) {
      if (this.disposed) return;
      this.glbFloorGroup.visible = false;
      this.proceduralFloorTilesGroup.visible = true;
      this.floorGlbStatus = 'failed';
      this.floorGlbError = error instanceof Error ? error.message : String(error);
      this.onFloorGlbStatusChange?.('failed');
    }
  }

  private ownGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private ownMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private addBox(
    parent: THREE.Object3D,
    size: readonly [number, number, number],
    mat: THREE.Material,
    pos: readonly [number, number, number],
    options?: { readonly receiveShadow?: boolean }
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(
      this.ownGeo(new THREE.BoxGeometry(size[0], size[1], size[2])),
      mat
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = false;
    mesh.receiveShadow = options?.receiveShadow === true;
    parent.add(mesh);
    return mesh;
  }

  private createAbyssAndSubstructure(): void {
    const abyssMat = this.ownMat(new THREE.MeshBasicMaterial({ color: 0x0b1521 }));
    const abyssPlane = new THREE.Mesh(this.ownGeo(new THREE.PlaneGeometry(24, 16)), abyssMat);
    abyssPlane.rotation.x = -Math.PI / 2;
    abyssPlane.position.set(0, ABYSS_DEPTH_Y - 0.1, 0);
    this.architectureGroup.add(abyssPlane);
  }

  private createWalkableFloorTiles(): void {
    const groutMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.94 })
    );
    const stoneLightMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0xa29d93, roughness: 0.88 })
    );
    const stoneDarkMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x8f8a81, roughness: 0.9 })
    );
    const alcoveTileMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x767473, roughness: 0.92 })
    );
    const plinthMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x454955, roughness: 0.95 })
    );

    const tileGeo = this.ownGeo(
      new THREE.BoxGeometry(
        STORY33_GRID_STEP_DEV - FLOOR_GROUT_GAP,
        FLOOR_TILE_THICKNESS,
        STORY33_GRID_STEP_DEV - FLOOR_GROUT_GAP
      )
    );

    const regions: readonly Story33FloorRectDev[] = [
      STORY33_MAIN_FLOOR_DEV,
      ...STORY33_OVEN_ALCOVES_DEV
    ];
    for (const region of regions) {
      const isMain = region.id === 'main';
      // Trim alcove grout/plinth to the non-overlapping outer wing so main and alcove slabs never z-fight.
      const groutMinX = isMain
        ? region.minX
        : region.minX < STORY33_MAIN_FLOOR_DEV.minX
          ? region.minX
          : STORY33_MAIN_FLOOR_DEV.maxX;
      const groutMaxX = isMain
        ? region.maxX
        : region.maxX > STORY33_MAIN_FLOOR_DEV.maxX
          ? region.maxX
          : STORY33_MAIN_FLOOR_DEV.minX;
      const groutWidth = groutMaxX - groutMinX;
      const groutCenterX = (groutMinX + groutMaxX) * 0.5;

      this.addBox(
        this.proceduralFloorTilesGroup,
        [groutWidth, 0.1, region.depth],
        groutMat,
        [groutCenterX, region.y - 0.055, region.z],
        { receiveShadow: true }
      );
      const plinthH = region.y - ABYSS_DEPTH_Y - 0.08;
      const plinthMinX = isMain
        ? region.minX + 0.04
        : region.minX < STORY33_MAIN_FLOOR_DEV.minX
          ? region.minX + 0.04
          : STORY33_MAIN_FLOOR_DEV.maxX - 0.04;
      const plinthMaxX = isMain
        ? region.maxX - 0.04
        : region.maxX > STORY33_MAIN_FLOOR_DEV.maxX
          ? region.maxX - 0.04
          : STORY33_MAIN_FLOOR_DEV.minX + 0.04;
      this.addBox(
        this.substructureGroup,
        [plinthMaxX - plinthMinX, plinthH, region.depth - 0.08],
        plinthMat,
        [(plinthMinX + plinthMaxX) * 0.5, region.y - 0.09 - plinthH * 0.5, region.z]
      );

      const cols = Math.round(region.width / STORY33_GRID_STEP_DEV);
      const rows = Math.round(region.depth / STORY33_GRID_STEP_DEV);
      for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
          const x = region.minX + (col + 0.5) * STORY33_GRID_STEP_DEV;
          const z = region.minZ + (row + 0.5) * STORY33_GRID_STEP_DEV;
          // Skip tiles already laid cleanly by `main` inside the overlap column [-5.25..-4.2], [4.2..5.25].
          if (!isMain && x >= STORY33_MAIN_FLOOR_DEV.minX && x <= STORY33_MAIN_FLOOR_DEV.maxX) {
            continue;
          }
          const mat = isMain
            ? (col + row) % 2 === 0
              ? stoneLightMat
              : stoneDarkMat
            : alcoveTileMat;
          const tile = new THREE.Mesh(tileGeo, mat);
          tile.position.set(x, region.y - FLOOR_TILE_THICKNESS * 0.5, z);
          tile.castShadow = false;
          tile.receiveShadow = true;
          this.proceduralFloorTilesGroup.add(tile);
        }
      }
    }
  }

  private createMagicOrbitRingsAndPads(): void {
    const innerRingMat = this.ownMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    this.innerRingMaterials.push(innerRingMat);

    const innerRing = new THREE.Mesh(
      this.ownGeo(
        new THREE.RingGeometry(
          STORY33_INNER_CRATE_ORBIT_RADIUS_DEV - 0.04,
          STORY33_INNER_CRATE_ORBIT_RADIUS_DEV + 0.04,
          48
        )
      ),
      innerRingMat
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(
      STORY33_ORBIT_PIVOT_DEV.x,
      STORY33_ORBIT_PIVOT_DEV.y + INNER_RING_Y_OFFSET,
      STORY33_ORBIT_PIVOT_DEV.z
    );
    innerRing.renderOrder = 1;
    this.orbitFxGroup.add(innerRing);

    const outerRingMat = this.ownMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    this.outerRingMaterials.push(outerRingMat);

    const outerRing = new THREE.Mesh(
      this.ownGeo(
        new THREE.RingGeometry(
          STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV - 0.045,
          STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV + 0.045,
          72
        )
      ),
      outerRingMat
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(
      STORY33_ORBIT_PIVOT_DEV.x,
      STORY33_ORBIT_PIVOT_DEV.y + OUTER_RING_Y_OFFSET,
      STORY33_ORBIT_PIVOT_DEV.z
    );
    outerRing.renderOrder = 1;
    this.orbitFxGroup.add(outerRing);

    const padGeo = this.ownGeo(new THREE.PlaneGeometry(0.68, 0.68));
    const initialSnapshot = getStory33OrbitSnapshot(0);
    for (const crate of initialSnapshot.orderedCrates) {
      const mat = this.ownMat(
        new THREE.MeshBasicMaterial({
          color: crate.ring === 'inner' ? 0x38bdf8 : 0xf59e0b,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        })
      );
      const mesh = new THREE.Mesh(padGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(crate.x, crate.y + CARRIER_PAD_Y_OFFSET, crate.z);
      mesh.renderOrder = 2;
      mesh.name = `${crate.stationId}_magic_pad`;
      this.orbitFxGroup.add(mesh);
      this.crateCarrierPads.set(crate.stationId, { mesh, mat, ring: crate.ring });
    }
  }

  private createCastleArchitecture(): void {
    const stoneWallMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x4f5463, roughness: 0.93 })
    );
    const stoneTrimMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x71778a, roughness: 0.85 })
    );
    const masonryFlankMat = this.ownMat(
      new THREE.MeshStandardMaterial({ color: 0x5d6272, roughness: 0.91 })
    );
    const stainedGlassMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c85b8,
        emissive: 0x1e3a68,
        emissiveIntensity: 0.36,
        roughness: 0.45
      })
    );
    const flameMat = this.ownMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6b1a,
        emissiveIntensity: 0.9,
        roughness: 0.3
      })
    );
    this.torchFlameMaterials.push(flameMat);

    // North castle wall behind playable z >= -2.8
    this.addBox(this.architectureGroup, [13.8, 3.1, 0.36], stoneWallMat, [0, 1.35, -3.02]);

    // Stained-glass castle windows along the north wall
    for (const wx of [-3.1, 0, 3.1]) {
      const winMesh = new THREE.Mesh(
        this.ownGeo(new THREE.PlaneGeometry(0.95, 1.45)),
        stainedGlassMat
      );
      winMesh.position.set(wx, 1.85, -2.83);
      this.architectureGroup.add(winMesh);
      this.addBox(this.architectureGroup, [1.14, 0.12, 0.14], stoneTrimMat, [wx, 1.1, -2.84]);
    }

    // Pilasters + wall sconces between stained-glass windows
    for (const px of [-4.7, -1.55, 1.55, 4.7]) {
      this.addBox(this.architectureGroup, [0.34, 3.25, 0.32], stoneTrimMat, [px, 1.5, -2.88]);
    }
    for (const tx of [-1.55, 1.55]) {
      this.addBox(this.architectureGroup, [0.1, 0.3, 0.1], stoneTrimMat, [tx, 1.65, -2.68]);
      this.addBox(this.architectureGroup, [0.14, 0.18, 0.14], flameMat, [tx, 1.88, -2.68]);
      const light = new THREE.PointLight(0xffb454, 1.0, 8.5, 1.6);
      light.castShadow = false;
      light.position.set(tx, 2.05, -2.35);
      this.architectureGroup.add(light);
      this.torchLights.push(light);
    }

    // Non-walkable castle masonry flanks outside |x| > 5.25 above the lower oven alcoves (z < 1.25)
    this.addBox(
      this.architectureGroup,
      [1.45, 2.0, 4.25],
      masonryFlankMat,
      [-5.975, 0.9, -0.825],
      { receiveShadow: true }
    );
    this.addBox(
      this.architectureGroup,
      [1.45, 2.0, 4.25],
      masonryFlankMat,
      [5.975, 0.9, -0.825],
      { receiveShadow: true }
    );

    // Outer alcove walls sealing |x| = 6.45 and south rim curbs outside playable bounds
    this.addBox(this.architectureGroup, [0.32, 2.1, 1.8], stoneWallMat, [-6.46, 0.95, 2.1]);
    this.addBox(this.architectureGroup, [0.32, 2.1, 1.8], stoneWallMat, [6.46, 0.95, 2.1]);
    this.addBox(this.architectureGroup, [13.24, 0.42, 0.24], stoneTrimMat, [0, 0.21, 2.94]);

    // Source-visible inner stone partition walls at z ~ 1.4 leaving inward alcove doorways open
    for (const box of STORY33_ALCOVE_PARTITION_COLLIDERS_DEV) {
      const w = box.maxX - box.minX;
      const d = box.maxZ - box.minZ;
      const cx = (box.minX + box.maxX) * 0.5;
      const cz = (box.minZ + box.maxZ) * 0.5;
      this.addBox(this.architectureGroup, [w, 1.0, d], stoneWallMat, [cx, 0.5, cz], {
        receiveShadow: true
      });
      this.addBox(this.architectureGroup, [w + 0.06, 0.1, d + 0.06], stoneTrimMat, [cx, 1.04, cz]);
    }
  }
}
