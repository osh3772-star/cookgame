/**
 * Procedural Three.js mine environment, fixed center plank/rail track, and mirrored 5-cell rail
 * cart chassis visual for Story 2-5 ("스토리 2-5 · 광산 교차 부리토 주방").
 *
 * Exposes agreed Claude contract:
 * - `new Story25MineVisual(initialLeftCenterX = -3.15, initialRightCenterX = 7.35)`
 * - `root`, `leftLedgeGroup`, `rightLedgeGroup`, `bridgeGroup`, `leftCartGroup`, `rightCartGroup`
 * - `setCartRowsX(leftCenterX, rightCenterX)`, `setAtmosphereTime(simulationSeconds)`, `dispose()`
 *
 * Both `leftCartGroup` and `rightCartGroup` slide along `z = -0.35` (no yaw/rotation), each
 * sized `3.5 x 0.7` (5 cells x 0.7m, bed top flush at `y = 0`). External crate/worktop models
 * mounted onto public groups are never hidden, mutated, or disposed by this class.
 */
import * as THREE from 'three';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

/** Fixed left/right mine ledge transforms matching `Story25KitchenLayout.ts` (`_DEV`). */
export const STORY25_VISUAL_LEFT_LEDGE_DEV = { x: -3.15, z: 0, width: 4.9, depth: 5.6 } as const;
export const STORY25_VISUAL_RIGHT_LEDGE_DEV = { x: 3.15, z: 0, width: 4.9, depth: 5.6 } as const;

/** Shared single-track 5-cell cart & center bridge constants agreed with Opus (`_DEV`). */
export const STORY25_CART_CELL_COUNT = 5;
export const STORY25_CART_CELL_STEP_DEV = 0.7;
export const STORY25_CART_BODY_WIDTH_DEV = 3.5;
export const STORY25_CART_BODY_DEPTH_DEV = 0.7;
export const STORY25_CART_TRACK_Z_DEV = -0.35;
export const STORY25_CART_DEFAULT_LEFT_X_DEV = -3.15;
export const STORY25_CART_DEFAULT_RIGHT_X_DEV = 7.35;
export const STORY25_CART_OCCLUDE_THRESHOLD_X_DEV = 5.6;
export const STORY25_CENTER_PLANK_SPAN_X_DEV = 1.4;
export const STORY25_CENTER_PLANK_WIDTH_Z_DEV = 0.9;
export const STORY25_RAIL_SPAN_X_DEV = 11.9; // World x in [-5.95, +5.95] extending into tunnel openings

const LEDGE_THICKNESS = 0.28;
const CART_BAY_LOCAL_OFFSETS_DEV = [-1.4, -0.7, 0, 0.7, 1.4] as const;

interface TrackedCartBay {
  readonly localX: number;
  readonly group: THREE.Group;
}

export class Story25MineVisual {
  public readonly root = new THREE.Group();
  public readonly leftLedgeGroup = new THREE.Group();
  public readonly rightLedgeGroup = new THREE.Group();
  public readonly bridgeGroup = new THREE.Group();
  public readonly leftCartGroup = new THREE.Group();
  public readonly rightCartGroup = new THREE.Group();

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly leftCartBays: TrackedCartBay[] = [];
  private readonly rightCartBays: TrackedCartBay[] = [];
  private readonly ownedBridgeMeshes: THREE.Object3D[] = [];
  private readonly ownedLedgeMeshes: THREE.Object3D[] = [];

  private lanternGlassMat: THREE.MeshStandardMaterial | null = null;
  private blueCrystalMat: THREE.MeshStandardMaterial | null = null;
  private greenCrystalMat: THREE.MeshStandardMaterial | null = null;
  private readonly proceduralCrystalMeshes: THREE.Mesh[] = [];
  private readonly crystalGlbGroup = new THREE.Group();
  private blueCrystalAsset: LoadedOc2Glb25Asset | null = null;
  private greenCrystalAsset: LoadedOc2Glb25Asset | null = null;
  private readonly warmLights: THREE.PointLight[] = [];
  private disposed = false;

  constructor(
    initialLeftCenterX = STORY25_CART_DEFAULT_LEFT_X_DEV,
    initialRightCenterX = STORY25_CART_DEFAULT_RIGHT_X_DEV
  ) {
    this.root.name = 'Story25MineVisual';

    this.leftLedgeGroup.name = 'Story25LeftLedgeGroup';
    this.leftLedgeGroup.position.set(
      STORY25_VISUAL_LEFT_LEDGE_DEV.x,
      0,
      STORY25_VISUAL_LEFT_LEDGE_DEV.z
    );

    this.rightLedgeGroup.name = 'Story25RightLedgeGroup';
    this.rightLedgeGroup.position.set(
      STORY25_VISUAL_RIGHT_LEDGE_DEV.x,
      0,
      STORY25_VISUAL_RIGHT_LEDGE_DEV.z
    );

    this.bridgeGroup.name = 'Story25BridgeGroup';
    this.bridgeGroup.position.set(0, 0, STORY25_CART_TRACK_Z_DEV);

    this.leftCartGroup.name = 'Story25LeftCartGroup';
    this.leftCartGroup.position.set(
      Number.isFinite(initialLeftCenterX) ? initialLeftCenterX : STORY25_CART_DEFAULT_LEFT_X_DEV,
      0,
      STORY25_CART_TRACK_Z_DEV
    );

    this.rightCartGroup.name = 'Story25RightCartGroup';
    this.rightCartGroup.position.set(
      Number.isFinite(initialRightCenterX) ? initialRightCenterX : STORY25_CART_DEFAULT_RIGHT_X_DEV,
      0,
      STORY25_CART_TRACK_Z_DEV
    );

    this.root.add(
      this.leftLedgeGroup,
      this.rightLedgeGroup,
      this.bridgeGroup,
      this.leftCartGroup,
      this.rightCartGroup
    );

    const palette = this.createPalette();
    this.buildCavernBackdrop(palette);
    this.buildFixedLedges(palette);
    this.buildRightLowerDecorativeFissure(palette);
    this.buildFixedBridgeAndRails(palette);
    this.buildTunnelPortals(palette);
    this.buildFiveCellCartBays(this.leftCartGroup, this.leftCartBays, palette);
    this.buildFiveCellCartBays(this.rightCartGroup, this.rightCartBays, palette);
    this.buildCliffWallsAndCrystals(palette);
    this.buildTimberSupportsLanternsAndDining(palette);

    this.syncCartBayOcclusion(this.leftCartGroup.position.x, this.leftCartBays);
    this.syncCartBayOcclusion(this.rightCartGroup.position.x, this.rightCartBays);

    this.crystalGlbGroup.name = 'Story25CrystalClustersGlb';
    this.root.add(this.crystalGlbGroup);
    void this.loadCrystalClustersAsync();
  }

  public setCartRowsX(leftCenterX: number, rightCenterX: number): void {
    if (this.disposed) return;
    if (Number.isFinite(leftCenterX)) {
      this.leftCartGroup.position.set(leftCenterX, 0, STORY25_CART_TRACK_Z_DEV);
      this.syncCartBayOcclusion(leftCenterX, this.leftCartBays);
    }
    if (Number.isFinite(rightCenterX)) {
      this.rightCartGroup.position.set(rightCenterX, 0, STORY25_CART_TRACK_Z_DEV);
      this.syncCartBayOcclusion(rightCenterX, this.rightCartBays);
    }
  }

  public setAtmosphereTime(simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;
    const pulse = 0.88 + 0.12 * Math.sin(simulationSeconds * 0.9);
    if (this.lanternGlassMat) {
      this.lanternGlassMat.emissiveIntensity = 0.72 * pulse;
    }
    if (this.blueCrystalMat) {
      this.blueCrystalMat.emissiveIntensity = 0.58 + 0.1 * Math.sin(simulationSeconds * 0.65);
    }
    if (this.greenCrystalMat) {
      this.greenCrystalMat.emissiveIntensity = 0.58 + 0.1 * Math.cos(simulationSeconds * 0.65);
    }
    for (const light of this.warmLights) {
      light.intensity = 0.42 * pulse;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Remove only Story25MineVisual's own meshes; preserve externally parented stations/crates.
    for (const bay of this.leftCartBays) {
      this.leftCartGroup.remove(bay.group);
    }
    this.leftCartBays.length = 0;

    for (const bay of this.rightCartBays) {
      this.rightCartGroup.remove(bay.group);
    }
    this.rightCartBays.length = 0;

    for (const mesh of this.ownedBridgeMeshes) {
      this.bridgeGroup.remove(mesh);
    }
    this.ownedBridgeMeshes.length = 0;

    for (const mesh of this.ownedLedgeMeshes) {
      mesh.parent?.remove(mesh);
    }
    this.ownedLedgeMeshes.length = 0;

    for (let i = this.root.children.length - 1; i >= 0; i -= 1) {
      const child = this.root.children[i];
      if (
        child !== this.leftLedgeGroup &&
        child !== this.rightLedgeGroup &&
        child !== this.bridgeGroup &&
        child !== this.leftCartGroup &&
        child !== this.rightCartGroup
      ) {
        this.root.remove(child);
      }
    }

    this.warmLights.length = 0;
    this.proceduralCrystalMeshes.length = 0;
    this.crystalGlbGroup.clear();
    this.crystalGlbGroup.removeFromParent();
    this.blueCrystalAsset?.dispose();
    this.blueCrystalAsset = null;
    this.greenCrystalAsset?.dispose();
    this.greenCrystalAsset = null;
    this.lanternGlassMat = null;
    this.blueCrystalMat = null;
    this.greenCrystalMat = null;

    for (const geo of this.ownedGeometries) {
      geo.dispose();
    }
    this.ownedGeometries.clear();
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.clear();
    this.root.removeFromParent();
  }

  private syncCartBayOcclusion(centerX: number, bays: readonly TrackedCartBay[]): void {
    // Wall portals at x = +-5.6 occlude each 0.7m cart bay beyond the tunnel opening smoothly.
    for (const bay of bays) {
      const worldX = centerX + bay.localX;
      bay.group.visible = Math.abs(worldX) < STORY25_CART_OCCLUDE_THRESHOLD_X_DEV;
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private createPalette() {
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#c48335', roughness: 0.9, metalness: 0.04 })
    );
    const tileMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#8b7355', roughness: 0.92, metalness: 0.05 })
    );
    const cliffRockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#784822', roughness: 0.94, metalness: 0.03 })
    );
    const warmCliffMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#9c5d26', roughness: 0.9, metalness: 0.04 })
    );
    const abyssMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#080b10', roughness: 0.98, metalness: 0 })
    );
    const darkWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#5b391e', roughness: 0.85, metalness: 0.05 })
    );
    const plankWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#935f2c', roughness: 0.82, metalness: 0.06 })
    );
    const steelRailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#7e8996', roughness: 0.35, metalness: 0.72 })
    );
    const ironChassisMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#47505a', roughness: 0.45, metalness: 0.65 })
    );
    const blueCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2563eb',
        emissive: '#1d4ed8',
        emissiveIntensity: 0.58,
        roughness: 0.25,
        metalness: 0.15
      })
    );
    const greenCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#16a34a',
        emissiveIntensity: 0.58,
        roughness: 0.25,
        metalness: 0.15
      })
    );
    const lanternGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#f59e0b',
        emissiveIntensity: 0.72,
        roughness: 0.3,
        metalness: 0.1
      })
    );
    const clothTableMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#65a30d', roughness: 0.85, metalness: 0.02 })
    );
    const dinerHelmetMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5, metalness: 0.1 })
    );
    const dinerCoatMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.8, metalness: 0.05 })
    );

    this.lanternGlassMat = lanternGlassMat;
    this.blueCrystalMat = blueCrystalMat;
    this.greenCrystalMat = greenCrystalMat;

    return {
      floorMat,
      tileMat,
      cliffRockMat,
      warmCliffMat,
      abyssMat,
      darkWoodMat,
      plankWoodMat,
      steelRailMat,
      ironChassisMat,
      blueCrystalMat,
      greenCrystalMat,
      lanternGlassMat,
      clothTableMat,
      dinerHelmetMat,
      dinerCoatMat
    };
  }

  private buildCavernBackdrop(palette: ReturnType<typeof this.createPalette>): void {
    // Deep recessed cavern abyss floor far below `y = 0` so central gap remains a true chasm.
    const abyssGeo = this.trackGeo(new THREE.BoxGeometry(19, 0.3, 14));
    const abyss = new THREE.Mesh(abyssGeo, palette.abyssMat);
    abyss.name = 'Story25CavernAbyssFloor';
    abyss.position.set(0, -2.5, -0.4);
    this.root.add(abyss);
  }

  private buildFixedLedges(palette: ReturnType<typeof this.createPalette>): void {
    const leftGeo = this.trackGeo(
      new THREE.BoxGeometry(
        STORY25_VISUAL_LEFT_LEDGE_DEV.width,
        LEDGE_THICKNESS,
        STORY25_VISUAL_LEFT_LEDGE_DEV.depth
      )
    );
    const leftMesh = new THREE.Mesh(leftGeo, palette.floorMat);
    leftMesh.name = 'Story25LeftLedgeSlab';
    leftMesh.position.y = -LEDGE_THICKNESS * 0.5;
    leftMesh.receiveShadow = true;
    this.leftLedgeGroup.add(leftMesh);
    this.ownedLedgeMeshes.push(leftMesh);

    const rightGeo = this.trackGeo(
      new THREE.BoxGeometry(
        STORY25_VISUAL_RIGHT_LEDGE_DEV.width,
        LEDGE_THICKNESS,
        STORY25_VISUAL_RIGHT_LEDGE_DEV.depth
      )
    );
    const rightMesh = new THREE.Mesh(rightGeo, palette.floorMat);
    rightMesh.name = 'Story25RightLedgeSlab';
    rightMesh.position.y = -LEDGE_THICKNESS * 0.5;
    rightMesh.receiveShadow = true;
    this.rightLedgeGroup.add(rightMesh);
    this.ownedLedgeMeshes.push(rightMesh);

    const underGeo = this.trackGeo(new THREE.BoxGeometry(4.6, 1.3, 5.25));
    const leftUnder = new THREE.Mesh(underGeo, palette.cliffRockMat);
    leftUnder.position.set(0, -0.92, 0);
    this.leftLedgeGroup.add(leftUnder);
    this.ownedLedgeMeshes.push(leftUnder);

    const rightUnder = new THREE.Mesh(underGeo, palette.cliffRockMat);
    rightUnder.position.set(0, -0.92, 0);
    this.rightLedgeGroup.add(rightUnder);
    this.ownedLedgeMeshes.push(rightUnder);

    const paverGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.004, 0.24));
    const paverOffsets: ReadonlyArray<readonly [number, number]> = [
      [1.85, -1.65],
      [1.62, -1.3],
      [1.92, -0.92],
      [1.75, 1.38],
      [-1.85, 1.55],
      [-1.5, -1.7]
    ];
    for (const [px, pz] of paverOffsets) {
      const leftPaver = new THREE.Mesh(paverGeo, palette.tileMat);
      leftPaver.position.set(px, 0.002, pz);
      this.leftLedgeGroup.add(leftPaver);
      this.ownedLedgeMeshes.push(leftPaver);

      const rightPaver = new THREE.Mesh(paverGeo, palette.tileMat);
      rightPaver.position.set(-px, 0.002, pz);
      this.rightLedgeGroup.add(rightPaver);
      this.ownedLedgeMeshes.push(rightPaver);
    }
  }

  /**
   * Renders the observed lower-right diagonal broken fissure & wood beams visually on the right
   * ledge without removing collider/walkable floor slab geometry ahead of Claude's floor contract.
   */
  private buildRightLowerDecorativeFissure(palette: ReturnType<typeof this.createPalette>): void {
    const fissureGroup = new THREE.Group();
    fissureGroup.name = 'Story25RightLowerDecorativeFissure';
    fissureGroup.position.set(0.75, 0.003, 1.18);

    const darkPatchGeo = this.trackGeo(new THREE.BoxGeometry(1.7, 0.004, 0.56));
    const darkPatch = new THREE.Mesh(darkPatchGeo, palette.abyssMat);
    darkPatch.rotation.y = 0.22;
    fissureGroup.add(darkPatch);

    const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.012, 0.72));
    for (let i = -3; i <= 3; i += 1) {
      const slat = new THREE.Mesh(slatGeo, palette.warmCliffMat);
      slat.position.set(i * 0.23, 0.005, i * 0.04);
      slat.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.36;
      fissureGroup.add(slat);
    }

    this.rightLedgeGroup.add(fissureGroup);
    this.ownedLedgeMeshes.push(fissureGroup);
  }

  private buildFixedBridgeAndRails(palette: ReturnType<typeof this.createPalette>): void {
    // Fixed wooden bridge spanning the center gap (`x in [-0.7, +0.7]`, DEV width 0.9 around `z = -0.35`).
    const bridgeDeckGeo = this.trackGeo(
      new THREE.BoxGeometry(STORY25_CENTER_PLANK_SPAN_X_DEV + 0.14, 0.12, STORY25_CENTER_PLANK_WIDTH_Z_DEV)
    );
    const bridgeDeck = new THREE.Mesh(bridgeDeckGeo, palette.plankWoodMat);
    bridgeDeck.name = 'Story25CenterPlankDeck';
    // The board overlaps both ledges at its ends. Keep its top just above their Y0 surface.
    bridgeDeck.position.set(0, -0.06 + 0.004, 0);
    bridgeDeck.receiveShadow = true;
    this.bridgeGroup.add(bridgeDeck);
    this.ownedBridgeMeshes.push(bridgeDeck);

    // Underside timber stringers along the fixed center bridge.
    const beamGeo = this.trackGeo(new THREE.BoxGeometry(STORY25_CENTER_PLANK_SPAN_X_DEV + 0.26, 0.14, 0.11));
    for (const bz of [-0.36, 0.36]) {
      const beam = new THREE.Mesh(beamGeo, palette.darkWoodMat);
      beam.position.set(0, -0.17, bz);
      this.bridgeGroup.add(beam);
      this.ownedBridgeMeshes.push(beam);
    }

    // Continuous east-west twin iron rails & wooden cross-ties across `x in [-5.95, +5.95]` centered at `z = -0.35`.
    const railGeo = this.trackGeo(new THREE.BoxGeometry(STORY25_RAIL_SPAN_X_DEV, 0.024, 0.055));
    for (const rz of [-0.26, 0.26]) {
      const rail = new THREE.Mesh(railGeo, palette.steelRailMat);
      rail.position.set(0, 0.012, rz);
      this.bridgeGroup.add(rail);
      this.ownedBridgeMeshes.push(rail);
    }

    const tieGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.014, 0.72));
    for (let tx = -5.6; tx <= 5.61; tx += 0.35) {
      const tie = new THREE.Mesh(tieGeo, palette.darkWoodMat);
      tie.position.set(Number(tx.toFixed(3)), 0.005, 0);
      this.bridgeGroup.add(tie);
      this.ownedBridgeMeshes.push(tie);
    }
  }

  private buildTunnelPortals(palette: ReturnType<typeof this.createPalette>): void {
    // Timber-and-stone mine tunnel openings outside `x = +-5.6` centered on `z = -0.35` for cart entry/exit.
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 1.05, 0.16));
    const lintelGeo = this.trackGeo(new THREE.BoxGeometry(0.75, 0.22, 1.12));
    const darkChamberGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 1.0, 1.02));

    for (const sideSign of [-1, 1] as const) {
      const portalGroup = new THREE.Group();
      portalGroup.name = sideSign < 0 ? 'Story25WestTrackPortal' : 'Story25EastTrackPortal';
      portalGroup.position.set(sideSign * 5.9, 0, STORY25_CART_TRACK_Z_DEV);

      for (const pz of [-0.46, 0.46]) {
        const post = new THREE.Mesh(postGeo, palette.darkWoodMat);
        post.position.set(-sideSign * 0.28, 0.52, pz);
        portalGroup.add(post);
      }

      const lintel = new THREE.Mesh(lintelGeo, palette.plankWoodMat);
      lintel.position.set(0.02 * sideSign, 1.02, 0);
      portalGroup.add(lintel);

      const darkChamber = new THREE.Mesh(darkChamberGeo, palette.abyssMat);
      darkChamber.position.set(sideSign * 0.42, 0.45, 0);
      portalGroup.add(darkChamber);

      this.root.add(portalGroup);
    }
  }

  private buildFiveCellCartBays(
    parentCartGroup: THREE.Group,
    bayList: TrackedCartBay[],
    palette: ReturnType<typeof this.createPalette>
  ): void {
    // Keep the cart floor above the fixed rails (top at 0.024) as it crosses the bridge and ledges.
    const cartFloorY = 0.03;
    const bedGeo = this.trackGeo(
      new THREE.BoxGeometry(STORY25_CART_CELL_STEP_DEV, 0.052, STORY25_CART_BODY_DEPTH_DEV)
    );
    const sideRailGeo = this.trackGeo(
      new THREE.BoxGeometry(STORY25_CART_CELL_STEP_DEV, 0.072, 0.045)
    );
    const endBumperGeo = this.trackGeo(
      new THREE.BoxGeometry(0.045, 0.08, STORY25_CART_BODY_DEPTH_DEV + 0.06)
    );
    const axleGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 8));
    axleGeo.rotateX(Math.PI / 2);
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.05, 12));
    wheelGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < CART_BAY_LOCAL_OFFSETS_DEV.length; i += 1) {
      const localX = CART_BAY_LOCAL_OFFSETS_DEV[i];
      const bayGroup = new THREE.Group();
      bayGroup.name = `${parentCartGroup.name}_Bay_${i + 1}`;
      bayGroup.position.set(localX, 0, 0);

      const bed = new THREE.Mesh(bedGeo, palette.plankWoodMat);
      bed.position.set(0, cartFloorY - 0.026, 0);
      bayGroup.add(bed);

      for (const sz of [-STORY25_CART_BODY_DEPTH_DEV * 0.5, STORY25_CART_BODY_DEPTH_DEV * 0.5]) {
        const sideRail = new THREE.Mesh(sideRailGeo, palette.ironChassisMat);
        sideRail.position.set(0, cartFloorY + 0.002 - 0.036, sz);
        bayGroup.add(sideRail);
      }

      if (i === 0) {
        const leftCap = new THREE.Mesh(endBumperGeo, palette.ironChassisMat);
        leftCap.position.set(-STORY25_CART_CELL_STEP_DEV * 0.5, cartFloorY - 0.036, 0);
        bayGroup.add(leftCap);
      }
      if (i === CART_BAY_LOCAL_OFFSETS_DEV.length - 1) {
        const rightCap = new THREE.Mesh(endBumperGeo, palette.ironChassisMat);
        rightCap.position.set(STORY25_CART_CELL_STEP_DEV * 0.5, cartFloorY - 0.036, 0);
        bayGroup.add(rightCap);
      }

      const axle = new THREE.Mesh(axleGeo, palette.ironChassisMat);
      axle.position.set(0, -0.088, 0);
      bayGroup.add(axle);

      for (const wz of [-0.26, 0.26]) {
        const wheel = new THREE.Mesh(wheelGeo, palette.steelRailMat);
        wheel.position.set(0, -0.088, wz);
        bayGroup.add(wheel);
      }

      parentCartGroup.add(bayGroup);
      bayList.push({ localX, group: bayGroup });
    }
  }

  private buildCliffWallsAndCrystals(palette: ReturnType<typeof this.createPalette>): void {
    const cliffGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.65, 0));
    // Keep all outer cliff boulders strictly outside station boxes (`|x| > 5.75`, `|z| > 2.95`).
    const rockCoords: ReadonlyArray<readonly [number, number, number, number]> = [
      [-6.85, -0.5, -2.5, 1.3],
      [-6.95, -0.4, 0.6, 1.35],
      [-6.85, -0.5, 2.4, 1.25],
      [6.85, -0.5, -2.4, 1.3],
      [6.95, -0.4, 0.65, 1.35],
      [6.85, -0.5, 2.5, 1.25],
      [-3.9, -0.75, -3.95, 1.1],
      [-1.7, -0.8, -3.95, 1.0],
      [1.8, -0.75, -3.95, 1.0],
      [4.5, -0.65, -3.95, 1.15],
      [-3.6, -1.0, 4.0, 1.05],
      [3.5, -1.0, 4.0, 1.05]
    ];
    for (const [rx, ry, rz, scale] of rockCoords) {
      const rock = new THREE.Mesh(
        cliffGeo,
        rx < 0 ? palette.cliffRockMat : palette.warmCliffMat
      );
      rock.position.set(rx, ry, rz);
      rock.scale.set(scale, scale * 1.15, scale);
      rock.rotation.set(rx * 0.2, rz * 0.3, 0.15);
      this.root.add(rock);
    }

    const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
    const blueShards: ReadonlyArray<readonly [number, number, number, number]> = [
      [-6.3, 0.65, -2.1, 1.35],
      [-6.3, 0.35, 0.85, 0.95],
      [0.05, -0.75, 0.8, 1.15],
      [-0.1, -0.85, 2.0, 1.25],
      [0.35, -0.85, 3.1, 1.05]
    ];
    for (const [cx, cy, cz, s] of blueShards) {
      const crystal = new THREE.Mesh(crystalGeo, palette.blueCrystalMat);
      crystal.position.set(cx, cy, cz);
      crystal.scale.set(s * 0.75, s * 1.45, s * 0.75);
      crystal.rotation.set(0.3, cx, -0.25);
      this.proceduralCrystalMeshes.push(crystal);
      this.root.add(crystal);
    }

    const greenShards: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.08, -0.55, -2.55, 1.0],
      [0.12, -0.7, -1.45, 1.1],
      [0.2, -0.8, -0.95, 0.95],
      [3.95, 0.25, -3.55, 1.15],
      [6.3, 0.5, -0.1, 1.2]
    ];
    for (const [gx, gy, gz, s] of greenShards) {
      const crystal = new THREE.Mesh(crystalGeo, palette.greenCrystalMat);
      crystal.position.set(gx, gy, gz);
      crystal.scale.set(s * 0.75, s * 1.45, s * 0.75);
      crystal.rotation.set(-0.25, gz, 0.3);
      this.proceduralCrystalMeshes.push(crystal);
      this.root.add(crystal);
    }
  }

  private async loadCrystalClustersAsync(): Promise<void> {
    const [blueAsset, greenAsset] = await Promise.all([
      loadOc2Glb25Asset('s25-crystal-cluster-blue-v01.glb'),
      loadOc2Glb25Asset('s25-crystal-cluster-green-v01.glb')
    ]);
    if (this.disposed) {
      blueAsset?.dispose();
      greenAsset?.dispose();
      return;
    }
    if (!blueAsset && !greenAsset) return;
    this.blueCrystalAsset = blueAsset;
    this.greenCrystalAsset = greenAsset;

    const blueShards: ReadonlyArray<readonly [number, number, number, number]> = [
      [-6.3, 0.65, -2.1, 1.35],
      [-6.3, 0.35, 0.85, 0.95],
      [0.05, -0.75, 0.8, 1.15],
      [-0.1, -0.85, 2.0, 1.25],
      [0.35, -0.85, 3.1, 1.05]
    ];
    const greenShards: ReadonlyArray<readonly [number, number, number, number]> = [
      [-0.08, -0.55, -2.55, 1.0],
      [0.12, -0.7, -1.45, 1.1],
      [0.2, -0.8, -0.95, 0.95],
      [3.95, 0.25, -3.55, 1.15],
      [6.3, 0.5, -0.1, 1.2]
    ];
    if (blueAsset) {
      for (const [cx, cy, cz, s] of blueShards) {
        const cluster = blueAsset.create();
        if (!cluster) continue;
        cluster.position.set(cx, cy - 0.25, cz);
        cluster.scale.setScalar(s);
        cluster.rotation.y = cx;
        this.crystalGlbGroup.add(cluster);
      }
    }
    if (greenAsset) {
      for (const [gx, gy, gz, s] of greenShards) {
        const cluster = greenAsset.create();
        if (!cluster) continue;
        cluster.position.set(gx, gy - 0.25, gz);
        cluster.scale.setScalar(s);
        cluster.rotation.y = gz;
        this.crystalGlbGroup.add(cluster);
      }
    }
    if (blueAsset && greenAsset) {
      for (const mesh of this.proceduralCrystalMeshes) {
        mesh.visible = false;
      }
    }
  }

  private buildTimberSupportsLanternsAndDining(
    palette: ReturnType<typeof this.createPalette>
  ): void {
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 1.85, 0.22));
    const postCoords: ReadonlyArray<readonly [number, number, number]> = [
      [-6.0, 0.65, -2.8],
      [-6.0, 0.65, 0.65],
      [-6.0, 0.65, 2.75],
      [6.0, 0.65, -2.8],
      [6.0, 0.65, 0.65],
      [6.0, 0.65, 2.75]
    ];
    for (const [px, py, pz] of postCoords) {
      const post = new THREE.Mesh(postGeo, palette.darkWoodMat);
      post.position.set(px, py, pz);
      this.root.add(post);
    }

    const ropeGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6));
    ropeGeo.rotateZ(Math.PI / 2);
    for (const rz of [-2.2, 1.45, 2.3]) {
      const rope = new THREE.Mesh(ropeGeo, palette.plankWoodMat);
      rope.position.set(0, -0.52, rz);
      this.root.add(rope);
    }

    // Elevated background mine trestles & ruined fore tracks (non-walkable scenery only).
    const backTrestleGeo = this.trackGeo(new THREE.BoxGeometry(3.2, 0.14, 0.58));
    const leftTrestle = new THREE.Mesh(backTrestleGeo, palette.darkWoodMat);
    leftTrestle.position.set(-4.1, 0.72, -3.75);
    leftTrestle.rotation.z = -0.08;
    this.root.add(leftTrestle);

    const rightTrestle = new THREE.Mesh(backTrestleGeo, palette.darkWoodMat);
    rightTrestle.position.set(4.5, 0.82, -4.15);
    rightTrestle.rotation.set(0.12, -0.25, 0.15);
    this.root.add(rightTrestle);

    const foreBrokenGeo = this.trackGeo(new THREE.BoxGeometry(2.4, 0.08, 0.56));
    for (const [fx, fy, fz, rotY] of [
      [-1.7, -0.95, 3.65, 0.12],
      [2.1, -0.95, 3.7, -0.18]
    ] as const) {
      const track = new THREE.Mesh(foreBrokenGeo, palette.darkWoodMat);
      track.position.set(fx, fy, fz);
      track.rotation.y = rotY;
      this.root.add(track);
    }

    const terraceGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 0.3, 0.9));
    const terrace = new THREE.Mesh(terraceGeo, palette.cliffRockMat);
    terrace.position.set(2.25, 0.1, -3.95);
    this.root.add(terrace);

    const tableGeo = this.trackGeo(new THREE.BoxGeometry(0.62, 0.36, 0.54));
    const table = new THREE.Mesh(tableGeo, palette.clothTableMat);
    table.position.set(2.25, 0.42, -3.9);
    this.root.add(table);

    const dinerBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 0.26, 8));
    const dinerHeadGeo = this.trackGeo(new THREE.SphereGeometry(0.13, 8, 8));
    for (const [dx, dz] of [
      [1.75, -3.95],
      [2.72, -3.8]
    ] as const) {
      const body = new THREE.Mesh(dinerBodyGeo, palette.dinerCoatMat);
      body.position.set(dx, 0.42, dz);
      const helmet = new THREE.Mesh(dinerHeadGeo, palette.dinerHelmetMat);
      helmet.position.set(dx, 0.64, dz);
      this.root.add(body, helmet);
    }

    const lanternGeo = this.trackGeo(new THREE.SphereGeometry(0.13, 10, 10));
    const lanternCapGeo = this.trackGeo(new THREE.ConeGeometry(0.16, 0.1, 8));
    const lanternCoords: ReadonlyArray<readonly [number, number, number]> = [
      [-6.0, 0.72, -1.6],
      [-6.0, 0.72, 1.35],
      [2.25, 0.78, -3.9],
      [6.0, 0.85, -1.85],
      [6.0, 0.72, 1.35]
    ];
    for (const [lx, ly, lz] of lanternCoords) {
      const glass = new THREE.Mesh(lanternGeo, palette.lanternGlassMat);
      glass.position.set(lx, ly, lz);
      const cap = new THREE.Mesh(lanternCapGeo, palette.darkWoodMat);
      cap.position.set(lx, ly + 0.13, lz);
      this.root.add(glass, cap);
    }

    for (const [lx, ly, lz] of [
      [-3.1, 1.45, -1.2],
      [3.1, 1.45, -1.4]
    ] as const) {
      const light = new THREE.PointLight('#ff9d3b', 0.42, 7.5, 2);
      light.castShadow = false;
      light.position.set(lx, ly, lz);
      this.warmLights.push(light);
      this.root.add(light);
    }
  }
}
