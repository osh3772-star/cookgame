import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  STORY41_BELT_REGIONS_DEV,
  STORY41_FLOOR_RECTS_DEV,
  STORY41_ROAD_MARKINGS_DEV,
  STORY41_TRAFFIC_LIGHT_POSITIONS_DEV
} from './Story41KitchenCourse';
import {
  STORY41_TRAFFIC_LIGHT_GLB_URL,
  STORY41_TRAFFIC_LIGHT_LENS_NODES
} from './Story41TrafficLights';
import type { KitchenTrafficVehiclePose } from './KitchenTrafficMotion';

export type Story41TrafficLightAspect = 'red' | 'amber' | 'green';

interface BeltChevron {
  readonly root: THREE.Group;
  readonly region: (typeof STORY41_BELT_REGIONS_DEV)[keyof typeof STORY41_BELT_REGIONS_DEV];
  readonly index: number;
}

interface TrafficLightMeshes {
  readonly lamps: Readonly<Record<Story41TrafficLightAspect, THREE.MeshStandardMaterial>>;
}

const BELT_MARK_SPACING = 0.78;
const BELT_MARK_SPEED = 0.56;

export class Story41StreetVisual {
  public readonly root = new THREE.Group();

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly cars = new Map<string, THREE.Group>();
  private readonly carBodies = new Map<string, THREE.Mesh>();
  private readonly beltChevrons: BeltChevron[] = [];
  private readonly trafficLights: TrafficLightMeshes[] = [];
  private readonly proceduralLightGroups: THREE.Group[] = [];
  private readonly glbLightRoots: THREE.Group[] = [];
  private loadedGltfScene: THREE.Group | null = null;
  private currentAspects: readonly [Story41TrafficLightAspect, Story41TrafficLightAspect] = ['green', 'red'];
  private readonly vehicleBodyGeometry: THREE.BoxGeometry;
  private readonly vehicleCabinGeometry: THREE.BoxGeometry;
  private readonly vehicleWheelGeometry: THREE.CylinderGeometry;
  private readonly vehicleMaterials: Readonly<Record<'green' | 'blue', THREE.MeshStandardMaterial>>;
  private readonly cabinMaterial: THREE.MeshStandardMaterial;
  private readonly wheelMaterial: THREE.MeshStandardMaterial;
  private simulationSeconds = 0;
  private disposed = false;

  constructor() {
    this.root.name = 'story41_street_visual_root';
    this.vehicleBodyGeometry = this.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.vehicleCabinGeometry = this.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.vehicleWheelGeometry = this.trackGeometry(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8));
    this.vehicleMaterials = {
      green: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x3e9b55, roughness: 0.62, flatShading: true })),
      blue: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x397bb5, roughness: 0.62, flatShading: true }))
    };
    this.cabinMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe9e5d7, roughness: 0.46, metalness: 0.08 })
    );
    this.wheelMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.94 })
    );

    this.buildGround();
    this.buildRoadMarkings();
    this.buildBelts();
    this.buildTrafficLights();
    this.buildStreetscape();
    this.setTrafficLightAspects(['green', 'red']);
  }

  public setVehicles(vehicles: readonly KitchenTrafficVehiclePose[]): void {
    if (this.disposed) return;
    const activeIds = new Set<string>();
    for (const pose of vehicles) {
      if (![pose.x, pose.y, pose.z, pose.yaw, pose.halfLength, pose.halfWidth].every(Number.isFinite)) {
        continue;
      }
      activeIds.add(pose.id);
      let car = this.cars.get(pose.id);
      if (!car) {
        car = this.createCar(pose);
        this.cars.set(pose.id, car);
        this.root.add(car);
      }
      car.position.set(pose.x, pose.y, pose.z);
      car.rotation.y = pose.yaw;
      const body = this.carBodies.get(pose.id);
      if (body) {
        body.scale.set(pose.halfWidth * 2, 0.34, pose.halfLength * 2);
      }
    }
    for (const [id, car] of this.cars) {
      if (activeIds.has(id)) continue;
      car.removeFromParent();
      this.cars.delete(id);
      this.carBodies.delete(id);
    }
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed || !Number.isFinite(seconds)) return;
    this.simulationSeconds = seconds;
    for (const entry of this.beltChevrons) {
      const span = entry.region.depth + BELT_MARK_SPACING;
      const phase = ((seconds * BELT_MARK_SPEED + entry.index * BELT_MARK_SPACING) % span + span) % span;
      entry.root.position.z = entry.region.maxZ + BELT_MARK_SPACING / 2 - phase;
    }
  }

  public setTrafficLightAspects(aspects: readonly [Story41TrafficLightAspect, Story41TrafficLightAspect]): void {
    if (this.disposed) return;
    this.currentAspects = aspects;
    for (const [index, light] of this.trafficLights.entries()) {
      if (!light?.lamps) continue;
      for (const aspect of ['red', 'amber', 'green'] as const) {
        const lamp = light.lamps[aspect];
        if (lamp) {
          lamp.emissiveIntensity = aspects[index] === aspect ? 0.95 : 0.02;
        }
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.cars.clear();
    this.carBodies.clear();
    this.beltChevrons.length = 0;
    this.trafficLights.length = 0;
    for (const group of this.proceduralLightGroups) {
      group.removeFromParent();
    }
    this.proceduralLightGroups.length = 0;
    for (const glbRoot of this.glbLightRoots) {
      glbRoot.removeFromParent();
      this.disposeObjectTree(glbRoot);
    }
    this.glbLightRoots.length = 0;
    if (this.loadedGltfScene) {
      this.disposeObjectTree(this.loadedGltfScene);
      this.loadedGltfScene = null;
    }
    for (const material of this.ownedMaterials) material.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        if (mesh.geometry) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m?.dispose();
      }
    });
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.add(geometry);
    return geometry;
  }

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.add(material);
    return material;
  }

  private addMesh(
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: readonly [number, number, number],
    castShadow = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildGround(): void {
    const groundMaterials = {
      left: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xa39a83, roughness: 0.9, flatShading: true })),
      right: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x99927e, roughness: 0.9, flatShading: true })),
      road: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x30363a, roughness: 0.98 })),
      access: this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x77786f, roughness: 0.94 }))
    };
    for (const id of ['leftKitchen', 'rightKitchen', 'roadway', 'southAccess'] as const) {
      const rect = STORY41_FLOOR_RECTS_DEV[id];
      const material =
        id === 'leftKitchen' ? groundMaterials.left :
        id === 'rightKitchen' ? groundMaterials.right :
        id === 'roadway' ? groundMaterials.road : groundMaterials.access;
      const mesh = this.addMesh(
        this.root,
        this.trackGeometry(new THREE.BoxGeometry(rect.width, 0.12, rect.depth)),
        material,
        [rect.x, rect.topY - 0.06 - (id === 'southAccess' ? 0.002 : 0), rect.z]
      );
      mesh.name = `${rect.id}_visual`;
    }
  }

  private buildRoadMarkings(): void {
    const road = STORY41_FLOOR_RECTS_DEV.roadway;
    const white = this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xe4e1d5, roughness: 0.86 }));
    const dashGeometry = this.trackGeometry(
      new THREE.BoxGeometry(0.055, 0.018, STORY41_ROAD_MARKINGS_DEV.centerlineDashLength)
    );
    let dashZ = road.minZ + STORY41_ROAD_MARKINGS_DEV.centerlineDashLength / 2;
    while (dashZ + STORY41_ROAD_MARKINGS_DEV.centerlineDashLength / 2 <= road.maxZ) {
      this.addMesh(
        this.root,
        dashGeometry,
        white,
        [STORY41_ROAD_MARKINGS_DEV.centerlineX, 0.012, dashZ]
      );
      dashZ += STORY41_ROAD_MARKINGS_DEV.centerlineDashLength + STORY41_ROAD_MARKINGS_DEV.centerlineDashGap;
    }

    const stripeGeometry = this.trackGeometry(
      new THREE.BoxGeometry(STORY41_ROAD_MARKINGS_DEV.crosswalkWidthX, 0.018, 0.12)
    );
    const stripeCount = 5;
    const stripeStep = STORY41_ROAD_MARKINGS_DEV.crosswalkDepthZ / stripeCount;
    for (let index = 0; index < stripeCount; index += 1) {
      this.addMesh(
        this.root,
        stripeGeometry,
        white,
        [
          0,
          0.014,
          STORY41_ROAD_MARKINGS_DEV.crosswalkCenterZ -
            STORY41_ROAD_MARKINGS_DEV.crosswalkDepthZ / 2 +
            stripeStep * (index + 0.5)
        ]
      );
    }
  }

  private buildBelts(): void {
    const beltSurface = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x353c3a, roughness: 0.84, metalness: 0.04 })
    );
    const beltRail = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x766c57, roughness: 0.88, flatShading: true })
    );
    const beltMark = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xd7b56c, roughness: 0.76, emissive: 0x493815 })
    );
    const railGeometry = this.trackGeometry(new THREE.BoxGeometry(0.07, 0.11, 0.16));
    const armGeometry = this.trackGeometry(new THREE.BoxGeometry(0.035, 0.018, 0.19));
    const markGroup = new THREE.Group();
    const belts = [STORY41_BELT_REGIONS_DEV.leftSupply, STORY41_BELT_REGIONS_DEV.rightSupply];
    for (const region of belts) {
      const belt = this.addMesh(
        this.root,
        this.trackGeometry(new THREE.BoxGeometry(region.width, 0.14, region.depth)),
        beltSurface,
        [region.worldX, region.raisedSurfaceYDev - 0.07, region.worldZ]
      );
      belt.name = `${region.beltId}_raised_surface_dev`;
      for (const side of [-1, 1] as const) {
        this.addMesh(
          this.root,
          railGeometry,
          beltRail,
          [
            region.worldX + side * (region.width / 2 - 0.035),
            region.raisedSurfaceYDev + 0.055,
            region.worldZ
          ]
        ).scale.set(1, 1, region.depth / 0.16);
      }

      for (let index = 0; index < 5; index += 1) {
        const chevron = new THREE.Group();
        chevron.name = `${region.beltId}_flow_marker_${index}`;
        const leftArm = this.addMesh(chevron, armGeometry, beltMark, [-0.08, 0, 0.035]);
        const rightArm = this.addMesh(chevron, armGeometry, beltMark, [0.08, 0, 0.035]);
        leftArm.rotation.y = Math.PI - 0.44;
        rightArm.rotation.y = -Math.PI + 0.44;
        chevron.position.set(region.worldX, region.raisedSurfaceYDev + 0.018, region.worldZ);
        markGroup.add(chevron);
        this.beltChevrons.push({ root: chevron, region, index });
      }
    }
    this.root.add(markGroup);
    this.setSimulationTime(this.simulationSeconds);
  }

  private buildTrafficLights(): void {
    const poleGeometry = this.trackGeometry(new THREE.CylinderGeometry(0.045, 0.055, 1.5, 8));
    const housingGeometry = this.trackGeometry(new THREE.BoxGeometry(0.3, 0.72, 0.22));
    const lampGeometry = this.trackGeometry(new THREE.SphereGeometry(0.075, 10, 8));
    const poleMaterial = this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x42494c, roughness: 0.76 }));
    const housingMaterial = this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x202426, roughness: 0.72 }));
    const lampColors: Readonly<Record<Story41TrafficLightAspect, number>> = {
      red: 0xef453c,
      amber: 0xf0b63b,
      green: 0x48bf62
    };

    for (const [lightIndex, spec] of STORY41_TRAFFIC_LIGHT_POSITIONS_DEV.entries()) {
      const group = new THREE.Group();
      group.name = `${spec.id}_procedural_group`;
      const [x, , z] = spec.position;
      const pole = this.addMesh(group, poleGeometry, poleMaterial, [x, spec.heightDev / 2, z], true);
      pole.name = `${spec.id}_pole`;
      this.addMesh(group, housingGeometry, housingMaterial, [x, spec.heightDev - 0.18, z]);
      const lamps = {} as Record<Story41TrafficLightAspect, THREE.MeshStandardMaterial>;
      for (const [lampIndex, aspect] of (['red', 'amber', 'green'] as const).entries()) {
        const color = lampColors[aspect];
        const material = this.trackMaterial(
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.02,
            roughness: 0.4
          })
        );
        lamps[aspect] = material;
        this.addMesh(
          group,
          lampGeometry,
          material,
          [x, spec.heightDev + 0.11 - lampIndex * 0.22, z + 0.12]
        );
      }
      this.root.add(group);
      this.proceduralLightGroups.push(group);
      this.trafficLights[lightIndex] = { lamps };
    }

    // Attempt to load GLB traffic signal model asynchronously; fallback remains active on failure.
    void this.loadTrafficSignalGlbAsync();
  }

  private async loadTrafficSignalGlbAsync(): Promise<void> {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(STORY41_TRAFFIC_LIGHT_GLB_URL);
      if (this.disposed) {
        this.disposeObjectTree(gltf.scene);
        return;
      }

      // Check if root scene or expected lenses are present in the loaded GLB
      let hasLenses = false;
      gltf.scene.traverse((node) => {
        if (
          node.name === STORY41_TRAFFIC_LIGHT_LENS_NODES.red ||
          node.name === STORY41_TRAFFIC_LIGHT_LENS_NODES.green
        ) {
          hasLenses = true;
        }
      });
      if (!hasLenses) {
        console.warn('[Story41StreetVisual] Traffic signal GLB missing lens nodes; keeping procedural fallback.');
        return;
      }

      // Hide / detach procedural fallback meshes
      for (const group of this.proceduralLightGroups) {
        group.removeFromParent();
      }

      // Clear procedural lamp references
      this.trafficLights.length = 0;

      const lampColors: Readonly<Record<Story41TrafficLightAspect, number>> = {
        red: 0xef453c,
        amber: 0xf0b63b,
        green: 0x48bf62
      };

      for (const [lightIndex, spec] of STORY41_TRAFFIC_LIGHT_POSITIONS_DEV.entries()) {
        const instance = gltf.scene.clone(true);
        instance.name = `${spec.id}_glb`;
        const [x, , z] = spec.position;
        // Mount at spec.position (±2.4, 0, -1.4)
        instance.position.set(x, 0, z);

        const lamps = {} as Record<Story41TrafficLightAspect, THREE.MeshStandardMaterial>;

        instance.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh.name === STORY41_TRAFFIC_LIGHT_LENS_NODES.red) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.emissive = new THREE.Color(lampColors.red);
            mat.emissiveIntensity = 0.02;
            mesh.material = mat;
            this.ownedMaterials.add(mat);
            lamps.red = mat;
          } else if (mesh.name === STORY41_TRAFFIC_LIGHT_LENS_NODES.amber) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.emissive = new THREE.Color(lampColors.amber);
            mat.emissiveIntensity = 0.02;
            mesh.material = mat;
            this.ownedMaterials.add(mat);
            lamps.amber = mat;
          } else if (mesh.name === STORY41_TRAFFIC_LIGHT_LENS_NODES.green) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.emissive = new THREE.Color(lampColors.green);
            mat.emissiveIntensity = 0.02;
            mesh.material = mat;
            this.ownedMaterials.add(mat);
            lamps.green = mat;
          }
        });

        this.glbLightRoots.push(instance);
        this.root.add(instance);
        this.trafficLights[lightIndex] = { lamps };
      }

      this.loadedGltfScene = gltf.scene;

      // Immediately apply current aspects to the newly mounted GLB lights
      this.setTrafficLightAspects(this.currentAspects);
    } catch (error) {
      console.warn('[Story41StreetVisual] Traffic signal GLB load failed; retaining procedural fallback.', error);
    }
  }

  private buildStreetscape(): void {
    const wallGeometry = this.trackGeometry(new THREE.BoxGeometry(1.4, 1.75, 2.45));
    const facadeGeometry = this.trackGeometry(new THREE.BoxGeometry(0.09, 0.72, 2.1));
    const windowGeometry = this.trackGeometry(new THREE.BoxGeometry(0.06, 0.6, 0.62));
    const signGeometry = this.trackGeometry(new THREE.BoxGeometry(0.1, 0.24, 1.78));
    const doorGeometry = this.trackGeometry(new THREE.BoxGeometry(0.08, 0.88, 0.42));
    const wallMaterials = [
      0xd0a66f,
      0x9f7156,
      0xc98d5d,
      0xaab282
    ].map((color) => this.trackMaterial(
      new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true })
    ));
    const facadeMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x556e75, roughness: 0.74, flatShading: true })
    );
    const glassMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x9bd2d0, roughness: 0.28, metalness: 0.08 })
    );
    const signMaterials = [
      0xcf634b,
      0xe2bc65
    ].map((color) => this.trackMaterial(
      new THREE.MeshStandardMaterial({ color, roughness: 0.68, flatShading: true })
    ));
    const doorMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x604535, roughness: 0.91 })
    );

    for (const side of [-1, 1] as const) {
      const x = side * 11.25;
      const facing = side < 0 ? 1 : -1;
      const z = -2.25;
      this.addMesh(
        this.root,
        wallGeometry,
        wallMaterials[side < 0 ? 0 : 2],
        [x, 0.875, z],
        true
      ).name = `story41_restaurant_shell_${side}`;
      const faceX = x + facing * 0.75;
      this.addMesh(this.root, facadeGeometry, facadeMaterial, [faceX, 0.85, z]);
      this.addMesh(this.root, windowGeometry, glassMaterial, [faceX + facing * 0.06, 1.15, z - 0.48]);
      this.addMesh(this.root, windowGeometry, glassMaterial, [faceX + facing * 0.06, 1.15, z + 0.48]);
      this.addMesh(this.root, doorGeometry, doorMaterial, [faceX + facing * 0.07, 0.52, z + 0.15]);
      this.addMesh(
        this.root,
        signGeometry,
        signMaterials[side < 0 ? 0 : 1],
        [faceX + facing * 0.08, 1.68, z]
      ).name = `story41_restaurant_sign_${side}`;

      this.addTree(side * 11.45, -5.45, side < 0 ? 0 : 1);
      this.addTree(side * 11.45, 5.55, side < 0 ? 1 : 0);
    }
  }

  private addTree(x: number, z: number, palette: number): void {
    const trunkGeometry = this.trackGeometry(new THREE.CylinderGeometry(0.09, 0.14, 1.25, 7));
    const crownGeometry = this.trackGeometry(new THREE.DodecahedronGeometry(0.72, 0));
    const trunkMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x785338, roughness: 0.96, flatShading: true })
    );
    const crownMaterials = [
      this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x457a4b, roughness: 0.9, flatShading: true })),
      this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x638d4c, roughness: 0.9, flatShading: true }))
    ];
    this.addMesh(this.root, trunkGeometry, trunkMaterial, [x, 0.63, z], true);
    this.addMesh(this.root, crownGeometry, crownMaterials[palette], [x, 1.65, z], true).scale.set(1, 1.12, 0.94);
    this.addMesh(
      this.root,
      crownGeometry,
      crownMaterials[1 - palette],
      [x + 0.34, 1.52, z + 0.12],
      true
    ).scale.set(0.72, 0.82, 0.72);
  }

  private createCar(pose: KitchenTrafficVehiclePose): THREE.Group {
    const car = new THREE.Group();
    car.name = `story41_traffic_car_${pose.id}`;
    const color: 'green' | 'blue' = pose.modelKey.includes('blue') ? 'blue' : 'green';
    const body = this.addMesh(
      car,
      this.vehicleBodyGeometry,
      this.vehicleMaterials[color],
      [0, 0.25, 0],
      true
    );
    this.carBodies.set(pose.id, body);
    const cabin = this.addMesh(
      car,
      this.vehicleCabinGeometry,
      this.cabinMaterial,
      [0, 0.52, -pose.halfLength * 0.08],
      true
    );
    cabin.scale.set(pose.halfWidth * 1.22, 0.42, pose.halfLength * 0.82);
    for (const side of [-1, 1] as const) {
      for (const end of [-1, 1] as const) {
        const wheel = this.addMesh(
          car,
          this.vehicleWheelGeometry,
          this.wheelMaterial,
          [side * (pose.halfWidth * 0.9), 0.14, end * (pose.halfLength * 0.62)],
          true
        );
        wheel.rotation.z = Math.PI / 2;
      }
    }
    return car;
  }
}
