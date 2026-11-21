import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY15_GONDOLA_GLB_URL = '/assets/astra/story15-gondola-v1.glb';

export const STORY15_GONDOLA_NODE_NAMES = {
  mainDeck: 'S15_MainDeck',
  servingDeck: 'S15_ServingDeck',
  prepBench: 'S15_PrepBench',
} as const;

export interface LoadedStory15GondolaAsset {
  readonly mainDeck: THREE.Object3D;
  readonly servingDeck: THREE.Object3D;
  readonly prepBench: THREE.Object3D;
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

/**
 * Disposes GPU geometries, materials, and textures owned by `roots`, deduplicating shared entries
 * and skipping any resources in `exclude` so unrelated scenes/libraries stay untouched.
 */
export function disposeStory15GlbObjects(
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
 * Asynchronously loads `/assets/astra/story15-gondola-v1.glb` and validates/extracts all three
 * contract roots (`S15_MainDeck`, `S15_ServingDeck`, `S15_PrepBench`) without adding scene cameras
 * or lights or applying extra axis rotations. Releases incomplete or unused glTF resources cleanly.
 */
export async function loadStory15GondolaAsset(
  url = STORY15_GONDOLA_GLB_URL
): Promise<LoadedStory15GondolaAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  gltf.scene.updateMatrixWorld(true);

  const mainDeck = gltf.scene.getObjectByName(STORY15_GONDOLA_NODE_NAMES.mainDeck);
  const servingDeck = gltf.scene.getObjectByName(STORY15_GONDOLA_NODE_NAMES.servingDeck);
  const prepBench = gltf.scene.getObjectByName(STORY15_GONDOLA_NODE_NAMES.prepBench);

  const missingNames: string[] = [];
  if (!mainDeck) missingNames.push(STORY15_GONDOLA_NODE_NAMES.mainDeck);
  if (!servingDeck) missingNames.push(STORY15_GONDOLA_NODE_NAMES.servingDeck);
  if (!prepBench) missingNames.push(STORY15_GONDOLA_NODE_NAMES.prepBench);

  if (missingNames.length > 0 || !mainDeck || !servingDeck || !prepBench) {
    disposeStory15GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Incomplete Story 1-5 GLB (${url}): missing ${missingNames.join(', ')}`);
  }

  const roots: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D] = [
    mainDeck,
    servingDeck,
    prepBench,
  ];
  if (
    roots.some((r, idx) =>
      isDescendantOfAny(
        r,
        roots.filter((_, otherIdx) => otherIdx !== idx)
      )
    )
  ) {
    disposeStory15GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Invalid Story 1-5 GLB hierarchy (${url}): contract roots must be disjoint`);
  }

  const worldMatrices = roots.map((r) => r.matrixWorld.clone());
  const meshCounts = roots.map((r, idx) => prepareExtractedRoot(r, worldMatrices[idx]));

  const keptResources = collectSubtreeResources(roots);
  disposeStory15GlbObjects([gltf.scene], keptResources);
  gltf.scene.clear();

  if (meshCounts.some((count) => count === 0)) {
    disposeStory15GlbObjects(roots);
    throw new Error(`Invalid Story 1-5 GLB (${url}): empty mesh root detected`);
  }

  let disposed = false;
  return {
    mainDeck,
    servingDeck,
    prepBench,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const root of roots) {
        root.removeFromParent();
      }
      disposeStory15GlbObjects(roots);
    },
  };
}
