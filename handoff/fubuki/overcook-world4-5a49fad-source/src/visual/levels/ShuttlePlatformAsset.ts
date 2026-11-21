import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const KEVIN_PLATFORM_GLB_URL = '/assets/astra/kevin-platform-v1.glb';
export const KEVIN_PLATFORM_HERO_NODE_NAME = 'HERO_KevinPlatform';

export interface LoadedKevinPlatformAsset {
  readonly heroRoot: THREE.Object3D;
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

function collectSubtreeGpuResources(
  roots: readonly THREE.Object3D[],
  geometries: Set<THREE.BufferGeometry>,
  materials: Set<THREE.Material>,
  textures: Set<THREE.Texture>
): void {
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
}

/**
 * Disposes GPU geometries, materials, and textures under `root` unless they are present in an
 * exclusion set (used to safely discard sibling branches without freeing resources shared with hero).
 */
export function disposeKevinPlatformObject(
  root: THREE.Object3D,
  exclude?: {
    readonly geometries: ReadonlySet<THREE.BufferGeometry>;
    readonly materials: ReadonlySet<THREE.Material>;
    readonly textures: ReadonlySet<THREE.Texture>;
  }
): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  collectSubtreeGpuResources([root], geometries, materials, textures);

  for (const tex of textures) {
    if (!exclude?.textures.has(tex)) {
      tex.dispose();
    }
  }
  for (const mat of materials) {
    if (!exclude?.materials.has(mat)) {
      mat.dispose();
    }
  }
  for (const geo of geometries) {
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

/**
 * Loads the candidate Astra Kevin shuttle GLB asynchronously and extracts only `HERO_KevinPlatform`
 * in its already converted glTF Y-up coordinate space (without scene cameras or lights).
 */
export async function loadKevinPlatformAsset(
  url = KEVIN_PLATFORM_GLB_URL
): Promise<LoadedKevinPlatformAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const heroRoot = gltf.scene.getObjectByName(KEVIN_PLATFORM_HERO_NODE_NAME);
  if (!heroRoot) {
    disposeKevinPlatformObject(gltf.scene);
    throw new Error(`Missing '${KEVIN_PLATFORM_HERO_NODE_NAME}' node in ${url}`);
  }

  heroRoot.removeFromParent();
  stripCamerasAndLights(heroRoot);

  const heroGeometries = new Set<THREE.BufferGeometry>();
  const heroMaterials = new Set<THREE.Material>();
  const heroTextures = new Set<THREE.Texture>();
  collectSubtreeGpuResources([heroRoot], heroGeometries, heroMaterials, heroTextures);
  disposeKevinPlatformObject(gltf.scene, {
    geometries: heroGeometries,
    materials: heroMaterials,
    textures: heroTextures,
  });
  gltf.scene.clear();

  let meshCount = 0;
  heroRoot.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  if (meshCount === 0) {
    disposeKevinPlatformObject(heroRoot);
    throw new Error(`'${KEVIN_PLATFORM_HERO_NODE_NAME}' contains no renderable meshes in ${url}`);
  }

  let disposed = false;
  return {
    heroRoot,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      heroRoot.removeFromParent();
      disposeKevinPlatformObject(heroRoot);
    },
  };
}
