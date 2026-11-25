/**
 * Hangry Horde 1-2 roast kitchen — course surfaces and lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the hall floor, the warmer
 * inner-core inset and three warm point lights (two oven mouths + the coal hearth) over the moonlit
 * purple stone. Station equipment (ovens, crates, boards, sink, counters, serving, return, trash)
 * is mounted by the central scene from the shared equipment library at the course placements, so
 * nothing here overlaps a station footprint: floors lie under everything at y ≤ 0.002 and the
 * lights carry no geometry.
 *
 * Headless-safe: no DOM / canvas access. No animation loop: the hearth/oven flicker is driven by
 * `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import {
  HANGRY_HORDE12_FLOOR_RECTS_DEV,
  HANGRY_HORDE12_ROOM_BOUNDS_DEV,
  HANGRY_HORDE12_STATIONS_DEV,
  HANGRY_HORDE12_STATION_IDS,
  type HangryHorde12RectDev
} from './HangryHorde12KitchenCourse';
import { KitchenRoomFrame } from './KitchenRoomFrame';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset
} from './Oc2Glb25AssetLoader';

const HALL_FLOOR_COLOR = '#5d4f72';
const CORE_FLOOR_COLOR = '#7a5f63';
const OVEN_GLOW_COLOR = '#ff9a3c';
const HEARTH_GLOW_COLOR = '#ff7a1f';
const OVEN_GLOW_INTENSITY = 1.1;
const HEARTH_GLOW_INTENSITY = 1.5;

export interface HangryHorde12VisualSummary {
  readonly floorCount: number;
  readonly glowLightCount: number;
  readonly disposed: boolean;
}

function stationXZ(stationId: string): readonly [number, number] | null {
  const s = HANGRY_HORDE12_STATIONS_DEV.find((candidate) => candidate.stationId === stationId);
  return s ? [s.position[0], s.position[2]] : null;
}

export class HangryHorde12KitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glowLights: { readonly light: THREE.PointLight; readonly base: number; readonly phase: number }[] = [];
  private ovenCabinetAsset: LoadedOc2Glb25Asset | null = null;
  private readonly ovenCabinetInstances: THREE.Group[] = [];
  private readonly roomFrame: KitchenRoomFrame;
  private floorCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'HangryHorde12KitchenVisual';
    this.addFloor(HANGRY_HORDE12_FLOOR_RECTS_DEV.hall, HALL_FLOOR_COLOR, 0);
    this.addFloor(HANGRY_HORDE12_FLOOR_RECTS_DEV.innerCore, CORE_FLOOR_COLOR, 0.002);
    this.addGlow(HANGRY_HORDE12_STATION_IDS.oven1, OVEN_GLOW_COLOR, OVEN_GLOW_INTENSITY, 0.55, 0);
    this.addGlow(HANGRY_HORDE12_STATION_IDS.oven2, OVEN_GLOW_COLOR, OVEN_GLOW_INTENSITY, 0.55, 1.7);
    this.addGlow(HANGRY_HORDE12_STATION_IDS.hearth, HEARTH_GLOW_COLOR, HEARTH_GLOW_INTENSITY, 0, 3.1);
    this.roomFrame = new KitchenRoomFrame({
      name: 'HangryHorde12RoomFrame',
      theme: 'dark_fortress',
      roomBounds: HANGRY_HORDE12_ROOM_BOUNDS_DEV,
    });
    this.root.add(this.roomFrame.root);
    this.update(0);
    void this.mountOvenCabinets();
  }

  private addFloor(r: HangryHorde12RectDev, color: string, y: number): void {
    const width = r.maxX - r.minX;
    const depth = r.maxZ - r.minZ;
    const geometry = new THREE.PlaneGeometry(width, depth);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    this.geometries.push(geometry);
    this.materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `HangryHorde12Floor_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.floorCount += 1;
  }

  /** Warm light in front of / above a station (`offsetZ` toward the room for wall ovens). */
  private addGlow(stationId: string, color: string, intensity: number, offsetZ: number, phase: number): void {
    const xz = stationXZ(stationId);
    if (!xz) return;
    const light = new THREE.PointLight(color, intensity, 3.2, 2);
    light.name = `HangryHorde12Glow_${stationId}`;
    light.position.set(xz[0], 1.15, xz[1] + offsetZ);
    light.castShadow = false;
    this.root.add(light);
    this.glowLights.push({ light, base: intensity, phase });
  }

  /** Deterministic ember flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const glow of this.glowLights) {
      const flicker = 0.88 + 0.08 * Math.sin(t * 5.3 + glow.phase) + 0.04 * Math.sin(t * 11.7 + glow.phase * 2);
      glow.light.intensity = glow.base * flicker;
    }
  }

  public getSummary(): HangryHorde12VisualSummary {
    return { floorCount: this.floorCount, glowLightCount: this.glowLights.length, disposed: this.disposed };
  }

  private async mountOvenCabinets(): Promise<void> {
    const asset = await loadOc2Glb25Asset('horde12-oven-cabinet-visual-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.ovenCabinetAsset = asset;
    const targetIds: readonly string[] = [
      HANGRY_HORDE12_STATION_IDS.oven1,
      HANGRY_HORDE12_STATION_IDS.oven2,
      HANGRY_HORDE12_STATION_IDS.hearth
    ];
    for (const stationId of targetIds) {
      const spec = HANGRY_HORDE12_STATIONS_DEV.find((s) => s.stationId === stationId);
      if (!spec) continue;
      const inst = asset.create();
      if (!inst) continue;
      inst.name = `HangryHorde12CabinetGlb_${stationId}`;
      inst.position.set(spec.position[0], spec.position[1], spec.position[2]);
      inst.rotation.y = spec.rotationY ?? 0;
      inst.scale.setScalar(OC2_GLB25_DECISIONS.horde12OvenScale);
      this.root.add(inst);
      this.ovenCabinetInstances.push(inst);
      const existingStation = this.root.parent?.getObjectByName(stationId);
      const existingModel = existingStation?.getObjectByName(`${stationId}_model`);
      if (existingModel) existingModel.visible = false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.roomFrame.dispose();
    for (const inst of this.ovenCabinetInstances) inst.removeFromParent();
    this.ovenCabinetInstances.length = 0;
    this.ovenCabinetAsset?.dispose();
    this.ovenCabinetAsset = null;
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
