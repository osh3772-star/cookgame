/**
 * Story 5-3 mine 2D elevator platform scene adapter.
 *
 * Bridges {@link Story53PlatformSnapshot} to the Three.js scene graph using only
 * existing shipped assets (`story35-bamboo-rafts-v1.glb` -> `S35_PrepRaft` as a
 * temporary stand-in deck shell with zero baked equipment) and transform groups,
 * with zero new procedural meshes or materials. Dedicated Story 5-3 mine assets
 * are tracked in {@link STORY53_FUBUKI_ASSET_HANDOFF_ITEMS}.
 */
import * as THREE from 'three';
import { loadStory35RaftAsset, type Story35RaftAsset } from './Story35RaftAsset';
import {
  STORY53_PLATFORM_DECK_TOP_Y_DEV,
  STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV,
  STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV,
  story53ClampPlatformOffset,
  type Story53PlatformOffsetDev
} from './Story53KitchenLayout';
import type { Story53PlatformSnapshot } from './Story53PlatformRuntime';

export type Story53PlatformShellStatus = 'loading' | 'loaded' | 'failed' | 'disposed' | 'disabled';

export interface Story53PlatformSceneAdapterOptions {
  /** Load the existing `S35_PrepRaft` stand-in shell GLB asynchronously (default `true`). */
  readonly loadShellGlb?: boolean;
  /** Alias for `loadShellGlb` matching other level scene adapters. */
  readonly loadAssets?: boolean;
}

export interface Story53FubukiAssetHandoffItem {
  readonly id:
    | 'mine_elevator_wooden_platform_deck'
    | 'platform_joystick_console_prop'
    | 'mine_chasm_perimeter_environment';
  readonly targetArea: string;
  readonly description: string;
  readonly fallbackBehavior: string;
}

export const STORY53_FUBUKI_ASSET_HANDOFF_ITEMS: readonly Story53FubukiAssetHandoffItem[] = [
  {
    id: 'mine_elevator_wooden_platform_deck',
    targetArea: 'Moving 6x5 platform (STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV: 4.2m x 3.5m)',
    description:
      'Wooden plank mine elevator platform deck with corner iron brackets, suspension cables/ropes (s53_decor_platform_corner_ropes), and 4 green corner steering indicator lights.',
    fallbackBehavior:
      'Existing Story 3-5 bamboo raft shell (S35_PrepRaft) is oriented along X and uniformly scaled inside the 4.2x3.5 footprint; green corner lights are tracked in platformGroup.userData.story53ControlActive.'
  },
  {
    id: 'platform_joystick_console_prop',
    targetArea: 'Center island south-center slot I1,1 (s53_platform_joystick)',
    description: 'Player-operated 4-way (<^v>) mine elevator joystick pedestal mounted on the 3x2 center island.',
    fallbackBehavior:
      'Rendered with the shared station counter model via stationRoot until Fubuki replaces the console node.'
  },
  {
    id: 'mine_chasm_perimeter_environment',
    targetArea: '17x11 perimeter chasm rock pit & outer cave/rail/dining props (STORY53_NON_PLAYABLE_DECOR_ANCHORS_DEV)',
    description:
      'Mine chasm abyss pit, West/South mine rail tracks and ore carts, North stone cave wall with lanterns, and East underground dining pit.',
    fallbackBehavior:
      'Omitted (zero procedural environment meshes created; perimeter counters mount directly onto the shared course floor).'
  }
];

export class Story53PlatformSceneAdapter {
  /** Attach to the Story 5-3 course group once. */
  public readonly root: THREE.Group;
  /** Translates in world XZ with the elevator platform runtime offset. */
  public readonly platformGroup: THREE.Group;
  /** Host mounts the 6 platform-island stations here in platform-local coordinates. */
  public readonly stationRoot: THREE.Group;

  private readonly shellRoot: THREE.Group;
  private asset: Story35RaftAsset | null = null;
  private shellStatus: Story53PlatformShellStatus;
  private lastSnapshot: Story53PlatformSnapshot | null = null;
  private disposed = false;

  public constructor(options: Story53PlatformSceneAdapterOptions = {}) {
    this.root = new THREE.Group();
    this.root.name = 'Story53MinePlatformAdapter';

    this.platformGroup = new THREE.Group();
    this.platformGroup.name = 'Story53MinePlatform';
    this.platformGroup.userData.story53ControlActive = false;
    this.platformGroup.userData.story53DockState = 'center';

    this.shellRoot = new THREE.Group();
    this.shellRoot.name = 'Story53MinePlatformShell';

    this.stationRoot = new THREE.Group();
    this.stationRoot.name = 'Story53MinePlatformStations';

    this.platformGroup.add(this.shellRoot, this.stationRoot);
    this.root.add(this.platformGroup);

    this.setPlatformOffsetXZ(
      STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetX,
      STORY53_PLATFORM_TRAVEL_BOUNDS_XZ_DEV.initialOffsetZ
    );

    const shouldLoad = options.loadShellGlb ?? options.loadAssets ?? true;
    if (!shouldLoad) {
      this.shellStatus = 'disabled';
    } else {
      this.shellStatus = 'loading';
      void this.loadShellAsync();
    }
  }

  public mount(parent: THREE.Object3D): void {
    if (this.disposed) return;
    parent.add(this.root);
  }

  public getShellStatus(): Story53PlatformShellStatus {
    return this.shellStatus;
  }

  public getStatus(): Story53PlatformShellStatus {
    return this.shellStatus;
  }

  public getSnapshot(): Story53PlatformSnapshot | null {
    return this.lastSnapshot;
  }

  public setPlatformOffset(offset: Story53PlatformOffsetDev): void {
    this.setPlatformOffsetXZ(offset.x, offset.z);
  }

  public setPlatformOffsetXZ(offsetX: number, offsetZ: number): void {
    if (this.disposed || !Number.isFinite(offsetX) || !Number.isFinite(offsetZ)) return;
    const clamped = story53ClampPlatformOffset({ x: offsetX, z: offsetZ });
    this.platformGroup.position.set(clamped.x, STORY53_PLATFORM_DECK_TOP_Y_DEV, clamped.z);
    this.platformGroup.updateMatrixWorld(true);
  }

  public applySnapshot(snapshot: Story53PlatformSnapshot): void {
    if (this.disposed) return;
    this.lastSnapshot = snapshot;
    this.setPlatformOffsetXZ(snapshot.offsetX, snapshot.offsetZ);
    this.platformGroup.userData.story53ControlActive = snapshot.controlActive;
    this.platformGroup.userData.story53DockState = snapshot.dockState;
    this.platformGroup.userData.story53DockedWalls = snapshot.dockedWalls;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.shellStatus = 'disposed';
    this.lastSnapshot = null;

    // Detach the extracted shell node before disposing its GPU buffers.
    this.shellRoot.clear();
    if (this.asset) {
      this.asset.dispose();
      this.asset = null;
    }

    this.stationRoot.clear();
    this.root.removeFromParent();
    this.root.clear();
  }

  private async loadShellAsync(): Promise<void> {
    try {
      const asset = await loadStory35RaftAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      const shell = asset.prepRaft;
      this.fitShell(shell);
      this.shellRoot.add(shell);
      this.asset = asset;
      this.shellStatus = 'loaded';
      this.platformGroup.updateMatrixWorld(true);
    } catch (error) {
      if (this.disposed) return;
      this.shellStatus = 'failed';
      console.error('[Story53PlatformSceneAdapter] Platform shell load failed:', error);
    }
  }

  /**
   * Aligns the stand-in deck shell with the 6x5 platform bounds (`width 4.2` along X, `depth 3.5` along Z)
   * using uniform scaling so no new geometry is created and the authored `Y = 0` deck top is preserved.
   */
  private fitShell(shell: THREE.Object3D): void {
    const target = STORY53_PLATFORM_LOCAL_OVERALL_BOUNDS_DEV;
    const box = new THREE.Box3().setFromObject(shell);
    const size = box.getSize(new THREE.Vector3());
    if (size.z > size.x) {
      shell.rotation.y += Math.PI / 2;
    }
    shell.updateMatrixWorld(true);
    box.setFromObject(shell);
    box.getSize(size);
    if (size.x > 1e-4 && size.z > 1e-4) {
      const scale = Math.min(target.width / size.x, target.depth / size.z);
      shell.scale.multiplyScalar(scale);
      shell.updateMatrixWorld(true);
      box.setFromObject(shell);
    }
    const center = box.getCenter(new THREE.Vector3());
    shell.position.x += target.x - center.x;
    shell.position.z += target.z - center.z;
    shell.updateMatrixWorld(true);
  }
}
