// Story 3-3 castle stone floor GLB asset loader (Fubuki Blender candidate).
// Loads `/assets/astra/story33-floor-seam-8x4.glb` (229,704 bytes,
// sha256 320032046f28b360726df1ba694989a511dfcc8afac81d9941f70b3a13e1d9e8) and extracts
// `S33_StoneFloor_Swatch_8x4` (5.60u x 2.80u, top Y = 0).
//
// Usage:
//   - Tiles 2x2 non-overlapping swatches across `STORY33_MAIN_FLOOR_DEV` (10.5u x 5.6u)
//     and fits 2x2 paver patches across the non-overlapping outer wings of
//     `STORY33_OVEN_ALCOVES_DEV` (`[-6.3..-5.25]` and `[5.25..6.3]` at `z in [1.4..2.8]`).
//   - Top surface sits cleanly at `y = 0` (`STORY33_MAIN_FLOOR_DEV.y`) so orbiting pads,
//     rings, and stations never z-fight.
//   - Safe fallback: if loading fails (e.g. headless Node/vitest or offline), callers keep
//     the procedural floor visible without unhandled rejections.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  STORY33_MAIN_FLOOR_DEV,
  STORY33_OVEN_ALCOVES_DEV,
  type Story33FloorRectDev
} from './Story33KitchenLayout';

export const STORY33_STONE_FLOOR_GLB_URL = '/assets/astra/story33-floor-seam-8x4.glb';
export const STORY33_STONE_FLOOR_GLB_SHA256 =
  '320032046f28b360726df1ba694989a511dfcc8afac81d9941f70b3a13e1d9e8';
export const STORY33_STONE_FLOOR_ROOT_NAME = 'S33_StoneFloor_Swatch_8x4';

export interface Story33StoneFloorFitOptions {
  readonly mainFloor?: Story33FloorRectDev;
  readonly ovenAlcoves?: readonly Story33FloorRectDev[];
}

export interface LoadedStory33StoneFloorAsset {
  readonly swatch: THREE.Object3D;
  readonly rawSize: THREE.Vector3;
  readonly rawTopY: number;
  createFittedFloor(options?: Story33StoneFloorFitOptions): THREE.Group;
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

const WING_CORNER_TILE_NAMES = new Set<string>([
  'West Slate 1-1',
  'West Slate 1-2',
  'West Slate 2-1',
  'West Slate 2-2',
  'West Inlay 1-1',
  'Grout reference base'
]);

interface SubtreeResourceSet {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

let loadStatus = false;
let loadError: string | null = null;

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

function prepareSwatchRoot(node: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  node.removeFromParent();
  worldMatrix.decompose(node.position, node.quaternion, node.scale);
  node.updateMatrix();
  stripCamerasAndLights(node);

  let meshCount = 0;
  node.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
  });
  return meshCount;
}

function fitPatchToBounds(
  patch: THREE.Object3D,
  centerX: number,
  topY: number,
  centerZ: number,
  targetWidth: number,
  targetDepth: number
): void {
  patch.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(patch);
  const size = box.getSize(new THREE.Vector3());
  const sx = size.x > 1e-4 ? targetWidth / size.x : 1;
  const sz = size.z > 1e-4 ? targetDepth / size.z : 1;
  patch.scale.multiply(new THREE.Vector3(sx, 1, sz));
  patch.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(patch);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  patch.position.x += centerX - scaledCenter.x;
  patch.position.y += topY - scaledBox.max.y;
  patch.position.z += centerZ - scaledCenter.z;
  patch.updateMatrixWorld(true);
}

function buildAlcoveWingPatch(swatch: THREE.Object3D): THREE.Object3D {
  const clone = swatch.clone(true);
  const tileNodes = clone.children.filter((child) => WING_CORNER_TILE_NAMES.has(child.name));
  if (tileNodes.length >= 5) {
    const keep = new Set(tileNodes);
    for (const child of [...clone.children]) {
      if (!keep.has(child)) {
        child.removeFromParent();
      } else if (child.name === 'Grout reference base') {
        child.scale.set(0.5, 1, 0.5);
        child.position.set(-2.1, 0, 0.7);
      }
    }
  }
  return clone;
}

/**
 * Instantiates a non-overlapping, top-Y-aligned (`y = 0`) stone floor group fitted to
 * Story 3-3's `STORY33_MAIN_FLOOR_DEV` and exposed `STORY33_OVEN_ALCOVES_DEV` wings.
 */
export function instantiateStory33StoneFloor(
  swatch: THREE.Object3D,
  options: Story33StoneFloorFitOptions = {}
): THREE.Group {
  const mainFloor = options.mainFloor ?? STORY33_MAIN_FLOOR_DEV;
  const ovenAlcoves = options.ovenAlcoves ?? STORY33_OVEN_ALCOVES_DEV;

  const group = new THREE.Group();
  group.name = 'Story33StoneFloorGlbFitted';

  const qWidth = mainFloor.width * 0.5;
  const qDepth = mainFloor.depth * 0.5;
  const quadrants: ReadonlyArray<readonly [string, number, number]> = [
    ['nw', mainFloor.minX + qWidth * 0.5, mainFloor.minZ + qDepth * 0.5],
    ['ne', mainFloor.maxX - qWidth * 0.5, mainFloor.minZ + qDepth * 0.5],
    ['sw', mainFloor.minX + qWidth * 0.5, mainFloor.maxZ - qDepth * 0.5],
    ['se', mainFloor.maxX - qWidth * 0.5, mainFloor.maxZ - qDepth * 0.5]
  ];

  for (const [label, cx, cz] of quadrants) {
    const patch = swatch.clone(true);
    patch.name = `s33_glb_main_${label}`;
    fitPatchToBounds(patch, cx, mainFloor.y, cz, qWidth, qDepth);
    group.add(patch);
  }

  for (const alcove of ovenAlcoves) {
    const minX = alcove.minX < mainFloor.minX ? alcove.minX : mainFloor.maxX;
    const maxX = alcove.maxX > mainFloor.maxX ? alcove.maxX : mainFloor.minX;
    const wingWidth = maxX - minX;
    if (wingWidth <= 1e-4) continue;
    const wingCenterX = (minX + maxX) * 0.5;
    const patch = buildAlcoveWingPatch(swatch);
    patch.name = `s33_glb_${alcove.id}`;
    fitPatchToBounds(patch, wingCenterX, alcove.y, alcove.z, wingWidth, alcove.depth);
    group.add(patch);
  }

  return group;
}

/**
 * Asynchronously loads `/assets/astra/story33-floor-seam-8x4.glb`, validates
 * `S33_StoneFloor_Swatch_8x4`, and returns a disposable handle that produces cloned,
 * room-fitted floor groups with top surface at `y = 0`.
 */
export async function loadStory33StoneFloorAsset(
  url: string = STORY33_STONE_FLOOR_GLB_URL
): Promise<LoadedStory33StoneFloorAsset> {
  const loader = new GLTFLoader();
  let gltf: Awaited<ReturnType<typeof loader.loadAsync>>;
  try {
    gltf = await loader.loadAsync(url);
  } catch (error) {
    loadStatus = false;
    loadError = error instanceof Error ? error.message : String(error);
    throw error;
  }

  gltf.scene.updateMatrixWorld(true);
  const swatch = gltf.scene.getObjectByName(STORY33_STONE_FLOOR_ROOT_NAME) ?? gltf.scene;
  const worldMatrix = swatch.matrixWorld.clone();
  const meshCount = prepareSwatchRoot(swatch, worldMatrix);

  if (meshCount === 0) {
    loadStatus = false;
    loadError = `Invalid Story 3-3 stone floor GLB (${url}): empty mesh root`;
    disposeSubtreeResources([gltf.scene, swatch]);
    gltf.scene.clear();
    throw new Error(loadError);
  }

  const keptResources = collectSubtreeResources([swatch]);
  disposeSubtreeResources([gltf.scene, swatch], keptResources);
  gltf.scene.clear();

  swatch.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(swatch);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const rawTopY = rawBox.max.y;

  loadStatus = true;
  loadError = null;

  const mountedFloors = new Set<THREE.Group>();
  let disposed = false;

  return {
    swatch,
    rawSize,
    rawTopY,
    get disposed() {
      return disposed;
    },
    createFittedFloor(options?: Story33StoneFloorFitOptions): THREE.Group {
      if (disposed) {
        return new THREE.Group();
      }
      const fitted = instantiateStory33StoneFloor(swatch, options);
      mountedFloors.add(fitted);
      return fitted;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const floor of mountedFloors) {
        floor.removeFromParent();
        floor.clear();
      }
      mountedFloors.clear();
      swatch.removeFromParent();
      disposeSubtreeResources([swatch]);
    }
  };
}

export function getStory33StoneFloorLoadStatus(): boolean {
  return loadStatus;
}

export function getStory33StoneFloorLoadError(): string | null {
  return loadError;
}
