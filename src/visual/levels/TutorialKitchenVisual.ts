/**
 * Tutorial (Onion King's castle intro kitchen) — course surfaces and warm castle lighting.
 *
 * Deliberately minimal (AGENTS.md: no invented procedural prop models): the warm stone hall floor,
 * the red royal runner along the service lane, and warm point lights for two chandeliers and a
 * west-wall hearth. All station equipment is mounted by the central scene from the shared
 * equipment library at the course placements, so no surface here overlaps a station footprint
 * (the hall lies at y = 0 under everything; the runner covers only the open lane between the prep
 * island and the south wall; lights carry no geometry).
 *
 * Headless-safe: no DOM / canvas / texture creation. No animation loop: the hearth / chandelier
 * flicker is driven by `update(simulationSeconds)` from the controller's course tick.
 */
import * as THREE from 'three';
import { TUTORIAL_FLOOR_RECTS_DEV, type TutorialRectDev } from './TutorialKitchenCourse';

const STONE_FLOOR_COLOR = '#b9a283';
const ROYAL_RUNNER_COLOR = '#a3242e';
const CHANDELIER_COLOR = '#ffd59a';
const HEARTH_COLOR = '#ff8a3a';
const CHANDELIER_INTENSITY = 0.9;
const HEARTH_INTENSITY = 0.8;

/** Light anchors (course-local): two chandeliers over the hall, a hearth glow by the west wall. */
const LIGHT_ANCHORS_DEV: readonly {
  readonly id: string;
  readonly color: string;
  readonly intensity: number;
  readonly distance: number;
  readonly position: readonly [number, number, number];
  readonly phase: number;
  readonly flicker: number;
}[] = [
  { id: 'chandelier_west', color: CHANDELIER_COLOR, intensity: CHANDELIER_INTENSITY, distance: 7, position: [-2.8, 2.8, 0], phase: 0, flicker: 0.03 },
  { id: 'chandelier_east', color: CHANDELIER_COLOR, intensity: CHANDELIER_INTENSITY, distance: 7, position: [2.8, 2.8, 0], phase: 1.7, flicker: 0.03 },
  { id: 'hearth_west', color: HEARTH_COLOR, intensity: HEARTH_INTENSITY, distance: 3.5, position: [-5.8, 0.9, 0], phase: 2.9, flicker: 0.12 }
];

export interface TutorialVisualSummary {
  readonly surfaceCount: number;
  readonly lightCount: number;
  readonly disposed: boolean;
}

export class TutorialKitchenVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly lights: {
    readonly light: THREE.PointLight;
    readonly base: number;
    readonly phase: number;
    readonly flicker: number;
  }[] = [];
  private surfaceCount = 0;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'TutorialKitchenVisual';

    this.addSurface(TUTORIAL_FLOOR_RECTS_DEV.hall, this.material(STONE_FLOOR_COLOR, 0.9), 0);
    this.addSurface(TUTORIAL_FLOOR_RECTS_DEV.royalRunner, this.material(ROYAL_RUNNER_COLOR, 0.95), 0.003);

    for (const anchor of LIGHT_ANCHORS_DEV) {
      const light = new THREE.PointLight(anchor.color, anchor.intensity, anchor.distance, 2);
      light.name = `TutorialLight_${anchor.id}`;
      light.position.set(anchor.position[0], anchor.position[1], anchor.position[2]);
      light.castShadow = false;
      this.root.add(light);
      this.lights.push({ light, base: anchor.intensity, phase: anchor.phase, flicker: anchor.flicker });
    }
    this.update(0);
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    this.materials.push(material);
    return material;
  }

  private addSurface(r: TutorialRectDev, material: THREE.Material, y: number): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `TutorialSurface_${r.id}`;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.surfaceCount += 1;
    return mesh;
  }

  /** Deterministic candle / hearth flicker from simulation time (no wall-clock, no own loop). */
  public update(simulationSeconds: number): void {
    if (this.disposed) return;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;
    for (const entry of this.lights) {
      const wobble = Math.sin(t * 4.7 + entry.phase) * 0.6 + Math.sin(t * 9.1 + entry.phase * 2) * 0.4;
      entry.light.intensity = entry.base * (1 - entry.flicker + entry.flicker * wobble);
    }
  }

  public getSummary(): TutorialVisualSummary {
    return { surfaceCount: this.surfaceCount, lightCount: this.lights.length, disposed: this.disposed };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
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
