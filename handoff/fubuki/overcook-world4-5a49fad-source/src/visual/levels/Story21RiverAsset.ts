// Story 2-1 river raft visual asset. Loads `/assets/astra/story21-river-rafts-v1.glb`
// and exposes S21_PrepRaft / S21_CookRaft roots with authored transform preserved.
//
// Contract mirrors Story15GondolaAsset: GLTFLoader -> validate roots -> extract
// (zero display translation, preserve authored rotation/scale/children, no extra
// 90-degree rotation) -> dispose idempotent.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY21_RIVER_GLB_URL = '/assets/astra/story21-river-rafts-v1.glb';

export const STORY21_RIVER_NODE_NAMES = {
  prepRaft: 'S21_PrepRaft',
  cookRaft: 'S21_CookRaft',
} as const;

export interface Story21RiverAsset {
  readonly prepRaft: THREE.Object3D;
  readonly cookRaft: THREE.Object3D;
  dispose(): void;
}

export interface Story21RiverGlbLoadError {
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

export async function loadStory21RiverAsset(
  url = STORY21_RIVER_GLB_URL
): Promise<Story21RiverAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  gltf.scene.updateMatrixWorld(true);

  const prepRaft = gltf.scene.getObjectByName(STORY21_RIVER_NODE_NAMES.prepRaft);
  const cookRaft = gltf.scene.getObjectByName(STORY21_RIVER_NODE_NAMES.cookRaft);

  const missingNames: string[] = [];
  if (!prepRaft) missingNames.push(STORY21_RIVER_NODE_NAMES.prepRaft);
  if (!cookRaft) missingNames.push(STORY21_RIVER_NODE_NAMES.cookRaft);

  if (missingNames.length > 0 || !prepRaft || !cookRaft) {
    disposeStory21GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Incomplete Story 2-1 GLB (${url}): missing ${missingNames.join(', ')}`);
  }

  const roots: readonly [THREE.Object3D, THREE.Object3D] = [prepRaft, cookRaft];
  if (
    roots.some((r, idx) =>
      isDescendantOfAny(r, roots.filter((_, otherIdx) => otherIdx !== idx))
    )
  ) {
    disposeStory21GlbObjects([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Invalid Story 2-1 GLB hierarchy (${url}): contract roots must be disjoint`);
  }

  const worldMatrices = roots.map((r) => r.matrixWorld.clone());
  const meshCounts = roots.map((r, idx) => prepareExtractedRoot(r, worldMatrices[idx]));

  const keptResources = collectSubtreeResources(roots);
  disposeStory21GlbObjects([gltf.scene], keptResources);
  gltf.scene.clear();

  if (meshCounts.some((count) => count === 0)) {
    disposeStory21GlbObjects(roots);
    throw new Error(`Invalid Story 2-1 GLB (${url}): empty mesh root detected`);
  }

  let disposed = false;
  return {
    prepRaft,
    cookRaft,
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