import * as THREE from 'three';
import { AssetStore, type LoadedAssetBundle } from '../../../visual/assets/AssetStore';
import type { ClonedChefInstance } from '../../../visual/assets/chef-instancing';
import { KitchenCameraRig } from '../../../visual/camera/KitchenCameraRig';
import { ChefVisual } from '../../../visual/chef/ChefVisual';
import type {
  DispatchedActionEvent,
  IFxSystem,
  QualityTier,
  Vec3Tuple
} from '../../../visual/contracts-bridge';
import { ChefSelectionMarker } from '../../../visual/fx/ChefSelectionMarker';
import { KitchenFxSystem } from '../../../visual/fx/KitchenFxSystem';
import { KitchenPresentationFx, type SurfaceLook } from '../../../visual/fx/KitchenPresentationFx';
import { createKitchenWorkClip } from '../../../visual/fx/KitchenWorkClips';
import { loadStory16StagePack, type Story16StagePack } from '../../../visual/fx/Story16StagePack';
import { QualityManager } from '../../../visual/host/QualityManager';
import { SceneHost } from '../../../visual/host/SceneHost';
import { ChefPlayerBadge, type PlayerNumber } from '../../../visual/input/ChefPlayerBadge';
import { KitchenLighting } from '../../../visual/lighting/KitchenLighting';
import {
  Story16StageFxDirector,
  adaptExternalStageScene,
  type ExternalFxHookHandler,
  type ExternalStageMountReport
} from '../../../visual/story16/Story16ExternalAdapter';
import { Story16HudOverlay } from '../../../visual/story16/Story16HudOverlay';
import { Story16StageSceneBuilder } from '../../../visual/story16/Story16StageSceneBuilder';
import {
  STORY_1_6_REQUIRED_PROP_ROOT_IDS,
  createDefaultStory16TestRuleModule,
  getStageLayout
} from '../../../visual/story16/story-1-6-config';
import type {
  Story16HeldItem,
  Story16OrderCard,
  Story16StageId,
  Story16StageLayout,
  Story16StateSnapshot,
  Story16StationSpec
} from '../../../visual/story16/story-1-6-types';
import { ActionEventDispatcher } from '../../../visual/timeline/ActionEventDispatcher';
import { TimelineClock } from '../../../visual/timeline/TimelineClock';
import { ViewportLayout } from '../../../visual/viewport/ViewportLayout';
import { Story16PresentationEventBuffer } from '../presentation-events';
import { OnlineResultsView } from '../results';
import type {
  Story16ChefPoseDto,
  Story16PresentationEventDto,
  Story16RoomPhase,
  Story16RoomSnapshotDto,
  Story16SeatDto,
  Story16SeatId,
  Story16TickUpdateMsg
} from '../protocol';
import { STORY16_ONLINE_SEAT_TO_ACTOR } from '../protocol';
import type { Story16OnlineAssetReadiness } from './types';

interface OnlineChefSlot {
  readonly actorId: 'chef_1' | 'chef_2';
  readonly playerNumber: PlayerNumber;
  readonly instance: ClonedChefInstance;
  readonly visual: ChefVisual;
  readonly badge: ChefPlayerBadge;
  readonly knifeAction: THREE.AnimationAction | null;
  readonly washAction: THREE.AnimationAction | null;
  readonly plateStackAction: THREE.AnimationAction | null;
  targetX: number;
  targetZ: number;
  targetYawRad: number;
  targetMoving: boolean;
  displayX: number;
  displayZ: number;
  displayYawRad: number;
  speedUnitsPerSec: number;
  isCarrying: boolean;
  chopHighlightUntilMs: number;
}

export interface Story16OnlineStagePresenterOptions {
  readonly stageContainer: HTMLElement;
  readonly overlayContainer?: HTMLElement;
  readonly activeSetUrl?: string;
  readonly skipStagePack?: boolean;
  readonly presentationBuffer?: Story16PresentationEventBuffer;
  readonly onFramePoll?: (cameraYawRad: number, nowMs: number) => void;
  readonly onViewportLayoutChange?: (isPortrait: boolean) => void;
  readonly onAssetReadinessChange?: (readiness: Story16OnlineAssetReadiness) => void;
  readonly onRoundEndRetryRequested?: () => void;
  readonly onRoundEndLeaveRequested?: () => void;
  readonly onMissingSnapshotForTick?: () => void;
}

function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function findNearestStationFromLayout(
  layout: Story16StageLayout,
  chefX: number,
  chefZ: number,
  yawRad: number,
  maxDist = 1.65
): Story16StationSpec | null {
  const fwdX = Math.sin(yawRad);
  const fwdZ = Math.cos(yawRad);

  let best: Story16StationSpec | null = null;
  let bestScore = Infinity;

  for (const s of layout.stations) {
    const dx = s.position[0] - chefX;
    const dz = s.position[2] - chefZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDist) continue;
    const inv = dist > 1e-4 ? 1 / dist : 0;
    const dot = (dx * fwdX + dz * fwdZ) * inv;
    const score = dist + (1 - dot) * 0.12;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

function createInitialPlaceholderSnapshot(): Story16StateSnapshot {
  const rules = createDefaultStory16TestRuleModule();
  const initialLayout = getStageLayout('balloon');
  const initialRemaining = rules.initialRemainingSeconds;
  const mins = Math.floor(initialRemaining / 60);
  const secs = Math.floor(initialRemaining % 60);
  const initialOrders: Story16OrderCard[] = rules.createInitialOrderQueue(initialRemaining);
  return {
    phase: 'READY',
    stage: 'balloon',
    plateReturnMode: 'clean',
    countdownTriggerSource: null,
    remainingSeconds: initialRemaining,
    formattedTime: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    score: rules.initialScore,
    comboStreak: 0,
    expiredOrderCount: 0,
    ruleModuleId: rules.ruleModuleId,
    isTestConfigOnly: rules.isTestConfigOnly,
    orderQueue: initialOrders,
    deliveredHistory: [],
    heldItem: null,
    activeActorId: 'chef_1',
    heldItemsByActor: { chef_1: null, chef_2: null },
    stations: initialLayout.stations.map((s) => ({
      stationId: s.stationId,
      itemOnSurface: s.kind === 'plate_spawn' ? { kind: 'plate', ingredients: [] } : null,
      cookingState: null
    })),
    countsDownBeforeFirstDelivery: true,
    hasUnfinishedSaladAndSushiCoexistence: false,
    lastActionMessage: '온라인 방 입장 대기 중 (서버 스냅샷 수신 전 미리보기)'
  };
}

/**
 * Pure Three.js presentation adapter for Story 1-6 online 2-player play.
 *
 * Strictly displays server-authoritative `Story16RoomSnapshotDto`, `Story16TickUpdateMsg`, and
 * tick-confirmed `Story16PresentationEventDto` via existing Story 1-6 assets, `Story16StageSceneBuilder`,
 * `Story16StagePack`, `ChefVisual`, `ChefPlayerBadge`, `Story16HudOverlay`, and `OnlineResultsView`.
 * Never runs local `Story16StateEngine.tick()` or predicts scores/timers/items.
 */
export class Story16OnlineStagePresenter {
  public readonly assetStore = new AssetStore();
  /** Visual-only clock driving GLB shader wind/clouds and skeletal mixers (never gameplay timers). */
  public readonly clock = new TimelineClock();
  public readonly dispatcher = new ActionEventDispatcher();
  public readonly qualityManager = new QualityManager();
  public readonly stageFxDirector = new Story16StageFxDirector();
  public readonly presentationBuffer: Story16PresentationEventBuffer;

  private readonly scene = new THREE.Scene();
  private readonly lighting = new KitchenLighting();
  private readonly stageContainer: HTMLElement;
  private readonly overlayContainer: HTMLElement;
  private readonly remoteKnifeVisualRoot = new THREE.Group();

  private host: SceneHost | null = null;
  private cameraRig: KitchenCameraRig | null = null;
  private viewportLayout: ViewportLayout | null = null;
  private fxSystem: IFxSystem | null = null;
  private kitchenPresentationFx: KitchenPresentationFx | null = null;
  private sceneBuilder: Story16StageSceneBuilder | null = null;
  private stagePack: Story16StagePack | null = null;
  private hudOverlay: Story16HudOverlay | null = null;
  private resultsView: OnlineResultsView | null = null;
  private chefSelectionMarker: ChefSelectionMarker | null = null;

  private readonly chefSlots = new Map<'chef_1' | 'chef_2', OnlineChefSlot>();
  private currentStage: Story16StageId = 'balloon';
  private activeLayoutStage: Story16StageId | null = null;
  private localSeatId: Story16SeatId | null = null;
  private localActorId: 'chef_1' | 'chef_2' = 'chef_1';

  private currentMatchEpoch = 0;
  private lastAppliedServerTick = -1;
  private authoritativeEngineSnapshot: Story16StateSnapshot = createInitialPlaceholderSnapshot();
  private roomInLobby = true;
  private roomPhase: Story16RoomPhase = 'LOBBY';
  private lastSeats: readonly Story16SeatDto[] = [];

  private touchForceVisible = false;
  private isPortraitViewport = false;
  private readiness: Story16OnlineAssetReadiness = {
    activeSetLoaded: false,
    stagePackMounted: false,
    ready: false,
    detail: '초기화 대기',
    error: null
  };
  private disposed = false;

  /** Read-only layout shim matching `Story16StagePack.mount(host)`'s `host.engine.getActiveLayout()`. */
  public readonly engine = {
    getActiveLayout: (): Story16StageLayout => getStageLayout(this.currentStage)
  };

  constructor(private readonly options: Story16OnlineStagePresenterOptions) {
    this.stageContainer = options.stageContainer;
    this.overlayContainer = options.overlayContainer ?? document.body;
    this.presentationBuffer = options.presentationBuffer ?? new Story16PresentationEventBuffer();
    this.remoteKnifeVisualRoot.name = 'Story16OnlineRemoteKnifeVisual';
    this.remoteKnifeVisualRoot.visible = false;
    this.scene.add(this.lighting.group);
  }

  public async init(): Promise<void> {
    if (this.disposed) return;

    this.updateReadiness({
      activeSetLoaded: false,
      stagePackMounted: false,
      ready: false,
      detail: '셰프·프롭 에셋 세트 로딩 중...',
      error: null
    });

    try {
      const activeSetUrl = this.options.activeSetUrl ?? '/assets/active-set.json';
      const bundle: LoadedAssetBundle = activeSetUrl.endsWith('asset-set.json')
        ? await this.assetStore.loadSet(activeSetUrl)
        : await this.assetStore.loadActiveSet(activeSetUrl);

      if (this.disposed) return;

      this.sceneBuilder = new Story16StageSceneBuilder((propName) => {
        try {
          return this.assetStore.instantiatePropMesh(propName);
        } catch {
          return null;
        }
      });

      this.initKnifeVisual(this.remoteKnifeVisualRoot);

      this.fxSystem = new KitchenFxSystem(this.scene, [0, 0.9, 0], (sourceId, target) => {
        const slot =
          (sourceId === 'chef_1' || sourceId === 'chef_2'
            ? this.chefSlots.get(sourceId)
            : undefined) ?? this.chefSlots.get(this.localActorId);
        if (!slot) return false;
        target.set(slot.displayX, 0.85, slot.displayZ);
        return true;
      });

      this.kitchenPresentationFx = new KitchenPresentationFx({
        anchor: (entityId, stationId) =>
          this.scene.getObjectByName(stationId ?? entityId) ?? this.scene,
        setLook: (_entityId, _look: SurfaceLook) => {},
        warn: () => {}
      });

      this.host = new SceneHost(
        this.stageContainer,
        (rawDtSec, nowMs) => this.tickVisualFrame(rawDtSec, nowMs),
        (w, h) => this.handleResize(w, h),
        () => this.disposeSceneResources()
      );
      KitchenLighting.configureRenderer(this.host.renderer);
      this.host.renderer.toneMappingExposure = 1.06;

      this.cameraRig = new KitchenCameraRig(this.host.renderer.domElement);

      this.hudOverlay = new Story16HudOverlay(this.overlayContainer, {
        onStartCountdown: () => {},
        onTransitionStage: () => {},
        onResetPreset: () => {},
        onEnsureSushiCoexistence: () => {},
        onQuickInteract: () => {},
        onQuickChop: () => {},
        onToggleWashMode: () => {},
        onToggleTouchPad: () => {},
        onToggleQualityTier: () => {},
        onRunAutoVerify: () => {}
      });
      this.hideLocalSoloHudPanels();

      this.resultsView = new OnlineResultsView(this.overlayContainer, {
        onRetryRequested: () => this.options.onRoundEndRetryRequested?.(),
        onLeaveRequested: () => this.options.onRoundEndLeaveRequested?.()
      });

      this.createChefSlot('chef_1', 1, 'blue', bundle, [-0.55, 1.1]);
      this.createChefSlot('chef_2', 2, 'red', bundle, [0.55, 1.1]);

      this.chefSelectionMarker = new ChefSelectionMarker();
      this.scene.add(this.chefSelectionMarker.root);
      this.updateSelectionMarkerTarget();

      this.syncStageLayoutAndSockets(true);

      this.viewportLayout = new ViewportLayout(this.stageContainer, (w, h) => {
        this.host?.resize(w, h);
      });

      this.updateReadiness({
        activeSetLoaded: true,
        stagePackMounted: false,
        ready: true,
        detail: this.options.skipStagePack
          ? '기본 스테이지·셰프 로드 완료'
          : '기본 무대·셰프 준비 완료 (StagePack 로딩 중...)',
        error: null
      });

      this.syncHudNow();
      this.host.start();

      if (!this.options.skipStagePack) {
        try {
          this.stagePack = await loadStory16StagePack();
          if (this.disposed) return;
          this.stagePack.mount(
            this as unknown as Parameters<Story16StagePack['mount']>[0]
          );
          this.updateReadiness({
            activeSetLoaded: true,
            stagePackMounted: true,
            ready: true,
            detail: 'StagePack·셰프·프롭 로드 완료',
            error: null
          });
        } catch (packErr) {
          if (this.disposed) return;
          const packMsg = packErr instanceof Error ? packErr.message : String(packErr);
          this.updateReadiness({
            activeSetLoaded: true,
            stagePackMounted: false,
            ready: true,
            detail: '기본 무대 사용 중 (StagePack 로드 건너뜀)',
            error: packMsg
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.updateReadiness({
        activeSetLoaded: this.readiness.activeSetLoaded,
        stagePackMounted: false,
        ready: false,
        detail: '에셋 로드 실패',
        error: msg
      });
    }
  }

  public getReadiness(): Story16OnlineAssetReadiness {
    return this.readiness;
  }

  public getQualityTier(): QualityTier {
    return this.qualityManager.getTier();
  }

  public setQualityTier(tier: QualityTier): void {
    if (this.fxSystem) {
      this.qualityManager.applyTier(
        tier,
        this.host?.renderer ?? null,
        this.lighting,
        this.fxSystem,
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
      );
    }
    this.syncHudTouchSafeMargin();
  }

  public setTouchForceVisible(force: boolean): void {
    this.touchForceVisible = force;
    this.syncHudTouchSafeMargin();
  }

  public setExternalFxHookHandler(handler: ExternalFxHookHandler | null): void {
    this.stageFxDirector.setExternalHookHandler(handler);
  }

  public registerExternalPropPack(packRoot: THREE.Object3D): string[] {
    if (!this.sceneBuilder) return [];
    const registered = this.sceneBuilder.registerExternalPropPack(
      packRoot,
      STORY_1_6_REQUIRED_PROP_ROOT_IDS
    );
    this.syncHudNow();
    return registered;
  }

  public mountExternalStageScene(
    stageGroup: 'balloon' | 'restaurant',
    externalRoot: THREE.Object3D
  ): ExternalStageMountReport {
    const activeLayout = this.engine.getActiveLayout();
    this.sceneBuilder?.mountExternalStageRoot(stageGroup, externalRoot, activeLayout, this.scene);
    const targetLayout = getStageLayout(
      stageGroup === 'restaurant' ? 'sushi_restaurant_after_crash' : 'balloon'
    );
    this.syncHudNow();
    return adaptExternalStageScene(externalRoot, targetLayout);
  }

  public setLocalSeat(seatId: Story16SeatId | null): void {
    this.localSeatId = seatId;
    this.localActorId = seatId ? STORY16_ONLINE_SEAT_TO_ACTOR[seatId] : 'chef_1';
    this.updateSelectionMarkerTarget();
    this.syncStageLayoutAndSockets(false);
    this.syncHudNow();
  }

  public applyRoomSnapshot(snapshot: Story16RoomSnapshotDto, localSeatId: Story16SeatId | null): void {
    if (this.disposed) return;

    this.localSeatId = localSeatId;
    this.localActorId = localSeatId ? STORY16_ONLINE_SEAT_TO_ACTOR[localSeatId] : 'chef_1';

    const matchChanged = snapshot.matchEpoch !== this.currentMatchEpoch;
    const stageChanged = snapshot.engine.stage !== this.currentStage;
    this.currentMatchEpoch = snapshot.matchEpoch;
    this.lastAppliedServerTick = snapshot.serverTick;
    this.roomPhase = snapshot.roomPhase;
    this.roomInLobby = snapshot.roomPhase === 'LOBBY';
    this.lastSeats = snapshot.seats;
    this.currentStage = snapshot.engine.stage;

    this.presentationBuffer.resetForSnapshot(snapshot.matchEpoch, snapshot.serverTick);

    const heldByActor: Record<string, Story16HeldItem | null> = {
      ...snapshot.engine.heldItemsByActor
    };
    for (const pose of snapshot.chefs) {
      heldByActor[pose.actorId] = pose.held;
    }

    this.authoritativeEngineSnapshot = {
      ...snapshot.engine,
      activeActorId: this.localActorId,
      heldItem: heldByActor[this.localActorId] ?? null,
      heldItemsByActor: heldByActor
    };

    if (matchChanged) {
      for (const slot of this.chefSlots.values()) {
        slot.chopHighlightUntilMs = 0;
        slot.knifeAction?.stop();
        slot.washAction?.stop();
        slot.plateStackAction?.stop();
      }
    }

    this.applyChefPoses(snapshot.chefs, heldByActor, true);
    this.updateSelectionMarkerTarget();
    if (stageChanged || this.activeLayoutStage !== this.currentStage) {
      this.syncStageLayoutAndSockets(false);
    } else {
      this.syncSocketBindings();
    }
    this.syncRoundEndOverlay();
    this.syncHudNow();
  }

  public applyTickUpdate(tick: Story16TickUpdateMsg): void {
    if (this.disposed) return;

    if (this.currentMatchEpoch <= 0) {
      this.options.onMissingSnapshotForTick?.();
      return;
    }
    if (tick.matchEpoch < this.currentMatchEpoch) {
      return;
    }
    if (tick.matchEpoch === this.currentMatchEpoch && tick.serverTick <= this.lastAppliedServerTick) {
      return;
    }

    if (tick.matchEpoch > this.currentMatchEpoch && !tick.engine) {
      this.options.onMissingSnapshotForTick?.();
      return;
    }

    this.currentMatchEpoch = tick.matchEpoch;
    this.lastAppliedServerTick = tick.serverTick;
    this.roomPhase = tick.roomPhase;
    this.roomInLobby = tick.roomPhase === 'LOBBY';
    this.lastSeats = tick.seats;

    const engineBase = tick.engine ?? this.authoritativeEngineSnapshot;
    const prevStage = this.currentStage;
    this.currentStage = engineBase.stage;

    const heldByActor: Record<string, Story16HeldItem | null> = {
      ...engineBase.heldItemsByActor
    };
    for (const pose of tick.chefs) {
      heldByActor[pose.actorId] = pose.held;
    }

    this.authoritativeEngineSnapshot = {
      ...engineBase,
      phase: tick.timer.phase,
      remainingSeconds: tick.timer.remainingSeconds,
      formattedTime: tick.timer.formattedTime,
      activeActorId: this.localActorId,
      heldItem: heldByActor[this.localActorId] ?? null,
      heldItemsByActor: heldByActor
    };

    this.applyChefPoses(tick.chefs, heldByActor, prevStage !== this.currentStage);

    if (prevStage !== this.currentStage) {
      this.syncStageLayoutAndSockets(false);
    }

    this.presentationBuffer.enqueue(tick.matchEpoch, tick.events);
    this.presentationBuffer.markServerStateApplied(tick.matchEpoch, tick.serverTick);
    const confirmedEvents = this.presentationBuffer.drainReady();
    this.consumeConfirmedPresentationEvents(confirmedEvents);

    this.syncRoundEndOverlay();
    this.syncHudNow();
  }

  public resetToPreviewState(): void {
    this.localSeatId = null;
    this.localActorId = 'chef_1';
    this.currentMatchEpoch = 0;
    this.lastAppliedServerTick = -1;
    this.roomPhase = 'LOBBY';
    this.roomInLobby = true;
    this.lastSeats = [];
    this.currentStage = 'balloon';
    this.presentationBuffer.clear();
    this.authoritativeEngineSnapshot = createInitialPlaceholderSnapshot();

    for (const slot of this.chefSlots.values()) {
      slot.chopHighlightUntilMs = 0;
      slot.knifeAction?.stop();
      slot.washAction?.stop();
      slot.plateStackAction?.stop();
      const spawnX = slot.actorId === 'chef_1' ? -0.55 : 0.55;
      slot.targetX = spawnX;
      slot.targetZ = 1.1;
      slot.targetYawRad = 0;
      slot.displayX = spawnX;
      slot.displayZ = 1.1;
      slot.displayYawRad = 0;
      slot.targetMoving = false;
      slot.isCarrying = false;
      slot.instance.actorRoot.position.set(spawnX, 0, 1.1);
      slot.instance.actorRoot.rotation.set(0, 0, 0);
      slot.visual.setLocomotion(false, false, 1.0, true);
    }

    this.updateSelectionMarkerTarget();
    this.syncStageLayoutAndSockets(false);
    this.resultsView?.hide();
    this.syncHudNow();
  }

  public syncRoundEndDeniedFeedback(reason?: string): void {
    this.resultsView?.notifyActionDenied(
      reason ?? '다시 하기는 호스트(P1)만 요청할 수 있습니다. P1의 선택을 기다리는 중입니다.'
    );
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.viewportLayout?.dispose();
    this.viewportLayout = null;
    this.hudOverlay?.dispose();
    this.hudOverlay = null;
    this.disposeResultsView();
    this.host?.dispose();
    this.host = null;
    this.stagePack?.dispose();
    this.stagePack = null;
    this.cameraRig?.dispose();
    this.cameraRig = null;
    this.assetStore.dispose();
  }

  private createChefSlot(
    actorId: 'chef_1' | 'chef_2',
    playerNumber: PlayerNumber,
    color: 'blue' | 'red',
    bundle: LoadedAssetBundle,
    initialXZ: readonly [number, number]
  ): void {
    const instance = this.assetStore.instantiateChef(actorId, color);
    instance.actorRoot.position.set(initialXZ[0], 0, initialXZ[1]);
    this.scene.add(instance.actorRoot);

    const visual = new ChefVisual(
      actorId,
      instance.actorRoot,
      instance.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      this.dispatcher
    );

    instance.actorRoot.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(instance.actorRoot);
    const rootY = instance.actorRoot.getWorldPosition(new THREE.Vector3()).y;
    const measured = bounds.isEmpty() ? NaN : bounds.max.y - rootY;
    const badge = new ChefPlayerBadge(
      playerNumber,
      Number.isFinite(measured) && measured > 0.2 ? { headHeight: measured } : undefined
    );
    instance.actorRoot.add(badge.root);
    badge.setVisible(true);

    const hasRightHand = Boolean(instance.rigRoot.getObjectByName('hand_R'));
    const makeOnce = (work: 'knife' | 'plate_stack'): THREE.AnimationAction | null => {
      if (!hasRightHand) return null;
      const action = visual.mixer.clipAction(createKitchenWorkClip(work));
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = false;
      return action;
    };
    const washAction = hasRightHand
      ? visual.mixer.clipAction(createKitchenWorkClip('wash'))
      : null;
    if (washAction) {
      washAction.setLoop(THREE.LoopRepeat, Infinity);
    }

    this.chefSlots.set(actorId, {
      actorId,
      playerNumber,
      instance,
      visual,
      badge,
      knifeAction: makeOnce('knife'),
      washAction,
      plateStackAction: makeOnce('plate_stack'),
      targetX: initialXZ[0],
      targetZ: initialXZ[1],
      targetYawRad: 0,
      targetMoving: false,
      displayX: initialXZ[0],
      displayZ: initialXZ[1],
      displayYawRad: 0,
      speedUnitsPerSec: 0,
      isCarrying: false,
      chopHighlightUntilMs: 0
    });
  }

  private initKnifeVisual(targetGroup: THREE.Group): void {
    let knifeMesh: THREE.Object3D | null = null;
    try {
      knifeMesh = this.assetStore.instantiatePropMesh('knife');
    } catch {
      knifeMesh = null;
    }
    targetGroup.add(
      knifeMesh ??
        new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.04, 0.28),
          new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 })
        )
    );
  }

  private updateSelectionMarkerTarget(): void {
    if (!this.chefSelectionMarker) return;
    if (!this.localSeatId) {
      this.chefSelectionMarker.setTarget(null);
      return;
    }
    const slot = this.chefSlots.get(this.localActorId);
    this.chefSelectionMarker.setTarget(slot?.instance.actorRoot ?? null);
  }

  private syncStageLayoutAndSockets(resetStageFx: boolean): void {
    if (!this.sceneBuilder) return;
    const layout = getStageLayout(this.currentStage);
    if (resetStageFx || this.activeLayoutStage !== layout.stage) {
      this.stageFxDirector.resetStageTransitions();
    }
    const localSlot = this.chefSlots.get(this.localActorId);
    this.sceneBuilder.syncLayout(
      layout,
      this.scene,
      localSlot?.visual.getSocket('carry_socket'),
      localSlot?.visual.getSocket('hand_r_socket')
    );
    this.activeLayoutStage = layout.stage;
    this.syncSocketBindings();
  }

  private syncSocketBindings(): void {
    const localSlot = this.chefSlots.get(this.localActorId);
    const remoteActorId: 'chef_1' | 'chef_2' =
      this.localActorId === 'chef_1' ? 'chef_2' : 'chef_1';
    const remoteSlot = this.chefSlots.get(remoteActorId);

    if (this.sceneBuilder && localSlot) {
      this.sceneBuilder.syncLayout(
        getStageLayout(this.currentStage),
        this.scene,
        localSlot.visual.getSocket('carry_socket'),
        localSlot.visual.getSocket('hand_r_socket')
      );
    }

    const remoteHand = remoteSlot?.visual.getSocket('hand_r_socket');
    if (remoteHand && this.remoteKnifeVisualRoot.parent !== remoteHand) {
      remoteHand.add(this.remoteKnifeVisualRoot);
    } else if (!remoteHand && this.remoteKnifeVisualRoot.parent) {
      this.remoteKnifeVisualRoot.removeFromParent();
    }

    if (this.sceneBuilder && remoteSlot) {
      this.sceneBuilder.syncOtherChefHeldVisuals([
        {
          actorId: remoteSlot.actorId,
          socket: remoteSlot.visual.getSocket('carry_socket'),
          item: this.authoritativeEngineSnapshot.heldItemsByActor[remoteSlot.actorId] ?? null
        }
      ]);
    }
  }

  private applyChefPoses(
    poses: readonly Story16ChefPoseDto[],
    heldByActor: Readonly<Record<string, Story16HeldItem | null>>,
    snapImmediately: boolean
  ): void {
    for (const pose of poses) {
      if (pose.actorId !== 'chef_1' && pose.actorId !== 'chef_2') continue;
      const slot = this.chefSlots.get(pose.actorId);
      if (!slot) continue;

      slot.targetX = pose.x;
      slot.targetZ = pose.z;
      slot.targetYawRad = pose.yawRad;
      slot.targetMoving = pose.moving;
      slot.isCarrying = (heldByActor[pose.actorId] ?? pose.held) !== null;

      const dist = Math.hypot(slot.targetX - slot.displayX, slot.targetZ - slot.displayZ);
      if (snapImmediately || dist > 1.5) {
        slot.displayX = slot.targetX;
        slot.displayZ = slot.targetZ;
        slot.displayYawRad = slot.targetYawRad;
        slot.instance.actorRoot.position.set(slot.displayX, 0, slot.displayZ);
        slot.instance.actorRoot.rotation.set(0, slot.displayYawRad, 0);
      }
    }
    this.syncSocketBindings();
  }

  private consumeConfirmedPresentationEvents(events: readonly Story16PresentationEventDto[]): void {
    if (events.length === 0) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const layout = getStageLayout(this.currentStage);

    for (const ev of events) {
      const slot =
        ev.actorId === 'chef_1' || ev.actorId === 'chef_2'
          ? this.chefSlots.get(ev.actorId)
          : undefined;
      const station = ev.stationId
        ? layout.stations.find((s) => s.stationId === ev.stationId)
        : undefined;

      switch (ev.kind) {
        case 'item_picked_up':
        case 'rice_scooped':
          slot?.visual.playAction('pickup', 0.06);
          break;
        case 'item_placed':
        case 'item_trashed':
        case 'held_item_returned':
          slot?.visual.playAction('putdown', 0.06);
          break;
        case 'ingredient_added_to_plate':
          slot?.visual.playAction('putdown', 0.06);
          slot?.plateStackAction?.reset().setEffectiveWeight(1).play();
          break;
        case 'rice_started':
          slot?.visual.playAction('putdown', 0.06);
          if (station) {
            this.fxSystem?.emit({
              kind: 'pot_steam',
              worldPosition: [station.workPoint[0], station.workPoint[1] + 0.1, station.workPoint[2]],
              sourceId: slot?.actorId
            });
          }
          break;
        case 'chop_progress':
        case 'chop_completed':
          if (slot) {
            slot.chopHighlightUntilMs = nowMs + 340;
            slot.knifeAction?.reset().setEffectiveWeight(1).play();
            slot.visual.playAction('chop', 0.05);
          }
          if (station) {
            this.fxSystem?.emit({
              kind: 'chop_chips',
              worldPosition: [station.workPoint[0], station.workPoint[1] + 0.06, station.workPoint[2]],
              sourceId: slot?.actorId
            });
          }
          break;
        case 'wash_progress':
          if (slot) {
            slot.washAction?.reset().setEffectiveWeight(1).play();
            slot.visual.playAction('chop', 0.05);
          }
          break;
        case 'wash_completed':
          if (slot) {
            slot.washAction?.stop();
            slot.visual.playAction('chop', 0.05);
          }
          if (ev.stationId && this.kitchenPresentationFx) {
            this.kitchenPresentationFx.dispatch({
              eventId: `online_wash_${ev.eventId}`,
              simulationTick: ev.confirmedAtTick,
              type: 'WashCompleted',
              actorId: ev.actorId ?? 'chef_1',
              entityId: ev.stationId,
              payload: { sinkStationId: ev.stationId }
            });
          }
          break;
        case 'order_served':
          slot?.visual.playAction('putdown', 0.06);
          if (station) {
            this.fxSystem?.emit({
              kind: 'landing_impact',
              worldPosition: [station.workPoint[0], station.workPoint[1], station.workPoint[2]],
              sourceId: slot?.actorId
            });
          }
          break;
        case 'stage_changed':
          if (ev.stage === 'sushi_restaurant_after_crash') {
            this.fxSystem?.emit({
              kind: 'landing_impact',
              worldPosition: [0, 0.05, 0]
            });
          }
          break;
        case 'round_started':
        case 'round_restarted':
        case 'round_ended':
        case 'order_spawned':
        case 'orders_expired':
          break;
      }
    }
  }

  private tickVisualFrame(rawDtSec: number, nowMs: number): void {
    if (this.disposed) return;

    this.qualityManager.recordFrameMs(rawDtSec * 1000);
    const cameraYawRad = this.cameraRig?.getYawRad() ?? THREE.MathUtils.degToRad(35);
    this.options.onFramePoll?.(cameraYawRad, nowMs);

    const visualDt = this.clock.tickLive(rawDtSec);
    const layout = getStageLayout(this.currentStage);

    // Visually converge chef meshes toward the latest authoritative server coordinates (no prediction).
    const blend = visualDt > 0 ? Math.min(1, 1 - Math.exp(-visualDt * 20)) : 1;
    for (const slot of this.chefSlots.values()) {
      const prevX = slot.displayX;
      const prevZ = slot.displayZ;
      const dx = slot.targetX - slot.displayX;
      const dz = slot.targetZ - slot.displayZ;
      if (Math.hypot(dx, dz) <= 0.002 || visualDt <= 0) {
        slot.displayX = slot.targetX;
        slot.displayZ = slot.targetZ;
      } else {
        slot.displayX += dx * blend;
        slot.displayZ += dz * blend;
      }

      const dYaw = shortestAngleDelta(slot.displayYawRad, slot.targetYawRad);
      slot.displayYawRad += Math.abs(dYaw) <= 0.002 ? dYaw : dYaw * blend;
      slot.instance.actorRoot.position.set(slot.displayX, 0, slot.displayZ);
      slot.instance.actorRoot.rotation.set(0, slot.displayYawRad, 0);

      const movedDist = Math.hypot(slot.displayX - prevX, slot.displayZ - prevZ);
      slot.speedUnitsPerSec = visualDt > 1e-4 ? movedDist / visualDt : 0;

      const isVisuallyMoving = slot.targetMoving || movedDist > 0.002;
      const maxSpeed = slot.isCarrying ? 3.3 : 3.8;
      const speedRatio = slot.speedUnitsPerSec > 0.05 ? slot.speedUnitsPerSec / maxSpeed : 1.0;

      slot.visual.setLocomotion(isVisuallyMoving, slot.isCarrying, speedRatio);
      slot.visual.stepAndEvaluateEvents(visualDt, (ev) => this.handleChefAnimEvent(slot, ev));
      slot.visual.secondaryMotion.update(slot.speedUnitsPerSec, slot.displayYawRad, visualDt);
    }

    const localSlot = this.chefSlots.get(this.localActorId);
    const remoteActorId: 'chef_1' | 'chef_2' =
      this.localActorId === 'chef_1' ? 'chef_2' : 'chef_1';
    const remoteSlot = this.chefSlots.get(remoteActorId);

    const nearestForLocal = localSlot
      ? findNearestStationFromLayout(
          layout,
          localSlot.displayX,
          localSlot.displayZ,
          localSlot.displayYawRad
        )
      : null;
    const isLocalChopping = Boolean(localSlot && nowMs < localSlot.chopHighlightUntilMs);
    this.remoteKnifeVisualRoot.visible = Boolean(remoteSlot && nowMs < remoteSlot.chopHighlightUntilMs);

    this.sceneBuilder?.syncDynamicState(
      this.authoritativeEngineSnapshot,
      nearestForLocal,
      visualDt,
      isLocalChopping
    );
    this.chefSelectionMarker?.update(visualDt);

    this.scene.updateMatrixWorld(true);
    this.stageFxDirector.tickStageFx(
      visualDt,
      layout,
      this.authoritativeEngineSnapshot,
      this.fxSystem,
      this.sceneBuilder?.getActiveExternalStageRoot() ?? null
    );
    this.fxSystem?.update(visualDt);
    this.kitchenPresentationFx?.update(visualDt);
    this.cameraRig?.update();

    if (this.cameraRig) {
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
    }
  }

  private handleChefAnimEvent(slot: OnlineChefSlot, ev: DispatchedActionEvent): void {
    const kind = ev.event.kind;
    if (kind === 'footstep' && ev.event.fxKind === 'walk_dust') {
      this.fxSystem?.emit({
        kind: 'walk_dust',
        worldPosition: [slot.displayX, 0.03, slot.displayZ],
        sourceId: slot.actorId
      });
      return;
    }

    if (ev.clipName === 'chop' && ev.event.kind === 'impact' && this.kitchenPresentationFx) {
      this.kitchenPresentationFx.knifeContact(ev, {
        actorId: ev.actorId,
        runId: ev.runId,
        ingredientId: 'board_item',
        stationId: 'balloon_chop_top',
        simulationTick: Math.max(0, this.lastAppliedServerTick)
      });
    }

    if (ev.event.fxKind) {
      const wp: Vec3Tuple = [ev.worldPosition[0], ev.worldPosition[1], ev.worldPosition[2]];
      this.fxSystem?.emit({ kind: ev.event.fxKind, worldPosition: wp, sourceId: ev.actorId });
    }

    if (kind === 'finish') {
      slot.knifeAction?.stop();
      slot.washAction?.stop();
      slot.plateStackAction?.stop();
      slot.visual.setLocomotion(slot.targetMoving, slot.isCarrying, 1.0, true);
    }
  }

  private disposeResultsView(): void {
    if (!this.resultsView) return;
    this.resultsView.dispose();
    this.resultsView = null;
  }

  private syncRoundEndOverlay(): void {
    this.resultsView?.syncFromServer(
      {
        roomPhase: this.roomPhase,
        matchEpoch: this.currentMatchEpoch,
        engine: this.authoritativeEngineSnapshot,
        seats: this.lastSeats
      },
      this.localSeatId
    );
  }

  private syncHudNow(): void {
    if (!this.hudOverlay) return;
    const layout = getStageLayout(this.currentStage);
    const localSlot = this.chefSlots.get(this.localActorId);
    const nearest = localSlot
      ? findNearestStationFromLayout(
          layout,
          localSlot.displayX,
          localSlot.displayZ,
          localSlot.displayYawRad
        )
      : null;

    this.hudOverlay.render(this.authoritativeEngineSnapshot, nearest);
    this.hideLocalSoloHudPanels();
    this.syncHudTouchSafeMargin();
  }

  private hideLocalSoloHudPanels(): void {
    // Keep authoritative orders bar, score card, and timer card from Story16HudOverlay,
    // while suppressing its local single-player control panel and duplicate READY modal.
    const controlPanel = document.getElementById('story16-control-panel');
    if (controlPanel) {
      controlPanel.style.display = 'none';
    }
    const readyBanner = document.getElementById('story16-ready-banner');
    if (readyBanner) {
      readyBanner.style.display = 'none';
    }
  }

  private syncHudTouchSafeMargin(): void {
    this.hudOverlay?.setTouchSafeBottomMargin(
      this.touchForceVisible || this.isPortraitViewport ? 185 : 14
    );
  }

  private handleResize(w: number, h: number): void {
    this.cameraRig?.resize(w, h);
    this.isPortraitViewport = h > w;
    this.syncHudTouchSafeMargin();
    this.options.onViewportLayoutChange?.(this.isPortraitViewport);
  }

  private updateReadiness(next: Story16OnlineAssetReadiness): void {
    this.readiness = next;
    this.options.onAssetReadinessChange?.(next);
  }

  private disposeSceneResources(): void {
    this.remoteKnifeVisualRoot.removeFromParent();
    this.sceneBuilder?.dispose();
    this.sceneBuilder = null;
    for (const slot of this.chefSlots.values()) {
      slot.knifeAction?.stop();
      slot.washAction?.stop();
      slot.plateStackAction?.stop();
      slot.badge.dispose();
      slot.visual.dispose();
    }
    this.chefSlots.clear();
    this.chefSelectionMarker?.dispose();
    this.chefSelectionMarker = null;
    this.lighting.dispose();
    this.kitchenPresentationFx?.dispose();
    this.kitchenPresentationFx = null;
    this.fxSystem?.dispose();
    this.fxSystem = null;
    this.dispatcher.reset();
  }
}
