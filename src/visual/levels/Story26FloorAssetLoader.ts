// Story 2-6 mine floor GLB asset loader.
// Loads `/assets/astra/story26-mine-floor-v02.glb` and extracts the single contract root
// `S26_MineFloorVisual_Only` (11.2 x 5.95 ocher floor: main 11.2 x 5.6 slab, service-ledge spur at
// z 2.8..3.15, and the x +/-0.7 cart channel). Reuses Story24MineShellAssetLoader's clone/dispose pattern.
//
// Usage:
//   - Safe load: if the GLB is missing/fails, the procedural fixed floor stays visible and play continues.
//   - Visual only: rails, turntable disc, collision and station placement stay with the existing runtime.
//   - No extra 90-degree rotation, no arbitrary center/scale adjustment (model is authored in level X/Z).
//   - Preview/light/root nodes (CAM_main/LGT_*/PREVIEW_*) are discarded.
//   - Idempotent dispose: one scene's dispose doesn't destroy the shared cache's original geometry/material.
//   - Delayed load doesn't attach after dispose; repeated course entry doesn't create renderer/RAF/timer.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY26_MINE_FLOOR_GLB_URL = '/assets/astra/story26-mine-floor-v02.glb';

export const STORY26_MINE_FLOOR_NODE_NAMES = {
  floor: 'S26_MineFloorVisual_Only',
} as const;

export interface LoadedStory26MineFloorAsset {
  readonly floor: THREE.Object3D;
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

function disposeStory26MineFloorGlbObjects(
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
 * Asynchronously loads `/assets/astra/story26-mine-floor-v02.glb` and validates/extracts the single
 * contract root `S26_MineFloorVisual_Only` without adding scene cameras/lights or applying extra axis
 * rotations. The model is authored in level world X/Z with its top surface at Y0, so the caller only
 * positions it at the fixed floor height. The returned root is a clone, so the shared cache keeps the
 * original geometry/material/texture for later reuse.
 */
export async function loadStory26MineFloorAsset(): Promise<LoadedStory26MineFloorAsset> {
  const loader = new GLTFLoader();
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>;
  try {
    gltf = await loader.loadAsync(STORY26_MINE_FLOOR_GLB_URL);
  } catch (error) {
    loadStatus = false;
    loadError = error instanceof Error ? error.message : String(error);
    throw error;
  }

  gltf.scene.updateMatrixWorld(true);

  const floor = gltf.scene.getObjectByName(STORY26_MINE_FLOOR_NODE_NAMES.floor);

  if (!floor) {
    loadStatus = false;
    loadError = `Incomplete Story 2-6 mine floor GLB (${STORY26_MINE_FLOOR_GLB_URL}): missing S26_MineFloorVisual_Only`;
    disposeStory26MineFloorGlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(loadError);
  }

  const worldMatrix = floor.matrixWorld.clone();
  const meshCount = prepareExtractedRoot(floor, worldMatrix);

  if (meshCount === 0) {
    loadStatus = false;
    loadError = `Invalid Story 2-6 mine floor GLB (${STORY26_MINE_FLOOR_GLB_URL}): empty mesh root`;
    disposeStory26MineFloorGlbObjects([floor]);
    throw new Error(loadError);
  }

  const clone = floor.clone();
  const keptResources = collectSubtreeResources([floor]);
  disposeStory26MineFloorGlbObjects([gltf.scene, floor], keptResources);
  gltf.scene.clear();

  loadStatus = true;
  loadError = null;

  let disposed = false;
  return {
    floor: clone,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      clone.removeFromParent();
      disposeStory26MineFloorGlbObjects([clone]);
    },
  };
}

export function getStory26MineFloorLoadStatus(): boolean {
  return loadStatus;
}

export function getStory26MineFloorLoadError(): string | null {
  return loadError;
}
