/**
 * Kevin 2 burger & fry kitchen — course surfaces and fryer / hob glow.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the two diner-tile wing
 * decks, the two platforms over the drop, a dark drop floor far below, and warm point lights in
 * front of the two pan hobs and two deep fryers. All station equipment is mounted by the central
 * scene from the shared equipment library at the course placements, so no surface here overlaps a
 * station footprint (decks lie at y ≤ 0.002 under the stations; the drop floor lies inside the drop
 * only; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the glow flicker is driven
 * by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  KEVIN2_DROP_RECT_DEV,
  KEVIN2_FLOOR_RECTS_DEV,
  KEVIN2_ROOM_BOUNDS_DEV,
  KEVIN2_STATIONS_DEV,
  KEVIN2_STATION_IDS,
  type Kevin2RectDev
} from './Kevin2KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';

const WEST_WING_COLOR = '#d9d2c4';
const EAST_WING_COLOR = '#e3d6c0';
const PLATFORM_COLOR = '#9c3b33';
const DROP_FLOOR_COLOR = '#1b1a1f';
const HOB_GLOW_COLOR = '#ffb36b';
const FRYER_GLOW_COLOR = '#ffcf6b';
const GLOW_INTENSITY = 0.45;
const DROP_FLOOR_Y = -1.4;

export interface Kevin2VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = KEVIN2_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Kevin2KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly phase: number }[] = [];
  private surfaceCount = 0;
  private disposed = false;
  private readonly roomFrame: KitchenRoomFrame;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly mountedProps: THREE.Object3D[] = [];

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Kevin2KitchenVisual';

    const rects = KEVIN2_FLOOR_RECTS_DEV;
    this.addSurface(rects.westWing, this.material(WEST_WING_COLOR, 0.6), 0);
    this.addSurface(rects.eastWing, this.material(EAST_WING_COLOR, 0.6), 0);
    const platform = this.material(PLATFORM_COLOR, 0.75);
    this.addSurface(rects.northPlatform, platform, 0.002);
    this.addSurface(rects.southPlatform, platform, 0.002);
    this.addSurface(KEVIN2_DROP_RECT_DEV, this.material(DROP_FLOOR_COLOR, 1), DROP_FLOOR_Y);

    this.addGlow(KEVIN2_STATION_IDS.panHob1, HOB_GLOW_COLOR, 0);
    this.addGlow(KEVIN2_STATION_IDS.panHob2, HOB_GLOW_COLOR, 1.3);
    this.addGlow(KEVIN2_STATION_IDS.fryer1, FRYER_GLOW_COLOR, 2.6);
    this.addGlow(KEVIN2_STATION_IDS.fryer2, FRYER_GLOW_COLOR, 3.9);
    this.roomFrame = new KitchenRoomFrame({
      name: 'Kevin2RoomFrame',
      theme: 'bistro_hall',
      roomBounds: KEVIN2_ROOM_BOUNDS_DEV,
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
        [-6.55, 0.9, -4.35],
        [6.55, 0.9, -4.35],
        [-6.55, 0.9, 4.35],
        [6.55, 0.9, 4.35]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const lantern = lanternAsset.create();
        if (!lantern) continue;
        lantern.name = `Kevin2OuterLantern_${i + 1}`;
        lantern.position.set(x, y, z);
        this.root.add(lantern);
        this.mountedProps.push(lantern);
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

  private addSurface(r: Kevin2RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Kevin2Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a north-wall hob / fryer (toward the room). */
  private addGlow(stationId: string, color: string, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(color, GLOW_INTENSITY, 2.6, 2);
    light.name = `Kevin2Glow_${stationId}`;
    light.position.set(xz[0], 1.1, xz[1] + 0.5);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, phase });
  }

  /** Deterministic glow flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const glow of this.glowLights) {
      glow.light.intensity = GLOW_INTENSITY * (0.9 + 0.1 * Math.sin(t * 3.3 + glow.phase));
    }
  }

  public getSummary(): Kevin2VisualSummary {
    return { surfaceCount: this.surfaceCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const prop of this.mountedProps) prop.removeFromParent();
    this.mountedProps.length = 0;
    this.roomFrame.dispose();
    this.lanternAsset?.dispose();
    this.lanternAsset = null;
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
