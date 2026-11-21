/**
 * Story 6-6 Unbread Finale Kitchen visual.
 * Planar royal castle grand stone hall, gilded royal carpet runner, outer stone trim strictly
 * outside walkable bounds, and flickering torch & oven PointLights (no 3D prop meshes, Node-safe).
 */
import * as THREE from 'three';
import {
  STORY66_FLOOR_RECTS_DEV,
  STORY66_FLOOR_TOP_Y_DEV,
  STORY66_MOVEMENT_BOUNDS_DEV,
  STORY66_ROOM_BOUNDS_DEV,
  STORY66_STATIONS_DEV,
  STORY66_STATION_IDS,
  type Story66RectDev
} from './Story66KitchenCourse';
import { ShippedCastleEnvironment, type ShippedCastleEnvironmentStatus } from './TutorialKitchenVisual';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

const IDS = STORY66_STATION_IDS;

export interface Story66VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

export class Story66KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private floorCount = 0;
  /** Shipped Blender castle backdrop (north of the room) + stone floor; planar fallback stays on failure. */
  private readonly environment: ShippedCastleEnvironment;
  private readonly runnerPlane: THREE.Mesh;
  private readonly runnerBorderPlane: THREE.Mesh;
  private runnerGlbAsset: LoadedOc2Glb25Asset | null = null;
  private runnerGlbGroup: THREE.Group | null = null;
  private disposed = false;

  constructor() {
    this.root.name = 'Story66KitchenVisual';

    const hallPlane = this.addPlane(STORY66_FLOOR_RECTS_DEV.hall, '#4a4352', STORY66_FLOOR_TOP_Y_DEV - 0.004, 'Story66GrandStoneBase');
    const northPlane = this.addPlane(STORY66_FLOOR_RECTS_DEV.northHall, '#5f5569', STORY66_FLOOR_TOP_Y_DEV, 'Story66NorthHall');
    const southPlane = this.addPlane(STORY66_FLOOR_RECTS_DEV.southHall, '#594f63', STORY66_FLOOR_TOP_Y_DEV, 'Story66SouthHall');
    this.runnerPlane = this.addPlane(STORY66_FLOOR_RECTS_DEV.royalRunner, '#6d2341', STORY66_FLOOR_TOP_Y_DEV + 0.002, 'Story66RoyalCarpet');
    this.runnerBorderPlane = this.addPlane(
      { id: 's66_royal_carpet_gold', minX: -6.05, maxX: 6.05, minZ: -1.65, maxZ: 1.65 },
      '#d5a245',
      STORY66_FLOOR_TOP_Y_DEV + 0.001,
      'Story66RoyalCarpetBorder'
    );

    this.buildRoyalStoneTrim();

    this.addOvenGlow(IDS.oven1, '#ff9848', 1.25, 0.3);
    this.addOvenGlow(IDS.oven2, '#ffae63', 1.25, 1.7);
    this.addPointGlow('s66_torch_nw', -7.2, 2.3, -2.1, '#ffb15e', 1.15, 0.6);
    this.addPointGlow('s66_torch_ne', 7.2, 2.3, -2.1, '#ffb15e', 1.15, 2.2);
    this.addPointGlow('s66_torch_sw', -7.2, 2.3, 2.1, '#ffb15e', 1.15, 3.5);
    this.addPointGlow('s66_torch_se', 7.2, 2.3, 2.1, '#ffb15e', 1.15, 4.9);
    // Stone floor over the whole hall (just under y = 0); runner + trim planes stay on top.
    this.environment = new ShippedCastleEnvironment({
      name: 'Story66ShippedCastle',
      backdrop: 'story31_castle_backdrop',
      roomBounds: STORY66_ROOM_BOUNDS_DEV,
      floorTopY: STORY66_FLOOR_TOP_Y_DEV,
      stoneFloors: [{ rect: STORY66_FLOOR_RECTS_DEV.hall, hides: [hallPlane, northPlane, southPlane] }]
    });
    this.root.add(this.environment.root);
    this.update(0);
    void this.loadSharedRunnerGlb();
  }

  private addPlane(rect: Story66RectDev, color: string, y: number, name: string): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.91, flatShading: true });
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

  private buildRoyalStoneTrim(): void {
    const room = STORY66_ROOM_BOUNDS_DEV;
    const move = STORY66_MOVEMENT_BOUNDS_DEV;
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#3b3345', roughness: 0.93, flatShading: true });
    const crownMat = new THREE.MeshStandardMaterial({ color: '#b4873a', roughness: 0.62, metalness: 0.15 });
    this.materials.push(stoneMat, crownMat);

    const strips: readonly [number, number, number, number, string][] = [
      [room.minX, move.minX - 0.04, room.minZ, room.maxZ, 'Story66WallWest'],
      [move.maxX + 0.04, room.maxX, room.minZ, room.maxZ, 'Story66WallEast'],
      [move.minX, move.maxX, room.minZ, move.minZ - 0.04, 'Story66WallNorth'],
      [move.minX, move.maxX, move.maxZ + 0.04, room.maxZ, 'Story66WallSouth']
    ];
    for (const [minX, maxX, minZ, maxZ, name] of strips) {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;

      const baseGeo = new THREE.BoxGeometry(w, 0.46, d);
      const capGeo = new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04);
      this.geometries.push(baseGeo, capGeo);

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.name = `${name}_Stone`;
      base.position.set(cx, 0.23, cz);
      base.castShadow = true;
      base.receiveShadow = true;
      this.root.add(base);

      const cap = new THREE.Mesh(capGeo, crownMat);
      cap.name = `${name}_GildedTrim`;
      cap.position.set(cx, 0.49, cz);
      cap.receiveShadow = true;
      this.root.add(cap);
    }
  }

  private addOvenGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = STORY66_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;
    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    this.addPointGlow(
      `Story66Glow_${stationId}`,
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
    const light = new THREE.PointLight(color, base, 6.0, 1.75);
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
        (0.92 + 0.05 * Math.sin(4.6 * simSeconds + phase) + 0.03 * Math.sin(10.1 * simSeconds + phase));
    }
  }

  /** Shipped castle backdrop / stone floor mount state (separate from the planar summary). */
  public getEnvironmentStatus(): ShippedCastleEnvironmentStatus {
    return this.environment.getStatus();
  }

  public getSummary(): Story66VisualSummary {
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
    const rect = STORY66_FLOOR_RECTS_DEV.royalRunner;
    const width = rect.maxX - rect.minX;
    const depth = rect.maxZ - rect.minZ;
    const cols = 12;
    const rows = 4;
    const stepX = width / cols;
    const stepZ = depth / rows;
    const group = new THREE.Group();
    group.name = 'Story66RoyalRunnerGlb';
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tile = asset.create();
        if (!tile) continue;
        tile.scale.set(stepX, 1, stepZ);
        tile.position.set(
          rect.minX + (c + 0.5) * stepX,
          STORY66_FLOOR_TOP_Y_DEV + 0.002,
          rect.minZ + (r + 0.5) * stepZ
        );
        group.add(tile);
      }
    }
    this.runnerGlbGroup = group;
    this.root.add(group);
    this.runnerPlane.visible = false;
    this.runnerBorderPlane.visible = false;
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
