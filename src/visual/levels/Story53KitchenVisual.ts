/**
 * Story 5-3 steamed dumpling kitchen — course surfaces, steam ambience and lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the two zone floors, the
 * two wooden walkways, the dark drop floor with a translucent steam-haze sheet over it, and warm
 * point lights above the bamboo steamers. All station equipment is mounted by the central scene
 * from the shared equipment library at the course placements, so no surface here overlaps a
 * station footprint (zone floors lie at y ≤ 0.002 under the stations; the haze and drop floor sit
 * below the deck level inside the drop only; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the haze drift and steamer
 * glow are driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  STORY53_DROP_RECT_DEV,
  STORY53_FLOOR_RECTS_DEV,
  STORY53_ROOM_BOUNDS_DEV,
  STORY53_STATIONS_DEV,
  STORY53_STATION_IDS,
  type Story53RectDev
} from './Story53KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadStory12WatersideLanternAsset,
  type Story12WatersideLanternAsset
} from './Story12WatersideLanternAssetLoader';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

const WEST_FLOOR_COLOR = '#8f7a63';
const EAST_FLOOR_COLOR = '#9a836a';
const WALKWAY_COLOR = '#b07d48';
const DROP_FLOOR_COLOR = '#1f1c22';
const HAZE_COLOR = new THREE.Color('#f2f4f7');
const STEAM_GLOW_COLOR = '#ffd9a0';
const STEAM_GLOW_INTENSITY = 0.6;
const HAZE_Y = -0.32;
const DROP_FLOOR_Y = -1.4;

export interface Story53VisualSummary {
  readonly surfaceCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = STORY53_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class Story53KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly phase: number }[] = [];
  private readonly hazeMaterial: THREE.MeshStandardMaterial;
  private readonly hazeMesh: THREE.Mesh;
  private surfaceCount = 0;
  private disposed = false;
  private lanternAsset: Story12WatersideLanternAsset | null = null;
  private readonly lanternInstances: THREE.Group[] = [];
  private crossingDeckAsset: LoadedOc2Glb25Asset | null = null;
  private readonly crossingDeckInstances: THREE.Group[] = [];
  private readonly proceduralWalkwayMeshes: THREE.Mesh[] = [];
  private readonly roomFrame: KitchenRoomFrame;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story53KitchenVisual';

    const rects = STORY53_FLOOR_RECTS_DEV;
    this.addSurface(rects.westZone, this.material(WEST_FLOOR_COLOR, 0.9), 0);
    this.addSurface(rects.eastZone, this.material(EAST_FLOOR_COLOR, 0.9), 0);
    const walkway = this.material(WALKWAY_COLOR, 0.85);
    this.proceduralWalkwayMeshes.push(
      this.addSurface(rects.northWalkway, walkway, 0.002),
      this.addSurface(rects.southWalkway, walkway, 0.002)
    );
    this.addSurface(STORY53_DROP_RECT_DEV, this.material(DROP_FLOOR_COLOR, 1), DROP_FLOOR_Y);

    this.hazeMaterial = new THREE.MeshStandardMaterial({
      color: HAZE_COLOR.clone(),
      emissive: HAZE_COLOR.clone(),
      emissiveIntensity: 0.25,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    });
    this.materials.push(this.hazeMaterial);
    this.hazeMesh = this.addSurface(STORY53_DROP_RECT_DEV, this.hazeMaterial, HAZE_Y);
    this.hazeMesh.receiveShadow = false;

    this.addGlow(STORY53_STATION_IDS.steamer1, 0);
    this.addGlow(STORY53_STATION_IDS.steamer2, 1.9);
    this.roomFrame = new KitchenRoomFrame({
      name: 'Story53RoomFrame',
      theme: 'mine_cavern',
      roomBounds: STORY53_ROOM_BOUNDS_DEV,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountOuterLanterns();
    void this.mountCrossingDecks();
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
        instance.name = `Story53OuterLantern_${i + 1}`;
        instance.position.set(x, y, z);
        this.root.add(instance);
        this.lanternInstances.push(instance);
      }
    } catch {
      // Headless Node/Vitest or missing GLB: keep procedural surfaces and lights only.
    }
  }

  private async mountCrossingDecks(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s53-mine-crossing-deck-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.crossingDeckAsset = asset;
    const rects = STORY53_FLOOR_RECTS_DEV;
    for (const r of [rects.northWalkway, rects.southWalkway] as const) {
      const deck = asset.create();
      if (!deck) continue;
      deck.name = `Story53CrossingDeckGlb_${r.id}`;
      deck.position.set((r.minX + r.maxX) / 2, 0.002, (r.minZ + r.maxZ) / 2);
      this.root.add(deck);
      this.crossingDeckInstances.push(deck);
    }
    if (this.crossingDeckInstances.length > 0) {
      for (const mesh of this.proceduralWalkwayMeshes) {
        mesh.visible = false;
      }
    }
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: Story53RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Story53Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Warm light in front of a north-wall steamer (toward the room). */
  private addGlow(stationId: string, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(STEAM_GLOW_COLOR, STEAM_GLOW_INTENSITY, 3, 2);
    light.name = `Story53SteamGlow_${stationId}`;
    light.position.set(xz[0], 1.2, xz[1] + 0.5);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, phase });
  }

  /** Deterministic haze drift + steamer glow from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    const drift = 0.5 + 0.5 * Math.sin(t * 0.9);
    this.hazeMaterial.opacity = 0.28 + 0.14 * drift;
    this.hazeMesh.position.y = HAZE_Y + 0.05 * Math.sin(t * 0.6);
    for (const glow of this.glowLights) {
      glow.light.intensity = STEAM_GLOW_INTENSITY * (0.9 + 0.1 * Math.sin(t * 2.3 + glow.phase));
    }
  }

  public getSummary(): Story53VisualSummary {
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
    for (const deck of this.crossingDeckInstances) deck.removeFromParent();
    this.crossingDeckInstances.length = 0;
    this.crossingDeckAsset?.dispose();
    this.crossingDeckAsset = null;
    this.proceduralWalkwayMeshes.length = 0;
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
