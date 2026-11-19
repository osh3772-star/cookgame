// Story 1-2 waterside wooden lantern GLB asset loader.
// Loads `/assets/astra/story12-waterside-lantern-v01.glb` and extracts the single contract root
// `S12_WatersideLantern` (19 meshes, centered origin, authored bounds 0.213 x 0.295 x 0.213).
// Reuses Story31CastleAssetLoader's cache/clone/dispose pattern.
//
// Usage:
//   - The two existing Story12KitchenVisual warm lantern boxes stay visible until this asset
//     loads; on success the caller hides them and places two clones at the authored spots
//     [3.62, 1.15, -2.35] and [-3.62, 1.15, 2.05]. On failure the procedural boxes remain.
//   - create() returns a fresh clone tree that shares geometry/material with the cache root,
//     so the caller must remove every instance before calling dispose().
//   - No extra axis rotation, no arbitrary center/scale adjustment (model is world X/Y/Z aligned,
//     origin at the lantern center). Cameras/lights are stripped if a future export adds them.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY12_WATERSIDE_LANTERN_GLB_URL =
  '/assets/astra/story12-waterside-lantern-v01.glb';

export const STORY12_WATERSIDE_LANTERN_ROOT_NAME = 'S12_WatersideLantern';

export interface Story12WatersideLanternAsset {
  /** Fresh clone of the contract root, or null after dispose(). */
  create(): THREE.Group | null;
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
  'envMap',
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

function disposeSubtreeResources(
  roots: readonly THREE.Object3D[],
  exclude?: SubtreeResourceSet
): void {
  const owned = collectSubtreeResources(roots);
  for (const tex of owned.textures) {
    if (!exclude?.textures.has(tex)) tex.dispose();
  }
  for (const mat of owned.materials) {
    if (!exclude?.materials.has(mat)) mat.dispose();
  }
  for (const geo of owned.geometries) {
    if (!exclude?.geometries.has(geo)) geo.dispose();
  }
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

function prepareRoot(root: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  root.removeFromParent();
  worldMatrix.decompose(root.position, root.quaternion, root.scale);
  root.updateMatrix();
  stripCamerasAndLights(root);

  let meshCount = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return meshCount;
}

/**
 * Asynchronously loads the Story 1-2 waterside lantern GLB and validates/extracts the
 * `S12_WatersideLantern` contract root without adding scene cameras/lights or applying
 * extra axis rotations. Authored root transform and children are preserved.
 */
export async function loadStory12WatersideLanternAsset(): Promise<Story12WatersideLanternAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(STORY12_WATERSIDE_LANTERN_GLB_URL);

  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY12_WATERSIDE_LANTERN_ROOT_NAME);
  if (!authoredRoot) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 1-2 waterside lantern (${STORY12_WATERSIDE_LANTERN_GLB_URL}): ` +
        `missing ${STORY12_WATERSIDE_LANTERN_ROOT_NAME}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  if (meshCount === 0) {
    disposeSubtreeResources([gltf.scene, authoredRoot]);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 1-2 waterside lantern (${STORY12_WATERSIDE_LANTERN_GLB_URL}): ` +
        `empty ${STORY12_WATERSIDE_LANTERN_ROOT_NAME}`
    );
  }

  const keptResources = collectSubtreeResources([authoredRoot]);
  disposeSubtreeResources([gltf.scene, authoredRoot], keptResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    meshCount,
    create(): THREE.Group | null {
      if (disposed) return null;
      const group = new THREE.Group();
      group.name = `${STORY12_WATERSIDE_LANTERN_ROOT_NAME}_instance`;
      group.add(authoredRoot.clone(true));
      return group;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      authoredRoot.removeFromParent();
      disposeSubtreeResources([authoredRoot]);
    },
  };
}
