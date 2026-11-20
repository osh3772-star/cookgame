// Story 4-1 traffic signal GLB asset loader (asset import v1, Fubuki Blender candidate).
// Loads `/assets/astra/story41-traffic-signal.glb` (126608 bytes,
// sha256 b8263d24950c5fb110b96f7cbc7f3f27be95683504a155287cac915ce5d490d5) and extracts the
// contract root `S41_TrafficSignal` (18 meshes, no textures). Lens nodes: `S41_Lens_red`,
// `S41_Lens_amber`, `S41_Lens_green`.
//
// Authored frame: foot centre on the floor (Y=0), front (lenses) toward +Z, top Y≈1.8825u.
// The caller places one instance per signal with position/yaw only (no extra axis rotation,
// centring or scaling here). Visual only: collision boxes and signal logic are untouched.
//
// Usage:
//   - create() returns a fresh clone tree sharing geometry/material with the cached root, EXCEPT
//     the three lens materials, which are cloned per instance so two signals can show different
//     aspects. Those per-instance lens materials belong to the caller (dispose them with the
//     instance); dispose() releases only the cached root's resources, exactly once.
//   - Cameras/lights are stripped if a future export adds them.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY41_TRAFFIC_SIGNAL_GLB_URL = '/assets/astra/story41-traffic-signal.glb';
export const STORY41_TRAFFIC_SIGNAL_ROOT_NAME = 'S41_TrafficSignal';
export const STORY41_TRAFFIC_SIGNAL_EXPECTED_MESH_COUNT = 18;

export type Story41SignalLensAspect = 'red' | 'amber' | 'green';

export const STORY41_TRAFFIC_SIGNAL_LENS_NODES: Readonly<Record<Story41SignalLensAspect, string>> = {
  red: 'S41_Lens_red',
  amber: 'S41_Lens_amber',
  green: 'S41_Lens_green'
};

export interface Story41TrafficSignalInstance {
  readonly root: THREE.Group;
  /** Per-instance lens materials (emissive = lens colour); owned by the caller. */
  readonly lenses: Readonly<Record<Story41SignalLensAspect, THREE.MeshStandardMaterial>>;
}

export interface Story41TrafficSignalAsset {
  /** Fresh instance with independent lens materials, or null after dispose(). */
  create(): Story41TrafficSignalInstance | null;
  /** Releases the cached root's geometry/material/texture resources exactly once. */
  dispose(): void;
  readonly meshCount: number;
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

interface SubtreeResourceSet {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

function collectSubtreeResources(roots: readonly THREE.Object3D[]): SubtreeResourceSet {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  for (const root of roots) {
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
  }
  return { geometries, materials, textures };
}

function disposeSubtreeResources(roots: readonly THREE.Object3D[], exclude?: SubtreeResourceSet): void {
  const owned = collectSubtreeResources(roots);
  for (const tex of owned.textures) if (!exclude?.textures.has(tex)) tex.dispose();
  for (const mat of owned.materials) if (!exclude?.materials.has(mat)) mat.dispose();
  for (const geo of owned.geometries) if (!exclude?.geometries.has(geo)) geo.dispose();
}

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) toRemove.push(node);
  });
  for (const node of toRemove) node.removeFromParent();
}

function lensMesh(root: THREE.Object3D, aspect: Story41SignalLensAspect): THREE.Mesh | null {
  const node = root.getObjectByName(STORY41_TRAFFIC_SIGNAL_LENS_NODES[aspect]) as THREE.Mesh | undefined;
  if (!node?.isMesh || Array.isArray(node.material)) return null;
  const material = node.material as THREE.MeshStandardMaterial;
  return material?.isMeshStandardMaterial ? node : null;
}

/**
 * Asynchronously loads the Story 4-1 traffic signal GLB and validates the `S41_TrafficSignal`
 * root and its three standard-material lens meshes. Authored transforms are preserved.
 */
export async function loadStory41TrafficSignalAsset(): Promise<Story41TrafficSignalAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(STORY41_TRAFFIC_SIGNAL_GLB_URL);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY41_TRAFFIC_SIGNAL_ROOT_NAME);
  if (!authoredRoot) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 4-1 traffic signal (${STORY41_TRAFFIC_SIGNAL_GLB_URL}): missing ${STORY41_TRAFFIC_SIGNAL_ROOT_NAME}`
    );
  }
  const missingLens = (['red', 'amber', 'green'] as const).filter((aspect) => !lensMesh(authoredRoot, aspect));
  if (missingLens.length > 0) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 4-1 traffic signal (${STORY41_TRAFFIC_SIGNAL_GLB_URL}): ` +
        `missing lens ${missingLens.map((a) => STORY41_TRAFFIC_SIGNAL_LENS_NODES[a]).join(', ')}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  authoredRoot.removeFromParent();
  worldMatrix.decompose(authoredRoot.position, authoredRoot.quaternion, authoredRoot.scale);
  authoredRoot.updateMatrix();
  stripCamerasAndLights(authoredRoot);
  let meshCount = 0;
  authoredRoot.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  if (meshCount !== STORY41_TRAFFIC_SIGNAL_EXPECTED_MESH_COUNT) {
    console.warn(
      `[Story41TrafficSignalAssetLoader] ${STORY41_TRAFFIC_SIGNAL_ROOT_NAME} has ${meshCount} meshes ` +
        `(expected ${STORY41_TRAFFIC_SIGNAL_EXPECTED_MESH_COUNT}).`
    );
  }

  const keptResources = collectSubtreeResources([authoredRoot]);
  disposeSubtreeResources([gltf.scene, authoredRoot], keptResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    meshCount,
    create(): Story41TrafficSignalInstance | null {
      if (disposed) return null;
      const root = new THREE.Group();
      root.name = `${STORY41_TRAFFIC_SIGNAL_ROOT_NAME}_instance`;
      const clone = authoredRoot.clone(true);
      root.add(clone);
      const lenses = {} as Record<Story41SignalLensAspect, THREE.MeshStandardMaterial>;
      for (const aspect of ['red', 'amber', 'green'] as const) {
        const mesh = lensMesh(clone, aspect)!;
        const own = (mesh.material as THREE.MeshStandardMaterial).clone();
        own.name = `${own.name}_instance`;
        // The authored emissive is near-black; drive the lit state from the lens colour so the
        // existing emissiveIntensity control (lit / unlit) applies unchanged.
        own.emissive.copy(own.color);
        own.emissiveIntensity = 0.02;
        mesh.material = own;
        lenses[aspect] = own;
      }
      return { root, lenses };
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      authoredRoot.removeFromParent();
      disposeSubtreeResources([authoredRoot]);
    }
  };
}
