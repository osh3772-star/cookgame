/**
 * Shared loader and registry for the 25 Blender GLBs delivered on 2026-11-21
 * (`public/assets/astra/*.glb`).
 *
 * Single source of truth: `handoff/fubuki/oc2-glb-manifest-2026-11-21_v2.json`.
 * `OC2_GLB25_MANIFEST` is derived from that JSON at module load, so the entry
 * data exists in exactly one hand-edited place — edit the JSON, never this file.
 *
 * Headless-safe: returns `null` in Node/Vitest runtimes without `window`/`document`/`fetch` so
 * procedural fallbacks remain intact and tests emit no network noise.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glb25ManifestJson from '../../../handoff/fubuki/oc2-glb-manifest-2026-11-21_v2.json';

export interface Oc2Glb25EntrySpec {
  readonly glbName: string;
  readonly mapId: string;
  readonly courseId: string;
  readonly fileSizeBytes: number;
  readonly md5: string;
  readonly sha256: string;
  readonly url: string;
}

/** The `entries[]` fields of the v2 manifest JSON that the loader consumes. */
interface Oc2Glb25ManifestJsonEntry {
  readonly glb_name: string;
  readonly map_id: string;
  readonly course_id: string;
  readonly file_size_bytes: number;
  readonly pc_md5: string;
  readonly sha256: string;
}

export const OC2_GLB25_MANIFEST: readonly Oc2Glb25EntrySpec[] = (
  glb25ManifestJson.entries as readonly Oc2Glb25ManifestJsonEntry[]
).map((entry) => ({
  glbName: entry.glb_name,
  mapId: entry.map_id,
  courseId: entry.course_id,
  fileSizeBytes: entry.file_size_bytes,
  md5: entry.pc_md5,
  sha256: entry.sha256,
  url: `/assets/astra/${entry.glb_name}`
}));

/** Confirmed engineering decisions for the 7 items flagged for coordinator review. */
export const OC2_GLB25_DECISIONS = {
  story26TurntableScale: 1.0,
  story51PlankLanesScale: 1.0,
  horde12OvenScale: 1.0,
  story52BurnerHousingScale: 0.8,
  story41CurbRoadBoundaryX: 2.1,
  story41CurbZPositions: [-9, -6, -3, 0, 3, 6, 9] as readonly number[],
  story22RoofVentParentGroup: 'Story22ExternalBackground',
  story22RoofVentPosition: [6.8, 0.2, -3.6] as readonly [number, number, number],
  story43MossWallParentGroup: 'Story43MossPerimeterWalls',
  story43MossWallPositions: [
    [-4.2, 0, -3.45],
    [4.2, 0, -3.45]
  ] as readonly (readonly [number, number, number])[],
  surf34BoardwalkParentGroup: 'surf34_boardwalk_trim_group',
  surf34BoardwalkXPositions: [-3.87, -1.29, 1.29, 3.87] as readonly number[],
  story16WrapperRootName: 'S16_AirborneStudy'
} as const;

export interface LoadedOc2Glb25Asset {
  readonly glbName: string;
  readonly url: string;
  readonly scene: THREE.Group;
  /** Returns a fresh clone (geometry/materials remain shared with `scene`). */
  create(): THREE.Group | null;
  /** Releases the cached template's geometries, materials, and textures once. */
  dispose(): void;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
  'envMap'
] as const;

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) toRemove.push(node);
  });
  for (const node of toRemove) node.removeFromParent();
}

export function disposeOc2GlbSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      materials.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const key of MATERIAL_TEXTURE_KEYS) {
        const tex = record[key];
        if (tex && typeof tex === 'object' && (tex as THREE.Texture).isTexture) {
          textures.add(tex as THREE.Texture);
        }
      }
    }
  });
  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

function canLoadInRuntime(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

export function getOc2Glb25Url(glbName: string): string {
  const entry = OC2_GLB25_MANIFEST.find((item) => item.glbName === glbName);
  return entry?.url ?? `/assets/astra/${glbName}`;
}

export async function loadOc2Glb25Asset(glbName: string): Promise<LoadedOc2Glb25Asset | null> {
  if (!canLoadInRuntime()) return null;
  const url = getOc2Glb25Url(glbName);
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    const scene = gltf.scene;
    stripCamerasAndLights(scene);
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    let disposed = false;
    return {
      glbName,
      url,
      scene,
      create(): THREE.Group | null {
        if (disposed) return null;
        const clone = scene.clone(true);
        clone.name = `oc2_glb25_${glbName.replace(/\.glb$/, '')}`;
        return clone;
      },
      dispose(): void {
        if (disposed) return;
        disposed = true;
        disposeOc2GlbSubtree(scene);
        scene.clear();
      }
    };
  } catch {
    return null;
  }
}
