/**
 * Loads the registered station GLBs of asset set `w12-salad-equipment-v0.1`
 * (`equipment.glb`, `appliances.glb`) once and hands out `anchor_station_*` root clones for the
 * kitchen34 scene.
 *
 * Every `anchor_station_*` root is a whole floor-standing station body (y = 0 … ~0.8–1.5, ≈0.9 u
 * footprint), so a clone is normalised to: authored root offset removed, footprint centred on x/z,
 * base at y = 0, scale 1. Clones share geometry and materials with the loaded originals (only
 * Object3D nodes are copied); the originals are released once in `dispose()`.
 *
 * Headless-safe: without a browser runtime (Vitest/Node) nothing is fetched and every request
 * returns null; load failures are caught and reported through `getStatus()`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const KITCHEN34_EQUIPMENT_GLB_URL = '/assets/sets/w12-salad-equipment-v0.1/equipment.glb';
export const KITCHEN34_APPLIANCES_GLB_URL = '/assets/sets/w12-salad-equipment-v0.1/appliances.glb';

export type Kitchen34EquipmentLoadState = 'idle' | 'skipped' | 'loading' | 'loaded' | 'failed' | 'disposed';

export interface Kitchen34EquipmentLoaderStatus {
  readonly state: Kitchen34EquipmentLoadState;
  readonly rootNames: readonly string[];
  readonly error: string | null;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap'
] as const;

function canLoadInThisRuntime(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

function disposeSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!material) continue;
      materials.add(material);
      const record = material as unknown as Record<string, unknown>;
      for (const key of MATERIAL_TEXTURE_KEYS) {
        const texture = record[key];
        if (texture instanceof THREE.Texture) textures.add(texture);
      }
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export class Kitchen34EquipmentAssetLoader {
  private state: Kitchen34EquipmentLoadState = 'idle';
  private error: string | null = null;
  private loadPromise: Promise<boolean> | null = null;
  /** `anchor_station_*` root name → normalised template (never added to a scene). */
  private readonly templates = new Map<string, THREE.Object3D>();
  private readonly loadedScenes: THREE.Object3D[] = [];

  /** Starts the one-time load; resolves true when at least one template is available. */
  public load(): Promise<boolean> {
    if (this.loadPromise) return this.loadPromise;
    if (this.state === 'disposed') return Promise.resolve(false);
    if (!canLoadInThisRuntime()) {
      this.state = 'skipped';
      this.loadPromise = Promise.resolve(false);
      return this.loadPromise;
    }
    this.state = 'loading';
    this.loadPromise = this.loadOnce();
    return this.loadPromise;
  }

  private async loadOnce(): Promise<boolean> {
    const loader = new GLTFLoader();
    const errors: string[] = [];
    for (const url of [KITCHEN34_EQUIPMENT_GLB_URL, KITCHEN34_APPLIANCES_GLB_URL]) {
      try {
        const gltf = await loader.loadAsync(url);
        if (this.state === 'disposed') {
          disposeSubtree(gltf.scene);
          return false;
        }
        this.registerScene(gltf.scene);
      } catch (error) {
        if (this.state === 'disposed') return false;
        errors.push(`${url}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (this.state === 'disposed') return false;
    this.error = errors.length > 0 ? errors.join(' | ') : null;
    this.state = this.templates.size > 0 ? 'loaded' : 'failed';
    return this.templates.size > 0;
  }

  private registerScene(scene: THREE.Object3D): void {
    this.loadedScenes.push(scene);
    scene.updateMatrixWorld(true);
    for (const child of [...scene.children]) {
      if (!child.name.startsWith('anchor_station_')) continue;
      // Strip cameras / lights from the station body.
      const strip: THREE.Object3D[] = [];
      child.traverse((node) => {
        const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
        if (node !== child && (typed.isCamera || typed.isLight)) strip.push(node);
      });
      for (const node of strip) node.removeFromParent();

      const template = new THREE.Group();
      template.name = `${child.name}_k34_template`;
      const body = child.clone(true);
      // Remove the authored placement (the GLB lays every station out on its own grid).
      body.position.set(0, 0, 0);
      template.add(body);
      template.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(template);
      if (box.isEmpty()) continue;
      const center = box.getCenter(new THREE.Vector3());
      body.position.set(-center.x, -box.min.y, -center.z);
      body.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      this.templates.set(child.name, template);
    }
  }

  public isLoaded(): boolean {
    return this.state === 'loaded';
  }

  /**
   * Object3D-only clone of `rootName` (geometry / materials shared with the template), base at
   * y = 0, centred on x/z, scale 1. Null when not loaded or the root does not exist.
   */
  public createStation(rootName: string): THREE.Object3D | null {
    if (this.state !== 'loaded') return null;
    const template = this.templates.get(rootName);
    if (!template) return null;
    const clone = template.clone(true);
    clone.name = `k34_equipment_${rootName}`;
    clone.userData.k34EquipmentClone = rootName;
    return clone;
  }

  /** Station body height (top above the base) of a loaded root, for placing toppers. */
  public getStationHeight(rootName: string): number | null {
    const template = this.templates.get(rootName);
    if (!template) return null;
    const box = new THREE.Box3().setFromObject(template);
    return box.isEmpty() ? null : box.max.y - box.min.y;
  }

  public getStatus(): Kitchen34EquipmentLoaderStatus {
    return { state: this.state, rootNames: [...this.templates.keys()], error: this.error };
  }

  /** Releases the loaded originals (shared by every clone) once; later calls are no-ops. */
  public dispose(): void {
    if (this.state === 'disposed') return;
    this.state = 'disposed';
    for (const scene of this.loadedScenes) disposeSubtree(scene);
    this.loadedScenes.length = 0;
    this.templates.clear();
  }
}
