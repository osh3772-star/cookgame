// Story 2-3 shuttle basket skin GLB asset loader.
// Loads `/assets/astra/story23-shuttle-basket-skin-v02.glb` and extracts the single contract root
// `S23_ShuttleBasket_Skin` (4.1 x 0.6 x 2.7 ring: wicker body, two weaves, rope, bamboo rim).
// Reuses Story24MineShellAssetLoader's clone/dispose pattern.
//
// Usage:
//   - Safe load: if the GLB is missing/fails, the procedural basket shell stays visible and play continues.
//   - On success, only the skin root is attached; the procedural shell/railing/post fallback is hidden by the caller.
//   - No extra 90-degree rotation, no arbitrary center/scale adjustment (model is authored around the shuttle origin).
//   - Preview/light/root nodes (CAM_main/LGT_*/PREVIEW_*) are discarded.
//   - Idempotent dispose: one scene's dispose doesn't destroy the shared cache's original geometry/material.
//   - Delayed load doesn't attach after dispose; repeated course entry doesn't create renderer/RAF/timer.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY23_SHUTTLE_BASKET_GLB_URL = '/assets/astra/story23-shuttle-basket-skin-v02.glb';

export const STORY23_SHUTTLE_BASKET_NODE_NAMES = {
  skin: 'S23_ShuttleBasket_Skin',
} as const;

export interface LoadedStory23ShuttleBasketAsset {
  readonly skin: THREE.Object3D;
  dispose(): void;
}

let loadStatus = false;
let loadError: string | null = null;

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
      if (!mesh.isMesh) {
        return;
      }
      if (mesh.geometry) {
        geometries.add(mesh.geometry);
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) {
          continue;
        }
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

function disposeStory23ShuttleBasketGlbObjects(
  roots: readonly THREE.Object3D[],
  exclude?: SubtreeResourceSet
): void {
  const owned = collectSubtreeResources(roots);

  for (const tex of owned.textures) {
    if (!exclude?.textures.has(tex)) {
      tex.dispose();
    }
  }
  for (const mat of owned.materials) {
    if (!exclude?.materials.has(mat)) {
      mat.dispose();
    }
  }
  for (const geo of owned.geometries) {
    if (!exclude?.geometries.has(geo)) {
      geo.dispose();
    }
  }
}

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) {
      return;
    }
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) {
      toRemove.push(node);
    }
  });
  for (const node of toRemove) {
    node.removeFromParent();
  }
}

function prepareExtractedRoot(node: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  node.removeFromParent();
  worldMatrix.decompose(node.position, node.quaternion, node.scale);
  node.updateMatrix();
  stripCamerasAndLights(node);

  let meshCount = 0;
  node.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return meshCount;
}

/**
 * Asynchronously loads `/assets/astra/story23-shuttle-basket-skin-v02.glb` and validates/extracts the
 * single contract root `S23_ShuttleBasket_Skin` without adding scene cameras/lights or applying extra
 * axis rotations. Authored rotation/scale/children are preserved, so the caller can parent the result
 * straight onto the moving shuttle group. The returned root is a clone, so the shared cache keeps the
 * original geometry/material for later reuse.
 */
export async function loadStory23ShuttleBasketAsset(): Promise<LoadedStory23ShuttleBasketAsset> {
  const loader = new GLTFLoader();
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>;
  try {
    gltf = await loader.loadAsync(STORY23_SHUTTLE_BASKET_GLB_URL);
  } catch (error) {
    loadStatus = false;
    loadError = error instanceof Error ? error.message : String(error);
    throw error;
  }

  gltf.scene.updateMatrixWorld(true);

  const skin = gltf.scene.getObjectByName(STORY23_SHUTTLE_BASKET_NODE_NAMES.skin);

  if (!skin) {
    loadStatus = false;
    loadError = `Incomplete Story 2-3 shuttle basket GLB (${STORY23_SHUTTLE_BASKET_GLB_URL}): missing S23_ShuttleBasket_Skin`;
    disposeStory23ShuttleBasketGlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(loadError);
  }

  const worldMatrix = skin.matrixWorld.clone();
  const meshCount = prepareExtractedRoot(skin, worldMatrix);

  if (meshCount === 0) {
    loadStatus = false;
    loadError = `Invalid Story 2-3 shuttle basket GLB (${STORY23_SHUTTLE_BASKET_GLB_URL}): empty mesh root`;
    disposeStory23ShuttleBasketGlbObjects([skin]);
    throw new Error(loadError);
  }

  const clone = skin.clone();
  const keptResources = collectSubtreeResources([skin]);
  disposeStory23ShuttleBasketGlbObjects([gltf.scene, skin], keptResources);
  gltf.scene.clear();

  loadStatus = true;
  loadError = null;

  let disposed = false;
  return {
    skin: clone,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      clone.removeFromParent();
      disposeStory23ShuttleBasketGlbObjects([clone]);
    },
  };
}

export function getStory23ShuttleBasketLoadStatus(): boolean {
  return loadStatus;
}

export function getStory23ShuttleBasketLoadError(): string | null {
  return loadError;
}
