/**
 * Story 5-1 canal raft scene adapter. Owner: integration (Claude Opus).
 *
 * Presents `Story51RaftRuntime` state with existing assets only:
 * - raft body: the shipped Story 3-5 bamboo raft shell (`story35-bamboo-rafts-v1.glb`, root
 *   `S35_PrepRaft`, 6.3 × 3.5, deck top Y = 0) loaded through `loadStory35RaftAsset`, rotated so its
 *   long side runs along Z and uniformly scaled into the layout's raft footprint
 *   (`STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV`, 2.8 × 4.9). The original 5-1 raft is a wooden plank
 *   deck; the bamboo shell is a stand-in from existing models (no new or procedural meshes).
 * - raft stations: the host mounts them into `stationRoot` at raft-local positions with its usual
 *   shared-equipment mounting (`mountStaticCourseStations(stationRoot, runtime.localStations())`), so
 *   they move with `raftGroup`.
 * - control state: kept on `raftGroup.userData` (`story51ControlActive`) for HUD/FX hooks. The
 *   observed green corner lights are NOT drawn (no existing light prop asset); see report.
 *
 * Lifecycle (same rules as the other shipped-asset adapters): the load is async; a dispose before
 * it finishes releases the asset and attaches nothing; dispose detaches the shell before releasing
 * the asset once. If the GLB fails, the raft shows no body (stations still mount) and the status
 * reads `failed`.
 */
import * as THREE from 'three';
import { loadStory35RaftAsset, type Story35RaftAsset } from './Story35RaftAsset';
import {
  STORY51_RAFT_DECK_TOP_Y_DEV,
  STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV,
  STORY51_RAFT_TRAVEL_BOUNDS_X_DEV
} from './Story51KitchenLayout';
import type { Story51RaftSnapshot } from './Story51RaftRuntime';

export type Story51RaftShellStatus = 'loading' | 'loaded' | 'failed' | 'disposed' | 'disabled';

export interface Story51RaftSceneAdapterOptions {
  /** Load the existing raft shell GLB (default true). */
  readonly loadShellGlb?: boolean;
}

export class Story51RaftSceneAdapter {
  /** Add to the course group once. */
  public readonly root: THREE.Group;
  /** Moves with the raft offset (X only). */
  public readonly raftGroup: THREE.Group;
  /** Host mounts raft-local stations here. */
  public readonly stationRoot: THREE.Group;
  private readonly shellRoot: THREE.Group;

  private asset: Story35RaftAsset | null = null;
  private shellStatus: Story51RaftShellStatus;
  private disposed = false;

  public constructor(options: Story51RaftSceneAdapterOptions = {}) {
    this.root = new THREE.Group();
    this.root.name = 'Story51CanalRaftAdapter';

    this.raftGroup = new THREE.Group();
    this.raftGroup.name = 'Story51CanalRaft';
    this.raftGroup.userData.story51ControlActive = false;

    this.shellRoot = new THREE.Group();
    this.shellRoot.name = 'Story51CanalRaftShell';

    this.stationRoot = new THREE.Group();
    this.stationRoot.name = 'Story51CanalRaftStations';

    this.raftGroup.add(this.shellRoot, this.stationRoot);
    this.root.add(this.raftGroup);
    this.setRaftOffsetX(STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.initialOffsetX);

    if (options.loadShellGlb === false) {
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

  public getShellStatus(): Story51RaftShellStatus {
    return this.shellStatus;
  }

  public setRaftOffsetX(offsetX: number): void {
    if (this.disposed || !Number.isFinite(offsetX)) return;
    this.raftGroup.position.set(offsetX, STORY51_RAFT_DECK_TOP_Y_DEV, STORY51_RAFT_TRAVEL_BOUNDS_X_DEV.fixedZ);
    this.raftGroup.updateMatrixWorld(true);
  }

  /** Apply a runtime snapshot (offset + control flag). */
  public applySnapshot(snapshot: Story51RaftSnapshot): void {
    if (this.disposed) return;
    this.setRaftOffsetX(snapshot.offsetX);
    this.raftGroup.userData.story51ControlActive = snapshot.controlActive;
    this.raftGroup.userData.story51DockState = snapshot.dockState;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.shellStatus = 'disposed';
    this.releaseShellAsset();
    // Station holders belong to the host's mounting; it unmounts them before calling dispose().
    this.stationRoot.clear();
    this.root.removeFromParent();
    this.root.clear();
  }

  private releaseShellAsset(): void {
    // Detach meshes before releasing the resources owned by the loader.
    this.shellRoot.clear();
    this.asset?.dispose();
    this.asset = null;
  }

  private async loadShellAsync(): Promise<void> {
    try {
      const asset = await loadStory35RaftAsset();
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.asset = asset;
      const shell = asset.prepRaft;
      this.fitShell(shell);
      this.shellRoot.add(shell);
      this.raftGroup.updateMatrixWorld(true);
      this.shellStatus = 'loaded';
    } catch (error) {
      if (this.disposed) return;
      this.releaseShellAsset();
      this.shellStatus = 'failed';
      console.error('[Story51RaftSceneAdapter] Raft shell load failed:', error);
    }
  }

  /**
   * Rotate the shell so its long side runs along Z, then scale uniformly (largest that fits) into the
   * layout raft footprint and centre it on the footprint; deck top stays at the shell's authored Y=0.
   */
  private fitShell(shell: THREE.Object3D): void {
    const target = STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV;
    const box = new THREE.Box3().setFromObject(shell);
    const size = box.getSize(new THREE.Vector3());
    if (size.x > size.z) shell.rotation.y += Math.PI / 2;
    shell.updateMatrixWorld(true);
    box.setFromObject(shell);
    box.getSize(size);
    if (size.x > 1e-4 && size.z > 1e-4) {
      const s = Math.min(target.width / size.x, target.depth / size.z);
      shell.scale.multiplyScalar(s);
      shell.updateMatrixWorld(true);
      box.setFromObject(shell);
    }
    const center = box.getCenter(new THREE.Vector3());
    shell.position.x += target.x - center.x;
    shell.position.z += target.z - center.z;
    shell.updateMatrixWorld(true);
  }
}
