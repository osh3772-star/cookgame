// Story 4-5 "NEGI SUSHI" neon sign GLB asset loader.
// Loads `/assets/astra/story45-sushi-neon-v02.glb` (Fubuki export-qa v02, bytes unchanged,
// sha256 12cb6921fd9be6e212f14af6429499d018616bc00efe6c97b33175ab111227ac, 170084 bytes) and
// extracts the single contract root `S45_NejiSushi_Neon` (12 meshes: 9 glyphs + housing, inset
// face, inset rim; 7400 triangles; no UV/textures; emissive cyan via KHR_materials_emissive_strength).
// v02 has the same geometry hash as v01 (0c77762e…), so Fubuki's v01 placement check
// (`placement_verification.json`) applies unchanged. v01 is reference only and is not shipped.
// Reuses Story12WatersideLanternAssetLoader's cache/clone/dispose pattern.
//
// Authored frame (glTF / Three.js): origin at the bottom-back centre of the sign, width X ±1.175,
// height Y 0..0.385 (housing), front (glyphs) toward +Z, depth ≈0.176. The caller places one clone
// per wall with a yaw only; no extra axis rotation, centring or scaling here.
//
// Usage:
//   - create() returns a fresh clone tree that shares geometry/material with the cached root, so
//     the caller must remove every instance before calling dispose().
//   - Cameras/lights are stripped if a future export adds them.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY45_NEON_SIGN_GLB_URL = '/assets/astra/story45-sushi-neon-v02.glb';

export const STORY45_NEON_SIGN_ROOT_NAME = 'S45_NejiSushi_Neon';

/** Mesh count of the delivered v02 root (Fubuki verification: 12 shared mesh datas). */
export const STORY45_NEON_SIGN_EXPECTED_MESH_COUNT = 12;

export interface Story45NeonSignAsset {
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
    // Wall-mounted emissive sign above head height: no floor shadow from the tubes, but it may
    // still receive the room's shadows on its enamel housing.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
  });
  return meshCount;
}

/**
 * Asynchronously loads the Story 4-5 neon sign GLB and validates/extracts the
 * `S45_NejiSushi_Neon` contract root without adding scene cameras/lights or applying extra axis
 * rotations. Authored root transform and children are preserved.
 */
export async function loadStory45NeonSignAsset(
  url: string = STORY45_NEON_SIGN_GLB_URL
): Promise<Story45NeonSignAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY45_NEON_SIGN_ROOT_NAME);
  if (!authoredRoot) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 4-5 neon sign (${STORY45_NEON_SIGN_GLB_URL}): ` +
        `missing ${STORY45_NEON_SIGN_ROOT_NAME}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  if (meshCount === 0) {
    disposeSubtreeResources([gltf.scene, authoredRoot]);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 4-5 neon sign (${STORY45_NEON_SIGN_GLB_URL}): ` +
        `empty ${STORY45_NEON_SIGN_ROOT_NAME}`
    );
  }
  if (meshCount !== STORY45_NEON_SIGN_EXPECTED_MESH_COUNT) {
    // Still usable; flag a re-export that changed the part count so QA can compare.
    console.warn(
      `[Story45NeonSignAssetLoader] ${STORY45_NEON_SIGN_ROOT_NAME} has ${meshCount} meshes ` +
        `(expected ${STORY45_NEON_SIGN_EXPECTED_MESH_COUNT}).`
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
      group.name = `${STORY45_NEON_SIGN_ROOT_NAME}_instance`;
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
