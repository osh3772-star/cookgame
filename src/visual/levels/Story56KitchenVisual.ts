/**
 * Story 5-6 World 5 finale kitchen — course surfaces and oven / hob glow.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the pizza-wing,
 * burrito-wing and south service floor zones, a darker seam under the central island row, and warm
 * point lights in front of the two ovens and three hobs. All station equipment is mounted by the
 * central scene from the shared equipment library at the course placements, so no surface here
 * overlaps a station footprint (floors lie at y ≤ 0.002 under everything; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the glow flicker is driven
 * by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  STORY56_FLOOR_RECTS_DEV,
  STORY56_ROOM_BOUNDS_DEV,
  STORY56_STATIONS_DEV,
  STORY56_STATION_IDS,
  type Story56RectDev
} from './Story56KitchenCourse';
import {
  loadStory31CastleBackdropAsset,
  type LoadedStory31CastleBackdropAsset
} from './Story31CastleAssetLoader';

const WEST_WING_COLOR = '#c9a27a';
const EAST_WING_COLOR = '#c7ab7d';
const SERVICE_COLOR = '#b48d63';
const ISLAND_SEAM_COLOR = '#7f5f40';
const OVEN_GLOW_COLOR = '#ff9a3c';
const HOB_GLOW_COLOR = '#ffb36b';
const OVEN_GLOW_INTENSITY = 0.7;
const HOB_GLOW_INTENSITY = 0.45;

export interface Story56VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = STORY56_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Story56KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly base: number; readonly phase: number }[] = [];
  private surfaceCount = 0;
  private disposed = false;
  private backdropAsset: LoadedStory31CastleBackdropAsset | null = null;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story56KitchenVisual';

    const rects = STORY56_FLOOR_RECTS_DEV;
    this.addSurface(rects.westWing, this.material(WEST_WING_COLOR), 0);
    this.addSurface(rects.eastWing, this.material(EAST_WING_COLOR), 0);
    this.addSurface(rects.serviceStrip, this.material(SERVICE_COLOR), 0);
    this.addSurface(rects.islandSeam, this.material(ISLAND_SEAM_COLOR), 0.002);

    this.addGlow(STORY56_STATION_IDS.oven1, OVEN_GLOW_COLOR, OVEN_GLOW_INTENSITY, 0);
    this.addGlow(STORY56_STATION_IDS.oven2, OVEN_GLOW_COLOR, OVEN_GLOW_INTENSITY, 1.4);
    this.addGlow(STORY56_STATION_IDS.potHob, HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 2.2);
    this.addGlow(STORY56_STATION_IDS.panHob1, HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 3.1);
    this.addGlow(STORY56_STATION_IDS.panHob2, HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 4.0);
    this.update(0);
    void this.mountOuterCastleBackdrop();
  }

  private async mountOuterCastleBackdrop(): Promise<void> {
    try {
      const asset = await loadStory31CastleBackdropAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.backdropAsset = asset;
      asset.backdrop.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(asset.backdrop);
      const safeMaxZ = STORY56_ROOM_BOUNDS_DEV.minZ - 0.35;
      if (box.max.z > safeMaxZ) {
        asset.backdrop.position.z += safeMaxZ - box.max.z;
      }
      this.root.add(asset.backdrop);
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private material(color: string): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: Story56RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Story56Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a north-wall oven / hob (toward the room). */
  private addGlow(stationId: string, color: string, intensity: number, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(color, intensity, 2.8, 2);
    light.name = `Story56Glow_${stationId}`;
    light.position.set(xz[0], 1.1, xz[1] + 0.5);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, base: intensity, phase });
  }

  /** Deterministic glow flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const glow of this.glowLights) {
      glow.light.intensity = glow.base * (0.9 + 0.1 * Math.sin(t * 3.4 + glow.phase));
    }
  }

  public getSummary(): Story56VisualSummary {
    return { surfaceCount: this.surfaceCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.backdropAsset?.dispose();
    this.backdropAsset = null;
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
