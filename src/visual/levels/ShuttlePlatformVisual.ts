import * as THREE from 'three';

const POOL_WIDTH = 9.2;
const POOL_DEPTH = 8.4;

const DOCK_WIDTH = 8.2;
const DOCK_DEPTH = 1.68;
const NORTH_DOCK_CENTER_Z = -2.76;
const SOUTH_DOCK_CENTER_Z = 2.76;

const SHUTTLE_WIDTH = 4.4;
const SHUTTLE_DEPTH = 2.4;

const BELT_HALF_WIDTH = 0.17;
const BELT_LENGTH = 1.06;
const BELT_TOP_Y = 0.785;

const LEVER_X = 3.35;
const NORTH_LEVER_Z = -3.05;
const SOUTH_LEVER_Z = 3.05;

const COLOR_LEVER_KNOB_IDLE = 0xef4444;
const COLOR_LEVER_KNOB_MOVING = 0xf59e0b;

/**
 * Stylized low-poly Three.js visual for the Kevin-style movable shuttle platform, fixed north/south
 * kitchen docks, opposing directional conveyor belts, and dock toggle levers.
 * All meshes/materials use authored development proportions and are disposed cleanly on teardown.
 */
export class ShuttlePlatformVisual {
  readonly root: THREE.Group;
  readonly shuttleGroup: THREE.Group;
  readonly fixedNorthGroup: THREE.Group;
  readonly fixedSouthGroup: THREE.Group;

  private readonly northLeverPivot: THREE.Group;
  private readonly southLeverPivot: THREE.Group;
  private readonly leverKnobMaterial: THREE.MeshStandardMaterial;
  private readonly anchors = new Map<string, THREE.Object3D>();
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private disposed = false;

  constructor(initialShuttleZ = -0.8) {
    this.root = new THREE.Group();
    this.root.name = 'ShuttlePlatformVisual';

    this.fixedNorthGroup = new THREE.Group();
    this.fixedNorthGroup.name = 'ShuttleFixedNorthDock';
    this.fixedSouthGroup = new THREE.Group();
    this.fixedSouthGroup.name = 'ShuttleFixedSouthDock';
    this.shuttleGroup = new THREE.Group();
    this.shuttleGroup.name = 'ShuttleMovingPlatform';
    this.shuttleGroup.position.set(0, 0, initialShuttleZ);

    this.leverKnobMaterial = this.makeMaterial(COLOR_LEVER_KNOB_IDLE, 0.35, 0.08);

    this.buildWaterPool();
    this.buildFixedDock(this.fixedNorthGroup, NORTH_DOCK_CENTER_Z, 0.84);
    this.buildFixedDock(this.fixedSouthGroup, SOUTH_DOCK_CENTER_Z, -0.84);

    this.northLeverPivot = this.buildLeverStand(this.fixedNorthGroup, LEVER_X, NORTH_LEVER_Z);
    this.southLeverPivot = this.buildLeverStand(this.fixedSouthGroup, LEVER_X, SOUTH_LEVER_Z);

    this.buildShuttleRaft();
    this.buildOpposingConveyors();

    this.root.add(this.fixedNorthGroup, this.fixedSouthGroup, this.shuttleGroup);
  }

  /**
   * Registers an interactive anchor frame attached either to the moving shuttle deck or fixed scene root.
   */
  registerAnchor(
    stationId: string,
    onShuttle: boolean,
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
    anchor.name = `shuttle_anchor_${stationId}`;
    anchor.position.set(localX, y, localZ);
    if (onShuttle) {
      this.shuttleGroup.add(anchor);
    } else {
      this.root.add(anchor);
    }
    this.anchors.set(stationId, anchor);
    return anchor;
  }

  getAnchor(stationId: string): THREE.Object3D | undefined {
    return this.anchors.get(stationId);
  }

  /**
   * Moves the central shuttle group along world Z and updates lever handle tilt/color.
   */
  setShuttlePose(z: number, moving: boolean, targetProgress: number): void {
    if (this.disposed || !Number.isFinite(z)) {
      return;
    }
    this.shuttleGroup.position.z = z;
    const tilt = targetProgress >= 0.5 ? 0.36 : -0.36;
    this.northLeverPivot.rotation.x = tilt;
    this.southLeverPivot.rotation.x = tilt;
    this.leverKnobMaterial.color.setHex(moving ? COLOR_LEVER_KNOB_MOVING : COLOR_LEVER_KNOB_IDLE);
  }

  /**
   * Detaches `root` and disposes only self-owned GPU resources; attached external equipment models
   * remain managed by the caller.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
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

  private trackGeo<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.push(geometry);
    return geometry;
  }

  private makeMaterial(color: number, roughness: number, metalness = 0.04): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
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

  private buildWaterPool(): void {
    const basinMat = this.makeMaterial(0x0c4a6e, 0.9);
    const waterMat = this.makeMaterial(0x0ea5e9, 0.25, 0.1);
    const foamMat = this.makeMaterial(0x7dd3fc, 0.55);

    const basinGeo = this.trackGeo(new THREE.BoxGeometry(POOL_WIDTH, 0.02, POOL_DEPTH));
    const waterGeo = this.trackGeo(new THREE.BoxGeometry(POOL_WIDTH - 0.1, 0.024, POOL_DEPTH - 0.1));
    const foamGeo = this.trackGeo(new THREE.BoxGeometry(DOCK_WIDTH, 0.008, 0.08));

    const water = this.makeMesh(waterGeo, waterMat, [0, 0.018, 0]);
    water.castShadow = false;

    this.root.add(
      this.makeMesh(basinGeo, basinMat, [0, -0.01, 0]),
      water,
      this.makeMesh(foamGeo, foamMat, [0, 0.032, -1.9]),
      this.makeMesh(foamGeo, foamMat, [0, 0.032, 1.9])
    );
  }

  private buildFixedDock(dockGroup: THREE.Group, centerZ: number, waterEdgeLocalZ: number): void {
    const dockWoodMat = this.makeMaterial(0xd7b38c, 0.78);
    const trimWoodMat = this.makeMaterial(0x8f6543, 0.84);
    const ropeMat = this.makeMaterial(0xd9bc8c, 0.88);

    const deckGeo = this.trackGeo(new THREE.BoxGeometry(DOCK_WIDTH, 0.13, DOCK_DEPTH));
    const seamGeo = this.trackGeo(new THREE.BoxGeometry(0.028, 0.006, DOCK_DEPTH - 0.08));
    const edgeLipGeo = this.trackGeo(new THREE.BoxGeometry(DOCK_WIDTH, 0.04, 0.09));
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.34, 10));
    const ropeGeo = this.trackGeo(new THREE.TorusGeometry(0.098, 0.022, 6, 12).rotateX(Math.PI / 2));

    dockGroup.add(
      this.makeMesh(deckGeo, dockWoodMat, [0, 0.095, centerZ]),
      this.makeMesh(edgeLipGeo, trimWoodMat, [0, 0.15, centerZ + waterEdgeLocalZ - Math.sign(waterEdgeLocalZ) * 0.04])
    );

    for (let px = -3.2; px <= 3.2; px += 0.8) {
      dockGroup.add(this.makeMesh(seamGeo, trimWoodMat, [px, 0.161, centerZ]));
    }

    for (const bx of [-3.92, 3.92]) {
      const bz = centerZ + waterEdgeLocalZ - Math.sign(waterEdgeLocalZ) * 0.08;
      dockGroup.add(
        this.makeMesh(postGeo, trimWoodMat, [bx, 0.17, bz]),
        this.makeMesh(ropeGeo, ropeMat, [bx, 0.25, bz])
      );
    }
  }

  private buildLeverStand(parent: THREE.Group, x: number, z: number): THREE.Group {
    const baseMat = this.makeMaterial(0x64748b, 0.5, 0.35);
    const rodMat = this.makeMaterial(0xcbd5e1, 0.32, 0.55);

    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.38, 0.42));
    const slotGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.28));
    const rodGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.38, 8));
    const knobGeo = this.trackGeo(new THREE.SphereGeometry(0.088, 12, 10));

    parent.add(
      this.makeMesh(baseGeo, baseMat, [x, 0.35, z]),
      this.makeMesh(slotGeo, rodMat, [x, 0.55, z])
    );

    const pivot = new THREE.Group();
    pivot.position.set(x, 0.54, z);
    pivot.rotation.x = -0.36;
    pivot.add(
      this.makeMesh(rodGeo, rodMat, [0, 0.18, 0]),
      this.makeMesh(knobGeo, this.leverKnobMaterial, [0, 0.39, 0])
    );
    parent.add(pivot);
    return pivot;
  }

  private buildShuttleRaft(): void {
    const raftDeckMat = this.makeMaterial(0xa46c3c, 0.82);
    const raftFrameMat = this.makeMaterial(0x6f482b, 0.86);
    const steelBracketMat = this.makeMaterial(0x64748b, 0.45, 0.45);
    const ropeMat = this.makeMaterial(0xd9bc8c, 0.88);

    const hullGeo = this.trackGeo(new THREE.BoxGeometry(SHUTTLE_WIDTH - 0.08, 0.07, SHUTTLE_DEPTH - 0.08));
    const deckGeo = this.trackGeo(new THREE.BoxGeometry(SHUTTLE_WIDTH, 0.07, SHUTTLE_DEPTH));
    const railXGeo = this.trackGeo(new THREE.BoxGeometry(SHUTTLE_WIDTH + 0.04, 0.05, 0.09));
    const railZGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.05, SHUTTLE_DEPTH + 0.04));
    const bracketGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.22));
    const knotGeo = this.trackGeo(new THREE.TorusGeometry(0.08, 0.025, 6, 10).rotateX(Math.PI / 2));

    this.shuttleGroup.add(
      this.makeMesh(hullGeo, raftFrameMat, [0, 0.055, 0]),
      this.makeMesh(deckGeo, raftDeckMat, [0, 0.11, 0]),
      this.makeMesh(railXGeo, raftFrameMat, [0, 0.155, -SHUTTLE_DEPTH / 2 + 0.045]),
      this.makeMesh(railXGeo, raftFrameMat, [0, 0.155, SHUTTLE_DEPTH / 2 - 0.045]),
      this.makeMesh(railZGeo, raftFrameMat, [-SHUTTLE_WIDTH / 2 + 0.045, 0.155, 0]),
      this.makeMesh(railZGeo, raftFrameMat, [SHUTTLE_WIDTH / 2 - 0.045, 0.155, 0])
    );

    const corners: ReadonlyArray<readonly [number, number]> = [
      [-SHUTTLE_WIDTH / 2 + 0.12, -SHUTTLE_DEPTH / 2 + 0.12],
      [SHUTTLE_WIDTH / 2 - 0.12, -SHUTTLE_DEPTH / 2 + 0.12],
      [-SHUTTLE_WIDTH / 2 + 0.12, SHUTTLE_DEPTH / 2 - 0.12],
      [SHUTTLE_WIDTH / 2 - 0.12, SHUTTLE_DEPTH / 2 - 0.12],
    ];
    for (const [cx, cz] of corners) {
      this.shuttleGroup.add(
        this.makeMesh(bracketGeo, steelBracketMat, [cx, 0.152, cz]),
        this.makeMesh(knotGeo, ropeMat, [cx, 0.188, cz])
      );
    }
  }

  private buildOpposingConveyors(): void {
    const pedestalMat = this.makeMaterial(0x78502f, 0.82);
    const railMat = this.makeMaterial(0x94a3b8, 0.45, 0.35);
    const trackMat = this.makeMaterial(0x334155, 0.85, 0.1);
    const arrowMat = this.makeMaterial(0xf8fafc, 0.55);

    const baseGeo = this.trackGeo(new THREE.BoxGeometry(BELT_HALF_WIDTH * 2 + 0.06, 0.61, BELT_LENGTH + 0.06));
    const trackGeo = this.trackGeo(new THREE.BoxGeometry(BELT_HALF_WIDTH * 2, 0.05, BELT_LENGTH));
    const rollerGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, BELT_HALF_WIDTH * 2 + 0.05, 10).rotateZ(Math.PI / 2));
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.01, 0.032));

    const belts: ReadonlyArray<{ x: number; dirZ: -1 | 1 }> = [
      { x: -0.26, dirZ: -1 },
      { x: 0.26, dirZ: 1 },
    ];

    for (const belt of belts) {
      this.shuttleGroup.add(
        this.makeMesh(baseGeo, pedestalMat, [belt.x, 0.45, 0]),
        this.makeMesh(trackGeo, trackMat, [belt.x, BELT_TOP_Y - 0.025, 0]),
        this.makeMesh(rollerGeo, railMat, [belt.x, BELT_TOP_Y - 0.025, -BELT_LENGTH / 2]),
        this.makeMesh(rollerGeo, railMat, [belt.x, BELT_TOP_Y - 0.025, BELT_LENGTH / 2])
      );

      for (const cz of [-0.32, 0, 0.32]) {
        const wingAngle = belt.dirZ < 0 ? 0.58 : -0.58;
        this.shuttleGroup.add(
          this.makeMesh(wingGeo, arrowMat, [belt.x - 0.045, BELT_TOP_Y + 0.004, cz], [0, wingAngle, 0]),
          this.makeMesh(wingGeo, arrowMat, [belt.x + 0.045, BELT_TOP_Y + 0.004, cz], [0, -wingAngle, 0])
        );
      }
    }
  }
}
