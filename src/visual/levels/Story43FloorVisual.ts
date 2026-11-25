/**
 * Story 4-3 conveyor burger kitchen — minimal temple floor slabs and swamp chasm surface.
 *
 * Grounded in `work/references/base-story-4-3-FiAP8AeMKrg/preview-2.jpg` and
 * `STORY43_FLOOR_RECTS_DEV` / `STORY43_CHASM_DEV`. Deliberately minimal (AGENTS.md: no invented
 * procedural props): flat mossy-stone kitchen decks (`topY = 0`), lower bridge slabs supporting
 * the north/south conveyor belt crossings (`topY = -0.004`, below `STORY43_BELT_TILE_SURFACE_LIFT_DEV`),
 * and the murky swamp water plane under the central chasm and outer perimeter.
 *
 * Headless-safe: no DOM / canvas / texture creation. Full resource tracking in `dispose()`.
 */
import * as THREE from 'three';
import {
  STORY43_CHASM_DEV,
  STORY43_FLOOR_RECTS_DEV,
  type Story43FloorRectDev
} from './Story43KitchenLayout';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset
} from './Oc2Glb25AssetLoader';

const STONE_TOP_COLOR = '#7d8658';
const STONE_SIDE_COLOR = '#4b5340';
const BRIDGE_SUPPORT_COLOR = '#5d6548';
const SWAMP_BASIN_COLOR = '#3d5c24';
const SWAMP_CHASM_COLOR = '#52782c';

const KITCHEN_SLAB_HEIGHT = 0.56;
const BRIDGE_SLAB_HEIGHT = 0.24;
const BRIDGE_TOP_Y = -0.004;
const SWAMP_BASIN_Y = -0.58;
const SWAMP_CHASM_Y = -0.56;

export class Story43FloorVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly mossWallGroup = new THREE.Group();
  private mossWallAsset: LoadedOc2Glb25Asset | null = null;
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story43FloorVisual';

    const topMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: STONE_TOP_COLOR, roughness: 0.92, metalness: 0.04 })
    );
    const sideMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: STONE_SIDE_COLOR, roughness: 0.95, metalness: 0.05 })
    );
    const bridgeMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: BRIDGE_SUPPORT_COLOR, roughness: 0.92, metalness: 0.05 })
    );
    const kitchenBoxMaterials: THREE.Material[] = [
      sideMat,
      sideMat,
      topMat,
      sideMat,
      sideMat,
      sideMat
    ];

    for (const rect of STORY43_FLOOR_RECTS_DEV) {
      this.addFloorSlab(rect, kitchenBoxMaterials, bridgeMat);
    }

    // Outer swamp water basin + lighter chasm channel below the temple decks
    const basinGeo = this.trackGeometry(new THREE.PlaneGeometry(26, 18));
    const basinMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: SWAMP_BASIN_COLOR, roughness: 0.65, metalness: 0.08 })
    );
    const basinMesh = new THREE.Mesh(basinGeo, basinMat);
    basinMesh.name = 's43_swamp_water_basin';
    basinMesh.rotation.x = -Math.PI / 2;
    basinMesh.position.set(0, SWAMP_BASIN_Y, 0);
    basinMesh.receiveShadow = true;
    this.root.add(basinMesh);

    const chasmWidth = STORY43_CHASM_DEV.maxX - STORY43_CHASM_DEV.minX;
    const chasmDepth = STORY43_CHASM_DEV.maxZ - STORY43_CHASM_DEV.minZ;
    const chasmCenterX = (STORY43_CHASM_DEV.minX + STORY43_CHASM_DEV.maxX) / 2;
    const chasmCenterZ = (STORY43_CHASM_DEV.minZ + STORY43_CHASM_DEV.maxZ) / 2;
    const chasmGeo = this.trackGeometry(new THREE.PlaneGeometry(chasmWidth + 0.3, chasmDepth + 0.3));
    const chasmMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: SWAMP_CHASM_COLOR, roughness: 0.55, metalness: 0.08 })
    );
    const chasmMesh = new THREE.Mesh(chasmGeo, chasmMat);
    chasmMesh.name = 's43_swamp_chasm_water';
    chasmMesh.rotation.x = -Math.PI / 2;
    chasmMesh.position.set(chasmCenterX, SWAMP_CHASM_Y, chasmCenterZ);
    chasmMesh.receiveShadow = true;
    this.root.add(chasmMesh);

    this.mossWallGroup.name = OC2_GLB25_DECISIONS.story43MossWallParentGroup;
    this.root.add(this.mossWallGroup);
    void this.loadMossWallsGlb();
  }

  private addFloorSlab(
    rect: Story43FloorRectDev,
    kitchenBoxMaterials: THREE.Material[],
    bridgeMat: THREE.Material
  ): void {
    const isBridge = rect.kind === 'conveyor_bridge';
    const height = isBridge ? BRIDGE_SLAB_HEIGHT : KITCHEN_SLAB_HEIGHT;
    const topY = isBridge ? rect.y + BRIDGE_TOP_Y : rect.y;
    const geo = this.trackGeometry(new THREE.BoxGeometry(rect.width, height, rect.depth));
    const mesh = new THREE.Mesh(geo, isBridge ? bridgeMat : kitchenBoxMaterials);
    mesh.name = rect.id;
    mesh.position.set(rect.x, topY - height / 2, rect.z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.root.add(mesh);
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMaterial<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private async loadMossWallsGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s43-moss-wall-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.mossWallAsset = asset;
    const wallPositions: readonly (readonly [number, number, number])[] = [
      ...OC2_GLB25_DECISIONS.story43MossWallPositions,
      [-1.4, 0, -3.45],
      [1.4, 0, -3.45]
    ];
    for (const [x, y, z] of wallPositions) {
      const wall = asset.create();
      if (!wall) continue;
      wall.position.set(x, y, z);
      this.mossWallGroup.add(wall);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mossWallGroup.removeFromParent();
    this.mossWallGroup.clear();
    this.mossWallAsset?.dispose();
    this.mossWallAsset = null;
    for (const geo of this.geometries) geo.dispose();
    this.geometries.length = 0;
    for (const mat of this.materials) mat.dispose();
    this.materials.length = 0;
    this.root.removeFromParent();
    this.root.clear();
  }
}
