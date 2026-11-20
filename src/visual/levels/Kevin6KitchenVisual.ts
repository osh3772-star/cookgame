import * as THREE from 'three';
import {
  KEVIN6_FLOOR_RECTS_DEV,
  KEVIN6_FLOOR_TOP_Y_DEV,
  KEVIN6_ROOM_BOUNDS_DEV,
  KEVIN6_STATIONS_DEV,
  KEVIN6_STATION_IDS,
  type Kevin6RectDev
} from './Kevin6KitchenCourse';
import {
  loadKevinPlatformAsset,
  type LoadedKevinPlatformAsset
} from './ShuttlePlatformAsset';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';

const IDS = KEVIN6_STATION_IDS;

export interface Kevin6VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

/** Planar floor zones and warm lighting. The shared station renderer mounts all equipment. */
export class Kevin6KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly floors: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private platformAsset: LoadedKevinPlatformAsset | null = null;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly mountedProps: THREE.Object3D[] = [];
  private disposed = false;

  constructor() {
    this.root.name = 'Kevin6KitchenVisual';
    this.addFloor(KEVIN6_FLOOR_RECTS_DEV.bakeRun, '#a9846b');
    this.addFloor(KEVIN6_FLOOR_RECTS_DEV.mixAisle, '#c1a78d');
    this.addFloor(KEVIN6_FLOOR_RECTS_DEV.steamRun, '#ab9278');
    this.addGlow(IDS.oven1, '#ff9e4d', 1.15, 0);
    this.addGlow(IDS.oven2, '#ffad61', 1.05, 1.9);
    this.addGlow(IDS.steamer1, '#ffbe82', 0.48, 0.7);
    this.addGlow(IDS.steamer2, '#ffd09d', 0.48, 2.6);
    this.update(0);
    void this.mountExteriorAssets();
  }

  private async mountExteriorAssets(): Promise<void> {
    try {
      const [platformAsset, lanternAsset] = await Promise.all([
        loadKevinPlatformAsset(),
        loadStory12WatersideLanternAsset()
      ]);
      if (this.disposed) {
        platformAsset.dispose();
        lanternAsset.dispose();
        return;
      }
      this.platformAsset = platformAsset;
      this.lanternAsset = lanternAsset;

      const hero = platformAsset.heroRoot;
      hero.name = 'Kevin6OuterPlatformBackdrop';
      hero.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(hero);
      const safeMaxZ = KEVIN6_ROOM_BOUNDS_DEV.minZ - 0.3;
      if (box.max.z > safeMaxZ) {
        hero.position.z += safeMaxZ - box.max.z;
      }
      hero.position.y -= 0.2;
      this.root.add(hero);
      this.mountedProps.push(hero);

      const corners: readonly (readonly [number, number, number])[] = [
        [-6.45, 1.15, -4.9],
        [6.45, 1.15, -4.9],
        [-6.45, 1.15, 4.9],
        [6.45, 1.15, 4.9]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const lantern = lanternAsset.create();
        if (!lantern) continue;
        lantern.name = `Kevin6OuterLantern_${i + 1}`;
        lantern.position.set(x, y, z);
        this.root.add(lantern);
        this.mountedProps.push(lantern);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private addFloor(rect: Kevin6RectDev, color: string): void {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
    const floor = new THREE.Mesh(geometry, material);
    floor.name = rect.id;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, KEVIN6_FLOOR_TOP_Y_DEV, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floors.push(floor);
  }

  private addGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = KEVIN6_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;

    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    const light = new THREE.PointLight(color, base, 2.5, 2);
    light.name = `Kevin6Glow_${stationId}`;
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

  public getSummary(): Kevin6VisualSummary {
    return { floorCount: this.floors.length, glowLightCount: this.glows.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const prop of this.mountedProps) prop.removeFromParent();
    this.mountedProps.length = 0;
    this.platformAsset?.dispose();
    this.platformAsset = null;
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
