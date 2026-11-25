// Story 4-3 conveyor belt tile GLB asset loader (asset import v1, Fubuki Blender candidate).
// Loads `/assets/astra/story43-belt-tile.glb` (50412 bytes,
// sha256 4bc93daf9e59000ce81fbe5394e9a3fe87e356b004ace5b10b07b6b49903de07) and extracts the
// contract root `S43_BeltTile` (8 meshes: frame, rubber, 4 rivets, 2 static chevrons
// `S43_Chevron_1` / `S43_Chevron_2`; no textures).
//
// Authored frame: one 0.70u grid cell (0.694u frame), belt top at Y=0, frame below the floor,
// arrow pointing along local +X. Placement turns local +X onto each course segment's real
// velocity vector; no extra scaling.
//
// Visual only: belt motion, colliders and the conveyor runtime are untouched. Every tile shares
// the GLB geometry/materials through one InstancedMesh per tile part (8 draw calls for the ring).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STORY43_GRID_STEP_DEV, type Story43FloorBeltDev } from './Story43KitchenLayout';

export const STORY43_BELT_TILE_GLB_URL = '/assets/astra/story43-belt-tile.glb';
export const STORY43_BELT_TILE_ROOT_NAME = 'S43_BeltTile';
export const STORY43_BELT_TILE_EXPECTED_MESH_COUNT = 8;
export const STORY43_BELT_TILE_CHEVRON_NODES = ['S43_Chevron_1', 'S43_Chevron_2'] as const;

/**
 * DEV lift above the course floor (top Y=0) so the tile's rubber top does not z-fight the
 * kitchen floor plane it is laid over. Visual only; belt sampling uses the course data.
 */
export const STORY43_BELT_TILE_SURFACE_LIFT_DEV = 0.006;

export interface Story43BeltTilePart {
  readonly name: string;
  readonly isChevron: boolean;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  /** Part matrix relative to the tile root. */
  readonly matrix: THREE.Matrix4;
}

export interface Story43BeltTileAsset {
  readonly parts: readonly Story43BeltTilePart[];
  readonly meshCount: number;
  /** Fresh clone of the tile root (shared geometry/material), or null after dispose(). */
  create(): THREE.Group | null;
  /** Releases the cached root's geometry/material/texture resources exactly once. */
  dispose(): void;
  readonly disposed: boolean;
}

export interface Story43BeltTilePlacement {
  readonly beltId: string;
  readonly x: number;
  readonly z: number;
  /** Rotation about +Y that turns the tile's local +X arrow onto the belt velocity. */
  readonly yaw: number;
}

export interface Story43BeltTileField {
  readonly root: THREE.Group;
  readonly tileCount: number;
  readonly chevronsVisible: boolean;
  /** Releases the instance buffers only (geometry/material belong to the asset). Idempotent. */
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

function disposeSubtreeResources(roots: readonly THREE.Object3D[], exclude?: SubtreeResourceSet): void {
  const owned = collectSubtreeResources(roots);
  for (const tex of owned.textures) if (!exclude?.textures.has(tex)) tex.dispose();
  for (const mat of owned.materials) if (!exclude?.materials.has(mat)) mat.dispose();
  for (const geo of owned.geometries) if (!exclude?.geometries.has(geo)) geo.dispose();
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

function partName(node: THREE.Object3D): string {
  return String(node.userData?.name ?? node.name ?? '');
}

/** Loads and validates the `S43_BeltTile` root (both static chevrons must be present). */
export async function loadStory43BeltTileAsset(): Promise<Story43BeltTileAsset> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(STORY43_BELT_TILE_GLB_URL);
  gltf.scene.updateMatrixWorld(true);

  const authoredRoot = gltf.scene.getObjectByName(STORY43_BELT_TILE_ROOT_NAME);
  if (!authoredRoot) {
    disposeSubtreeResources([gltf.scene]);
    gltf.scene.clear();
    throw new Error(
      `Incomplete Story 4-3 belt tile (${STORY43_BELT_TILE_GLB_URL}): missing ${STORY43_BELT_TILE_ROOT_NAME}`
    );
  }

  const worldMatrix = authoredRoot.matrixWorld.clone();
  authoredRoot.removeFromParent();
  worldMatrix.decompose(authoredRoot.position, authoredRoot.quaternion, authoredRoot.scale);
  authoredRoot.updateMatrix();
  stripCamerasAndLights(authoredRoot);
  authoredRoot.updateMatrixWorld(true);

  const toRoot = authoredRoot.matrixWorld.clone().invert();
  const parts: Story43BeltTilePart[] = [];
  authoredRoot.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const name = partName(mesh);
    parts.push({
      name,
      isChevron: (STORY43_BELT_TILE_CHEVRON_NODES as readonly string[]).includes(name.replace(/\s+/g, '_')),
      geometry: mesh.geometry,
      material: mesh.material,
      matrix: toRoot.clone().multiply(mesh.matrixWorld)
    });
  });
  const chevronCount = parts.filter((part) => part.isChevron).length;
  if (parts.length === 0 || chevronCount !== STORY43_BELT_TILE_CHEVRON_NODES.length) {
    disposeSubtreeResources([gltf.scene, authoredRoot]);
    gltf.scene.clear();
    throw new Error(
      `Invalid Story 4-3 belt tile (${STORY43_BELT_TILE_GLB_URL}): ${parts.length} meshes, ` +
        `${chevronCount}/${STORY43_BELT_TILE_CHEVRON_NODES.length} chevrons`
    );
  }
  if (parts.length !== STORY43_BELT_TILE_EXPECTED_MESH_COUNT) {
    console.warn(
      `[Story43BeltTileAssetLoader] ${STORY43_BELT_TILE_ROOT_NAME} has ${parts.length} meshes ` +
        `(expected ${STORY43_BELT_TILE_EXPECTED_MESH_COUNT}).`
    );
  }

  const keptResources = collectSubtreeResources([authoredRoot]);
  disposeSubtreeResources([gltf.scene, authoredRoot], keptResources);
  gltf.scene.clear();

  let disposed = false;
  return {
    parts,
    meshCount: parts.length,
    get disposed() {
      return disposed;
    },
    create(): THREE.Group | null {
      if (disposed) return null;
      const group = new THREE.Group();
      group.name = `${STORY43_BELT_TILE_ROOT_NAME}_instance`;
      group.add(authoredRoot.clone(true));
      return group;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      authoredRoot.removeFromParent();
      disposeSubtreeResources([authoredRoot]);
    }
  };
}

/**
 * One tile per grid cell along each belt segment, oriented by the segment's real velocity
 * (local +X → velocity). Cell count = segment length / grid step, rounded (DEV grid 0.7u).
 */
export function story43BeltTilePlacements(
  belts: readonly Story43FloorBeltDev[],
  cell = STORY43_GRID_STEP_DEV
): Story43BeltTilePlacement[] {
  const out: Story43BeltTilePlacement[] = [];
  for (const belt of belts) {
    const speed = Math.hypot(belt.velocityX, belt.velocityZ);
    if (!(speed > 1e-6) || !(cell > 0)) continue;
    const yaw = Math.atan2(-belt.velocityZ, belt.velocityX);
    const width = belt.maxX - belt.minX;
    const depth = belt.maxZ - belt.minZ;
    const columns = Math.max(1, Math.round(width / cell));
    const rows = Math.max(1, Math.round(depth / cell));
    const stepX = width / columns;
    const stepZ = depth / rows;
    for (let col = 0; col < columns; col += 1) {
      for (let row = 0; row < rows; row += 1) {
        out.push({
          beltId: belt.id,
          x: belt.minX + stepX * (col + 0.5),
          z: belt.minZ + stepZ * (row + 0.5),
          yaw
        });
      }
    }
  }
  for (let i = 0; i < belts.length; i += 1) {
    const hBelt = belts[i]!;
    if (Math.abs(hBelt.velocityX) <= 1e-6 || Math.abs(hBelt.velocityZ) > 1e-6) continue;
    const cz = (hBelt.minZ + hBelt.maxZ) / 2;
    for (let j = 0; j < belts.length; j += 1) {
      if (i === j) continue;
      const vBelt = belts[j]!;
      if (Math.abs(vBelt.velocityZ) <= 1e-6 || Math.abs(vBelt.velocityX) > 1e-6) continue;
      const cx = (vBelt.minX + vBelt.maxX) / 2;
      const touchesX = Math.abs(vBelt.minX - hBelt.maxX) <= cell * 0.25 || Math.abs(vBelt.maxX - hBelt.minX) <= cell * 0.25;
      const touchesZ = Math.abs(hBelt.maxZ - vBelt.minZ) <= cell * 0.25 || Math.abs(hBelt.minZ - vBelt.maxZ) <= cell * 0.25;
      if (!touchesX || !touchesZ) continue;
      const alreadyCovered = out.some((p) => Math.hypot(p.x - cx, p.z - cz) < cell * 0.3);
      if (alreadyCovered) continue;
      const vMidZ = (vBelt.minZ + vBelt.maxZ) / 2;
      const verticalFlowsIntoCorner = Math.sign(cz - vMidZ) === Math.sign(vBelt.velocityZ);
      const targetBelt = verticalFlowsIntoCorner ? hBelt : vBelt;
      out.push({
        beltId: `${hBelt.id}_${vBelt.id}_corner`,
        x: cx,
        z: cz,
        yaw: Math.atan2(-targetBelt.velocityZ, targetBelt.velocityX)
      });
    }
  }
  return out;
}

/**
 * Lays the belt tile over every placement with one InstancedMesh per tile part. Static chevrons
 * are left out when the course already shows moving arrows (`hideChevrons`), so the direction
 * is never drawn twice.
 */
export function createStory43BeltTileField(
  asset: Story43BeltTileAsset,
  placements: readonly Story43BeltTilePlacement[],
  options: { readonly hideChevrons?: boolean; readonly surfaceY?: number } = {}
): Story43BeltTileField | null {
  if (asset.disposed || placements.length === 0) return null;
  const hideChevrons = options.hideChevrons === true;
  const surfaceY = options.surfaceY ?? STORY43_BELT_TILE_SURFACE_LIFT_DEV;
  const root = new THREE.Group();
  root.name = 'Kitchen34Story43BeltTileField';
  const tileMatrices = placements.map((placement) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(placement.x, surfaceY, placement.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), placement.yaw),
      new THREE.Vector3(1, 1, 1)
    )
  );
  const instanced: THREE.InstancedMesh[] = [];
  const scratch = new THREE.Matrix4();
  for (const part of asset.parts) {
    if (hideChevrons && part.isChevron) continue;
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, tileMatrices.length);
    mesh.name = `${STORY43_BELT_TILE_ROOT_NAME}_${part.name}_instances`;
    tileMatrices.forEach((tile, index) => {
      mesh.setMatrixAt(index, scratch.multiplyMatrices(tile, part.matrix));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
    instanced.push(mesh);
  }
  let disposed = false;
  return {
    root,
    tileCount: tileMatrices.length,
    chevronsVisible: !hideChevrons,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      for (const mesh of instanced) mesh.dispose();
      instanced.length = 0;
    }
  };
}
