/**
 * Story 5-4 pancake kitchen — course surfaces and warm lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the north (batter) and
 * south (pan / service) island floors, a darker seam under the central pass-through counter row,
 * and warm point lights over the three pan hobs. All station equipment is mounted by the central
 * scene from the shared equipment library at the course placements, so no surface here overlaps a
 * station footprint (floors lie at y ≤ 0.002 under everything; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the hob glow is driven by
 * `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  STORY54_FLOOR_RECTS_DEV,
  STORY54_STATIONS_DEV,
  STORY54_STATION_IDS,
  type Story54RectDev
} from './Story54KitchenCourse';
import {
  loadRestaurantEnvironmentAsset,
  RestaurantEnvironmentPart,
  type RestaurantEnvironmentAsset
} from './RestaurantEnvironmentAsset';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

const NORTH_ISLAND_COLOR = '#d9b98a';
const SOUTH_ISLAND_COLOR = '#e3c497';
const PASS_SEAM_COLOR = '#8c6a46';
const HOB_GLOW_COLOR = '#ffb36b';
const HOB_GLOW_INTENSITY = 0.45;

export interface Story54VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = STORY54_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Story54KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly phase: number }[] = [];
  private surfaceCount = 0;
  private disposed = false;
  private restaurantAsset: RestaurantEnvironmentAsset | null = null;
  private readonly envInstances: THREE.Group[] = [];
  private joinSeamAsset: LoadedOc2Glb25Asset | null = null;
  private joinSeamInstance: THREE.Group | null = null;
  private readonly passSeamMesh: THREE.Mesh;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story54KitchenVisual';

    const rects = STORY54_FLOOR_RECTS_DEV;
    this.addSurface(rects.northIsland, this.material(NORTH_ISLAND_COLOR, 0.88), 0);
    this.addSurface(rects.southIsland, this.material(SOUTH_ISLAND_COLOR, 0.88), 0);
    this.passSeamMesh = this.addSurface(rects.passSeam, this.material(PASS_SEAM_COLOR, 0.92), 0.002);

    this.addGlow(STORY54_STATION_IDS.panHob1, 0);
    this.addGlow(STORY54_STATION_IDS.panHob2, 1.3);
    this.addGlow(STORY54_STATION_IDS.panHob3, 2.6);
    this.update(0);
    void this.mountOuterRestaurantBackdrop();
    void this.mountJoinSeamSwatch();
  }

  private async mountOuterRestaurantBackdrop(): Promise<void> {
    try {
      const asset = await loadRestaurantEnvironmentAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.restaurantAsset = asset;
      const wallPlacements: readonly { x: number; z: number; rotY: number }[] = [
        { x: -4.5, z: -4.65, rotY: 0 },
        { x: -1.5, z: -4.65, rotY: 0 },
        { x: 1.5, z: -4.65, rotY: 0 },
        { x: 4.5, z: -4.65, rotY: 0 },
        { x: -6.75, z: -2.2, rotY: Math.PI / 2 },
        { x: -6.75, z: 2.2, rotY: Math.PI / 2 },
        { x: 6.75, z: -2.2, rotY: -Math.PI / 2 },
        { x: 6.75, z: 2.2, rotY: -Math.PI / 2 }
      ];
      for (const [i, placement] of wallPlacements.entries()) {
        const panel = asset.create(RestaurantEnvironmentPart.wallPanel);
        if (!panel) continue;
        panel.name = `Story54OuterWallPanel_${i + 1}`;
        panel.position.set(placement.x, 0, placement.z);
        panel.rotation.y = placement.rotY;
        this.root.add(panel);
        this.envInstances.push(panel);
      }
      const corners: readonly (readonly [number, number])[] = [
        [-6.85, -4.65],
        [6.85, -4.65],
        [-6.85, 4.65],
        [6.85, 4.65]
      ];
      for (const [i, [x, z]] of corners.entries()) {
        const pot = asset.create(RestaurantEnvironmentPart.bambooPot);
        if (!pot) continue;
        pot.name = `Story54OuterBambooPot_${i + 1}`;
        pot.position.set(x, 0, z);
        this.root.add(pot);
        this.envInstances.push(pot);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private async mountJoinSeamSwatch(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s54-join-seam-swatch-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    const seam = asset.create();
    if (!seam) {
      asset.dispose();
      return;
    }
    const r = STORY54_FLOOR_RECTS_DEV.passSeam;
    seam.name = 'Story54JoinSeamSwatchGlb';
    seam.position.set((r.minX + r.maxX) / 2, 0.002, (r.minZ + r.maxZ) / 2);
    this.root.add(seam);
    this.joinSeamAsset = asset;
    this.joinSeamInstance = seam;
    this.passSeamMesh.visible = false;
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: Story54RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Story54Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a south-wall pan hob (toward the room). */
  private addGlow(stationId: string, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 2.6, 2);
    light.name = `Story54HobGlow_${stationId}`;
    light.position.set(xz[0], 1.1, xz[1] - 0.5);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, phase });
  }

  /** Deterministic hob glow from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const glow of this.glowLights) {
      glow.light.intensity = HOB_GLOW_INTENSITY * (0.9 + 0.1 * Math.sin(t * 3.1 + glow.phase));
    }
  }

  public getSummary(): Story54VisualSummary {
    return { surfaceCount: this.surfaceCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const instance of this.envInstances) instance.removeFromParent();
    this.envInstances.length = 0;
    this.restaurantAsset?.dispose();
    this.restaurantAsset = null;
    this.joinSeamInstance?.removeFromParent();
    this.joinSeamInstance = null;
    this.joinSeamAsset?.dispose();
    this.joinSeamAsset = null;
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
