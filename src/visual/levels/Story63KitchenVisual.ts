import * as THREE from 'three';
import {
  STORY63_FLOOR_RECTS_DEV,
  STORY63_FLOOR_TOP_Y_DEV,
  STORY63_ROOM_BOUNDS_DEV,
  STORY63_STATIONS_DEV,
  STORY63_STATION_IDS,
  type Story63RectDev
} from './Story63KitchenCourse';
import { ShippedCastleEnvironment, type ShippedCastleEnvironmentStatus } from './TutorialKitchenVisual';

const IDS = STORY63_STATION_IDS;

export interface Story63VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

/** Planar floor zones and warm lighting. The shared station renderer mounts all equipment. */
export class Story63KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  /** Shipped Blender castle backdrop (north of the room) + stone floor; planar fallback stays on failure. */
  private readonly environment: ShippedCastleEnvironment;
  private disposed = false;

  constructor() {
    this.root.name = 'Story63KitchenVisual';
    const westHallFloor = this.addFloor(STORY63_FLOOR_RECTS_DEV.westHall, '#787278');
    const prepAisleFloor = this.addFloor(STORY63_FLOOR_RECTS_DEV.prepAisle, '#8a8075');
    const eastHallFloor = this.addFloor(STORY63_FLOOR_RECTS_DEV.eastHall, '#656974');
    this.addGlow(IDS.pan1, '#ff9c61', 0.95, 0);
    this.addGlow(IDS.pan2, '#ffb377', 0.85, 1.9);
    this.environment = new ShippedCastleEnvironment({
      name: 'Story63ShippedCastle',
      backdrop: 'story34_castle_backdrop',
      roomBounds: STORY63_ROOM_BOUNDS_DEV,
      floorTopY: STORY63_FLOOR_TOP_Y_DEV,
      stoneFloors: [
        { rect: STORY63_FLOOR_RECTS_DEV.hall, hides: [westHallFloor, prepAisleFloor, eastHallFloor] }
      ]
    });
    this.root.add(this.environment.root);
    this.update(0);
  }

  private addFloor(rect: Story63RectDev, color: string): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
    const floor = new THREE.Mesh(geometry, material);
    floor.name = rect.id;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, STORY63_FLOOR_TOP_Y_DEV, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floors.push(floor);
    return floor;
  }

  private addGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = STORY63_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;

    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    const light = new THREE.PointLight(color, base, 2.5, 2);
    light.name = `Story63Glow_${stationId}`;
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

  public getSummary(): Story63VisualSummary {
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
