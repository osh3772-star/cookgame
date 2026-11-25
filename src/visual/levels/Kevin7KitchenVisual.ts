import * as THREE from 'three';
import {
  KEVIN7_FLOOR_RECTS_DEV,
  KEVIN7_FLOOR_TOP_Y_DEV,
  KEVIN7_ROOM_BOUNDS_DEV,
  KEVIN7_STATIONS_DEV,
  KEVIN7_STATION_IDS,
  type Kevin7RectDev
} from './Kevin7KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';

const IDS = KEVIN7_STATION_IDS;

export interface Kevin7VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

/** Planar floor zones and warm lighting. The shared station renderer mounts all equipment. */
export class Kevin7KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private readonly roomFrame: KitchenRoomFrame;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly mountedProps: THREE.Object3D[] = [];
  private disposed = false;

  constructor() {
    this.root.name = 'Kevin7KitchenVisual';
    this.addFloor(KEVIN7_FLOOR_RECTS_DEV.saladRun, '#b7b291');
    this.addFloor(KEVIN7_FLOOR_RECTS_DEV.prepAisle, '#c7b198');
    this.addFloor(KEVIN7_FLOOR_RECTS_DEV.fryRun, '#b08c72');
    this.addGlow(IDS.fryer1, '#ffb15f', 0.85, 0);
    this.addGlow(IDS.fryer2, '#ffc47f', 0.85, 1.9);
    this.addGlow(IDS.panHob1, '#ff9f63', 0.55, 0.7);
    this.addGlow(IDS.panHob2, '#ffaf70', 0.55, 2.6);
    this.roomFrame = new KitchenRoomFrame({
      name: 'Kevin7RoomFrame',
      theme: 'bistro_hall',
      roomBounds: KEVIN7_ROOM_BOUNDS_DEV,
      floorTopY: KEVIN7_FLOOR_TOP_Y_DEV,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountExteriorAssets();
  }

  private async mountExteriorAssets(): Promise<void> {
    try {
      const lanternAsset = await loadStory12WatersideLanternAsset();
      if (this.disposed) {
        lanternAsset.dispose();
        return;
      }
      this.lanternAsset = lanternAsset;

      const corners: readonly (readonly [number, number, number])[] = [
        [-6.15, 0.9, -4.15],
        [6.15, 0.9, -4.15],
        [-6.15, 0.9, 4.15],
        [6.15, 0.9, 4.15]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const lantern = lanternAsset.create();
        if (!lantern) continue;
        lantern.name = `Kevin7OuterLantern_${i + 1}`;
        lantern.position.set(x, y, z);
        this.root.add(lantern);
        this.mountedProps.push(lantern);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private addFloor(rect: Kevin7RectDev, color: string): void {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
    const floor = new THREE.Mesh(geometry, material);
    floor.name = rect.id;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, KEVIN7_FLOOR_TOP_Y_DEV, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floors.push(floor);
  }

  private addGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = KEVIN7_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;

    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    const light = new THREE.PointLight(color, base, 2.5, 2);
    light.name = `Kevin7Glow_${stationId}`;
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

  public getSummary(): Kevin7VisualSummary {
    return { floorCount: this.floors.length, glowLightCount: this.glows.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const prop of this.mountedProps) prop.removeFromParent();
    this.mountedProps.length = 0;
    this.roomFrame.dispose();
    this.lanternAsset?.dispose();
    this.lanternAsset = null;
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
