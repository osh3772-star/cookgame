/**
 * Story 5-5 pasta & sushi kitchen — course surfaces, swamp water and warm hob lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the two deck floors, the
 * two wooden bridges, the swamp bed and the water surface between the decks, and warm point
 * lights above the four hobs. All station equipment is mounted by the central scene from the
 * shared equipment library at the course placements, so no surface here overlaps a station
 * footprint (deck floors lie at y ≤ 0.002 under the stations; the water and bed lie inside the
 * water gap below deck level; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the water shimmer and hob
 * glow are driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  STORY55_FLOOR_RECTS_DEV,
  STORY55_ROOM_BOUNDS_DEV,
  STORY55_STATIONS_DEV,
  STORY55_STATION_IDS,
  STORY55_WATER_RECT_DEV,
  STORY55_WATER_Y_DEV,
  type Story55RectDev
} from './Story55KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';

const WEST_DECK_COLOR = '#8a6a45';
const EAST_DECK_COLOR = '#93734c';
const BRIDGE_COLOR = '#b27f48';
const SWAMP_BED_COLOR = '#25351f';
const WATER_COLOR = new THREE.Color('#3f7a5c');
const WATER_HIGHLIGHT = new THREE.Color('#79b58f');
const HOB_GLOW_COLOR = '#ffad5c';
const HOB_GLOW_INTENSITY = 0.45;

export interface Story55VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = STORY55_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Story55KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly phase: number }[] = [];
  private readonly waterMaterial: THREE.MeshStandardMaterial;
  private readonly waterMesh: THREE.Mesh;
  private surfaceCount = 0;
  private disposed = false;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly lanternInstances: THREE.Group[] = [];
  private readonly roomFrame: KitchenRoomFrame;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story55KitchenVisual';

    const rects = STORY55_FLOOR_RECTS_DEV;
    this.addSurface(rects.westDeck, this.material(WEST_DECK_COLOR, 0.88), 0);
    this.addSurface(rects.eastDeck, this.material(EAST_DECK_COLOR, 0.88), 0);
    const bridge = this.material(BRIDGE_COLOR, 0.85);
    this.addSurface(rects.northBridge, bridge, 0.002);
    this.addSurface(rects.southBridge, bridge, 0.002);
    this.addSurface(STORY55_WATER_RECT_DEV, this.material(SWAMP_BED_COLOR, 1), STORY55_WATER_Y_DEV - 0.5);

    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: WATER_COLOR.clone(),
      emissive: WATER_COLOR.clone(),
      emissiveIntensity: 0.12,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    this.materials.push(this.waterMaterial);
    this.waterMesh = this.addSurface(STORY55_WATER_RECT_DEV, this.waterMaterial, STORY55_WATER_Y_DEV);
    this.waterMesh.receiveShadow = false;

    this.addGlow(STORY55_STATION_IDS.potHob1, 0);
    this.addGlow(STORY55_STATION_IDS.potHob2, 1.2);
    this.addGlow(STORY55_STATION_IDS.panHob1, 2.4);
    this.addGlow(STORY55_STATION_IDS.panHob2, 3.6);
    this.roomFrame = new KitchenRoomFrame({
      name: 'Story55RoomFrame',
      theme: 'bistro_hall',
      roomBounds: STORY55_ROOM_BOUNDS_DEV,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountOuterLanterns();
  }

  private async mountOuterLanterns(): Promise<void> {
    try {
      const asset = await loadStory12WatersideLanternAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.lanternAsset = asset;
      const corners: readonly (readonly [number, number, number])[] = [
        [-6.7, 1.15, -4.55],
        [6.7, 1.15, -4.55],
        [-6.7, 1.15, 4.55],
        [6.7, 1.15, 4.55]
      ];
      for (const [i, [x, y, z]] of corners.entries()) {
        const instance = asset.create();
        if (!instance) continue;
        instance.name = `Story55OuterLantern_${i + 1}`;
        instance.position.set(x, y, z);
        this.root.add(instance);
        this.lanternInstances.push(instance);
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

  private addSurface(r: Story55RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Story55Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a north-wall hob (toward the room). */
  private addGlow(stationId: string, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(HOB_GLOW_COLOR, HOB_GLOW_INTENSITY, 2.6, 2);
    light.name = `Story55HobGlow_${stationId}`;
    light.position.set(xz[0], 1.1, xz[1] + 0.5);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, phase });
  }

  /** Deterministic water shimmer + hob glow from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    const wave = 0.5 + 0.5 * Math.sin(t * 1.4) * Math.cos(t * 0.5);
    this.waterMaterial.color.copy(WATER_COLOR).lerp(WATER_HIGHLIGHT, 0.15 * wave);
    this.waterMaterial.emissiveIntensity = 0.1 + 0.08 * wave;
    this.waterMesh.position.y = STORY55_WATER_Y_DEV + 0.01 * Math.sin(t * 1.1);
    for (const glow of this.glowLights) {
      glow.light.intensity = HOB_GLOW_INTENSITY * (0.9 + 0.1 * Math.sin(t * 3.1 + glow.phase));
    }
  }

  public getSummary(): Story55VisualSummary {
    return { surfaceCount: this.surfaceCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.roomFrame.dispose();
    for (const instance of this.lanternInstances) instance.removeFromParent();
    this.lanternInstances.length = 0;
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
