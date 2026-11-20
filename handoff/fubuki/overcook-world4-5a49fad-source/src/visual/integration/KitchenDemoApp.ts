import * as THREE from 'three';
import kitchenGreyFixture from '../../../fixtures/kitchen-grey.json';
import type {
  ChefColorVariant,
  DispatchedActionEvent,
  IFxSystem,
  QualityTier,
  Vec3Tuple
} from '../contracts-bridge';
import { AssetStore } from '../assets/AssetStore';
import type { ClonedChefInstance } from '../assets/chef-instancing';
import {
  computeGeometryHash,
  computeRigSignature,
  computeSocketSignature
} from '../assets/rig-signature';
import { AttachmentSystem } from '../attachments/AttachmentSystem';
import { KitchenCameraRig, type CameraPresetName } from '../camera/KitchenCameraRig';
import { ChefVisual } from '../chef/ChefVisual';
import { DevPanel } from '../dev-panel/DevPanel';
import { ProxyFxFallback } from '../host/ProxyFxFallback';
import { QualityManager } from '../host/QualityManager';
import { SceneHost } from '../host/SceneHost';
import { KeyboardInput, type DiscreteInputCommand } from '../input/KeyboardInput';
import { TouchPadOverlay } from '../input/TouchPadOverlay';
import { KitchenLighting } from '../lighting/KitchenLighting';
import { applyMaterialPresetsToRoot } from '../lighting/MaterialPresetApplier';
import { MovementController, type ActorTransformXZ } from '../movement/MovementController';
import { GateScenarioRunner, type GateCheckReport } from '../preview/GateScenarioRunner';
import { PreviewController } from '../preview/PreviewController';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import { TimelineClock } from '../timeline/TimelineClock';
import { TrajectorySystem } from '../trajectories/TrajectorySystem';
import { ViewportLayout } from '../viewport/ViewportLayout';

interface ChefRuntimeSlot {
  readonly actorId: string;
  readonly variant: ChefColorVariant;
  readonly instance: ClonedChefInstance;
  readonly visual: ChefVisual;
  readonly transform: ActorTransformXZ;
  pendingPickupPropId: string | null;
  pendingPutdownSurfacePos: Vec3Tuple | null;
  pendingThrowTargetPos: Vec3Tuple | null;
}

const SPAWN_CONFIGS: readonly {
  actorId: string;
  variant: ChefColorVariant;
  x: number;
  z: number;
  yaw: number;
}[] = [
  { actorId: 'chef_1', variant: 'blue', x: -2.5, z: 1.5, yaw: 0 },
  { actorId: 'chef_2', variant: 'red', x: -1.5, z: -1.42, yaw: 0 },
  { actorId: 'chef_3', variant: 'yellow', x: 1.5, z: 1.5, yaw: Math.PI },
  { actorId: 'chef_4', variant: 'green', x: 3.5, z: -1.8, yaw: Math.PI }
];

export type FxSystemFactory = (sceneParent: THREE.Object3D) => IFxSystem;

export interface GreyboxKitchenHandle {
  readonly group: THREE.Group;
  dispose: () => void;
}

/**
 * Procedural Card T07 greybox kitchen builder driven directly by `fixtures/kitchen-grey.json`.
 */
export function buildGreyboxKitchenFromFixture(): GreyboxKitchenHandle {
  const group = new THREE.Group();
  group.name = 'T07_GreyboxKitchenRoot';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const [sizeX, sizeZ] = kitchenGreyFixture.floor.size_xz;
  const thicknessY = kitchenGreyFixture.floor.thickness_y;
  const tileSize = kitchenGreyFixture.floor.tile_size;
  const [floorCenterX, floorTopY, floorCenterZ] = kitchenGreyFixture.floor.position;

  const cols = Math.round(sizeX / tileSize);
  const rows = Math.round(sizeZ / tileSize);
  const tileGeom = new THREE.BoxGeometry(tileSize, thicknessY, tileSize);
  const tileMatLight = new THREE.MeshStandardMaterial({
    color: '#C8BFB2',
    roughness: 0.78,
    metalness: 0.0
  });
  const tileMatDark = new THREE.MeshStandardMaterial({
    color: '#B9B0A2',
    roughness: 0.78,
    metalness: 0.0
  });
  geometries.push(tileGeom);
  materials.push(tileMatLight, tileMatDark);

  const floorGroup = new THREE.Group();
  floorGroup.name = 'grey_floor_tiles';
  const startX = floorCenterX - sizeX * 0.5 + tileSize * 0.5;
  const startZ = floorCenterZ - sizeZ * 0.5 + tileSize * 0.5;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = new THREE.Mesh(tileGeom, (r + c) % 2 === 0 ? tileMatLight : tileMatDark);
      tile.position.set(startX + c * tileSize, floorTopY - thicknessY * 0.5, startZ + r * tileSize);
      tile.receiveShadow = true;
      tile.castShadow = false;
      floorGroup.add(tile);
    }
  }
  group.add(floorGroup);

  for (const block of kitchenGreyFixture.greybox_blocks) {
    const geom = new THREE.BoxGeometry(block.size[0], block.size[1], block.size[2]);
    const mat = new THREE.MeshStandardMaterial({
      color: block.color,
      roughness: 0.72,
      metalness: 0.05
    });
    geometries.push(geom);
    materials.push(mat);

    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = block.id;
    mesh.position.set(block.center[0], block.center[1], block.center[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  for (const [key, coords] of Object.entries(kitchenGreyFixture.surface_markers)) {
    const marker = new THREE.Object3D();
    marker.name = `marker_${key}`;
    marker.position.set(coords[0], coords[1], coords[2]);
    group.add(marker);
  }

  let disposed = false;
  return {
    group,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    }
  };
}

const CHOP_WORK_POINT: Vec3Tuple = [-1.5, 0.84, -0.42];
const COUNTER_THROW_TARGET: Vec3Tuple = [1.5, 0.80, -0.5];
const FLOOR_THROW_TARGET: Vec3Tuple = [1.5, 0.0, 2.0];
const KNIFE_REST_POS: Vec3Tuple = [-1.26, 0.84, -0.42];

const COUNTER_PUTDOWN_SPOTS: readonly Vec3Tuple[] = [
  [-1.5, 0.84, -0.42], // Chop board work_point
  [-2.5, 0.80, -0.5],  // Staging left
  [1.5, 0.80, -0.5],   // Empty target right
  [2.5, 0.80, -0.5],   // Plate counter
  [-3.5, 0.80, -3.5],  // North aux L
  [-1.5, 0.80, -3.5]   // North prep
];

/**
 * Top-level integrated Web 3D Kitchen Visual Demo Candidate (Cards T05..T26, G1/G2/G3-Proxy).
 * Connects all W modules under a single SceneHost loop without adding game rules/scores/timers.
 */
export class KitchenDemoApp {
  public readonly assetStore: AssetStore;
  public readonly clock = new TimelineClock();
  public readonly dispatcher = new ActionEventDispatcher();
  public readonly qualityManager = new QualityManager();

  private scene!: THREE.Scene;
  private kitchenMesh: THREE.Group | null = null;
  private greyboxKitchen: GreyboxKitchenHandle | null = null;
  private worldPropsRoot!: THREE.Group;
  private gizmoGroup!: THREE.Group;
  private lighting!: KitchenLighting;
  private cameraRig!: KitchenCameraRig;
  private fxSystem!: IFxSystem;
  private readonly customFxFactory?: FxSystemFactory;
  private trajectorySystem!: TrajectorySystem;
  private attachmentSystem!: AttachmentSystem;
  private movementController!: MovementController;
  private previewController!: PreviewController;

  private host: SceneHost | null = null;
  private keyboard: KeyboardInput | null = null;
  private touchPad: TouchPadOverlay | null = null;
  private viewportLayout: ViewportLayout | null = null;
  private devPanel: DevPanel | null = null;

  private readonly chefs = new Map<string, ChefRuntimeSlot>();
  private readonly socketGizmoMarkers: { target: THREE.Object3D; helper: THREE.AxesHelper }[] = [];
  private throwTargetMarker: THREE.Mesh | null = null;
  private readonly gateRunner = new GateScenarioRunner();

  private gizmosVisible = false;
  private greyboxMode = false;
  private baseBadgeText = 'PROXY SET';
  private throwTargetMode: 'counter' | 'floor' = 'counter';
  private dummyPatrolTimeSec = 0;
  private viewportLabel = '1280x720 (Landscape)';
  private readonly recentEvents: string[] = [];
  private telemetryRefreshTimer = 0;
  private isSwitchingAssetSet = false;
  private isDisposed = false;

  constructor(
    private readonly stageContainer: HTMLElement,
    customAssetStore?: AssetStore,
    customFxFactory?: FxSystemFactory
  ) {
    this.assetStore = customAssetStore ?? new AssetStore();
    this.customFxFactory = customFxFactory;
  }

  /**
   * Minimal T04/T05/G1 standalone roundtrip GLB viewer (`?roundtrip=/fixtures/assets/roundtrip/chef.glb`).
   * Renders 1u scale grid, +Z/+X/+Y origin axes, the 1-clip (`walk`) roundtrip GLB, and socket gizmo.
   */
  public async initRoundtripFixture(glbUrl: string, expectedSha256?: string): Promise<void> {
    const errorBanner = document.getElementById('error-banner');
    try {
      const info = await this.assetStore.inspectRoundtripFixtureGlb(glbUrl, expectedSha256);

      const badge = document.getElementById('asset-badge');
      if (badge) {
        badge.textContent = `G1 ROUNDTRIP (${info.clipNames.join(', ')} · ${info.sha256.slice(0, 8)})`;
      }

      this.scene = new THREE.Scene();
      this.lighting = new KitchenLighting();
      this.scene.add(this.lighting.group);

      const grid = new THREE.GridHelper(10, 10, '#6B7280', '#D1D5DB');
      this.scene.add(grid);
      const originAxes = new THREE.AxesHelper(1.0); // Exact 1u reference axes
      this.scene.add(originAxes);
      this.scene.add(info.scene);

      const mixer = new THREE.AnimationMixer(info.scene);
      const walkClip =
        info.animations.find((a) => a.name === 'walk') ??
        info.animations.find((a) => a.name.toLowerCase() === 'walk_inplace') ??
        info.animations[0];
      if (walkClip) {
        mixer.clipAction(walkClip).play();
      }

      const sockAxes = new THREE.AxesHelper(0.25);
      const handSock = info.scene.getObjectByName('hand_r_socket');
      if (handSock) {
        handSock.add(sockAxes);
      }

      this.host = new SceneHost(
        this.stageContainer,
        (rawDt) => {
          const dt = this.clock.tickLive(rawDt);
          mixer.update(dt);
          this.cameraRig.update();
          this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
        },
        (w, h) => {
          this.cameraRig.resize(w, h);
        },
        () => {
          mixer.stopAllAction();
          grid.geometry.dispose();
          (grid.material as THREE.Material).dispose();
          originAxes.dispose();
          sockAxes.dispose();
          this.lighting.dispose();
        }
      );
      KitchenLighting.configureRenderer(this.host.renderer);
      this.cameraRig = new KitchenCameraRig(this.host.renderer.domElement);
      this.cameraRig.setDebugOrbitEnabled(true);
      this.viewportLayout = new ViewportLayout(this.stageContainer, (w, h) => {
        this.host?.resize(w, h);
      });
      this.host.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (errorBanner) {
        errorBanner.style.display = 'block';
        errorBanner.textContent = `[G1 Roundtrip GLB 오류]\n${msg}`;
      }
      throw err;
    }
  }

  public async init(activeSetPointerUrl = '/assets/active-set.json'): Promise<void> {
    const errorBanner = document.getElementById('error-banner');
    try {
      const bundle = await this.assetStore.loadActiveSet(activeSetPointerUrl);

      this.baseBadgeText = bundle.manifest.isProxy
        ? `PROXY SET (${bundle.manifest.assetSetId})`
        : `FINAL SET (${bundle.manifest.assetSetId})`;
      this.refreshAssetBadge();

      this.host = new SceneHost(
        this.stageContainer,
        (rawDt) => this.tickFrame(rawDt),
        (w, h) => this.handleViewportResize(w, h),
        () => this.disposeInternalSceneOnly()
      );
      KitchenLighting.configureRenderer(this.host.renderer);
      this.cameraRig = new KitchenCameraRig(this.host.renderer.domElement);
      this.host.bindChefCountHandler((c) => this.setChefCount(c));

      await this.buildSceneGraphFromLoadedBundle(1);

      this.keyboard = new KeyboardInput(window);
      this.touchPad = new TouchPadOverlay(this.stageContainer);
      this.devPanel = new DevPanel(this.stageContainer, {
        onPlayClip: (clip) => {
          const c1 = this.chefs.get('chef_1');
          if (c1) {
            if (clip === 'chop') {
              this.attachmentSystem.grip('chef_1', 'knife_01', 'hand_r_socket');
            }
            c1.visual.playAction(clip, 0.08);
          }
        },
        onSetSpeed: (s) => {
          this.clock.setPlaybackRate(s);
          this.previewController.setPlaybackRate(s);
        },
        onSetPaused: (p) => {
          this.clock.setPaused(p);
          if (p) this.previewController.pause();
          else if (this.previewController.isActive()) this.previewController.play();
        },
        onSetPreviewMode: (enabled) => {
          if (enabled) this.setChefCount(1);
          this.previewController.setActive(enabled);
        },
        onSeekPreview: (t) => {
          this.previewController.seek(t);
        },
        onRunSeekRoundtripCheck: () => this.verifySeekDeterminism(),
        onToggleGizmos: (v) => this.setGizmosVisible(v),
        onToggleFx: (en) => this.fxSystem.setEnabled(en),
        onSetChefCount: (count) => this.setChefCount(count),
        onRemoveFourthChefTest: () => this.removeSingleChefKeepOthers('chef_4'),
        onRebuildSceneTest: async () => {
          await this.rebuildSceneCycle(this.chefs.size >= 4 ? 4 : 1);
        },
        onSetCameraPreset: (preset: CameraPresetName) => this.cameraRig.setPreset(preset),
        onToggleDebugOrbit: (en) => this.cameraRig.setDebugOrbitEnabled(en),
        onSetQualityTier: (tier: QualityTier) =>
          this.qualityManager.applyTier(
            tier,
            this.host?.renderer ?? null,
            this.lighting,
            this.fxSystem,
            window.devicePixelRatio || 1
          ),
        onToggleTouchControls: (v) => this.touchPad?.setForceVisible(v),
        onToggleGreyboxKitchen: (en) => this.setGreyboxKitchenMode(en),
        onSwitchAssetSet: async (manifestUrl) => this.switchAssetSet(manifestUrl),
        onRunG2Check: () => this.runG2VerificationSuite().summary,
        onRunG3Check: () => this.runG3VerificationSuite().summary
      });

      const hudToggle = document.getElementById('btn-toggle-dev');
      if (hudToggle) {
        hudToggle.onclick = () => this.devPanel?.toggleVisible();
      }

      this.viewportLayout = new ViewportLayout(this.stageContainer, (w, h) => {
        this.host?.resize(w, h);
      });

      this.qualityManager.applyTier(
        'high',
        this.host.renderer,
        this.lighting,
        this.fxSystem,
        window.devicePixelRatio || 1
      );

      this.host.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (errorBanner) {
        errorBanner.style.display = 'block';
        errorBanner.textContent = `[에셋/런타임 검증 오류]\n${msg}`;
      }
      throw err;
    }
  }

  /**
   * Rebuilds the entire 3D scene graph in-place (used for V12 3x lifecycle leak verification).
   */
  public async rebuildSceneCycle(chefCount: 1 | 4 = 1): Promise<void> {
    this.disposeSceneGraphObjects();
    await this.buildSceneGraphFromLoadedBundle(chefCount);
    this.qualityManager.applyTier(
      this.qualityManager.getTier(),
      this.host?.renderer ?? null,
      this.lighting,
      this.fxSystem,
      window.devicePixelRatio || 1
    );
  }

  /**
   * Hot-swaps the loaded immutable asset set (e.g. `pilot-e-m-v0.1` <-> `proxy-v0.1`)
   * without leaking shared GPU geometries/materials/textures.
   */
  public async switchAssetSet(manifestUrl: string): Promise<string> {
    const prevChefCount: 1 | 4 = this.chefs.size >= 4 ? 4 : 1;
    this.isSwitchingAssetSet = true;
    this.host?.stop();
    try {
      this.disposeSceneGraphObjects();
      const bundle = await this.assetStore.loadSet(manifestUrl);
      this.baseBadgeText = bundle.manifest.isProxy
        ? `PROXY SET (${bundle.manifest.assetSetId})`
        : `FINAL SET (${bundle.manifest.assetSetId})`;
      this.refreshAssetBadge();
      await this.buildSceneGraphFromLoadedBundle(prevChefCount);
      this.qualityManager.applyTier(
        this.qualityManager.getTier(),
        this.host?.renderer ?? null,
        this.lighting,
        this.fxSystem,
        window.devicePixelRatio || 1
      );
      this.pushEventLog(`switchSet -> ${bundle.manifest.assetSetId}`);
      return bundle.manifest.assetSetId;
    } finally {
      this.isSwitchingAssetSet = false;
      if (!this.isDisposed) {
        this.host?.start();
      }
    }
  }

  public runG2VerificationSuite(): GateCheckReport {
    this.setChefCount(1);
    const report = this.gateRunner.runG2SequenceCheck(
      this.previewController,
      this.attachmentSystem,
      this.fxSystem,
      () => this.captureDeterministicStateSignature()
    );
    this.pushEventLog(report.summary);
    return report;
  }

  public runG3VerificationSuite(): GateCheckReport {
    const bundle = this.assetStore.getLoadedBundle();
    const clipNames = bundle.chefAnimations.map((a) => a.name);
    const report = this.gateRunner.runG3CandidateCheck(
      this.previewController,
      this.attachmentSystem,
      this.fxSystem,
      clipNames,
      (c) => this.setChefCount(c),
      () => this.chefs.size
    );
    this.pushEventLog(report.summary);
    return report;
  }

  public async getChefRigSignatures(): Promise<{
    rigSignature: string;
    socketSignature: string;
    geometryHash: string;
    triangleCount: number;
  } | null> {
    const targetRoot =
      this.assetStore.getChefTemplateScene() ?? this.chefs.get('chef_1')?.instance.rigRoot;
    if (!targetRoot) return null;
    const [rigRes, sockRes, geomRes] = await Promise.all([
      computeRigSignature(targetRoot),
      computeSocketSignature(targetRoot),
      computeGeometryHash(targetRoot)
    ]);
    return {
      rigSignature: rigRes.rigSignature,
      socketSignature: sockRes.socketSignature,
      geometryHash: geomRes.geometryHash,
      triangleCount: geomRes.triangleCount
    };
  }

  public setChefCount(count: 1 | 4): void {
    const bundle = this.assetStore.getLoadedBundle();
    if (count === 1) {
      for (const id of ['chef_2', 'chef_3', 'chef_4']) {
        this.removeSingleChefKeepOthers(id);
      }
      if (!this.chefs.has('chef_1')) {
        this.spawnChefSlot(SPAWN_CONFIGS[0], bundle.chefAnimations, bundle.clipEvents);
      }
    } else {
      for (const cfg of SPAWN_CONFIGS) {
        if (!this.chefs.has(cfg.actorId)) {
          this.spawnChefSlot(cfg, bundle.chefAnimations, bundle.clipEvents);
        }
      }
      // Give chefs distinct initial visual states for V08 verification
      this.chefs.get('chef_2')?.visual.playAction('chop', 0.05);
      this.attachmentSystem.grip('chef_2', 'knife_01', 'hand_r_socket');
      this.chefs.get('chef_3')?.visual.playAction('walk', 0.05);
      this.chefs.get('chef_4')?.visual.playAction('idle', 0.05);
    }
    this.rebuildSocketGizmos();
  }

  public removeSingleChefKeepOthers(actorId: string): void {
    const slot = this.chefs.get(actorId);
    if (!slot) return;
    if (this.attachmentSystem.getPropEntry('knife_01')?.holderActorId === actorId) {
      this.attachmentSystem.releaseToWorld('knife_01', KNIFE_REST_POS, [0, 0, 0, 1]);
    }
    this.attachmentSystem.unregisterActor(actorId);
    slot.visual.dispose();
    this.assetStore.releaseChef(actorId);
    this.chefs.delete(actorId);
    this.rebuildSocketGizmos();
  }

  public setGizmosVisible(visible: boolean): void {
    this.gizmosVisible = visible;
    this.gizmoGroup.visible = visible;
    for (const slot of this.chefs.values()) {
      slot.visual.setForwardGizmoVisible(visible);
    }
  }

  public isGreyboxKitchenMode(): boolean {
    return this.greyboxMode;
  }

  public setGreyboxKitchenMode(enabled: boolean): void {
    this.greyboxMode = enabled;
    if (this.kitchenMesh) {
      this.kitchenMesh.visible = !enabled;
    }
    if (this.greyboxKitchen) {
      this.greyboxKitchen.group.visible = enabled;
    }
    this.refreshAssetBadge();
  }

  private refreshAssetBadge(): void {
    const badge = document.getElementById('asset-badge');
    if (badge) {
      badge.textContent = this.greyboxMode
        ? `${this.baseBadgeText} · T07 GREYBOX`
        : this.baseBadgeText;
    }
  }

  /**
   * Executes V09 `0.8s -> 0.2s -> 0.8s` deterministic seek roundtrip check and returns summary.
   */
  public verifySeekDeterminism(): string {
    this.previewController.setActive(true);
    this.previewController.seek(0.8);
    const snapA = this.captureDeterministicStateSignature();
    this.previewController.seek(0.2);
    const snapMid = this.captureDeterministicStateSignature();
    this.previewController.seek(0.8);
    const snapB = this.captureDeterministicStateSignature();

    const exactMatch = snapA === snapB && snapA !== snapMid;
    return exactMatch
      ? `PASS (0.8→0.2→0.8 일치: tomato=${this.attachmentSystem.getPropState('tomato_01')}, FX=${this.fxSystem.getActiveParticleCount()})`
      : `FAIL (불일치: A=${snapA} vs B=${snapB})`;
  }

  public captureDeterministicStateSignature(): string {
    const c1 = this.chefs.get('chef_1');
    const tomato = this.attachmentSystem.getPropEntry('tomato_01');
    const handPos = new THREE.Vector3();
    c1?.visual.getSocket('carry_socket')?.getWorldPosition(handPos);
    const propPos = new THREE.Vector3();
    tomato?.object3d.getWorldPosition(propPos);

    return JSON.stringify({
      chefPos: c1 ? [+c1.actorId.length, +c1.instance.actorRoot.position.x.toFixed(4), +c1.instance.actorRoot.position.z.toFixed(4)] : null,
      clip: c1?.visual.getCurrentClip(),
      carryWorld: [+handPos.x.toFixed(4), +handPos.y.toFixed(4), +handPos.z.toFixed(4)],
      tomatoState: tomato?.state,
      tomatoChopped: tomato?.isChopped,
      tomatoWorld: [+propPos.x.toFixed(4), +propPos.y.toFixed(4), +propPos.z.toFixed(4)],
      fxCount: this.fxSystem.getActiveParticleCount()
    });
  }

  public triggerPlayerCommand(cmd: DiscreteInputCommand): void {
    this.handleCommand(cmd);
  }

  public getTelemetrySnapshot() {
    return this.qualityManager.getTelemetry(this.host?.renderer ?? null, this.fxSystem);
  }

  public getEnvironmentSteamOrigin(): Vec3Tuple {
    try {
      const layout = this.assetStore.getLoadedBundle().environmentLayout as {
        stations?: { id?: string; fx_emitter?: { world_position?: Vec3Tuple } }[];
      };
      const stove = layout.stations?.find((s) => s.id === 'N2_stove_pot');
      if (stove?.fx_emitter?.world_position) {
        return stove.fx_emitter.world_position;
      }
    } catch {
      // Fallback before bundle loads
    }
    return [-2.5, 1.08, -3.5];
  }

  public locatePropWorldPosition(propId: string, target: THREE.Vector3): boolean {
    const entry = this.attachmentSystem?.getPropEntry(propId);
    if (!entry || !entry.object3d.visible) {
      return false;
    }
    entry.object3d.getWorldPosition(target);
    return true;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.viewportLayout?.dispose();
    this.keyboard?.dispose();
    this.touchPad?.dispose();
    this.devPanel?.dispose();
    this.host?.dispose();
    this.cameraRig?.dispose();
    this.assetStore.dispose();
  }

  private async buildSceneGraphFromLoadedBundle(chefCount: 1 | 4): Promise<void> {
    const bundle = this.assetStore.getLoadedBundle();
    this.scene = new THREE.Scene();
    this.scene.name = 'OvercookedWeb3DDemoScene';

    this.lighting = new KitchenLighting();
    this.scene.add(this.lighting.group);

    const kitchenMesh = this.assetStore.instantiateKitchen();
    applyMaterialPresetsToRoot(kitchenMesh);
    kitchenMesh.visible = !this.greyboxMode;
    this.kitchenMesh = kitchenMesh;
    this.scene.add(kitchenMesh);

    const greybox = buildGreyboxKitchenFromFixture();
    greybox.group.visible = this.greyboxMode;
    this.greyboxKitchen = greybox;
    this.scene.add(greybox.group);

    this.worldPropsRoot = new THREE.Group();
    this.worldPropsRoot.name = 'WorldPropsRoot';
    this.scene.add(this.worldPropsRoot);

    this.gizmoGroup = new THREE.Group();
    this.gizmoGroup.name = 'InspectionGizmos';
    this.gizmoGroup.visible = this.gizmosVisible;
    this.scene.add(this.gizmoGroup);

    this.fxSystem = this.customFxFactory
      ? this.customFxFactory(this.scene)
      : (() => {
          const proxyFx = new ProxyFxFallback(128);
          this.scene.add(proxyFx.root);
          return proxyFx;
        })();

    this.trajectorySystem = new TrajectorySystem();
    this.attachmentSystem = new AttachmentSystem(this.worldPropsRoot, this.trajectorySystem);

    this.movementController = new MovementController({
      moveSpeedUnitsPerSec: 3.6,
      carrySpeedUnitsPerSec: 3.1,
      turnSpeedRadPerSec: 14.0,
      chefRadius: 0.32,
      boundsMinXZ: [-4.65, -2.65],
      boundsMaxXZ: [4.65, 3.65],
      obstacles: [
        { id: 'col_north_bank', minX: -5.0, maxX: 5.0, minZ: -4.0, maxZ: -3.0 },
        { id: 'col_island_center_left', minX: -3.0, maxX: -1.0, minZ: -1.0, maxZ: 0.0 },
        { id: 'col_island_center_right', minX: 1.0, maxX: 3.0, minZ: -1.0, maxZ: 0.0 }
      ]
    });

    // Spawn bounded props matching layout-proposal.json
    const getSpec = (id: string) => {
      const s = bundle.propSpecs.get(id);
      if (!s) throw new Error(`Missing prop spec '${id}'`);
      return s;
    };

    this.attachmentSystem.registerProp(
      'pot_01',
      getSpec('pot'),
      this.assetStore.instantiatePropMesh('pot'),
      [-2.5, 0.80, -3.5]
    );
    this.attachmentSystem.registerProp(
      'knife_01',
      getSpec('knife'),
      this.assetStore.instantiatePropMesh('knife'),
      KNIFE_REST_POS
    );
    this.attachmentSystem.registerProp(
      'plate_01',
      getSpec('plate'),
      this.assetStore.instantiatePropMesh('plate'),
      [2.5, 0.80, -0.5]
    );
    this.attachmentSystem.registerProp(
      'tomato_01',
      getSpec('tomato_whole'),
      this.assetStore.instantiatePropMesh('tomato_whole'),
      [-2.5, 0.80, -0.5],
      [0, 0, 0, 1],
      this.assetStore.instantiatePropMesh('tomato_chopped')
    );
    this.attachmentSystem.registerProp(
      'lettuce_01',
      getSpec('lettuce_whole'),
      this.assetStore.instantiatePropMesh('lettuce_whole'),
      [2.5, 0.80, -3.5],
      [0, 0, 0, 1],
      this.assetStore.instantiatePropMesh('lettuce_chopped')
    );
    this.attachmentSystem.registerProp(
      'mushroom_01',
      getSpec('mushroom_whole'),
      this.assetStore.instantiatePropMesh('mushroom_whole'),
      [3.5, 0.80, -3.5],
      [0, 0, 0, 1],
      this.assetStore.instantiatePropMesh('mushroom_chopped')
    );

    // Spawn initial chef(s)
    this.spawnChefSlot(SPAWN_CONFIGS[0], bundle.chefAnimations, bundle.clipEvents);
    this.attachmentSystem.saveSnapshot('initial_scene');

    this.previewController = new PreviewController(
      () => this.chefs.get('chef_1')?.visual,
      this.attachmentSystem,
      this.trajectorySystem,
      this.fxSystem,
      'initial_scene'
    );

    // Static surface gizmos (work_point, counter target, floor target)
    for (const pt of [CHOP_WORK_POINT, COUNTER_THROW_TARGET, FLOOR_THROW_TARGET]) {
      const axes = new THREE.AxesHelper(0.28);
      axes.position.set(pt[0], pt[1] + 0.02, pt[2]);
      this.gizmoGroup.add(axes);
    }

    const ringGeom = new THREE.RingGeometry(0.18, 0.25, 24);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#F59E0B', side: THREE.DoubleSide });
    this.throwTargetMarker = new THREE.Mesh(ringGeom, ringMat);
    this.updateThrowTargetMarker();
    this.gizmoGroup.add(this.throwTargetMarker);

    if (chefCount === 4) {
      this.setChefCount(4);
    } else {
      this.rebuildSocketGizmos();
    }
  }

  private spawnChefSlot(
    cfg: (typeof SPAWN_CONFIGS)[number],
    animations: readonly THREE.AnimationClip[],
    clipEvents: ReturnType<AssetStore['getLoadedBundle']>['clipEvents']
  ): ChefRuntimeSlot {
    const inst = this.assetStore.instantiateChef(cfg.actorId, cfg.variant);
    inst.actorRoot.position.set(cfg.x, 0, cfg.z);
    inst.actorRoot.rotation.set(0, cfg.yaw, 0);
    this.scene.add(inst.actorRoot);

    const visual = new ChefVisual(
      cfg.actorId,
      inst.actorRoot,
      inst.rigRoot,
      animations,
      clipEvents,
      this.dispatcher
    );
    visual.setForwardGizmoVisible(this.gizmosVisible);

    const handRSock = visual.getSocket('hand_r_socket');
    const carrySock = visual.getSocket('carry_socket');
    if (handRSock && carrySock) {
      this.attachmentSystem.registerActorSockets(cfg.actorId, {
        hand_r_socket: handRSock,
        carry_socket: carrySock
      });
    }

    const slot: ChefRuntimeSlot = {
      actorId: cfg.actorId,
      variant: cfg.variant,
      instance: inst,
      visual,
      transform: {
        x: cfg.x,
        z: cfg.z,
        yawRad: cfg.yaw,
        speedUnitsPerSec: 0,
        isMoving: false
      },
      pendingPickupPropId: null,
      pendingPutdownSurfacePos: null,
      pendingThrowTargetPos: null
    };
    this.chefs.set(cfg.actorId, slot);
    return slot;
  }

  private rebuildSocketGizmos(): void {
    for (const item of this.socketGizmoMarkers) {
      this.gizmoGroup.remove(item.helper);
      item.helper.dispose();
    }
    this.socketGizmoMarkers.length = 0;

    for (const slot of this.chefs.values()) {
      for (const sName of ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const) {
        const sock = slot.visual.getSocket(sName);
        if (sock) {
          const helper = new THREE.AxesHelper(0.18);
          this.gizmoGroup.add(helper);
          this.socketGizmoMarkers.push({ target: sock, helper });
        }
      }
    }
  }

  /**
   * Exact 7-stage single-loop frame execution (Appendix E6).
   */
  private tickFrame(rawDtSec: number): void {
    if (this.isDisposed || this.isSwitchingAssetSet || !this.assetStore.hasLoadedBundle()) {
      return;
    }
    const frameStartMs = performance.now();

    // Drain discrete commands
    const cmds: DiscreteInputCommand[] = [
      ...(this.keyboard ? this.keyboard.drainCommands() : []),
      ...(this.touchPad ? this.touchPad.drainCommands() : [])
    ];
    for (const cmd of cmds) {
      this.handleCommand(cmd);
    }

    if (this.previewController.isActive()) {
      this.previewController.update(rawDtSec);
      this.scene.updateMatrixWorld(true);
      this.syncSocketGizmos();
      this.cameraRig.update();
      if (this.host) {
        this.host.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      }
      this.recordAndRefreshHud(rawDtSec, frameStartMs);
      return;
    }

    const scaledDt = this.clock.tickLive(rawDtSec);

    // --- STAGE 1: Input & Planar Movement (`ActorRoot` only) ---
    const kbAxes = this.keyboard ? this.keyboard.getMoveAxes() : [0, 0];
    const tpAxes = this.touchPad ? this.touchPad.getMoveAxes() : [0, 0];
    const moveX = Math.abs(tpAxes[0]) > Math.abs(kbAxes[0]) ? tpAxes[0] : kbAxes[0];
    const moveY = Math.abs(tpAxes[1]) > Math.abs(kbAxes[1]) ? tpAxes[1] : kbAxes[1];

    const player = this.chefs.get('chef_1');
    if (player && scaledDt > 0) {
      const isCarrying = this.attachmentSystem.getHeldPropId('chef_1') !== null;

      // Moving away while chopping cleanly exits looping chop
      if (player.visual.getCurrentClip() === 'chop' && Math.hypot(moveX, moveY) > 0.15) {
        this.releaseKnifeBackToBoard('chef_1');
        player.visual.setLocomotion(true, isCarrying, 1.0, true);
      }

      if (!player.visual.isPlayingOneShotAction()) {
        this.movementController.step(
          player.transform,
          moveX,
          moveY,
          this.cameraRig.getYawRad(),
          isCarrying,
          scaledDt
        );
        player.instance.actorRoot.position.set(player.transform.x, 0, player.transform.z);
        player.instance.actorRoot.rotation.set(0, player.transform.yawRad, 0);
        const speedRatio = player.transform.speedUnitsPerSec / (isCarrying ? 3.1 : 3.6);
        player.visual.setLocomotion(player.transform.isMoving, isCarrying, speedRatio);
      } else {
        player.transform.speedUnitsPerSec = 0;
        player.transform.isMoving = false;
      }
    }

    // Autonomous 60-second patrol for dummy chefs 2..4 when in 4-chef mode (Appendix B11)
    if (scaledDt > 0 && this.chefs.size > 1) {
      this.stepDummyChefs(scaledDt);
    }

    // --- STAGE 2 & 5 (Sub-frame synced): Animation + Exact Event Pose Evaluation + Attachment ---
    for (const slot of this.chefs.values()) {
      slot.visual.stepAndEvaluateEvents(scaledDt, (ev) => this.handleActionEvent(slot, ev));
    }

    // --- STAGE 3: Secondary Motion (`hat_pivot` only) ---
    for (const slot of this.chefs.values()) {
      slot.visual.secondaryMotion.update(
        slot.transform.speedUnitsPerSec,
        slot.transform.yawRad,
        scaledDt
      );
    }

    // --- STAGE 4: World Matrix Sync ---
    this.scene.updateMatrixWorld(true);
    this.syncSocketGizmos();

    // --- STAGE 6: Trajectory & FX ---
    const landings = this.trajectorySystem.update(scaledDt);
    if (landings.length > 0) {
      this.attachmentSystem.finalizeTrajectoryLandings(landings);
      for (const l of landings) {
        this.fxSystem.emit({
          kind: 'landing_impact',
          worldPosition: l.landingSurfacePosition
        });
        this.pushEventLog(`landing_impact @ [${l.landingSurfacePosition.map((n) => n.toFixed(1)).join(',')}]`);
      }
    }
    this.fxSystem.update(scaledDt);

    // --- STAGE 7: Render & Telemetry ---
    this.cameraRig.update();
    if (this.host) {
      this.host.renderer.render(this.scene, this.cameraRig.getActiveCamera());
    }
    this.recordAndRefreshHud(rawDtSec, frameStartMs);
  }

  private stepDummyChefs(dtSec: number): void {
    this.dummyPatrolTimeSec = (this.dummyPatrolTimeSec + dtSec) % 60.0;
    const t = this.dummyPatrolTimeSec;

    // Chef 3 patrols oval loop in South Open Arena
    const c3 = this.chefs.get('chef_3');
    if (c3) {
      const angle = (t / 8.0) * Math.PI * 2;
      const nx = Math.cos(angle) * 2.6;
      const nz = 1.9 + Math.sin(angle) * 1.1;
      const dx = nx - c3.transform.x;
      const dz = nz - c3.transform.z;
      c3.transform.yawRad = Math.atan2(dx, dz);
      c3.transform.x = nx;
      c3.transform.z = nz;
      c3.transform.speedUnitsPerSec = Math.hypot(dx, dz) / Math.max(dtSec, 0.008);
      c3.transform.isMoving = true;
      c3.instance.actorRoot.position.set(nx, 0, nz);
      c3.instance.actorRoot.rotation.set(0, c3.transform.yawRad, 0);
      c3.visual.setLocomotion(true, false, 1.0);
    }

    // Chef 4 patrols North-East corridor
    const c4 = this.chefs.get('chef_4');
    if (c4) {
      const nx = 2.5 + Math.sin((t / 5.0) * Math.PI * 2) * 1.6;
      const nz = -1.9;
      const dx = nx - c4.transform.x;
      c4.transform.yawRad = dx >= 0 ? Math.PI / 2 : -Math.PI / 2;
      c4.transform.x = nx;
      c4.transform.z = nz;
      c4.transform.speedUnitsPerSec = Math.abs(dx) / Math.max(dtSec, 0.008);
      c4.transform.isMoving = true;
      c4.instance.actorRoot.position.set(nx, 0, nz);
      c4.instance.actorRoot.rotation.set(0, c4.transform.yawRad, 0);
      c4.visual.setLocomotion(true, false, 0.95);
    }
  }

  private handleCommand(cmd: DiscreteInputCommand): void {
    if (cmd === 'toggle_dev_panel') {
      this.devPanel?.toggleVisible();
      return;
    }

    if (cmd === 'toggle_throw_target') {
      this.throwTargetMode = this.throwTargetMode === 'counter' ? 'floor' : 'counter';
      this.touchPad?.setThrowTargetLabel(this.throwTargetMode);
      this.updateThrowTargetMarker();
      this.pushEventLog(`throwTarget -> ${this.throwTargetMode}`);
      return;
    }

    if (this.previewController.isActive()) {
      this.previewController.setActive(false);
    }

    const player = this.chefs.get('chef_1');
    if (!player) return;

    const heldPropId = this.attachmentSystem.getHeldPropId('chef_1');

    if (cmd === 'cancel_action') {
      this.releaseKnifeBackToBoard('chef_1');
      const cancelInfo = player.visual.cancelAction(player.transform.isMoving, heldPropId !== null);
      this.attachmentSystem.handleActionCancel(
        'chef_1',
        cancelInfo.cancelledClip,
        cancelInfo.gripOccurred,
        cancelInfo.releaseOccurred
      );
      player.pendingPickupPropId = null;
      player.pendingPutdownSurfacePos = null;
      player.pendingThrowTargetPos = null;
      this.pushEventLog(`cancel(${cancelInfo.cancelledClip}) -> held=${this.attachmentSystem.getHeldPropId('chef_1') ?? 'none'}`);
      return;
    }

    if (cmd === 'interact_pickup_putdown') {
      this.releaseKnifeBackToBoard('chef_1');
      if (!heldPropId) {
        const candidate = this.attachmentSystem.findNearestWorldProp(
          [player.transform.x, player.transform.z],
          1.75,
          true
        );
        if (candidate) {
          player.pendingPickupPropId = candidate.propId;
          this.faceChefToward(player, candidate.worldSurfacePos[0], candidate.worldSurfacePos[2]);
          player.visual.playAction('pickup', 0.06);
        }
      } else {
        const surface = this.findBestPutdownSurface(player);
        player.pendingPutdownSurfacePos = surface;
        this.faceChefToward(player, surface[0], surface[2]);
        player.visual.playAction('putdown', 0.06);
      }
      return;
    }

    if (cmd === 'chop') {
      if (heldPropId) return; // Put item on board first before chopping
      this.faceChefToward(player, CHOP_WORK_POINT[0], CHOP_WORK_POINT[2]);
      this.attachmentSystem.grip('chef_1', 'knife_01', 'hand_r_socket');
      player.visual.playAction('chop', 0.08);
      return;
    }

    if (cmd === 'throw') {
      if (!heldPropId) return;
      const target =
        this.throwTargetMode === 'counter' ? COUNTER_THROW_TARGET : FLOOR_THROW_TARGET;
      player.pendingThrowTargetPos = target;
      this.faceChefToward(player, target[0], target[2]);
      player.visual.playAction('throw', 0.06);
    }
  }

  private handleActionEvent(slot: ChefRuntimeSlot, ev: DispatchedActionEvent): void {
    const kind = ev.event.kind;

    if (kind === 'footstep' && ev.event.fxKind === 'walk_dust') {
      this.fxSystem.emit({
        kind: 'walk_dust',
        worldPosition: [slot.transform.x, 0.03, slot.transform.z],
        sourceId: slot.actorId
      });
      return;
    }

    if (kind === 'grip') {
      const targetId =
        slot.pendingPickupPropId ??
        this.attachmentSystem.findNearestWorldProp([slot.transform.x, slot.transform.z], 1.85, true)?.propId ??
        null;
      if (targetId) {
        this.attachmentSystem.grip(slot.actorId, targetId, 'carry_socket');
        this.pushEventLog(`${slot.actorId} grip '${targetId}' (run=${ev.runId})`);
      }
      slot.pendingPickupPropId = null;
      return;
    }

    if (kind === 'release') {
      const heldId = this.attachmentSystem.getHeldPropId(slot.actorId);
      if (!heldId) return;

      if (ev.clipName === 'throw') {
        const targetPos =
          slot.pendingThrowTargetPos ??
          (this.throwTargetMode === 'counter' ? COUNTER_THROW_TARGET : FLOOR_THROW_TARGET);
        this.attachmentSystem.releaseToTrajectory({
          propId: heldId,
          startPosition: ev.worldPosition,
          startQuaternion: ev.worldQuaternion,
          targetPosition: targetPos,
          targetQuaternion: [0, 0, 0, 1],
          arcHeight: 0.90,
          durationSec: 0.36,
          initialElapsedSec: ev.remainingFrameSec
        });
        this.fxSystem.emit({
          kind: 'throw_trail',
          worldPosition: ev.worldPosition,
          sourceId: heldId
        });
        this.pushEventLog(`${slot.actorId} throw->release '${heldId}'`);
        slot.pendingThrowTargetPos = null;
      } else {
        const dropPos = slot.pendingPutdownSurfacePos ?? this.findBestPutdownSurface(slot);
        this.attachmentSystem.releaseToWorld(heldId, dropPos, [0, 0, 0, 1]);
        this.pushEventLog(`${slot.actorId} putdown->release '${heldId}'`);
        slot.pendingPutdownSurfacePos = null;
      }
      return;
    }

    if (kind === 'impact' && ev.clipName === 'chop') {
      const chopRes = this.attachmentSystem.applyChopImpactAt(CHOP_WORK_POINT, 3);
      this.fxSystem.emit({
        kind: 'chop_chips',
        worldPosition: CHOP_WORK_POINT,
        sourceId: slot.actorId
      });
      this.pushEventLog(
        `${slot.actorId} chop impact #${ev.cycle + 1}${chopRes.becameChopped ? ' [CHOPPED!]' : ''}`
      );
      return;
    }

    if (kind === 'finish') {
      const stillCarrying = this.attachmentSystem.getHeldPropId(slot.actorId) !== null;
      slot.visual.setLocomotion(slot.transform.isMoving, stillCarrying, 1.0, true);
    }
  }

  private findBestPutdownSurface(slot: ChefRuntimeSlot): Vec3Tuple {
    const forwardX = slot.transform.x + Math.sin(slot.transform.yawRad) * 0.85;
    const forwardZ = slot.transform.z + Math.cos(slot.transform.yawRad) * 0.85;

    let bestSpot: Vec3Tuple | null = null;
    let bestDist = 1.15;
    for (const spot of COUNTER_PUTDOWN_SPOTS) {
      const d = Math.hypot(spot[0] - forwardX, spot[2] - forwardZ);
      if (d < bestDist) {
        bestDist = d;
        bestSpot = spot;
      }
    }
    if (bestSpot) return bestSpot;

    const fx = Math.max(-4.4, Math.min(4.4, forwardX));
    const fz = Math.max(-2.5, Math.min(3.5, forwardZ));
    return [fx, 0.0, fz];
  }

  private faceChefToward(slot: ChefRuntimeSlot, targetX: number, targetZ: number): void {
    const dx = targetX - slot.transform.x;
    const dz = targetZ - slot.transform.z;
    if (Math.hypot(dx, dz) > 1e-4) {
      slot.transform.yawRad = Math.atan2(dx, dz);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
    }
  }

  private releaseKnifeBackToBoard(actorId: string): void {
    const knife = this.attachmentSystem.getPropEntry('knife_01');
    if (knife && knife.holderActorId === actorId) {
      this.attachmentSystem.releaseToWorld('knife_01', KNIFE_REST_POS, [0, 0, 0, 1]);
    }
  }

  private updateThrowTargetMarker(): void {
    if (!this.throwTargetMarker) return;
    const tgt = this.throwTargetMode === 'counter' ? COUNTER_THROW_TARGET : FLOOR_THROW_TARGET;
    this.throwTargetMarker.position.set(tgt[0], tgt[1] + 0.015, tgt[2]);
  }

  private syncSocketGizmos(): void {
    if (!this.gizmosVisible) return;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    for (const g of this.socketGizmoMarkers) {
      g.target.getWorldPosition(pos);
      g.target.getWorldQuaternion(quat);
      g.helper.position.copy(pos);
      g.helper.quaternion.copy(quat);
    }
  }

  private handleViewportResize(w: number, h: number): void {
    const vp = this.cameraRig.resize(w, h);
    this.touchPad?.setPortraitLayout(vp.isPortrait);
    this.viewportLabel = `${vp.widthPx}x${vp.heightPx} (${vp.isPortrait ? 'Portrait' : 'Landscape'})`;
  }

  private recordAndRefreshHud(rawDtSec: number, frameStartMs: number): void {
    const elapsedFrameMs = Math.max(rawDtSec * 1000, performance.now() - frameStartMs);
    this.qualityManager.recordFrameMs(elapsedFrameMs);

    this.telemetryRefreshTimer += rawDtSec;
    if (this.telemetryRefreshTimer >= 0.25) {
      this.telemetryRefreshTimer = 0;
      const bundle = this.assetStore.getLoadedBundle();
      const stats = this.qualityManager.getTelemetry(this.host?.renderer ?? null, this.fxSystem);
      this.devPanel?.updateTelemetry(stats, {
        assetSetId: bundle.manifest.assetSetId,
        isProxy: bundle.manifest.isProxy,
        chefCount: this.chefs.size,
        viewportText: this.viewportLabel,
        recentEvents: this.recentEvents
      });
    }
  }

  private pushEventLog(line: string): void {
    this.recentEvents.push(line);
    if (this.recentEvents.length > 12) {
      this.recentEvents.shift();
    }
  }

  private disposeSceneGraphObjects(): void {
    for (const id of [...this.chefs.keys()]) {
      this.removeSingleChefKeepOthers(id);
    }
    for (const item of this.socketGizmoMarkers) {
      item.helper.dispose();
    }
    this.socketGizmoMarkers.length = 0;
    if (this.throwTargetMarker) {
      this.throwTargetMarker.geometry.dispose();
      (this.throwTargetMarker.material as THREE.Material).dispose();
      this.throwTargetMarker = null;
    }
    this.lighting?.dispose();
    this.greyboxKitchen?.dispose();
    this.greyboxKitchen = null;
    this.kitchenMesh = null;
    this.fxSystem?.dispose();
    this.dispatcher.reset();
    this.trajectorySystem?.reset();
  }

  private disposeInternalSceneOnly(): void {
    this.disposeSceneGraphObjects();
  }
}
