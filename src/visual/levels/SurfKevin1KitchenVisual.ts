/**
 * Surf 'n' Turf Kevin 1 poolside kitchen — course surfaces.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): flat wooden deck, platform
 * and dock-bridge surfaces at the walkable rects, the pool (tiled basin + water surface) between
 * the decks and a sand margin around it. Steamers, mixers, crates, sink, boards, counters, serving,
 * return and trash are mounted by the central scene from the shared equipment library at the
 * course placements, so no surface here overlaps a station footprint (all planes lie at or below
 * the deck top y = 0).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the water shimmer is
 * driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  SURF_KEVIN1_DECK_TOP_Y_DEV,
  SURF_KEVIN1_FLOOR_RECTS_DEV,
  SURF_KEVIN1_POOL_RECT_DEV,
  SURF_KEVIN1_ROOM_BOUNDS_DEV,
  SURF_KEVIN1_WATER_Y_DEV,
  type SurfKevin1RectDev
} from './SurfKevin1KitchenCourse';
import {
  loadKevinPlatformAsset,
  type LoadedKevinPlatformAsset
} from './ShuttlePlatformAsset';

const SAND_COLOR = '#e7cf98';
const DECK_COLOR = '#c99a5b';
const PLATFORM_COLOR = '#8a5a34';
const BRIDGE_COLOR = '#b5844c';
const BASIN_COLOR = '#2aa6b8';
const WATER_COLOR = new THREE.Color('#41d3e6');
const WATER_HIGHLIGHT = new THREE.Color('#9af2ff');

export interface SurfKevin1VisualSummary {
  readonly surfaceCount: number;
  readonly disposed: boolean;
}

export class SurfKevin1KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly waterMaterial: THREE.MeshStandardMaterial;
  private readonly waterMesh: THREE.Mesh;
  private readonly platformFallbackMesh: THREE.Mesh;
  private kevinPlatformAsset: LoadedKevinPlatformAsset | null = null;
  private surfaceCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'SurfKevin1KitchenVisual';

    const margin = 1.4;
    const room = SURF_KEVIN1_ROOM_BOUNDS_DEV;
    const pool = SURF_KEVIN1_POOL_RECT_DEV;
    // Sand margin in four strips around the decks + pool (never over the water), below the deck top.
    const sand = this.material(SAND_COLOR, 0.95);
    const outerMinX = room.minX - margin;
    const outerMaxX = room.maxX + margin;
    const outerMinZ = room.minZ - margin;
    const outerMaxZ = room.maxZ + margin;
    const innerMinZ = SURF_KEVIN1_FLOOR_RECTS_DEV.northDeck.minZ;
    const innerMaxZ = SURF_KEVIN1_FLOOR_RECTS_DEV.southDeck.maxZ;
    this.addSurface({ id: 'sk1_sand_west', minX: outerMinX, maxX: pool.minX, minZ: outerMinZ, maxZ: outerMaxZ }, sand, -0.04);
    this.addSurface({ id: 'sk1_sand_east', minX: pool.maxX, maxX: outerMaxX, minZ: outerMinZ, maxZ: outerMaxZ }, sand, -0.04);
    this.addSurface({ id: 'sk1_sand_north', minX: pool.minX, maxX: pool.maxX, minZ: outerMinZ, maxZ: innerMinZ }, sand, -0.04);
    this.addSurface({ id: 'sk1_sand_south', minX: pool.minX, maxX: pool.maxX, minZ: innerMaxZ, maxZ: outerMaxZ }, sand, -0.04);
    // Pool basin (tiles) under the water surface.
    this.addSurface(SURF_KEVIN1_POOL_RECT_DEV, this.material(BASIN_COLOR, 0.6), SURF_KEVIN1_WATER_Y_DEV - 0.5);

    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: WATER_COLOR.clone(),
      emissive: WATER_COLOR.clone(),
      emissiveIntensity: 0.18,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.86,
      depthWrite: false
    });
    this.materials.push(this.waterMaterial);
    this.waterMesh = this.addSurface(SURF_KEVIN1_POOL_RECT_DEV, this.waterMaterial, SURF_KEVIN1_WATER_Y_DEV);
    this.waterMesh.receiveShadow = false;

    const deckMaterial = this.material(DECK_COLOR, 0.85);
    const platformMaterial = this.material(PLATFORM_COLOR, 0.85);
    const bridgeMaterial = this.material(BRIDGE_COLOR, 0.85);
    const rects = SURF_KEVIN1_FLOOR_RECTS_DEV;
    const top = SURF_KEVIN1_DECK_TOP_Y_DEV;
    this.addSurface(rects.northDeck, deckMaterial, top);
    this.addSurface(rects.southDeck, deckMaterial, top);
    this.platformFallbackMesh = this.addSurface(rects.platform, platformMaterial, top + 0.002);
    for (const bridge of [rects.bridgeNorthWest, rects.bridgeNorthEast, rects.bridgeSouthWest, rects.bridgeSouthEast]) {
      this.addSurface(bridge, bridgeMaterial, top - 0.002);
    }
    this.update(0);
    void this.mountKevinPlatformGlb();
  }

  private async mountKevinPlatformGlb(): Promise<void> {
    try {
      const asset = await loadKevinPlatformAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.kevinPlatformAsset = asset;
      const p = SURF_KEVIN1_FLOOR_RECTS_DEV.platform;
      const targetW = p.maxX - p.minX;
      const targetD = p.maxZ - p.minZ;
      asset.heroRoot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(asset.heroRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const sx = size.x > 1e-4 ? targetW / size.x : 1;
      const sz = size.z > 1e-4 ? targetD / size.z : 1;
      const sy = (sx + sz) * 0.5;
      asset.heroRoot.scale.set(sx, sy, sz);
      asset.heroRoot.position.set(
        (p.minX + p.maxX) / 2 - center.x * sx,
        SURF_KEVIN1_DECK_TOP_Y_DEV - box.max.y * sy - 0.002,
        (p.minZ + p.maxZ) / 2 - center.z * sz
      );
      this.root.add(asset.heroRoot);
      this.platformFallbackMesh.visible = false;
    } catch {
      // Headless or missing GLB: keep procedural platform fallback surface.
    }
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: SurfKevin1RectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `SurfKevin1Surface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Deterministic water shimmer from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    const wave = 0.5 + 0.5 * Math.sin(t * 1.9) * Math.cos(t * 0.7);
    this.waterMaterial.color.copy(WATER_COLOR).lerp(WATER_HIGHLIGHT, 0.18 * wave);
    this.waterMaterial.emissiveIntensity = 0.14 + 0.1 * wave;
    this.waterMesh.position.y = SURF_KEVIN1_WATER_Y_DEV + 0.012 * Math.sin(t * 1.3);
  }

  public getSummary(): SurfKevin1VisualSummary {
    return { surfaceCount: this.surfaceCount, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.kevinPlatformAsset?.dispose();
    this.kevinPlatformAsset = null;
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
