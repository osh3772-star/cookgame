// Wave 12 high-detail salad & prep props GLB asset loader for Story 1-6.
// Loads `/assets/story-1-6/w12-salad-props.glb` (1,369,600 bytes,
// sha256 416126304f5b49e97182a57b38595821a968f83691b51cfe7f196561c88b828c) containing
// 9 isolated named nodes: lettuce_whole, lettuce_chopped, tomato_whole, tomato_chopped,
// cucumber_whole, cucumber_chopped, chopping_board_surface, knife, plate.
//
// Usage:
//   - Measures each node's Box3 and centers it on X/Z with bottom resting strictly at y = 0.
//   - `cloneProp(key, targetMaxExtent)` clones cleanly with uniform scale so ingredients,
//     chopping board cues, knife, and plated toppings mount without floating or z-fighting.
//   - Non-fatal in headless Node/vitest (where relative URLs cannot be fetched) and safely
//     releases all geometries, materials, and textures on `dispose()`.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY16_W12_SALAD_PROPS_GLB_URL = '/assets/story-1-6/w12-salad-props.glb';
export const STORY16_W12_SALAD_PROPS_GLB_SHA256 =
  '416126304f5b49e97182a57b38595821a968f83691b51cfe7f196561c88b828c';

export const W12_SALAD_PROP_KEYS = [
  'lettuce_whole',
  'lettuce_chopped',
  'tomato_whole',
  'tomato_chopped',
  'cucumber_whole',
  'cucumber_chopped',
  'chopping_board_surface',
  'knife',
  'plate'
] as const;

export type W12SaladPropKey = (typeof W12_SALAD_PROP_KEYS)[number];

export const W12_SALAD_SHARED_RESOURCE_FLAG = 'story16SharedAssetResources';

export interface W12SaladPropPrototype {
  readonly key: W12SaladPropKey;
  readonly root: THREE.Group;
  readonly size: THREE.Vector3;
  readonly maxExtent: number;
}

export interface LoadedStory16SaladPropsAsset {
  readonly keys: readonly W12SaladPropKey[];
  readonly prototypes: ReadonlyMap<W12SaladPropKey, W12SaladPropPrototype>;
  hasProp(key: W12SaladPropKey): boolean;
  cloneProp(key: W12SaladPropKey, targetMaxExtent?: number): THREE.Group | null;
  dispose(): void;
  readonly disposed: boolean;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'matcap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
  'gradientMap'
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

function extractNormalizedPrototype(
  scene: THREE.Object3D,
  key: W12SaladPropKey
): W12SaladPropPrototype | null {
  const found = scene.getObjectByName(key);
  if (!found) return null;

  found.updateMatrixWorld(true);
  const worldMatrix = found.matrixWorld.clone();
  found.removeFromParent();
  worldMatrix.decompose(found.position, found.quaternion, found.scale);
  found.updateMatrix();
  stripCamerasAndLights(found);

  let meshCount = 0;
  found.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData[W12_SALAD_SHARED_RESOURCE_FLAG] = true;
  });
  if (meshCount === 0) return null;

  found.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(found, true);
  if (box.isEmpty()) return null;

  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxExtent = Math.max(size.x, size.y, size.z);

  found.position.x -= center.x;
  found.position.y -= box.min.y;
  found.position.z -= center.z;
  found.updateMatrixWorld(true);

  const root = new THREE.Group();
  root.name = `w12_proto_${key}`;
  root.add(found);
  root.updateMatrixWorld(true);

  return { key, root, size, maxExtent };
}

/**
 * Asynchronously loads `/assets/story-1-6/w12-salad-props.glb`, extracts and normalizes
 * all available Wave 12 salad/utensil props, and returns a disposable prototype pack.
 */
export async function loadStory16SaladPropsAsset(
  url: string = STORY16_W12_SALAD_PROPS_GLB_URL
): Promise<LoadedStory16SaladPropsAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  const prototypes = new Map<W12SaladPropKey, W12SaladPropPrototype>();
  const keptRoots: THREE.Object3D[] = [];

  for (const key of W12_SALAD_PROP_KEYS) {
    const proto = extractNormalizedPrototype(gltf.scene, key);
    if (proto) {
      prototypes.set(key, proto);
      keptRoots.push(proto.root);
    }
  }

  if (prototypes.size === 0) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(`Story 1-6 W12 salad props GLB (${url}) contained no recognized prop nodes`);
  }

  const keptResources = collectSubtreeResources(keptRoots);
  disposeSubtreeResources([gltf.scene], keptResources);
  gltf.scene.clear();

  const keys = Object.freeze([...prototypes.keys()]);
  let disposed = false;

  return {
    keys,
    prototypes,
    get disposed() {
      return disposed;
    },
    hasProp(key: W12SaladPropKey): boolean {
      return !disposed && prototypes.has(key);
    },
    cloneProp(key: W12SaladPropKey, targetMaxExtent?: number): THREE.Group | null {
      if (disposed) return null;
      const proto = prototypes.get(key);
      if (!proto) return null;

      const wrapper = new THREE.Group();
      wrapper.name = `w12_${key}`;
      const cloned = proto.root.clone(true);
      cloned.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          node.userData[W12_SALAD_SHARED_RESOURCE_FLAG] = true;
        }
      });
      if (
        typeof targetMaxExtent === 'number' &&
        Number.isFinite(targetMaxExtent) &&
        targetMaxExtent > 0 &&
        proto.maxExtent > 1e-6
      ) {
        const s = targetMaxExtent / proto.maxExtent;
        cloned.scale.setScalar(s);
      }
      wrapper.add(cloned);
      return wrapper;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const proto of prototypes.values()) {
        proto.root.removeFromParent();
      }
      disposeSubtreeResources(keptRoots);
      prototypes.clear();
      keptRoots.length = 0;
    }
  };
}
