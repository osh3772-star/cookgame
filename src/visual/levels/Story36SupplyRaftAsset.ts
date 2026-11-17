import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY36_SUPPLY_RAFT_GLB_URL = '/assets/astra/story36-supply-raft-v1.glb';
export const STORY36_SUPPLY_RAFT_NODE_NAME = 'S36_SupplyRaft';

export interface Story36SupplyRaftAsset {
  readonly supplyRaft: THREE.Object3D;
  dispose(): void;
}

interface ResourceSet {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

const MATERIAL_TEXTURE_KEYS = [
  'alphaMap',
  'aoMap',
  'anisotropyMap',
  'bumpMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'gradientMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'lightMap',
  'map',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'thicknessMap',
  'transmissionMap',
] as const;

function collectSubtreeResources(roots: readonly THREE.Object3D[]): ResourceSet {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  for (const root of roots) {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) geometries.add(mesh.geometry);

      const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of meshMaterials) {
        if (!material) continue;
        materials.add(material);
        const materialRecord = material as unknown as Record<string, unknown>;
        for (const key of MATERIAL_TEXTURE_KEYS) {
          const texture = materialRecord[key];
          if (isTexture(texture)) textures.add(texture);
        }
      }
    });
  }

  return { geometries, materials, textures };
}

function isTexture(value: unknown): value is THREE.Texture {
  return typeof value === 'object' && value !== null && (value as THREE.Texture).isTexture === true;
}

function stripCamerasAndLights(root: THREE.Object3D): void {
  const removed: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node === root) return;
    const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
    if (typed.isCamera || typed.isLight) removed.push(node);
  });
  for (const node of removed) node.removeFromParent();
}

function disposeResourceSet(resources: ResourceSet): void {
  for (const texture of resources.textures) texture.dispose();
  for (const material of resources.materials) material.dispose();
  for (const geometry of resources.geometries) geometry.dispose();
}

function disposeExcludedResources(all: ResourceSet, kept: ResourceSet): void {
  for (const texture of all.textures) {
    if (!kept.textures.has(texture)) texture.dispose();
  }
  for (const material of all.materials) {
    if (!kept.materials.has(material)) material.dispose();
  }
  for (const geometry of all.geometries) {
    if (!kept.geometries.has(geometry)) geometry.dispose();
  }
}

function prepareSupplyRaft(root: THREE.Object3D, worldMatrix: THREE.Matrix4): number {
  root.removeFromParent();
  worldMatrix.decompose(root.position, root.quaternion, root.scale);
  root.position.set(0, 0, 0);
  root.updateMatrix();
  stripCamerasAndLights(root);

  let meshCount = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (mesh.geometry?.getAttribute('position')?.count) meshCount += 1;
  });
  return meshCount;
}

export async function loadStory36SupplyRaftAsset(
  url = STORY36_SUPPLY_RAFT_GLB_URL
): Promise<Story36SupplyRaftAsset> {
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  const allResources = collectSubtreeResources([gltf.scene]);
  const supplyRaft = gltf.scene.getObjectByName(STORY36_SUPPLY_RAFT_NODE_NAME);
  if (!supplyRaft) {
    disposeResourceSet(allResources);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 3-6 supply raft GLB (${url}): missing root "${STORY36_SUPPLY_RAFT_NODE_NAME}"`
    );
  }

  const worldMatrix = supplyRaft.matrixWorld.clone();
  const meshCount = prepareSupplyRaft(supplyRaft, worldMatrix);
  if (meshCount === 0) {
    disposeResourceSet(allResources);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 3-6 supply raft GLB (${url}): root "${STORY36_SUPPLY_RAFT_NODE_NAME}" has no nonempty mesh`
    );
  }

  const ownedResources = collectSubtreeResources([supplyRaft]);
  disposeExcludedResources(allResources, ownedResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    supplyRaft,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      supplyRaft.removeFromParent();
      disposeResourceSet(ownedResources);
    },
  };
}
