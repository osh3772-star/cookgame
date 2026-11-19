import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STORY32_CASTLE_LIBRARY_GLB_URL = '/assets/astra/story32-castle-library-v1.glb';
export const STORY32_CASTLE_LIBRARY_ROOT_NAME = 'S32_CastleLibraryBackdrop';

export type Story32CastleAssetLoadState = 'idle' | 'loading' | 'loaded' | 'failed' | 'disposed';

export interface Story32CastleAssetLoaderOptions {
  readonly url?: string;
  readonly onLoaded?: (assetRoot: THREE.Object3D) => void;
  readonly onError?: (error: Error) => void;
}

interface SubtreeResources {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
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
  'gradientMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'transmissionMap',
  'thicknessMap'
] as const;

function collectUniformTextures(value: unknown, textures: Set<THREE.Texture>, seen: Set<object>): void {
  if (value instanceof THREE.Texture) {
    textures.add(value);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  for (const child of Object.values(value)) collectUniformTextures(child, textures, seen);
}

function collectMaterialTextures(material: THREE.Material, textures: Set<THREE.Texture>): void {
  const record = material as unknown as Record<string, unknown>;
  for (const key of MATERIAL_TEXTURE_KEYS) {
    const texture = record[key];
    if (texture instanceof THREE.Texture) textures.add(texture);
  }
  const uniforms = record.uniforms;
  if (uniforms) collectUniformTextures(uniforms, textures, new Set<object>());
}

function collectResources(roots: readonly THREE.Object3D[]): SubtreeResources {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  for (const root of roots) {
    if (root instanceof THREE.Scene) {
      if (root.background instanceof THREE.Texture) textures.add(root.background);
      if (root.environment) textures.add(root.environment);
    }
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      const meshMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of meshMaterials) {
        if (!material) continue;
        materials.add(material);
        collectMaterialTextures(material, textures);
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

function extractBackdrop(scene: THREE.Group, url: string): THREE.Object3D {
  scene.updateMatrixWorld(true);
  const authoredRoot = scene.getObjectByName(STORY32_CASTLE_LIBRARY_ROOT_NAME);
  if (!authoredRoot) {
    disposeResources([scene]);
    scene.clear();
    throw new Error(
      `Incomplete Story 3-2 castle library (${url}): missing ${STORY32_CASTLE_LIBRARY_ROOT_NAME}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  const meshCount = prepareRoot(authoredRoot, worldMatrix);
  if (meshCount === 0) {
    disposeResources([scene, authoredRoot]);
    scene.clear();
    throw new Error(
      `Invalid Story 3-2 castle library (${url}): empty ${STORY32_CASTLE_LIBRARY_ROOT_NAME}`
    );
  }

  const assetRoot = authoredRoot.clone(true);
  const retainedResources = collectResources([authoredRoot]);
  disposeResources([scene, authoredRoot], retainedResources);
  scene.clear();
  return assetRoot;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** Loads only `S32_CastleLibraryBackdrop`; does not own or modify gameplay visuals. */
export class Story32CastleAssetLoader {
  public readonly root: THREE.Group;

  private readonly url: string;
  private readonly options: Story32CastleAssetLoaderOptions;
  private loadState: Story32CastleAssetLoadState = 'idle';
  private loadError: Error | null = null;
  private loadPromise: Promise<THREE.Object3D | null> | null = null;
  private assetRoot: THREE.Object3D | null = null;

  constructor(options: Story32CastleAssetLoaderOptions = {}) {
    this.url = options.url ?? STORY32_CASTLE_LIBRARY_GLB_URL;
    this.options = options;
    this.root = new THREE.Group();
    this.root.name = 'Story32CastleAssetLoaderRoot';
  }

  public load(): Promise<THREE.Object3D | null> {
    if (this.loadPromise) return this.loadPromise;
    if (this.loadState === 'disposed') return Promise.resolve(null);
    if (!this.url) throw new Error('Story 3-2 castle library URL must not be empty.');

    this.loadState = 'loading';
    this.loadPromise = this.loadOnce();
    return this.loadPromise;
  }

  public getLoadState(): Story32CastleAssetLoadState {
    return this.loadState;
  }

  public getLoadError(): Error | null {
    return this.loadError;
  }

  public dispose(): void {
    if (this.loadState === 'disposed') return;
    this.loadState = 'disposed';
    if (this.assetRoot) {
      this.assetRoot.removeFromParent();
      disposeResources([this.assetRoot]);
      this.assetRoot = null;
    }
    this.root.removeFromParent();
  }

  private async loadOnce(): Promise<THREE.Object3D | null> {
    let scene: THREE.Group;
    try {
      const gltf = await new GLTFLoader().loadAsync(this.url);
      scene = gltf.scene;
    } catch (error) {
      if (this.loadState === 'disposed') return null;
      const loadError = toError(error);
      this.loadState = 'failed';
      this.loadError = loadError;
      this.options.onError?.(loadError);
      return null;
    }

    if (this.loadState === 'disposed') {
      disposeResources([scene]);
      scene.clear();
      return null;
    }

    let assetRoot: THREE.Object3D;
    try {
      assetRoot = extractBackdrop(scene, this.url);
    } catch (error) {
      if (this.getLoadState() === 'disposed') return null;
      const loadError = toError(error);
      this.loadState = 'failed';
      this.loadError = loadError;
      this.options.onError?.(loadError);
      return null;
    }

    if (this.getLoadState() === 'disposed') {
      disposeResources([assetRoot]);
      return null;
    }
    this.assetRoot = assetRoot;
    this.root.add(assetRoot);
    this.loadState = 'loaded';
    this.options.onLoaded?.(assetRoot);
    return assetRoot;
  }
}
