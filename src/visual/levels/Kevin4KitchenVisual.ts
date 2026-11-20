/**
 * Kevin 4 mine burrito & pancake kitchen — course surfaces and mine lantern / hob glow.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the pancake-wing,
 * burrito-wing and south service mine-stone floor zones, a darker seam under the central island
 * row, warm point lights in front of the three hobs and two lantern lights over the hall. All
 * station equipment is mounted by the central scene from the shared equipment library at the
 * course placements, so no surface here overlaps a station footprint (floors lie at y ≤ 0.002
 * under everything; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the lantern / hob flicker
 * is driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  KEVIN4_FLOOR_RECTS_DEV,
  KEVIN4_MOVEMENT_BOUNDS_DEV,
  KEVIN4_ROOM_BOUNDS_DEV,
  KEVIN4_STATIONS_DEV,
  KEVIN4_STATION_IDS,
  type Kevin4RectDev
} from './Kevin4KitchenCourse';
import {
  loadStory24MineShellAsset,
  type LoadedStory24MineShellAsset
} from './Story24MineShellAssetLoader';
import {
  loadStory26MineFloorAsset,
  type LoadedStory26MineFloorAsset
} from './Story26FloorAssetLoader';

const WEST_WING_COLOR = '#7a6a5c';
const EAST_WING_COLOR = '#6f6152';
const SERVICE_COLOR = '#5f5246';
const ISLAND_SEAM_COLOR = '#3e342b';
const HOB_GLOW_COLOR = '#ffb36b';
const LANTERN_COLOR = '#ffc27a';
const HOB_GLOW_INTENSITY = 0.4;
const LANTERN_INTENSITY = 0.55;

/** Mine lanterns hung over each wing (course-local, DEV). */
const LANTERN_POSITIONS_DEV: readonly (readonly [number, number, number])[] = [
  [-3.5, 2.6, -1.4],
  [3.5, 2.6, -1.4]
];

export interface Kevin4VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = KEVIN4_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Kevin4KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly base: number; readonly phase: number }[] = [];
  private readonly proceduralFloors: THREE.Mesh[] = [];
  private mineFloorAsset: LoadedStory26MineFloorAsset | null = null;
  private mineShellAsset: LoadedStory24MineShellAsset | null = null;
  private surfaceCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Kevin4KitchenVisual';

    const rects = KEVIN4_FLOOR_RECTS_DEV;
    this.proceduralFloors.push(
      this.addSurface(rects.westWing, this.material(WEST_WING_COLOR), 0),
      this.addSurface(rects.eastWing, this.material(EAST_WING_COLOR), 0),
      this.addSurface(rects.serviceStrip, this.material(SERVICE_COLOR), 0),
      this.addSurface(rects.islandSeam, this.material(ISLAND_SEAM_COLOR), 0.002)
    );

    this.addStationGlow(KEVIN4_STATION_IDS.potHob, 0);
    this.addStationGlow(KEVIN4_STATION_IDS.panHob1, 1.1);
    this.addStationGlow(KEVIN4_STATION_IDS.panHob2, 2.2);
    LANTERN_POSITIONS_DEV.forEach((position, index) => {
      this.addLight(`lantern_${index + 1}`, LANTERN_COLOR, LANTERN_INTENSITY, 6, position, 3.1 + index);
    });
    this.update(0);
    void this.mountMineGlbAssets();
  }

  private async mountMineGlbAssets(): Promise<void> {
    try {
      const [floorAsset, shellAsset] = await Promise.all([
        loadStory26MineFloorAsset(),
        loadStory24MineShellAsset()
      ]);
      if (this.disposed) {
        floorAsset.dispose();
        shellAsset.dispose();
        return;
      }
      this.mineFloorAsset = floorAsset;
      this.mineShellAsset = shellAsset;

      const floor = floorAsset.floor;
      floor.name = 'Kevin4GlbMineFloor';
      floor.updateMatrixWorld(true);
      const rawFloorBox = new THREE.Box3().setFromObject(floor);
      const rawSize = rawFloorBox.getSize(new THREE.Vector3());
      const move = KEVIN4_MOVEMENT_BOUNDS_DEV;
      const sx = rawSize.x > 1e-4 ? (move.maxX - move.minX) / rawSize.x : 1;
      const sz = rawSize.z > 1e-4 ? (move.maxZ - move.minZ) / rawSize.z : 1;
      floor.scale.multiply(new THREE.Vector3(sx, 1, sz));
      floor.updateMatrixWorld(true);
      const fittedBox = new THREE.Box3().setFromObject(floor);
      const center = fittedBox.getCenter(new THREE.Vector3());
      floor.position.x += (move.minX + move.maxX) / 2 - center.x;
      floor.position.y += -fittedBox.max.y;
      floor.position.z += (move.minZ + move.maxZ) / 2 - center.z;
      this.root.add(floor);

      for (const mesh of this.proceduralFloors) {
        mesh.visible = false;
      }

      const shell = shellAsset.environment;
      shell.name = 'Kevin4OuterMineShell';
      shell.updateMatrixWorld(true);
      const shellBox = new THREE.Box3().setFromObject(shell);
      const safeMaxZ = KEVIN4_ROOM_BOUNDS_DEV.minZ - 0.35;
      if (shellBox.max.z > safeMaxZ) {
        shell.position.z += safeMaxZ - shellBox.max.z;
      }
      this.root.add(shell);
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural mine surfaces intact.
    }
  }

  private material(color: string): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: Kevin4RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Kevin4Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a north-wall hob (toward the room). */
  private addStationGlow(stationId: string, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    this.addLight(stationId, HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 2.6, [xz[0], 1.1, xz[1] + 0.5], phase);
  }

  private addLight(
    id: string,
    color: string,
    intensity: number,
    distance: number,
    position: readonly [number, number, number],
    phase: number
  ): void {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.name = `Kevin4Glow_${id}`;
    light.position.set(position[0], position[1], position[2]);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, base: intensity, phase });
  }

  /** Deterministic lantern / hob flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const glow of this.glowLights) {
      glow.light.intensity = glow.base * (0.88 + 0.12 * Math.sin(t * 3.7 + glow.phase));
    }
  }

  public getSummary(): Kevin4VisualSummary {
    return { surfaceCount: this.surfaceCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mineFloorAsset?.dispose();
    this.mineFloorAsset = null;
    this.mineShellAsset?.dispose();
    this.mineShellAsset = null;
    this.proceduralFloors.length = 0;
    for (const glow of this.glowLights) glow.light.dispose();
    this.glowLights.length = 0;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
