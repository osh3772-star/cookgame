/**
 * Reusable architectural kitchen room frame & flush 3D north-wall GLB mounter.
 *
 * Replaces detached / offset multi-room backdrop shells with:
 * 1. Four outer apron quads strictly outside `roomBounds` (never covering central drop/water gaps).
 * 2. Flush west/east architectural walls, a low south threshold curb, and a north fallback wall.
 * 3. Async Blender 5.3 north-wall GLB scaled to `roomBounds` width and placed flush at
 *    `box.max.z = roomBounds.minZ - 0.02` with zero void gap or playable overlap.
 *
 * Headless Node/Vitest-safe: skips GLB network fetch outside browser runtimes and disposes cleanly.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type KitchenRoomTheme = 'royal_castle' | 'dark_fortress' | 'mine_cavern' | 'bistro_hall';

export interface KitchenRoomBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface KitchenRoomFrameOptions {
  readonly name: string;
  readonly theme: KitchenRoomTheme;
  readonly roomBounds: KitchenRoomBoundsXZ;
  readonly floorTopY?: number;
  /** Optional override for which north-wall GLB to mount; defaults from `theme`. */
  readonly northWallGlbUrl?: string;
  /** Set false when the course already provides its own full ground/street apron (e.g. Kevin 5). */
  readonly includeOuterApron?: boolean;
  /** Set false when the course already mounts its own side walls (e.g. Story 6-5, 6-6, Kevin 8). */
  readonly includeSideWalls?: boolean;
  /** Set false when the caller loads the detailed north-wall GLB itself (e.g. ShippedCastleEnvironment, which reports load status); the procedural north fallback wall then stays visible until the caller hides it. */
  readonly includeNorthWallGlb?: boolean;
}

interface ThemePalette {
  readonly northGlbUrl: string;
  readonly apronColor: string;
  readonly wallColor: string;
  readonly trimColor: string;
}

const THEME_PALETTES: Readonly<Record<KitchenRoomTheme, ThemePalette>> = {
  royal_castle: {
    northGlbUrl: '/assets/astra/oc2-royal-castle-northwall-v1.glb',
    apronColor: '#374252',
    wallColor: '#7a756d',
    trimColor: '#a69882',
  },
  dark_fortress: {
    northGlbUrl: '/assets/astra/oc2-fortress-throne-northwall-v1.glb',
    apronColor: '#252132',
    wallColor: '#453d52',
    trimColor: '#9b7b3e',
  },
  mine_cavern: {
    northGlbUrl: '/assets/astra/oc2-mine-timber-northwall-v1.glb',
    apronColor: '#2b231e',
    wallColor: '#564538',
    trimColor: '#73543b',
  },
  bistro_hall: {
    northGlbUrl: '/assets/astra/oc2-bistro-hall-northwall-v1.glb',
    apronColor: '#38332e',
    wallColor: '#725f4d',
    trimColor: '#4f3522',
  },
};

export function resolveNorthWallGlbUrl(theme: KitchenRoomTheme): string {
  return THEME_PALETTES[theme].northGlbUrl;
}

function canLoadInBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of list) {
      if (mat) materials.add(mat);
    }
  });
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

/**
 * Aligns a north-wall GLB model flush against `roomBounds.minZ` (no void gap, no +Z intrusion).
 * Returns the applied `[dx, dy, dz]` placement offset.
 */
export function fitAndPlaceNorthWallGlb(
  model: THREE.Object3D,
  roomBounds: KitchenRoomBoundsXZ,
  floorTopY = 0
): readonly [number, number, number] {
  model.position.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = rawBox.getSize(new THREE.Vector3());

  const targetWidth = roomBounds.maxX - roomBounds.minX + 0.72;
  const scaleX = rawSize.x > 0.1 ? targetWidth / rawSize.x : 1;
  const scaleY = THREE.MathUtils.clamp(scaleX, 0.85, 1.15);
  model.scale.set(scaleX, scaleY, 1);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const centerX = (box.min.x + box.max.x) * 0.5;
  const roomCenterX = (roomBounds.minX + roomBounds.maxX) * 0.5;
  const dx = roomCenterX - centerX;
  const dy = floorTopY - 0.08 - box.min.y;
  const dz = roomBounds.minZ - 0.02 - box.max.z;

  model.position.set(dx, dy, dz);
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    }
  });
  return [dx, dy, dz];
}

export class KitchenRoomFrame {
  public readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private northFallbackGroup: THREE.Group | null = null;
  private mountedGlbRoot: THREE.Object3D | null = null;
  private disposed = false;

  constructor(options: KitchenRoomFrameOptions) {
    this.root.name = options.name;
    const palette = THEME_PALETTES[options.theme];
    const floorTopY = options.floorTopY ?? 0;
    const { minX, maxX, minZ, maxZ } = options.roomBounds;
    const roomW = maxX - minX;
    const roomD = maxZ - minZ;
    const roomCx = (minX + maxX) * 0.5;
    const roomCz = (minZ + maxZ) * 0.5;

    if (options.includeOuterApron !== false) {
      const apronMat = this.makeMat(palette.apronColor, 0.96);
      const reach = 18.0;
      const apronY = floorTopY - 0.12;
      const outerQuads: readonly [number, number, number, number, string][] = [
        [roomCx, apronY, minZ - reach * 0.5, roomW + reach * 2, `${options.name}_ApronN`],
        [roomCx, apronY, maxZ + reach * 0.5, roomW + reach * 2, `${options.name}_ApronS`],
        [minX - reach * 0.5, apronY, roomCz, reach, `${options.name}_ApronW`],
        [maxX + reach * 0.5, apronY, roomCz, reach, `${options.name}_ApronE`],
      ];
      // Build North/South at depth `reach`, West/East at depth `roomD`
      const specs: readonly { x: number; y: number; z: number; w: number; d: number; name: string }[] = [
        { x: outerQuads[0][0], y: apronY, z: outerQuads[0][2], w: outerQuads[0][3], d: reach, name: outerQuads[0][4] },
        { x: outerQuads[1][0], y: apronY, z: outerQuads[1][2], w: outerQuads[1][3], d: reach, name: outerQuads[1][4] },
        { x: outerQuads[2][0], y: apronY, z: roomCz, w: reach, d: roomD, name: outerQuads[2][4] },
        { x: outerQuads[3][0], y: apronY, z: roomCz, w: reach, d: roomD, name: outerQuads[3][4] },
      ];
      for (const q of specs) {
        const geo = new THREE.PlaneGeometry(q.w, q.d);
        this.geometries.push(geo);
        const mesh = new THREE.Mesh(geo, apronMat);
        mesh.name = q.name;
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(q.x, q.y, q.z);
        mesh.receiveShadow = true;
        this.root.add(mesh);
      }
    }

    if (options.includeSideWalls !== false) {
      const wallMat = this.makeMat(palette.wallColor, 0.9);
      const trimMat = this.makeMat(palette.trimColor, 0.72);
      const sideThickness = 0.42;
      const sideHeight = 0.72;

      for (const [sideName, sx] of [
        ['WestWall', minX - sideThickness * 0.5],
        ['EastWall', maxX + sideThickness * 0.5],
      ] as const) {
        this.addWallBox(
          `${options.name}_${sideName}`,
          sx,
          floorTopY + sideHeight * 0.5 - 0.08,
          roomCz - 0.08,
          sideThickness,
          sideHeight,
          roomD + 0.32,
          wallMat
        );
        this.addWallBox(
          `${options.name}_${sideName}_Cap`,
          sx,
          floorTopY + sideHeight - 0.04,
          roomCz - 0.08,
          sideThickness + 0.08,
          0.09,
          roomD + 0.38,
          trimMat
        );
      }

      // Low south curb strictly outside maxZ
      this.addWallBox(
        `${options.name}_SouthCurb`,
        roomCx,
        floorTopY + 0.04,
        maxZ + 0.2,
        roomW + sideThickness * 2,
        0.24,
        0.4,
        trimMat
      );

      // North fallback wall strictly outside minZ (hidden once detailed Blender GLB north wall mounts)
      this.northFallbackGroup = new THREE.Group();
      this.northFallbackGroup.name = `${options.name}_NorthFallback`;
      this.addWallBox(
        `${options.name}_NorthWall`,
        roomCx,
        floorTopY + 1.1,
        minZ - 0.36,
        roomW + 0.76,
        2.35,
        0.64,
        wallMat,
        this.northFallbackGroup
      );
      this.addWallBox(
        `${options.name}_NorthCap`,
        roomCx,
        floorTopY + 2.3,
        minZ - 0.36,
        roomW + 0.84,
        0.16,
        0.72,
        trimMat,
        this.northFallbackGroup
      );
      this.root.add(this.northFallbackGroup);
    }

    if (canLoadInBrowser() && options.includeNorthWallGlb !== false) {
      const url = options.northWallGlbUrl ?? palette.northGlbUrl;
      void this.mountNorthWallGlb(url, options.roomBounds, floorTopY);
    }
  }

  private makeMat(color: string, roughness: number): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, flatShading: true });
    this.materials.push(m);
    return m;
  }

  private addWallBox(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    parent: THREE.Group = this.root
  ): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    this.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    parent.add(mesh);
  }

  private async mountNorthWallGlb(url: string, roomBounds: KitchenRoomBoundsXZ, floorTopY: number): Promise<void> {
    try {
      const gltf = await new GLTFLoader().loadAsync(url);
      if (this.disposed) {
        disposeObjectSubtree(gltf.scene);
        return;
      }
      fitAndPlaceNorthWallGlb(gltf.scene, roomBounds, floorTopY);
      gltf.scene.name = `${this.root.name}_NorthWallGlb`;
      this.mountedGlbRoot = gltf.scene;
      this.root.add(gltf.scene);
      if (this.northFallbackGroup) {
        this.northFallbackGroup.visible = false;
      }
    } catch {
      // Keep clean procedural north wall fallback if GLB fails to load.
    }
  }

  /**
   * Hides the procedural north fallback wall. Called by owners that load the detailed
   * north-wall GLB themselves (e.g. ShippedCastleEnvironment) once their GLB has mounted;
   * on load failure the fallback stays visible instead of leaving the north side empty.
   */
  public hideNorthFallback(): void {
    if (this.disposed) return;
    if (this.northFallbackGroup) {
      this.northFallbackGroup.visible = false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.mountedGlbRoot) {
      this.mountedGlbRoot.removeFromParent();
      disposeObjectSubtree(this.mountedGlbRoot);
      this.mountedGlbRoot = null;
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.root.clear();
    this.root.removeFromParent();
  }
}
