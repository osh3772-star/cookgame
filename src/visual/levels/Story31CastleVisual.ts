import * as THREE from 'three';
import {
  STORY31_GRID_STEP_DEV,
  STORY31_MAIN_FLOOR_DEV,
  STORY31_SERVICE_FLOOR_DEV,
  STORY31_STAIRS_DEV,
  STORY31_BOARD_SLIDE_DEV
} from './Story31KitchenLayout';
import {
  loadStory31CastleBackdropAsset,
  type LoadedStory31CastleBackdropAsset
} from './Story31CastleAssetLoader';

const FLOOR_TILE_THICKNESS = 0.1;
const FLOOR_GROUT_GAP = 0.025;
const STAIR_TREAD_COUNT = 4;

export class Story31CastleVisual {
  public readonly root: THREE.Group;
  public readonly mainKitchenGroup: THREE.Group;
  public readonly serviceKitchenGroup: THREE.Group;
  public readonly stairsGroup: THREE.Group;
  public readonly boardBankGroup: THREE.Group;

  private readonly ownedMeshes = new Set<THREE.Mesh>();
  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly fallbackDecorationMeshes = new Set<THREE.Mesh>();
  private disposed = false;
  private asset?: LoadedStory31CastleBackdropAsset;
  private pendingAssetLoad?: Promise<void>;
  private glowMaterial: THREE.MeshBasicMaterial | null = null;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story31CastleVisual';

    this.mainKitchenGroup = this.createFixedGroup('MainKitchen');
    this.serviceKitchenGroup = this.createFixedGroup('ServiceKitchen');
    this.stairsGroup = this.createFixedGroup('Stairs');
    this.boardBankGroup = new THREE.Group();
    this.boardBankGroup.name = 'BoardBank';
    this.boardBankGroup.position.set(STORY31_BOARD_SLIDE_DEV.initialX, 0, 0);

    this.root.add(
      this.mainKitchenGroup,
      this.serviceKitchenGroup,
      this.stairsGroup,
      this.boardBankGroup
    );

    this.createFloors();
    this.createStairs();
    this.createBoardBank();
    this.createFallbackBackdrop();
    this.startBackdropLoad();
  }

  public setBoardBankX(worldX: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(worldX)) throw new RangeError('Board bank X must be finite.');
    this.boardBankGroup.position.x = worldX;
  }

  public setAtmosphereTime(simSeconds: number): void {
    if (this.disposed || !this.glowMaterial || !Number.isFinite(simSeconds)) return;
    this.glowMaterial.opacity = 0.12 + 0.035 * (0.5 + 0.5 * Math.sin(simSeconds * 0.7));
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.asset?.dispose();
    this.asset = undefined;
    this.root.removeFromParent();

    for (const mesh of this.ownedMeshes) mesh.removeFromParent();
    this.ownedMeshes.clear();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedGeometries.clear();
    for (const material of this.ownedMaterials) material.dispose();
    this.ownedMaterials.clear();
    this.fallbackDecorationMeshes.clear();
    this.glowMaterial = null;
  }

  private createFixedGroup(name: string): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    group.scale.set(1, 1, 1);
    return group;
  }

  private ownMaterial<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.add(material);
    return material;
  }

  private addMesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: readonly [number, number, number],
    fallbackDecoration = false
  ): THREE.Mesh {
    this.ownedGeometries.add(geometry);
    this.ownedMaterials.add(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.castShadow = fallbackDecoration;
    mesh.receiveShadow = !fallbackDecoration;
    parent.add(mesh);
    this.ownedMeshes.add(mesh);
    if (fallbackDecoration) this.fallbackDecorationMeshes.add(mesh);
    return mesh;
  }

  private createFloors(): void {
    const grout = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x383c46,
      roughness: 0.95
    }));
    const stone = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x525866,
      roughness: 0.88
    }));

    this.createTiledFloor(this.mainKitchenGroup, STORY31_MAIN_FLOOR_DEV, grout, stone);
    this.createTiledFloor(this.serviceKitchenGroup, STORY31_SERVICE_FLOOR_DEV, grout, stone);
  }

  private createTiledFloor(
    group: THREE.Group,
    floor: { readonly x: number; readonly y: number; readonly z: number; readonly width: number; readonly depth: number },
    grout: THREE.Material,
    stone: THREE.Material
  ): void {
    const baseThickness = 0.1;
    this.addMesh(
      group,
      new THREE.BoxGeometry(floor.width, baseThickness, floor.depth),
      grout,
      [floor.x, floor.y - 0.06, floor.z]
    );

    const tileGeometry = new THREE.BoxGeometry(
      STORY31_GRID_STEP_DEV - FLOOR_GROUT_GAP,
      FLOOR_TILE_THICKNESS,
      STORY31_GRID_STEP_DEV - FLOOR_GROUT_GAP
    );
    const columns = Math.round(floor.width / STORY31_GRID_STEP_DEV);
    const rows = Math.round(floor.depth / STORY31_GRID_STEP_DEV);
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const x = floor.x - floor.width / 2 + (column + 0.5) * STORY31_GRID_STEP_DEV;
        const z = floor.z - floor.depth / 2 + (row + 0.5) * STORY31_GRID_STEP_DEV;
        this.addMesh(group, tileGeometry, stone, [x, floor.y - FLOOR_TILE_THICKNESS / 2, z]);
      }
    }
  }

  private createStairs(): void {
    const stone = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x5d6370,
      roughness: 0.86
    }));
    const treadDepth = STORY31_STAIRS_DEV.depth / STAIR_TREAD_COUNT;
    const treadRise = (STORY31_STAIRS_DEV.northY - STORY31_STAIRS_DEV.southY) / STAIR_TREAD_COUNT;
    const treadGeometry = new THREE.BoxGeometry(
      STORY31_STAIRS_DEV.width,
      treadRise,
      treadDepth
    );

    for (let index = 0; index < STAIR_TREAD_COUNT; index += 1) {
      const topY = STORY31_STAIRS_DEV.southY + treadRise * (index + 1);
      const z = STORY31_STAIRS_DEV.maxZ - treadDepth * (index + 0.5);
      this.addMesh(
        this.stairsGroup,
        treadGeometry,
        stone,
        [STORY31_STAIRS_DEV.x, topY - treadRise / 2, z]
      );
    }
  }

  private createBoardBank(): void {
    const bodyMaterial = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x2e3544,
      roughness: 0.68,
      metalness: 0.12
    }));
    const bodyHeight = 0.7;
    this.addMesh(
      this.boardBankGroup,
      new THREE.BoxGeometry(
        STORY31_BOARD_SLIDE_DEV.width,
        bodyHeight,
        STORY31_BOARD_SLIDE_DEV.depth
      ),
      bodyMaterial,
      [0, bodyHeight / 2, STORY31_BOARD_SLIDE_DEV.zCenter]
    );

    this.glowMaterial = this.ownMaterial(new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide
    }));
    const glow = this.addMesh(
      this.boardBankGroup,
      new THREE.PlaneGeometry(
        STORY31_BOARD_SLIDE_DEV.width * 0.82,
        STORY31_BOARD_SLIDE_DEV.depth * 0.88
      ),
      this.glowMaterial,
      [0, 0.012, STORY31_BOARD_SLIDE_DEV.zCenter]
    );
    glow.rotation.x = -Math.PI / 2;
  }

  private createFallbackBackdrop(): void {
    const castleStone = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x484f60,
      roughness: 0.94
    }));
    const trim = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x828697,
      roughness: 0.86
    }));
    const glass = this.ownMaterial(new THREE.MeshStandardMaterial({
      color: 0x426c91,
      emissive: 0x1b3555,
      emissiveIntensity: 0.28,
      roughness: 0.55
    }));

    this.addMesh(
      this.root,
      new THREE.BoxGeometry(14, 3.2, 0.38),
      castleStone,
      [0, 1.6, -4.53],
      true
    );

    for (const x of [-5.6, -3.2, -0.8, 1.6, 4, 6.4]) {
      this.addMesh(
        this.root,
        new THREE.BoxGeometry(0.22, 3.75, 0.48),
        trim,
        [x, 1.875, -4.48],
        true
      );
    }

    for (const x of [-4.4, -2, 0.4, 2.8, 5.2]) {
      this.addMesh(
        this.root,
        new THREE.PlaneGeometry(0.82, 1.24),
        glass,
        [x, 1.8, -4.325],
        true
      );
    }

    this.addMesh(
      this.root,
      new THREE.BoxGeometry(0.38, 2.8, 3.4),
      castleStone,
      [6.12, 1.4, 1.4],
      true
    );
    this.addMesh(
      this.root,
      new THREE.BoxGeometry(0.58, 3.35, 0.62),
      trim,
      [6.05, 1.675, 0.2],
      true
    );
    const sideWindow = this.addMesh(
      this.root,
      new THREE.PlaneGeometry(1, 1.3),
      glass,
      [5.925, 1.65, 1.5],
      true
    );
    sideWindow.rotation.y = Math.PI / 2;

    const towerGeometry = new THREE.CylinderGeometry(0.48, 0.62, 3.9, 8);
    this.addMesh(this.root, towerGeometry, castleStone, [-6.25, 1.95, -2.5], true);
  }

  private startBackdropLoad(): void {
    if (this.disposed || this.pendingAssetLoad) return;
    this.pendingAssetLoad = loadStory31CastleBackdropAsset()
      .then((asset) => {
        if (this.disposed) {
          asset.dispose();
          return;
        }
        this.asset = asset;
        this.root.add(asset.backdrop);
        for (const mesh of this.fallbackDecorationMeshes) mesh.visible = false;
      })
      .catch(() => {
        // Keep the authored floor, stairs, moving-bank body, and lightweight fallback backdrop.
      })
      .finally(() => {
        this.pendingAssetLoad = undefined;
      });
  }
}
