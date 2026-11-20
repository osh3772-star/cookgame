import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY31_CASTLE_BACKDROP_GLB_URL = '/assets/astra/story31-castle-backdrop-v1.glb';
export const STORY31_CASTLE_BACKDROP_ROOT_NAME = 'S31_CastleBackdrop';

export interface LoadedStory31CastleBackdropAsset {
  readonly backdrop: THREE.Object3D;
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
  'envMap'
] as const;

interface SubtreeResources {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

function collectResources(roots: readonly THREE.Object3D[]): SubtreeResources {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  for (const root of roots) {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of meshMaterials) {
        if (!material) continue;
        materials.add(material);
        const materialRecord = material as unknown as Record<string, unknown>;
        for (const key of MATERIAL_TEXTURE_KEYS) {
          const texture = materialRecord[key];
          if (texture instanceof THREE.Texture) textures.add(texture);
        }
      }
    });
  }

  return { geometries, materials, textures };
}

function disposeResources(roots: readonly THREE.Object3D[], exclude?: SubtreeResources): void {
  const resources = collectResources(roots);
  for (const texture of resources.textures) {
    if (!exclude?.textures.has(texture)) texture.dispose();
  }
  for (const material of resources.materials) {
    if (!exclude?.materials.has(material)) material.dispose();
  }
  for (const geometry of resources.geometries) {
    if (!exclude?.geometries.has(geometry)) geometry.dispose();
  }
}

function stripCamerasAndLights(root: THREE.Object3D): void {
  const remove: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) remove.push(node);
  });
  for (const node of remove) node.removeFromParent();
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

/** Extract only the world-authored castle root, without adding axes, camera, scale, or framing. */
export async function loadStory31CastleBackdropAsset(): Promise<LoadedStory31CastleBackdropAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(STORY31_CASTLE_BACKDROP_GLB_URL);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY31_CASTLE_BACKDROP_ROOT_NAME);
  if (!authoredRoot) {
    disposeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 3-1 castle backdrop (${STORY31_CASTLE_BACKDROP_GLB_URL}): missing ${STORY31_CASTLE_BACKDROP_ROOT_NAME}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  if (meshCount === 0) {
    disposeResources([gltf.scene, authoredRoot]);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 3-1 castle backdrop (${STORY31_CASTLE_BACKDROP_GLB_URL}): empty ${STORY31_CASTLE_BACKDROP_ROOT_NAME}`
    );
  }

  const backdrop = authoredRoot.clone(true);
  const keptResources = collectResources([authoredRoot]);
  disposeResources([gltf.scene, authoredRoot], keptResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    backdrop,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      backdrop.removeFromParent();
      disposeResources([backdrop]);
    }
  };
}
