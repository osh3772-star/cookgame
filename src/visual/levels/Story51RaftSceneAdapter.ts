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
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset
} from './Oc2Glb25AssetLoader';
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
  public readonly raftGroup: THREE.Group;
  /** Host mounts raft-local stations here. */
  public readonly stationRoot: THREE.Group;
  private readonly shellRoot: THREE.Group;
  private canalEnvironmentGroup: THREE.Group | null = null;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  private asset: Story35RaftAsset | null = null;
  private plankLanesAsset: LoadedOc2Glb25Asset | null = null;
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

    this.buildCanalEnvironment();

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
    // Detach and release canal environment
    if (this.canalEnvironmentGroup) {
      this.canalEnvironmentGroup.removeFromParent();
      this.canalEnvironmentGroup = null;
    }
    for (const geo of this.ownedGeometries) geo.dispose();
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedMaterials.length = 0;

    // Detach the shell before releasing the shared asset resources.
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
    this.plankLanesAsset?.dispose();
    this.plankLanesAsset = null;
  }

  private async loadShellAsync(): Promise<void> {
    try {
      const plankAsset = await loadOc2Glb25Asset('s51-plank-lanes-v01.glb');
      if (this.disposed) {
        plankAsset?.dispose();
        return;
      }
      const plankShell = plankAsset?.create() ?? null;
      if (plankAsset && plankShell) {
        this.plankLanesAsset = plankAsset;
        plankShell.scale.setScalar(OC2_GLB25_DECISIONS.story51PlankLanesScale);
        plankShell.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(plankShell);
        const center = box.getCenter(new THREE.Vector3());
        const target = STORY51_RAFT_LOCAL_OVERALL_BOUNDS_DEV;
        plankShell.position.set(target.x - center.x, -box.max.y, target.z - center.z);
        this.shellRoot.add(plankShell);
        this.raftGroup.updateMatrixWorld(true);
        this.shellStatus = 'loaded';
        return;
      }
      plankAsset?.dispose();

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

    // Enhance deck top luminance: tune shell materials to bright warm bamboo/pine (0xdeb887, roughness 0.72)
    // so raft stations (white plates, grey counters, dark hobs) contrast vividly against the deck and dark water
    shell.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.color.setHex(0xdeb887);
        mat.roughness = 0.72;
        mat.metalness = 0.0;
        mesh.material = mat;
        this.ownedMaterials.push(mat);
      }
    });

    shell.updateMatrixWorld(true);
  }

  private buildCanalEnvironment(): void {
    this.canalEnvironmentGroup = new THREE.Group();
    this.canalEnvironmentGroup.name = 'Story51CanalEnvironment';
    this.root.add(this.canalEnvironmentGroup);

    // 1. Wide deep teal canal water plane so off-camera edges never show an empty void.
    const waterGeo = this.trackGeo(new THREE.PlaneGeometry(24, 18));
    const waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x114f6b,
        roughness: 0.18,
        metalness: 0.08
      })
    );
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.22, 0.35);
    this.canalEnvironmentGroup.add(water);

    // 2. Fixed stone-and-timber quay floors behind the left/right bank workstations (top flush at Y=0).
    const bankDeckGeo = this.trackGeo(new THREE.BoxGeometry(5.6, 0.28, 12.6));
    const bankDeckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c4f44,
        roughness: 0.88,
        metalness: 0.04
      })
    );
    const leftBankDeck = new THREE.Mesh(bankDeckGeo, bankDeckMat);
    leftBankDeck.name = 'Story51LeftQuayDeck';
    leftBankDeck.position.set(-5.65, -0.14, 0.35);
    leftBankDeck.receiveShadow = true;
    const rightBankDeck = new THREE.Mesh(bankDeckGeo, bankDeckMat);
    rightBankDeck.name = 'Story51RightQuayDeck';
    rightBankDeck.position.set(5.65, -0.14, 0.35);
    rightBankDeck.receiveShadow = true;
    this.canalEnvironmentGroup.add(leftBankDeck, rightBankDeck);

    // 3. Canal quay stone walls on left (X = -2.85) and right (X = +2.85)
    const curbGeo = this.trackGeo(new THREE.BoxGeometry(0.15, 0.32, 9.6));
    const curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3a454a,
        roughness: 0.85,
        metalness: 0.05
      })
    );
    const leftCurb = new THREE.Mesh(curbGeo, curbMat);
    leftCurb.position.set(-2.85, -0.06, 0.35);
    const rightCurb = new THREE.Mesh(curbGeo, curbMat);
    rightCurb.position.set(2.85, -0.06, 0.35);
    this.canalEnvironmentGroup.add(leftCurb, rightCurb);

    // 4. Decorative bridges safely outside station bounds:
    // North bridge facade at Z = -3.5 (clearance 0.85m to Z = -2.45 north counters)
    const bridgeGeo = this.trackGeo(new THREE.BoxGeometry(5.8, 0.6, 0.4));
    const northBridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4a3c30,
        roughness: 0.85
      })
    );
    const northBridge = new THREE.Mesh(bridgeGeo, northBridgeMat);
    northBridge.position.set(0, 0.2, -3.5);

    // South red parapet bridge facade at Z = +3.6 (clearance 0.95m to Z = +2.45 south counters)
    const southBridgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa33226,
        roughness: 0.8
      })
    );
    const southBridge = new THREE.Mesh(bridgeGeo, southBridgeMat);
    southBridge.position.set(0, 0.2, 3.6);
    this.canalEnvironmentGroup.add(northBridge, southBridge);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }
}
