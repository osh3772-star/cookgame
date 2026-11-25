import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetStore } from '../assets/AssetStore';
import {
  appearanceIdForChefRig,
  ChefRigLibrary,
  chefRigIdForAppearance,
  parseChefRigId,
  type ChefRigId
} from '../assets/ChefRigLibrary';
import { KitchenAudioBus, type KitchenAudioCue } from '../audio/KitchenAudioBus';
import { resolveThemeBgmForCourse } from '../audio/audio-logic';
import type { Story16AudioEvent } from './story16-audio-events';
import type { ClonedChefInstance } from '../assets/chef-instancing';
import { KitchenCameraRig, type CameraWorldBounds } from '../camera/KitchenCameraRig';
import {
  attachStaticChefAppearance,
  captureChefRigRestPose,
  ChefVisual,
  createStaticChefAppearanceTemplate,
  GLASSES_CHEF_GLB,
  isStaticChefAppearanceId,
  parseChefAppearanceId,
  STATIC_CHEF_GLB_BY_ID,
  type ChefAppearanceAttachment,
  type ChefAppearanceId,
  type ChefRigRestPose,
  type StaticChefAppearanceId,
  type StaticChefAppearanceTemplate
} from '../chef/ChefVisual';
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
/** Frontend map-select screen (title → chef select → map); pause / result "menu" returns here. */
export const FRONTEND_MAP_SELECT_URL = '/#map';

/**
 * Per-actor kitchen controller API approved for local co-op (Astra, stage 23). Detected at runtime:
 * until Kitchen34PlayController provides it, kitchen courses stay single-player in co-op mode.
 */
interface Kitchen34CoopControllerPort {
  interactAtFor(
    actorId: string, x: number, z: number, yaw: number
  ): ReturnType<Kitchen34PlayController['interactAt']>;
  workAtFor(actorId: string, x: number, z: number, yaw: number): ReturnType<Kitchen34PlayController['workAt']>;
  throwFor(actorId: string, x: number, z: number, yaw: number): { readonly ok: boolean };
  setWorkHoldInputFor(actorId: string, input: WorkHoldInputState): void;
}

function getKitchenCoopPort(controller: Kitchen34PlayController | null): Kitchen34CoopControllerPort | null {
  if (!controller) return null;
  const port = controller as unknown as Partial<Kitchen34CoopControllerPort>;
  return typeof port.interactAtFor === 'function' &&
    typeof port.workAtFor === 'function' &&
    typeof port.throwFor === 'function' &&
    typeof port.setWorkHoldInputFor === 'function'
    ? (port as Kitchen34CoopControllerPort)
    : null;
}

/** Whether the kitchen controller runs `actorId` (its configured chef roster). */
function isKitchenActorSupported(controller: Kitchen34PlayController, actorId: string): boolean {
  return controller.getActorRoster().includes(actorId);
}

/** Local co-op seat → chef (up to 4 players). */
const COOP_SLOT_ACTOR: Readonly<Record<LocalCoopSlotId, string>> = {
  P1: 'chef_1',
  P2: 'chef_2',
  P3: 'chef_3',
  P4: 'chef_4'
};
/** Bounded spawn search ring (radius 0.8–2.4, 8 directions) for extra chefs. Development values. */
const COOP_SPAWN_RING: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (const radius of [0.8, 1.2, 1.6, 2.0, 2.4]) {
    for (let k = 0; k < 8; k += 1) {
      const a = (k * Math.PI) / 4;
      out.push([Number((Math.cos(a) * radius).toFixed(3)), Number((Math.sin(a) * radius).toFixed(3))]);
    }
  }
  return out;
})();
/** Extra co-op chefs (3–4 players) reuse the loaded chef template with the remaining colours. */
const EXTRA_COOP_CHEFS: readonly { readonly actorId: string; readonly color: 'yellow' | 'green' }[] = [
  { actorId: 'chef_3', color: 'yellow' },
  { actorId: 'chef_4', color: 'green' }
];

/**
 * Chef-select contract (query): `chef=<id>` is player 1's chef, `chef2`/`chef3`/`chef4` the other
 * local seats. Ids: `default` (existing chef) | `glasses` (glasses chef v0.2). Missing or unknown
 * values keep the default chef.
 */
export const STORY16_CHEF_QUERY_KEYS: Readonly<Record<string, string>> = {
  chef_1: 'chef',
  chef_2: 'chef2',
  chef_3: 'chef3',
  chef_4: 'chef4'
};

export interface Story16ChefSelection {
  /** actorId → appearance id; seats not listed use the default chef. */
  readonly byActor: Readonly<Record<string, ChefAppearanceId>>;
  /** Query values that were present but are not a known chef id. */
  readonly rejected: Readonly<Record<string, string>>;
}

export function parseStory16ChefSelection(params: URLSearchParams): Story16ChefSelection {
  const byActor: Record<string, ChefAppearanceId> = {};
  const rejected: Record<string, string> = {};
  for (const [actorId, key] of Object.entries(STORY16_CHEF_QUERY_KEYS)) {
    const raw = params.get(key);
    if (raw === null) continue;
    const direct = parseChefAppearanceId(raw);
    const rigId = direct ? null : parseChefRigId(raw);
    const id = direct ?? (rigId ? parseChefAppearanceId(appearanceIdForChefRig(rigId)) : null);
    if (id) byActor[actorId] = id;
    else rejected[key] = raw;
  }
  return { byActor, rejected };
}

/** Carries the play setup (`players`, `coop`, `quality`, chef choice) across menu/course navigation. */
export function withPreservedPlayQuery(url: string): string {
  try {
    const current = new URLSearchParams(window.location.search);
    const target = new URL(url, window.location.origin);
    // `panel`/`fubuki` ride along so the QA panel stays on its dedicated review URL across navigation.
    for (const key of ['players', 'coop', 'quality', 'panel', 'fubuki', ...Object.values(STORY16_CHEF_QUERY_KEYS)]) {
      const value = current.get(key);
      if (value !== null && !target.searchParams.has(key)) target.searchParams.set(key, value);
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return url;
  }
}

/** The Fubuki QA panel is a developer tool with its own home: the dedicated review URL (`?panel=1` / `?fubuki=1`). */
export function isFubukiPanelRequested(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('panel') === '1' || params.get('fubuki') === '1';
  } catch {
    return false;
  }
}

import { CampaignProgressStore } from '../campaign/CampaignProgressStore';
import { KitchenCampaignHud } from '../campaign/KitchenCampaignHud';
import { createKitchenCampaignRound, KitchenCampaignRound } from '../campaign/KitchenCampaignRound';

/** Campaign progress level id for this map (round results only; completion rules unmeasured). */
export const STORY16_CAMPAIGN_LEVEL_ID = 'story-1-6';
export const PROTOTYPE_MENU_URL = '/prototype.html';
const KITCHEN_THROW_TUTORIAL_COURSE_ID = 'course_story_2_1_river_fry';
/** Longest frame step (s) the simulation accepts; bigger rAF gaps are cut (≈ 4 fps worst case). */
const STORY16_MAX_FRAME_DT_SEC = 0.25;
/** localStorage flag: the first-run controls guide was closed once (shown again only if unreadable). */
const STORY16_FIRST_RUN_GUIDE_KEY = 'overcook.story16.firstRunGuideSeen.v1';

/** Story 1-6 sound mute flag ('1' = muted). Default: sound on. */
const STORY16_AUDIO_MUTED_KEY = 'overcook.s16.audioMuted';

/** Nearest real button for a delegated UI-cue event; ignores canvas clicks and nested markup. */
function uiButtonFromEvent(target: EventTarget | null): HTMLButtonElement | null {
  if (!(target instanceof Element)) return null;
  const button = target.closest('button');
  return button instanceof HTMLButtonElement ? button : null;
}

/** `data-sfx` on a button → the cue it plays. Anything unlisted is a plain `ui.click`. */
const UI_DECLARED_CUES: Record<string, string> = {
  click: 'ui.click',
  confirm: 'ui.confirm',
  back: 'ui.back',
  invalid: 'ui.invalid'
};

function readStory16AudioMuted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(STORY16_AUDIO_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStory16AudioMuted(muted: boolean): void {
  try {
    window.localStorage?.setItem(STORY16_AUDIO_MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Private mode / blocked storage: the choice lasts for this page only.
  }
}

/** Fullscreen preference ('1' = enabled). Default: off. */
const STORY16_FULLSCREEN_KEY = 'overcook.s16.fullscreen';

function readStory16FullscreenEnabled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(STORY16_FULLSCREEN_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStory16FullscreenEnabled(enabled: boolean): void {
  try {
    window.localStorage?.setItem(STORY16_FULLSCREEN_KEY, enabled ? '1' : '0');
  } catch {
    // Private mode / blocked storage: the choice lasts for this page only.
  }
}

function story16FullscreenSupported(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.documentElement.requestFullscreen === 'function' &&
    typeof document.exitFullscreen === 'function'
  );
}

function readFirstRunGuideSeen(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(STORY16_FIRST_RUN_GUIDE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeFirstRunGuideSeen(): void {
  try {
    window.localStorage?.setItem(STORY16_FIRST_RUN_GUIDE_KEY, '1');
  } catch {
    // Private mode / blocked storage: the guide simply may show again next visit.
  }
}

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
import { KeyboardInput, type WorkHoldInputState } from '../input/KeyboardInput';
import { TouchPadOverlay } from '../input/TouchPadOverlay';
import { WorkHoldInputMux } from '../input/WorkHoldInputMux';
import {
  LocalCoopInputRouter,
  parseLocalCoopConfig,
  type LocalCoopFrame,
  type LocalCoopPlayerFrame,
  type LocalCoopSlotId
} from '../input/LocalCoopInputRouter';
import { LocalCoopJoinOverlay } from '../input/LocalCoopJoinOverlay';
import { ChefPlayerBadge } from '../input/ChefPlayerBadge';
import { KitchenLighting } from '../lighting/KitchenLighting';
import { ChefDashState, type ChefDashFrame } from '../movement/ChefDashState';
import type { ChefFallSnapshot } from '../movement/ChefFallState';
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
  createDefaultStory16TestRuleModule,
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
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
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
import { Story16StationGlbLibrary } from './Story16StationGlbLibrary';
import { Story16StateEngine } from './Story16StateEngine';
import { computeStory16DevStars } from './story-1-6-stars';
import type {
  IStory16RuleModule,
  Story16PeriodicOrderSpawnConfig,
  Story16TipAndComboScoringConfig,
  Story16RecipeKind,
  Story16StageId,
  Story16StageScheduleEntry,
  Story16StageLayout,
  Story16StateSnapshot
} from './story-1-6-types';

/** Original 1-6 stage order: balloon → storm → descent → crash landing in the restaurant. */
const STORY16_STAGE_SEQUENCE: readonly Story16StageId[] = [
  'balloon',
  'balloon_storm',
  'descent',
  'sushi_restaurant_after_crash'
];

/**
 * DEV stage schedule for one local round when the rule module has none. Each entry is the HUD clock
 * of the PS4 frame that already shows that stage (163240 storm 02:11, 163254 descent 02:08,
 * 163303 restaurant 02:03). The real onset of each stage is UNMEASURED (it can only be earlier).
 */
const STORY16_DEV_STAGE_SCHEDULE: readonly Story16StageScheduleEntry[] = [
  { atRemainingSeconds: 131, targetStage: 'balloon_storm' },
  { atRemainingSeconds: 128, targetStage: 'descent' },
  { atRemainingSeconds: 123, targetStage: 'sushi_restaurant_after_crash' }
];

/**
 * DEV order arrival for one local round when the rule module has none: without it the queue runs
 * dry after the opening cards and the rest of the 04:10 round has nothing to cook. Interval is a
 * DEV value (original interval/RNG UNMEASURED). The queue is only topped back up to the module's
 * opening card count (default 3, observed-salad pack 2): a served card is replaced at the next
 * interval, so serving still shows one card fewer right away. (Up to 4 cards were seen at once in
 * 163240/163254; that larger cap stays UNMEASURED.)
 * Balloon stages only stock salad ingredients; the restaurant adds nori/rice for cucumber sushi.
 */
const STORY16_DEV_ORDER_INTERVAL_SEC = 20;
/**
 * Dev order fill cap: 5 tickets at once (original captures 163254 / 163303 show 5 concurrent
 * tickets). The 20 s interval above is UNMEASURED, development only.
 */
const STORY16_DEV_ORDER_MAX_QUEUE = 5;
const STORY16_DEV_BALLOON_POOL: readonly Story16RecipeKind[] = [
  'salad_lettuce_tomato',
  'salad_lettuce',
  'salad_lettuce_tomato_cucumber'
];
const STORY16_DEV_RESTAURANT_POOL: readonly Story16RecipeKind[] = [
  'sushi_cucumber',
  'salad_lettuce_tomato',
  'sushi_cucumber',
  'salad_lettuce'
];
/** Spawn configs created as the DEV fill (to report the source; rule-pack configs are never here). */
const STORY16_DEV_ORDER_SPAWNS = new WeakSet<Story16PeriodicOrderSpawnConfig>();

/**
 * DEV order lifetime / tip / combo scoring for a rule module that defines none (UNMEASURED · 개발용):
 * without it orders never expire, the HUD urgency states never show and no tip/combo applies.
 * Original lifetime, penalty, tip and combo values are not measured.
 */
const STORY16_DEV_TIP_AND_COMBO_DEFAULTS: Story16TipAndComboScoringConfig = {
  orderLifetimeSeconds: 30,
  expiredPenaltyPoints: 15,
  tipPerOrderMax: 8,
  maxComboMultiplier: 3
};
/** Tip/combo configs created as the DEV fill (to report the source; rule-pack configs are never here). */
const STORY16_DEV_TIP_AND_COMBO = new WeakSet<Story16TipAndComboScoringConfig>();

function createStory16DevTipAndCombo(): Story16TipAndComboScoringConfig {
  const config: Story16TipAndComboScoringConfig = { ...STORY16_DEV_TIP_AND_COMBO_DEFAULTS };
  STORY16_DEV_TIP_AND_COMBO.add(config);
  return config;
}

function createStory16DevOrderSpawn(module: IStory16RuleModule): Story16PeriodicOrderSpawnConfig {
  let openingCards = 0;
  try {
    openingCards = module.createInitialOrderQueue(module.initialRemainingSeconds).length;
  } catch {
    openingCards = 0;
  }
  const config: Story16PeriodicOrderSpawnConfig = {
    intervalSeconds: STORY16_DEV_ORDER_INTERVAL_SEC,
    // Never below the opening hand (a module that opens with more cards keeps its own size).
    maxQueueSize: Math.max(STORY16_DEV_ORDER_MAX_QUEUE, openingCards),
    balloonPool: STORY16_DEV_BALLOON_POOL,
    restaurantPool: STORY16_DEV_RESTAURANT_POOL
  };
  STORY16_DEV_ORDER_SPAWNS.add(config);
  return config;
}

/**
 * Fills only the round-flow fields a rule module leaves empty (stage schedule, order arrival,
 * order lifetime / tip / combo); anything it defines is kept as-is.
 */
export function withStory16DevPlaySchedule(module: IStory16RuleModule): IStory16RuleModule {
  const needsStages = !module.automaticStageSchedule || module.automaticStageSchedule.length === 0;
  const needsOrders = !module.periodicOrderSpawn;
  const needsTip = !module.tipAndComboScoring;
  if (!needsStages && !needsOrders && !needsTip) return module;
  return {
    ...module,
    automaticStageSchedule: needsStages ? STORY16_DEV_STAGE_SCHEDULE : module.automaticStageSchedule,
    periodicOrderSpawn: needsOrders ? createStory16DevOrderSpawn(module) : module.periodicOrderSpawn,
    tipAndComboScoring: needsTip ? createStory16DevTipAndCombo() : module.tipAndComboScoring
  };
}

export function describeStory16PlaySchedule(module: IStory16RuleModule): {
  readonly stages: 'rule_module' | 'dev_fill';
  readonly orders: 'rule_module' | 'dev_fill';
  readonly tip: 'rule_module' | 'dev_fill';
} {
  return {
    stages: module.automaticStageSchedule === STORY16_DEV_STAGE_SCHEDULE ? 'dev_fill' : 'rule_module',
    orders:
      module.periodicOrderSpawn && STORY16_DEV_ORDER_SPAWNS.has(module.periodicOrderSpawn)
        ? 'dev_fill'
        : 'rule_module',
    tip:
      module.tipAndComboScoring && STORY16_DEV_TIP_AND_COMBO.has(module.tipAndComboScoring)
        ? 'dev_fill'
        : 'rule_module'
  };
}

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
  instance: ClonedChefInstance;
  visual: ChefVisual;
  readonly transform: ActorTransformXZ;
  actions: Kitchen34ChefWorkActions;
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
  /** Default 1-6 rules plus the DEV round flow (stage schedule / order arrival) they leave empty. */
  public readonly engine = new Story16StateEngine(
    withStory16DevPlaySchedule(createDefaultStory16TestRuleModule())
  );
  /** The default module defines none of these fields, so all start as the DEV fill. */
  private playScheduleSource: ReturnType<typeof describeStory16PlaySchedule> = {
    stages: 'dev_fill',
    orders: 'dev_fill',
    tip: 'dev_fill'
  };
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
  /** `coop=keys` only: the second keyboard instance owns P2 (arrows + Enter/Period). */
  private secondKeyboard: KeyboardInput | null = null;
  private touchPad: TouchPadOverlay | null = null;
  /** Last throw availability pushed to the touch pad; a flip changes the pad cluster's
   * height, so the HUD bottom margins must be re-measured (see the frame loop). */
  private lastPadThrowEnabled: boolean | null = null;
  private readonly workHoldInputMux = new WorkHoldInputMux();
  /**
   * Local 2-player co-op (`?players=2`, `&coop=pads` for two pads). Null = solo (unchanged path).
   * P1 → chef_1, P2 → chef_2; the HUD/marker observe chef_1 while each player's actions run in
   * their own chef's context.
   */
  private localCoopRouter: LocalCoopInputRouter | null = null;
  private localCoopJoinOverlay: LocalCoopJoinOverlay | null = null;
  private localCoopMovementPrepared = false;
  /** Co-op only: P1..Pn number badge per seated chef (OMH ChefPlayerBadge), owned by this app. */
  private readonly coopPlayerBadges = new Map<string, ChefPlayerBadge>();
  /** chef_3/chef_4 already given a kitchen spawn in the current kitchen session. */
  private readonly kitchenPlacedExtraChefs = new Set<string>();
  /** Chef whose hand the Story engine uses for the action being executed (co-op only). */
  private coopActionActorId: string | null = null;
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
  /** v1 counter / crate / board GLBs (+ equipment fallbacks) behind `sceneBuilder`'s stations. */
  private stationGlbLibrary: Story16StationGlbLibrary | null = null;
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
  /** Set once a result-screen action ran; cleared when the next result screen is shown. */
  private roundEndActionTaken = false;
  private campaignStore: CampaignProgressStore | null = null;
  /** Best-score comparison of the last Story round end (badge on the result screen). */
  private storyRoundEndRecord: { readonly bestScore: number | null; readonly isNewRecord: boolean } | null = null;
  private kitchenCampaignHud: KitchenCampaignHud | null = null;
  private kitchenCampaignRound: KitchenCampaignRound | null = null;
  private handledKitchenCampaignRoundEndSequence = 0;
  private kitchenMusicUrgent = false;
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
    this.handleFocusLoss('창 포커스를 잃어 일시정지했습니다.');
  };

  private readonly onVisibilityPause = (): void => {
    if (document.hidden) this.handleFocusLoss('탭이 숨겨져 일시정지했습니다.');
    else this.handleFocusReturn();
  };

  private readonly onWindowFocusReturn = (): void => {
    this.handleFocusReturn();
  };

  /** Mobile browsers may hide the page (app switch, bfcache) without a blur. */
  private readonly onPageHidePause = (): void => {
    this.handleFocusLoss('페이지가 숨겨져 일시정지했습니다.');
  };

  /**
   * blur / visibilitychange(hidden) / pagehide all land here. Held keys and touches never get their
   * keyup / pointerup while away, so input is flushed even when the pause itself is refused (result
   * screen, throw tutorial, still loading). `pauseGame` is idempotent, so back-to-back events pause
   * once and never stack the overlay.
   */
  private handleFocusLoss(reason: string): void {
    if (this.disposed) return;
    this.clearAllInput();
    this.pauseGame(reason);
  }

  /**
   * focus / visibilitychange(visible): flush anything latched while away and run the next frame
   * with dt 0 — the first rAF after a hidden tab carries the whole gap. A pause stays until the
   * player resumes (no auto-resume).
   */
  private handleFocusReturn(): void {
    if (this.disposed) return;
    this.clearAllInput();
    this.resumeGuardFrames = Math.max(this.resumeGuardFrames, 1);
  }
  private chefRoster: KitchenChefRoster | null = null;
  private chefBundle: {
    readonly chefAnimations: ConstructorParameters<typeof ChefVisual>[3];
    readonly clipEvents: ConstructorParameters<typeof ChefVisual>[4];
  } | null = null;
  private chefInstance: ClonedChefInstance | null = null;
  private chefVisual: ChefVisual | null = null;
  /** Selected look per actor (`chef=` query); absent = default chef. */
  private chefAppearanceSelection: Record<string, ChefAppearanceId> = {};
  private chefAppearanceRejected: Record<string, string> = {};
  private readonly chefRigLibrary = new ChefRigLibrary();
  private readonly chefRigInstances = new Map<
    string,
    { readonly id: StaticChefAppearanceId; readonly rigId: ChefRigId; readonly instance: ClonedChefInstance }
  >();
  private readonly chefRigErrors = new Map<StaticChefAppearanceId, string>();
  private readonly chefRigRestPoses = new Map<string, ChefRigRestPose>();
  private readonly chefAppearanceAttachments = new Map<string, ChefAppearanceAttachment>();
  private readonly chefAppearanceErrors = new Map<string, string>();
  /** Loaded static chef looks, one per appearance id, shared by every seat wearing it. */
  private readonly staticChefTemplates = new Map<StaticChefAppearanceId, StaticChefAppearanceTemplate>();
  private readonly staticChefTemplateLoads = new Map<StaticChefAppearanceId, Promise<StaticChefAppearanceTemplate>>();
  private readonly staticChefTemplateErrors = new Map<StaticChefAppearanceId, string>();
  private readonly chefAppearanceRequestSeq = new Map<string, number>();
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
  /**
   * Story 1-6 sound cues (synthesized, no files). One bus for the page: retries keep it (browsers
   * cap AudioContexts); only teardown / leaving the page disposes it. No AudioContext until unlock.
   */
  private readonly audioBus = new KitchenAudioBus();
  private audioMuted = false;
  private audioUnlockArmed = false;
  /** Delegated DOM listeners for `ui.*` cues; one pair for the whole page, not per button. */
  private uiCueDelegationArmed = false;
  /** Distance accumulated per chef since the last footstep; reset when the chef stops. */
  private readonly footstepDistanceByActor = new Map<string, number>();
  private footstepSeq = 0;
  private resultStarTimer: ReturnType<typeof setTimeout> | null = null;
  /** First user gesture (key or pointer, incl. the Enter start) unlocks WebAudio once. */
  private readonly onFirstGestureUnlockAudio = (): void => {
    this.disarmAudioUnlock();
    void this.audioBus.unlock();
  };
  private fullscreenEnabled = false;
  private fullscreenAutoApplyArmed = false;
  /**
   * First user gesture applies the saved fullscreen preference once. Browsers reject
   * requestFullscreen() without a user gesture (NotAllowedError), so a saved preference
   * can never take effect on page load — it has to ride the first click / tap / keypress.
   */
  private readonly onFirstGestureApplyFullscreen = (): void => {
    this.disarmFullscreenAutoApply();
    this.requestFullscreenIfEnabled();
  };

  /** The pause overlay owns the fullscreen button; this keeps the saved preference in step with it. */
  private readonly onFullscreenChangePersistPreference = (): void => {
    const enabled = typeof document !== 'undefined' && document.fullscreenElement !== null;
    this.fullscreenEnabled = enabled;
    writeStory16FullscreenEnabled(enabled);
  };

  /** Controls guide re-opened from the pause menu: the round stays paused until it closes. */
  private guideReplayFromPause = false;

  private readonly onWindowKeyDown = (e: KeyboardEvent): void => {
    // Guide re-opened from pause: Enter / Space / Escape close it and resume play (no other key acts).
    if (this.paused && this.guideReplayFromPause) {
      if (
        !e.repeat &&
        (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space' || e.code === 'Escape')
      ) {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }
    if (e.repeat || this.paused) return;
    // First-run guide open: Enter/Space start, Escape closes; no other key reaches the game.
    if (this.hudOverlay?.isFirstRunGuideVisible()) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
        e.preventDefault();
        this.startFromFirstRunGuide(e.code === 'Space' ? 'guide_keyboard_space' : 'guide_keyboard_enter');
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.dismissFirstRunGuide();
      }
      return;
    }
    const isEnter = e.code === 'Enter' || e.code === 'NumpadEnter';
    const isSpace = e.code === 'Space';
    if (isEnter || isSpace) {
      if (this.kitchen34ModeActive) {
        if (isEnter) {
          e.preventDefault();
          const phase = this.kitchenCampaignRound?.getSnapshot().phase;
          if (phase === 'READY') this.startKitchenCampaignRound();
          else if (phase === 'ENDED') this.resetKitchenCourseRound(true);
        }
        return;
      }
      const storyPhase = this.engine.getPhase();
      if (storyPhase === 'READY') {
        e.preventDefault();
        this.startCountdown(isEnter ? 'keyboard_enter' : 'keyboard_space');
        return;
      } else if (storyPhase === 'ENDED' && this.roundEndOverlay?.isVisible()) {
        e.preventDefault();
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateSelection();
        return;
      }
    }
    const storyPhase = this.kitchen34ModeActive ? null : this.engine.getPhase();
    if (storyPhase === 'ENDED' && this.roundEndOverlay?.isVisible()) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.roundEndOverlay.moveSelection(-1);
        return;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.roundEndOverlay.moveSelection(1);
        return;
      } else if (e.code === 'Escape' || e.code === 'KeyX') {
        e.preventDefault();
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateMenu();
        return;
      }
    }
    if (e.code === 'Digit1') {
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
    // Selected chef looks load before the chefs are instanced; a failure keeps the default chef.
    await this.preloadSelectedChefAppearances();

    this.sceneBuilder = new Story16StageSceneBuilder((propName) => {
      try {
        return this.assetStore.instantiatePropMesh(propName);
      } catch {
        return null;
      }
    });

    // The three small v1 station GLBs (counter / crate / chopping board) load before the first
    // stage build so the very first frame already shows them. Never blocks on failure: the library
    // reports errors in its status and the builder keeps its stage-pack / box stations.
    const stationGlbLibrary = await Story16StationGlbLibrary.load({ bundles: ['v1'] });
    if (this.disposed) {
      // The app was disposed while the GLBs were loading: release them, assign nothing.
      stationGlbLibrary.dispose();
      return;
    }
    this.stationGlbLibrary = stationGlbLibrary;
    if (stationGlbLibrary.getStatus().errors.length > 0) {
      console.warn('[Story16] Station GLB load issues:', stationGlbLibrary.getStatus().errors);
    }
    this.sceneBuilder.registerStationGlbSource(stationGlbLibrary);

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
    // Explicit 2–4 player local co-op only when requested; no query keeps the solo path unchanged.
    const coopConfig = typeof window !== 'undefined' ? parseLocalCoopConfig(window.location.search) : null;
    const coopKeys = coopConfig?.layout === 'keyboard_keyboard';
    this.keyboard = new KeyboardInput(window, coopKeys ? 'player1' : 'solo');
    // `coop=keys`: a second keyboard instance owns P2 (arrows + Enter/Period).
    this.secondKeyboard = coopKeys ? new KeyboardInput(window, 'player2') : null;
    this.touchPad = new TouchPadOverlay(this.stageContainer);
    if (coopConfig) {
      this.localCoopRouter = new LocalCoopInputRouter(
        coopConfig.layout,
        this.keyboard,
        this.touchPad,
        coopConfig.players,
        this.secondKeyboard
      );
      this.localCoopJoinOverlay = new LocalCoopJoinOverlay(document.body, coopConfig.layout, coopConfig.players);
    }
    window.addEventListener('keydown', this.onWindowKeyDown);
    window.addEventListener('oc2:story16:command', this.onExternalCommand);
    this.setupStory16Audio();
    this.setupStory16Fullscreen();

    // Every HUD button gives keyboard focus back after its click: a focused button would otherwise
    // be re-pressed by the next Space (interact) / Enter, e.g. reloading a test order queue mid-round.
    const hudAction =
      <A extends unknown[]>(fn: (...args: A) => void) =>
      (...args: A): void => {
        try {
          fn(...args);
        } finally {
          this.releaseHudButtonFocus();
        }
      };
    this.hudOverlay = new Story16HudOverlay(document.body, {
      onStartCountdown: hudAction(() => {
        this.startCountdown('hud_ready_button');
      }),
      onTransitionStage: hudAction((stage: Story16StageId) => this.transitionStage(stage, 'hud_stage_button')),
      onResetPreset: hudAction((preset: Parameters<Story16StateEngine['resetToTestPreset']>[0]) => {
        this.engine.resetToTestPreset(preset);
        this.syncStoryChefSelection();
        this.syncHudNow();
      }),
      onEnsureSushiCoexistence: hudAction(() => {
        this.engine.ensureSushiOrderCoexistence();
        this.syncHudNow();
      }),
      onQuickInteract: hudAction(() => {
        this.executeInteract();
      }),
      onQuickChop: hudAction(() => {
        this.executeChop();
      }),
      onToggleWashMode: hudAction(() => {
        const next = this.engine.getPlateReturnMode() === 'clean' ? 'dirty' : 'clean';
        this.engine.setPlateReturnMode(next);
        this.syncHudNow();
      }),
      onToggleTouchPad: hudAction(() => {
        const next = !(this.touchPad?.isForceVisible() ?? false);
        this.setTouchPadForceVisible(next);
      }),
      onToggleQualityTier: hudAction(() => {
        const next: QualityTier = this.qualityManager.getTier() === 'high' ? 'low' : 'high';
        this.setQualityTier(next);
      }),
      onTogglePause: hudAction(() => this.togglePause()),
      onRunAutoVerify: hudAction(() => {
        const report = this.runHeadlessSelfVerification();
        this.syncHudNow();
        console.info('[Story16 SelfVerify]', report);
      })
    });

    // Local pause screen (Story and kitchen34) + focus/visibility auto-pause (no auto-resume).
    this.pauseOverlay = new Story16PauseOverlay(document.body, {
      onResume: () => this.resumeGame(),
      onRetry: () => this.retryFromPause(),
      onCampaignSelect: () => this.leaveToCampaignSelect(),
      onShowGuide: () => this.showGuideFromPause(),
      onToggleSound: () => this.toggleStory16Sound(),
      onUiSound: (cueId) => this.playUiCue(cueId)
      // Fullscreen: the pause overlay owns its button (consolidated); the app persists the preference
      // via the `fullscreenchange` listener, so main's `onToggleFullscreen` callback is not wired.
    });
    this.pauseOverlay.setSoundMuted(this.audioMuted);
    this.pauseOverlay.setFullscreenEnabled(this.fullscreenEnabled);
    window.addEventListener('blur', this.onWindowBlurPause);
    window.addEventListener('focus', this.onWindowFocusReturn);
    window.addEventListener('pagehide', this.onPageHidePause);
    document.addEventListener('visibilitychange', this.onVisibilityPause);

    // Round flow: result screen (retry / course menu) and campaign progress (best score, plays).
    this.roundEndOverlay = new Story16RoundEndOverlay(document.body, {
      onRetry: () => this.retryCurrentRound(),
      onNext: () => this.nextRoundFromResult(),
      onMenu: () => this.leaveToCampaignSelect()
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

    // Developer-only QA overlay: it lives on its dedicated review URL
    // (`?panel=1` / `?fubuki=1`) and is never mounted on normal game screens.
    if (isFubukiPanelRequested()) {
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
    }

    // Spawn reusable `chef_1` (blue) from existing verified AssetStore
    this.chefInstance = this.instantiateStoryChef('chef_1', 'blue');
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
    // 3–4 player co-op only: chef_3/chef_4 become real actors (never created for solo / 2 players).
    this.ensureCoopExtraChefSlots();
    this.ensureCoopPlayerBadges();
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
    this.maybeShowFirstRunGuide();
    this.host.start();
  }

  /** Story READY on a first visit: show the 4-line controls guide once (see STORY16_FIRST_RUN_GUIDE_KEY). */
  private maybeShowFirstRunGuide(): void {
    if (this.kitchen34ModeActive || this.engine.getPhase() !== 'READY' || readFirstRunGuideSeen()) return;
    this.clearAllInput();
    this.hudOverlay?.showFirstRunGuide(
      () => this.startFromFirstRunGuide('guide_start_button'),
      () => this.dismissFirstRunGuide()
    );
  }

  /** Close the guide for good (recorded; storage failures are ignored) and drop any latched input. */
  private dismissFirstRunGuide(): void {
    if (!this.hudOverlay?.isFirstRunGuideVisible()) return;
    writeFirstRunGuideSeen();
    this.hudOverlay.hideFirstRunGuide();
    this.clearAllInput();
    this.resumeGuardFrames = Math.max(this.resumeGuardFrames, 1);
    this.syncHudNow();
  }

  /** "시작" from the guide: close it, then the existing countdown start path. */
  private startFromFirstRunGuide(triggerSource: string): void {
    if (!this.hudOverlay?.isFirstRunGuideVisible()) return;
    this.dismissFirstRunGuide();
    this.startCountdown(triggerSource);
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
    // A rule pack without a stage schedule / order arrival still plays the full original stage order.
    const playable = withStory16DevPlaySchedule(nextModule);
    this.playScheduleSource = describeStory16PlaySchedule(playable);
    this.engine.replaceRuleModule(playable, options);
    this.syncHudNow();
  }

  /** Whether the round's stage schedule / order arrival come from the rule module or the DEV fill. */
  public getPlayScheduleSource(): ReturnType<typeof describeStory16PlaySchedule> {
    return this.playScheduleSource;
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

  /**
   * Loads the equipment / appliances station GLBs (sink, hob + pot, serving, return, trash) that
   * replace the procedural boxes when no stage pack supplies those stations (`?pack=0`, failed pack
   * load). Not needed while the pack is mounted (its station nodes win for those kinds). Never throws.
   */
  public async loadStationGlbFallbackBundles(): Promise<void> {
    const library = this.stationGlbLibrary;
    if (!library || this.disposed) return;
    const added = await library.loadBundles(['equipment', 'appliances']);
    if (!added || this.disposed || this.stationGlbLibrary !== library) return;
    this.sceneBuilder.registerStationGlbSource(library, this.engine.getActiveLayout(), this.scene);
    this.syncHudNow();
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
      playScheduleSource: this.playScheduleSource,
      chefAppearance: this.getChefAppearanceReport(),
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

  private getKitchenChefFallState(actorId: string): ChefFallSnapshot | null {
    if (!this.kitchen34ModeActive || !this.kitchen34Controller) return null;
    return this.kitchen34Controller.getChefFallState(actorId);
  }

  private isKitchenChefFallCourseActive(): boolean {
    if (!this.kitchen34ModeActive || !this.kitchen34Controller) return false;
    const first = this.chefSlots[0];
    return first ? this.kitchen34Controller.getChefFallState(first.actorId) !== null : false;
  }

  private isKitchenChefCollisionExcluded(actorId: string): boolean {
    const fall = this.getKitchenChefFallState(actorId);
    return fall !== null && (!fall.visible || fall.phase === 'falling' || fall.phase === 'awaiting_respawn');
  }

  private canKitchenChefMove(actorId: string): boolean {
    if (this.kitchen34ModeActive && this.kitchen34Controller && !this.kitchen34Controller.canActorMove(actorId)) {
      return false;
    }
    const fall = this.getKitchenChefFallState(actorId);
    return !fall || fall.canMove;
  }

  private canKitchenChefInteract(actorId: string): boolean {
    if (this.kitchen34ModeActive && this.kitchen34Controller && !this.kitchen34Controller.canActorInteract(actorId)) {
      return false;
    }
    const fall = this.getKitchenChefFallState(actorId);
    return !fall || fall.canInteract;
  }

  private clearKitchenChefTransientActions(slot: Kitchen34ChefSlot): void {
    slot.actions.knife?.stop();
    slot.actions.wash?.stop();
    slot.actions.extinguish?.stop();
    slot.actions.mixStir?.stop();
    slot.actions.plateStack?.stop();
    if (slot.visual === this.chefVisual) this.syncKitchenKnifeVisual(false);
    this.getChefDashState(slot.actorId).cancel();
  }

  private restoreAllChefFallVisuals(): void {
    for (const slot of this.chefSlots) {
      slot.instance.actorRoot.visible = true;
      slot.instance.actorRoot.position.y = 0;
      this.clearKitchenChefTransientActions(slot);
    }
  }

  private syncKitchenChefFallVisuals(): void {
    if (!this.kitchen34ModeActive) return;
    const hasElevation = this.kitchen34Controller?.hasCourseElevation() === true;
    for (const slot of this.chefSlots) {
      const fall = this.getKitchenChefFallState(slot.actorId);
      if (!fall) {
        slot.instance.actorRoot.visible = true;
        if (!hasElevation) {
          slot.instance.actorRoot.position.y = 0;
        }
        continue;
      }
      slot.instance.actorRoot.visible = fall.visible;
      if (fall.phase !== 'grounded') {
        this.clearKitchenChefTransientActions(slot);
        slot.transform.x = fall.pose.x;
        slot.transform.z = fall.pose.z;
        slot.transform.yawRad = fall.pose.yaw;
        slot.transform.speedUnitsPerSec = 0;
        slot.transform.isMoving = false;
        slot.instance.actorRoot.position.set(fall.pose.x, fall.pose.y, fall.pose.z);
        slot.instance.actorRoot.rotation.set(0, fall.pose.yaw, 0);
        slot.visual.setLocomotion(false, false, 1.0, fall.phase === 'awaiting_respawn');
        this.chefRoster?.setPose(slot.actorId, [fall.pose.x, 0, fall.pose.z], fall.pose.yaw);
      } else if (!hasElevation) {
        slot.instance.actorRoot.position.y = 0;
      }
    }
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
    if (this.kitchen34ModeActive) {
      return this.getKitchenThrowPort() !== null;
    }
    const held = this.engine.getHeldItem();
    return held !== null && held.kind !== 'plate' && held.kind !== 'dirty_plate';
  }

  private executeStoryThrow(): void {
    const res = this.engine.throwHeldItem(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    if (res.ok) {
      this.chefVisual?.playAction('throw', 0.06);
    }
    this.syncHudNow();
  }

  private executeAnyThrow(): void {
    if (this.kitchen34ModeActive) {
      this.executeKitchenThrow();
    } else {
      this.executeStoryThrow();
    }
  }

  private executeKitchenThrow(): void {
    const coopPort = this.coopActionActorId ? getKitchenCoopPort(this.kitchen34Controller) : null;
    if (coopPort && this.coopActionActorId) {
      // Co-op: throw for this chef only; the controller's active chef is not switched.
      const result = coopPort.throwFor(
        this.coopActionActorId,
        this.chefTransform.x,
        this.chefTransform.z,
        this.chefTransform.yawRad
      );
      if (result.ok) this.chefVisual?.playAction('throw', 0.06);
      return;
    }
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
    this.audioBus.playEvent('player.dash', { actorId: activeSlot.actorId, entityId: activeSlot.actorId });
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
        // Inactive chefs stay where they were left and block the active one. In kitchen co-op both
        // chefs move each frame and are separated pairwise instead.
        ...this.chefSlots
          .filter(
            (slot) =>
              slot.transform !== this.chefTransform &&
              !this.isKitchenCoopActive() &&
              !this.isKitchenChefCollisionExcluded(slot.actorId) &&
              (this.kitchen34Controller?.areActorsInSameCourseRegion(
                this.kitchen34Controller.getActiveActorId(),
                slot.actorId
              ) ??
                true)
          )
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

  private refreshKitchenMovementAfterTick(): void {
    if (
      this.kitchen34Controller?.shouldRefreshCourseObstaclesEachFrame() ||
      this.isKitchenChefFallCourseActive()
    ) {
      this.applyKitchen34Movement();
    }
  }

  /**
   * Elevated kitchen courses (Story 3-1): every chef stands on the course floor height under it
   * (stairs, upper service floor). Carried items ride the chef sockets. Flat courses are untouched.
   */
  private applyCourseFloorHeights(): void {
    const controller = this.kitchen34Controller;
    if (!this.kitchen34ModeActive || !controller?.hasCourseElevation()) return;
    for (const slot of this.chefSlots) {
      slot.instance.actorRoot.position.y = controller.getCourseFloorHeightFor(
        slot.actorId,
        slot.transform.x,
        slot.transform.z
      );
    }
  }

  private applyPlatformRiderPoses(): void {
    if (!this.isCourseLayoutCourseActive() || !this.kitchen34Controller) return;
    let movedAny = false;
    for (const pose of this.kitchen34Controller.consumePlatformRiderPoses()) {
      if (!Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !Number.isFinite(pose.yaw)) continue;
      const slot = this.chefSlots.find((candidate) => candidate.actorId === pose.actorId);
      if (!slot) continue;
      movedAny = true;
      slot.transform.x = pose.x;
      slot.transform.z = pose.z;
      slot.transform.yawRad = pose.yaw;
      const fallY =
        this.getKitchenChefFallState(slot.actorId)?.pose.y ??
        this.kitchen34Controller.getCourseFloorHeightFor(slot.actorId, pose.x, pose.z);
      slot.instance.actorRoot.position.set(pose.x, fallY, pose.z);
      slot.instance.actorRoot.rotation.set(0, pose.yaw, 0);
      this.chefRoster?.setPose(slot.actorId, [pose.x, 0, pose.z], pose.yaw);
      this.kitchen34Controller.setChefPose(slot.actorId, pose.x, pose.z, pose.yaw);
    }
    const story41Snap = this.kitchen34Controller.getStory41Snapshot();
    for (const cancelActorId of this.kitchen34Controller.consumeStory34TransientCancelActorIds()) {
      const slot = this.chefSlots.find((candidate) => candidate.actorId === cancelActorId);
      if (!slot) continue;
      this.clearKitchenChefTransientActions(slot);
      if (story41Snap?.active) {
        const carrying =
          this.isKitchenActorCarrying(slot.actorId, null) ||
          story41Snap.extinguisher?.holderActorId === slot.actorId;
        slot.visual.setLocomotion(false, carrying, 1.0, true);
      }
    }
    if (movedAny && (this.kitchen34Controller.getStory34Snapshot()?.active || story41Snap?.active)) {
      this.applyKitchen34Movement();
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
      const y = controller.hasCourseElevation()
        ? controller.getCourseFloorHeightFor(slot.actorId, pose.x, pose.z)
        : 0;
      slot.instance.actorRoot.position.set(pose.x, y, pose.z);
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
      // chef_3/chef_4 use their own bounded search (placeExtraKitchenChefs) below.
      if (EXTRA_COOP_CHEFS.some((extra) => extra.actorId === slot.actorId)) continue;
      if (controller.isCoursePositionWalkableFor(slot.actorId, slot.transform.x, slot.transform.z)) continue;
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
    this.placeExtraKitchenChefs();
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

  /** `chef=` selection (see `parseStory16ChefSelection`). Call before `init()`; later: `setChefAppearance`. */
  public setChefAppearanceSelection(selection: Story16ChefSelection): void {
    this.chefAppearanceSelection = { ...selection.byActor };
    this.chefAppearanceRejected = { ...selection.rejected };
  }

  /** Runtime switch for one seat; prefers FK-rig GLB with static GLB and default fallbacks. */
  public async setChefAppearance(actorId: string, id: ChefAppearanceId) {
    // Last request wins: a slower GLB load must not overwrite a later switch for the same seat.
    const token = (this.chefAppearanceRequestSeq.get(actorId) ?? 0) + 1;
    this.chefAppearanceRequestSeq.set(actorId, token);
    if (isStaticChefAppearanceId(id)) {
      await this.preloadChefLook(id);
    }
    if (this.chefAppearanceRequestSeq.get(actorId) !== token) {
      return this.getChefAppearanceReport().actors.find((entry) => entry.actorId === actorId) ?? null;
    }
    const next = { ...this.chefAppearanceSelection };
    if (id === 'default') delete next[actorId];
    else next[actorId] = id;
    this.chefAppearanceSelection = next;
    const slot = this.chefSlots.find((candidate) => candidate.actorId === actorId);
    if (slot && !this.disposed) {
      const targetRigId = isStaticChefAppearanceId(id) ? chefRigIdForAppearance(id) : null;
      const useFkRig = targetRigId !== null && this.chefRigLibrary.isPreloaded(targetRigId);
      const currentlyFkRig = this.chefRigInstances.has(actorId);
      if (useFkRig || currentlyFkRig) {
        this.rebuildChefSlotAppearance(slot);
      } else {
        this.applyChefAppearanceToRig(actorId, slot.instance, id);
      }
    }
    return this.getChefAppearanceReport().actors.find((entry) => entry.actorId === actorId) ?? null;
  }

  /** Requested vs. applied chef look per seat (for the chef-select hand-off and Fubuki checks). */
  public getChefAppearanceReport() {
    return {
      queryKeys: STORY16_CHEF_QUERY_KEYS,
      rejectedQuery: { ...this.chefAppearanceRejected },
      glassesAsset: {
        url: GLASSES_CHEF_GLB.url,
        sha256: GLASSES_CHEF_GLB.sha256,
        loaded: this.staticChefTemplates.has('glasses') || this.chefRigLibrary.isPreloaded('glasses'),
        sourcePartCount: this.staticChefTemplates.get('glasses')?.partCount ?? null,
        error: this.staticChefTemplateErrors.get('glasses') ?? this.chefRigErrors.get('glasses') ?? null
      },
      /** Every static look that was requested in this session (loaded or failed). */
      staticAssets: this.reportStaticChefAssets(),
      actors: this.chefSlots.map((slot) => {
        const fkRig = this.chefRigInstances.get(slot.actorId) ?? null;
        const attachment = this.chefAppearanceAttachments.get(slot.actorId) ?? null;
        return {
          actorId: slot.actorId,
          requested: this.chefAppearanceSelection[slot.actorId] ?? ('default' as ChefAppearanceId),
          applied: fkRig?.id ?? attachment?.id ?? ('default' as ChefAppearanceId),
          source: fkRig ? ('fk_rig' as const) : attachment ? ('static_glb' as const) : ('default' as const),
          rigId: fkRig?.rigId ?? null,
          fitScale: fkRig
            ? (this.chefRigLibrary.getUniformScaleTo136U(fkRig.rigId) ?? 1)
            : (attachment?.fitScale ?? 1),
          appearanceMeshCount: attachment?.meshCount ?? 0,
          hiddenDefaultMeshCount: attachment?.hiddenDefaultMeshCount ?? 0,
          error: this.chefAppearanceErrors.get(slot.actorId) ?? null
        };
      })
    };
  }

  private reportStaticChefAssets() {
    const ids = new Set<StaticChefAppearanceId>([
      ...this.staticChefTemplates.keys(),
      ...this.staticChefTemplateErrors.keys(),
      ...this.chefRigErrors.keys()
    ]);
    for (const id of Object.values(this.chefAppearanceSelection)) {
      if (isStaticChefAppearanceId(id)) ids.add(id);
    }
    return [...ids].map((id) => {
      const spec = STATIC_CHEF_GLB_BY_ID[id];
      const template = this.staticChefTemplates.get(id) ?? null;
      const rigId = chefRigIdForAppearance(id);
      const fkLoaded = rigId !== null && this.chefRigLibrary.isPreloaded(rigId);
      return {
        id,
        labelKo: spec.labelKo,
        url: spec.url,
        sha256: spec.sha256,
        loaded: fkLoaded || template !== null,
        fkRigLoaded: fkLoaded,
        sourcePartCount: template?.partCount ?? null,
        sourceHeight: template?.sourceHeight ?? (rigId ? (this.chefRigLibrary.getRestHeight(rigId) ?? null) : null),
        bonesUsed: template ? [...template.bonesUsed] : [],
        error: fkLoaded ? null : (this.staticChefTemplateErrors.get(id) ?? this.chefRigErrors.get(id) ?? null)
      };
    });
  }

  /** Preloads the verified FK-rig GLB first; falls back to the static GLB if unavailable. */
  private async preloadChefLook(id: StaticChefAppearanceId): Promise<void> {
    const rigId = chefRigIdForAppearance(id);
    if (rigId) {
      try {
        await this.chefRigLibrary.preload(rigId);
        this.chefRigErrors.delete(id);
        return;
      } catch (error) {
        this.chefRigErrors.set(id, error instanceof Error ? error.message : String(error));
        console.warn(
          `[Story16] FK-rig chef '${rigId}' unavailable; falling back to static chef GLB.`,
          error
        );
      }
    }
    try {
      await this.loadStaticChefTemplate(id);
    } catch (error) {
      console.warn(
        `[Story16] Chef GLB '${id}' (${STATIC_CHEF_GLB_BY_ID[id].labelKo}) unavailable; keeping the default chef.`,
        error
      );
    }
  }

  /** Loads every look the seats asked for (in parallel); a failed one leaves its seats default. */
  private async preloadSelectedChefAppearances(): Promise<void> {
    const ids = new Set<StaticChefAppearanceId>();
    for (const id of Object.values(this.chefAppearanceSelection)) {
      if (isStaticChefAppearanceId(id)) ids.add(id);
    }
    if (ids.size === 0) return;
    await Promise.all([...ids].map((id) => this.preloadChefLook(id)));
  }

  /** Fetches a pinned static chef GLB once per id, checks its SHA-256 and cuts it into rig parts. */
  private loadStaticChefTemplate(id: StaticChefAppearanceId): Promise<StaticChefAppearanceTemplate> {
    const loaded = this.staticChefTemplates.get(id);
    if (loaded) return Promise.resolve(loaded);
    const pending = this.staticChefTemplateLoads.get(id);
    if (pending) return pending;
    const spec = STATIC_CHEF_GLB_BY_ID[id];
    let load!: Promise<StaticChefAppearanceTemplate>;
    load = (async () => {
      const res = await fetch(spec.url);
      if (!res.ok) {
        throw new Error(`Chef GLB fetch failed (${res.status} ${res.statusText}): ${spec.url}`);
      }
      const buffer = await res.arrayBuffer();
      const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', buffer));
      const hex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
      if (hex !== spec.sha256) {
        throw new Error(`Chef GLB hash mismatch (${spec.url}): ${hex}`);
      }
      const gltf = await this.gltfLoader.parseAsync(buffer, '');
      const template = createStaticChefAppearanceTemplate(id, gltf.scene);
      if (this.disposed || this.staticChefTemplateLoads.get(id) !== load) {
        template.dispose();
        throw new Error('Story16PlayableApp disposed while loading the chef GLB');
      }
      this.staticChefTemplates.set(id, template);
      this.staticChefTemplateErrors.delete(id);
      this.staticChefTemplateLoads.delete(id);
      return template;
    })().catch((error: unknown) => {
      if (this.staticChefTemplateLoads.get(id) === load) this.staticChefTemplateLoads.delete(id);
      this.staticChefTemplateErrors.set(id, error instanceof Error ? error.message : String(error));
      throw error;
    });
    this.staticChefTemplateLoads.set(id, load);
    return load;
  }

  /** Every chef seat is instanced here; prefers a preloaded FK-rig GLB with static/default fallback. */
  private instantiateStoryChef(
    actorId: string,
    color: Parameters<AssetStore['instantiateChef']>[1]
  ): ClonedChefInstance {
    this.chefAppearanceAttachments.get(actorId)?.detach();
    this.chefAppearanceAttachments.delete(actorId);
    this.chefRigInstances.get(actorId)?.instance.disposeInstanceOnly();
    this.chefRigInstances.delete(actorId);
    this.chefAppearanceErrors.delete(actorId);

    const selected = this.chefAppearanceSelection[actorId] ?? 'default';
    if (isStaticChefAppearanceId(selected)) {
      const rigId = chefRigIdForAppearance(selected);
      if (rigId && this.chefRigLibrary.isPreloaded(rigId)) {
        const instance = this.chefRigLibrary.instantiate(rigId, actorId, color);
        this.chefRigInstances.set(actorId, { id: selected, rigId, instance });
        this.chefRigRestPoses.delete(actorId);
        return instance;
      }
    }

    const instance = this.assetStore.instantiateChef(actorId, color);
    this.chefRigRestPoses.set(actorId, captureChefRigRestPose(instance.rigRoot));
    this.applyChefAppearanceToRig(actorId, instance, selected);
    return instance;
  }

  /** Swaps a seated chef's underlying ClonedChefInstance when switching to or from an FK rig. */
  private rebuildChefSlotAppearance(slot: Kitchen34ChefSlot): void {
    if (!this.chefBundle) return;
    const wasActive = this.chefVisual === slot.visual;
    const oldInstance = slot.instance;
    const oldPos = oldInstance.actorRoot.position.clone();
    const oldRot = oldInstance.actorRoot.rotation.clone();
    const oldVisible = oldInstance.actorRoot.visible;
    const variant = oldInstance.variant;

    const badge = this.coopPlayerBadges.get(slot.actorId) ?? null;
    if (badge) badge.root.removeFromParent();

    if (this.chefRigInstances.has(slot.actorId)) {
      this.chefRigInstances.get(slot.actorId)!.instance.disposeInstanceOnly();
      this.chefRigInstances.delete(slot.actorId);
    } else {
      oldInstance.disposeInstanceOnly();
    }

    const instance = this.instantiateStoryChef(slot.actorId, variant);
    instance.actorRoot.position.copy(oldPos);
    instance.actorRoot.rotation.copy(oldRot);
    instance.actorRoot.visible = oldVisible;
    if (badge) instance.actorRoot.add(badge.root);
    this.scene.add(instance.actorRoot);

    const visual = new ChefVisual(
      slot.actorId,
      instance.actorRoot,
      instance.rigRoot,
      this.chefBundle.chefAnimations,
      this.chefBundle.clipEvents,
      this.dispatcher
    );
    const actions = this.createChefWorkActions(instance, visual);
    slot.instance = instance;
    slot.visual = visual;
    slot.actions = actions;

    if (this.kitchen34ModeActive) {
      this.kitchen34Controller?.registerChefSockets(slot.actorId, {
        carry: visual.getSocket('carry_socket'),
        hand: visual.getSocket('hand_r_socket'),
        root: instance.actorRoot
      });
    }

    if (wasActive) {
      this.chefInstance = instance;
      this.chefVisual = visual;
      this.knifeWorkAction = actions.knife;
      this.washWorkAction = actions.wash;
      this.extinguishWorkAction = actions.extinguish;
      this.mixStirWorkAction = actions.mixStir;
      this.plateStackWorkAction = actions.plateStack;
      this.chefSelectionMarker?.setTarget(instance.actorRoot);
      if (this.kitchen34ModeActive) {
        this.kitchen34Controller?.setHandSocket(visual.getSocket('hand_r_socket'));
      } else {
        this.sceneBuilder?.syncLayout(
          this.engine.getActiveLayout(),
          this.scene,
          visual.getSocket('carry_socket'),
          visual.getSocket('hand_r_socket')
        );
      }
    }
  }

  private applyChefAppearanceToRig(
    actorId: string,
    instance: ClonedChefInstance,
    id: ChefAppearanceId
  ): boolean {
    this.chefAppearanceAttachments.get(actorId)?.detach();
    this.chefAppearanceAttachments.delete(actorId);
    this.chefAppearanceErrors.delete(actorId);
    if (!isStaticChefAppearanceId(id)) return true;
    const rest = this.chefRigRestPoses.get(actorId);
    const template = this.staticChefTemplates.get(id) ?? null;
    if (!rest || !template) {
      this.chefAppearanceErrors.set(
        actorId,
        !template
          ? this.staticChefTemplateErrors.get(id) ?? `${id} chef GLB not loaded`
          : 'chef rig rest pose missing'
      );
      return false;
    }
    try {
      this.chefAppearanceAttachments.set(actorId, attachStaticChefAppearance(instance.rigRoot, rest, template));
      return true;
    } catch (error) {
      this.chefAppearanceErrors.set(actorId, error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  private disposeChefAppearances(): void {
    for (const attachment of this.chefAppearanceAttachments.values()) attachment.detach();
    this.chefAppearanceAttachments.clear();
    for (const entry of this.chefRigInstances.values()) entry.instance.disposeInstanceOnly();
    this.chefRigInstances.clear();
    this.chefRigErrors.clear();
    this.chefRigLibrary.dispose();
    this.chefRigRestPoses.clear();
    for (const template of this.staticChefTemplates.values()) template.dispose();
    this.staticChefTemplates.clear();
    // In-flight loads see they are no longer current and dispose what they parse.
    this.staticChefTemplateLoads.clear();
  }

  /** Kitchen entry: second chef from the same loaded chef template, both at their start poses. */
  /** Second chef from the same loaded chef template (shared by Story 1-6 and the kitchen). */
  private ensureSecondChefSlot(): void {
    if (this.chefSlots.some((slot) => slot.actorId === 'chef_2') || !this.chefBundle) return;
    const instance = this.instantiateStoryChef('chef_2', 'red');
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

  /**
   * Co-op seats get a player-number badge on their own chef (head height measured from the actual
   * model bounds). Idempotent: badges ride the actor root, so they survive retry/course/mode changes.
   * Solo keeps only the existing selected-chef marker.
   */
  private ensureCoopPlayerBadges(): void {
    const router = this.localCoopRouter;
    if (!router) return;
    router.slots.forEach((seat, index) => {
      const actorId = COOP_SLOT_ACTOR[seat];
      if (this.coopPlayerBadges.has(actorId)) return;
      const slot = this.chefSlots.find((candidate) => candidate.actorId === actorId);
      if (!slot) return;
      const root = slot.instance.actorRoot;
      root.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(root);
      const rootY = root.getWorldPosition(new THREE.Vector3()).y;
      const measured = bounds.isEmpty() ? NaN : bounds.max.y - rootY;
      const badge = new ChefPlayerBadge(
        (index + 1) as 1 | 2 | 3 | 4,
        Number.isFinite(measured) && measured > 0.2 ? { headHeight: measured } : undefined
      );
      root.add(badge.root);
      badge.setVisible(true);
      this.coopPlayerBadges.set(actorId, badge);
    });
  }

  private disposeCoopPlayerBadges(): void {
    for (const badge of this.coopPlayerBadges.values()) {
      badge.root.removeFromParent();
      badge.dispose();
    }
    this.coopPlayerBadges.clear();
  }

  /** chef_3..chef_n for `players=3|4` (actors, sockets, visuals, dash, Story hands). */
  private ensureCoopExtraChefSlots(): void {
    const count = this.localCoopRouter?.playerCount ?? 2;
    if (count <= 2 || !this.chefBundle) return;
    for (const extra of EXTRA_COOP_CHEFS.slice(0, count - 2)) {
      if (this.chefSlots.some((slot) => slot.actorId === extra.actorId)) continue;
      const instance = this.instantiateStoryChef(extra.actorId, extra.color);
      this.scene.add(instance.actorRoot);
      const visual = new ChefVisual(
        extra.actorId,
        instance.actorRoot,
        instance.rigRoot,
        this.chefBundle.chefAnimations,
        this.chefBundle.clipEvents,
        this.dispatcher
      );
      this.chefSlots.push({
        actorId: extra.actorId,
        instance,
        visual,
        transform: { x: 0, z: 0, yawRad: 0, speedUnitsPerSec: 0, isMoving: false },
        actions: this.createChefWorkActions(instance, visual)
      });
    }
    this.engine.configureActors(this.chefSlots.map((slot) => slot.actorId));
  }

  private prepareKitchenChefs(): void {
    this.ensureSecondChefSlot();
    this.ensureCoopExtraChefSlots();
    this.ensureCoopPlayerBadges();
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
    // Co-op only: the kitchen runs every seated chef (sim hands, holds, wood). Solo keeps 2 chefs.
    if (this.localCoopRouter) {
      this.kitchen34Controller?.configureActorRoster(this.chefSlots.map((slot) => slot.actorId));
    }
    // Kitchen entry: extra chefs are placed fresh for this session.
    this.kitchenPlacedExtraChefs.clear();
    this.placeExtraKitchenChefs();
  }

  /** Whether a kitchen spot is free for a chef body (course walkability / colliders / other chefs). */
  private isKitchenSpawnFree(x: number, z: number, self: ActorTransformXZ, actorId?: string): boolean {
    const r = 0.32;
    const controller = this.kitchen34Controller;
    if (!controller) return false;
    if (this.isCourseLayoutCourseActive()) {
      if (!(actorId ? controller.isCoursePositionWalkableFor(actorId, x, z) : controller.isCoursePositionWalkable(x, z))) {
        return false;
      }
    } else if (
      x < KITCHEN34_BOUNDS.boundsMinXZ[0] + r ||
      x > KITCHEN34_BOUNDS.boundsMaxXZ[0] - r ||
      z < KITCHEN34_BOUNDS.boundsMinXZ[1] + r ||
      z > KITCHEN34_BOUNDS.boundsMaxXZ[1] - r
    ) {
      return false;
    }
    const boxes = [
      ...(this.isCourseLayoutCourseActive() ? [] : KITCHEN34_BOUNDS.obstacles),
      ...controller.getCourseObstacles()
    ];
    if (boxes.some((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)) return false;
    return this.chefSlots.every(
      (other) =>
        other.transform === self ||
        this.isKitchenChefCollisionExcluded(other.actorId) ||
        (actorId !== undefined && !controller.areActorsInSameCourseRegion(actorId, other.actorId)) ||
        Math.hypot(x - other.transform.x, z - other.transform.z) >= 0.75
    );
  }

  /**
   * chef_3 near chef_1 and chef_4 near chef_2 (alternating, so split kitchens get chefs on both
   * sides), via a deterministic bounded search over walkable, collider-free spots. Dev spawn values.
   */
  private placeExtraKitchenChefs(): void {
    const controller = this.kitchen34Controller;
    if (!controller) return;
    this.chefSlots.forEach((slot, index) => {
      if (index < 2) return;
      if (
        (controller.getStory34Snapshot()?.active ||
          controller.getStory35Snapshot()?.active ||
          controller.getStory36Snapshot()?.active ||
          controller.isSurf34CourseActive() ||
          controller.isHangryHorde11CourseActive() ||
          controller.isStory42CourseActive() ||
          controller.getWorld4CourseKey() !== null ||
          controller.getStory41Snapshot()?.active) &&
        this.isKitchenSpawnFree(slot.transform.x, slot.transform.z, slot.transform, slot.actorId)
      ) {
        this.kitchenPlacedExtraChefs.add(slot.actorId);
        return;
      }
      const anchor = this.chefSlots[index % 2]?.transform;
      if (!anchor) return;
      // Keep a chef already placed in this kitchen session if its spot is still free.
      if (
        this.kitchenPlacedExtraChefs.has(slot.actorId) &&
        this.isKitchenSpawnFree(slot.transform.x, slot.transform.z, slot.transform, slot.actorId)
      ) {
        return;
      }
      const spot = COOP_SPAWN_RING.find(([dx, dz]) =>
        this.isKitchenSpawnFree(anchor.x + dx, anchor.z + dz, slot.transform, slot.actorId)
      );
      if (!spot) return; // no free spot found: keep the previous position rather than spawn in the air
      this.kitchenPlacedExtraChefs.add(slot.actorId);
      slot.transform.x = anchor.x + spot[0];
      slot.transform.z = anchor.z + spot[1];
      slot.transform.yawRad = anchor.yawRad;
      slot.transform.speedUnitsPerSec = 0;
      slot.transform.isMoving = false;
      slot.instance.actorRoot.visible = true;
      const y = controller.hasCourseElevation()
        ? controller.getCourseFloorHeightFor(slot.actorId, slot.transform.x, slot.transform.z)
        : 0;
      slot.instance.actorRoot.position.set(slot.transform.x, y, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
      controller.setChefPose(slot.actorId, slot.transform.x, slot.transform.z, slot.transform.yawRad);
    });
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
        // The shared-kitchen knife follows the newly selected chef while a chop clip is running.
        this.syncKitchenKnifeVisual(this.sceneBuilder?.knifeVisualRoot.visible ?? false);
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

  /**
   * Shared kitchen (`kitchen34`): the existing 1-6 `props.glb` knife rides the active chef's right
   * hand while a chop clip runs. It is the same `sceneBuilder.knifeVisualRoot` used by Story 1-6,
   * so no second knife model is created for the shared courses.
   */
  private syncKitchenKnifeVisual(visible: boolean): void {
    const root = this.sceneBuilder?.knifeVisualRoot;
    if (!root) return;
    if (visible) {
      const hand = this.chefVisual?.getSocket('hand_r_socket');
      if (hand && root.parent !== hand) hand.add(root);
    }
    root.visible = visible;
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
    // Suspend the whole audio graph so machines/music hold their position instead of restarting.
    this.audioBus.setPaused(true);
    this.clearAllInput();
    if (this.kitchen34ModeActive && this.kitchen34Controller) {
      this.kitchen34Controller.interruptToolWork('input_cancelled');
    }
    this.extinguishWorkAction?.stop();
    this.chefTransform.speedUnitsPerSec = 0;
    this.chefTransform.isMoving = false;
    // Suspend the graph instead of stopping loops, so the boil/fry bed and the music pick up
    // exactly where they left off. No new cue is accepted while paused.
    this.audioBus.setPaused(true);
    this.pauseOverlay?.show(reason);
  }

  /** Resume with flushed input and a zero-dt first frame; the round state is untouched. */
  public resumeGame(): void {
    if (!this.paused) return;
    if (this.guideReplayFromPause) {
      // Closing the re-opened guide goes straight back to play (not to the pause menu).
      this.guideReplayFromPause = false;
      this.hudOverlay?.hideFirstRunGuide();
    }
    this.paused = false;
    this.audioBus.setPaused(false);
    this.pauseOverlay?.hide();
    this.clearAllInput();
    this.resumeGuardFrames = 1;
    this.audioBus.setPaused(false);
  }

  /**
   * Pause menu "조작 안내": close the menu and show the controls guide again while the round stays
   * paused. Both guide buttons resume play; the first-run "seen" flag in storage is not touched.
   */
  private showGuideFromPause(): void {
    if (this.disposed || !this.paused || !this.hudOverlay || this.guideReplayFromPause) return;
    this.guideReplayFromPause = true;
    this.pauseOverlay?.hide();
    this.clearAllInput();
    this.hudOverlay.showFirstRunGuide(
      () => this.resumeGame(),
      () => this.resumeGame()
    );
  }

  /**
   * Sound cues: the Story 1-6 engine and the kitchen34 controller (wired when it is created) both
   * report pickup / chop / serve / reject (+ round_end from the engine) into the one page bus. Each
   * only emits while its own mode is the one being simulated. Mute state comes back from storage.
   */
  private setupStory16Audio(): void {
    this.audioMuted = readStory16AudioMuted();
    this.audioBus.setMuted(this.audioMuted);
    this.engine.setAudioEventListener((event) => this.handleStory16AudioEvent(event));
    this.armUiCueDelegation();
    if (typeof window === 'undefined' || this.audioUnlockArmed) return;
    this.audioUnlockArmed = true;
    window.addEventListener('keydown', this.onFirstGestureUnlockAudio, true);
    window.addEventListener('pointerdown', this.onFirstGestureUnlockAudio, true);
  }

  /** Engine intents → one page bus. Loops are keyed by station, so a state patch never stacks. */
  private handleStory16AudioEvent(event: Story16AudioEvent): void {
    if (this.disposed) return;
    if (event.kind === 'cue') {
      this.audioBus.playEvent(event.cueId, {
        eventId: event.eventId,
        entityId: event.entityId,
        actorId: event.actorId,
        seed: event.seed
      });
      if (event.cueId === 'round.time_warning') {
        // Theme stages crossfade to their Lyria urgent variant; the base kitchen stage has no
        // urgent counterpart and keeps using the dedicated hurry track below.
        this.audioBus.setMusicUrgent(true);
        this.audioBus.setMusic('music.kitchen.hurry', { fadeSec: 0.6 });
      }
      return;
    }
    if (event.kind === 'loop_start') {
      this.audioBus.startLoop(event.loopCueId, event.loopKey, {
        entityId: event.entityId,
        seed: event.loopKey.length
      });
      return;
    }
    this.audioBus.stopLoop(event.loopKey);
  }

  /**
   * Footstep cadence from real travelled distance. Animation markers are preferred in the design
   * doc; the existing Story 1-6 movement has no foot-contact marker, so distance is the fallback.
   */
  private updateFootsteps(
    actorId: string,
    previousX: number,
    previousZ: number,
    x: number,
    z: number,
    suppressed: boolean
  ): void {
    if (this.disposed || suppressed) return;
    const moved = Math.hypot(x - previousX, z - previousZ);
    if (moved <= 1e-4) {
      this.footstepDistanceByActor.delete(actorId);
      return;
    }
    const accumulated = (this.footstepDistanceByActor.get(actorId) ?? 0) + moved;
    const stride = this.engine.getHeldItemFor(actorId) ? 1.02 : 0.86;
    if (accumulated < stride) {
      this.footstepDistanceByActor.set(actorId, accumulated);
      return;
    }
    this.footstepDistanceByActor.set(actorId, accumulated - stride);
    this.footstepSeq += 1;
    this.audioBus.playEvent('player.step', {
      actorId,
      entityId: actorId,
      seed: this.footstepSeq
    });
  }

  private playUiCue(cueId: string): void {
    if (this.disposed) return;
    this.audioBus.playEvent(cueId);
  }

  /**
   * `ui.*` cues come from one delegated pair of listeners rather than a callback threaded through
   * every overlay. A button opts into a specific cue with `data-sfx`; anything else is a plain
   * click. A disabled button reads as `ui.invalid`, which is the design doc's reject sound.
   */
  private readonly onDelegatedUiClick = (e: MouseEvent): void => {
    if (this.disposed) return;
    const button = uiButtonFromEvent(e.target);
    if (!button) return;
    const declared = button.dataset.sfx;
    if (button.disabled) {
      this.playUiCue('ui.invalid');
      return;
    }
    this.playUiCue(declared && UI_DECLARED_CUES[declared] ? UI_DECLARED_CUES[declared] : 'ui.click');
  };

  private readonly onDelegatedUiHover = (e: PointerEvent): void => {
    if (this.disposed) return;
    const button = uiButtonFromEvent(e.target);
    if (!button || button.disabled) return;
    // `pointerover` also fires when moving between the button's own children.
    const related = e.relatedTarget;
    if (related instanceof Node && button.contains(related)) return;
    this.playUiCue('ui.hover');
  };

  private armUiCueDelegation(): void {
    if (this.uiCueDelegationArmed || typeof document === 'undefined') return;
    this.uiCueDelegationArmed = true;
    document.addEventListener('click', this.onDelegatedUiClick, true);
    document.addEventListener('pointerover', this.onDelegatedUiHover, true);
  }

  private disarmUiCueDelegation(): void {
    if (!this.uiCueDelegationArmed || typeof document === 'undefined') return;
    this.uiCueDelegationArmed = false;
    document.removeEventListener('click', this.onDelegatedUiClick, true);
    document.removeEventListener('pointerover', this.onDelegatedUiHover, true);
  }

  private playSoundCue(cue: KitchenAudioCue): void {
    if (this.disposed) return;
    this.audioBus.play(cue);
  }

  private disarmAudioUnlock(): void {
    if (!this.audioUnlockArmed || typeof window === 'undefined') return;
    this.audioUnlockArmed = false;
    window.removeEventListener('keydown', this.onFirstGestureUnlockAudio, true);
    window.removeEventListener('pointerdown', this.onFirstGestureUnlockAudio, true);
  }

  private setupStory16Fullscreen(): void {
    this.fullscreenEnabled = readStory16FullscreenEnabled();
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this.onFullscreenChangePersistPreference);
    }
    if (!this.fullscreenEnabled || this.fullscreenAutoApplyArmed) return;
    if (!story16FullscreenSupported() || typeof window === 'undefined') return;
    this.fullscreenAutoApplyArmed = true;
    window.addEventListener('keydown', this.onFirstGestureApplyFullscreen, true);
    window.addEventListener('pointerdown', this.onFirstGestureApplyFullscreen, true);
  }

  private disarmFullscreenAutoApply(): void {
    if (!this.fullscreenAutoApplyArmed || typeof window === 'undefined') return;
    this.fullscreenAutoApplyArmed = false;
    window.removeEventListener('keydown', this.onFirstGestureApplyFullscreen, true);
    window.removeEventListener('pointerdown', this.onFirstGestureApplyFullscreen, true);
  }

  /** Requests fullscreen when the saved preference is on; rejections stay silent (gesture rules). */
  private requestFullscreenIfEnabled(): void {
    if (this.disposed || !this.fullscreenEnabled) return;
    if (!story16FullscreenSupported() || document.fullscreenElement) return;
    try {
      void document.documentElement.requestFullscreen().catch(() => {
        // Rejected (e.g. the gesture was already consumed): the next visit retries.
      });
    } catch {
      // Same silent fallback as above.
    }
  }

  /** Pause menu "소리 끄기 / 켜기": flips, applies, remembers (storage failures ignored). */
  private toggleStory16Sound(): void {
    if (this.disposed) return;
    if (this.audioMuted) {
      this.audioMuted = false;
      this.audioBus.setMuted(false);
      writeStory16AudioMuted(false);
      this.pauseOverlay?.setSoundMuted(false);
      this.playUiCue('ui.click');
      return;
    }
    this.playUiCue('ui.click');
    this.audioMuted = true;
    this.audioBus.setMuted(true);
    writeStory16AudioMuted(true);
    this.pauseOverlay?.setSoundMuted(true);
  }

  /** Leaving for course select: release the sound bus before the page navigates away. */
  private leaveToCampaignSelect(): void {
    this.playUiCue('ui.back');
    this.disarmUiCueDelegation();
    this.engine.setCueListener(null);
    this.engine.setAudioEventListener(null);
    this.kitchen34Controller?.setCueListener(null);
    this.kitchen34Controller?.setAudioEventListener(null);
    this.audioBus.dispose();
    // Consolidated destination: the frontend map-select (title → chef → map), not the old campaign page.
    window.location.href = withPreservedPlayQuery(FRONTEND_MAP_SELECT_URL);
  }

  private clearAllInput(): void {
    this.resetPauseMenuDirectionLatch();
    this.resetRoundEndDirectionLatch();
    this.keyboard?.clearAllInput();
    this.gamepad?.clearAllInput();
    this.touchPad?.clearAllInput();
    this.workHoldInputMux.reset();
    // Co-op: every player's presses and holds are neutralised (pause/resume/retry/level switch).
    this.localCoopRouter?.neutralizeAll();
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
      const themeBgm = resolveThemeBgmForCourse(activeCourseId);
      this.kitchenMusicUrgent = false;
      this.audioBus.setMusicUrgent(false);
      this.audioBus.setMusic(themeBgm, { fadeSec: 0.8 });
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
      this.restoreAllChefFallVisuals();
      this.placeChefsAtCourseSpawnPoses();
      this.placeCourseChefsOnWalkableGround();
      this.applyKitchen34Movement();
      if (!resetChefs) this.movementController.resolveCollisions(this.chefTransform);
      this.syncActiveKitchenChefPose();
      this.applyCourseFloorHeights();
      this.syncKitchenChefFallVisuals();
    }
    this.syncHudNow();
  }

  /**
   * One result-screen action per shown result screen. Buttons, Enter/Space and the gamepad all
   * funnel into retry/next here, so mashing them never starts a round twice. Re-armed only when the
   * next result screen is shown (`showRoundEndOverlay`).
   */
  private takeRoundEndAction(): boolean {
    if (this.roundEndActionTaken) return false;
    this.roundEndActionTaken = true;
    return true;
  }

  // 다시 하기 = reset the same round and start its countdown right away (no READY wait).
  private retryCurrentRound(): void {
    if (!this.takeRoundEndAction()) return;
    this.resumeGuardFrames = 1;
    if (this.kitchen34ModeActive) {
      this.resetKitchenCourseRound(true, true);
      this.startKitchenCampaignRound();
      return;
    }
    this.retryStoryRound();
    this.startCountdown('round_end_retry');
  }

  // 다음 = close the result screen and wait at READY in the same stage (countdown on the player's start signal).
  private nextRoundFromResult(): void {
    if (!this.takeRoundEndAction()) return;
    this.resumeGuardFrames = 1;
    if (this.kitchen34ModeActive) this.resetKitchenCourseRound(true, true);
    else this.retryStoryRound();
  }

  /** Shows the result screen and re-arms the one-action latch (works for 0 points / no stars). */
  private showRoundEndOverlay(view: Parameters<Story16RoundEndOverlay['show']>[0]): void {
    this.roundEndActionTaken = false;
    this.roundEndOverlay?.show(view);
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
    // Every chef stops where the clock hit 0: no knife/wash/stir clip keeps looping under the results.
    this.settleStoryChefs(false);
    this.storyRoundEndRecord = this.compareAndSaveStoryBest(summary.score);
    this.showStoryRoundEnd();
    this.audioBus.setMusic(null, { fadeSec: 0.8 });
    this.audioBus.playEvent(summary.score > 0 ? 'result.success' : 'result.failure', {
      entityId: 'result'
    });
  }

  /**
   * Best-score check for the Story 1-6 result screen. A round is a new record only when its score is
   * strictly above the stored best (ties are not; with no stored best, any score above 0 is). Only a
   * new record is written to the campaign store. Storage that is missing / blocked / throwing is
   * ignored: the result screen still shows, just without a badge when nothing could be read.
   */
  private compareAndSaveStoryBest(score: number): { readonly bestScore: number | null; readonly isNewRecord: boolean } {
    let previousBest: number | null = null;
    try {
      const stored = this.campaignStore?.getLevel(STORY16_CAMPAIGN_LEVEL_ID) ?? null;
      if (stored && Number.isFinite(stored.bestScore) && stored.bestScore > 0) previousBest = stored.bestScore;
    } catch {
      previousBest = null;
    }
    const safeScore = Number.isFinite(score) ? score : 0;
    const isNewRecord = safeScore > (previousBest ?? 0);
    if (isNewRecord) {
      try {
        // `completed` stays false until win/star rules are measured.
        this.campaignStore?.recordResult({
          levelId: STORY16_CAMPAIGN_LEVEL_ID,
          score: safeScore,
          stars: null,
          completed: false,
          playedAt: new Date().toISOString()
        });
      } catch {
        // Progress storage must never stop play (the badge still reports the new record).
      }
    }
    return { bestScore: previousBest, isNewRecord };
  }

  /**
   * Campaign rounds have no engine time-warning cue, so the round clock itself drives the
   * urgent BGM switch: at <= 30 s remaining the theme crossfades to its urgent variant.
   */
  private syncKitchenCampaignMusicUrgency(): void {
    if (!this.kitchen34ModeActive || !this.kitchenCampaignRound) return;
    const snap = this.kitchenCampaignRound.getSnapshot();
    const urgent = snap.phase === 'PLAYING' && snap.remainingSeconds <= 30;
    if (urgent === this.kitchenMusicUrgent) return;
    this.kitchenMusicUrgent = urgent;
    this.audioBus.setMusicUrgent(urgent);
  }

  private handleKitchenCampaignRoundEnd(): void {
    const round = this.kitchenCampaignRound;
    if (!this.kitchen34ModeActive || !round) return;
    const summary = round.getSnapshot();
    if (summary.phase !== 'ENDED' || summary.roundEndSequence === this.handledKitchenCampaignRoundEndSequence) {
      return;
    }
    this.handledKitchenCampaignRoundEndSequence = summary.roundEndSequence;
    // kitchen34 round end cue: once per PLAYING -> ENDED (KitchenCampaignRound.roundEndSequence +1),
    // kitchen34 mode only — the Story 1-6 engine emits its own round_end from endRound() in story mode.
    this.playSoundCue('round_end');
    this.audioBus.stopAllLoops();
    this.audioBus.stopAllPatterns();
    this.kitchenMusicUrgent = false;
    this.audioBus.setMusic(null, { fadeSec: 0.8 });
    this.audioBus.playEvent(summary.score > 0 ? 'result.success' : 'result.failure', {
      entityId: 'result'
    });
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

    this.showRoundEndOverlay({
      score: summary.score,
      deliveredCount: summary.deliveredCount,
      expiredOrderCount: summary.expiredOrderCount,
      isTestScore: summary.isTestScore,
      // Result screen only: DEV star rule (UNMEASURED). recordResult above keeps stars null /
      // completed false so saved progress never stores placeholder stars as real results.
      stars: computeStory16DevStars(summary.deliveredCount, summary.expiredOrderCount)
    });
  }

  private showStoryRoundEnd(): void {
    if (this.kitchen34ModeActive || this.engine.getPhase() !== 'ENDED') return;
    const summary = this.engine.getRoundSummary();
    // Compared once per round end (handleStoryRoundEnd); a re-show reuses it instead of re-comparing.
    const record = this.storyRoundEndRecord;
    const stars = computeStory16DevStars(summary.deliveredCount, summary.expiredOrderCount);
    this.showRoundEndOverlay({
      score: summary.score,
      deliveredCount: summary.deliveredCount,
      expiredOrderCount: summary.expiredOrderCount,
      isTestScore: summary.isTestScore,
      // Result screen only: DEV star rule (UNMEASURED). The saved record keeps stars null /
      // completed false so placeholder stars never become stored campaign results.
      stars,
      bestScore: record?.bestScore ?? null,
      isNewRecord: record?.isNewRecord ?? false
    });
    if (this.resultStarTimer !== null) clearTimeout(this.resultStarTimer);
    if (stars > 0) {
      this.resultStarTimer = setTimeout(() => {
        this.resultStarTimer = null;
        if (!this.disposed) this.audioBus.playEvent('result.star', { entityId: 'result' });
      }, 220);
    }
  }

  /** Retry: current rule module's initial setup, balloon READY, chef_1 selected, empty hands. */
  public retryStoryRound(): void {
    if (this.resultStarTimer !== null) {
      clearTimeout(this.resultStarTimer);
      this.resultStarTimer = null;
    }
    this.audioBus.stopAllLoops();
    this.audioBus.stopAllPatterns();
    this.roundEndOverlay?.hide();
    this.handledRoundEndSeq = 0;
    this.engine.restartRound();
    this.clearAllInput();
    this.resetChefDashes();
    // The retried round starts with no time carried over from the result screen.
    this.resumeGuardFrames = 1;
    if (!this.kitchen34ModeActive) {
      this.syncStoryChefSelection();
      // Always rebuild the balloon stage (even if the round ended there) so one-shot stage FX
      // (storm fire, crash landing) can fire again in the new round.
      this.activeLayoutStage = null;
      this.applyActiveStageLayout(true);
      this.settleStoryChefs(true);
      this.sceneBuilder.syncOtherChefHeldVisuals([]);
    }
    this.syncHudNow();
  }

  /**
   * Story chefs at round end / retry: work clips stopped, standing still, idle (or carry) pose.
   * `emptyHands` = after a retry the engine has already emptied every hand.
   */
  private settleStoryChefs(emptyHands: boolean): void {
    this.lastChopStationId = null;
    this.lastChopItemId = null;
    for (const slot of this.chefSlots) {
      slot.actions.knife?.stop();
      slot.actions.wash?.stop();
      slot.actions.extinguish?.stop();
      slot.actions.mixStir?.stop();
      slot.actions.plateStack?.stop();
      slot.transform.speedUnitsPerSec = 0;
      slot.transform.isMoving = false;
      const carrying = !emptyHands && this.engine.getHeldItemFor(slot.actorId) !== null;
      slot.visual.setLocomotion(false, carrying, 1.0, true);
    }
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
    // Co-op: both chefs move every frame, so bodies are separated pairwise after movement instead.
    if (this.localCoopRouter && !this.kitchen34ModeActive) return [];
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
    // Chefs already standing (the active one first, then each chef placed in slot order).
    const placed: ActorTransformXZ[] = [this.chefTransform];
    const valid = (x: number, z: number, self?: ActorTransformXZ): boolean =>
      x >= layout.boundsMinXZ[0] + r &&
      x <= layout.boundsMaxXZ[0] - r &&
      z >= layout.boundsMinXZ[1] + r &&
      z <= layout.boundsMaxXZ[1] - r &&
      placed.every((other) => other === self || Math.hypot(x - other.x, z - other.z) >= 0.75) &&
      !layout.colliders.some(
        (c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r
      );
    const offsets: readonly (readonly [number, number])[] = [
      [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [1.2, 0.8], [-1.2, 0.8], [1.2, -0.8], [-1.2, -0.8], [1.8, 0], [-1.8, 0]
    ];
    for (const slot of this.chefSlots) {
      if (slot.transform === this.chefTransform) continue;
      if (forceNearActive || !valid(slot.transform.x, slot.transform.z, slot.transform)) {
        // Deterministic bounded search (development spawn: original 3–4 player spots unmeasured).
        const spot =
          offsets.find(([dx, dz]) => valid(this.chefTransform.x + dx, this.chefTransform.z + dz)) ??
          COOP_SPAWN_RING.find(([dx, dz]) => valid(this.chefTransform.x + dx, this.chefTransform.z + dz));
        slot.transform.x = this.chefTransform.x + (spot?.[0] ?? 0.9);
        slot.transform.z = this.chefTransform.z + (spot?.[1] ?? 0);
        slot.transform.yawRad = this.chefTransform.yawRad;
      }
      placed.push(slot.transform);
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
    this.applyCourseFloorHeights();
    this.syncKitchenChefFallVisuals();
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
      const fall = this.getKitchenChefFallState(slot.actorId);
      const y = fall
        ? fall.pose.y
        : this.kitchen34Controller?.hasCourseElevation()
          ? this.kitchen34Controller.getCourseFloorHeightFor(slot.actorId, slot.transform.x, slot.transform.z)
          : 0;
      slot.instance.actorRoot.visible = fall ? fall.visible : true;
      slot.instance.actorRoot.position.set(slot.transform.x, y, slot.transform.z);
      slot.instance.actorRoot.rotation.set(0, slot.transform.yawRad, 0);
      slot.visual.stepAndEvaluateEvents(dtSec, () => {});
      slot.visual.secondaryMotion.update(0, slot.transform.yawRad, dtSec);
    }
  }

  /** Kitchen exit: chef_1 drives Story 1-6 again; the other chef is hidden. */
  private leaveKitchenChefs(): void {
    this.restoreAllChefFallVisuals();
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
        // Same page sound bus / mute state as Story 1-6 (course switches reuse this controller).
        this.kitchen34Controller.setCueListener((cue) => this.playSoundCue(cue));
        this.kitchen34Controller.setAudioEventListener((event) =>
          this.handleStory16AudioEvent(event as Story16AudioEvent)
        );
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
    // Any start route (HUD READY button, gamepad, external event) also closes the first-run guide.
    if (this.hudOverlay?.isFirstRunGuideVisible()) this.dismissFirstRunGuide();
    const started = this.engine.startCountdown(triggerSource);
    this.syncHudNow();
    if (started) {
      this.audioBus.playEvent('order.new', { entityId: 'orders' });
      this.audioBus.setMusicUrgent(false);
      this.audioBus.setMusic('music.kitchen.normal', { fadeSec: 0.8 });
    }
    return started;
  }

  /** QA helper (`?timeLeft=<sec>`): starts the round and sets remaining seconds for timer-effect checks. */
  public setRemainingTimeForQa(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    if (this.kitchen34ModeActive) {
      this.startKitchenCampaignRound();
      this.kitchenCampaignRound?.setRemainingSecondsForQa(seconds);
    } else {
      this.startCountdown('url_time_left_qa');
      this.engine.setRemainingSecondsForQa(seconds);
    }
    this.syncHudNow();
  }

  /**
   * Manual stage change (1–4 keys, HUD, `?stage=`, external event). A finished round stays frozen
   * under its result screen. A forward jump passes through every stage in between in the original
   * order, so the round's automatic schedule never later pulls the stage back to a skipped earlier
   * one (the engine only re-fires stages it has not entered yet).
   */
  public transitionStage(nextStage: Story16StageId, eventSource = 'api_call'): void {
    if (this.engine.getPhase() === 'ENDED') return;
    const from = STORY16_STAGE_SEQUENCE.indexOf(this.engine.getStage());
    const to = STORY16_STAGE_SEQUENCE.indexOf(nextStage);
    if (to < 0) return;
    if (from >= 0 && to > from + 1) {
      for (let i = from + 1; i < to; i += 1) {
        this.engine.transitionToStage(STORY16_STAGE_SEQUENCE[i], { eventSource });
      }
    }
    this.engine.transitionToStage(nextStage, { eventSource });
    this.applyActiveStageLayout(false);
    this.syncHudNow();
  }

  private applyActiveStageLayout(resetSpawn: boolean): void {
    // Camera bounds for story-1-6 mode: derived from the active stage layout bounds.
    // Kitchen34 mode uses its own bounds; story-1-6 mode uses config bounds.
    if (!this.kitchen34ModeActive) {
      const layout = this.engine.getActiveLayout();
      const stageBounds = this.getStory16StageCameraBounds(layout);
      this.cameraRig?.setWorldBounds(stageBounds);
    } else {
      this.cameraRig?.setWorldBounds(null);
    }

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

  /** Convert Story16StageLayout bounds to CameraWorldBounds for the camera rig.
   *  The layout's minX/minZ are in the plane; Y extends from floor (0) to eye level (~1.6u).
   */
  private getStory16StageCameraBounds(layout: Story16StageLayout): CameraWorldBounds {
    return {
      minX: layout.boundsMinXZ[0],
      maxX: layout.boundsMaxXZ[0],
      minY: 0,
      maxY: 1.6,
      minZ: layout.boundsMinXZ[1],
      maxZ: layout.boundsMaxXZ[1]
    };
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
      // Co-op: act with this chef's own hand/target without changing the controller's active chef.
      const coopPort = this.coopActionActorId ? getKitchenCoopPort(this.kitchen34Controller) : null;
      const kRes = coopPort && this.coopActionActorId
        ? coopPort.interactAtFor(
            this.coopActionActorId,
            this.chefTransform.x,
            this.chefTransform.z,
            this.chefTransform.yawRad
          )
        : this.kitchen34Controller.interactAt(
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
        if (
          nearestK &&
          kRes.action !== 'pickup_mobile_supply' &&
          kRes.action !== 'backpack_take'
        ) {
          this.faceStation(nearestK.position);
        }
        if (
          kRes.action === 'pickup_crate' ||
          kRes.action === 'pickup_station' ||
          kRes.action === 'pickup_floor' ||
          kRes.action === 'pickup_mobile_supply' ||
          kRes.action === 'backpack_take' ||
          kRes.action === 'bellows_pick_up' ||
          kRes.action === 'wood_pick' ||
          kRes.action === 'extinguisher_pick_up'
        ) {
          this.chefVisual?.playAction('pickup', 0.06);
        } else {
          this.chefVisual?.playAction('putdown', 0.06);
        }
        if (kRes.action === 'served') {
          this.cameraRig.addTrauma(0.18);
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

    const res = this.coopActionActorId
      ? this.engine.interactAtPositionAs(
          this.coopActionActorId,
          this.chefTransform.x,
          this.chefTransform.z,
          this.chefTransform.yawRad
        )
      : this.engine.interactAtPosition(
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
      const coopPort = this.coopActionActorId ? getKitchenCoopPort(this.kitchen34Controller) : null;
      const kWork = coopPort && this.coopActionActorId
        ? coopPort.workAtFor(
            this.coopActionActorId,
            this.chefTransform.x,
            this.chefTransform.z,
            this.chefTransform.yawRad
          )
        : this.kitchen34Controller.workAt(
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
        this.syncKitchenKnifeVisual(false);
      } else if (kWork.ok && (nearestK || kWork.actionKind === 'extinguish')) {
        if (nearestK) {
          this.faceStation(nearestK.workPoint);
        }
        if (kWork.actionKind === 'wash') {
          this.washWorkAction?.reset().setEffectiveWeight(1).play();
          this.chefVisual?.playAction('chop', 0.05);
          this.syncKitchenKnifeVisual(false);
        } else if (kWork.actionKind === 'extinguish') {
          this.extinguishWorkAction?.reset().setEffectiveWeight(1).play();
          this.cameraRig.addTrauma(0.22);
          this.syncKitchenKnifeVisual(false);
        } else {
          this.knifeWorkAction?.reset().setEffectiveWeight(1).play();
          this.chefVisual?.playAction('chop', 0.05);
          // Reuse the 1-6 knife model for the shared kitchen's chopping motion.
          this.syncKitchenKnifeVisual(true);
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

    const res = this.coopActionActorId
      ? this.engine.chopAtPositionAs(
          this.coopActionActorId,
          this.chefTransform.x,
          this.chefTransform.z,
          this.chefTransform.yawRad
        )
      : this.engine.chopAtPosition(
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
    // SceneHost hands over the raw rAF gap. A throttled / backgrounded tab, a rotation relayout or
    // a long stall must never jump the round clock or teleport chefs: cap every simulated step.
    rawDtSec = Number.isFinite(rawDtSec) ? Math.min(Math.max(0, rawDtSec), STORY16_MAX_FRAME_DT_SEC) : 0;
    if (this.paused && this.guideReplayFromPause) {
      // Guide re-opened from pause: still paused (nothing simulates). P / Esc / gamepad confirm,
      // cancel or start close it and resume play; every other input is dropped.
      const replayKeyCmds = this.keyboard?.drainCommands() ?? [];
      const replayTouchCmds = this.touchPad?.drainCommands() ?? [];
      this.gamepad?.poll();
      const replayPadCmds = this.gamepad?.drainCommands() ?? [];
      this.clearAllInput();
      const replayCmds = [...replayKeyCmds, ...replayTouchCmds, ...replayPadCmds];
      if (
        replayCmds.includes('toggle_pause') ||
        replayCmds.includes('cancel_action') ||
        replayPadCmds.includes('interact_pickup_putdown')
      ) {
        this.resumeGame();
      }
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }
    if (this.hudOverlay?.isFirstRunGuideVisible()) {
      if (this.kitchen34ModeActive) {
        // The guide belongs to the Story READY screen only.
        this.hudOverlay.hideFirstRunGuide();
      } else if (!this.paused) {
        // Guide open: nothing simulates and no input leaks into play (keys / stick / touch dropped
        // every frame); a gamepad confirm starts like the "시작" button.
        this.keyboard?.drainCommands();
        this.touchPad?.drainCommands();
        this.gamepad?.poll();
        const guidePadCmds = this.gamepad?.drainCommands() ?? [];
        this.clearAllInput();
        if (guidePadCmds.includes('interact_pickup_putdown') || guidePadCmds.includes('toggle_pause')) {
          this.startFromFirstRunGuide('guide_gamepad');
        } else if (guidePadCmds.includes('cancel_action')) {
          this.dismissFirstRunGuide();
        }
        this.cameraRig.update();
        this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
        return;
      }
    }
    const coopRouter = this.localCoopRouter;
    if (coopRouter && !this.kitchen34ModeActive) {
      this.tickCoopStoryFrame(rawDtSec, coopRouter);
      return;
    }
    if (coopRouter) {
      const coopController = this.kitchen34Controller;
      const coopPort = getKitchenCoopPort(coopController);
      if (coopController && coopPort) {
        this.tickCoopKitchenFrame(rawDtSec, coopRouter, coopController, coopPort);
        return;
      }
      // Until the controller exposes the approved per-actor API, kitchen courses stay single-player.
      this.localCoopJoinOverlay?.render(coopRouter.getSlotStatus(), '주방 코스는 아직 1인 조작');
    }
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
    if (this.lastPadThrowEnabled !== throwEnabled) {
      this.lastPadThrowEnabled = throwEnabled;
      // Showing/hiding the throw button changes the touch cluster's height; without a
      // re-measure the HUD score/timer cards keep the stale lift and overlap the pad.
      this.syncHudDeviceState();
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
    const keyboardStartStartsStory =
      !this.kitchen34ModeActive &&
      storyPhaseAtFrameStart === 'READY' &&
      keyboardCmds.includes('interact_pickup_putdown');
    if (keyboardStartStartsStory) this.startCountdown('keyboard_space_start');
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
    // Story gameplay input only while the round clock runs: READY? waits for the start signal
    // (no prep before the timer, same as the kitchen rounds) and a finished round waits for retry.
    // P (pause) and the start signal itself are still read from `drainedCmds` / the key handler.
    const storyInputLocked = storyPhaseAtFrameStart !== null && storyPhaseAtFrameStart !== 'PLAYING';
    const pendingCmds = storyInputLocked ? [] : drainedCmds;
    const [kbdX, kbdY] = this.keyboard ? this.keyboard.getMoveAxes() : [0, 0];
    const [padX, padY] = this.touchPad ? this.touchPad.getMoveAxes() : [0, 0];
    const [gamepadX, gamepadY] = this.gamepad ? this.gamepad.getMoveAxes() : [0, 0];
    const rawMoveX = storyInputLocked ? 0 : kbdX + padX + gamepadX;
    const rawMoveY = storyInputLocked ? 0 : kbdY + padY + gamepadY;
    const rawMag = Math.hypot(rawMoveX, rawMoveY);
    const moveX = rawMag > 1 ? rawMoveX / rawMag : rawMoveX;
    const moveY = rawMag > 1 ? rawMoveY / rawMag : rawMoveY;
    let cancelWorkInput = false;
    let dashRequested = false;
    let chefSwitched = false;
    const currentActiveKitchenActorId = (): string | null =>
      this.chefSlots.find((slot) => slot.transform === this.chefTransform)?.actorId ?? null;
    for (const cmd of pendingCmds) {
      const cmdActorId = currentActiveKitchenActorId();
      const cmdCanInteract = !this.kitchen34ModeActive || !cmdActorId || this.canKitchenChefInteract(cmdActorId);
      if (cmd === 'interact_pickup_putdown') {
        if (cmdCanInteract) this.executeInteract();
      } else if (cmd === 'chop') {
        if (cmdCanInteract) this.executeChop();
      } else if (cmd === 'switch_chef') {
        this.switchActiveChef();
        chefSwitched = true;
      } else if (cmd === 'cancel_action') {
        cancelWorkInput = true;
      } else if (cmd === 'dash') {
        dashRequested = true;
      } else if (cmd === 'throw' && throwEnabled) {
        if (cmdCanInteract) this.executeAnyThrow();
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
    const postCmdActorId = currentActiveKitchenActorId();
    const activeCanMove = !this.kitchen34ModeActive || !postCmdActorId || this.canKitchenChefMove(postCmdActorId);
    const activeCanInteract =
      !this.kitchen34ModeActive || !postCmdActorId || this.canKitchenChefInteract(postCmdActorId);
    if (cancelWorkInput || !activeCanMove) {
      if (cancelWorkInput) {
        this.cancelChefDashes();
        this.knifeWorkAction?.stop();
        this.washWorkAction?.stop();
        this.extinguishWorkAction?.stop();
        this.mixStirWorkAction?.stop();
        this.plateStackWorkAction?.stop();
      }
      else if (postCmdActorId) this.getChefDashState(postCmdActorId).cancel();
      dashRequested = false;
    }
    const dashAllowed = this.kitchen34ModeActive
      ? campaignPhaseAtFrameStart === null || campaignPhaseAtFrameStart === 'PLAYING'
      : storyPhaseAtFrameStart === 'PLAYING';
    if (dashRequested && !chefSwitched && dashAllowed && activeCanMove) {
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
    if (cancelWorkInput || !activeCanInteract) {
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
    const activeChefId =
      activeChefSlot?.actorId ?? this.kitchen34Controller?.getActiveActorId() ?? 'chef_1';
    const activeDashFrame = activeChefSlot
      ? chefDashFrames.get(activeChefSlot.actorId)
      : undefined;
    const courseLayoutController = this.isCourseLayoutCourseActive()
      ? this.kitchen34Controller
      : null;
    const isCourseWalkable = courseLayoutController
      ? (x: number, z: number) => courseLayoutController.isCoursePositionWalkableFor(activeChefId, x, z)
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

      if (!this.chefVisual.isPlayingOneShotAction() && activeCanMove) {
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
        if (courseLayoutController) {
          const [resolvedX, resolvedZ] = courseLayoutController.resolveCourseMovementForActor(
            activeChefId,
            previousX,
            previousZ,
            this.chefTransform.x,
            this.chefTransform.z
          );
          this.chefTransform.x = resolvedX;
          this.chefTransform.z = resolvedZ;
          if (!courseLayoutController.isCoursePositionWalkableFor(activeChefId, resolvedX, resolvedZ)) {
            this.chefTransform.x = previousX;
            this.chefTransform.z = previousZ;
            this.chefTransform.speedUnitsPerSec = 0;
            this.chefTransform.isMoving = false;
          }
        }
        if (dashMoving) {
          const movedDistance = Math.hypot(
            this.chefTransform.x - previousX,
            this.chefTransform.z - previousZ
          );
          this.chefTransform.speedUnitsPerSec = simulationDt > 0 ? movedDistance / simulationDt : 0;
          this.chefTransform.isMoving = movedDistance > 1e-4;
        }
        const soloFloorY = courseLayoutController?.hasCourseElevation()
          ? courseLayoutController.getCourseFloorHeightFor(activeChefId, this.chefTransform.x, this.chefTransform.z)
          : 0;
        this.chefInstance.actorRoot.position.set(this.chefTransform.x, soloFloorY, this.chefTransform.z);
        this.chefInstance.actorRoot.rotation.set(0, this.chefTransform.yawRad, 0);
        const baseSpeed = isCarrying ? 3.3 : 3.8;
        const speedRatio = Number.isFinite(this.chefTransform.speedUnitsPerSec)
          ? this.chefTransform.speedUnitsPerSec / baseSpeed
          : 0;
        this.chefVisual.setLocomotion(this.chefTransform.isMoving, isCarrying, speedRatio);
        this.updateFootsteps(
          activeChefId,
          previousX,
          previousZ,
          this.chefTransform.x,
          this.chefTransform.z,
          dashMoving
        );
      } else {
        this.chefTransform.speedUnitsPerSec = 0;
        this.chefTransform.isMoving = false;
        this.footstepDistanceByActor.delete(activeChefId);
        if (!activeCanMove) this.chefVisual.setLocomotion(false, isCarrying, 1.0);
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
      // The reused 1-6 knife is visible only while the one-shot chop clip is running.
      this.syncKitchenKnifeVisual(this.knifeWorkAction?.isRunning() ?? false);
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
      this.applyCourseFloorHeights();
      this.syncKitchenChefFallVisuals();
      this.handleKitchenCampaignRoundEnd();
      this.syncKitchenCampaignMusicUrgency();
      this.refreshKitchenMovementAfterTick();
      this.chefSelectionMarker?.update(simulationDt);
      this.scene.updateMatrixWorld(true);
      this.fxSystem?.update(simulationDt);
      this.kitchenPresentationFx?.update(simulationDt);
      this.cameraRig.update(simulationDt);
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
    this.cameraRig.update(simulationDt);
    this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
    this.hudOverlay?.render(snap, nearest);
    this.fubukiPanel?.render(false, null);
  }

  /** Drops keyboard focus from a clicked HUD button so Space/Enter go back to play. */
  private releaseHudButtonFocus(): void {
    if (typeof document === 'undefined') return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest('#story16-hud-root')) active.blur();
  }

  private syncHudDeviceState(): void {
    const forceTouch = this.touchPad?.isForceVisible() ?? false;
    // Lift the HUD score/timer cards above the touch pad whenever the pad is shown (coarse-pointer
    // phones in landscape too), using its measured height (safe-area included); 185 is the fallback
    // before layout.
    const padShown = this.touchPad?.isShown() ?? false;
    const padReserved = padShown ? this.touchPad?.getReservedBottomPx() ?? 0 : 0;
    const touchSafeBottom =
      padShown || forceTouch || this.isPortraitViewport ? Math.max(14, padReserved > 0 ? padReserved : 185) : 14;
    this.hudOverlay?.setTouchSafeBottomMargin(touchSafeBottom);
    // The kitchen34 campaign HUD needs the same lift; it previously kept its cards at
    // bottom:14px under the pad, which is the overlap players hit in kitchen courses.
    this.kitchenCampaignHud?.setTouchSafeBottomMargin(touchSafeBottom);
    // Portrait camera framing reserves the pad's measured height, not the fixed 26%
    // guess (too small on shorter phones, so the pad band hid the kitchen's bottom rows).
    this.cameraRig?.setPortraitReservedBottomPx(padShown ? padReserved : 0);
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

  /**
   * Runs `fn` as `actorId`: the app's active-chef fields (model, visual, pose, work clips) point at
   * that chef only for the call, and Story engine actions use that chef's hand. No engine/controller
   * selection, scene reparenting or marker change happens, so the other chef's work is untouched.
   */
  private withChefContext(actorId: string, fn: () => void): void {
    const slot = this.chefSlots.find((s) => s.actorId === actorId);
    if (!slot) return;
    const saved = {
      instance: this.chefInstance,
      visual: this.chefVisual,
      transform: this.chefTransform,
      knife: this.knifeWorkAction,
      wash: this.washWorkAction,
      extinguish: this.extinguishWorkAction,
      mixStir: this.mixStirWorkAction,
      plateStack: this.plateStackWorkAction,
      actionActor: this.coopActionActorId
    };
    this.chefInstance = slot.instance;
    this.chefVisual = slot.visual;
    this.chefTransform = slot.transform;
    this.knifeWorkAction = slot.actions.knife;
    this.washWorkAction = slot.actions.wash;
    this.extinguishWorkAction = slot.actions.extinguish;
    this.mixStirWorkAction = slot.actions.mixStir;
    this.plateStackWorkAction = slot.actions.plateStack;
    this.coopActionActorId = actorId;
    try {
      fn();
    } finally {
      this.chefInstance = saved.instance;
      this.chefVisual = saved.visual;
      this.chefTransform = saved.transform;
      this.knifeWorkAction = saved.knife;
      this.washWorkAction = saved.wash;
      this.extinguishWorkAction = saved.extinguish;
      this.mixStirWorkAction = saved.mixStir;
      this.plateStackWorkAction = saved.plateStack;
      this.coopActionActorId = saved.actionActor;
    }
  }

  /** One chef's walk/dash/animation step for this frame (same rules as the solo body step). */
  private stepChefBodyInContext(
    moveX: number,
    moveY: number,
    dashFrame: ChefDashFrame | undefined,
    simulationDt: number,
    isCarrying: boolean,
    isWalkable?: (x: number, z: number) => boolean,
    canMove = true
  ): void {
    const visual = this.chefVisual;
    const instance = this.chefInstance;
    if (!visual || !instance || simulationDt <= 0) return;
    const dashMoving = canMove && (dashFrame?.dashSeconds ?? 0) > 0;
    if (canMove && visual.getCurrentClip() === 'chop' && (Math.hypot(moveX, moveY) > 0.15 || dashMoving)) {
      this.knifeWorkAction?.stop();
      this.washWorkAction?.stop();
      this.extinguishWorkAction?.stop();
      this.mixStirWorkAction?.stop();
      this.plateStackWorkAction?.stop();
      visual.setLocomotion(true, isCarrying, 1.0, true);
    }
    if (!visual.isPlayingOneShotAction() && canMove) {
      const previousX = this.chefTransform.x;
      const previousZ = this.chefTransform.z;
      const cameraYawRad = this.cameraRig.getYawRad();
      if (dashFrame && dashFrame.dashSeconds > 0) {
        const sinYaw = Math.sin(cameraYawRad);
        const cosYaw = Math.cos(cameraYawRad);
        const dashScreenX = cosYaw * dashFrame.worldDirectionX - sinYaw * dashFrame.worldDirectionZ;
        const dashScreenY = -sinYaw * dashFrame.worldDirectionX - cosYaw * dashFrame.worldDirectionZ;
        this.movementController.step(
          this.chefTransform, dashScreenX, dashScreenY, cameraYawRad, isCarrying,
          dashFrame.dashSeconds, dashFrame.speedMultiplier, isWalkable
        );
      }
      if (dashFrame && dashFrame.walkSeconds > 0) {
        this.movementController.step(
          this.chefTransform, moveX, moveY, cameraYawRad, isCarrying, dashFrame.walkSeconds, 1, isWalkable
        );
      } else if (!dashFrame) {
        this.movementController.step(
          this.chefTransform, moveX, moveY, cameraYawRad, isCarrying, simulationDt, 1, isWalkable
        );
      }
      const courseController = this.isCourseLayoutCourseActive() ? this.kitchen34Controller : null;
      const activeSlotActorId = this.chefSlots.find((s) => s.transform === this.chefTransform)?.actorId ?? null;
      if (courseController && activeSlotActorId) {
        const [resolvedX, resolvedZ] = courseController.resolveCourseMovementForActor(
          activeSlotActorId,
          previousX,
          previousZ,
          this.chefTransform.x,
          this.chefTransform.z
        );
        this.chefTransform.x = resolvedX;
        this.chefTransform.z = resolvedZ;
      }
      if (isWalkable && !isWalkable(this.chefTransform.x, this.chefTransform.z)) {
        this.chefTransform.x = previousX;
        this.chefTransform.z = previousZ;
        this.chefTransform.speedUnitsPerSec = 0;
        this.chefTransform.isMoving = false;
      }
      if (dashMoving) {
        const moved = Math.hypot(this.chefTransform.x - previousX, this.chefTransform.z - previousZ);
        this.chefTransform.speedUnitsPerSec = simulationDt > 0 ? moved / simulationDt : 0;
        this.chefTransform.isMoving = moved > 1e-4;
      }
      const coopFloorY =
        courseController?.hasCourseElevation() && activeSlotActorId
          ? courseController.getCourseFloorHeightFor(activeSlotActorId, this.chefTransform.x, this.chefTransform.z)
          : 0;
      instance.actorRoot.position.set(this.chefTransform.x, coopFloorY, this.chefTransform.z);
      instance.actorRoot.rotation.set(0, this.chefTransform.yawRad, 0);
      const baseSpeed = isCarrying ? 3.3 : 3.8;
      const speedRatio = Number.isFinite(this.chefTransform.speedUnitsPerSec)
        ? this.chefTransform.speedUnitsPerSec / baseSpeed
        : 0;
      visual.setLocomotion(this.chefTransform.isMoving, isCarrying, speedRatio);
    } else {
      this.chefTransform.speedUnitsPerSec = 0;
      this.chefTransform.isMoving = false;
      if (!canMove) visual.setLocomotion(false, isCarrying, 1.0);
    }
    // Animation events (chop impacts etc.) fire while this chef's context is active.
    visual.stepAndEvaluateEvents(simulationDt, (ev) => this.handleChefEvent(ev));
    visual.secondaryMotion.update(this.chefTransform.speedUnitsPerSec, this.chefTransform.yawRad, simulationDt);
  }

  /** Same-frame body collision between visible chefs (excludes falling/hidden actors; recovering stays pinned). */
  private separateCoopChefs(): void {
    const minDistance = 0.56;
    const courseCtrl = this.isCourseLayoutCourseActive() ? this.kitchen34Controller : null;
    const resolvePush = (actorId: string, t: ActorTransformXZ, prevX: number, prevZ: number): void => {
      this.movementController.resolveCollisions(t);
      if (!courseCtrl) return;
      const [rx, rz] = courseCtrl.resolveCourseMovementForActor(actorId, prevX, prevZ, t.x, t.z);
      t.x = rx;
      t.z = rz;
      if (!courseCtrl.isCoursePositionWalkableFor(actorId, t.x, t.z)) {
        t.x = prevX;
        t.z = prevZ;
      }
    };
    for (let i = 0; i < this.chefSlots.length; i += 1) {
      const slotA = this.chefSlots[i];
      if (this.isKitchenChefCollisionExcluded(slotA.actorId)) continue;
      for (let j = i + 1; j < this.chefSlots.length; j += 1) {
        const slotB = this.chefSlots[j];
        if (this.isKitchenChefCollisionExcluded(slotB.actorId)) continue;
        if (courseCtrl && !courseCtrl.areActorsInSameCourseRegion(slotA.actorId, slotB.actorId)) {
          continue;
        }
        const aMovable = this.canKitchenChefMove(slotA.actorId);
        const bMovable = this.canKitchenChefMove(slotB.actorId);
        if (!aMovable && !bMovable) continue;
        const a = slotA.transform;
        const b = slotB.transform;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= minDistance) continue;
        if (dist < 1e-4) {
          dx = 1;
          dz = 0;
          dist = 1;
        }
        const overlap = minDistance - Math.min(dist, minDistance);
        if (aMovable && bMovable) {
          const prevAX = a.x;
          const prevAZ = a.z;
          const prevBX = b.x;
          const prevBZ = b.z;
          const half = overlap * 0.5;
          a.x -= (dx / dist) * half;
          a.z -= (dz / dist) * half;
          b.x += (dx / dist) * half;
          b.z += (dz / dist) * half;
          resolvePush(slotA.actorId, a, prevAX, prevAZ);
          resolvePush(slotB.actorId, b, prevBX, prevBZ);
        } else if (aMovable) {
          const prevAX = a.x;
          const prevAZ = a.z;
          a.x -= (dx / dist) * overlap;
          a.z -= (dz / dist) * overlap;
          resolvePush(slotA.actorId, a, prevAX, prevAZ);
        } else {
          const prevBX = b.x;
          const prevBZ = b.z;
          b.x += (dx / dist) * overlap;
          b.z += (dz / dist) * overlap;
          resolvePush(slotB.actorId, b, prevBX, prevBZ);
        }
      }
    }
    for (const slot of this.chefSlots) {
      slot.instance.actorRoot.position.set(
        slot.transform.x,
        slot.instance.actorRoot.position.y,
        slot.transform.z
      );
    }
  }

  /** Kitchen co-op runs only when requested and once the controller provides the per-actor API. */
  private isKitchenCoopActive(): boolean {
    return (
      this.localCoopRouter !== null &&
      this.kitchen34ModeActive &&
      getKitchenCoopPort(this.kitchen34Controller) !== null
    );
  }

  /** Whether `actorId` holds a sim entity, the extinguisher, wood or bellows (carry pose). */
  private isKitchenActorCarrying(actorId: string, snap: Kitchen34PlaySnapshot | null): boolean {
    const controller = this.kitchen34Controller;
    if (!controller) return false;
    const runtime = controller.getSimulation().getRuntimeEntitiesSnapshot();
    const inHand =
      runtime.ingredients.some((i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId) ||
      runtime.containers.some((c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId);
    return inHand || snap?.extinguisher?.holderActorId === actorId;
  }

  /**
   * Common kitchen-course co-op frame (approved per-actor controller API). Same order as Story:
   * per-player commands in their own chef context → per-player work holds → one round advance →
   * both bodies (course walkability) → pairwise separation → one controller tick → riders/rounds.
   */
  private tickCoopKitchenFrame(
    rawDtSec: number,
    router: LocalCoopInputRouter,
    controller: Kitchen34PlayController,
    port: Kitchen34CoopControllerPort
  ): void {
    this.qualityManager.recordFrameMs(rawDtSec * 1000);
    this.gamepad?.poll();
    const menuPadCmds = this.gamepad?.drainCommands() ?? [];
    router.poll();
    const frame = router.takeFrame();
    const unsupportedSeats = router.slots.filter(
      (slot) => !isKitchenActorSupported(controller, COOP_SLOT_ACTOR[slot])
    );
    this.localCoopJoinOverlay?.render(
      router.getSlotStatus(),
      unsupportedSeats.length > 0 ? `${unsupportedSeats.join('·')} 주방 조작 준비 중` : null
    );
    if (!this.localCoopMovementPrepared) {
      this.localCoopMovementPrepared = true;
      if (this.chefSlots.find((s) => s.visual === this.chefVisual)?.actorId !== 'chef_1') {
        this.activateChefSlot('chef_1');
      }
      this.applyKitchen34Movement();
      router.neutralizeAll();
    }

    if (this.throwTutorialOverlay?.isVisible()) {
      if (menuPadCmds.includes('cancel_action')) this.throwTutorialOverlay.cancel();
      else if (menuPadCmds.includes('interact_pickup_putdown')) this.throwTutorialOverlay.start();
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }
    if (this.paused) {
      this.updatePausedGamepadMenuSelection();
      if (frame.pauseRequested || menuPadCmds.includes('cancel_action')) this.resumeGame();
      else if (menuPadCmds.includes('interact_pickup_putdown')) this.pauseOverlay?.activateSelection();
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }

    const roundPhase = this.kitchenCampaignRound?.getSnapshot().phase ?? null;
    let frameDt = rawDtSec;
    if (this.resumeGuardFrames > 0) {
      this.resumeGuardFrames -= 1;
      frameDt = 0;
    }
    if (this.roundEndOverlay?.isVisible() && roundPhase === 'ENDED') {
      this.updateRoundEndGamepadSelection();
      if (frame.pauseFromGamepad) {
        this.resumeGuardFrames = 1;
        this.retryCurrentRound();
        return;
      }
      if (menuPadCmds.includes('cancel_action')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateMenu();
        return;
      }
      if (menuPadCmds.includes('interact_pickup_putdown')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateSelection();
        return;
      }
      this.renderKitchenFrameWithoutSimulation();
      return;
    }
    const scaledDt = this.clock.tickLive(frameDt);
    if (roundPhase === 'READY' || roundPhase === 'ENDED') {
      // Before/after a round only Start matters; gameplay input is discarded.
      this.kitchenCampaignRound?.advance(scaledDt);
      if (roundPhase === 'READY' && frame.pauseRequested) this.startKitchenCampaignRound();
      else if (roundPhase === 'ENDED' && frame.pauseFromGamepad) this.resetKitchenCourseRound(true, true);
      this.renderKitchenFrameWithoutSimulation();
      return;
    }
    if (frame.pauseRequested) {
      this.pauseGame('일시정지했습니다.');
      if (this.paused) {
        this.cameraRig.update();
        this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
        return;
      }
    }

    const throwEnabled = this.isKitchenThrowEnabled();
    const cameraYawRad = this.cameraRig.getYawRad();
    // Seats whose chef the kitchen controller does not run yet stay still (no ghost actions).
    const players = frame.players
      .map((input) => ({ input, actorId: COOP_SLOT_ACTOR[input.slot] }))
      .filter(({ actorId }) => isKitchenActorSupported(controller, actorId));
    const dashAllowed = roundPhase === null || roundPhase === 'PLAYING';

    // 1. Discrete actions, each in its own chef context (deterministic P1 → P2 order).
    for (const { input, actorId } of players) {
      if (!input.connected || input.commands.length === 0) continue;
      const canInteract = this.canKitchenChefInteract(actorId);
      const canMove = this.canKitchenChefMove(actorId);
      this.withChefContext(actorId, () => {
        let cancel = false;
        let dash = false;
        for (const cmd of input.commands) {
          if (cmd === 'interact_pickup_putdown' && canInteract) this.executeInteract();
          else if (cmd === 'chop' && canInteract) this.executeChop();
          else if (cmd === 'throw' && throwEnabled && canInteract) this.executeKitchenThrow();
          else if (cmd === 'cancel_action') cancel = true;
          else if (cmd === 'dash') dash = true;
        }
        if (cancel || !canMove) this.getChefDashState(actorId).cancel();
        else if (dash && dashAllowed && canMove) this.startActiveChefDash(input.moveX, input.moveY, cameraYawRad);
      });
    }
    // 2. Each player's own work hold (never merged across players; a dropped pad releases only its own).
    for (const { input, actorId } of players) {
      const canInteract = this.canKitchenChefInteract(actorId);
      port.setWorkHoldInputFor(
        actorId,
        canInteract ? input.workHold : { ...input.workHold, held: false }
      );
    }

    // 3. One round/simulation step for everyone.
    const simulationDt = this.kitchenCampaignRound ? this.kitchenCampaignRound.advance(scaledDt) : scaledDt;
    const dashFrames = this.advanceChefDashes(simulationDt);
    const preSnap = controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad);
    const isCourseLayout = this.isCourseLayoutCourseActive();
    for (const { input, actorId } of players) {
      const canMove = this.canKitchenChefMove(actorId);
      if (!canMove) this.getChefDashState(actorId).cancel();
      const walkable = isCourseLayout
        ? (x: number, z: number) => controller.isCoursePositionWalkableFor(actorId, x, z)
        : undefined;
      this.withChefContext(actorId, () =>
        this.stepChefBodyInContext(
          canMove && input.connected ? input.moveX : 0,
          canMove && input.connected ? input.moveY : 0,
          canMove ? dashFrames.get(actorId) : undefined,
          simulationDt,
          this.isKitchenActorCarrying(actorId, preSnap),
          walkable,
          canMove
        )
      );
    }
    // Chefs the controller does not run yet idle in place (animation only, no actions or movement).
    for (const slot of this.chefSlots) {
      if (players.some((player) => player.actorId === slot.actorId) || simulationDt <= 0) continue;
      slot.visual.setLocomotion(false, false, 1.0);
      slot.visual.stepAndEvaluateEvents(simulationDt, () => {});
      slot.visual.secondaryMotion.update(0, slot.transform.yawRad, simulationDt);
    }
    this.separateCoopChefs();

    // 4. Every chef pose to the controller, then a single controller tick for the frame.
    for (const slot of this.chefSlots) {
      controller.setChefPose(slot.actorId, slot.transform.x, slot.transform.z, slot.transform.yawRad);
      this.chefRoster?.setPose(slot.actorId, [slot.transform.x, 0, slot.transform.z], slot.transform.yawRad);
    }
    controller.tick(
      simulationDt,
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad,
      this.chefVisual?.getSocket('carry_socket')
    );
    const postSnap = controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad);
    // Extinguisher spray clip on whichever chef holds and sprays it.
    for (const slot of this.chefSlots) {
      const spraying =
        postSnap.extinguisher?.holderActorId === slot.actorId &&
        postSnap.extinguisher.spraying &&
        (dashFrames.get(slot.actorId)?.dashSeconds ?? 0) <= 0;
      const clip = slot.actions.extinguish;
      if (spraying) {
        if (clip && !clip.isRunning()) clip.reset().setEffectiveWeight(1).play();
      } else if (clip?.isRunning()) {
        clip.stop();
      }
    }
    this.kitchenCampaignRound?.captureSimulation(controller.getSimulation());
    this.applyPlatformRiderPoses();
    this.applyCourseFloorHeights();
    this.syncKitchenChefFallVisuals();
    this.handleKitchenCampaignRoundEnd();
    this.refreshKitchenMovementAfterTick();
    this.chefSelectionMarker?.update(simulationDt);
    this.scene.updateMatrixWorld(true);
    this.fxSystem?.update(simulationDt);
    this.kitchenPresentationFx?.update(simulationDt);
    this.cameraRig.update(simulationDt);
    this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
    const observed = controller.getSnapshot(this.chefTransform.x, this.chefTransform.z, this.chefTransform.yawRad);
    this.kitchenCampaignHud?.render(
      this.kitchenCampaignRound?.getSnapshot() ?? null,
      observed.orders,
      observed.lastActionMessage
    );
    this.fubukiPanel?.render(true, observed);
  }

  /**
   * Story 1-6 local co-op frame. Both players act in the same frame and the world advances once:
   * commands (P1 then P2, each in its own chef context) → each chef's body → pairwise separation →
   * one engine tick → observation (HUD/marker follow chef_1). READY/PAUSE/ENDED rules match solo.
   */
  private tickCoopStoryFrame(rawDtSec: number, router: LocalCoopInputRouter): void {
    this.qualityManager.recordFrameMs(rawDtSec * 1000);
    // Pad 1 still drives pause/result menu navigation (menus only; gameplay comes from the router).
    this.gamepad?.poll();
    const menuPadCmds = this.gamepad?.drainCommands() ?? [];
    router.poll();
    const frame: LocalCoopFrame = router.takeFrame();
    this.localCoopJoinOverlay?.setVisible(true);
    this.localCoopJoinOverlay?.render(router.getSlotStatus(), null);
    if (!this.localCoopMovementPrepared) {
      this.localCoopMovementPrepared = true;
      if (this.chefSlots.find((s) => s.visual === this.chefVisual)?.actorId !== 'chef_1') {
        this.activateChefSlot('chef_1');
      }
      this.rebuildStoryMovement();
      router.neutralizeAll(); // join: nothing pressed before joining carries over
    }

    if (this.paused) {
      this.updatePausedGamepadMenuSelection();
      if (frame.pauseRequested || menuPadCmds.includes('cancel_action')) {
        this.resumeGame();
      } else if (menuPadCmds.includes('interact_pickup_putdown')) {
        this.pauseOverlay?.activateSelection();
      }
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }

    const phase = this.engine.getPhase();
    let frameDt = rawDtSec;
    if (this.resumeGuardFrames > 0) {
      this.resumeGuardFrames -= 1;
      frameDt = 0;
    }
    if (this.roundEndOverlay?.isVisible() && phase === 'ENDED') {
      // Result screen: gameplay input is discarded; pad Start retries, menus use pad 1.
      this.updateRoundEndGamepadSelection();
      if (frame.pauseFromGamepad) {
        this.resumeGuardFrames = 1;
        this.retryCurrentRound();
        return;
      }
      if (menuPadCmds.includes('cancel_action')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateMenu();
        return;
      }
      if (menuPadCmds.includes('interact_pickup_putdown')) {
        this.resumeGuardFrames = 1;
        this.roundEndOverlay.activateSelection();
        return;
      }
      this.scene.updateMatrixWorld(true);
      this.cameraRig.update();
      this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
      return;
    }

    const scaledDt = this.clock.tickLive(frameDt);
    if (frame.pauseRequested) {
      if (phase === 'READY' && frame.pauseFromGamepad) {
        this.startCountdown('coop_gamepad_start');
      } else if (phase !== 'ENDED') {
        this.pauseGame('일시정지했습니다.');
        if (this.paused) {
          this.cameraRig.update();
          this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
          return;
        }
      }
    }

    // Same as solo: chefs act and move only while the round clock runs (not at READY? or after it).
    const inputLocked = phase !== 'PLAYING';
    const cameraYawRad = this.cameraRig.getYawRad();
    const players: { readonly input: LocalCoopPlayerFrame; readonly actorId: string }[] = frame.players.map(
      (input) => ({ input, actorId: COOP_SLOT_ACTOR[input.slot] })
    );

    // 1. Each player's discrete actions in their own chef context (deterministic P1 → P2 order).
    if (!inputLocked) {
      for (const { input, actorId } of players) {
        if (!input.connected || input.commands.length === 0) continue;
        this.withChefContext(actorId, () => {
          let cancel = false;
          let dash = false;
          for (const cmd of input.commands) {
            if (cmd === 'interact_pickup_putdown') this.executeInteract();
            else if (cmd === 'chop') this.executeChop();
            else if (cmd === 'cancel_action') cancel = true;
            else if (cmd === 'dash') dash = true;
          }
          if (cancel) this.getChefDashState(actorId).cancel();
          else if (dash && phase === 'PLAYING') this.startActiveChefDash(input.moveX, input.moveY, cameraYawRad);
        });
      }
    }

    // 2. Both bodies move in this same frame with their own axes (never summed).
    const simulationDt = scaledDt;
    const dashFrames = this.advanceChefDashes(simulationDt);
    for (const { input, actorId } of players) {
      const live = input.connected && !inputLocked;
      this.withChefContext(actorId, () =>
        this.stepChefBodyInContext(
          live ? input.moveX : 0,
          live ? input.moveY : 0,
          dashFrames.get(actorId),
          simulationDt,
          this.engine.getHeldItemFor(actorId) !== null
        )
      );
    }
    this.separateCoopChefs();

    // 3. One world tick for the frame (orders, cooking, clock), then observation.
    const layoutStage = this.engine.getStage();
    if (layoutStage !== this.activeLayoutStage) this.applyActiveStageLayout(false);
    this.engine.tick(simulationDt);
    this.handleStoryRoundEnd();
    this.sceneBuilder.syncOtherChefHeldVisuals(
      this.chefSlots
        .filter((slot) => slot.visual !== this.chefVisual)
        .map((slot) => ({
          actorId: slot.actorId,
          socket: slot.visual.getSocket('carry_socket'),
          item: this.engine.getHeldItemFor(slot.actorId)
        }))
    );
    this.chefSelectionMarker?.update(simulationDt);

    const snap = this.engine.getSnapshot();
    const nearest = this.engine.findNearestStation(
      this.chefTransform.x,
      this.chefTransform.z,
      this.chefTransform.yawRad
    );
    const isChopping = this.chefVisual?.getCurrentClip() === 'chop' && nearest?.kind === 'chopping_board';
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
    this.cameraRig.update(simulationDt);
    this.host?.renderer.render(this.scene, this.cameraRig.getActiveCamera());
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
    this.kitchen34Controller?.setCueListener(null);
    this.kitchen34Controller?.setAudioEventListener(null);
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
    this.stationGlbLibrary?.dispose();
    this.stationGlbLibrary = null;
    this.disposeCoopPlayerBadges();
    // Every chef slot owns its ChefVisual; chef_1's is also `chefVisual` while active.
    for (const slot of this.chefSlots) {
      if (slot.visual !== this.chefVisual) slot.visual.dispose();
    }
    this.chefSlots = [];
    this.disposeChefAppearances();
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
    this.guideReplayFromPause = false;
    this.engine.setCueListener(null);
    this.engine.setAudioEventListener(null);
    if (this.resultStarTimer !== null) {
      clearTimeout(this.resultStarTimer);
      this.resultStarTimer = null;
    }
    this.disarmAudioUnlock();
    this.disarmUiCueDelegation();
    this.disarmFullscreenAutoApply();
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this.onFullscreenChangePersistPreference);
    }
    this.audioBus.dispose();
    this.chefDashStates.clear();
    this.disposeKitchenThrowTutorial();
    window.removeEventListener('keydown', this.onWindowKeyDown);
    window.removeEventListener('blur', this.onWindowBlurPause);
    window.removeEventListener('focus', this.onWindowFocusReturn);
    window.removeEventListener('pagehide', this.onPageHidePause);
    document.removeEventListener('visibilitychange', this.onVisibilityPause);
    this.pauseOverlay?.dispose();
    this.pauseOverlay = null;
    window.removeEventListener('oc2:story16:command', this.onExternalCommand);
    this.viewportLayout?.dispose();
    this.gamepad?.dispose();
    this.localCoopRouter?.dispose();
    this.localCoopRouter = null;
    this.localCoopJoinOverlay?.dispose();
    this.localCoopJoinOverlay = null;
    this.gamepad = null;
    this.gamepadHelpOverlay?.dispose();
    this.gamepadHelpOverlay = null;
    this.kitchenCampaignHud?.dispose();
    this.kitchenCampaignHud = null;
    this.kitchenCampaignRound = null;
    this.keyboard?.dispose();
    this.secondKeyboard?.dispose();
    this.secondKeyboard = null;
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
