// Story 2-2 sky gondola GLB asset loader.
// Loads `/assets/astra/story22-sky-gondolas-v1.glb` and validates/extracts
// the three contract roots (`S22_ServeDeck`, `S22_PrepDeck`, `S22_CookDeck`)
// without scene cameras/lights or extra axis rotations.
//
// Uses Story15GondolaAsset's processing pattern: zero root presentation
// translation, preserve authored rotation/scale/children, discard cameras/
// lights/preview background, idempotent dispose.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY22_SKY_GLB_URL = '/assets/astra/story22-sky-gondolas-v1.glb';

export const STORY22_SKY_NODE_NAMES = {
  serveDeck: 'S22_ServeDeck',
  prepDeck: 'S22_PrepDeck',
  cookDeck: 'S22_CookDeck',
} as const;

export interface LoadedStory22SkyAsset {
  readonly serveDeck: THREE.Object3D;
  readonly prepDeck: THREE.Object3D;
  readonly cookDeck: THREE.Object3D;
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

function disposeStory22GlbObjects(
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
 * Asynchronously loads `/assets/astra/story22-sky-gondolas-v1.glb` and validates/extracts all
 * three contract roots (`S22_ServeDeck`, `S22_PrepDeck`, `S22_CookDeck`) without adding scene
 * cameras or lights or applying extra axis rotations. Reuses Story15GondolaAsset's pattern:
 * presentation translation zeroed, authored rotation/scale/children preserved.
 */
export async function loadStory22SkyAsset(
  url = STORY22_SKY_GLB_URL
): Promise<LoadedStory22SkyAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  gltf.scene.updateMatrixWorld(true);

  const serveDeck = gltf.scene.getObjectByName(STORY22_SKY_NODE_NAMES.serveDeck);
  const prepDeck = gltf.scene.getObjectByName(STORY22_SKY_NODE_NAMES.prepDeck);
  const cookDeck = gltf.scene.getObjectByName(STORY22_SKY_NODE_NAMES.cookDeck);

  const missingNames: string[] = [];
  if (!serveDeck) missingNames.push(STORY22_SKY_NODE_NAMES.serveDeck);
  if (!prepDeck) missingNames.push(STORY22_SKY_NODE_NAMES.prepDeck);
  if (!cookDeck) missingNames.push(STORY22_SKY_NODE_NAMES.cookDeck);

  if (missingNames.length > 0 || !serveDeck || !prepDeck || !cookDeck) {
    disposeStory22GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Incomplete Story 2-2 GLB (${url}): missing ${missingNames.join(', ')}`);
  }

  const roots: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D] = [
    serveDeck,
    prepDeck,
    cookDeck,
  ];
  if (
    roots.some((r, idx) =>
      isDescendantOfAny(r, roots.filter((_, otherIdx) => otherIdx !== idx))
    )
  ) {
    disposeStory22GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Invalid Story 2-2 GLB hierarchy (${url}): contract roots must be disjoint`);
  }

  const worldMatrices = roots.map((r) => r.matrixWorld.clone());
  const meshCounts = roots.map((r, idx) => prepareExtractedRoot(r, worldMatrices[idx]));

  const keptResources = collectSubtreeResources(roots);
  disposeStory22GlbObjects([gltf.scene], keptResources);
  gltf.scene.clear();

  if (meshCounts.some((count) => count === 0)) {
    disposeStory22GlbObjects(roots);
    throw new Error(`Invalid Story 2-2 GLB (${url}): empty mesh root detected`);
  }

  let disposed = false;
  return {
    serveDeck,
    prepDeck,
    cookDeck,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const root of roots) {
        root.removeFromParent();
      }
      disposeStory22GlbObjects(roots);
    },
  };
}
