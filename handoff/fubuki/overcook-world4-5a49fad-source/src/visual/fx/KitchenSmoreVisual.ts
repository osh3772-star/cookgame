import * as THREE from 'three';

export type SmoreVariant = 'plain' | 'chocolate' | 'banana' | 'chocolate_banana';

interface OffsetSpec {
  readonly position: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
}

const CRACKER_SIZE = 0.228;
const BANANA_COIN_RADIUS = 0.038;

const PINHOLE_COORDS: ReadonlyArray<readonly [number, number]> = [
  [-0.07, -0.072],
  [0, -0.072],
  [0.07, -0.072],
  [-0.07, -0.036],
  [0, -0.036],
  [0.07, -0.036],
  [-0.07, 0.036],
  [0, 0.036],
  [0.07, 0.036],
  [-0.07, 0.072],
  [0, 0.072],
  [0.07, 0.072],
];

const MARSHMALLOW_LOBE_SPECS: ReadonlyArray<OffsetSpec> = [
  { position: [0.062, 0.052, 0.058], rotation: [0.06, 0.4, -0.05], scale: [1.05, 0.72, 0.95] },
  { position: [-0.066, 0.051, 0.054], rotation: [-0.05, -0.3, 0.06], scale: [1.0, 0.7, 1.02] },
  { position: [0.058, 0.053, -0.062], rotation: [-0.04, 0.2, 0.04], scale: [1.02, 0.72, 0.96] },
  { position: [-0.06, 0.05, -0.058], rotation: [0.05, -0.5, -0.04], scale: [0.98, 0.68, 1.04] },
];

const ROAST_RING_SPECS: ReadonlyArray<OffsetSpec> = [
  { position: [0.094, 0.052, 0.04], rotation: [0.1, 0.35, 0.25], scale: [0.9, 1.05, 1.15] },
  { position: [-0.096, 0.051, 0.028], rotation: [-0.12, -0.2, -0.22], scale: [0.95, 1.0, 1.1] },
  { position: [0.034, 0.054, -0.095], rotation: [-0.22, 0.15, 0.08], scale: [1.15, 1.02, 0.9] },
  { position: [-0.042, 0.05, 0.094], rotation: [0.2, -0.1, -0.1], scale: [1.12, 0.98, 0.92] },
];

const CHAR_SPOT_SPECS: ReadonlyArray<OffsetSpec> = [
  { position: [0.104, 0.056, 0.052], rotation: [0.18, 0.5, 0.2], scale: [1.2, 0.85, 1.0] },
  { position: [-0.106, 0.05, -0.036], rotation: [-0.15, -0.4, -0.15], scale: [1.05, 0.9, 1.2] },
  { position: [0.044, 0.058, -0.104], rotation: [-0.2, 0.2, 0.12], scale: [1.15, 0.8, 1.05] },
  { position: [-0.056, 0.048, 0.102], rotation: [0.2, -0.25, -0.1], scale: [1.1, 0.85, 1.1] },
  { position: [0.098, 0.046, -0.054], rotation: [-0.1, 0.7, 0.18], scale: [0.95, 0.8, 1.15] },
];

const CHOCOLATE_BAR_SPECS: ReadonlyArray<OffsetSpec> = [
  { position: [-0.052, 0.023, 0.052], rotation: [0, 0.42, 0] },
  { position: [0.052, 0.025, -0.052], rotation: [0, 0.42, 0] },
  { position: [0.058, 0.024, 0.05], rotation: [0, -0.36, 0] },
  { position: [-0.056, 0.026, -0.048], rotation: [0, -0.36, 0] },
];

const BANANA_COIN_SPECS: ReadonlyArray<OffsetSpec> = [
  { position: [0.09, 0.075, 0.048], rotation: [0.09, 0.22, -0.14] },
  { position: [-0.09, 0.074, 0.056], rotation: [0.1, -0.28, 0.15] },
  { position: [0.054, 0.076, -0.092], rotation: [-0.12, 0.36, -0.08] },
  { position: [-0.084, 0.073, -0.068], rotation: [-0.1, -0.18, 0.13] },
];

const BANANA_SEED_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0.008, 0.003],
  [-0.007, 0.006],
  [0.001, -0.009],
];

/**
 * Stylized low-poly 3D visual of a completed campfire s'more sandwich.
 * Origin sits at bottom-center (y = 0) with approximate 0.26m width and 0.11m height.
 */
export class KitchenSmoreVisual {
  readonly root: THREE.Group;

  private readonly chocolateGroup: THREE.Group;
  private readonly bananaGroup: THREE.Group;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private disposed = false;

  constructor(variant: SmoreVariant = 'plain') {
    this.root = new THREE.Group();
    this.root.name = 'KitchenSmoreVisual';

    const crackerGeometry = this.createCrackerGeometrySet();
    const crackerMaterials = {
      body: this.makeMaterial(0xc69562, 0.78),
      topCap: this.makeMaterial(0xe4bb81, 0.74),
      groove: this.makeMaterial(0x8f653e, 0.86),
    };

    const bottomCracker = this.buildGrahamCracker('SmoreBottomCracker', crackerGeometry, crackerMaterials);
    bottomCracker.position.set(0, 0, 0);
    bottomCracker.rotation.set(0, 0.04, 0);
    this.root.add(bottomCracker);

    this.chocolateGroup = this.buildChocolateLayer();
    this.root.add(this.chocolateGroup);

    const marshmallowGroup = this.buildRoastedMarshmallow();
    this.root.add(marshmallowGroup);

    this.bananaGroup = this.buildBananaLayer();
    this.root.add(this.bananaGroup);

    const topCracker = this.buildGrahamCracker('SmoreTopCracker', crackerGeometry, crackerMaterials);
    topCracker.position.set(0, 0.084, 0);
    topCracker.rotation.set(-0.04, -0.14, 0.03);
    this.root.add(topCracker);

    this.setVariant(variant);
  }

  /**
   * Switches visible optional toppings between s'more variants without allocating GPU resources.
   */
  setVariant(variant: SmoreVariant): void {
    if (this.disposed) {
      return;
    }
    this.chocolateGroup.visible = variant === 'chocolate' || variant === 'chocolate_banana';
    this.bananaGroup.visible = variant === 'banana' || variant === 'chocolate_banana';
  }

  /**
   * Detaches this visual from its parent and disposes only self-owned Three.js resources.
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

  private makeMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    spec?: OffsetSpec,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (spec) {
      mesh.position.set(spec.position[0], spec.position[1], spec.position[2]);
      if (spec.rotation) {
        mesh.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
      }
      if (spec.scale) {
        mesh.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
      }
    }
    return mesh;
  }

  private createCrackerGeometrySet(): {
    base: THREE.BoxGeometry;
    cap: THREE.BoxGeometry;
    score: THREE.BoxGeometry;
    pinhole: THREE.CylinderGeometry;
  } {
    return {
      base: this.trackGeo(new THREE.BoxGeometry(CRACKER_SIZE, 0.014, CRACKER_SIZE)),
      cap: this.trackGeo(new THREE.BoxGeometry(CRACKER_SIZE - 0.014, 0.004, CRACKER_SIZE - 0.014)),
      score: this.trackGeo(new THREE.BoxGeometry(CRACKER_SIZE - 0.02, 0.0024, 0.0065)),
      pinhole: this.trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0022, 6)),
    };
  }

  private buildGrahamCracker(
    name: string,
    geometries: {
      base: THREE.BoxGeometry;
      cap: THREE.BoxGeometry;
      score: THREE.BoxGeometry;
      pinhole: THREE.CylinderGeometry;
    },
    materials: {
      body: THREE.Material;
      topCap: THREE.Material;
      groove: THREE.Material;
    },
  ): THREE.Group {
    const group = new THREE.Group();
    group.name = name;

    group.add(this.makeMesh(geometries.base, materials.body, { position: [0, 0.007, 0] }));
    group.add(this.makeMesh(geometries.cap, materials.topCap, { position: [0, 0.015, 0] }));
    group.add(this.makeMesh(geometries.score, materials.groove, { position: [0, 0.0172, 0] }));

    for (const [x, z] of PINHOLE_COORDS) {
      group.add(this.makeMesh(geometries.pinhole, materials.groove, { position: [x, 0.0171, z] }));
    }

    return group;
  }

  private buildRoastedMarshmallow(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'SmoreRoastedMarshmallow';

    const creamMat = this.makeMaterial(0xfff1e7, 0.62);
    const toastMat = this.makeMaterial(0xc97b3b, 0.72);
    const charMat = this.makeMaterial(0x6d3519, 0.84);

    const coreGeo = this.trackGeo(new THREE.CylinderGeometry(0.094, 0.102, 0.072, 12));
    const lobeGeo = this.trackGeo(new THREE.SphereGeometry(0.052, 10, 8));
    const toastGeo = this.trackGeo(new THREE.SphereGeometry(0.028, 8, 6));
    const charGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 7, 6));

    // Embedded 1mm into bottom cracker cap so 'plain' has zero floating gap.
    group.add(
      this.makeMesh(coreGeo, creamMat, {
        position: [0, 0.052, 0],
        scale: [1.06, 1, 0.96],
      }),
    );

    for (const spec of MARSHMALLOW_LOBE_SPECS) {
      group.add(this.makeMesh(lobeGeo, creamMat, spec));
    }
    for (const spec of ROAST_RING_SPECS) {
      group.add(this.makeMesh(toastGeo, toastMat, spec));
    }
    for (const spec of CHAR_SPOT_SPECS) {
      group.add(this.makeMesh(charGeo, charMat, spec));
    }

    return group;
  }

  private buildChocolateLayer(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'SmoreChocolateLayer';

    const darkChocMat = this.makeMaterial(0x4b2a1e, 0.36, 0.06);
    const meltedChocMat = this.makeMaterial(0x3a1e14, 0.24, 0.08);

    const squareGeo = this.trackGeo(new THREE.BoxGeometry(0.098, 0.014, 0.098));
    const bevelTopGeo = this.trackGeo(new THREE.BoxGeometry(0.082, 0.005, 0.082));
    const dripGeo = this.trackGeo(new THREE.CylinderGeometry(0.114, 0.122, 0.007, 10));

    group.add(
      this.makeMesh(dripGeo, meltedChocMat, {
        position: [0, 0.0205, 0],
        rotation: [0, 0.35, 0],
        scale: [1.08, 1, 0.92],
      }),
    );

    for (const spec of CHOCOLATE_BAR_SPECS) {
      const piece = new THREE.Group();
      piece.position.set(spec.position[0], spec.position[1], spec.position[2]);
      if (spec.rotation) {
        piece.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
      }
      piece.add(this.makeMesh(squareGeo, darkChocMat));
      piece.add(this.makeMesh(bevelTopGeo, meltedChocMat, { position: [0, 0.007, 0] }));
      group.add(piece);
    }

    return group;
  }

  private buildBananaLayer(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'SmoreBananaLayer';

    const fleshMat = this.makeMaterial(0xffedb7, 0.56);
    const rimMat = this.makeMaterial(0xf2cd54, 0.64);
    const seedMat = this.makeMaterial(0x917844, 0.78);

    const fleshGeo = this.trackGeo(
      new THREE.CylinderGeometry(BANANA_COIN_RADIUS - 0.003, BANANA_COIN_RADIUS - 0.003, 0.01, 12),
    );
    const rimGeo = this.trackGeo(
      new THREE.CylinderGeometry(BANANA_COIN_RADIUS, BANANA_COIN_RADIUS, 0.007, 12),
    );
    const seedGeo = this.trackGeo(new THREE.BoxGeometry(0.0032, 0.0018, 0.0032));

    for (const spec of BANANA_COIN_SPECS) {
      const coin = new THREE.Group();
      coin.position.set(spec.position[0], spec.position[1], spec.position[2]);
      if (spec.rotation) {
        coin.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
      }

      coin.add(this.makeMesh(rimGeo, rimMat));
      coin.add(this.makeMesh(fleshGeo, fleshMat));
      for (const [sx, sz] of BANANA_SEED_OFFSETS) {
        coin.add(this.makeMesh(seedGeo, seedMat, { position: [sx, 0.0049, sz] }));
      }
      group.add(coin);
    }

    return group;
  }
}
