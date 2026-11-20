/**
 * Kevin 8 Grand Challenge Kitchen visual.
 * Planar twin-corridor slate/travertine challenge floor, royal blue & gold center runner,
 * outer perimeter trim strictly outside walkable bounds, and PointLights only (no 3D prop
 * meshes, Node-safe, zero DOM/canvas/RAF).
 */
import * as THREE from 'three';
import {
  KEVIN8_FLOOR_RECTS_DEV,
  KEVIN8_FLOOR_TOP_Y_DEV,
  KEVIN8_MOVEMENT_BOUNDS_DEV,
  KEVIN8_ROOM_BOUNDS_DEV,
  KEVIN8_STATIONS_DEV,
  KEVIN8_STATION_IDS,
  type Kevin8RectDev
} from './Kevin8KitchenCourse';
import {
  loadKevinPlatformAsset,
  type LoadedKevinPlatformAsset
} from './ShuttlePlatformAsset';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';

const IDS = KEVIN8_STATION_IDS;

export interface Kevin8VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

export class Kevin8KitchenVisual {
  public readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glows: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private platformAsset: LoadedKevinPlatformAsset | null = null;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly mountedProps: THREE.Object3D[] = [];
  private floorCount = 0;
  private disposed = false;

  constructor() {
    this.root.name = 'Kevin8KitchenVisual';

    this.addPlane(KEVIN8_FLOOR_RECTS_DEV.hall, '#3d4554', KEVIN8_FLOOR_TOP_Y_DEV - 0.004, 'Kevin8BaseFloor');
    this.addPlane(KEVIN8_FLOOR_RECTS_DEV.northCorridor, '#545f73', KEVIN8_FLOOR_TOP_Y_DEV, 'Kevin8NorthCorridor');
    this.addPlane(KEVIN8_FLOOR_RECTS_DEV.southCorridor, '#4d576b', KEVIN8_FLOOR_TOP_Y_DEV, 'Kevin8SouthCorridor');
    this.addPlane(KEVIN8_FLOOR_RECTS_DEV.goldRunner, '#1f4772', KEVIN8_FLOOR_TOP_Y_DEV + 0.002, 'Kevin8ChallengeRunner');
    this.addPlane(
      { id: 'kv8_runner_border', minX: -6.65, maxX: 6.65, minZ: -1.65, maxZ: 1.65 },
      '#d4a84f',
      KEVIN8_FLOOR_TOP_Y_DEV + 0.001,
      'Kevin8ChallengeRunnerGold'
    );

    this.buildPerimeterTrim();

    this.addOvenGlow(IDS.oven1, '#ff9d4a', 1.25, 0.2);
    this.addOvenGlow(IDS.oven2, '#ffb061', 1.25, 1.8);
    this.addPointGlow('kv8_lamp_west', -7.85, 2.4, 0, '#ffe0b2', 1.2, 0.7);
    this.addPointGlow('kv8_lamp_east', 7.85, 2.4, 0, '#ffe0b2', 1.2, 2.4);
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
      hero.name = 'Kevin8OuterPlatformBackdrop';
      hero.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(hero);
      const safeMaxZ = KEVIN8_ROOM_BOUNDS_DEV.minZ - 0.3;
      if (box.max.z > safeMaxZ) {
        hero.position.z += safeMaxZ - box.max.z;
      }
      hero.position.y -= 0.2;
      this.root.add(hero);
      this.mountedProps.push(hero);

      const corners: readonly (readonly [number, number, number])[] = [
        [-8.85, 1.15, -4.95],
        [8.85, 1.15, -4.95],
        [-8.85, 1.15, 4.95],
        [8.85, 1.15, 4.95]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const lantern = lanternAsset.create();
        if (!lantern) continue;
        lantern.name = `Kevin8OuterLantern_${i + 1}`;
        lantern.position.set(x, y, z);
        this.root.add(lantern);
        this.mountedProps.push(lantern);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private addPlane(rect: Kevin8RectDev, color: string, y: number, name: string): void {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
    this.geometries.push(geometry);
    this.materials.push(material);
    const floor = new THREE.Mesh(geometry, material);
    floor.name = name;
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((rect.minX + rect.maxX) / 2, y, (rect.minZ + rect.maxZ) / 2);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.floorCount += 1;
  }

  private buildPerimeterTrim(): void {
    const room = KEVIN8_ROOM_BOUNDS_DEV;
    const move = KEVIN8_MOVEMENT_BOUNDS_DEV;
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#2f3542', roughness: 0.92, flatShading: true });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#c49843', roughness: 0.65, metalness: 0.14 });
    this.materials.push(stoneMat, trimMat);

    const strips: readonly [number, number, number, number, string][] = [
      [room.minX, move.minX - 0.04, room.minZ, room.maxZ, 'Kevin8WallWest'],
      [move.maxX + 0.04, room.maxX, room.minZ, room.maxZ, 'Kevin8WallEast'],
      [move.minX, move.maxX, room.minZ, move.minZ - 0.04, 'Kevin8WallNorth'],
      [move.minX, move.maxX, move.maxZ + 0.04, room.maxZ, 'Kevin8WallSouth']
    ];
    for (const [minX, maxX, minZ, maxZ, name] of strips) {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const baseGeo = new THREE.BoxGeometry(w, 0.44, d);
      const capGeo = new THREE.BoxGeometry(w + 0.04, 0.06, d + 0.04);
      this.geometries.push(baseGeo, capGeo);

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.name = `${name}_Base`;
      base.position.set(cx, 0.22, cz);
      base.castShadow = true;
      base.receiveShadow = true;
      this.root.add(base);

      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.name = `${name}_GoldTrim`;
      cap.position.set(cx, 0.47, cz);
      cap.receiveShadow = true;
      this.root.add(cap);
    }
  }

  private addOvenGlow(stationId: string, color: string, base: number, phase: number): void {
    const station = KEVIN8_STATIONS_DEV.find((entry) => entry.stationId === stationId);
    if (!station) return;
    const yaw = station.rotationY ?? 0;
    const [x, , z] = station.position;
    this.addPointGlow(
      `Kevin8Glow_${stationId}`,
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
    const light = new THREE.PointLight(color, base, 6.5, 1.75);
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
        (0.94 + 0.04 * Math.sin(4.2 * simSeconds + phase) + 0.02 * Math.sin(9.6 * simSeconds + phase));
    }
  }

  public getSummary(): Kevin8VisualSummary {
    return { floorCount: this.floorCount, glowLightCount: this.glows.length, disposed: this.disposed };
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
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    for (const { light } of this.glows) light.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.glows.length = 0;
  }
}
