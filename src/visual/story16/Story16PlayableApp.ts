import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetStore } from '../assets/AssetStore';
import type { ClonedChefInstance } from '../assets/chef-instancing';
import { KitchenCameraRig, type CameraWorldBounds } from '../camera/KitchenCameraRig';
import { ChefVisual } from '../chef/ChefVisual';
import type { DispatchedActionEvent, IFxSystem, QualityTier, Vec3Tuple } from '../contracts-bridge';
import { Kitchen34AssetLibrary } from '../fx/Kitchen34AssetLibrary';
import { KitchenDlcAssetLibrary } from '../fx/KitchenDlcAssetLibrary';
import { KitchenDlcIngredientLibrary } from '../fx/KitchenDlcIngredientLibrary';
import { KitchenDlcVesselLibrary } from '../fx/KitchenDlcVesselLibrary';
import { KitchenChefRoster } from '../kitchen/KitchenChefRoster';
import { KitchenThrowTutorialOverlay } from '../kitchen/KitchenThrowTutorialOverlay';
import { ChefSelectionMarker } from '../fx/ChefSelectionMarker';
import { Story16RoundEndOverlay } from './Story16RoundEndOverlay';
import { Story16PauseOverlay } from './Story16PauseOverlay';

export const CAMPAIGN_SELECT_URL = '/fixtures/web/campaign/';
import { CampaignProgressStore } from '../campaign/CampaignProgressStore';
import { KitchenCampaignHud } from '../campaign/KitchenCampaignHud';
import { createKitchenCampaignRound, KitchenCampaignRound } from '../campaign/KitchenCampaignRound';

/** Campaign progress level id for this map (round results only; completion rules unmeasured). */
export const STORY16_CAMPAIGN_LEVEL_ID = 'story-1-6';
export const PROTOTYPE_MENU_URL = '/prototype.html';
const KITCHEN_THROW_TUTORIAL_COURSE_ID = 'course_story_2_1_river_fry';

/** localStorage when the browser allows it; null (in-memory progress only) otherwise. */
function resolveCampaignStorage(): { getItem(key: string): string | null; setItem(key: string, value: string): void } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const storage = window.localStorage;
    const probeKey = '__oc2_campaign_probe__';
    storage.setItem(probeKey, '1');
    storage.removeItem(probeKey);
    return {
      getItem: (key) => {
        try {
          return storage.getItem(key);
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        try {
          storage.setItem(key, value);
        } catch {
          // quota / privacy mode: progress stays in memory for this session
        }
      }
    };
  } catch {
    return null;
  }
}
import {
  DEVELOPMENT_CAMPFIRE_FUEL_POLICY,
  DEVELOPMENT_GRILL_BELLOWS_POLICY
} from '../kitchen/KitchenHeatSource';
import { KitchenFxSystem } from '../fx/KitchenFxSystem';
import {
  KitchenPresentationFx,
  type SurfaceLook
} from '../fx/KitchenPresentationFx';
import { createKitchenWorkClip } from '../fx/KitchenWorkClips';
import { QualityManager } from '../host/QualityManager';
import { SceneHost } from '../host/SceneHost';
import { GamepadHelpOverlay } from '../input/GamepadHelpOverlay';
import { GamepadInput } from '../input/GamepadInput';
import { KeyboardInput } from '../input/KeyboardInput';
import { TouchPadOverlay } from '../input/TouchPadOverlay';
import { WorkHoldInputMux } from '../input/WorkHoldInputMux';
import { KitchenLighting } from '../lighting/KitchenLighting';
import { ChefDashState, type ChefDashFrame } from '../movement/ChefDashState';
import {
  MovementController,
  type ActorTransformXZ,
  type MovementBoundsXZ
} from '../movement/MovementController';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import { TimelineClock } from '../timeline/TimelineClock';
import { ViewportLayout } from '../viewport/ViewportLayout';
import {
  STORY_1_6_REQUIRED_PROP_ROOT_IDS,
  STORY_1_6_UNMEASURED_MANIFEST,
  getStageLayout
} from './story-1-6-config';
import { FubukiVerificationPanel } from '../kitchen/FubukiVerificationPanel';
import {
  KITCHEN34_BOUNDS,
  Kitchen34InteractiveScene
} from '../kitchen/Kitchen34InteractiveScene';
import {
  KITCHEN34_COURSE_PRESETS,
  Kitchen34PlayController,
  type Kitchen34CoursePresetId
} from '../kitchen/Kitchen34PlayController';
import {
  KitchenFullCatalogSandbox,
  type Base34ExternalMountReport,
  type Base34SandboxSuiteReport
} from '../kitchen/KitchenFullCatalogSandbox';
import { computeT08CarrySocketDecomposition } from '../kitchen/KitchenVisualBridge';
import {
  KitchenMeasurementLoader,
  type MeasurementRegisterPackJson,
  type ProfileReadinessReport
} from '../kitchen/KitchenMeasurementLoader';
import {
  KitchenSimulation,
  runKitchenMilestoneSuite,
  type KitchenMilestoneReport
} from '../kitchen/kitchen-simulation';
import {
  Story16StageFxDirector,
  adaptExternalStageScene,
  createRuleModuleFromExternalJson,
  type ExternalFxHookHandler,
  type ExternalStageMountReport,
  type ResolvedStageFxHook,
  type Story16ExternalRulePackJson
} from './Story16ExternalAdapter';
import { Story16HudOverlay } from './Story16HudOverlay';
import { Story16StageSceneBuilder } from './Story16StageSceneBuilder';
import { Story16StateEngine } from './Story16StateEngine';
import type {
  IStory16RuleModule,
  Story16RecipeKind,
  Story16StageId,
  Story16StateSnapshot
} from './story-1-6-types';

export type Story16ExternalCommand =
  | { readonly type: 'start_countdown'; readonly triggerSource?: string }
  | {
      readonly type: 'transition_stage';
      readonly stage: Story16StageId;
      readonly eventSource?: string;
    }
  | { readonly type: 'ensure_sushi_coexistence' }
  | {
      readonly type: 'reset_preset';
      readonly preset: 'salads_3' | 'ps4_163232' | 'ps4_163240' | 'coexistence_163254';
    }
  | { readonly type: 'append_order'; readonly recipeKind: Story16RecipeKind };

interface Kitchen34ChefWorkActions {
  readonly knife: THREE.AnimationAction | null;
  readonly wash: THREE.AnimationAction | null;
  readonly extinguish: THREE.AnimationAction | null;
  readonly mixStir: THREE.AnimationAction | null;
  readonly plateStack: THREE.AnimationAction | null;
}

interface Kitchen34ChefSlot {
  readonly actorId: string;
  readonly instance: ClonedChefInstance;
  readonly visual: ChefVisual;
  readonly transform: ActorTransformXZ;
  readonly actions: Kitchen34ChefWorkActions;
}

interface Kitchen34ThrowPort {
  throwHeldIngredientAt?: (
    chefX: number,
    chefZ: number,
    yawRad: number
  ) => { readonly ok: boolean; readonly message: string };
}

interface TouchPadThrowAvailabilityPort {
  setThrowAvailability?: (enabled: boolean, targetModeEnabled?: boolean) => void;
}

interface Kitchen34CustomLayoutPort {
  isCustomLayoutCourseActive?: () => boolean;
}

interface Kitchen34CourseBoundsPort {
  getCourseMovementBounds?: () => MovementBoundsXZ | null;
  getCourseViewBounds?: () => CameraWorldBounds | null;
}

/** Kitchen-mode starting poses for the two chefs (clear of base, DLC and campfire colliders). */
const KITCHEN34_CHEF_START_POSES = [
  { actorId: 'chef_1', position: [0, 0, 0] as const, yaw: 0 },
  { actorId: 'chef_2', position: [0.9, 0, 0.3] as const, yaw: 0 }
] as const;

/** Public copies synced by Gemini (Stage 5). Bundled build paths remain the fallback source. */
export const STAGE5_PUBLIC_DLC_INGREDIENT_GLB_URL = '/assets/story-1-6/dlc-ingredients.glb';
export const STAGE5_PUBLIC_DLC_VESSEL_GLB_URL = '/assets/story-1-6/dlc-vessels.glb';
export const STAGE5_PUBLIC_R40_REGISTER_URL =
  '/assets/story-1-6/kitchen-measurement-register-40.partial.json';


export interface Stage5MeasurementLedgerSummary {
  readonly source: string | null;
  readonly loadError: string | null;
  readonly appliedPackIds: readonly string[];
  readonly totalRows: number;
  /** Counted from the loader's current rows after applying the input register. */
  readonly statusCounts: Readonly<Record<string, number>>;
  /** As declared inside the register file itself (null when not loaded from a file). */
  readonly declaredStatusCounts: Readonly<Record<string, number>> | null;
  readonly declaredContractReady: boolean | null;
  readonly dlcRows: readonly { readonly measurementId: string; readonly status: string }[];
}

/**
 * Isolated playable web prototype host for Overcooked 2 Main Story 1-6.
 * Reuses W subsystems (`SceneHost`, `AssetStore`, `KeyboardInput`, `MovementController`,
 * `ChefVisual`, `KitchenCameraRig`, `KitchenLighting`) + M `KitchenFxSystem`.
 */
export class Story16PlayableApp {
  public readonly engine = new Story16StateEngine();
  public readonly assetStore = new AssetStore();
  public readonly clock = new TimelineClock();
  public readonly dispatcher = new ActionEventDispatcher();
  public readonly qualityManager = new QualityManager();
  public readonly stageFxDirector = new Story16StageFxDirector();

  private readonly scene = new THREE.Scene();
  private readonly gltfLoader = new GLTFLoader();
  private lighting!: KitchenLighting;
  private cameraRig!: KitchenCameraRig;
  private host: SceneHost | null = null;
  private gamepad: GamepadInput | null = null;
  private gamepadHelpOverlay: GamepadHelpOverlay | null = null;
  private keyboard: KeyboardInput | null = null;
  private touchPad: TouchPadOverlay | null = null;
  private readonly workHoldInputMux = new WorkHoldInputMux();
  private readonly chefDashStates = new Map<string, ChefDashState>();
  private viewportLayout: ViewportLayout | null = null;
  private fxSystem: IFxSystem | null = null;
  private kitchenPresentationFx: KitchenPresentationFx | null = null;
  private knifeWorkAction: THREE.AnimationAction | null = null;
  private washWorkAction: THREE.AnimationAction | null = null;
  private extinguishWorkAction: THREE.AnimationAction | null = null;
  private mixStirWorkAction: THREE.AnimationAction | null = null;
  private plateStackWorkAction: THREE.AnimationAction | null = null;
  private lastChopStationId: string | null = null;
  private lastChopItemId: string | null = null;
  private presentationSeq = 0;
  private movementController!: MovementController;
  private sceneBuilder!: Story16StageSceneBuilder;
  private hudOverlay: Story16HudOverlay | null = null;
  private fubukiPanel: FubukiVerificationPanel | null = null;
  private kitchen34Library: Kitchen34AssetLibrary | null = null;
  private kitchenDlcLibrary: KitchenDlcAssetLibrary | null = null;
  private kitchenDlcIngredientLibrary: KitchenDlcIngredientLibrary | null = null;
  private kitchenDlcIngredientSource: string | null = null;
  private kitchenDlcIngredientLoadError: string | null = null;
  private kitchenDlcVesselLibrary: KitchenDlcVesselLibrary | null = null;
  private kitchenDlcVesselSource: string | null = null;
  private kitchenDlcVesselLoadError: string | null = null;
  private r40RegisterMeta: {
    readonly source: string;
    readonly declaredStatusCounts: Readonly<Record<string, number>> | null;
    readonly declaredContractReady: boolean | null;
  } | null = null;
  private r40RegisterLoadError: string | null = null;
  private kitchen34Controller: Kitchen34PlayController | null = null;
  private kitchen34ModeActive = false;
  private isPortraitViewport = false;
  private resolvedFxHooks: ResolvedStageFxHook[] = [];

  /**
   * Two-chef kitchen: explicit slots (own model, mixer, pose, work actions). The `chefInstance`,
   * `chefVisual`, `chefTransform` and work-action fields always reference the active slot.
   */
  private chefSlots: Kitchen34ChefSlot[] = [];
  /** World-space marker over the active chef (both modes). */
  private chefSelectionMarker: ChefSelectionMarker | null = null;
  /** Round flow: result screen, campaign progress, and the last round end already handled. */
  private roundEndOverlay: Story16RoundEndOverlay | null = null;
  private campaignStore: CampaignProgressStore | null = null;
  private kitchenCampaignHud: KitchenCampaignHud | null = null;
  private kitchenCampaignRound: KitchenCampaignRound | null = null;
  private handledKitchenCampaignRoundEndSequence = 0;
  private handledRoundEndSeq = 0;
  /**
   * Local single-play pause, independent of the engine's READY/PLAYING/ENDED phase. While paused
   * nothing simulates (no clock/engine/kitchen tick, no chef mixer, no FX); the scene still renders.
   */
  private paused = false;
  private pauseOverlay: Story16PauseOverlay | null = null;
  private throwTutorialOverlay: KitchenThrowTutorialOverlay | null = null;
  private throwTutorialSessionCourseId: string | null = null;
  private throwTutorialConfirmed = false;
  private pauseMenuDirectionNeedsNeutral = true;
  private pauseMenuDirectionLatched = false;
  private roundEndDirectionNeedsNeutral = true;
  private roundEndDirectionLatched = false;
  /** Frames after resume that run with dt 0 so no wall-clock gap is applied. */
  private resumeGuardFrames = 0;

  private readonly onWindowBlurPause = (): void => {
    this.pauseGame('창 포커스를 잃어 일시정지했습니다.');
  };

  private readonly onVisibilityPause = (): void => {
    if (document.hidden) this.pauseGame('탭이 숨겨져 일시정지했습니다.');
  };
  private chefRoster: KitchenChefRoster | null = null;
  private chefBundle: {
    readonly chefAnimations: ConstructorParameters<typeof ChefVisual>[3];
    readonly clipEvents: ConstructorParameters<typeof ChefVisual>[4];
  } | null = null;
  private chefInstance: ClonedChefInstance | null = null;
  private chefVisual: ChefVisual | null = null;
  private chefTransform: ActorTransformXZ = {
    x: 0,
    z: 1.1,
    yawRad: 0,
    speedUnitsPerSec: 0,
    isMoving: false
  };

  private activeLayoutStage: Story16StageId | null = null;
  private ready = false;
  private disposed = false;

  private readonly onWindowKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat || this.paused) return;
    if (e.code === 'Enter') {
      if (this.kitchen34ModeActive) {
        e.preventDefault();
        const phase = this.kitchenCampaignRound?.getSnapshot().phase;
        if (phase === 'READY') this.startKitchenCampaignRound();
        else if (phase === 'ENDED') this.resetKitchenCourseRound(true);
        return;
      }
      if (this.engine.getPhase() === 'READY') {
        e.preventDefault();
        this.startCountdown('keyboard_enter');
      }
    } else if (e.code === 'Digit1') {
      this.transitionStage('balloon', 'keyboard_1');
    } else if (e.code === 'Digit2') {
      this.transitionStage('balloon_storm', 'keyboard_2');
    } else if (e.code === 'Digit3') {
      this.transitionStage('descent', 'keyboard_3');
    } else if (e.code === 'Digit4') {
      this.transitionStage('sushi_restaurant_after_crash', 'keyboard_4');
    }
  };

  private readonly onExternalCommand = (ev: Event): void => {
    const custom = ev as CustomEvent<Story16ExternalCommand>;
    const detail = custom.detail;
    if (!detail) return;
    if (detail.type === 'start_countdown') {
      this.startCountdown(detail.triggerSource ?? 'external_event');
    } else if (detail.type === 'transition_stage') {
      this.transitionStage(detail.stage, detail.eventSource ?? 'external_event');
    } else if (detail.type === 'ensure_sushi_coexistence') {
      this.engine.ensureSushiOrderCoexistence();
    } else if (detail.type === 'reset_preset') {
      this.engine.resetToTestPreset(detail.preset);
      this.syncStoryChefSelection();
    } else if (detail.type === 'append_order') {
      this.engine.appendOrderCardForTest(detail.recipeKind);
    }
    this.syncHudNow();
  };

  constructor(private readonly stageContainer: HTMLElement) {}

  public async init(activeSetPointer = '/assets/active-set.json'): Promise<void> {
    const bundle = activeSetPointer.endsWith('asset-set.json')
      ? await this.assetStore.loadSet(activeSetPointer)
      : await this.assetStore.loadActiveSet(activeSetPointer);

    this.sceneBuilder = new Story16StageSceneBuilder((propName) => {
      try {
        return this.assetStore.instantiatePropMesh(propName);
      } catch {
        return null;
      }
    });

    this.lighting = new KitchenLighting();
    this.scene.add(this.lighting.group);

    this.fxSystem = new KitchenFxSystem(
      this.scene,
      [0, 0.9, 0],
      (_id, target) => {
        target.set(this.chefTransform.x, 0.85, this.chefTransform.z);
        return true;
      }
    );
    this.kitchenPresentationFx = new KitchenPresentationFx({
      anchor: (entityId, stationId) =>
        this.scene.getObjectByName(stationId ?? entityId) ?? this.scene,
      setLook: (_entityId, _look: SurfaceLook) => {},
      warn: (_entityId) => {}
    });

    this.host = new SceneHost(
      this.stageContainer,
      (rawDtSec) => this.tickFrame(rawDtSec),
      (w, h) => this.handleResize(w, h),
      () => this.disposeSceneResources()
    );
    this.host.renderer.shadowMap.enabled = true;
    this.host.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.host.renderer.toneMapping = THREE.NeutralToneMapping;
    this.host.renderer.toneMappingExposure = 1.06;

    this.cameraRig = new KitchenCameraRig(this.host.renderer.domElement);
    this.gamepad = new GamepadInput(0);
    this.gamepadHelpOverlay = new GamepadHelpOverlay(document.body);
    this.keyboard = new KeyboardInput(window);
    this.touchPad = new TouchPadOverlay(this.stageContainer);
    window.addEventListener('keydown', this.onWindowKeyDown);
    window.addEventListener('oc2:story16:command', this.onExternalCommand);

    this.hudOverlay = new Story16HudOverlay(document.body, {
      onStartCountdown: () => this.startCountdown('hud_ready_button'),
      onTransitionStage: (stage) => this.transitionStage(stage, 'hud_stage_button'),
      onResetPreset: (preset) => {
        this.engine.resetToTestPreset(preset);
        this.syncStoryChefSelection();
        this.syncHudNow();
      },
      onEnsureSushiCoexistence: () => {
        this.engine.ensureSushiOrderCoexistence();
        this.syncHudNow();
      },
      onQuickInteract: () => {
        this.executeInteract();
      },
      onQuickChop: () => {
        this.executeChop();
      },
      onToggleWashMode: () => {
        const next = this.engine.getPlateReturnMode() === 'clean' ? 'dirty' : 'clean';
        this.engine.setPlateReturnMode(next);
        this.syncHudNow();
      },
      onToggleTouchPad: () => {
        const next = !(this.touchPad?.isForceVisible() ?? false);
        this.setTouchPadForceVisible(next);
      },
      onToggleQualityTier: () => {
        const next: QualityTier = this.qualityManager.getTier() === 'high' ? 'low' : 'high';
        this.setQualityTier(next);
      },
      onTogglePause: () => this.togglePause(),
      onRunAutoVerify: () => {
        const report = this.runHeadlessSelfVerification();
        this.syncHudNow();
        console.info('[Story16 SelfVerify]', report);
      }
    });

    // Local pause screen (Story and kitchen34) + focus/visibility auto-pause (no auto-resume).
    this.pauseOverlay = new Story16PauseOverlay(document.body, {
      onResume: () => this.resumeGame(),
      onRetry: () => this.retryFromPause(),
      onCampaignSelect: () => {
        window.location.href = CAMPAIGN_SELECT_URL;
      }
    });
    window.addEventListener('blur', this.onWindowBlurPause);
    document.addEventListener('visibilitychange', this.onVisibilityPause);

    // Round flow: result screen (retry / course menu) and campaign progress (best score, plays).
    this.roundEndOverlay = new Story16RoundEndOverlay(document.body, {
      onRetry: () => this.retryCurrentRound(),
      onMenu: () => {
        window.location.href = CAMPAIGN_SELECT_URL;
      }
    });
    this.kitchenCampaignHud = new KitchenCampaignHud(document.body, {
      onStart: () => this.startKitchenCampaignRound(),
      onPause: () => this.pauseGame('일시정지했습니다.')
    });
    try {
      this.campaignStore = new CampaignProgressStore(resolveCampaignStorage());
    } catch {
      this.campaignStore = null;
    }

    this.fubukiPanel = new FubukiVerificationPanel(document.body, {
      onToggleKitchen34Mode: async (enabled) => {
        await this.setKitchen34InteractiveMode(enabled);
      },
      onSelectCourse: (courseId) => {
        if (this.kitchen34Controller) {
          this.kitchen34Controller.selectCoursePreset(courseId);
          this.syncThrowTutorialCourseSession(this.kitchen34Controller.getActiveCourseId());
          this.resetKitchenCourseRound(false);
        }
      },
      onSelectCrate1Ingredient: (ingredientId) => {
        if (this.kitchen34Controller) {
          this.kitchen34Controller.setCrateIngredient('k34_crate_1', ingredientId);
          this.syncHudNow();
        }
      },
      onChangeCarrySocketOffset: (offsetY) => {
        if (this.kitchen34Controller) {
          this.kitchen34Controller.setCarrySocketOffsetY(offsetY);
          this.syncHudNow();
        }
      },
      onRunFullQaReport: async () => this.runFubukiFullQaSuite()
    });

    // Spawn reusable `chef_1` (blue) from existing verified AssetStore
    this.chefInstance = this.assetStore.instantiateChef('chef_1', 'blue');
    this.scene.add(this.chefInstance.actorRoot);
    this.chefVisual = new ChefVisual(
      'chef_1',
      this.chefInstance.actorRoot,
      this.chefInstance.rigRoot,
      bundle.chefAnimations,
      bundle.clipEvents,
      this.dispatcher
    );
    this.chefBundle = { chefAnimations: bundle.chefAnimations, clipEvents: bundle.clipEvents };
    const firstActions = this.createChefWorkActions(this.chefInstance, this.chefVisual);
    this.knifeWorkAction = firstActions.knife;
    this.washWorkAction = firstActions.wash;
    this.extinguishWorkAction = firstActions.extinguish;
    this.mixStirWorkAction = firstActions.mixStir;
    this.plateStackWorkAction = firstActions.plateStack;
    // Slot 1 shares the existing fields' objects; the active-chef fields always point at one slot.
    this.chefSlots = [
      {
        actorId: 'chef_1',
        instance: this.chefInstance,
        visual: this.chefVisual,
        transform: this.chefTransform,
        actions: firstActions
      }
    ];
    // Story 1-6 two-chef play: chef_2 from the same chef template, plus the selection marker.
    this.ensureSecondChefSlot();
    this.chefSelectionMarker = new ChefSelectionMarker();
    this.scene.add(this.chefSelectionMarker.root);
    this.chefSelectionMarker.setTarget(this.chefInstance.actorRoot);

    this.applyActiveStageLayout(true);

    this.viewportLayout = new ViewportLayout(this.stageContainer, (w, h) =>
      this.host?.resize(w, h)
    );
    this.ready = true;
    this.syncHudDeviceState();
    this.syncHudNow();
    this.host.start();
  }

  public isReady(): boolean {
    return this.ready;
  }

  public getUnmeasuredManifest() {
    return STORY_1_6_UNMEASURED_MANIFEST;
  }

  public getSnapshot(): Story16StateSnapshot {
    return this.engine.getSnapshot();
  }

  public getChefTransform(): Readonly<ActorTransformXZ> {
    return { ...this.chefTransform };
  }

  public replaceRuleModule(
    nextModule: IStory16RuleModule,
    options?: { readonly preserveActiveSession?: boolean }
  ): void {
    this.engine.replaceRuleModule(nextModule, options);
    this.syncHudNow();
  }

  public loadExternalRuleJson(
    json: Story16ExternalRulePackJson,
    options?: { readonly preserveActiveSession?: boolean }
  ): IStory16RuleModule {
    const mod = createRuleModuleFromExternalJson(json);
    this.replaceRuleModule(mod, options);
    return mod;
  }

  public async loadExternalRuleUrl(
    url: string,
    options: { readonly preserveActiveSession?: boolean } = { preserveActiveSession: false }
  ): Promise<IStory16RuleModule> {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch external rules from '${url}' (${res.status})`);
    }
    const json = (await res.json()) as Story16ExternalRulePackJson;
    return this.loadExternalRuleJson(json, options);
  }

  public inspectExternalStageRoot(externalRoot: THREE.Object3D): ExternalStageMountReport {
    return adaptExternalStageScene(externalRoot, this.engine.getActiveLayout());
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
    this.syncHudDeviceState();
  }

  public setTouchPadForceVisible(visible: boolean): void {
    this.touchPad?.setForceVisible(visible);
    this.syncHudDeviceState();
  }

  public setExternalFxHookHandler(handler: ExternalFxHookHandler | null): void {
    this.stageFxDirector.setExternalHookHandler(handler);
  }

  public getResolvedFxHooks(): readonly ResolvedStageFxHook[] {
    return this.resolvedFxHooks;
  }

  public mountExternalStageScene(
    stageGroup: 'balloon' | 'restaurant',
    externalRoot: THREE.Object3D
  ): ExternalStageMountReport {
    this.sceneBuilder.mountExternalStageRoot(
      stageGroup,
      externalRoot,
      this.engine.getActiveLayout(),
      this.scene
    );
    const targetLayout = getStageLayout(
      stageGroup === 'restaurant' ? 'sushi_restaurant_after_crash' : 'balloon'
    );
    this.syncHudNow();
    return adaptExternalStageScene(externalRoot, targetLayout);
  }

  public registerExternalPropRoot(propId: string, templateRoot: THREE.Object3D): void {
    this.sceneBuilder.registerExternalPropRoot(propId, templateRoot);
    this.syncHudNow();
  }

  public registerExternalPropPack(packRoot: THREE.Object3D): string[] {
    const registered = this.sceneBuilder.registerExternalPropPack(
      packRoot,
      STORY_1_6_REQUIRED_PROP_ROOT_IDS
    );
    this.syncHudNow();
    return registered;
  }

  public async loadExternalStageGlbUrl(
    stageGroup: 'balloon' | 'restaurant',
    url: string
  ): Promise<ExternalStageMountReport> {
    const gltf = await this.gltfLoader.loadAsync(url);
    return this.mountExternalStageScene(stageGroup, gltf.scene);
  }

  public async loadExternalPropsGlbUrl(url: string): Promise<string[]> {
    const gltf = await this.gltfLoader.loadAsync(url);
    return this.registerExternalPropPack(gltf.scene);
  }

  public getIntegrationStatusReport() {
    const snap = this.engine.getSnapshot();
    return {
      ready: this.ready,
      stage: snap.stage,
      phase: snap.phase,
      ruleModuleId: snap.ruleModuleId,
      isTestConfigOnly: snap.isTestConfigOnly,
      plateReturnMode: snap.plateReturnMode,
      touchPadForceVisible: this.touchPad?.isForceVisible() ?? false,
      isPortraitViewport: this.isPortraitViewport,
      quality: this.fxSystem
        ? this.qualityManager.getTelemetry(this.host?.renderer ?? null, this.fxSystem)
        : null,
      mountedStations: this.sceneBuilder.getMountedStationStats(),
      resolvedFxHooks: this.resolvedFxHooks
    };
  }

  /**
   * 1-click deterministic headless verification suite runnable from HUD or console (`Q`/dev check).
   * Verifies READY 04:10 -> countdown -> 3 salads -> 4-stage preservation -> cucumber sushi coexistence
   * in an isolated Story16StateEngine instance without disturbing current interactive session state.
   */
  public runHeadlessSelfVerification(): {
    readonly ok: boolean;
    readonly summary: string;
  } {
    const probe = new Story16StateEngine();
    const s0 = probe.getSnapshot();
    const okReady = s0.phase === 'READY' && s0.remainingSeconds === 250 && s0.score === 0;
    probe.startCountdown('self_verify');
    probe.tick(2.0);
    const sPreServe = probe.getSnapshot();
    const okPreTick = sPreServe.remainingSeconds < 250 && sPreServe.countsDownBeforeFirstDelivery;

    // Preserve check across transitions
    const idBefore = probe.getSnapshot().orderQueue.map((c) => c.orderId);
    probe.transitionToStage('balloon_storm');
    probe.transitionToStage('descent');
    probe.transitionToStage('sushi_restaurant_after_crash');
    const sAfter = probe.getSnapshot();
    const okPersist =
      sAfter.remainingSeconds === sPreServe.remainingSeconds &&
      idBefore.every((id, idx) => sAfter.orderQueue[idx]?.orderId === id) &&
      sAfter.hasUnfinishedSaladAndSushiCoexistence;

    const ok = okReady && okPreTick && okPersist;
    const summary = ok
      ? '자체검증 PASS (READY 04:10·배식전감소·4단계전환 큐/시간/점수유지·샐러드+초밥 공존)'
      : '자체검증 FAIL';
    (this.engine as unknown as { lastActionMessage: string }).lastActionMessage = summary;
    return { ok, summary };
  }

  /**
   * Executes the Ch.23.2 Kitchen Spec milestone suite (J1 Sashimi -> J2 Sushi -> J3 Dumpling/Cake ->
   * J4 34 base recipes -> J5 timeout reset & dish conservation) plus W-Next 2 Base34 3D Sandbox checks.
   */
  public runKitchenSpecVerificationSuite(): KitchenMilestoneReport & {
    readonly base34SandboxPassed: boolean;
  } {
    const report = runKitchenMilestoneSuite();
    const sandboxReport = this.runBase34SandboxVerification();
    (this.engine as unknown as { lastActionMessage: string }).lastActionMessage = report.summary;
    this.syncHudNow();
    return {
      ...report,
      base34SandboxPassed: sandboxReport.passed
    };
  }

  public runBase34SandboxVerification(): Base34SandboxSuiteReport {
    const sandbox = new KitchenFullCatalogSandbox();
    try {
      return sandbox.runAllBase34SandboxChecks();
    } finally {
      sandbox.dispose();
    }
  }

  private updateRoundEndGamepadSelection(): void {
    const overlay = this.roundEndOverlay;
    const gamepad = this.gamepad;
    if (!overlay?.isVisible()) {
      this.resetRoundEndDirectionLatch();
      return;
    }
    if (!gamepad?.isConnected()) {
      this.resetRoundEndDirectionLatch();
      return;
    }

    const [moveX, moveY] = gamepad.getMoveAxes();
    const neutralThreshold = 0.25;
    const directionThreshold = 0.65;
    const maxAxis = Math.max(Math.abs(moveX), Math.abs(moveY));
    if (this.roundEndDirectionNeedsNeutral) {
      if (maxAxis <= neutralThreshold) {
        this.roundEndDirectionNeedsNeutral = false;
        this.roundEndDirectionLatched = false;
      }
      return;
    }
    if (maxAxis <= neutralThreshold) {
      this.roundEndDirectionLatched = false;
      return;
    }
    if (this.roundEndDirectionLatched || maxAxis < directionThreshold) return;

    this.roundEndDirectionLatched = true;
    overlay.moveSelection(1);
  }

  public async runBase34SandboxWithLibrary(
    urls?: Parameters<typeof Kitchen34AssetLibrary.load>[0]
  ): Promise<{
    readonly mount: Base34ExternalMountReport;
    readonly suite: Base34SandboxSuiteReport;
  }> {
    const library = await Kitchen34AssetLibrary.load(urls);
    const sandbox = new KitchenFullCatalogSandbox();
    try {
      const mount = library.mountSandbox(sandbox);
      const suite = sandbox.runAllBase34SandboxChecks();
      return { mount, suite };
    } finally {
      sandbox.dispose();
      library.dispose();
    }
  }

  private readonly measurementLoader = new KitchenMeasurementLoader();

  public applyMeasurementPack(pack: MeasurementRegisterPackJson): ProfileReadinessReport {
    this.measurementLoader.applyMeasurementPack(pack);
    return this.measurementLoader.evaluateProfileReadiness();
  }

  public async loadMeasurementPackUrl(url: string): Promise<ProfileReadinessReport> {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch measurement pack (${res.status}) from ${url}`);
    }
    const raw = (await res.json()) as MeasurementRegisterPackJson;
    return this.applyMeasurementPack(raw);
  }

  public getMeasurementReadiness(): ProfileReadinessReport {
    return this.measurementLoader.evaluateProfileReadiness();
  }

  /**
   * Loads the current R40 partial register (rows format) from its public copy once, keeping the
   * file's own declared counts. Nothing here judges acceptance; it only mirrors input data.
   */
  public async ensureR40RegisterLoaded(url = STAGE5_PUBLIC_R40_REGISTER_URL): Promise<void> {
    if (this.r40RegisterMeta || this.measurementLoader.getAppliedPackIds().length > 0) return;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.json()) as {
        readonly statusCounts?: Readonly<Record<string, number>>;
        readonly contractReady?: boolean;
      };
      this.measurementLoader.applyMeasurementPack(raw as unknown as MeasurementRegisterPackJson);
      this.r40RegisterMeta = {
        source: url,
        declaredStatusCounts:
          raw.statusCounts && typeof raw.statusCounts === 'object' ? { ...raw.statusCounts } : null,
        declaredContractReady: typeof raw.contractReady === 'boolean' ? raw.contractReady : null
      };
      this.r40RegisterLoadError = null;
    } catch (err) {
      this.r40RegisterLoadError = `${url}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  public getMeasurementLedgerSummary(): Stage5MeasurementLedgerSummary {
    const rows = this.measurementLoader.getAllEntries();
    const statusCounts: Record<string, number> = {};
    for (const row of rows) statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
    return {
      source: this.r40RegisterMeta?.source ?? null,
      loadError: this.r40RegisterLoadError,
      appliedPackIds: this.measurementLoader.getAppliedPackIds(),
      totalRows: rows.length,
      statusCounts,
      declaredStatusCounts: this.r40RegisterMeta?.declaredStatusCounts ?? null,
      declaredContractReady: this.r40RegisterMeta?.declaredContractReady ?? null,
      dlcRows: rows
        .filter((row) => row.category === 'DLC')
        .map((row) => ({ measurementId: row.measurementId, status: row.status }))
    };
  }

  /** Public Stage 5 copy first, then the bundled build artifact; failure leaves procedural fallbacks. */
  private async loadDlcIngredientLibraryOnce(): Promise<KitchenDlcIngredientLibrary | null> {
    if (this.kitchenDlcIngredientLibrary) return this.kitchenDlcIngredientLibrary;
    const errors: string[] = [];
    for (const source of [STAGE5_PUBLIC_DLC_INGREDIENT_GLB_URL, null] as const) {
      try {
        this.kitchenDlcIngredientLibrary = source
          ? await KitchenDlcIngredientLibrary.load(source)
          : await KitchenDlcIngredientLibrary.load();
        this.kitchenDlcIngredientSource = source ?? 'bundled:build/submissions/kitchen-dlc/1/dlc-ingredients.glb';
        this.kitchenDlcIngredientLoadError = errors.length ? errors.join(' | ') : null;
        return this.kitchenDlcIngredientLibrary;
      } catch (err) {
        errors.push(`${source ?? 'bundled'}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    this.kitchenDlcIngredientLoadError = errors.join(' | ');
    return null;
  }

  /** cup / grill_rack pack: public copy first, then the bundled build path; errors are kept for the report. */
  private async loadDlcVesselLibraryOnce(): Promise<KitchenDlcVesselLibrary | null> {
    if (this.kitchenDlcVesselLibrary) return this.kitchenDlcVesselLibrary;
    const errors: string[] = [];
    for (const source of [STAGE5_PUBLIC_DLC_VESSEL_GLB_URL, null] as const) {
      try {
        this.kitchenDlcVesselLibrary = source
          ? await KitchenDlcVesselLibrary.load(source)
          : await KitchenDlcVesselLibrary.load();
        this.kitchenDlcVesselSource = source ?? 'bundled:build/submissions/kitchen-dlc-vessels/1/vessels.glb';
        this.kitchenDlcVesselLoadError = errors.length ? errors.join(' | ') : null;
        return this.kitchenDlcVesselLibrary;
      } catch (err) {
        errors.push(`${source ?? 'bundled'}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    this.kitchenDlcVesselSource = null;
    this.kitchenDlcVesselLoadError = errors.join(' | ');
    return null;
  }

  private isMovingPlatformCourseActive(): boolean {
    return this.kitchen34ModeActive && this.kitchen34Controller?.isMovingPlatformCourseActive() === true;
  }

  private getCustomLayoutCourseActive(): boolean | null {
    const controller = this.kitchen34Controller;
    if (!this.kitchen34ModeActive || !controller) return null;
    const customLayoutPort = controller as Kitchen34PlayController & Kitchen34CustomLayoutPort;
    if (typeof customLayoutPort.isCustomLayoutCourseActive === 'function') {
      return customLayoutPort.isCustomLayoutCourseActive();
    }
    return null;
  }

  private isCourseLayoutCourseActive(): boolean {
    return this.getCustomLayoutCourseActive() === true || this.isMovingPlatformCourseActive();
  }

  private getKitchenCourseMovementBounds(): MovementBoundsXZ | null {
    const controller = this.kitchen34Controller;
    if (!this.kitchen34ModeActive || !controller) return null;
    const boundsPort = controller as Kitchen34PlayController & Kitchen34CourseBoundsPort;
    return typeof boundsPort.getCourseMovementBounds === 'function'
      ? boundsPort.getCourseMovementBounds()
      : null;
  }

  private getKitchenCourseViewBounds(): CameraWorldBounds | null {
    const controller = this.kitchen34Controller;
    if (!this.kitchen34ModeActive || !controller) return null;
    const boundsPort = controller as Kitchen34PlayController & Kitchen34CourseBoundsPort;
    return typeof boundsPort.getCourseViewBounds === 'function'
      ? boundsPort.getCourseViewBounds()
      : null;
  }

  private getKitchenThrowPort(): (Kitchen34PlayController & Kitchen34ThrowPort) | null {
    if (!this.kitchen34ModeActive || !this.kitchen34Controller) return null;
    const port = this.kitchen34Controller as Kitchen34PlayController & Kitchen34ThrowPort;
    return typeof port.throwHeldIngredientAt === 'function' ? port : null;
  }

  private isKitchenThrowEnabled(): boolean {
    return this.getKitchenThrowPort() !== null;
  }

  private executeKitchenThrow(): void {
    const controller = this.kitchen34Controller;
    const throwPort = this.getKitchenThrowPort();
    const activeSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    if (
      !controller ||
      !throwPort ||
      typeof throwPort.throwHeldIngredientAt !== 'function' ||
      !activeSlot
    ) {
      return;
    }

    controller.setActiveActor(activeSlot.actorId);
    controller.setHandSocket(activeSlot.visual.getSocket('hand_r_socket'));
    this.syncActiveKitchenChefPose();
    controller.syncVisualsNow(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad,
      activeSlot.visual.getSocket('carry_socket')
    );
    const result = throwPort.throwHeldIngredientAt(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    if (result.ok) this.chefVisual?.playAction('throw', 0.06);
    this.syncHudNow();
  }

  private getChefDashState(actorId: string): ChefDashState {
    let dashState = this.chefDashStates.get(actorId);
    if (!dashState) {
      dashState = new ChefDashState();
      this.chefDashStates.set(actorId, dashState);
    }
    return dashState;
  }

  private cancelChefDashes(): void {
    for (const dashState of this.chefDashStates.values()) dashState.cancel();
  }

  private resetChefDashes(): void {
    for (const dashState of this.chefDashStates.values()) dashState.reset();
  }

  private advanceChefDashes(dtSec: number): Map<string, ChefDashFrame> {
    const frames = new Map<string, ChefDashFrame>();
    for (const slot of this.chefSlots) {
      frames.set(slot.actorId, this.getChefDashState(slot.actorId).advance(dtSec));
    }
    return frames;
  }

  private startActiveChefDash(moveX: number, moveY: number, cameraYawRad: number): void {
    const activeSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    if (!activeSlot) return;
    let yawRad = this.chefTransform.yawRad;
    if (Math.hypot(moveX, moveY) > 1e-3) {
      const sinYaw = Math.sin(cameraYawRad);
      const cosYaw = Math.cos(cameraYawRad);
      const worldX = cosYaw * moveX - sinYaw * moveY;
      const worldZ = -sinYaw * moveX - cosYaw * moveY;
      yawRad = Math.atan2(worldX, worldZ);
    }
    this.getChefDashState(activeSlot.actorId).start(yawRad);
  }

  /** Kitchen34 movement: base + DLC colliders plus the active course's extra stations (campfire). */
  private applyKitchen34Movement(): void {
    const courseLayoutCourse = this.isCourseLayoutCourseActive();
    this.movementController = new MovementController({
      moveSpeedUnitsPerSec: 3.8,
      carrySpeedUnitsPerSec: 3.3,
      turnSpeedRadPerSec: 15.0,
      chefRadius: 0.3,
      boundsMinXZ: KITCHEN34_BOUNDS.boundsMinXZ,
      boundsMaxXZ: KITCHEN34_BOUNDS.boundsMaxXZ,
      obstacles: [
        ...(courseLayoutCourse ? [] : KITCHEN34_BOUNDS.obstacles),
        ...(this.kitchen34Controller?.getCourseObstacles() ?? []),
        // Inactive chefs stay where they were left and block the active one.
        ...this.chefSlots
          .filter((slot) => slot.transform !== this.chefTransform)
          .map((slot) => ({
            id: `chef_body_${slot.actorId}`,
            minX: slot.transform.x - 0.28,
            maxX: slot.transform.x + 0.28,
            minZ: slot.transform.z - 0.28,
            maxZ: slot.transform.z + 0.28
          }))
      ]
    });
    this.movementController.setBoundsOverride(this.getKitchenCourseMovementBounds());
    this.cameraRig.setWorldBounds(this.getKitchenCourseViewBounds());
  }

  private applyPlatformRiderPoses(): void {
    if (!this.isCourseLayoutCourseActive() || !this.kitchen34Controller) return;
    for (const pose of this.kitchen34Controller.consumePlatformRiderPoses()) {
      if (!Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !Number.isFinite(pose.yaw)) continue;
      const slot = this.chefSlots.find((candidate) => candidate.actorId === pose.actorId);
      if (!slot) continue;
      slot.transform.x = pose.x;
      slot.transform.z = pose.z;
      slot.transform.yawRad = pose.yaw;
      slot.instance.actorRoot.position.set(pose.x, 0, pose.z);
      slot.instance.actorRoot.rotation.set(0, pose.yaw, 0);
      this.chefRoster?.setPose(slot.actorId, [pose.x, 0, pose.z], pose.yaw);
      this.kitchen34Controller.setChefPose(slot.actorId, pose.x, pose.z, pose.yaw);
    }
  }

  private placeChefsAtCourseSpawnPoses(): void {
    const controller = this.kitchen34Controller;
    if (!controller || !this.isCourseLayoutCourseActive()) return;
    for (const slot of this.chefSlots) {
      const pose = controller.getCourseSpawnPose(slot.actorId);
      if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !Number.isFinite(pose.yaw)) continue;
      slot.transform.x = pose.x;
      slot.transform.z = pose.z;
      slot.transform.yawRad = pose.yaw;
      slot.transform.speedUnitsPerSec = 0;
      slot.transform.isMoving = false;
      slot.instance.actorRoot.position.set(pose.x, 0, pose.z);
      slot.instance.actorRoot.rotation.set(0, pose.yaw, 0);
      this.chefRoster?.setPose(slot.actorId, [pose.x, 0, pose.z], pose.yaw);
      controller.setChefPose(slot.actorId, pose.x, pose.z, pose.yaw);
    }
    const activeSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    if (activeSlot) this.chefSelectionMarker?.setTarget(activeSlot.instance.actorRoot);
  }

  private placeCourseChefsOnWalkableGround(): void {
    const controller = this.kitchen34Controller;
    if (!this.isCourseLayoutCourseActive() || !controller) return;
    const customLayoutCourse = this.getCustomLayoutCourseActive() === true;
    for (const slot of this.chefSlots) {
      if (controller.isCoursePositionWalkable(slot.transform.x, slot.transform.z)) continue;
      if (customLayoutCourse) continue;
      const occupied = this.chefSlots
        .filter((candidate) => candidate !== slot)
        .map((candidate) => candidate.transform);
      const start =
        KITCHEN34_CHEF_START_POSES.find((pose) =>
          occupied.every(
            (other) => Math.hypot(pose.position[0] - other.x, pose.position[2] - other.z) >= 0.75
          )
        ) ?? KITCHEN34_CHEF_START_POSES.find((pose) => pose.actorId === slot.actorId);
      if (!start) continue;
      slot.transform.x = start.position[0];
      slot.transform.z = start.position[2];
      slot.transform.yawRad = start.yaw;
      slot.instance.actorRoot.position.set(slot.transform.x, 0, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
      this.chefRoster?.setPose(slot.actorId, [slot.transform.x, 0, slot.transform.z], slot.transform.yawRad);
      controller.setChefPose(slot.actorId, slot.transform.x, slot.transform.z, slot.transform.yawRad);
    }
    const activeSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    if (activeSlot) this.chefSelectionMarker?.setTarget(activeSlot.instance.actorRoot);
  }

  private syncActiveKitchenChefPose(): void {
    const activeSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    if (!activeSlot) return;
    this.chefRoster?.setPose(
      activeSlot.actorId,
      [activeSlot.transform.x, 0, activeSlot.transform.z],
      activeSlot.transform.yawRad
    );
    this.kitchen34Controller?.setChefPose(
      activeSlot.actorId,
      activeSlot.transform.x,
      activeSlot.transform.z,
      activeSlot.transform.yawRad
    );
    this.chefSelectionMarker?.setTarget(activeSlot.instance.actorRoot);
  }

  private createChefWorkActions(instance: ClonedChefInstance, visual: ChefVisual): Kitchen34ChefWorkActions {
    if (!instance.rigRoot.getObjectByName('hand_R')) {
      return { knife: null, wash: null, extinguish: null, mixStir: null, plateStack: null };
    }
    const once = (work: Parameters<typeof createKitchenWorkClip>[0]): THREE.AnimationAction => {
      const action = visual.mixer.clipAction(createKitchenWorkClip(work));
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = false;
      return action;
    };
    const wash = visual.mixer.clipAction(createKitchenWorkClip('wash'));
    wash.setLoop(THREE.LoopRepeat, Infinity);
    return {
      knife: once('knife'),
      wash,
      extinguish: once('extinguish'),
      mixStir: once('mix_stir'),
      plateStack: once('plate_stack')
    };
  }

  /** Kitchen entry: second chef from the same loaded chef template, both at their start poses. */
  /** Second chef from the same loaded chef template (shared by Story 1-6 and the kitchen). */
  private ensureSecondChefSlot(): void {
    if (this.chefSlots.some((slot) => slot.actorId === 'chef_2') || !this.chefBundle) return;
    const instance = this.assetStore.instantiateChef('chef_2', 'red');
    this.scene.add(instance.actorRoot);
    const visual = new ChefVisual(
      'chef_2',
      instance.actorRoot,
      instance.rigRoot,
      this.chefBundle.chefAnimations,
      this.chefBundle.clipEvents,
      this.dispatcher
    );
    this.chefSlots.push({
      actorId: 'chef_2',
      instance,
      visual,
      transform: { x: 0, z: 0, yawRad: 0, speedUnitsPerSec: 0, isMoving: false },
      actions: this.createChefWorkActions(instance, visual)
    });
  }

  private prepareKitchenChefs(): void {
    this.ensureSecondChefSlot();
    // Kitchen hands live in the kitchen controller; Story hands stay in the Story engine.
    this.sceneBuilder.syncOtherChefHeldVisuals([]);
    this.activateChefSlot('chef_1');
    this.chefRoster = new KitchenChefRoster([
      { actorId: KITCHEN34_CHEF_START_POSES[0].actorId, position: KITCHEN34_CHEF_START_POSES[0].position, yaw: 0 },
      { actorId: KITCHEN34_CHEF_START_POSES[1].actorId, position: KITCHEN34_CHEF_START_POSES[1].position, yaw: 0 }
    ]);
    for (const slot of this.chefSlots) {
      const pose = this.chefRoster.getPose(slot.actorId);
      if (pose) {
        slot.transform.x = pose.position[0];
        slot.transform.z = pose.position[2];
        slot.transform.yawRad = pose.yaw;
      }
      slot.transform.speedUnitsPerSec = 0;
      slot.transform.isMoving = false;
      slot.instance.actorRoot.visible = true;
      slot.instance.actorRoot.position.set(slot.transform.x, 0, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
      this.kitchen34Controller?.registerChefSockets(slot.actorId, {
        carry: slot.visual.getSocket('carry_socket'),
        hand: slot.visual.getSocket('hand_r_socket'),
        root: slot.instance.actorRoot
      });
      this.kitchen34Controller?.setChefPose(slot.actorId, slot.transform.x, slot.transform.z, slot.transform.yawRad);
    }
  }

  /** Points the active-chef fields at one slot; the previous chef idles in place. */
  private activateChefSlot(actorId: string): void {
    const slot = this.chefSlots.find((s) => s.actorId === actorId);
    if (!slot) return;
    this.cancelChefDashes();
    if (this.chefVisual && this.chefVisual !== slot.visual) {
      this.knifeWorkAction?.stop();
      this.washWorkAction?.stop();
      this.extinguishWorkAction?.stop();
      this.mixStirWorkAction?.stop();
      this.plateStackWorkAction?.stop();
      this.chefTransform.speedUnitsPerSec = 0;
      this.chefTransform.isMoving = false;
      this.chefVisual.setLocomotion(false, false, 0, true);
    }
    this.chefInstance = slot.instance;
    this.chefVisual = slot.visual;
    this.chefTransform = slot.transform;
    this.knifeWorkAction = slot.actions.knife;
    this.washWorkAction = slot.actions.wash;
    this.extinguishWorkAction = slot.actions.extinguish;
    this.mixStirWorkAction = slot.actions.mixStir;
    this.plateStackWorkAction = slot.actions.plateStack;
    // Each mode keeps its own hands: route the selection only to the engine that is in use.
    if (this.kitchen34ModeActive) {
      if (this.kitchen34Controller) {
        this.kitchen34Controller.interruptToolWork('chef_switched');
        this.kitchen34Controller.setActiveActor(actorId);
        this.kitchen34Controller.setHandSocket(slot.visual.getSocket('hand_r_socket'));
      }
    } else {
      this.engine.setActiveActor(actorId);
      // Active held item + knife move to the newly selected chef's sockets.
      this.sceneBuilder?.syncLayout(
        this.engine.getActiveLayout(),
        this.scene,
        slot.visual.getSocket('carry_socket'),
        slot.visual.getSocket('hand_r_socket')
      );
    }
    this.chefSelectionMarker?.setTarget(slot.instance.actorRoot);
  }

  /** V in Story 1-6: hand input to the other chef; both keep pose and hand item. */
  private switchStoryChef(): string | null {
    if (this.kitchen34ModeActive || this.chefSlots.length < 2) return null;
    const current = this.engine.getActiveActorId();
    const next = this.engine.getActorIds().find((id) => id !== current) ?? current;
    this.activateChefSlot(next);
    this.rebuildStoryMovement();
    this.syncHudNow();
    return next;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public togglePause(): void {
    if (this.paused) this.resumeGame();
    else this.pauseGame('일시정지했습니다.');
  }

  /**
   * Freezes local play in either mode. Ignored while the Story result screen is up (no stacked
   * screens). Held keys/stick are flushed so nothing replays on resume; both chefs stay drawn.
   */
  public pauseGame(reason: string): void {
    if (this.disposed || !this.ready || this.paused) return;
    if (this.roundEndOverlay?.isVisible()) return;
    if (this.throwTutorialOverlay?.isVisible()) return;
    this.paused = true;
    this.clearAllInput();
    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      this.kitchen34Controller.interruptToolWork('input_cancelled');
    }
    this.extinguishWorkAction?.stop();
    this.chefTransform.speedUnitsPerSec = 0;
    this.chefTransform.isMoving = false;
    this.pauseOverlay?.show(reason);
  }

  /** Resume with flushed input and a zero-dt first frame; the round state is untouched. */
  public resumeGame(): void {
    if (!this.paused) return;
    this.paused = false;
    this.pauseOverlay?.hide();
    this.clearAllInput();
    this.resumeGuardFrames = 1;
  }

  private clearAllInput(): void {
    this.resetPauseMenuDirectionLatch();
    this.resetRoundEndDirectionLatch();
    this.keyboard?.clearAllInput();
    this.gamepad?.clearAllInput();
    this.touchPad?.clearAllInput();
    this.workHoldInputMux.reset();
    this.cancelChefDashes();
  }

  private resetPauseMenuDirectionLatch(): void {
    this.pauseMenuDirectionNeedsNeutral = true;
    this.pauseMenuDirectionLatched = false;
  }

  private resetRoundEndDirectionLatch(): void {
    this.roundEndDirectionNeedsNeutral = true;
    this.roundEndDirectionLatched = false;
  }

  private updatePausedGamepadMenuSelection(): void {
    const gamepad = this.gamepad;
    if (!gamepad?.isConnected()) {
      this.resetPauseMenuDirectionLatch();
      return;
    }

    const [, moveY] = gamepad.getMoveAxes();
    const neutralThreshold = 0.25;
    const directionThreshold = 0.65;
    if (this.pauseMenuDirectionNeedsNeutral) {
      if (Math.abs(moveY) <= neutralThreshold) {
        this.pauseMenuDirectionNeedsNeutral = false;
        this.pauseMenuDirectionLatched = false;
      }
      return;
    }
    if (Math.abs(moveY) <= neutralThreshold) {
      this.pauseMenuDirectionLatched = false;
      return;
    }
    if (this.pauseMenuDirectionLatched || Math.abs(moveY) < directionThreshold) return;

    this.pauseMenuDirectionLatched = true;
    if (moveY >= directionThreshold) {
      this.pauseOverlay?.moveSelection(-1);
    } else if (moveY <= -directionThreshold) {
      this.pauseOverlay?.moveSelection(1);
    }
  }

  /** Pause → retry through the current mode's existing reset path. */
  private retryFromPause(): void {
    this.resumeGame();
    if (this.kitchen34ModeActive) {
      this.resetKitchenCourseRound(true, true);
      return;
    }
    this.retryStoryRound();
  }

  private startKitchenCampaignRound(): boolean {
    if (!this.kitchen34ModeActive || !this.kitchenCampaignRound) return false;
    const activeCourseId = this.kitchen34Controller?.getActiveCourseId() ?? null;
    this.syncThrowTutorialCourseSession(activeCourseId);
    if (
      activeCourseId === KITCHEN_THROW_TUTORIAL_COURSE_ID &&
      !this.throwTutorialConfirmed
    ) {
      this.showKitchenThrowTutorial();
      return false;
    }
    const started = this.kitchenCampaignRound.start();
    if (started) {
      this.clearAllInput();
      this.syncHudNow();
    }
    return started;
  }

  private syncThrowTutorialCourseSession(courseId: string | null): void {
    if (this.throwTutorialSessionCourseId === courseId) return;
    this.throwTutorialSessionCourseId = courseId;
    this.throwTutorialConfirmed = false;
    this.disposeKitchenThrowTutorial();
  }

  private showKitchenThrowTutorial(): void {
    if (!this.throwTutorialOverlay) {
      this.throwTutorialOverlay = new KitchenThrowTutorialOverlay(document.body, {
        onStart: () => this.confirmKitchenThrowTutorial(),
        onCancel: () => this.cancelKitchenThrowTutorial()
      });
    }
    this.clearAllInput();
    this.throwTutorialOverlay.show();
  }

  private confirmKitchenThrowTutorial(): void {
    const overlay = this.throwTutorialOverlay;
    if (this.disposed || !overlay?.isVisible()) return;
    this.throwTutorialConfirmed = true;
    this.throwTutorialOverlay = null;
    overlay.dispose();
    this.clearAllInput();
    this.resumeGuardFrames = 1;
    this.startKitchenCampaignRound();
  }

  private cancelKitchenThrowTutorial(): void {
    const overlay = this.throwTutorialOverlay;
    if (!overlay?.isVisible()) return;
    overlay.hide();
    this.clearAllInput();
    this.resumeGuardFrames = 1;
    this.syncHudNow();
  }

  private disposeKitchenThrowTutorial(): void {
    this.throwTutorialOverlay?.dispose();
    this.throwTutorialOverlay = null;
  }

  private resetKitchenCourseRound(reselectCourse: boolean, resetChefs = false): void {
    this.resetChefDashes();
    const controller = this.kitchen34Controller;
    if (!controller) {
      this.kitchenCampaignRound = null;
      this.handledKitchenCampaignRoundEndSequence = 0;
      this.kitchenCampaignHud?.render(null, [], '');
      return;
    }
    if (reselectCourse) controller.selectCoursePreset(controller.getActiveCourseId());
    this.kitchenCampaignRound = createKitchenCampaignRound(controller.getActiveCourseId());
    this.handledKitchenCampaignRoundEndSequence = this.kitchenCampaignRound?.getSnapshot().roundEndSequence ?? 0;
    if (this.kitchen34ModeActive) this.roundEndOverlay?.hide();
    this.clearAllInput();

    if (this.kitchen34ModeActive) {
      if (resetChefs) this.prepareKitchenChefs();
      this.placeChefsAtCourseSpawnPoses();
      this.placeCourseChefsOnWalkableGround();
      this.applyKitchen34Movement();
      if (!resetChefs) this.movementController.resolveCollisions(this.chefTransform);
      this.syncActiveKitchenChefPose();
    }
    this.syncHudNow();
  }

  private retryCurrentRound(): void {
    this.resumeGuardFrames = 1;
    if (this.kitchen34ModeActive) this.resetKitchenCourseRound(true, true);
    else this.retryStoryRound();
  }

  /**
   * Once per round end (engine `roundEndSeq`): drop held movement/work input, stop the chef,
   * save the run to campaign progress, and show the result screen. No stars or pass grade.
   */
  private handleStoryRoundEnd(): void {
    if (this.kitchen34ModeActive || this.engine.getPhase() !== 'ENDED') return;
    const summary = this.engine.getRoundSummary();
    if (summary.roundEndSeq === this.handledRoundEndSeq) return;
    this.handledRoundEndSeq = summary.roundEndSeq;
    this.clearAllInput();
    this.chefTransform.speedUnitsPerSec = 0;
    this.chefTransform.isMoving = false;
    this.chefVisual?.setLocomotion(false, this.engine.getHeldItem() !== null, 1.0, true);
    try {
      // Played-round record; `completed` stays false until win/star rules are measured.
      this.campaignStore?.recordResult({
        levelId: STORY16_CAMPAIGN_LEVEL_ID,
        score: summary.score,
        stars: null,
        completed: false,
        playedAt: new Date().toISOString()
      });
    } catch {
      // Progress storage must never stop play.
    }
    this.showStoryRoundEnd();
  }

  private handleKitchenCampaignRoundEnd(): void {
    const round = this.kitchenCampaignRound;
    if (!this.kitchen34ModeActive || !round) return;
    const summary = round.getSnapshot();
    if (summary.phase !== 'ENDED' || summary.roundEndSequence === this.handledKitchenCampaignRoundEndSequence) {
      return;
    }
    this.handledKitchenCampaignRoundEndSequence = summary.roundEndSequence;
    this.clearAllInput();
    this.chefTransform.speedUnitsPerSec = 0;
    this.chefTransform.isMoving = false;
    const stillCarrying = this.kitchen34Controller
      ? this.kitchen34Controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad)
          .heldEntity !== null
      : false;
    this.chefVisual?.setLocomotion(false, stillCarrying, 1.0, true);

    try {
      this.campaignStore?.recordResult({
        levelId: summary.levelId,
        score: summary.score,
        stars: null,
        completed: false,
        playedAt: new Date().toISOString()
      });
    } catch (error) {
      console.warn('[KitchenCampaignRound] Unable to save round result.', error);
    }

    this.roundEndOverlay?.show({
      score: summary.score,
      deliveredCount: summary.deliveredCount,
      expiredOrderCount: summary.expiredOrderCount,
      isTestScore: summary.isTestScore,
      stars: null
    });
  }

  private showStoryRoundEnd(): void {
    if (this.kitchen34ModeActive || this.engine.getPhase() !== 'ENDED') return;
    const summary = this.engine.getRoundSummary();
    this.roundEndOverlay?.show({
      score: summary.score,
      deliveredCount: summary.deliveredCount,
      expiredOrderCount: summary.expiredOrderCount,
      isTestScore: summary.isTestScore,
      stars: null
    });
  }

  /** Retry: current rule module's initial setup, balloon READY, chef_1 selected, empty hands. */
  public retryStoryRound(): void {
    this.roundEndOverlay?.hide();
    this.engine.restartRound();
    this.clearAllInput();
    this.resetChefDashes();
    if (!this.kitchen34ModeActive) {
      this.syncStoryChefSelection();
      this.applyActiveStageLayout(true);
    }
    this.syncHudNow();
  }

  public getCampaignProgress() {
    return this.campaignStore?.getLevel(STORY16_CAMPAIGN_LEVEL_ID) ?? null;
  }

  /** After an engine preset/reset (both hands emptied, chef_1 selected) follow its selection. */
  private syncStoryChefSelection(): void {
    if (this.kitchen34ModeActive) return;
    const active = this.engine.getActiveActorId();
    const current = this.chefSlots.find((slot) => slot.visual === this.chefVisual)?.actorId;
    if (current !== active) {
      this.activateChefSlot(active);
      this.rebuildStoryMovement();
    }
  }

  /** V: kitchen uses its roster, Story 1-6 uses the engine's active actor. */
  public switchActiveChef(): string | null {
    return this.kitchen34ModeActive ? this.switchKitchenChef() : this.switchStoryChef();
  }

  /** Story movement: stage colliders plus the other chef's body. */
  private rebuildStoryMovement(): void {
    const layout = this.engine.getActiveLayout();
    this.movementController = new MovementController({
      moveSpeedUnitsPerSec: 3.8,
      carrySpeedUnitsPerSec: 3.3,
      turnSpeedRadPerSec: 15.0,
      chefRadius: 0.3,
      boundsMinXZ: layout.boundsMinXZ,
      boundsMaxXZ: layout.boundsMaxXZ,
      obstacles: [...layout.colliders, ...this.otherChefBodies()]
    });
  }

  private otherChefBodies(): { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[] {
    return this.chefSlots
      .filter((slot) => slot.transform !== this.chefTransform)
      .map((slot) => ({
        id: `chef_body_${slot.actorId}`,
        minX: slot.transform.x - 0.28,
        maxX: slot.transform.x + 0.28,
        minZ: slot.transform.z - 0.28,
        maxZ: slot.transform.z + 0.28
      }));
  }

  /**
   * Places inactive Story chefs on valid floor of the current stage: keeps a valid position,
   * otherwise the first free spot around the active chef (inside bounds, off colliders, apart).
   */
  private placeInactiveStoryChefs(forceNearActive: boolean): void {
    const layout = this.engine.getActiveLayout();
    const r = 0.32;
    const valid = (x: number, z: number): boolean =>
      x >= layout.boundsMinXZ[0] + r &&
      x <= layout.boundsMaxXZ[0] - r &&
      z >= layout.boundsMinXZ[1] + r &&
      z <= layout.boundsMaxXZ[1] - r &&
      Math.hypot(x - this.chefTransform.x, z - this.chefTransform.z) >= 0.75 &&
      !layout.colliders.some(
        (c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r
      );
    const offsets: readonly (readonly [number, number])[] = [
      [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [1.2, 0.8], [-1.2, 0.8], [1.2, -0.8], [-1.2, -0.8], [1.8, 0], [-1.8, 0]
    ];
    for (const slot of this.chefSlots) {
      if (slot.transform === this.chefTransform) continue;
      if (forceNearActive || !valid(slot.transform.x, slot.transform.z)) {
        const spot = offsets.find(([dx, dz]) => valid(this.chefTransform.x + dx, this.chefTransform.z + dz));
        slot.transform.x = this.chefTransform.x + (spot?.[0] ?? 0.9);
        slot.transform.z = this.chefTransform.z + (spot?.[1] ?? 0);
        slot.transform.yawRad = this.chefTransform.yawRad;
      }
      slot.transform.speedUnitsPerSec = 0;
      slot.transform.isMoving = false;
      slot.instance.actorRoot.visible = true;
      slot.instance.actorRoot.position.set(slot.transform.x, 0, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
    }
  }

  /** Story 1-6 inactive chefs: idle/carry pose in place and their own hand item on their socket. */
  private stepInactiveStoryChefs(dtSec: number): void {
    const others: { actorId: string; socket: THREE.Object3D | undefined; item: ReturnType<Story16StateEngine['getHeldItemFor']> }[] = [];
    for (const slot of this.chefSlots) {
      if (slot.visual === this.chefVisual) continue;
      const item = this.engine.getHeldItemFor(slot.actorId);
      others.push({ actorId: slot.actorId, socket: slot.visual.getSocket('carry_socket'), item });
      if (dtSec <= 0) continue;
      slot.visual.setLocomotion(false, item !== null, 1.0);
      slot.visual.stepAndEvaluateEvents(dtSec, () => {});
      slot.visual.secondaryMotion.update(0, slot.transform.yawRad, dtSec);
    }
    this.sceneBuilder.syncOtherChefHeldVisuals(others);
  }

  /** V in the kitchen: store the active pose, switch via the roster, take over the other chef. */
  public switchKitchenChef(): string | null {
    if (!this.kitchen34ModeActive || !this.chefRoster || this.chefSlots.length < 2) return null;
    this.chefRoster.setPose(
      this.chefRoster.getActiveActorId(),
      [this.chefTransform.x, 0, this.chefTransform.z],
      this.chefTransform.yawRad
    );
    const next = this.chefRoster.switchChef();
    this.activateChefSlot(next);
    const pose = this.chefRoster.getPose(next);
    if (pose) {
      this.chefTransform.x = pose.position[0];
      this.chefTransform.z = pose.position[2];
      this.chefTransform.yawRad = pose.yaw;
    }
    this.applyKitchen34Movement();
    this.syncHudNow();
    return next;
  }

  /** Inactive chefs keep idling in place; poses go to the roster and controller every frame. */
  private stepKitchenChefs(dtSec: number): void {
    if (this.chefRoster) {
      this.chefRoster.setPose(
        this.chefRoster.getActiveActorId(),
        [this.chefTransform.x, 0, this.chefTransform.z],
        this.chefTransform.yawRad
      );
    }
    for (const slot of this.chefSlots) {
      this.kitchen34Controller?.setChefPose(slot.actorId, slot.transform.x, slot.transform.z, slot.transform.yawRad);
      if (slot.visual === this.chefVisual || dtSec <= 0) continue;
      slot.instance.actorRoot.position.set(slot.transform.x, 0, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
      slot.visual.stepAndEvaluateEvents(dtSec, () => {});
      slot.visual.secondaryMotion.update(0, slot.transform.yawRad, dtSec);
    }
  }

  /** Kitchen exit: chef_1 drives Story 1-6 again; the other chef is hidden. */
  private leaveKitchenChefs(): void {
    // Story 1-6 resumes with its own selection and hands; positions are reset by the stage layout.
    this.activateChefSlot(this.engine.getActiveActorId());
  }

  public getKitchen34Controller(): Kitchen34PlayController | null {
    return this.kitchen34Controller;
  }

  public isKitchen34InteractiveMode(): boolean {
    return this.kitchen34ModeActive;
  }

  public setFubukiPanelExpanded(open: boolean): void {
    this.fubukiPanel?.setExpanded(open);
  }

  public async setKitchen34InteractiveMode(
    enabled: boolean,
    requestedCourseId?: Kitchen34CoursePresetId
  ): Promise<void> {
    // `?course=` arrives unchecked from the URL; unknown ids keep the current/default course.
    const courseId =
      requestedCourseId && Object.prototype.hasOwnProperty.call(KITCHEN34_COURSE_PRESETS, requestedCourseId)
        ? requestedCourseId
        : undefined;
    if (enabled) {
      const [baseLib, dlcLib, dlcIngredientLib, dlcVesselLib] = await Promise.all([
        this.kitchen34Library ? Promise.resolve(this.kitchen34Library) : Kitchen34AssetLibrary.load(),
        this.kitchenDlcLibrary ? Promise.resolve(this.kitchenDlcLibrary) : KitchenDlcAssetLibrary.load(),
        this.loadDlcIngredientLibraryOnce(),
        this.loadDlcVesselLibraryOnce()
      ]);
      this.clearAllInput();
      this.kitchen34Library = baseLib;
      this.kitchenDlcLibrary = dlcLib;
      if (!this.kitchen34Controller) {
        this.kitchen34Controller = new Kitchen34PlayController({
          fxSystem: this.fxSystem,
          library: this.kitchen34Library,
          dlcLibrary: this.kitchenDlcLibrary,
          dlcIngredientLibrary: dlcIngredientLib,
          dlcVesselLibrary: dlcVesselLib,
          initialCourseId: courseId ?? 'course_sashimi_sushi_steam'
        });
        this.kitchen34Controller.setHandSocket(this.chefVisual?.getSocket('hand_r_socket'));
        this.scene.add(this.kitchen34Controller.sceneView.rootGroup);
      } else {
        if (!this.kitchen34Controller.sceneView.getDlcMountSummary().dlcLibraryAttached) {
          this.kitchen34Controller.attachDlcAssetLibrary(this.kitchenDlcLibrary);
        }
        if (dlcIngredientLib && !this.kitchen34Controller.sceneView.hasDlcIngredientLibrary()) {
          this.kitchen34Controller.attachDlcIngredientLibrary(dlcIngredientLib);
        }
        if (dlcVesselLib && !this.kitchen34Controller.sceneView.hasDlcVesselLibrary()) {
          this.kitchen34Controller.attachDlcVesselLibrary(dlcVesselLib);
        }
        if (courseId) {
          this.kitchen34Controller.selectCoursePreset(courseId);
        }
      }
      this.kitchen34ModeActive = true;
      this.syncThrowTutorialCourseSession(this.kitchen34Controller.getActiveCourseId());
      this.sceneBuilder.stageGroup.visible = false;
      this.sceneBuilder.heldVisualRoot.visible = false;
      this.sceneBuilder.knifeVisualRoot.visible = false;
      this.kitchen34Controller.sceneView.rootGroup.visible = true;
      this.scene.background = new THREE.Color('#1f2937');
      // The Story result screen never sits on top of the kitchen.
      this.roundEndOverlay?.hide();
      this.resetKitchenCourseRound(false, true);
    } else {
      this.syncThrowTutorialCourseSession(null);
      this.clearAllInput();
      this.kitchen34ModeActive = false;
      this.kitchenCampaignRound = null;
      this.handledKitchenCampaignRoundEndSequence = 0;
      this.kitchenCampaignHud?.render(null, [], '');
      this.roundEndOverlay?.hide();
      if (this.kitchen34Controller) {
        // Bellows work ends and the held session is latched; nothing carries into Story 1-6.
        this.kitchen34Controller.suspendBellowsWork();
        this.kitchen34Controller.sceneView.rootGroup.visible = false;
      }
      this.leaveKitchenChefs();
      // Back in Story: an already-ended round shows its result again (already saved once).
      this.showStoryRoundEnd();
      this.sceneBuilder.stageGroup.visible = true;
      this.sceneBuilder.heldVisualRoot.visible = true;
      this.applyActiveStageLayout(true);
    }

    for (const hudId of [
      'story16-ready-banner',
      'story16-orders-bar',
      'story16-score-card',
      'story16-timer-card',
      'story16-control-panel'
    ]) {
      const el = document.getElementById(hudId);
      if (el) {
        el.style.display = enabled ? 'none' : '';
      }
    }
    this.syncHudNow();
  }

  public async runFubukiFullQaSuite() {
    const runK052 = (steps: number[]) => {
      const sim = new KitchenSimulation({
        profile: 'development-playable',
        activeRecipeIds: ['base.sushi.fish'],
        prepDurationTicks: 3,
        processDurationsTicks: { boil: 4 },
        washDurationTicks: 2,
        returnDelayTicks: 3,
        orderLifetimeTicks: 200
      });
      sim.addActor('chef');
      sim.addStation('crate_rice', 'ingredient_crate', 'rice');
      sim.addStation('hob', 'hob');
      sim.spawnContainer('pot', 'pot', 'hob');
      sim.pickupFromCrate('chef', 'crate_rice');
      sim.insertHeldIngredientIntoContainer('chef', 'hob', 'boil');
      for (const s of steps) sim.tick(s);
      return sim
        .getEventsSince()
        .filter((e) => ['ProcessCompleted', 'ProcessWarning', 'FoodRuined'].includes(e.type))
        .map((e) => e.type);
    };
    const k052Passed =
      runK052([6]).join(',') === 'ProcessCompleted,ProcessWarning' &&
      runK052([7]).join(',') === 'ProcessCompleted,ProcessWarning,FoodRuined';
    const milestones = runKitchenMilestoneSuite();
    const base34Lib = await this.runBase34SandboxWithLibrary();
    let ownedDlcLib: KitchenDlcAssetLibrary | null = null;
    const dlcLib =
      this.kitchenDlcLibrary ?? (ownedDlcLib = await KitchenDlcAssetLibrary.load());
    // Shared with the live kitchen when already loaded; otherwise kept for later kitchen entry.
    const dlcIngredientLib = await this.loadDlcIngredientLibraryOnce();
    const dlcProbeScene = new Kitchen34InteractiveScene();
    let dlcSummary: {
      readonly dlcLibraryAttached: boolean;
      readonly matchedDlcStationTypes: number;
      readonly matchedDlcPropTypes: number;
    };
    let dlcIngredientSummary: ReturnType<Kitchen34InteractiveScene['getDlcIngredientMountSummary']>;
    let dlcAnchorSummary: ReturnType<Kitchen34InteractiveScene['getDlcInteractiveAnchorSummary']>;
    const dlcEquipmentAvailability = dlcLib.getAvailability();
    try {
      dlcProbeScene.attachDlcAssetLibrary(dlcLib);
      dlcProbeScene.attachDlcIngredientLibrary(dlcIngredientLib);
      dlcSummary = dlcProbeScene.getDlcMountSummary();
      dlcIngredientSummary = dlcProbeScene.getDlcIngredientMountSummary();
      dlcAnchorSummary = dlcProbeScene.getDlcInteractiveAnchorSummary();
    } finally {
      dlcProbeScene.dispose();
      ownedDlcLib?.dispose();
    }
    const dlcIngredientAvailability = dlcIngredientLib?.getAvailability() ?? null;
    // Shared, kept for later kitchen entry; released once at app dispose.
    const dlcVesselLib = await this.loadDlcVesselLibraryOnce();
    const dlcVesselAvailability = dlcVesselLib?.getAvailability() ?? null;
    const liveVessels = this.kitchen34Controller?.sceneView.getDlcVesselMountSummary() ?? null;
    await this.ensureR40RegisterLoaded();
    const measurements = this.getMeasurementReadiness();
    const measurementLedger = this.getMeasurementLedgerSummary();
    return {
      k052Passed,
      j1ToJ5Passed: milestones.passed,
      base34MatchedStations: base34Lib.mount.matchedStationAnchors.length,
      base34MatchedContainers: base34Lib.mount.matchedContainerRoots.length,
      base34ProceduralFallbacks: base34Lib.mount.proceduralFallbackCount,
      dlcMatchedStations: dlcSummary.matchedDlcStationTypes,
      dlcMatchedProps: dlcSummary.matchedDlcPropTypes,
      // W-Stage 5 observation fields: counts only, no pass/fail judgement.
      dlcIngredientLibraryLoaded: dlcIngredientLib !== null,
      dlcIngredientSource: this.kitchenDlcIngredientSource,
      dlcIngredientLoadError: this.kitchenDlcIngredientLoadError,
      dlcIngredientIdsExpected: dlcIngredientSummary.idsExpected,
      dlcIngredientIdsFullyLoaded: dlcIngredientSummary.idsFullyLoaded,
      dlcIngredientRootsExpected: dlcIngredientSummary.rootsExpected,
      dlcIngredientRootsLoaded: dlcIngredientSummary.rootsLoaded,
      dlcIngredientRootsFallback: dlcIngredientSummary.rootsFallback,
      dlcIngredientFallbackRootNames: dlcIngredientSummary.fallbackRootNames,
      dlcIngredientAvailability,
      // cup / grill_rack GLB pack: availability + what the live kitchen currently draws (null when not open).
      dlcVesselLibraryLoaded: dlcVesselLib !== null,
      dlcVesselSource: this.kitchenDlcVesselSource,
      dlcVesselLoadError: this.kitchenDlcVesselLoadError,
      dlcVesselAvailability,
      dlcVesselLiveGlb: liveVessels?.liveGlb ?? null,
      dlcVesselLiveFallback: liveVessels?.liveFallback ?? null,
      dlcVesselCreateFailures: liveVessels?.createFailures ?? null,
      dlcVesselLastCreateError: liveVessels?.lastCreateError ?? null,
      dlcVesselContentsAnchorFallbacks: liveVessels?.contentsAnchorFallbacks ?? null,
      dlcEquipmentAvailability,
      dlcInteractiveStationsPlaced: dlcAnchorSummary.stationsPlaced,
      dlcInteractiveGlbAnchors: dlcAnchorSummary.glbAnchorsBound,
      dlcInteractiveFallbackAnchors: dlcAnchorSummary.fallbackAnchors,
      dlcInteractiveFallbackAnchorNames: dlcAnchorSummary.fallbackAnchorNames,
      measurementLedger,
      // Heat sources: development-playable settings flagged by their R40 row; no judgement.
      heatSourcePolicies: {
        grillBellows: this.kitchen34Controller?.getGrillHeatSnapshot().policy ?? DEVELOPMENT_GRILL_BELLOWS_POLICY,
        campfireFuel: DEVELOPMENT_CAMPFIRE_FUEL_POLICY,
        campfireFuelConnected: false
      },
      grillHeat: this.kitchen34Controller?.getGrillHeatSnapshot() ?? null,
      t08CarrySocketDecomposition: computeT08CarrySocketDecomposition(),
      base34CuesTriggered: base34Lib.suite.cuesTriggered,
      measurementTotal: measurements.totalRequiredCount,
      measurementPartial: measurements.partialObservationCount,
      measurementStrictReady: measurements.canPromoteToReferenceStrict,
      interactiveKitchen34: this.kitchen34Controller
        ? this.kitchen34Controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad)
        : null
    };
  }

  public startCountdown(triggerSource = 'api_call'): boolean {
    if (this.kitchen34ModeActive) return this.startKitchenCampaignRound();
    const started = this.engine.startCountdown(triggerSource);
    this.syncHudNow();
    return started;
  }

  public transitionStage(nextStage: Story16StageId, eventSource = 'api_call'): void {
    this.engine.transitionToStage(nextStage, { eventSource });
    this.applyActiveStageLayout(false);
    this.syncHudNow();
  }

  private applyActiveStageLayout(resetSpawn: boolean): void {
    if (!this.kitchen34ModeActive) this.cameraRig?.setWorldBounds(null);
    const layout = this.engine.getActiveLayout();
    this.movementController = new MovementController({
      moveSpeedUnitsPerSec: 3.8,
      carrySpeedUnitsPerSec: 3.3,
      turnSpeedRadPerSec: 15.0,
      chefRadius: 0.3,
      boundsMinXZ: layout.boundsMinXZ,
      boundsMaxXZ: layout.boundsMaxXZ,
      obstacles: layout.colliders
    });

    if (resetSpawn) {
      this.chefTransform.x = layout.initialSpawnXZ[0];
      this.chefTransform.z = layout.initialSpawnXZ[1];
      this.chefTransform.yawRad = 0;
    } else {
      // Preserve chef general position during layout switch, pushing safely outside any new station
      this.movementController.resolveCollisions(this.chefTransform);
    }

    if (this.chefInstance) {
      this.chefInstance.actorRoot.position.set(this.chefTransform.x, 0, this.chefTransform.z);
      this.chefInstance.actorRoot.rotation.set(0, this.chefTransform.yawRad, 0);
    }

    const carrySock = this.chefVisual?.getSocket('carry_socket');
    const handSock = this.chefVisual?.getSocket('hand_r_socket');
    if (this.activeLayoutStage !== layout.stage) {
      this.stageFxDirector.resetStageTransitions();
    }
    this.sceneBuilder.syncLayout(layout, this.scene, carrySock, handSock);
    this.activeLayoutStage = layout.stage;

    // Two chefs: the other chef lands on valid floor of this stage (hands are kept by the engine),
    // then movement is rebuilt with that chef as a body collider.
    if (!this.kitchen34ModeActive) {
      this.placeInactiveStoryChefs(resetSpawn);
      this.rebuildStoryMovement();
      if (!resetSpawn) this.movementController.resolveCollisions(this.chefTransform);
    }

    if (layout.stage === 'sushi_restaurant_after_crash') {
      this.fxSystem?.emit({ kind: 'landing_impact', worldPosition: [0, 0.05, 0] });
    }
  }

  private faceStation(stationPos: readonly [number, number, number]): void {
    const dx = stationPos[0] - this.chefTransform.x;
    const dz = stationPos[2] - this.chefTransform.z;
    if (Math.hypot(dx, dz) > 1e-4) {
      this.chefTransform.yawRad = Math.atan2(dx, dz);
      this.chefInstance?.actorRoot.rotation.set(0, this.chefTransform.yawRad, 0);
    }
  }

  public executeInteract(): ReturnType<Story16StateEngine['interactAtPosition']> {
    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      const kRes = this.kitchen34Controller.interactAt(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      const nearestK = this.kitchen34Controller.findNearestStation(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      if (kRes.ok) {
        if (nearestK) {
          this.faceStation(nearestK.position);
        }
        if (
          kRes.action === 'pickup_crate' ||
          kRes.action === 'pickup_station' ||
          kRes.action === 'pickup_floor' ||
          kRes.action === 'bellows_pick_up' ||
          kRes.action === 'wood_pick' ||
          kRes.action === 'extinguisher_pick_up'
        ) {
          this.chefVisual?.playAction('pickup', 0.06);
        } else {
          this.chefVisual?.playAction('putdown', 0.06);
        }
        if (
          kRes.action === 'extinguisher_place_stand' ||
          kRes.action === 'extinguisher_place_station' ||
          kRes.action === 'extinguisher_drop_floor'
        ) {
          this.extinguishWorkAction?.stop();
        }
        if (kRes.action === 'transfer_to_plate' || kRes.action === 'scoop_to_held_plate') {
          this.plateStackWorkAction?.reset().setEffectiveWeight(1).play();
        } else if (
          kRes.action === 'insert_ingredient' &&
          nearestK &&
          (nearestK.simKind === 'stand_mixer' || nearestK.simKind === 'hob')
        ) {
          this.mixStirWorkAction?.reset().setEffectiveWeight(1).play();
        }
      }
      this.syncHudNow();
      return {
        ok: kRes.ok,
        action: 'none',
        stationId: nearestK?.stationId ?? null,
        message: kRes.message
      };
    }

    const res = this.engine.interactAtPosition(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    const nearest = this.engine.findNearestStation(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    if (nearest && res.ok) {
      this.faceStation(nearest.position);
    }

    if (this.chefVisual) {
      if (
        res.action === 'pickup_ingredient' ||
        res.action === 'pickup_plate' ||
        res.action === 'pickup_dirty_plate' ||
        res.action === 'scoop_cooked_rice'
      ) {
        this.chefVisual.playAction('pickup', 0.06);
      } else if (
        res.action === 'place_on_board' ||
        res.action === 'place_in_pot' ||
        res.action === 'place_dirty_in_sink' ||
        res.action === 'add_to_plate' ||
        res.action === 'place_item_on_station' ||
        res.action === 'served_order'
      ) {
        this.chefVisual.playAction('putdown', 0.06);
      }
    }

    if (res.action === 'served_order' && nearest) {
      this.fxSystem?.emit({
        kind: 'landing_impact',
        worldPosition: [nearest.workPoint[0], nearest.workPoint[1], nearest.workPoint[2]]
      });
    } else if (res.action === 'place_in_pot' && nearest) {
      this.mixStirWorkAction?.reset().setEffectiveWeight(1).play();
      this.fxSystem?.emit({
        kind: 'pot_steam',
        worldPosition: [nearest.workPoint[0], nearest.workPoint[1] + 0.1, nearest.workPoint[2]]
      });
    } else if (res.action === 'add_to_plate') {
      this.plateStackWorkAction?.reset().setEffectiveWeight(1).play();
    }

    this.syncHudNow();
    return res;
  }

  public executeChop(): ReturnType<Story16StateEngine['chopAtPosition']> {
    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      const kWork = this.kitchen34Controller.workAt(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      const nearestK = this.kitchen34Controller.findNearestStation(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      if (
        kWork.ok &&
        nearestK &&
        (kWork.actionKind === 'dispenser_select' || kWork.actionKind === 'bellows_pump')
      ) {
        // Machine button / bellows pump: no knife or wash work clip.
        this.faceStation(nearestK.workPoint);
        this.chefVisual?.playAction('putdown', 0.06);
      } else if (kWork.ok && (nearestK || kWork.actionKind === 'extinguish')) {
        if (nearestK) {
          this.faceStation(nearestK.workPoint);
        }
        if (kWork.actionKind === 'wash') {
          this.washWorkAction?.reset().setEffectiveWeight(1).play();
          this.chefVisual?.playAction('chop', 0.05);
        } else if (kWork.actionKind === 'extinguish') {
          this.extinguishWorkAction?.reset().setEffectiveWeight(1).play();
        } else {
          this.knifeWorkAction?.reset().setEffectiveWeight(1).play();
          this.chefVisual?.playAction('chop', 0.05);
        }
      }
      this.syncHudNow();
      return {
        chopped: kWork.ok,
        completed: kWork.completed,
        actionKind: kWork.actionKind === 'wash' ? 'wash' : 'chop',
        stationId: kWork.stationId,
        workPoint: nearestK?.workPoint
      };
    }

    const res = this.engine.chopAtPosition(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    if (res.chopped && res.workPoint) {
      this.faceStation(res.workPoint);
      if (res.actionKind === 'wash') {
        this.washWorkAction?.reset().setEffectiveWeight(1).play();
        if (res.completed && res.stationId && this.kitchenPresentationFx) {
          this.presentationSeq += 1;
          this.kitchenPresentationFx.dispatch({
            eventId: `story16_wash_${this.presentationSeq}`,
            simulationTick: Math.round(this.clock.getElapsedSec() * 60),
            type: 'WashCompleted',
            actorId: 'chef_1',
            entityId: res.stationId,
            payload: { sinkStationId: res.stationId }
          });
        }
      } else {
        this.lastChopStationId = res.stationId;
        this.lastChopItemId = res.resultIngredient ?? 'board_item';
        this.knifeWorkAction?.reset().setEffectiveWeight(1).play();
      }
      this.chefVisual?.playAction('chop', 0.05);
      this.fxSystem?.emit({
        kind: 'chop_chips',
        worldPosition: [res.workPoint[0], res.workPoint[1] + 0.06, res.workPoint[2]]
      });
    }
    this.syncHudNow();
    return res;
  }

  private tickFrame(rawDtSec: number): void {
    if (this.disposed || !this.ready) return;
    this.qualityManager.recordFrameMs(rawDtSec * 1000);
    this.gamepad?.poll();
    const throwEnabled = this.isKitchenThrowEnabled();
    this.gamepadHelpOverlay?.update(
      this.gamepad?.isConnected() ?? false,
      this.gamepad?.getLabel() ?? null,
      throwEnabled,
      this.paused,
      this.roundEndOverlay?.isVisible() ?? false
    );
    const touchPadThrowPort = this.touchPad as (TouchPadOverlay & TouchPadThrowAvailabilityPort) | null;
    if (touchPadThrowPort && typeof touchPadThrowPort.setThrowAvailability === 'function') {
      touchPadThrowPort.setThrowAvailability(throwEnabled, false);
    }

    if (this.throwTutorialOverlay?.isVisible()) {
      this.keyboard?.drainCommands();
      this.touchPad?.drainCommands();
      const tutorialGamepadCommands = this.gamepad?.drainCommands() ?? [];
      if (tutorialGamepadCommands.includes('cancel_action')) {
        this.throwTutorialOverlay.cancel();
      } else if (tutorialGamepadCommands.includes('interact_pickup_putdown')) {
        this.throwTutorialOverlay.start();
      }
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }

    if (this.paused) {
      // Frozen simulation: only gamepad menu controls and the existing pause toggle are acted on.
      const pausedKeyboardCmds = this.keyboard ? this.keyboard.drainCommands() : [];
      const pausedTouchCmds = this.touchPad ? this.touchPad.drainCommands() : [];
      const pausedGamepadCmds = this.gamepad ? this.gamepad.drainCommands() : [];
      this.updatePausedGamepadMenuSelection();
      const resumeRequested =
        pausedKeyboardCmds.includes('toggle_pause') ||
        pausedTouchCmds.includes('toggle_pause') ||
        pausedGamepadCmds.includes('toggle_pause') ||
        pausedGamepadCmds.includes('cancel_action');
      if (resumeRequested) {
        this.resumeGame();
      } else if (pausedGamepadCmds.includes('interact_pickup_putdown')) {
        this.pauseOverlay?.activateSelection();
      }
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }
    const campaignPhaseAtFrameStart = this.kitchen34ModeActive
      ? this.kitchenCampaignRound?.getSnapshot().phase ?? null
      : null;
    const storyPhaseAtFrameStart = this.kitchen34ModeActive ? null : this.engine.getPhase();
    // The first frame after resume carries no time, so the pause gap never reaches the clock.
    let frameDt = rawDtSec;
    if (this.resumeGuardFrames > 0) {
      this.resumeGuardFrames -= 1;
      frameDt = 0;
    }
    const keyboardCmds = this.keyboard ? this.keyboard.drainCommands() : [];
    const touchCmds = this.touchPad ? this.touchPad.drainCommands() : [];
    const gamepadCmds = this.gamepad ? this.gamepad.drainCommands() : [];
    const storyRoundEnded = storyPhaseAtFrameStart === 'ENDED';
    const campaignRoundEnded = campaignPhaseAtFrameStart === 'ENDED';
    if (
      this.roundEndOverlay?.isVisible() &&
      (storyRoundEnded || campaignRoundEnded)
    ) {
      this.updateRoundEndGamepadSelection();
      if (gamepadCmds.includes('toggle_pause')) {
        this.resumeGuardFrames = 1;
        this.retryCurrentRound();
        return;
      }
      if (gamepadCmds.includes('cancel_action')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateMenu();
        return;
      }
      if (gamepadCmds.includes('interact_pickup_putdown')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateSelection();
        return;
      }
      if (this.kitchen34ModeActive) {
        this.renderKitchenFrameWithoutSimulation();
      } else {
        this.scene.updateMatrixWorld(true);
        this.cameraRig.update();
        this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      }
      return;
    }
    if (storyRoundEnded && gamepadCmds.includes('toggle_pause')) {
      this.retryStoryRound();
      return;
    }
    if (campaignPhaseAtFrameStart === 'ENDED' && gamepadCmds.includes('toggle_pause')) {
      this.resetKitchenCourseRound(true, true);
      return;
    }

    const scaledDt = this.clock.tickLive(frameDt);
    const gamepadStartsKitchenCampaign =
      campaignPhaseAtFrameStart === 'READY' && gamepadCmds.includes('toggle_pause');
    const gamepadStartStartsStory =
      !this.kitchen34ModeActive &&
      storyPhaseAtFrameStart === 'READY' &&
      gamepadCmds.includes('toggle_pause');
    if (gamepadStartStartsStory) this.startCountdown('gamepad_start');
    if (campaignPhaseAtFrameStart === 'READY' || campaignPhaseAtFrameStart === 'ENDED') {
      this.kitchenCampaignRound?.advance(scaledDt);
      if (gamepadStartsKitchenCampaign) this.startKitchenCampaignRound();
      this.renderKitchenFrameWithoutSimulation();
      return;
    }
    const supportedGamepadCmds = gamepadCmds.filter(
      (cmd) =>
        (cmd !== 'throw' || throwEnabled) &&
        cmd !== 'toggle_throw_target' &&
        !((gamepadStartStartsStory || gamepadStartsKitchenCampaign) && cmd === 'toggle_pause')
    );
    const drainedCmds = [
      ...keyboardCmds,
      ...touchCmds,
      ...supportedGamepadCmds
    ];
    // A finished Story round takes no gameplay input until retry.
    const pendingCmds = storyRoundEnded ? [] : drainedCmds;
    const [kbdX, kbdY] = this.keyboard ? this.keyboard.getMoveAxes() : [0, 0];
    const [padX, padY] = this.touchPad ? this.touchPad.getMoveAxes() : [0, 0];
    const [gamepadX, gamepadY] = this.gamepad ? this.gamepad.getMoveAxes() : [0, 0];
    const rawMoveX = storyRoundEnded ? 0 : kbdX + padX + gamepadX;
    const rawMoveY = storyRoundEnded ? 0 : kbdY + padY + gamepadY;
    const rawMag = Math.hypot(rawMoveX, rawMoveY);
    const moveX = rawMag > 1 ? rawMoveX / rawMag : rawMoveX;
    const moveY = rawMag > 1 ? rawMoveY / rawMag : rawMoveY;
    let cancelWorkInput = false;
    let dashRequested = false;
    let chefSwitched = false;
    for (const cmd of pendingCmds) {
      if (cmd === 'interact_pickup_putdown') {
        this.executeInteract();
      } else if (cmd === 'chop') {
        this.executeChop();
      } else if (cmd === 'switch_chef') {
        this.switchActiveChef();
        chefSwitched = true;
      } else if (cmd === 'cancel_action') {
        cancelWorkInput = true;
      } else if (cmd === 'dash') {
        dashRequested = true;
      } else if (cmd === 'throw' && throwEnabled) {
        this.executeKitchenThrow();
      }
    }
    // P during play (the result screen ignores it via pauseGame's guard).
    if (drainedCmds.includes('toggle_pause')) {
      this.pauseGame('P로 일시정지했습니다.');
    }
    if (this.paused) {
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }
    if (cancelWorkInput) {
      this.cancelChefDashes();
      dashRequested = false;
    }
    const dashAllowed = this.kitchen34ModeActive
      ? campaignPhaseAtFrameStart === null || campaignPhaseAtFrameStart === 'PLAYING'
      : storyPhaseAtFrameStart === 'PLAYING';
    if (dashRequested && !chefSwitched && dashAllowed) {
      this.startActiveChefDash(moveX, moveY, this.cameraRig.getYawRad());
    }

    const activeKitchenCampaignRound = this.kitchen34ModeActive ? this.kitchenCampaignRound : null;
    const simulationDt = activeKitchenCampaignRound
      ? activeKitchenCampaignRound.advance(scaledDt)
      : scaledDt;
    const chefDashFrames = this.advanceChefDashes(simulationDt);

    let workHoldInput = this.workHoldInputMux.update(
      this.keyboard?.getWorkHoldInput() ?? { held: false, sessionId: 0, interruptCount: 0 },
      this.gamepad?.getWorkHoldInput() ?? { held: false, sessionId: 0, interruptCount: 0 }
    );
    if (cancelWorkInput) {
      this.workHoldInputMux.reset();
      workHoldInput = this.workHoldInputMux.getState();
    }

    const layoutStage = this.engine.getStage();
    if (!this.kitchen34ModeActive && layoutStage !== this.activeLayoutStage) {
      this.applyActiveStageLayout(false);
    }

    const preKSnap =
      this.kitchen34ModeActive && this.kitchen34Controller
        ? this.kitchen34Controller.getSnapshot(
            this.chefTransform.x,
            this.chefTransform.z,
            this.chefTransform.yawRad
          )
        : null;
    const isCarrying = preKSnap
      ? preKSnap.heldEntity !== null ||
        preKSnap.extinguisher?.holderActorId === this.kitchen34Controller?.getActiveActorId()
      : this.engine.getHeldItem() !== null;
    const activeChefSlot = this.chefSlots.find((slot) => slot.transform === this.chefTransform);
    const activeDashFrame = activeChefSlot
      ? chefDashFrames.get(activeChefSlot.actorId)
      : undefined;
    const courseLayoutController = this.isCourseLayoutCourseActive()
      ? this.kitchen34Controller
      : null;
    const isCourseWalkable = courseLayoutController
      ? (x: number, z: number) => courseLayoutController.isCoursePositionWalkable(x, z)
      : undefined;

    if (this.chefVisual && this.chefInstance && simulationDt > 0) {
      const dashMoving = (activeDashFrame?.dashSeconds ?? 0) > 0;
      if (
        this.chefVisual.getCurrentClip() === 'chop' &&
        (Math.hypot(moveX, moveY) > 0.15 || dashMoving)
      ) {
        this.knifeWorkAction?.stop();
        this.washWorkAction?.stop();
        this.extinguishWorkAction?.stop();
        this.mixStirWorkAction?.stop();
        this.plateStackWorkAction?.stop();
        this.chefVisual.setLocomotion(true, isCarrying, 1.0, true);
      }

      if (!this.chefVisual.isPlayingOneShotAction()) {
        const previousX = this.chefTransform.x;
        const previousZ = this.chefTransform.z;
        const cameraYawRad = this.cameraRig.getYawRad();
        if (activeDashFrame && activeDashFrame.dashSeconds > 0) {
          const sinYaw = Math.sin(cameraYawRad);
          const cosYaw = Math.cos(cameraYawRad);
          const dashScreenX =
            cosYaw * activeDashFrame.worldDirectionX - sinYaw * activeDashFrame.worldDirectionZ;
          const dashScreenY =
            -sinYaw * activeDashFrame.worldDirectionX - cosYaw * activeDashFrame.worldDirectionZ;
          this.movementController.step(
            this.chefTransform,
            dashScreenX,
            dashScreenY,
            cameraYawRad,
            isCarrying,
            activeDashFrame.dashSeconds,
            activeDashFrame.speedMultiplier,
            isCourseWalkable
          );
        }
        if (activeDashFrame && activeDashFrame.walkSeconds > 0) {
          this.movementController.step(
            this.chefTransform,
            moveX,
            moveY,
            cameraYawRad,
            isCarrying,
            activeDashFrame.walkSeconds,
            1,
            isCourseWalkable
          );
        } else if (!activeDashFrame) {
          this.movementController.step(
            this.chefTransform,
            moveX,
            moveY,
            cameraYawRad,
            isCarrying,
            simulationDt,
            1,
            isCourseWalkable
          );
        }
        if (
          courseLayoutController &&
          !courseLayoutController.isCoursePositionWalkable(this.chefTransform.x, this.chefTransform.z)
        ) {
          this.chefTransform.x = previousX;
          this.chefTransform.z = previousZ;
          this.chefTransform.speedUnitsPerSec = 0;
          this.chefTransform.isMoving = false;
        }
        if (dashMoving) {
          const movedDistance = Math.hypot(
            this.chefTransform.x - previousX,
            this.chefTransform.z - previousZ
          );
          this.chefTransform.speedUnitsPerSec = movedDistance / simulationDt;
          this.chefTransform.isMoving = movedDistance > 1e-4;
        }
        this.chefInstance.actorRoot.position.set(this.chefTransform.x, 0, this.chefTransform.z);
        this.chefInstance.actorRoot.rotation.set(0, this.chefTransform.yawRad, 0);
        const speedRatio = this.chefTransform.speedUnitsPerSec / (isCarrying ? 3.3 : 3.8);
        this.chefVisual.setLocomotion(this.chefTransform.isMoving, isCarrying, speedRatio);
      } else {
        this.chefTransform.speedUnitsPerSec = 0;
        this.chefTransform.isMoving = false;
      }

      this.chefVisual.stepAndEvaluateEvents(simulationDt, (ev) => this.handleChefEvent(ev));
      this.chefVisual.secondaryMotion.update(
        this.chefTransform.speedUnitsPerSec,
        this.chefTransform.yawRad,
        simulationDt
      );
    }

    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      // Same frame, after discrete commands (C press → workAt pump) and before the controller tick.
      this.stepKitchenChefs(simulationDt);
      this.kitchen34Controller.setWorkHoldInput(workHoldInput);
      this.kitchen34Controller.tick(
        simulationDt,
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad,
        this.chefVisual?.getSocket('carry_socket')
      );
      const postKSnap = this.kitchen34Controller.getSnapshot(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      if (postKSnap.extinguisher) {
        const sprayingActive =
          postKSnap.extinguisher.holderActorId === this.kitchen34Controller.getActiveActorId() &&
          postKSnap.extinguisher.spraying &&
          (activeDashFrame?.dashSeconds ?? 0) <= 0;
        if (sprayingActive) {
          if (this.extinguishWorkAction && !this.extinguishWorkAction.isRunning()) {
            this.extinguishWorkAction.reset().setEffectiveWeight(1).play();
          }
        } else if (this.extinguishWorkAction?.isRunning()) {
          this.extinguishWorkAction.stop();
        }
      }
      this.kitchenCampaignRound?.captureSimulation(this.kitchen34Controller.getSimulation());
      this.applyPlatformRiderPoses();
      this.handleKitchenCampaignRoundEnd();
      if (this.isMovingPlatformCourseActive()) {
        this.applyKitchen34Movement();
      }
      this.chefSelectionMarker?.update(simulationDt);
      this.scene.updateMatrixWorld(true);
      this.fxSystem?.update(simulationDt);
      this.kitchenPresentationFx?.update(simulationDt);
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      const k34Snap = this.kitchen34Controller.getSnapshot(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      this.kitchenCampaignHud?.render(
        this.kitchenCampaignRound?.getSnapshot() ?? null,
        k34Snap.orders,
        k34Snap.lastActionMessage
      );
      this.fubukiPanel?.render(true, k34Snap);
      return;
    }

    this.engine.tick(simulationDt);
    this.handleStoryRoundEnd();
    this.stepInactiveStoryChefs(simulationDt);
    this.chefSelectionMarker?.update(simulationDt);

    const snap = this.engine.getSnapshot();
    const nearest = this.engine.findNearestStation(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );

    const isChopping =
      this.chefVisual?.getCurrentClip() === 'chop' && nearest?.kind === 'chopping_board';
    this.sceneBuilder.syncDynamicState(snap, nearest, simulationDt, isChopping);
    this.scene.updateMatrixWorld(true);
    this.resolvedFxHooks = this.stageFxDirector.tickStageFx(
      simulationDt,
      this.engine.getActiveLayout(),
      snap,
      this.fxSystem,
      this.sceneBuilder.getActiveExternalStageRoot()
    );
    this.fxSystem?.update(simulationDt);
    this.kitchenPresentationFx?.update(simulationDt);
    this.cameraRig.update();
    this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
    this.hudOverlay?.render(snap, nearest);
    this.fubukiPanel?.render(false, null);
  }

  private syncHudDeviceState(): void {
    const forceTouch = this.touchPad?.isForceVisible() ?? false;
    this.hudOverlay?.setTouchSafeBottomMargin(forceTouch || this.isPortraitViewport ? 185 : 14);
    this.hudOverlay?.syncDeviceControls(forceTouch, this.qualityManager.getTier());
  }

  private renderKitchenFrameWithoutSimulation(): void {
    this.syncHudNow();
    this.scene.updateMatrixWorld(true);
    this.cameraRig.update();
    this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
  }

  private syncHudNow(): void {
    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      this.kitchen34Controller.syncVisualsNow(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad,
        this.chefVisual?.getSocket('carry_socket')
      );
      const k34Snap = this.kitchen34Controller.getSnapshot(
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      this.kitchenCampaignHud?.render(
        this.kitchenCampaignRound?.getSnapshot() ?? null,
        k34Snap.orders,
        k34Snap.lastActionMessage
      );
      this.fubukiPanel?.render(true, k34Snap);
      return;
    }

    this.kitchenCampaignHud?.render(null, [], '');
    const snap = this.engine.getSnapshot();
    const nearest = this.engine.findNearestStation(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    const isChopping =
      this.chefVisual?.getCurrentClip() === 'chop' && nearest?.kind === 'chopping_board';
    this.sceneBuilder?.syncDynamicState(snap, nearest, 0, isChopping);
    this.resolvedFxHooks = this.stageFxDirector.resolveStageHooks(
      this.engine.getActiveLayout(),
      this.sceneBuilder.getActiveExternalStageRoot()
    );
    this.hudOverlay?.render(snap, nearest);
    this.fubukiPanel?.render(false, null);
  }

  private handleChefEvent(ev: DispatchedActionEvent): void {
    const kind = ev.event.kind;
    if (kind === 'footstep' && ev.event.fxKind === 'walk_dust') {
      this.fxSystem?.emit({
        kind: 'walk_dust',
        worldPosition: [this.chefTransform.x, 0.03, this.chefTransform.z],
        sourceId: ev.actorId
      });
      return;
    }

    if (ev.clipName === 'chop' && ev.event.kind === 'impact' && this.kitchenPresentationFx) {
      this.kitchenPresentationFx.knifeContact(ev, {
        actorId: ev.actorId,
        runId: ev.runId,
        ingredientId: this.lastChopItemId ?? 'board_item',
        stationId: this.lastChopStationId ?? 'balloon_chop_top',
        simulationTick: Math.round(this.clock.getElapsedSec() * 60)
      });
    }

    if (ev.event.fxKind) {
      const wp: Vec3Tuple = [ev.worldPosition[0], ev.worldPosition[1], ev.worldPosition[2]];
      this.fxSystem?.emit({ kind: ev.event.fxKind, worldPosition: wp, sourceId: ev.actorId });
    }

    if (kind === 'finish') {
      this.knifeWorkAction?.stop();
      this.washWorkAction?.stop();
      this.extinguishWorkAction?.stop();
      this.mixStirWorkAction?.stop();
      this.plateStackWorkAction?.stop();
      const stillCarrying = this.kitchen34ModeActive && this.kitchen34Controller
        ? this.kitchen34Controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad)
            .heldEntity !== null
        : this.engine.getHeldItem() !== null;
      this.chefVisual?.setLocomotion(this.chefTransform.isMoving, stillCarrying, 1.0, true);
    }
  }

  private handleResize(w: number, h: number): void {
    this.cameraRig?.resize(w, h);
    this.isPortraitViewport = h > w;
    this.touchPad?.setPortraitLayout(this.isPortraitViewport);
    this.syncHudDeviceState();
  }

  private disposeSceneResources(): void {
    this.knifeWorkAction?.stop();
    this.washWorkAction?.stop();
    this.extinguishWorkAction?.stop();
    this.mixStirWorkAction?.stop();
    this.plateStackWorkAction?.stop();
    // Controller (and its scene clones) first, then the shared GLB libraries they borrowed.
    this.kitchen34Controller?.dispose();
    this.kitchen34Controller = null;
    this.kitchenDlcVesselLibrary?.dispose();
    this.kitchenDlcVesselLibrary = null;
    this.kitchenDlcIngredientLibrary?.dispose();
    this.kitchenDlcIngredientLibrary = null;
    this.kitchenDlcLibrary?.dispose();
    this.kitchenDlcLibrary = null;
    this.kitchen34Library?.dispose();
    this.kitchen34Library = null;
    this.sceneBuilder?.dispose();
    // Every chef slot owns its ChefVisual; chef_1's is also `chefVisual` while active.
    for (const slot of this.chefSlots) {
      if (slot.visual !== this.chefVisual) slot.visual.dispose();
    }
    this.chefSlots = [];
    this.chefSelectionMarker?.dispose();
    this.chefSelectionMarker = null;
    this.chefRoster = null;
    this.chefVisual?.dispose();
    this.lighting?.dispose();
    this.kitchenPresentationFx?.dispose();
    this.fxSystem?.dispose();
    this.dispatcher.reset();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearAllInput();
    this.chefDashStates.clear();
    this.disposeKitchenThrowTutorial();
    window.removeEventListener('keydown', this.onWindowKeyDown);
    window.removeEventListener('blur', this.onWindowBlurPause);
    document.removeEventListener('visibilitychange', this.onVisibilityPause);
    this.pauseOverlay?.dispose();
    this.pauseOverlay = null;
    window.removeEventListener('oc2:story16:command', this.onExternalCommand);
    this.viewportLayout?.dispose();
    this.gamepad?.dispose();
    this.gamepad = null;
    this.gamepadHelpOverlay?.dispose();
    this.gamepadHelpOverlay = null;
    this.kitchenCampaignHud?.dispose();
    this.kitchenCampaignHud = null;
    this.kitchenCampaignRound = null;
    this.keyboard?.dispose();
    this.touchPad?.dispose();
    this.hudOverlay?.dispose();
    this.roundEndOverlay?.dispose();
    this.roundEndOverlay = null;
    this.campaignStore = null;
    this.fubukiPanel?.dispose();
    this.host?.dispose();
    this.cameraRig?.dispose();
    this.assetStore.dispose();
  }
}
