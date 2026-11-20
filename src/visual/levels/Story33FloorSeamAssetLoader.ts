import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Shipped Story 3-3 floor seam GLB asset URL. */
export const STORY33_FLOOR_SEAM_GLB_URL = '/assets/sets/map-tools-v0.1/story33-floor-seam.glb';

/** Contract root node name in story33-floor-seam.glb. */
export const STORY33_FLOOR_SEAM_ROOT_NAME = 'S33_StoneFloor_Swatch_8x4';

/**
 * Measured overall AABB for story33-floor-seam.glb in authored coordinates.
 * An 8x4 stone floor swatch (5.6m width x 2.8m depth x 0.09m height; 0.70m x 0.70m per sub-tile).
 */
export const STORY33_FLOOR_SEAM_AABB = {
  min: [-2.8, -0.09, -1.4] as const,
  max: [2.8, 0.0, 1.4] as const,
  dimensions: [5.6, 0.09, 2.8] as const,
  subtileSize: 0.7 as const,
  cols: 8 as const,
  rows: 4 as const
} as const;

/**
 * 2x2 grid tile centers covering the 10.5m x 5.6m main floor (`STORY33_MAIN_FLOOR_DEV`).
 * Minimal Y offset (+0.001m / 1mm) prevents z-fighting against base floor geometry
 * while keeping the surface completely flat for smooth, unobstructed chef locomotion.
 */
export const STORY33_FLOOR_SEAM_TILE_OFFSETS: readonly (readonly [number, number, number])[] = [
  [-2.8, 0.001, -1.4],
  [-2.8, 0.001, 1.4],
  [2.8, 0.001, -1.4],
  [2.8, 0.001, 1.4]
] as const;

/**
 * Manages Story 3-3 floor seam tile instances, async loading, resource disposal,
 * and procedural fallback rendering.
 */
export class Story33FloorSeamTileManager {
  public readonly group = new THREE.Group();
  private readonly proceduralFallbackGroup = new THREE.Group();
  private readonly glbInstances: THREE.Group[] = [];
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private loadedGltfScene: THREE.Group | null = null;
  private isLoaded = false;
  private disposed = false;

  constructor(parent?: THREE.Group) {
    this.group.name = 'Story33FloorSeamTiles';
    this.proceduralFallbackGroup.name = 'Story33FloorSeamProceduralFallback';
    this.group.add(this.proceduralFallbackGroup);
    if (parent) parent.add(this.group);

    this.buildProceduralFallback();
    void this.loadFloorSeamGlbAsync();
  }

  public get isGlbLoaded(): boolean {
    return this.isLoaded;
  }

  private buildProceduralFallback(): void {
    const tileGeo = this.trackGeometry(new THREE.BoxGeometry(0.68, 0.02, 0.68));
    const tileMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x3d4b5c,
        roughness: 0.82,
        metalness: 0.12
      })
    );

    for (const [cx, , cz] of STORY33_FLOOR_SEAM_TILE_OFFSETS) {
      for (let c = 0; c < 8; c++) {
        for (let r = 0; r < 4; r++) {
          const x = cx - 2.8 + (c + 0.5) * 0.7;
          const z = cz - 1.4 + (r + 0.5) * 0.7;
          const mesh = new THREE.Mesh(tileGeo, tileMat);
          mesh.position.set(x, 0.001, z);
          this.proceduralFallbackGroup.add(mesh);
        }
      }
    }
  }

  private async loadFloorSeamGlbAsync(): Promise<void> {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(STORY33_FLOOR_SEAM_GLB_URL);
      if (this.disposed) {
        this.disposeObjectTree(gltf.scene);
        return;
      }

      // Detach procedural fallback meshes
      this.proceduralFallbackGroup.removeFromParent();

      // Mount 4 clones sharing geometries and materials from the cached GLTF scene (zero duplicate GPU buffers)
      for (const [index, [x, y, z]] of STORY33_FLOOR_SEAM_TILE_OFFSETS.entries()) {
        const clone = gltf.scene.clone(true);
        clone.name = `Story33FloorSeamSwatch_${index}`;
        clone.position.set(x, y, z);
        this.glbInstances.push(clone);
        this.group.add(clone);
      }

      this.loadedGltfScene = gltf.scene;
      this.isLoaded = true;
    } catch (err) {
      console.warn(
        '[Story33FloorSeamAssetLoader] Failed to load floor seam GLB; retaining procedural floor fallback.',
        err
      );
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.removeFromParent();
    for (const inst of this.glbInstances) {
      inst.removeFromParent();
    }
    this.glbInstances.length = 0;
    if (this.loadedGltfScene) {
      this.disposeObjectTree(this.loadedGltfScene);
      this.loadedGltfScene = null;
    }
    for (const m of this.ownedMaterials) m.dispose();
    for (const g of this.ownedGeometries) g.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.add(geo);
    return geo;
  }

  private trackMaterial<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.add(mat);
    return mat;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}
