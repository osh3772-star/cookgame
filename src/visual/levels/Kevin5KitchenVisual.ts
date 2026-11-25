/**
 * Kevin 5 Road Kitchen visual module.
 *
 * Strictly follows AGENTS.md and SurfKevin1KitchenVisual / Story41StreetVisual conventions:
 * - Planar asphalt roadway, double-yellow curb strips, centerline dashes, cream crosswalk stripes
 * - Grey stone sidewalks with raised curb borders outside walkable station footprints
 * - West & East purple-tiled restaurant floors
 * - Low stone boundary trims strictly outside KEVIN5_MOVEMENT_BOUNDS_DEV (zero station overlap)
 * - Warm restaurant overhead PointLights
 * - No fabricated procedural 3D cars/furniture/trees, no DOM/canvas creation, no own RAF loop
 */
import * as THREE from 'three';
import {
  KEVIN5_FLOOR_RECTS_DEV,
  KEVIN5_FLOOR_TOP_Y_DEV,
  KEVIN5_MOVEMENT_BOUNDS_DEV,
  KEVIN5_ROAD_MARKINGS_DEV,
  KEVIN5_ROOM_BOUNDS_DEV,
  type Kevin5RectDev
} from './Kevin5KitchenLayout';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory41TrafficSignalAsset,
  type Story41TrafficSignalAsset,
  type Story41TrafficSignalInstance
} from './Story41TrafficSignalAssetLoader';
import {
  loadStory45NeonSignAsset,
  type Story45NeonSignAsset
} from './Story45NeonSignAssetLoader';

const OUTER_GROUND_COLOR = '#2e2b2a';
const ASPHALT_COLOR = '#4a4643';
const SIDEWALK_COLOR = '#a89f8f';
const CURB_STONE_COLOR = '#857d70';
const PURPLE_TILE_LIGHT = '#6c628a';
const PURPLE_TILE_DARK = '#5b5277';
const YELLOW_LINE_COLOR = '#e5b832';
const CREAM_STRIPE_COLOR = '#eee8d4';
const LOW_WALL_STONE_COLOR = '#7a787f';
const LOW_WALL_CAP_COLOR = '#8f3f2d';
const WARM_LIGHT_COLOR = 0xffd29d;

export interface Kevin5VisualSummary {
  readonly meshCount: number;
  readonly lightCount: number;
  readonly disposed: boolean;
}

export class Kevin5KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly overheadLights: THREE.PointLight[] = [];
  private trafficSignalAsset: Story41TrafficSignalAsset | null = null;
  private neonAsset: Story45NeonSignAsset | null = null;
  private readonly signalInstances: Story41TrafficSignalInstance[] = [];
  private readonly mountedProps: THREE.Object3D[] = [];
  private readonly roomFrame: KitchenRoomFrame;
  private meshCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Kevin5KitchenVisual';

    this.buildBaseSurfaces();
    this.buildPurpleTileFloors();
    this.buildRoadMarkings();
    this.buildLowStoneTrims();
    this.buildOverheadLighting();
    this.roomFrame = new KitchenRoomFrame({
      name: 'Kevin5RoomFrame',
      theme: 'bistro_hall',
      roomBounds: KEVIN5_ROOM_BOUNDS_DEV,
      floorTopY: KEVIN5_FLOOR_TOP_Y_DEV,
      includeSideWalls: false,
      includeNorthWallGlb: false,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountExteriorAssets();
  }

  private async mountExteriorAssets(): Promise<void> {
    try {
      const [signalAsset, neonAsset] = await Promise.all([
        loadStory41TrafficSignalAsset(),
        loadStory45NeonSignAsset()
      ]);
      if (this.disposed) {
        signalAsset.dispose();
        neonAsset.dispose();
        return;
      }
      this.trafficSignalAsset = signalAsset;
      this.neonAsset = neonAsset;

      const signalSpecs: readonly { x: number; z: number; rotY: number; name: string }[] = [
        { x: -2.05, z: -4.65, rotY: 0, name: 'Kevin5NorthTrafficSignal' },
        { x: 2.05, z: 4.65, rotY: Math.PI, name: 'Kevin5SouthTrafficSignal' }
      ];
      for (const spec of signalSpecs) {
        const instance = signalAsset.create();
        if (!instance) continue;
        instance.root.name = spec.name;
        instance.root.position.set(spec.x, 0, spec.z);
        instance.root.rotation.y = spec.rotY;
        this.root.add(instance.root);
        this.signalInstances.push(instance);
        this.mountedProps.push(instance.root);
      }

      const signSpecs: readonly { x: number; z: number; rotY: number; name: string }[] = [
        { x: -7.1, z: 0, rotY: Math.PI / 2, name: 'Kevin5ExteriorWestNeon' },
        { x: 7.1, z: 0, rotY: -Math.PI / 2, name: 'Kevin5ExteriorEastNeon' }
      ];
      for (const spec of signSpecs) {
        const sign = neonAsset.create();
        if (!sign) continue;
        sign.name = spec.name;
        sign.position.set(spec.x, 0.9, spec.z);
        sign.rotation.y = spec.rotY;
        this.root.add(sign);
        this.mountedProps.push(sign);
      }
      this.update(0);
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural street visual intact.
    }
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.push(material);
    return material;
  }

  private makeMaterial(color: string, roughness: number): THREE.MeshStandardMaterial {
    return this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.02,
        flatShading: true
      })
    );
  }

  private addPlane(r: Kevin5RectDev, material: THREE.Material, y: number, name: string): THREE.Mesh {
    const geometry = this.trackGeometry(new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.meshCount += 1;
    return mesh;
  }

  private addBox(
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    name: string,
    castShadow = false
  ): THREE.Mesh {
    const geometry = this.trackGeometry(new THREE.BoxGeometry(width, height, depth));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.meshCount += 1;
    return mesh;
  }

  private buildBaseSurfaces(): void {
    const top = KEVIN5_FLOOR_TOP_Y_DEV;
    const outer = KEVIN5_ROOM_BOUNDS_DEV;
    const margin = 1.6;
    this.addPlane(
      {
        id: 'kv5_outer_ground',
        minX: outer.minX - margin,
        maxX: outer.maxX + margin,
        minZ: outer.minZ - margin,
        maxZ: outer.maxZ + margin
      },
      this.makeMaterial(OUTER_GROUND_COLOR, 0.98),
      -0.06,
      'Kevin5OuterGround'
    );

    const road = KEVIN5_FLOOR_RECTS_DEV.roadway;
    const asphaltMaterial = this.makeMaterial(ASPHALT_COLOR, 0.96);
    this.addPlane(
      {
        id: 'kv5_asphalt_road_extended',
        minX: road.minX,
        maxX: road.maxX,
        minZ: outer.minZ - 1.2,
        maxZ: outer.maxZ + 1.2
      },
      asphaltMaterial,
      top - 0.008,
      'Kevin5AsphaltRoad'
    );

    const sidewalkMaterial = this.makeMaterial(SIDEWALK_COLOR, 0.9);
    for (const sw of [KEVIN5_FLOOR_RECTS_DEV.westSidewalk, KEVIN5_FLOOR_RECTS_DEV.eastSidewalk]) {
      this.addPlane(
        {
          id: sw.id,
          minX: sw.minX,
          maxX: sw.maxX,
          minZ: outer.minZ,
          maxZ: outer.maxZ
        },
        sidewalkMaterial,
        top,
        `Kevin5Sidewalk_${sw.id}`
      );
    }

    // Raised curb borders flush along the road edges (clear of all station footprints).
    const curbMaterial = this.makeMaterial(CURB_STONE_COLOR, 0.88);
    const curbHeight = 0.022;
    const curbDepth = outer.maxZ - outer.minZ;
    const curbZ = (outer.minZ + outer.maxZ) / 2;
    for (const side of [-1, 1] as const) {
      this.addBox(
        0.12,
        curbHeight,
        curbDepth,
        curbMaterial,
        side * (road.maxX + 0.06),
        top + curbHeight / 2 - 0.008,
        curbZ,
        `Kevin5Curb_${side < 0 ? 'West' : 'East'}`
      );
    }
  }

  private buildPurpleTileFloors(): void {
    const top = KEVIN5_FLOOR_TOP_Y_DEV;
    const lightMat = this.makeMaterial(PURPLE_TILE_LIGHT, 0.86);
    const darkMat = this.makeMaterial(PURPLE_TILE_DARK, 0.86);
    const tileStep = 0.7;
    const tileGeometry = this.trackGeometry(new THREE.PlaneGeometry(tileStep - 0.015, tileStep - 0.015));

    const regions = [
      KEVIN5_FLOOR_RECTS_DEV.westRestaurant,
      KEVIN5_FLOOR_RECTS_DEV.eastRestaurant
    ];
    for (const region of regions) {
      this.addPlane(
        {
          id: `${region.id}_grout`,
          minX: region.minX - 0.5,
          maxX: region.maxX + 0.5,
          minZ: KEVIN5_ROOM_BOUNDS_DEV.minZ,
          maxZ: KEVIN5_ROOM_BOUNDS_DEV.maxZ
        },
        darkMat,
        top - 0.002,
        `Kevin5PurpleGrout_${region.id}`
      );

      const cols = Math.round((region.maxX - region.minX) / tileStep);
      const rows = Math.round((region.maxZ - region.minZ) / tileStep);
      for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
          const isLight = (col + row) % 2 === 0;
          const tile = new THREE.Mesh(tileGeometry, isLight ? lightMat : darkMat);
          tile.name = `Kevin5PurpleTile_${region.id}_${col}_${row}`;
          tile.rotation.x = -Math.PI / 2;
          tile.position.set(
            region.minX + tileStep * (col + 0.5),
            top + 0.001,
            region.minZ + tileStep * (row + 0.5)
          );
          tile.receiveShadow = true;
          this.root.add(tile);
          this.meshCount += 1;
        }
      }
    }
  }

  private buildRoadMarkings(): void {
    const markY = KEVIN5_FLOOR_TOP_Y_DEV - 0.004;
    const marks = KEVIN5_ROAD_MARKINGS_DEV;
    const yellowMat = this.makeMaterial(YELLOW_LINE_COLOR, 0.82);
    const creamMat = this.makeMaterial(CREAM_STRIPE_COLOR, 0.84);
    const roadDepth = KEVIN5_ROOM_BOUNDS_DEV.maxZ - KEVIN5_ROOM_BOUNDS_DEV.minZ + 2.4;
    const roadCenterZ = (KEVIN5_ROOM_BOUNDS_DEV.minZ + KEVIN5_ROOM_BOUNDS_DEV.maxZ) / 2;

    // Double-yellow curb lines along both sides of the asphalt roadway.
    for (const side of [-1, 1] as const) {
      this.addBox(
        0.055,
        0.006,
        roadDepth,
        yellowMat,
        side * marks.curbX,
        markY,
        roadCenterZ,
        `Kevin5DoubleYellowOuter_${side < 0 ? 'W' : 'E'}`
      );
      this.addBox(
        0.055,
        0.006,
        roadDepth,
        yellowMat,
        side * (marks.curbX - marks.curbInnerOffset),
        markY,
        roadCenterZ,
        `Kevin5DoubleYellowInner_${side < 0 ? 'W' : 'E'}`
      );
    }

    // Center dashed lane line north of the crosswalk.
    const dashStep = marks.centerlineDashLength + marks.centerlineDashGap;
    for (
      let z = marks.centerlineMinZ + marks.centerlineDashLength / 2;
      z <= marks.centerlineMaxZ;
      z += dashStep
    ) {
      this.addBox(
        0.09,
        0.006,
        marks.centerlineDashLength,
        creamMat,
        marks.centerlineX,
        markY,
        z,
        `Kevin5CenterDash_${Math.round(z * 10)}`
      );
    }

    // Cream crosswalk stripes + top/bottom stop bars.
    const crosswalkZ = (marks.crosswalkMinZ + marks.crosswalkMaxZ) / 2;
    const stripeLengthZ = marks.crosswalkMaxZ - marks.crosswalkMinZ - 0.24;
    const gapStepX = marks.crosswalkWidthX / marks.stripeCount;
    for (let i = 0; i < marks.stripeCount; i += 1) {
      const x = -marks.crosswalkWidthX / 2 + gapStepX * (i + 0.5);
      this.addBox(
        marks.stripeWidthX,
        0.007,
        stripeLengthZ,
        creamMat,
        x,
        markY + 0.001,
        crosswalkZ,
        `Kevin5CrosswalkStripe_${i}`
      );
    }
    for (const barZ of [marks.crosswalkMinZ - 0.08, marks.crosswalkMaxZ + 0.08]) {
      this.addBox(
        marks.crosswalkWidthX + 0.2,
        0.007,
        0.075,
        creamMat,
        0,
        markY + 0.001,
        barZ,
        `Kevin5CrosswalkStopBar_${barZ > crosswalkZ ? 'S' : 'N'}`
      );
    }
  }

  private buildLowStoneTrims(): void {
    const stoneMat = this.makeMaterial(LOW_WALL_STONE_COLOR, 0.92);
    const capMat = this.makeMaterial(LOW_WALL_CAP_COLOR, 0.84);
    const room = KEVIN5_ROOM_BOUNDS_DEV;
    const move = KEVIN5_MOVEMENT_BOUNDS_DEV;
    const road = KEVIN5_FLOOR_RECTS_DEV.roadway;

    const addStoneTrim = (minX: number, maxX: number, minZ: number, maxZ: number, name: string) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      this.addBox(w, 0.42, d, stoneMat, cx, 0.21, cz, `${name}_Stone`, true);
      this.addBox(w + 0.04, 0.08, d + 0.04, capMat, cx, 0.46, cz, `${name}_Cap`, true);
    };

    // West & East outer low stone walls (strictly outside MOVEMENT_BOUNDS).
    addStoneTrim(room.minX, move.minX - 0.04, room.minZ, room.maxZ, 'Kevin5Wall_West');
    addStoneTrim(move.maxX + 0.04, room.maxX, room.minZ, room.maxZ, 'Kevin5Wall_East');

    // North & South restaurant boundary trims flanking the central road opening (leaving road visually open).
    addStoneTrim(move.minX, road.minX - 0.05, room.minZ, move.minZ - 0.04, 'Kevin5Wall_NorthWest');
    addStoneTrim(road.maxX + 0.05, move.maxX, room.minZ, move.minZ - 0.04, 'Kevin5Wall_NorthEast');
    addStoneTrim(move.minX, road.minX - 0.05, move.maxZ + 0.04, room.maxZ, 'Kevin5Wall_SouthWest');
    addStoneTrim(road.maxX + 0.05, move.maxX, move.maxZ + 0.04, room.maxZ, 'Kevin5Wall_SouthEast');
  }

  private buildOverheadLighting(): void {
    for (const [sideName, x] of [
      ['West', -4.2],
      ['East', 4.2]
    ] as const) {
      const light = new THREE.PointLight(WARM_LIGHT_COLOR, 1.15, 11, 1.6);
      light.name = `Kevin5WarmOverheadLight_${sideName}`;
      light.position.set(x, 3.2, -0.35);
      this.root.add(light);
      this.overheadLights.push(light);
    }
  }

  /** Deterministic subtle warm-lamp & traffic signal modulation from simulation time (no own loop). */
  public update(simSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simSeconds) ? simSeconds : 0;
    const intensity = 1.15 + 0.05 * Math.sin(t * 2.1);
    for (const light of this.overheadLights) {
      light.intensity = intensity;
    }
    const greenNorth = Math.floor(t / 8) % 2 === 0;
    for (const [index, instance] of this.signalInstances.entries()) {
      const activeAspect = index === 0 ? (greenNorth ? 'green' : 'red') : greenNorth ? 'red' : 'green';
      instance.lenses.red.emissiveIntensity = activeAspect === 'red' ? 0.9 : 0.02;
      instance.lenses.amber.emissiveIntensity = 0.02;
      instance.lenses.green.emissiveIntensity = activeAspect === 'green' ? 0.9 : 0.02;
    }
  }

  public getSummary(): Kevin5VisualSummary {
    return {
      meshCount: this.meshCount,
      lightCount: this.overheadLights.length,
      disposed: this.disposed
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.roomFrame.dispose();
    for (const prop of this.mountedProps) prop.removeFromParent();
    this.mountedProps.length = 0;
    for (const instance of this.signalInstances) {
      instance.lenses.red.dispose();
      instance.lenses.amber.dispose();
      instance.lenses.green.dispose();
    }
    this.signalInstances.length = 0;
    this.trafficSignalAsset?.dispose();
    this.trafficSignalAsset = null;
    this.neonAsset?.dispose();
    this.neonAsset = null;
    for (const light of this.overheadLights) {
      light.dispose();
    }
    this.overheadLights.length = 0;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
