import * as THREE from 'three';

export type IslandStationSlot = 'ingredient' | 'plates' | 'serve' | 'pan';

interface AnchorSpec {
  readonly slot: IslandStationSlot;
  readonly name: string;
  readonly position: readonly [number, number, number];
}

const ISLAND_DECK_RADIUS = 2.2;
const LEAF_COUNT = 16;
const LEAF_CENTER_RADIUS = 2.08;

const BUTTON_CENTER_Z = 3.1;
const BUTTON_ANCHOR_Y = 0.8;
const BUTTON_IDLE_Y = 0.258;
const BUTTON_PRESSED_Y = 0.23;
const COLOR_BUTTON_IDLE = 0xfacc15;
const COLOR_BUTTON_PRESSED = 0xd97706;

// Authored development quadrant anchor coordinates (north = -Z).
const STATION_ANCHOR_SPECS: ReadonlyArray<AnchorSpec> = [
  { slot: 'ingredient', name: 'IslandAnchorIngredientNW', position: [-0.85, 0.8, -0.85] },
  { slot: 'plates', name: 'IslandAnchorPlatesNE', position: [0.85, 0.8, -0.85] },
  { slot: 'serve', name: 'IslandAnchorServeSW', position: [-0.85, 0.8, 0.85] },
  { slot: 'pan', name: 'IslandAnchorPanSE', position: [0.85, 0.8, 0.85] },
];

const PLANK_GROOVE_Z: ReadonlyArray<number> = [-1.62, -1.08, -0.54, 0.54, 1.08, 1.62];

const CARDINAL_BOLLARD_COORDS: ReadonlyArray<readonly [number, number]> = [
  [0, -2.06],
  [0, 2.06],
  [-2.06, 0],
  [2.06, 0],
];

const SOUTH_DOCK_PLANK_Z: ReadonlyArray<number> = [2.66, 2.9, 3.14, 3.38, 3.62];

const RIVET_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-0.17, -0.17],
  [0.17, -0.17],
  [-0.17, 0.17],
  [0.17, 0.17],
];

/**
 * Stylized rotating wooden island and fixed south button dock visual component.
 * Pre-allocates all Three.js geometries and materials in constructor; external props attached to
 * anchors are preserved and never disposed by this class.
 */
export class RotatingIslandVisual {
  readonly root: THREE.Group;
  readonly rotatingRoot: THREE.Group;
  readonly fixedButtonAnchor: THREE.Object3D;

  private readonly stationAnchors: Record<IslandStationSlot, THREE.Object3D>;
  private readonly buttonCapMesh: THREE.Mesh;
  private readonly buttonCapMaterial: THREE.MeshStandardMaterial;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'RotatingIslandVisual';

    this.rotatingRoot = new THREE.Group();
    this.rotatingRoot.name = 'RotatingIslandDeckRoot';

    const woodMaterials = {
      keel: this.makeMaterial(0x6f482b, 0.86),
      deck: this.makeMaterial(0xc78f56, 0.8),
      beam: this.makeMaterial(0x9c673a, 0.78),
      cap: this.makeMaterial(0xdfb67e, 0.76),
      groove: this.makeMaterial(0x8c5b32, 0.84),
      rope: this.makeMaterial(0xd9bc8c, 0.88),
    };

    const bollardShapes = {
      post: this.trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 0.24, 10)),
      cap: this.trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.012, 10)),
      rope: this.trackGeo(new THREE.TorusGeometry(0.106, 0.024, 6, 12).rotateX(Math.PI / 2)),
    };

    this.buildRotatingIslandParts(woodMaterials, bollardShapes);

    const anchorMap = {} as Record<IslandStationSlot, THREE.Object3D>;
    for (const spec of STATION_ANCHOR_SPECS) {
      const anchor = new THREE.Group();
      anchor.name = spec.name;
      anchor.position.set(spec.position[0], spec.position[1], spec.position[2]);
      this.rotatingRoot.add(anchor);
      anchorMap[spec.slot] = anchor;
    }
    this.stationAnchors = anchorMap;

    const fixedDockGroup = new THREE.Group();
    fixedDockGroup.name = 'RotatingIslandFixedSouthDock';
    const { buttonMesh, buttonMaterial } = this.buildFixedDockParts(
      fixedDockGroup,
      woodMaterials,
      bollardShapes,
    );
    this.buttonCapMesh = buttonMesh;
    this.buttonCapMaterial = buttonMaterial;

    const buttonAnchor = new THREE.Group();
    buttonAnchor.name = 'IslandFixedButtonAnchor';
    buttonAnchor.position.set(0, BUTTON_ANCHOR_Y, BUTTON_CENTER_Z);
    this.fixedButtonAnchor = buttonAnchor;

    this.root.add(this.rotatingRoot, fixedDockGroup, this.fixedButtonAnchor);
  }

  /**
   * Returns the rotating quadrant anchor corresponding to the given station slot.
   */
  getStationAnchor(slot: IslandStationSlot): THREE.Object3D {
    return this.stationAnchors[slot];
  }

  /**
   * Sets the island rotation around the vertical Y axis in radians when valid and finite.
   */
  setAngle(angleRadians: number): void {
    if (this.disposed || !Number.isFinite(angleRadians)) {
      return;
    }
    this.rotatingRoot.rotation.y = angleRadians;
  }

  /**
   * Updates only the fixed yellow button height and surface color to reflect pressed state.
   */
  setButtonPressed(pressed: boolean): void {
    if (this.disposed) {
      return;
    }
    this.buttonCapMesh.position.y = pressed ? BUTTON_PRESSED_Y : BUTTON_IDLE_Y;
    this.buttonCapMaterial.color.setHex(pressed ? COLOR_BUTTON_PRESSED : COLOR_BUTTON_IDLE);
  }

  /**
   * Detaches `root` and disposes only self-owned Three.js resources; external anchor children remain untouched.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.root.removeFromParent();

    for (const material of this.ownedMaterials) {
      material.dispose();
    }
    for (const geometry of this.ownedGeometries) {
      geometry.dispose();
    }
    this.ownedMaterials.length = 0;
    this.ownedGeometries.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.push(geometry);
    return geometry;
  }

  private makeMaterial(color: number, roughness: number, metalness = 0.02): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.ownedMaterials.push(material);
    return material;
  }

  private createMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position?: readonly [number, number, number],
    rotation?: readonly [number, number, number],
    scale?: readonly [number, number, number],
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
    if (scale) {
      mesh.scale.set(scale[0], scale[1], scale[2]);
    }
    return mesh;
  }

  private addBollard(
    parent: THREE.Group,
    x: number,
    z: number,
    shapes: {
      post: THREE.CylinderGeometry;
      cap: THREE.CylinderGeometry;
      rope: THREE.TorusGeometry;
    },
    materials: {
      beam: THREE.Material;
      cap: THREE.Material;
      rope: THREE.Material;
    },
  ): void {
    parent.add(this.createMesh(shapes.post, materials.beam, [x, 0.2, z]));
    parent.add(this.createMesh(shapes.cap, materials.cap, [x, 0.324, z]));
    parent.add(this.createMesh(shapes.rope, materials.rope, [x, 0.265, z]));
  }

  private buildRotatingIslandParts(
    woodMaterials: {
      keel: THREE.Material;
      deck: THREE.Material;
      beam: THREE.Material;
      cap: THREE.Material;
      groove: THREE.Material;
      rope: THREE.Material;
    },
    bollardShapes: {
      post: THREE.CylinderGeometry;
      cap: THREE.CylinderGeometry;
      rope: THREE.TorusGeometry;
    },
  ): void {
    const leafLightMat = this.makeMaterial(0x65a30d, 0.78);
    const leafDarkMat = this.makeMaterial(0x4d7c0f, 0.8);
    const leafGeo = this.trackGeo(new THREE.CylinderGeometry(0.34, 0.37, 0.055, 7));

    for (let i = 0; i < LEAF_COUNT; i++) {
      const angle = (i * Math.PI * 2) / LEAF_COUNT;
      const x = Math.cos(angle) * LEAF_CENTER_RADIUS;
      const z = Math.sin(angle) * LEAF_CENTER_RADIUS;
      const y = i % 2 === 0 ? 0.045 : 0.068;
      this.rotatingRoot.add(
        this.createMesh(
          leafGeo,
          i % 2 === 0 ? leafLightMat : leafDarkMat,
          [x, y, z],
          [0, -angle, 0],
          [1.18, 1, 0.92],
        ),
      );
    }

    const keelGeo = this.trackGeo(
      new THREE.CylinderGeometry(ISLAND_DECK_RADIUS - 0.06, ISLAND_DECK_RADIUS - 0.12, 0.08, 28),
    );
    const deckGeo = this.trackGeo(
      new THREE.CylinderGeometry(ISLAND_DECK_RADIUS, ISLAND_DECK_RADIUS - 0.02, 0.08, 28),
    );
    const hoopGeo = this.trackGeo(
      new THREE.TorusGeometry(ISLAND_DECK_RADIUS - 0.04, 0.055, 8, 32).rotateX(Math.PI / 2),
    );
    const beamEWGeo = this.trackGeo(new THREE.BoxGeometry(4.14, 0.052, 0.13));
    const beamNSGeo = this.trackGeo(new THREE.BoxGeometry(0.13, 0.054, 4.14));
    const centerKnotGeo = this.trackGeo(new THREE.TorusGeometry(0.11, 0.032, 6, 12).rotateX(Math.PI / 2));

    this.rotatingRoot.add(
      this.createMesh(keelGeo, woodMaterials.keel, [0, 0.04, 0]),
      this.createMesh(deckGeo, woodMaterials.deck, [0, 0.12, 0]),
      this.createMesh(hoopGeo, woodMaterials.beam, [0, 0.17, 0]),
      this.createMesh(beamEWGeo, woodMaterials.beam, [0, 0.184, 0]),
      this.createMesh(beamNSGeo, woodMaterials.beam, [0, 0.186, 0]),
      this.createMesh(centerKnotGeo, woodMaterials.rope, [0, 0.214, 0]),
    );

    for (const z of PLANK_GROOVE_Z) {
      const chordHalf = Math.sqrt(Math.max(0.25, (ISLAND_DECK_RADIUS - 0.08) ** 2 - z * z));
      const grooveGeo = this.trackGeo(new THREE.BoxGeometry(chordHalf * 2, 0.004, 0.024));
      this.rotatingRoot.add(this.createMesh(grooveGeo, woodMaterials.groove, [0, 0.161, z]));
    }

    for (const [bx, bz] of CARDINAL_BOLLARD_COORDS) {
      this.addBollard(this.rotatingRoot, bx, bz, bollardShapes, woodMaterials);
    }
  }

  private buildFixedDockParts(
    dockGroup: THREE.Group,
    woodMaterials: {
      keel: THREE.Material;
      deck: THREE.Material;
      beam: THREE.Material;
      cap: THREE.Material;
      rope: THREE.Material;
    },
    bollardShapes: {
      post: THREE.CylinderGeometry;
      cap: THREE.CylinderGeometry;
      rope: THREE.TorusGeometry;
    },
  ): {
    buttonMesh: THREE.Mesh;
    buttonMaterial: THREE.MeshStandardMaterial;
  } {
    const runnerGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.09, 1.2));
    const plankGeo = this.trackGeo(new THREE.BoxGeometry(1.36, 0.074, 0.21));
    const dockRailGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.05, 1.18));

    dockGroup.add(
      this.createMesh(runnerGeo, woodMaterials.keel, [-0.54, 0.045, 3.14]),
      this.createMesh(runnerGeo, woodMaterials.keel, [0.54, 0.045, 3.14]),
      this.createMesh(dockRailGeo, woodMaterials.beam, [-0.63, 0.182, 3.14]),
      this.createMesh(dockRailGeo, woodMaterials.beam, [0.63, 0.182, 3.14]),
    );

    for (const z of SOUTH_DOCK_PLANK_Z) {
      dockGroup.add(this.createMesh(plankGeo, woodMaterials.deck, [0, 0.125, z]));
    }

    this.addBollard(dockGroup, -0.58, 2.66, bollardShapes, woodMaterials);
    this.addBollard(dockGroup, 0.58, 2.66, bollardShapes, woodMaterials);

    const metalHousingMat = this.makeMaterial(0x94a3b8, 0.45, 0.3);
    const recessMat = this.makeMaterial(0x334155, 0.62, 0.15);
    const buttonMaterial = this.makeMaterial(COLOR_BUTTON_IDLE, 0.36, 0.04);

    const plateGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.05, 0.46));
    const rivetGeo = this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 6));
    const recessGeo = this.trackGeo(new THREE.CylinderGeometry(0.17, 0.185, 0.024, 16));
    const buttonGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.155, 0.07, 16));

    dockGroup.add(
      this.createMesh(plateGeo, metalHousingMat, [0, 0.186, BUTTON_CENTER_Z]),
      this.createMesh(recessGeo, recessMat, [0, 0.218, BUTTON_CENTER_Z]),
    );

    for (const [rx, rz] of RIVET_OFFSETS) {
      dockGroup.add(this.createMesh(rivetGeo, recessMat, [rx, 0.214, BUTTON_CENTER_Z + rz]));
    }

    const buttonMesh = this.createMesh(buttonGeo, buttonMaterial, [0, BUTTON_IDLE_Y, BUTTON_CENTER_Z]);
    buttonMesh.name = 'IslandYellowButton';
    dockGroup.add(buttonMesh);

    return { buttonMesh, buttonMaterial };
  }
}
