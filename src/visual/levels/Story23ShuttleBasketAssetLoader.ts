import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY23_SHUTTLE_BASKET_GLB_URL =
  '/assets/sets/map-tools-v0.1/story23-shuttle-basket.glb';

export const STORY23_SHUTTLE_BASKET_ROOT_NAME = 'S23_ShuttleBasket_Skin';

/** Mesh count of delivered S23_ShuttleBasket_Skin (Bamboo_Cream, Rope_Amber, Weave_Darker, Weave_Lighter, Wicker_Base). */
export const STORY23_SHUTTLE_BASKET_EXPECTED_MESH_COUNT = 5;

/** Measured bounding box of S23_ShuttleBasket_Skin in object coordinates. */
export const STORY23_SHUTTLE_BASKET_MEASURED_BOUNDS = {
  min: [-2.047, -0.308, -1.341] as const,
  max: [2.047, 0.279, 1.341] as const,
  size: [4.095, 0.587, 2.683] as const
} as const;

export interface Story23ShuttleBasketAsset {
  /** Fresh clone of the contract root, or null after dispose(). */
  create(): THREE.Group | null;
  /** Releases cached root geometry/material/texture resources exactly once. */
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

function disposeSubtreeResources(roots: readonly THREE.Object3D[]): void {
  const owned = collectSubtreeResources(roots);
  for (const tex of owned.textures) tex.dispose();
  for (const mat of owned.materials) mat.dispose();
  for (const geo of owned.geometries) geo.dispose();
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
 * Asynchronously loads Story 2-3 shuttle basket GLB and validates/extracts
 * S23_ShuttleBasket_Skin root without throwing in headless environments.
 */
export async function loadStory23ShuttleBasketAsset(
  url = STORY23_SHUTTLE_BASKET_GLB_URL,
  loader = new GLTFLoader()
): Promise<Story23ShuttleBasketAsset> {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY23_SHUTTLE_BASKET_ROOT_NAME);
  if (!authoredRoot) {
    throw new Error(
      `Incomplete Story 2-3 shuttle basket (${url}): missing ${STORY23_SHUTTLE_BASKET_ROOT_NAME}`
    );
  }

  const cachedRoot = new THREE.Group();
  cachedRoot.name = `${STORY23_SHUTTLE_BASKET_ROOT_NAME}_master`;

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  cachedRoot.add(authoredRoot);

  if (meshCount === 0) {
    throw new Error(
      `Invalid Story 2-3 shuttle basket (${url}): empty ${STORY23_SHUTTLE_BASKET_ROOT_NAME}`
    );
  }

  let disposed = false;
  return {
    meshCount,
    create(): THREE.Group | null {
      if (disposed) return null;
      const clone = authoredRoot.clone(true) as THREE.Group;
      clone.name = `${STORY23_SHUTTLE_BASKET_ROOT_NAME}_instance`;
      return clone;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      disposeSubtreeResources([cachedRoot]);
      cachedRoot.clear();
    }
  };
}
