/**
 * Story 4-4 temple swamp fry kitchen — minimal two-island stone decks and central swamp river.
 *
 * Grounded in `work/references/base-story-4-4-7x23p4Ua1ZA/preview-2.jpg` and
 * `STORY44_FLOOR_RECTS_DEV`. Deliberately minimal (AGENTS.md: no invented procedural props):
 * mossy temple stone decks for `leftKitchen` and `rightKitchen` (`topY = 0`) separated by an open
 * swamp river channel beneath the delivered `story44-rope-bridge-v02.glb` rope bridges.
 *
 * Headless-safe: no DOM / canvas / texture creation. Full resource tracking in `dispose()`.
 */
import * as THREE from 'three';
import {
  STORY44_FLOOR_RECTS_DEV,
  type Story44FloorRectDev
} from './Story44KitchenLayout';

const STONE_TOP_COLOR = '#7c7e56';
const STONE_SIDE_COLOR = '#4c5243';
const RAIL_CURB_COLOR = '#585b48';
const SWAMP_BASIN_COLOR = '#3b5a22';
const SWAMP_RIVER_COLOR = '#5d872c';

const ISLAND_SLAB_HEIGHT = 0.56;
const RAIL_CURB_WIDTH = 0.45;
const RAIL_CURB_TOP_Y = -0.003;
const SWAMP_BASIN_Y = -0.56;
const SWAMP_RIVER_Y = -0.54;

export class Story44FloorVisual {
  public readonly root: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story44FloorVisual';

    const topMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: STONE_TOP_COLOR, roughness: 0.92, metalness: 0.04 })
    );
    const sideMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: STONE_SIDE_COLOR, roughness: 0.95, metalness: 0.05 })
    );
    const islandMaterials: THREE.Material[] = [
      sideMat,
      sideMat,
      topMat,
      sideMat,
      sideMat,
      sideMat
    ];

    this.addIslandSlab(STORY44_FLOOR_RECTS_DEV.leftKitchen, islandMaterials);
    this.addIslandSlab(STORY44_FLOOR_RECTS_DEV.rightKitchen, islandMaterials);

    // Outer temple stone rail curbs flush along the far-west / far-east edges so the sliding
    // counter banks and perimeter stations sit fully supported instead of overhanging the swamp.
    const curbTopMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: RAIL_CURB_COLOR, roughness: 0.94, metalness: 0.05 })
    );
    const curbMaterials: THREE.Material[] = [
      sideMat,
      sideMat,
      curbTopMat,
      sideMat,
      sideMat,
      sideMat
    ];
    this.addOuterRailCurb(
      's44_left_outer_rail_curb',
      STORY44_FLOOR_RECTS_DEV.leftKitchen.minX - RAIL_CURB_WIDTH / 2,
      STORY44_FLOOR_RECTS_DEV.leftKitchen.z,
      STORY44_FLOOR_RECTS_DEV.leftKitchen.depth,
      curbMaterials
    );
    this.addOuterRailCurb(
      's44_right_outer_rail_curb',
      STORY44_FLOOR_RECTS_DEV.rightKitchen.maxX + RAIL_CURB_WIDTH / 2,
      STORY44_FLOOR_RECTS_DEV.rightKitchen.z,
      STORY44_FLOOR_RECTS_DEV.rightKitchen.depth,
      curbMaterials
    );

    const basinGeo = this.trackGeometry(new THREE.PlaneGeometry(24, 18));
    const basinMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: SWAMP_BASIN_COLOR, roughness: 0.65, metalness: 0.08 })
    );
    const basinMesh = new THREE.Mesh(basinGeo, basinMat);
    basinMesh.name = 's44_swamp_water_basin';
    basinMesh.rotation.x = -Math.PI / 2;
    basinMesh.position.set(0, SWAMP_BASIN_Y, 0);
    basinMesh.receiveShadow = true;
    this.root.add(basinMesh);

    // Bright murky green swamp river channel flowing between the two islands under the rope bridges
    const riverWidth =
      STORY44_FLOOR_RECTS_DEV.rightKitchen.minX - STORY44_FLOOR_RECTS_DEV.leftKitchen.maxX + 0.4;
    const riverGeo = this.trackGeometry(new THREE.PlaneGeometry(riverWidth, 18));
    const riverMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: SWAMP_RIVER_COLOR, roughness: 0.52, metalness: 0.08 })
    );
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.name = 's44_swamp_river_channel';
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(0, SWAMP_RIVER_Y, 0);
    riverMesh.receiveShadow = true;
    this.root.add(riverMesh);
  }

  private addIslandSlab(rect: Story44FloorRectDev, materials: THREE.Material[]): void {
    const geo = this.trackGeometry(new THREE.BoxGeometry(rect.width, ISLAND_SLAB_HEIGHT, rect.depth));
    const mesh = new THREE.Mesh(geo, materials);
    mesh.name = rect.id;
    mesh.position.set(rect.x, rect.topY - ISLAND_SLAB_HEIGHT / 2, rect.z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.root.add(mesh);
  }

  private addOuterRailCurb(
    name: string,
    x: number,
    z: number,
    depth: number,
    materials: THREE.Material[]
  ): void {
    const geo = this.trackGeometry(new THREE.BoxGeometry(RAIL_CURB_WIDTH, ISLAND_SLAB_HEIGHT, depth));
    const mesh = new THREE.Mesh(geo, materials);
    mesh.name = name;
    mesh.position.set(x, RAIL_CURB_TOP_Y - ISLAND_SLAB_HEIGHT / 2, z);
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

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const geo of this.geometries) geo.dispose();
    this.geometries.length = 0;
    for (const mat of this.materials) mat.dispose();
    this.materials.length = 0;
    this.root.removeFromParent();
    this.root.clear();
  }
}
