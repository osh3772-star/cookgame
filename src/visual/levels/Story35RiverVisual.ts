// Story 3-5 river visual — bamboo raft visuals, water, cliffs, leaves.
//
// Public API:
//   new Story35RiverVisual()
//   public readonly root: THREE.Group
//   public readonly raftRoots: Readonly<Record<Story35RaftId, THREE.Group>>
//   setRaftPose(raftId: Story35RaftId, pose: {x:number,y:number,z:number}): void
//   setSimulationTime(seconds: number): void
//   dispose(): void
//
// DEV local floor 6.3 x 3.5, grid 0.7. Raft root Y0 is playable deck top (BOTTOM
// seed). Bamboo cylinders run north-south, cylindrical edge rails, rounded end
// caps, restrained rope lashings. Geometry stays inside shared floor footprint;
// supports below Y0; no raised collision-like blockers across walking openings.
// Water plane + foam driven by simulation seconds only; deck Y never moves.
// RAF/interval/Date.now/shaders/assets prohibited.

import * as THREE from 'three';
import {
  Story35RaftId,
  STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV
} from './Story35KitchenLayout';

export class Story35RiverVisual {
  /** Root group for the whole river scene (background + scene furniture + rafts). */
  public readonly root: THREE.Group;

  /** Per-raft deck top group. Y0 = playable deck top, local +Z = raft head (north). */
  public readonly raftRoots: Readonly<Record<Story35RaftId, THREE.Group>>;

  private disposed = false;
  private _materials: Map<string, THREE.Material> = new Map();
  private _geometries: Map<string, THREE.BufferGeometry> = new Map();

  // Shared bamboo geometry assets (instanced where useful).
  private _bambooGeometry?: THREE.CylinderGeometry;
  // Shared bamboo end-cap geometry (rounded cap).
  private _bambooEndCapGeometry?: THREE.CylinderGeometry;
  // Shared rope lashing geometry (thin cylinder / torus).
  private _lashingGeometry?: THREE.CylinderGeometry;

  // Water plane material (animated via time offset, not a new renderer/RAF).
  private _waterMesh?: THREE.Mesh;

  // Reused tint for setSimulationTime (avoids a Color allocation per call).
  private _waterTint = new THREE.Color(0x4FC3D4);

  // Background rock bank + broad leaves / lily pads — frozen outside movement envelope.
  private _bankGroup?: THREE.Group;

  // Sim-time driven animation state (no own clock / RAF / Date.now).

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story35RiverVisual';

    // Raft roots: one group per raft, Y0 = playable deck top.
    this.raftRoots = {
      fryer: new THREE.Group(),
      prep: new THREE.Group(),
    } as Readonly<Record<Story35RaftId, THREE.Group>>;

    // --- Materials ---
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x8B7350,
      roughness: 0.85,
      metalness: 0,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4FC3D4,
      roughness: 0.4,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x7A5C3A,
      roughness: 0.9,
      metalness: 0,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x4A4A4A,
      roughness: 0.7,
      metalness: 0.1,
    });
    const lashingMat = new THREE.MeshStandardMaterial({
      color: 0x8B7350,
      roughness: 0.6,
      metalness: 0.05,
    });

    this._materials.set('deck', deckMat);
    this._materials.set('water', waterMat);
    this._materials.set('bamboo', bambooMat);
    this._materials.set('rail', railMat);
    this._materials.set('lashing', lashingMat);

    // Build river background: rock bank + broad leaves / lily pads.
    this._buildBackground();
    this.root.add(this._bankGroup!);

    // Build each raft deck top (Y0 = playable deck top).
    this._buildRaftRoots();

    // Water plane below rafts (covers the full movement envelope + raft footprint).
    this._buildWater();
  }

  public setRaftPose(raftId: Story35RaftId, pose: { x: number; y: number; z: number }): void {
    if (this.disposed) return;
    if (!Number.isFinite(pose.x) || !Number.isFinite(pose.y) || !Number.isFinite(pose.z)) return;
    if (this.raftRoots[raftId] === undefined) return;

    const group = this.raftRoots[raftId];
    group.position.set(pose.x, pose.y, pose.z);
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;
    // Water surface + foam ripples only; deck Y never moves.
    if (this._waterMesh) {
      const waterMat = this._materials.get('water') as THREE.MeshStandardMaterial;
      // Gentle foam animation via color tint + a secondary animated opacity ripple.
      const r = 0.4 + 0.08 * Math.sin(seconds * 0.25);
      const g = 0.76 + 0.06 * Math.sin(seconds * 0.31) * 0.9;
      const b = 0.83 + 0.05 * Math.sin(seconds * 0.22) * 0.9;
      this._waterTint.setRGB(r, g, b);
      waterMat.color.copy(this._waterTint);
      waterMat.opacity = 0.75 + 0.05 * Math.sin(seconds * 0.13);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Dispose each material.
    for (const mat of this._materials.values()) {
      mat.dispose();
    }
    // Dispose each geometry.
    for (const geo of this._geometries.values()) {
      geo.dispose();
    }
    // Clear and remove everything.
    this.root.clear();
    this.root.removeFromParent();
  }

  // ---------------------------------------------------------------------
  // Private construction helpers
  // ---------------------------------------------------------------------

  private _buildBackground(): void {

    // Warm rock bank (cylinder stack + a couple of rock flats).
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8B7350, roughness: 0.9 });
    this._materials.set('rock', rockMat);

    const bankMat = new THREE.MeshStandardMaterial({ color: 0x6B4226, roughness: 0.92 });
    this._materials.set('bankMat', bankMat);

    // Far bank + visible leaves/lily pads. Placed outside raft movement envelope.
    const bankGroup = new THREE.Group();
    bankGroup.name = 'RiverBackground';
    bankGroup.position.set(0, 0, -6.5);

    // Rock bank: a few stacked rounded cylinders.
    const c1Geo = new THREE.CylinderGeometry(4.5, 5.2, 3.2, 16);
    const c1Mat = new THREE.MeshStandardMaterial({ color: 0x7A5C3A, roughness: 0.9 });
    this._geometries.set('bankRockLow', c1Geo);
    this._materials.set('bankRockLow', c1Mat);
    const c1 = new THREE.Mesh(c1Geo, c1Mat);
    c1.rotation.x = -Math.PI / 2;
    c1.position.z = 0.6;
    bankGroup.add(c1);

    const c2Geo = new THREE.CylinderGeometry(3.6, 4.2, 2.6, 16);
    const c2Mat = new THREE.MeshStandardMaterial({ color: 0x6B4226, roughness: 0.92 });
    this._geometries.set('bankRockHigh', c2Geo);
    this._materials.set('bankRockHigh', c2Mat);
    const c2 = new THREE.Mesh(c2Geo, c2Mat);
    c2.rotation.x = -Math.PI / 2;
    c2.position.z = 1.4;
    bankGroup.add(c2);

    // Palm leaves / broad lily pads: simple flat discs.
    const palmMat = new THREE.MeshStandardMaterial({ color: 0x3A7D44, roughness: 0.6 });
    this._materials.set('palmMat', palmMat);

    const leafGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.04, 12);
    this._geometries.set('leaf', leafGeo);
    for (let i = 0; i < 8; i++) {
      const r = 0.6 + i * 0.5;
      const leaf = new THREE.Mesh(leafGeo, palmMat);
      leaf.position.set(0, 0.5, r);
      leaf.rotation.z = Math.sin(i * 1.7) * 0.4;
      leaf.rotation.x = Math.cos(i * 1.3) * 0.3;
      bankGroup.add(leaf);
    }

    // Warm rock cliff backdrop.
    const rockGeo = new THREE.BoxGeometry(22, 1.6, 1.3);
    const rockCliffMat = new THREE.MeshStandardMaterial({ color: 0x6B4226, roughness: 0.92 });
    this._geometries.set('rockCliff', rockGeo);
    this._materials.set('rockCliff', rockCliffMat);
    const rock = new THREE.Mesh(rockGeo, rockCliffMat);
    rock.position.set(0, 0.7, -6.8);
    bankGroup.add(rock);

    this._bankGroup = bankGroup;
  }

  private _buildRaftRoots(): void {
    const floor = STORY35_RAFT_LOCAL_FLOOR_RECTS_DEV;

    for (const raftId of ['fryer', 'prep'] as Story35RaftId[]) {
      const local = floor[raftId];
      const root = this.raftRoots[raftId];

      // Deck top geometry (bottom Y0 = playable deck top).
      const deckMat = this._materials.get('deck')!;
      const deckGeo = new THREE.PlaneGeometry(local.width, local.depth);
      this._geometries.set(`deck-${raftId}`, deckGeo);
      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.rotation.x = -Math.PI / 2;
      deck.position.y = 0;
      root.add(deck);

      // Deck edges: wood frame / edge rails, one per side.
      // (was: `for i < 2` loop ignored `i` — north/east edges built twice at the
      // same spots, south/west missing, and the east rail used rotation.y so it
      // stood upright with length = width instead of lying along Z with depth.)
      const edgeMat = this._materials.get('rail')!;
      const edgeGeoX = new THREE.CylinderGeometry(0.08, 0.08, local.width, 12);
      const edgeGeoZ = new THREE.CylinderGeometry(0.08, 0.08, local.depth, 12);
      this._geometries.set(`edgeX-${raftId}`, edgeGeoX);
      this._geometries.set(`edgeZ-${raftId}`, edgeGeoZ);
      const northEdge = new THREE.Mesh(edgeGeoX, edgeMat);
      northEdge.rotation.z = Math.PI / 2;
      northEdge.position.set(0, 0.2, -local.depth / 2 + 0.08);
      root.add(northEdge);
      const southEdge = new THREE.Mesh(edgeGeoX, edgeMat);
      southEdge.rotation.z = Math.PI / 2;
      southEdge.position.set(0, 0.2, local.depth / 2 - 0.08);
      root.add(southEdge);
      const eastEdge = new THREE.Mesh(edgeGeoZ, edgeMat);
      eastEdge.rotation.x = Math.PI / 2;
      eastEdge.position.set(local.width / 2 - 0.08, 0.2, 0);
      root.add(eastEdge);
      const westEdge = new THREE.Mesh(edgeGeoZ, edgeMat);
      westEdge.rotation.x = Math.PI / 2;
      westEdge.position.set(-local.width / 2 + 0.08, 0.2, 0);
      root.add(westEdge);

      // Rope lashings across the deck top (restrained, not blocking).
      // Bamboo runs north-south (Z), so lashings lie across it along X.
      if (!this._lashingGeometry) {
        this._lashingGeometry = new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6);
        this._geometries.set('lashing', this._lashingGeometry);
      }
      const lashingGeo = this._lashingGeometry;
      for (let i = 0; i < 3; i++) {
        const lashGeo = lashingGeo.clone() as THREE.CylinderGeometry;
        this._geometries.set(`lashing-${raftId}-${i}`, lashGeo);
        const lash = new THREE.Mesh(lashGeo, this._materials.get('lashing')!);
        lash.rotation.z = Math.PI / 2;
        lash.position.set(0, 0.05, -local.depth / 2 + 0.2 + i * 0.8);
        root.add(lash);
      }

      // Bamboo support columns below Y0 (geometry stays inside shared floor footprint).
      const bambooMat = this._materials.get('bamboo')!;
      if (!this._bambooGeometry) {
        this._bambooGeometry = new THREE.CylinderGeometry(0.15, 0.15, 1.2, 12);
        this._geometries.set('bamboo', this._bambooGeometry);
      }
      const bambooGeo = this._bambooGeometry;
      if (!this._bambooEndCapGeometry) {
        this._bambooEndCapGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12);
        this._geometries.set('bambooEndCap', this._bambooEndCapGeometry);
      }
      const endCapGeo = this._bambooEndCapGeometry;
      for (let i = 0; i < 3; i++) {
        const colGeo = bambooGeo.clone() as THREE.CylinderGeometry;
        this._geometries.set(`bamboo-${raftId}-${i}`, colGeo);
        const col = new THREE.Mesh(colGeo, bambooMat);
        // Column top flush with deck Y0 (was y=-0.2 with height 1.2, poking 0.4 above the deck).
        col.position.set((i - 1) * 1.5, -0.6, 0);
        root.add(col);
        // End caps at the pole ends: top cap flush with deck Y0 (-0.3..0),
        // bottom cap flush with the pole base (-1.2..-0.9). x matches the pole.
        for (const end of [-1, 1]) {
          const capGeo = endCapGeo.clone() as THREE.CylinderGeometry;
          this._geometries.set(`endCap-${raftId}-${i}-${end}`, capGeo);
          const cap = new THREE.Mesh(capGeo, this._materials.get('bamboo')!);
          cap.position.set((i - 1) * 1.5, end === 1 ? -0.15 : -1.05, 0);
          root.add(cap);
        }
      }

      // Extend visible deck width with rounded rails (edge support).
      // (was: `for i < 2` loop ignored `i` — both rails built twice at the same spots.)
      const railMat = this._materials.get('rail')!;
      const railGeoNorth = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8);
      this._geometries.set(`rail-${raftId}-north`, railGeoNorth);
      const rail = new THREE.Mesh(railGeoNorth, railMat);
      rail.position.set(0, 0.05, -local.depth / 2 + 0.11);
      rail.rotation.z = Math.PI / 2;
      root.add(rail);
      const railGeoSouth = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8);
      this._geometries.set(`rail-${raftId}-south`, railGeoSouth);
      const rail2 = new THREE.Mesh(railGeoSouth, railMat);
      rail2.position.set(0, 0.05, local.depth / 2 - 0.11);
      rail2.rotation.z = Math.PI / 2;
      root.add(rail2);

      // Attach raft root to the shared parent (river background).
      this.root.add(root);
    }
  }

  private _buildWater(): void {
    const waterMat = this._materials.get('water')!;
    // Sized from STORY35_MOVEMENT_BOUNDS_DEV (x ±11.2, z ±4.2) + raft half
    // footprint (3.15 x 1.75): x needs ±14.35 -> width 30, z needs ±5.95 -> depth 12.
    const waterGeo = new THREE.PlaneGeometry(30, 12);
    this._geometries.set('water', waterGeo);
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.02, 0);
    this.root.add(water);
    this._waterMesh = water;
  }
}
