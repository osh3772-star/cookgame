// Story 4-4 fixed log/rope bridge GLB asset loader (asset import v1, Fubuki Blender candidate v0.2).
// Loads `/assets/astra/story44-rope-bridge-v02.glb` (187556 bytes,
// sha256 447a7e1beb946733975e62ec52c8aad228ba0f428cdd88f62208119023169009) and extracts the
// contract root `S44_RopeBridge` (16 meshes: 12 logs, 2 hemp spines, 2 hemp lashings; no textures).
// The same bytes are also published at `/assets/sets/map-tools-v0.1/story44-rope-bridge.glb`.
//
// Authored frame: walking surface at Y=0 (logs hang below), span along X (±1.394u) and width
// along Z (±0.694u) — the 2.8 × 1.4 bridge floor rects of the course. The same root is reused
// for both fixed bridges (north/south); the caller places each clone at the rect centre with no
// extra rotation or scaling.
//
// Visual only: bridge floor rects, colliders, river hazards and bank motion are untouched.
// create() returns clones that share geometry/material with the cached root, so the caller must
// remove every instance before dispose(); dispose() releases the cached resources exactly once.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY44_ROPE_BRIDGE_GLB_URL = '/assets/astra/story44-rope-bridge-v02.glb';
export const STORY44_ROPE_BRIDGE_ROOT_NAME = 'S44_RopeBridge';

/** Mesh count of delivered S44_RopeBridge (4 hemp lashings/spines + 12 log treads). */
export const STORY44_ROPE_BRIDGE_EXPECTED_MESH_COUNT = 16;

/** Measured bounding box of S44_RopeBridge in object coordinates. */
export const STORY44_ROPE_BRIDGE_MEASURED_BOUNDS = {
  min: [-1.394, -0.232, -0.694] as const,
  max: [1.394, 0.0, 0.694] as const,
  size: [2.788, 0.232, 1.388] as const
} as const;

/**
 * DEV lift above the course floor (top Y=0) so the log tops do not z-fight the kitchen floor plane
 * drawn under the whole course. Visual only; walkability uses the bridge rects.
 */
export const STORY44_ROPE_BRIDGE_SURFACE_LIFT_DEV = 0.006;

export interface Story44RopeBridgeAsset {
  /** Fresh clone of the contract root, or null after dispose(). */
  create(): THREE.Group | null;
  /** Releases the cached root's geometry/material/texture resources exactly once. */
  dispose(): void;
  readonly meshCount: number;
  readonly disposed: boolean;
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

/**
 * Loads and validates the `S44_RopeBridge` root. Authored transforms are preserved.
 * `url`/`loader` are optional overrides (default: the v1 GLB URL and a fresh GLTFLoader).
 */
export async function loadStory44RopeBridgeAsset(
  url: string = STORY44_ROPE_BRIDGE_GLB_URL,
  loader: GLTFLoader = new GLTFLoader()
): Promise<Story44RopeBridgeAsset> {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY44_ROPE_BRIDGE_ROOT_NAME);
  if (!authoredRoot) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 4-4 rope bridge (${url}): missing ${STORY44_ROPE_BRIDGE_ROOT_NAME}`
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
  if (meshCount === 0) {
    disposeSubtreeResources([gltf.scene, authoredRoot]);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 4-4 rope bridge (${url}): empty ${STORY44_ROPE_BRIDGE_ROOT_NAME}`
    );
  }
  if (meshCount !== STORY44_ROPE_BRIDGE_EXPECTED_MESH_COUNT) {
    console.warn(
      `[Story44RopeBridgeAssetLoader] ${STORY44_ROPE_BRIDGE_ROOT_NAME} has ${meshCount} meshes ` +
        `(expected ${STORY44_ROPE_BRIDGE_EXPECTED_MESH_COUNT}).`
    );
  }

  const keptResources = collectSubtreeResources([authoredRoot]);
  disposeSubtreeResources([gltf.scene, authoredRoot], keptResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    meshCount,
    get disposed() {
      return disposed;
    },
    create(): THREE.Group | null {
      if (disposed) return null;
      const group = new THREE.Group();
      group.name = `${STORY44_ROPE_BRIDGE_ROOT_NAME}_instance`;
      group.add(authoredRoot.clone(true));
      return group;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      authoredRoot.removeFromParent();
      disposeSubtreeResources([authoredRoot]);
    }
  };
}
