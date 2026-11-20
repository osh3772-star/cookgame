import * as THREE from 'three';
import {
  STORY62_FLOOR_RECTS_DEV,
  STORY62_FLOOR_TOP_Y_DEV,
  STORY62_ROOM_BOUNDS_DEV,
  STORY62_STATIONS_DEV,
  STORY62_STATION_IDS,
  type Story62RectDev
} from './Story62KitchenCourse';
import { ShippedCastleEnvironment, type ShippedCastleEnvironmentStatus } from './TutorialKitchenVisual';

const IDS = STORY62_STATION_IDS;

export interface Story62VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

/** Planar floor zones and warm lighting. The shared station renderer mounts all equipment. */
export class Story62KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  /** Shipped Blender castle backdrop (north of the room) + stone floor; planar fallback stays on failure. */
  private readonly environment: ShippedCastleEnvironment;
  private disposed = false;

  constructor() {
    this.root.name = 'Story62KitchenVisual';
    const bakeZoneFloor = this.addFloor(STORY62_FLOOR_RECTS_DEV.bakeZone, '#a57455');
    const passageFloor = this.addFloor(STORY62_FLOOR_RECTS_DEV.passage, '#b9a184');
    const griddleZoneFloor = this.addFloor(STORY62_FLOOR_RECTS_DEV.griddleZone, '#a89378');
    this.addGlow(IDS.oven1, '#ff9e4d', 1.15, 0);
    this.addGlow(IDS.oven2, '#ffad61', 1.05, 1.9);
    this.addGlow(IDS.pan1, '#ffce82', 0.42, 0.8);
    this.addGlow(IDS.pan2, '#ffce82', 0.42, 3.1);
    this.environment = new ShippedCastleEnvironment({
      name: 'Story62ShippedCastle',
      backdrop: 'story31_castle_backdrop',
      roomBounds: STORY62_ROOM_BOUNDS_DEV,
      floorTopY: STORY62_FLOOR_TOP_Y_DEV,
      stoneFloors: [
        { rect: STORY62_FLOOR_RECTS_DEV.hall, hides: [bakeZoneFloor, passageFloor, griddleZoneFloor] }
      ]
    });
    this.root.add(this.environment.root);
    this.update(0);
  }

  private addFloor(rect: Story62RectDev, color: string): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
    const floor = new THREE.Mesh(geometry, material);
    floor.name = rect.id;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, STORY62_FLOOR_TOP_Y_DEV, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floors.push(floor);
    return floor;
  }

  private addGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = STORY62_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;

    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    const light = new THREE.PointLight(color, base, 2.5, 2);
    light.name = `Story62Glow_${stationId}`;
    light.position.set(x + 0.48 * Math.sin(yaw), station.workPoint[1] + 0.28, z + 0.48 * Math.cos(yaw));
    this.root.add(light);
    this.glows.push({ light, base, phase });
  }

  public update(simulationSeconds: number): void {
    if (this.disposed || !Number.isFinite(simulationSeconds)) return;
    for (const { light, base, phase } of this.glows) {
      light.intensity = base * (0.94 + 0.04 * Math.sin(4.1 * simulationSeconds + phase) +
        0.02 * Math.sin(9.3 * simulationSeconds + phase));
    }
  }

  /** Shipped castle backdrop / stone floor mount state (separate from the planar summary). */
  public getEnvironmentStatus(): ShippedCastleEnvironmentStatus {
    return this.environment.getStatus();
  }

  public getSummary(): Story62VisualSummary {
    return { floorCount: this.floors.length, glowLightCount: this.glows.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.environment.dispose();
    this.root.removeFromParent();
    this.root.clear();
    for (const floor of this.floors) {
      floor.geometry.dispose();
      floor.material.dispose();
    }
    for (const { light } of this.glows) light.dispose();
    this.floors.length = 0;
    this.glows.length = 0;
  }
}
