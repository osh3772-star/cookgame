// Story 3-5 river raft visual asset. Loads `/assets/astra/story35-bamboo-rafts-v1.glb`
// and exposes two 6.3 x 3.5 DEV shells with deck top Y=0, no equipment.
// Presentation translations are removed; authored rotation/scale/children are preserved.
//
// Contract mirrors the earlier raft asset extraction: GLTFLoader -> validate roots -> extract
// (zero display translation, preserve authored rotation/scale/children, no extra
// 90-degree rotation) -> dispose idempotent.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY35_RAFT_GLB_URL = '/assets/astra/s35-raft-deck-seam-v01.glb';
export const STORY35_RAFT_FALLBACK_GLB_URL = '/assets/astra/story35-bamboo-rafts-v1.glb';

export const STORY35_RAFT_NODE_NAMES = {
  prepRaft: 'S35_PrepRaft',
  fryerRaft: 'S35_FryerRaft',
} as const;

export interface Story35RaftAsset {
  readonly prepRaft: THREE.Object3D;
  readonly fryerRaft: THREE.Object3D;
  dispose(): void;
}

export interface Story35RaftGlbLoadError {
  message: string;
  stack?: string;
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

function stripCamerasAndLights(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) toRemove.push(node);
  });
  for (const node of toRemove) node.removeFromParent();
}

function isDescendantOfAny(candidate: THREE.Object3D, others: readonly THREE.Object3D[]): boolean {
  let cur = candidate.parent;
  while (cur) {
    if (others.includes(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

function prepareExtractedRoot(node: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  node.removeFromParent();
  worldMatrix.decompose(node.position, node.quaternion, node.scale);
  // The GLB preview spaces the rafts apart. The game owns the actual translations.
  node.position.set(0, 0, 0);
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

export async function loadStory35RaftAsset(
  url = STORY35_RAFT_GLB_URL
): Promise<Story35RaftAsset> {
  const loader = new GLTFLoader();
  let gltf;
  try {
    gltf = await loader.loadAsync(url);
  } catch (primaryErr) {
    if (url !== STORY35_RAFT_GLB_URL) throw primaryErr;
    gltf = await loader.loadAsync(STORY35_RAFT_FALLBACK_GLB_URL);
  }

  gltf.scene.updateMatrixWorld(true);

  const prepRaft = gltf.scene.getObjectByName(STORY35_RAFT_NODE_NAMES.prepRaft);
  const fryerRaft = gltf.scene.getObjectByName(STORY35_RAFT_NODE_NAMES.fryerRaft);

  const missingNames: string[] = [];
  if (!prepRaft) missingNames.push(STORY35_RAFT_NODE_NAMES.prepRaft);
  if (!fryerRaft) missingNames.push(STORY35_RAFT_NODE_NAMES.fryerRaft);

  if (missingNames.length > 0 || !prepRaft || !fryerRaft) {
    disposeStory21GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Incomplete Story 3-5 GLB (${url}): missing ${missingNames.join(', ')}`);
  }

  const roots: readonly [THREE.Object3D, THREE.Object3D] = [prepRaft, fryerRaft];
  if (
    roots.some((r, idx) =>
      isDescendantOfAny(r, roots.filter((_, otherIdx) => otherIdx !== idx))
    )
  ) {
    disposeStory21GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Invalid Story 3-5 GLB hierarchy (${url}): contract roots must be disjoint`);
  }

  const worldMatrices = roots.map((r) => r.matrixWorld.clone());
  const meshCounts = roots.map((r, idx) => prepareExtractedRoot(r, worldMatrices[idx]));

  const keptResources = collectSubtreeResources(roots);
  disposeStory21GlbObjects([gltf.scene], keptResources);
  gltf.scene.clear();

  if (meshCounts.some((count) => count === 0)) {
    disposeStory21GlbObjects(roots);
    throw new Error(`Invalid Story 3-5 GLB (${url}): empty mesh root detected`);
  }

  let disposed = false;
  return {
    prepRaft,
    fryerRaft,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const root of roots) root.removeFromParent();
      disposeStory21GlbObjects(roots);
    },
  };
}

function disposeStory21GlbObjects(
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

