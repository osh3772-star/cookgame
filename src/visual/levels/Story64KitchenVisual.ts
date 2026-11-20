import * as THREE from 'three';
import {
  STORY64_FLOOR_RECTS_DEV,
  STORY64_FLOOR_TOP_Y_DEV,
  STORY64_STATIONS_DEV,
  STORY64_STATION_IDS,
  type Story64RectDev
} from './Story64KitchenCourse';

const IDS = STORY64_STATION_IDS;

export interface Story64VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

/** Platform and bridge surfaces with oven lighting. The gap stays open for the fall system. */
export class Story64KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private disposed = false;

  constructor() {
    this.root.name = 'Story64KitchenVisual';
    this.addFloor(STORY64_FLOOR_RECTS_DEV.dumplingDeck, '#677c84');
    this.addFloor(STORY64_FLOOR_RECTS_DEV.pizzaDeck, '#85777b');
    this.addFloor(STORY64_FLOOR_RECTS_DEV.northBridge, '#6e7281');
    this.addFloor(STORY64_FLOOR_RECTS_DEV.southBridge, '#827d85');
    this.addGlow(IDS.oven1, '#ff9a55', 1.12, 0);
    this.addGlow(IDS.oven2, '#ffb375', 1.02, 1.9);
    this.update(0);
  }

  private addFloor(rect: Story64RectDev, color: string): void {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
    const floor = new THREE.Mesh(geometry, material);
    floor.name = rect.id;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, STORY64_FLOOR_TOP_Y_DEV, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floors.push(floor);
  }

  private addGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = STORY64_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;

    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    const light = new THREE.PointLight(color, base, 2.5, 2);
    light.name = `Story64Glow_${stationId}`;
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

  public getSummary(): Story64VisualSummary {
    return { floorCount: this.floors.length, glowLightCount: this.glows.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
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
