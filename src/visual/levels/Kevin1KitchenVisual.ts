/**
 * Kevin 1 sashimi & sushi kitchen — course surfaces and overhead lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the warm wooden sushi-bar
 * hall floor, a lighter bar inset around the central island framed by thin floor-level trim
 * strips, and three overhead point lights. All station equipment is mounted by the central scene
 * from the shared equipment library at the course placements, so no surface here overlaps a
 * station footprint (the hall and inset lie at y ≤ 0.002 under everything; trim strips sit only in
 * the open lanes around the island; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the gentle light sway is
 * driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import { KEVIN1_FLOOR_RECTS_DEV, KEVIN1_ROOM_BOUNDS_DEV, KEVIN1_TRIM_RECTS_DEV, type Kevin1RectDev } from './Kevin1KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';
import {
  loadStory45NeonSignAsset,
  type Story45NeonSignAsset
} from './Story45NeonSignAssetLoader';

const HALL_FLOOR_COLOR = '#b98a58';
const BAR_INSET_COLOR = '#d2a874';
const TRIM_COLOR = '#5b3a22';
const OVERHEAD_COLOR = '#fff1d6';
const OVERHEAD_INTENSITY = 0.75;

/** Overhead lamps over the hall (course-local, DEV). */
const OVERHEAD_POSITIONS_DEV: readonly (readonly [number, number, number])[] = [
  [-3.5, 2.8, -1.2],
  [0, 2.8, 0],
  [3.5, 2.8, -1.2]
];

export interface Kevin1VisualSummary {
  readonly surfaceCount: number;
  readonly lightCount: number;
  readonly disposed: boolean;
}

export class Kevin1KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly lights: { readonly light: THREE.PointLight; readonly phase: number }[] = [];
  private surfaceCount = 0;
  private disposed = false;
  private neonAsset: Story45NeonSignAsset | null = null;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly mountedProps: THREE.Group[] = [];
  private readonly roomFrame: KitchenRoomFrame;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Kevin1KitchenVisual';

    this.addSurface(KEVIN1_FLOOR_RECTS_DEV.hall, this.material(HALL_FLOOR_COLOR, 0.85), 0);
    this.addSurface(KEVIN1_FLOOR_RECTS_DEV.barInset, this.material(BAR_INSET_COLOR, 0.8), 0.002);
    const trim = this.material(TRIM_COLOR, 0.7);
    for (const strip of KEVIN1_TRIM_RECTS_DEV) this.addSurface(strip, trim, 0.004);

    OVERHEAD_POSITIONS_DEV.forEach((position, index) => {
      const light = new THREE.PointLight(OVERHEAD_COLOR, OVERHEAD_INTENSITY, 7, 2);
      light.name = `Kevin1Overhead_${index + 1}`;
      light.position.set(position[0], position[1], position[2]);
      light.castShadow = false;
      this.root.add(light);
      this.lights.push({ light, phase: index * 1.3 });
    });
    this.roomFrame = new KitchenRoomFrame({
      name: 'Kevin1RoomFrame',
      theme: 'bistro_hall',
      roomBounds: KEVIN1_ROOM_BOUNDS_DEV,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountExteriorAssets();
  }

  private async mountExteriorAssets(): Promise<void> {
    try {
      const [neon, lantern] = await Promise.all([
        loadStory45NeonSignAsset(),
        loadStory12WatersideLanternAsset()
      ]);
      if (this.disposed) {
        neon.dispose();
        lantern.dispose();
        return;
      }
      this.neonAsset = neon;
      this.lanternAsset = lantern;

      for (const [i, x] of [-3.2, 3.2].entries()) {
        const sign = neon.create();
        if (!sign) continue;
        sign.name = `Kevin1ExteriorSushiNeon_${i + 1}`;
        sign.position.set(x, 1.35, -4.45);
        this.root.add(sign);
        this.mountedProps.push(sign);
      }

      const corners: readonly (readonly [number, number, number])[] = [
        [-6.75, 1.15, -4.55],
        [6.75, 1.15, -4.55],
        [-6.75, 1.15, 4.55],
        [6.75, 1.15, 4.55]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const instance = lantern.create();
        if (!instance) continue;
        instance.name = `Kevin1OuterLantern_${i + 1}`;
        instance.position.set(x, y, z);
        this.root.add(instance);
        this.mountedProps.push(instance);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: Kevin1RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Kevin1Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Deterministic subtle lamp sway from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const entry of this.lights) {
      entry.light.intensity = OVERHEAD_INTENSITY * (0.95 + 0.05 * Math.sin(t * 1.6 + entry.phase));
    }
  }

  public getSummary(): Kevin1VisualSummary {
    return { surfaceCount: this.surfaceCount, lightCount: this.lights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.roomFrame.dispose();
    for (const prop of this.mountedProps) prop.removeFromParent();
    this.mountedProps.length = 0;
    this.neonAsset?.dispose();
    this.neonAsset = null;
    this.lanternAsset?.dispose();
    this.lanternAsset = null;
    for (const entry of this.lights) entry.light.dispose();
    this.lights.length = 0;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
