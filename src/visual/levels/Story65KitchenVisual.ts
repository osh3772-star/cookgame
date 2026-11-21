/**
 * Story 6-5 Burrito & Cake Arcane Corridor visual.
 * Planar gothic corridor floors, ornate arcane runner rug, outer perimeter stone trim outside
 * walkable bounds, and warm torch + oven PointLights (no fabricated 3D prop meshes, Node-safe).
 */
import * as THREE from 'three';
import {
  STORY65_FLOOR_RECTS_DEV,
  STORY65_FLOOR_TOP_Y_DEV,
  STORY65_MOVEMENT_BOUNDS_DEV,
  STORY65_ROOM_BOUNDS_DEV,
  STORY65_STATIONS_DEV,
  STORY65_STATION_IDS,
  type Story65RectDev
} from './Story65KitchenCourse';
import { ShippedCastleEnvironment, type ShippedCastleEnvironmentStatus } from './TutorialKitchenVisual';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

const IDS = STORY65_STATION_IDS;

export interface Story65VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

export class Story65KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private floorCount = 0;
  /** Shipped Blender castle backdrop (north of the room) + stone floor; planar fallback stays on failure. */
  private readonly environment: ShippedCastleEnvironment;
  private readonly runnerPlane: THREE.Mesh;
  private readonly runnerTrimPlane: THREE.Mesh;
  private runnerGlbAsset: LoadedOc2Glb25Asset | null = null;
  private runnerGlbGroup: THREE.Group | null = null;
  private disposed = false;

  constructor() {
    this.root.name = 'Story65KitchenVisual';

    const hallPlane = this.addPlane(STORY65_FLOOR_RECTS_DEV.hall, '#453c4f', STORY65_FLOOR_TOP_Y_DEV - 0.004, 'Story65CastleStoneFloor');
    const northPlane = this.addPlane(STORY65_FLOOR_RECTS_DEV.northCorridor, '#544a60', STORY65_FLOOR_TOP_Y_DEV, 'Story65NorthHall');
    const southPlane = this.addPlane(STORY65_FLOOR_RECTS_DEV.southCorridor, '#51465c', STORY65_FLOOR_TOP_Y_DEV, 'Story65SouthHall');
    this.runnerPlane = this.addPlane(STORY65_FLOOR_RECTS_DEV.runner, '#782b3a', STORY65_FLOOR_TOP_Y_DEV + 0.002, 'Story65ArcaneRunner');
    this.runnerTrimPlane = this.addPlane(
      { id: 's65_runner_trim', minX: -5.45, maxX: 5.45, minZ: -1.45, maxZ: 1.45 },
      '#c29548',
      STORY65_FLOOR_TOP_Y_DEV + 0.001,
      'Story65ArcaneRunnerTrim'
    );

    this.buildOuterPerimeterTrim();

    this.addOvenGlow(IDS.oven1, '#ff9848', 1.2, 0.2);
    this.addOvenGlow(IDS.oven2, '#ffaa5c', 1.15, 1.8);
    this.addPointGlow('s65_torch_west', -6.45, 2.2, 0, '#ffae62', 1.05, 0.9);
    this.addPointGlow('s65_torch_east', 6.45, 2.2, 0, '#ffae62', 1.05, 2.7);
    // Stone floor over the whole hall (just under y = 0); runner + trim planes stay on top.
    this.environment = new ShippedCastleEnvironment({
      name: 'Story65ShippedCastle',
      backdrop: 'story34_castle_backdrop',
      roomBounds: STORY65_ROOM_BOUNDS_DEV,
      floorTopY: STORY65_FLOOR_TOP_Y_DEV,
      stoneFloors: [{ rect: STORY65_FLOOR_RECTS_DEV.hall, hides: [hallPlane, northPlane, southPlane] }]
    });
    this.root.add(this.environment.root);
    this.update(0);
    void this.loadSharedRunnerGlb();
  }

  private addPlane(rect: Story65RectDev, color: string, y: number, name: string): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.92, flatShading: true });
    this.geometries.push(geometry);
    this.materials.push(material);
    const floor = new THREE.Mesh(geometry, material);
    floor.name = name;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, y, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floorCount += 1;
    return floor;
  }

  private buildOuterPerimeterTrim(): void {
    const room = STORY65_ROOM_BOUNDS_DEV;
    const move = STORY65_MOVEMENT_BOUNDS_DEV;
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#393242', roughness: 0.94, flatShading: true });
    this.materials.push(stoneMat);

    const strips: readonly [number, number, number, number, string][] = [
      [room.minX, move.minX - 0.04, room.minZ, room.maxZ, 'Story65TrimWest'],
      [move.maxX + 0.04, room.maxX, room.minZ, room.maxZ, 'Story65TrimEast'],
      [move.minX, move.maxX, room.minZ, move.minZ - 0.04, 'Story65TrimNorth'],
      [move.minX, move.maxX, move.maxZ + 0.04, room.maxZ, 'Story65TrimSouth']
    ];
    for (const [minX, maxX, minZ, maxZ, name] of strips) {
      const geo = new THREE.BoxGeometry(maxX - minX, 0.44, maxZ - minZ);
      this.geometries.push(geo);
      const mesh = new THREE.Mesh(geo, stoneMat);
      mesh.name = name;
      mesh.position.set((minX + maxX) / 2, 0.22, (minZ + maxZ) / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  private addOvenGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = STORY65_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;
    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    this.addPointGlow(
      `Story65Glow_${stationId}`,
      x + 0.48 * Math.sin(yaw),
      station.workPoint[1] + 0.28,
      z + 0.48 * Math.cos(yaw),
      color,
      base,
      phase
    );
  }

  private addPointGlow(
    name: string,
    x: number,
    y: number,
    z: number,
    color: string,
    base: number,
    phase: number
  ): void {
    const light = new THREE.PointLight(color, base, 5.5, 1.8);
    light.name = name;
    light.position.set(x, y, z);
    this.root.add(light);
    this.glows.push({ light, base, phase });
  }

  public update(simSeconds: number): void {
    if (this.disposed || !Number.isFinite(simSeconds)) return;
    for (const { light, base, phase } of this.glows) {
      light.intensity =
        base *
        (0.93 + 0.05 * Math.sin(4.3 * simSeconds + phase) + 0.02 * Math.sin(9.1 * simSeconds + phase));
    }
  }

  /** Shipped castle backdrop / stone floor mount state (separate from the planar summary). */
  public getEnvironmentStatus(): ShippedCastleEnvironmentStatus {
    return this.environment.getStatus();
  }

  public getSummary(): Story65VisualSummary {
    return { floorCount: this.floorCount, glowLightCount: this.glows.length, disposed: this.disposed };
  }

  private async loadSharedRunnerGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s65-shared-hall-runner-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.runnerGlbAsset = asset;
    const rect = STORY65_FLOOR_RECTS_DEV.runner;
    const width = rect.maxX - rect.minX;
    const depth = rect.maxZ - rect.minZ;
    const cols = 11;
    const rows = 3;
    const stepX = width / cols;
    const stepZ = depth / rows;
    const group = new THREE.Group();
    group.name = 'Story65HallRunnerGlb';
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tile = asset.create();
        if (!tile) continue;
        tile.scale.set(stepX, 1, stepZ);
        tile.position.set(
          rect.minX + (c + 0.5) * stepX,
          STORY65_FLOOR_TOP_Y_DEV + 0.002,
          rect.minZ + (r + 0.5) * stepZ
        );
        group.add(tile);
      }
    }
    this.runnerGlbGroup = group;
    this.root.add(group);
    this.runnerPlane.visible = false;
    this.runnerTrimPlane.visible = false;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.runnerGlbGroup?.removeFromParent();
    this.runnerGlbGroup?.clear();
    this.runnerGlbGroup = null;
    this.runnerGlbAsset?.dispose();
    this.runnerGlbAsset = null;
    this.environment.dispose();
    this.root.removeFromParent();
    this.root.clear();
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    for (const { light } of this.glows) light.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.glows.length = 0;
  }
}
