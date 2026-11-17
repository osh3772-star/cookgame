// Story 2-4 mine shell GLB asset loader.
// Loads `/assets/astra/story24-mine-shell-v1.glb` and extracts the single contract root
// `S24_MineEnvironment` (left x=-2.8, right x=2.8, each 3.5x6.3; bridge (0,2.8) 2.1x0.7;
// floor Y0). Reuses Story22SkyAssetLoader's cache/clone/dispose pattern.
//
// Usage:
//   - Safe load: if GLB missing/fails, existing procedural visual stays visible and doesn't block play.
//   - On success, only the real root is used; procedural duplicate meshes are hidden or separated.
//   - No extra 90-degree rotation, no arbitrary center/scale adjustment (model is world X/Z aligned).
//   - Preview/light/root nodes (CAM_main/LGT_*/PREVIEW_*) are discarded.
//   - Idempotent dispose: one scene's dispose doesn't destroy shared cache's original geometry/material.
//   - Delayed load doesn't attach after dispose; repeated course entry doesn't create renderer/RAF/timer.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY24_MINE_SHELL_GLB_URL = '/assets/astra/story24-mine-shell-v1.glb';

export const STORY24_MINE_SHELL_NODE_NAMES = {
  environment: 'S24_MineEnvironment',
} as const;

export interface LoadedStory24MineShellAsset {
  readonly environment: THREE.Object3D;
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

function disposeStory24MineShellGlbObjects(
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

function isDescendantOfAny(candidate: THREE.Object3D, others: readonly THREE.Object3D[]): boolean {
  let cur = candidate.parent;
  while (cur) {
    if (others.includes(cur)) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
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
 * Asynchronously loads `/assets/astra/story24-mine-shell-v1.glb` and validates/extracts the
 * single contract root `S24_MineEnvironment` without adding scene cameras/lights or applying
 * extra axis rotations. Reuses Story22SkyAssetLoader's pattern: presentation translation
 * zeroed, authored rotation/scale/children preserved. The returned root is a clone, so the
 * shared cache keeps the original geometry/material for later reuse.
 */
export async function loadStory24MineShellAsset(): Promise<LoadedStory24MineShellAsset> {
  const loader = new GLTFLoader();
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>;
  try {
    gltf = await loader.loadAsync(STORY24_MINE_SHELL_GLB_URL);
  } catch (error) {
    loadStatus = false;
    loadError = error instanceof Error ? error.message : String(error);
    throw error;
  }

  gltf.scene.updateMatrixWorld(true);

  const environment = gltf.scene.getObjectByName(STORY24_MINE_SHELL_NODE_NAMES.environment);

  if (!environment) {
    loadStatus = false;
    loadError = `Incomplete Story 2-4 mine shell GLB (${STORY24_MINE_SHELL_GLB_URL}): missing S24_MineEnvironment`;
    disposeStory24MineShellGlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(loadError);
  }

  const worldMatrix = environment.matrixWorld.clone();
  const meshCount = prepareExtractedRoot(environment, worldMatrix);

  if (meshCount === 0) {
    loadStatus = false;
    loadError = `Invalid Story 2-4 mine shell GLB (${STORY24_MINE_SHELL_GLB_URL}): empty mesh root`;
    disposeStory24MineShellGlbObjects([environment]);
    throw new Error(loadError);
  }

  const clone = environment.clone();
  const keptResources = collectSubtreeResources([environment]);
  disposeStory24MineShellGlbObjects([gltf.scene, environment], keptResources);
  gltf.scene.clear();

  loadStatus = true;
  loadError = null;

  let disposed = false;
    environment: clone,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      clone.removeFromParent();
      disposeStory24MineShellGlbObjects([clone]);
    },
  };
}

export function getGlbLoadStatus(): boolean {
  return loadStatus;
}

export function getGlbLoadError(): string | null {
  return loadError;
}
