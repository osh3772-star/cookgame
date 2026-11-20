import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY44_ROPE_BRIDGE_GLB_URL = '/assets/sets/map-tools-v0.1/story44-rope-bridge.glb';

export const STORY44_ROPE_BRIDGE_ROOT_NAME = 'S44_RopeBridge';

/** Mesh count of delivered S44_RopeBridge (4 hemp lashings/spines + 12 log treads). */
export const STORY44_ROPE_BRIDGE_EXPECTED_MESH_COUNT = 16;

/** Measured bounding box of S44_RopeBridge in object coordinates. */
export const STORY44_ROPE_BRIDGE_MEASURED_BOUNDS = {
  min: [-1.394, -0.232, -0.694] as const,
  max: [1.394, 0.0, 0.694] as const,
  size: [2.788, 0.232, 1.388] as const
} as const;

export interface Story44RopeBridgeAsset {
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
 * Asynchronously loads Story 4-4 rope bridge GLB and validates/extracts
 * S44_RopeBridge root without throwing in headless environments if loader fails.
 */
export async function loadStory44RopeBridgeAsset(
  url = STORY44_ROPE_BRIDGE_GLB_URL,
  loader = new GLTFLoader()
): Promise<Story44RopeBridgeAsset> {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY44_ROPE_BRIDGE_ROOT_NAME);
  if (!authoredRoot) {
    throw new Error(
      `Incomplete Story 4-4 rope bridge (${url}): missing ${STORY44_ROPE_BRIDGE_ROOT_NAME}`
    );
  }

  const cachedRoot = new THREE.Group();
  cachedRoot.name = `${STORY44_ROPE_BRIDGE_ROOT_NAME}_master`;

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  cachedRoot.add(authoredRoot);

  if (meshCount === 0) {
    throw new Error(`Invalid Story 4-4 rope bridge (${url}): empty ${STORY44_ROPE_BRIDGE_ROOT_NAME}`);
  }

  let disposed = false;
  return {
    meshCount,
    create(): THREE.Group | null {
      if (disposed) return null;
      const clone = authoredRoot.clone(true) as THREE.Group;
      clone.name = `${STORY44_ROPE_BRIDGE_ROOT_NAME}_instance`;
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
