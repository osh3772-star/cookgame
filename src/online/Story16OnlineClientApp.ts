// Online two-player Story 1-6: browser client.
//
// The room server is the only authority. This client never simulates gameplay, never scores and
// never creates items: it sends input (movement frames + kitchen commands) and renders the
// confirmed state with the existing Story 1-6 render stack.
//
//   keyboard / touch ─▶ OnlineInputAdapter ─▶ HttpSseOnlineClientTransport ─▶ /api/online/*
//                                                         │ SSE
//   full_snapshot / state_change ─▶ OnlineSyncController (versions, events, 100 ms interpolation)
//                                 └▶ confirmed model ─▶ Story16StageSceneBuilder / Story16HudOverlay
//   presentation_event ─▶ (once, at its confirmed version) ─▶ chef clips + KitchenAudioBus
//
// Reused unchanged: AssetStore, Story16StagePack, SceneHost (the single RAF loop), KitchenCameraRig,
// Story16StageSceneBuilder, Story16HudOverlay, Story16RoundEndOverlay, KeyboardInput,
// TouchPadOverlay, KitchenAudioBus, ViewportLayout, ChefVisual. A local Story16StateEngine is kept
// ONLY as a presentation layout source (stage layout + nearest-station highlight); it is never
// ticked, never interacted with and never scores.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetStore, type LoadedAssetBundle } from '../visual/assets/AssetStore';
import type { ClonedChefInstance } from '../visual/assets/chef-instancing';
import { KitchenAudioBus } from '../visual/audio/KitchenAudioBus';
import { multiplayerEventId } from '../visual/audio/audio-logic';
import { KitchenCameraRig } from '../visual/camera/KitchenCameraRig';
import {
  attachStaticChefAppearance,
  captureChefRigRestPose,
  ChefVisual,
  createStaticChefAppearanceTemplate,
  isStaticChefAppearanceId,
  parseChefAppearanceId,
  STATIC_CHEF_GLB_BY_ID,
  type ChefAppearanceAttachment,
  type ChefAppearanceId,
  type StaticChefAppearanceId,
  type StaticChefAppearanceTemplate
} from '../visual/chef/ChefVisual';
import type { QualityTier } from '../visual/contracts-bridge';
import { loadStory16StagePack, type Story16StagePack } from '../visual/fx/Story16StagePack';
import { SceneHost } from '../visual/host/SceneHost';
import { KeyboardInput } from '../visual/input/KeyboardInput';
import { TouchPadOverlay } from '../visual/input/TouchPadOverlay';
import { KitchenLighting } from '../visual/lighting/KitchenLighting';
import { adaptExternalStageScene } from '../visual/story16/Story16ExternalAdapter';
import { Story16HudOverlay } from '../visual/story16/Story16HudOverlay';
import { Story16RoundEndOverlay } from '../visual/story16/Story16RoundEndOverlay';
import { Story16StageSceneBuilder } from '../visual/story16/Story16StageSceneBuilder';
import { Story16StateEngine } from '../visual/story16/Story16StateEngine';
import { getStageLayout, STORY_1_6_REQUIRED_PROP_ROOT_IDS } from '../visual/story16/story-1-6-config';
import type { Story16StageId, Story16StateSnapshot } from '../visual/story16/story-1-6-types';
import { ActionEventDispatcher } from '../visual/timeline/ActionEventDispatcher';
import { TimelineClock } from '../visual/timeline/TimelineClock';
import { ViewportLayout } from '../visual/viewport/ViewportLayout';
import { OnlineHudStatusBanner, type OnlinePeerConnectionState } from './OnlineHudStatusBanner';
import {
  mapLocalCommandsToOnline,
  OnlineInputAdapter,
  type OnlineChefCommandKind
} from './OnlineInputAdapter';
import {
  OnlineLobbyOverlay,
  type OnlineLobbyErrorCode,
  type OnlineLobbySeatViewModel,
  type OnlineLobbyViewModel
} from './OnlineLobbyOverlay';
import {
  OnlineSyncController,
  type OnlinePresentationEvent as SyncEvent
} from './OnlineSyncController';
import {
  HttpSseOnlineClientTransport,
  OnlineTransportError,
  type OnlineRoomTicket,
  type OnlineTransportConnectionState,
  type OnlineTransportMessage,
  type OnlineTransportStateDetail
} from './OnlineTransport';
import {
  ONLINE_DEFAULT_RULE_PROFILE_ID,
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  type OnlineActorState,
  type OnlineCommandAck,
  type OnlineFullSnapshot,
  type OnlinePresentationEvent,
  type OnlineRoomPhase,
  type OnlineSeat,
  type OnlineSeatPublicState,
  type OnlineStateChange
} from './protocol';

// ---------------------------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------------------------

export type Story16OnlineBootStep = 'init' | 'assets' | 'scene' | 'lobby';

export interface Story16OnlineBootProgress {
  readonly step: Story16OnlineBootStep;
  /** Completed steps / total steps (real boot steps, not a fake percentage). */
  readonly ratio: number;
  readonly message: string;
}

export interface Story16OnlineClientAppOptions {
  /** 3D canvas container (`#online16-stage`). */
  readonly stageContainer: HTMLElement;
  /** DOM overlay container (`#online16-ui`). */
  readonly uiContainer: HTMLElement;
  /** Room server origin. Default: same host on port 8787 (`?server=` overrides). */
  readonly serverBaseUrl?: string;
  /** Join this room code right after boot (`?room=`). */
  readonly initialRoomCode?: string | null;
  /** Local chef look (`?chef=`); the other seat's look is not part of the protocol yet. */
  readonly chefAppearance?: ChefAppearanceId;
  readonly qualityTier?: QualityTier;
  /** Result screen / leave target. Default `/#map`. */
  readonly menuUrl?: string;
  readonly activeSetUrl?: string;
}

/** Default room server origin: this page's host on the server's default port. */
export function defaultStory16OnlineServerUrl(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:8787';
  const host = window.location.hostname.includes(':') ? `[${window.location.hostname}]` : window.location.hostname;
  return `${window.location.protocol === 'https:' ? 'https:' : 'http:'}//${host || '127.0.0.1'}:8787`;
}

// ---------------------------------------------------------------------------------------------
// Tuning (presentation only)
// ---------------------------------------------------------------------------------------------

/** Movement frames follow the server tick (20 Hz); unchanged input is re-sent as a heartbeat. */
const MOVE_SEND_INTERVAL_MS = 50;
const MOVE_HEARTBEAT_MS = 250;
const RTT_PROBE_INTERVAL_MS = 5000;
const RTT_PROBE_TIMEOUT_MS = 4000;
const RECONNECT_RETRY_MS = 1500;
/** Keep retrying a little past the server grace so a late success is still reported. */
const RECONNECT_WINDOW_MS = 17000;
const ONE_SHOT_CLIP_MS = 650;
const LOCAL_POSE_SMOOTHING_PER_SEC = 18;
const SESSION_STORAGE_KEY = 'overcook.online16.session';
const ACTOR_IDS = ['chef_1', 'chef_2'] as const;
type ActorId = (typeof ACTOR_IDS)[number];

const REJECT_NOTICE: Readonly<Record<string, string>> = {
  NOT_HOST: 'P1만 할 수 있습니다.',
  NOT_ALL_READY: '두 명이 모두 준비해야 시작할 수 있습니다.',
  SOLO_SWITCH_FORBIDDEN: '온라인 2인에서는 셰프를 교대할 수 없습니다.',
  UNSUPPORTED_COMMAND: '이 맵에서는 사용할 수 없는 동작입니다.'
};

interface ChefSlot {
  readonly actorId: ActorId;
  readonly instance: ClonedChefInstance;
  readonly visual: ChefVisual;
  oneShotUntilMs: number;
  displayX: number;
  displayZ: number;
  displayYaw: number;
  placed: boolean;
}

interface ConfirmedModel {
  roomCode: string | null;
  sessionId: string | null;
  seat: OnlineSeat | null;
  actorId: ActorId | null;
  matchEpoch: number;
  version: number;
  roomPhase: OnlineRoomPhase | null;
  seats: readonly OnlineSeatPublicState[];
  actors: readonly OnlineActorState[];
  engine: Story16StateSnapshot | null;
}

type ConnectionMode = 'idle' | 'joining' | 'connected' | 'reconnecting' | 'error';

function isActorId(value: unknown): value is ActorId {
  return value === 'chef_1' || value === 'chef_2';
}

function isSeat(value: unknown): value is OnlineSeat {
  return value === 'P1' || value === 'P2';
}

function readRejectReason(error: unknown): string | null {
  if (!(error instanceof OnlineTransportError) || typeof error.details !== 'string') return null;
  try {
    const parsed = JSON.parse(error.details) as { reason?: unknown };
    return typeof parsed.reason === 'string' ? parsed.reason : null;
  } catch {
    return null;
  }
}

function lobbyErrorFor(error: unknown): { code: OnlineLobbyErrorCode; message?: string } {
  const reason = readRejectReason(error);
  if (reason === 'ROOM_FULL') return { code: 'room_full' };
  if (reason === 'ROOM_NOT_FOUND') return { code: 'room_not_found' };
  if (reason === 'MATCH_IN_PROGRESS') return { code: 'unknown', message: '이미 진행 중인 판입니다. 다음 판에 참가해 주세요.' };
  if (reason === 'ROOM_CLOSED') return { code: 'unknown', message: '방이 닫혔습니다.' };
  if (reason === 'RECONNECT_GRACE_EXPIRED') return { code: 'disconnected', message: '재접속 유예 시간(15초)이 지났습니다.' };
  if (reason === 'PROTOCOL_MISMATCH') return { code: 'unknown', message: '서버와 클라이언트 버전이 다릅니다.' };
  if (error instanceof OnlineTransportError) {
    if (error.code === 'timeout') return { code: 'timeout' };
    if (error.code === 'network') return { code: 'disconnected', message: '온라인 서버에 연결할 수 없습니다. 서버 주소(?server=)를 확인해 주세요.' };
  }
  return { code: 'unknown' };
}

/** Camera-relative stick → world XZ (same convention as MovementController.step). */
function screenToWorld(screenX: number, screenY: number, cameraYawRad: number): [number, number] {
  const sinY = Math.sin(cameraYawRad);
  const cosY = Math.cos(cameraYawRad);
  let wx = cosY * screenX - sinY * screenY;
  let wz = -sinY * screenX - cosY * screenY;
  const mag = Math.hypot(wx, wz);
  if (mag > 1) {
    wx /= mag;
    wz /= mag;
  }
  return [wx, wz];
}

// ---------------------------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------------------------

export class Story16OnlineClientApp {
  private readonly stageContainer: HTMLElement;
  private readonly uiContainer: HTMLElement;
  private readonly serverBaseUrl: string;
  private readonly initialRoomCode: string | null;
  private chefAppearance: ChefAppearanceId;
  private readonly qualityTier: QualityTier;
  private readonly menuUrl: string;
  private readonly activeSetUrl: string;

  private readonly scene = new THREE.Scene();
  private readonly clock = new TimelineClock();
  private readonly dispatcher = new ActionEventDispatcher();
  private readonly assetStore = new AssetStore();
  /** Presentation-only layout source (stage layout + nearest station). Never ticked or scored. */
  private readonly layoutEngine = new Story16StateEngine();
  private readonly transport: HttpSseOnlineClientTransport;
  private readonly sync: OnlineSyncController;

  private host: SceneHost | null = null;
  private cameraRig: KitchenCameraRig | null = null;
  private viewportLayout: ViewportLayout | null = null;
  private lighting: KitchenLighting | null = null;
  private sceneBuilder: Story16StageSceneBuilder | null = null;
  private stagePack: Story16StagePack | null = null;
  private hud: Story16HudOverlay | null = null;
  private hudLayer: HTMLDivElement | null = null;
  private roundEnd: Story16RoundEndOverlay | null = null;
  private keyboard: KeyboardInput | null = null;
  private touchPad: TouchPadOverlay | null = null;
  private audio: KitchenAudioBus | null = null;
  private lobby: OnlineLobbyOverlay | null = null;
  private banner: OnlineHudStatusBanner | null = null;
  private noticeEl: HTMLDivElement | null = null;
  private readonly chefs = new Map<ActorId, ChefSlot>();
  /** Loaded static chef looks by appearance id (shared by both local and remote seats). */
  private readonly staticTemplates = new Map<StaticChefAppearanceId, StaticChefAppearanceTemplate>();
  private readonly staticTemplateLoads = new Map<StaticChefAppearanceId, Promise<StaticChefAppearanceTemplate | null>>();
  private readonly staticTemplateAbort = new AbortController();
  private readonly appearanceAttachments = new Map<ActorId, ChefAppearanceAttachment>();
  private readonly desiredAppearanceByActor = new Map<ActorId, ChefAppearanceId>();
  private readonly restPoses = new Map<ActorId, ReturnType<typeof captureChefRigRestPose>>();
  private externalFxHookHandler: unknown = null;

  private adapter: OnlineInputAdapter | null = null;
  /** Wire commandSeq is strictly increasing across adapters/matches/page loads (ms base). */
  private lastWireCommandSeq = Date.now();
  private readonly wireToAdapterSeq = new Map<number, number>();
  private lastSentMoveSeq = 0;
  private lastMoveSentAtMs = -Infinity;
  private lastMoveSig = '';
  private pendingReadyValue = true;
  private pendingChefSelection: { id: ChefAppearanceId; commandSeq: number } | null = null;
  private restartPending = false;

  private readonly model: ConfirmedModel = {
    roomCode: null,
    sessionId: null,
    seat: null,
    actorId: null,
    matchEpoch: 0,
    version: -1,
    roomPhase: null,
    seats: [],
    actors: [],
    engine: null
  };
  private connectionMode: ConnectionMode = 'idle';
  private lobbyBusy = false;
  private lobbyError: { code: OnlineLobbyErrorCode; message?: string } | null = null;
  private lobbyCopied = false;
  private lastLobbySig = '';
  private lastBannerSig = '';
  private rttMs: number | null = null;
  private rttTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDeadlineMs = 0;
  private resyncInFlight = false;
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalLeave = false;
  private readonly unsubscribers: (() => void)[] = [];
  private lastFrameNowMs = 0;
  private lastRoomPhase: OnlineRoomPhase | null = null;
  private ready = false;
  private disposed = false;

  private readonly onFirstGesture = (): void => {
    void this.audio?.unlock().then(() => {
      if (!this.disposed && this.model.roomPhase === 'PLAYING') {
        this.audio?.setMusic('bgm.kitchen_base');
      }
    });
  };

  constructor(options: Story16OnlineClientAppOptions) {
    this.stageContainer = options.stageContainer;
    this.uiContainer = options.uiContainer;
    this.serverBaseUrl = (options.serverBaseUrl ?? defaultStory16OnlineServerUrl()).replace(/\/+$/, '');
    this.initialRoomCode = options.initialRoomCode ? options.initialRoomCode.trim().toUpperCase() : null;
    const queryChef = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('chef');
    this.chefAppearance = parseChefAppearanceId(options.chefAppearance ?? queryChef) ?? 'default';
    this.qualityTier = options.qualityTier ?? 'high';
    this.menuUrl = options.menuUrl ?? '/#map';
    this.activeSetUrl = options.activeSetUrl ?? '/assets/active-set.json';
    this.transport = new HttpSseOnlineClientTransport({ baseUrl: this.serverBaseUrl });
    this.sync = new OnlineSyncController({
      interpolationDelayMs: 100,
      sink: {
        onGrip: (event) => this.playPresentation(event),
        onRelease: (event) => this.playPresentation(event),
        onEvent: (event) => this.playPresentation(event)
      }
    });
  }

  // -------------------------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------------------------

  /** Real boot steps; `onProgress` receives completed-step ratios only. */
  public async init(onProgress?: (progress: Story16OnlineBootProgress) => void): Promise<void> {
    const report = (step: Story16OnlineBootStep, done: number, message: string): void => {
      onProgress?.({ step, ratio: done / 4, message });
    };

    report('init', 0, '온라인 주방을 준비하는 중…');
    this.unsubscribers.push(
      this.transport.onMessage((message) => this.handleServerMessage(message)),
      this.transport.onStateChange((state, detail) => this.handleTransportState(state, detail))
    );
    report('init', 1, '셰프와 주방 에셋을 불러오는 중…');

    const bundle = await this.assetStore.loadActiveSet(this.activeSetUrl);
    if (this.disposed) return;
    let pack: Story16StagePack | null = null;
    try {
      pack = await loadStory16StagePack();
    } catch (error) {
      console.warn('[Online16] Stage pack unavailable; using the built-in stage fallback.', error);
    }
    if (this.disposed) {
      pack?.dispose();
      return;
    }
    this.stagePack = pack;
    if (isStaticChefAppearanceId(this.chefAppearance)) void this.loadStaticTemplate(this.chefAppearance);
    report('assets', 2, '3D 주방을 준비하는 중…');

    this.buildScene(bundle);
    report('scene', 3, '온라인 로비를 준비하는 중…');

    this.buildUi();
    this.host?.start();
    this.ready = true;
    report('lobby', 4, '준비 완료');

    if (this.initialRoomCode) void this.joinOrResume(this.initialRoomCode);
  }

  public isReady(): boolean {
    return this.ready;
  }

  /** Read-only view for checks and debugging. */
  public getDebugState() {
    return {
      serverBaseUrl: this.serverBaseUrl,
      connectionMode: this.connectionMode,
      transportState: this.transport.getConnectionState(),
      roomCode: this.model.roomCode,
      seat: this.model.seat,
      actorId: this.model.actorId,
      matchEpoch: this.model.matchEpoch,
      confirmedVersion: this.sync.getConfirmedVersion(),
      roomPhase: this.model.roomPhase,
      pendingEvents: this.sync.getPendingEventCount(),
      rttMs: this.rttMs,
      chefAppearanceRequested: this.chefAppearance,
      chefAppearance:
        (this.model.actorId ? this.appearanceAttachments.get(this.model.actorId)?.id : undefined) ?? 'default',
      seatChefAppearances: {
        chef_1: this.appearanceAttachments.get('chef_1')?.id ?? 'default',
        chef_2: this.appearanceAttachments.get('chef_2')?.id ?? 'default'
      },
      stagePackMounted: this.stagePack !== null && this.externalFxHookHandler !== null
    };
  }

  /** One load per look even when both seats want it or snapshots arrive during the fetch. */
  private loadStaticTemplate(id: StaticChefAppearanceId): Promise<StaticChefAppearanceTemplate | null> {
    const pending = this.staticTemplateLoads.get(id);
    if (pending) return pending;
    const load = this.fetchStaticTemplate(id);
    this.staticTemplateLoads.set(id, load);
    return load;
  }

  private async fetchStaticTemplate(id: StaticChefAppearanceId): Promise<StaticChefAppearanceTemplate | null> {
    const spec = STATIC_CHEF_GLB_BY_ID[id];
    let source: THREE.Object3D | null = null;
    try {
      const res = await fetch(spec.url, { signal: this.staticTemplateAbort.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${spec.url}`);
      const buffer = await res.arrayBuffer();
      const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', buffer));
      const hex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
      if (hex !== spec.sha256) throw new Error(`hash mismatch ${spec.url}: ${hex}`);
      if (this.disposed) return null;
      const gltf = await new GLTFLoader().parseAsync(buffer, '');
      source = gltf.scene;
      const template = createStaticChefAppearanceTemplate(id, source);
      // The template now owns the GLB's materials and geometry.
      source = null;
      if (this.disposed) {
        template.dispose();
        return null;
      }
      this.staticTemplates.set(id, template);
      return template;
    } catch (error) {
      if (source) {
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        source.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          geometries.add(node.geometry);
          for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
            materials.add(material);
          }
        });
        for (const geometry of geometries) geometry.dispose();
        for (const material of materials) material.dispose();
      }
      if (!this.disposed) {
        console.warn(`[Online16] Chef '${id}' (${spec.labelKo}) unavailable; using the default chef.`, error);
      }
      return null;
    }
  }

  private buildScene(bundle: LoadedAssetBundle): void {
    this.sceneBuilder = new Story16StageSceneBuilder((propName) => {
      try {
        return this.assetStore.instantiatePropMesh(propName);
      } catch {
        return null;
      }
    });
    this.lighting = new KitchenLighting();
    this.scene.add(this.lighting.group);

    this.host = new SceneHost(
      this.stageContainer,
      (rawDtSec, nowMs) => this.tickFrame(rawDtSec, nowMs),
      (w, h) => this.handleResize(w, h)
    );
    const renderer = this.host.renderer;
    KitchenLighting.configureRenderer(renderer);
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(this.qualityTier === 'low' ? 1 : Math.min(Math.max(1, window.devicePixelRatio || 1), 2));
    this.lighting.applyQualityTier(this.qualityTier);
    this.cameraRig = new KitchenCameraRig(renderer.domElement);

    // Both seats' chefs from the verified asset set (P1 blue chef_1, P2 red chef_2).
    for (const actorId of ACTOR_IDS) {
      const instance = this.assetStore.instantiateChef(actorId, actorId === 'chef_1' ? 'blue' : 'red');
      this.restPoses.set(actorId, captureChefRigRestPose(instance.rigRoot));
      this.scene.add(instance.actorRoot);
      const visual = new ChefVisual(
        actorId,
        instance.actorRoot,
        instance.rigRoot,
        bundle.chefAnimations,
        bundle.clipEvents,
        this.dispatcher
      );
      instance.actorRoot.visible = false;
      this.chefs.set(actorId, {
        actorId,
        instance,
        visual,
        oneShotUntilMs: 0,
        displayX: 0,
        displayZ: 0,
        displayYaw: 0,
        placed: false
      });
    }

    this.syncStageLayout(this.layoutEngine.getStage());

    // The authored stage pack mounts through a thin presentation host (no gameplay inside).
    if (this.stagePack) {
      const builder = this.sceneBuilder;
      const host = {
        engine: this.layoutEngine,
        clock: this.clock,
        registerExternalPropPack: (root: THREE.Object3D) =>
          builder.registerExternalPropPack(root, STORY_1_6_REQUIRED_PROP_ROOT_IDS),
        mountExternalStageScene: (group: 'balloon' | 'restaurant', root: THREE.Object3D) => {
          builder.mountExternalStageRoot(group, root, this.layoutEngine.getActiveLayout(), this.scene);
          return adaptExternalStageScene(
            root,
            getStageLayout(group === 'restaurant' ? 'sushi_restaurant_after_crash' : 'balloon')
          );
        },
        setExternalFxHookHandler: (handler: unknown) => {
          this.externalFxHookHandler = handler;
        }
      };
      try {
        this.stagePack.mount(host as unknown as Parameters<Story16StagePack['mount']>[0]);
      } catch (error) {
        console.warn('[Online16] Stage pack mount failed; built-in stage fallback stays.', error);
      }
    }

    this.viewportLayout = new ViewportLayout(this.stageContainer, (w, h) => this.host?.resize(w, h));
  }

  private buildUi(): void {
    const ui = this.uiContainer;
    this.hudLayer = document.createElement('div');
    this.hudLayer.className = 'online16-hud-layer';
    this.hudLayer.hidden = true;
    ui.append(this.hudLayer);
    const noop = (): void => {};
    this.hud = new Story16HudOverlay(this.hudLayer, {
      // READY banner start = P1's start command; every dev/solo control is inert online.
      onStartCountdown: () => this.requestStart(),
      onTransitionStage: noop,
      onResetPreset: noop,
      onEnsureSushiCoexistence: noop,
      onQuickInteract: () => this.sendCommandKinds(['interact']),
      onQuickChop: () => this.sendCommandKinds(['chop']),
      onToggleWashMode: noop,
      onToggleTouchPad: () => this.touchPad?.setForceVisible(!(this.touchPad?.isForceVisible() ?? false)),
      onToggleQualityTier: noop,
      onRunAutoVerify: noop
    });

    this.roundEnd = new Story16RoundEndOverlay(ui, {
      onRetry: () => {
        if (this.model.seat === 'P1') this.requestRestart();
        else this.showNotice('다시 하기는 P1이 시작합니다. 잠시 기다려 주세요.');
      },
      onMenu: () => this.goToMenu()
    });

    this.keyboard = new KeyboardInput(window, 'solo');
    this.touchPad = new TouchPadOverlay(this.stageContainer);
    this.touchPad.setSwitchChefVisible(false);
    this.touchPad.setThrowControlVisible(false);
    this.audio = new KitchenAudioBus();
    try {
      this.audio.setMuted(typeof window !== 'undefined' && window.localStorage?.getItem('overcook.s16.audioMuted') === '1');
    } catch {
      // Ignore storage access errors in private mode.
    }
    window.addEventListener('pointerdown', this.onFirstGesture, { passive: true });
    window.addEventListener('keydown', this.onFirstGesture);

    this.banner = new OnlineHudStatusBanner(ui);

    this.lobby = new OnlineLobbyOverlay(ui, {
      onCreateRoom: () => void this.createRoom(),
      onJoinRoom: (code) => void this.joinOrResume(code),
      onToggleReady: () => this.toggleReady(),
      onSelectChef: (chefId) => this.selectChef(chefId),
      onStartMatch: () => this.requestStart(),
      onLeaveRoom: () => this.leaveRoom(),
      onCopyCode: (code) => this.copyRoomCode(code),
      onUiCue: (cueId) => this.audio?.playEvent(cueId)
    });
    this.lobby.mount(ui, { mode: 'idle', visible: true });

    this.noticeEl = document.createElement('div');
    this.noticeEl.setAttribute('role', 'status');
    this.noticeEl.style.cssText =
      'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:60;max-width:min(92vw,420px);' +
      'padding:8px 14px;border-radius:10px;background:rgba(15,23,42,0.88);color:#f8fafc;font:700 13px/1.4 ' +
      '"Pretendard","Malgun Gothic",system-ui,sans-serif;text-align:center;pointer-events:none;';
    this.noticeEl.hidden = true;
    ui.append(this.noticeEl);

    this.renderLobby(true);
  }

  // -------------------------------------------------------------------------------------------
  // Room actions
  // -------------------------------------------------------------------------------------------

  private async createRoom(): Promise<void> {
    if (this.lobbyBusy || this.disposed) return;
    this.beginRoomRequest();
    try {
      const ticket = await this.transport.createRoom({
        protocolVersion: ONLINE_PROTOCOL_VERSION,
        mapId: ONLINE_MAP_ID,
        ruleProfileId: ONLINE_DEFAULT_RULE_PROFILE_ID,
        chefId: this.chefAppearance
      });
      this.applyTicket(ticket);
    } catch (error) {
      this.failRoomRequest(error);
    }
  }

  /** A stored session for this code resumes its seat first; otherwise a normal join. */
  private async joinOrResume(code: string): Promise<void> {
    const roomCode = code.trim().toUpperCase();
    if (!roomCode || this.lobbyBusy || this.disposed) return;
    this.beginRoomRequest();
    const stored = this.readStoredSession();
    try {
      if (stored && stored.roomCode === roomCode) {
        try {
          this.applyTicket(await this.transport.reconnectRoom(roomCode, stored.sessionId));
          return;
        } catch {
          this.clearStoredSession();
        }
      }
      this.applyTicket(await this.transport.joinRoom(roomCode, { chefId: this.chefAppearance }));
    } catch (error) {
      this.failRoomRequest(error);
    }
  }

  private beginRoomRequest(): void {
    this.lobbyBusy = true;
    this.lobbyError = null;
    this.intentionalLeave = false;
    this.connectionMode = 'joining';
    this.renderLobby(true);
  }

  private failRoomRequest(error: unknown): void {
    if (this.disposed) return;
    this.lobbyBusy = false;
    this.connectionMode = this.model.roomCode ? 'error' : 'idle';
    this.lobbyError = lobbyErrorFor(error);
    this.renderLobby(true);
  }

  private applyTicket(ticket: OnlineRoomTicket): void {
    if (this.disposed) return;
    const raw = (ticket.raw ?? {}) as {
      actorId?: unknown;
      matchEpoch?: unknown;
      fullSnapshot?: OnlineFullSnapshot;
    };
    const seat = isSeat(ticket.seat) ? ticket.seat : null;
    const actorId = isActorId(raw.actorId) ? raw.actorId : seat === 'P2' ? 'chef_2' : 'chef_1';
    const matchEpoch = typeof raw.matchEpoch === 'number' ? raw.matchEpoch : raw.fullSnapshot?.matchEpoch ?? 1;

    const isFreshJoin = !this.model.roomCode;
    this.model.roomCode = ticket.roomCode;
    this.model.sessionId = ticket.sessionId;
    this.model.seat = seat;
    this.model.actorId = actorId;
    this.writeStoredSession(ticket.roomCode, ticket.sessionId);
    this.bindAdapter(matchEpoch, ticket.connectionEpoch, ticket.inputStreamEpoch, actorId);
    this.pendingChefSelection = null;

    this.lobbyBusy = false;
    this.lobbyError = null;
    this.connectionMode = 'connected';
    this.reconnectDeadlineMs = 0;
    this.clearReconnectTimer();
    if (isFreshJoin) {
      this.audio?.playEvent('multiplayer.join');
    }
    if (raw.fullSnapshot) this.applyFullSnapshot(raw.fullSnapshot);
    this.startRttProbe();
    this.renderLobby(true);
  }

  /** New match epoch → a new adapter on a higher input stream; same match → epoch rebind only. */
  private bindAdapter(matchEpoch: number, connectionEpoch: number, inputStreamEpoch: number, actorId: string): void {
    const current = this.adapter;
    if (!current || current.matchEpoch !== matchEpoch) {
      this.adapter = new OnlineInputAdapter({
        matchEpoch,
        actorId,
        connectionEpoch,
        inputStreamEpoch: Math.max(inputStreamEpoch, current ? current.inputStreamEpoch + 1 : 0)
      });
      this.wireToAdapterSeq.clear();
      this.restartPending = false;
      return;
    }
    current.setActorId(actorId);
    current.handleReconnect(connectionEpoch, Math.max(inputStreamEpoch, current.inputStreamEpoch));
    current.clearPendingCommands();
    this.wireToAdapterSeq.clear();
  }

  private leaveRoom(): void {
    const wasInRoom = Boolean(this.model.roomCode);
    this.intentionalLeave = true;
    if (wasInRoom) {
      this.audio?.playEvent('multiplayer.leave');
    }
    this.audio?.stopAllLoops();
    this.audio?.setMusic(null, { fadeSec: 0.25 });
    this.lastRoomPhase = null;
    this.clearReconnectTimer();
    this.stopRttProbe();
    this.transport.disconnect();
    this.clearStoredSession();
    this.adapter = null;
    this.wireToAdapterSeq.clear();
    this.model.roomCode = null;
    this.model.sessionId = null;
    this.model.seat = null;
    this.model.actorId = null;
    this.model.roomPhase = null;
    this.model.seats = [];
    this.pendingChefSelection = null;
    this.model.actors = [];
    this.model.engine = null;
    this.model.version = -1;
    this.sync.reset();
    this.connectionMode = 'idle';
    this.lobbyBusy = false;
    this.lobbyError = null;
    this.roundEnd?.hide();
    this.detachAllAppearances();
    for (const chef of this.chefs.values()) {
      chef.instance.actorRoot.visible = false;
      chef.placed = false;
    }
    this.renderLobby(true);
  }

  private goToMenu(): void {
    this.leaveRoom();
    let target = this.menuUrl;
    try {
      const url = new URL(this.menuUrl, window.location.origin);
      const chef = new URLSearchParams(window.location.search).get('chef');
      if (chef && !url.searchParams.has('chef')) url.searchParams.set('chef', chef);
      target = `${url.pathname}${url.search}${url.hash}`;
    } catch {
      // Keep the plain menu URL.
    }
    window.location.href = target;
  }

  private copyRoomCode(code: string): void {
    const done = (): void => {
      this.lobbyCopied = true;
      this.renderLobby(true);
      if (this.copiedTimer) clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => {
        this.lobbyCopied = false;
        this.renderLobby(true);
      }, 1600);
    };
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (clipboard?.writeText) {
      clipboard.writeText(code).then(done, () => this.showNotice(`방 코드: ${code}`));
    } else {
      this.showNotice(`방 코드: ${code}`);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Commands
  // -------------------------------------------------------------------------------------------

  private toggleReady(): void {
    const local = this.localSeatState();
    const nextReady = !(local?.ready ?? false);
    this.pendingReadyValue = nextReady;
    if (nextReady) {
      this.audio?.playEvent('multiplayer.ready');
    }
    this.sendCommandKinds(['ready']);
  }

  private selectChef(chefId: ChefAppearanceId): void {
    const adapter = this.adapter;
    if (!adapter || this.disposed || this.model.roomPhase !== 'LOBBY' || this.connectionMode !== 'connected') return;
    this.lastWireCommandSeq += 1;
    this.pendingChefSelection = { id: chefId, commandSeq: this.lastWireCommandSeq };
    this.transport.sendCommand({
      matchEpoch: adapter.matchEpoch,
      connectionEpoch: adapter.connectionEpoch,
      inputStreamEpoch: adapter.inputStreamEpoch,
      actorId: adapter.actorId,
      commandSeq: this.lastWireCommandSeq,
      kind: 'set_chef',
      chefId
    });
    this.renderLobby(false);
  }

  private requestStart(): void {
    if (this.model.roomPhase !== 'LOBBY') return;
    if (this.model.seat !== 'P1') {
      this.showNotice('요리 시작은 P1이 합니다.');
      return;
    }
    this.sendCommandKinds(['start']);
  }

  /** P1 restart after ENDED (not an adapter kind): one wire packet, then input waits for the new match. */
  private requestRestart(): void {
    const adapter = this.adapter;
    if (!adapter || this.restartPending || this.model.roomPhase !== 'ENDED') return;
    this.restartPending = true;
    this.lastWireCommandSeq += 1;
    this.transport.sendCommand({
      matchEpoch: adapter.matchEpoch,
      connectionEpoch: adapter.connectionEpoch,
      inputStreamEpoch: adapter.inputStreamEpoch,
      actorId: adapter.actorId,
      commandSeq: this.lastWireCommandSeq,
      kind: 'restart'
    });
  }

  private sendCommandKinds(kinds: readonly OnlineChefCommandKind[]): void {
    const adapter = this.adapter;
    if (!adapter || this.restartPending || this.connectionMode !== 'connected') return;
    adapter.pushLocalSample({ moveX: 0, moveY: 0, commands: kinds });
    this.flushOutbound(performance.now());
  }

  /** Sends the newest movement frame and every queued command (wire seq + movement fence). */
  private flushOutbound(nowMs: number): void {
    const adapter = this.adapter;
    if (!adapter) return;
    const { moves, commands } = adapter.takeOutbound();
    const lastMove = moves[moves.length - 1];
    if (lastMove) {
      this.transport.sendMovement(lastMove);
      this.lastSentMoveSeq = lastMove.moveSeq;
      this.lastMoveSentAtMs = nowMs;
    }
    for (const packet of commands) {
      this.lastWireCommandSeq += 1;
      const wireSeq = this.lastWireCommandSeq;
      this.wireToAdapterSeq.set(wireSeq, packet.commandSeq);
      this.transport.sendCommand({
        ...packet,
        commandSeq: wireSeq,
        moveSeqFence: this.lastSentMoveSeq > 0 ? this.lastSentMoveSeq : undefined,
        ...(packet.kind === 'ready' ? { ready: this.pendingReadyValue } : {})
      });
    }
  }

  private pollInput(nowMs: number): void {
    const keyboard = this.keyboard;
    const touch = this.touchPad;
    if (!keyboard || !touch) return;
    const kb = keyboard.getMoveAxes();
    const tp = touch.getMoveAxes();
    const [sx, sy] = Math.hypot(tp[0], tp[1]) > Math.hypot(kb[0], kb[1]) ? tp : kb;
    const localCommands = [...keyboard.drainCommands(), ...touch.drainCommands()];
    const adapter = this.adapter;
    const live =
      adapter !== null &&
      !this.restartPending &&
      this.connectionMode === 'connected' &&
      this.model.roomPhase === 'PLAYING';
    if (!live || !adapter) return;

    const mapped = mapLocalCommandsToOnline(localCommands);
    if (mapped.switchChef) this.showNotice(REJECT_NOTICE.SOLO_SWITCH_FORBIDDEN);
    const commands = mapped.commands.filter((kind) => kind !== 'throw');
    const [wx, wz] = screenToWorld(sx, sy, this.cameraRig?.getYawRad() ?? 0);
    const sig = `${wx.toFixed(2)},${wz.toFixed(2)}`;
    const elapsed = nowMs - this.lastMoveSentAtMs;
    const due =
      commands.length > 0 ||
      mapped.dash ||
      (elapsed >= MOVE_SEND_INTERVAL_MS && (sig !== this.lastMoveSig || elapsed >= MOVE_HEARTBEAT_MS));
    if (!due) return;
    this.lastMoveSig = sig;
    adapter.pushLocalSample({ moveX: wx, moveY: wz, dash: mapped.dash, commands });
    this.flushOutbound(nowMs);
  }

  // -------------------------------------------------------------------------------------------
  // Server messages
  // -------------------------------------------------------------------------------------------

  private handleServerMessage(message: OnlineTransportMessage): void {
    if (this.disposed) return;
    switch (message.type) {
      case 'full_snapshot':
        this.applyFullSnapshot(message as unknown as OnlineFullSnapshot);
        return;
      case 'state_change':
        this.applyStateChange(message as unknown as OnlineStateChange);
        return;
      case 'presentation_event':
        this.enqueueEvent(message as unknown as OnlinePresentationEvent);
        return;
      case 'command_ack':
        this.handleAck(message as unknown as OnlineCommandAck);
        return;
      case 'room_closed':
        this.connectionMode = 'error';
        this.lobbyError = { code: 'unknown', message: '방이 닫혔습니다.' };
        this.clearStoredSession();
        this.renderLobby(true);
        return;
      default:
        return;
    }
  }

  private applyFullSnapshot(snapshot: OnlineFullSnapshot): void {
    if (!snapshot || typeof snapshot.version !== 'number') return;
    if (this.adapter && this.adapter.matchEpoch !== snapshot.matchEpoch && this.model.actorId) {
      // Restart: a fresh adapter for the new match on a higher input stream (same connection).
      this.bindAdapter(snapshot.matchEpoch, this.adapter.connectionEpoch, this.adapter.inputStreamEpoch + 1, this.model.actorId);
    }
    this.model.matchEpoch = snapshot.matchEpoch;
    this.model.version = snapshot.version;
    this.model.roomPhase = snapshot.roomPhase;
    this.model.seats = snapshot.seats;
    this.model.actors = snapshot.actors;
    this.model.engine = snapshot.engineSnapshot;
    this.sync.applyFullSnapshot(
      {
        matchEpoch: snapshot.matchEpoch,
        version: snapshot.version,
        chefs: snapshot.actors.map((a) => ({ actorId: a.actorId, x: a.x, z: a.z, yaw: a.yawRad })),
        payload: snapshot.engineSnapshot,
        eventVersion: snapshot.eventVersion
      },
      performance.now()
    );
    for (const chef of this.chefs.values()) chef.placed = false;
    this.afterConfirmedChange();
  }

  private applyStateChange(change: OnlineStateChange): void {
    if (!change || typeof change.version !== 'number') return;
    const result = this.sync.applyDelta(
      {
        matchEpoch: change.matchEpoch,
        baseVersion: change.baseVersion,
        version: change.version,
        chefs: change.actors.map((a) => ({ actorId: a.actorId, x: a.x, z: a.z, yaw: a.yawRad })),
        payload: change.engine
      },
      performance.now()
    );
    if (result.status === 'applied') {
      this.model.version = change.version;
      this.model.roomPhase = change.roomPhase;
      if (change.seats) this.model.seats = change.seats;
      this.model.actors = change.actors;
      if (this.model.engine) {
        this.model.engine = { ...this.model.engine, ...change.engine } as Story16StateSnapshot;
      }
      this.afterConfirmedChange();
      return;
    }
    // Gap / other match: never guess — fetch a full snapshot (reconnect returns one).
    if (result.requiresFullSnapshot) void this.resync();
  }

  private enqueueEvent(event: OnlinePresentationEvent): void {
    if (!event || typeof event.eventVersion !== 'number') return;
    this.sync.enqueueEvents([
      {
        eventId: String(event.eventVersion),
        eventSeq: event.eventVersion,
        confirmedVersion: event.stateVersion,
        kind: event.kind,
        actorId: event.actorId ?? undefined,
        matchEpoch: event.matchEpoch,
        payload: event
      }
    ]);
  }

  private handleAck(ack: OnlineCommandAck): void {
    const adapter = this.adapter;
    if (!ack || ack.status === 'queued') return;
    if (adapter && ack.matchEpoch === adapter.matchEpoch) {
      const adapterSeq = this.wireToAdapterSeq.get(ack.commandSeq);
      if (adapterSeq !== undefined) {
        adapter.acknowledgeCommand(adapterSeq, adapter.connectionEpoch);
        this.wireToAdapterSeq.delete(ack.commandSeq);
      }
    }
    if (ack.kind === 'set_chef' && ack.matchEpoch === this.model.matchEpoch &&
      ack.commandSeq === this.pendingChefSelection?.commandSeq) {
      this.pendingChefSelection = null;
      this.renderLobby(false);
    }
    if (ack.kind === 'restart' && ack.status === 'rejected') this.restartPending = false;
    if (ack.status === 'rejected' && ack.reason && REJECT_NOTICE[ack.reason]) {
      this.showNotice(REJECT_NOTICE[ack.reason]);
    }
  }

  private afterConfirmedChange(): void {
    const prevPhase = this.lastRoomPhase;
    const nextPhase = this.model.roomPhase;
    this.lastRoomPhase = nextPhase;
    if (nextPhase === 'PLAYING' && prevPhase !== 'PLAYING') {
      this.audio?.setMusic('bgm.kitchen_base');
    } else if (nextPhase === 'ENDED' && prevPhase === 'PLAYING') {
      this.audio?.stopAllLoops();
      this.audio?.setMusic(null, { fadeSec: 0.6 });
    }
    const engine = this.model.engine;
    if (engine && engine.stage !== this.layoutEngine.getStage()) this.syncStageLayout(engine.stage);
    if (this.model.roomPhase === 'ENDED' && engine) {
      if (!this.roundEnd?.isVisible()) {
        this.roundEnd?.show({
          score: engine.score,
          deliveredCount: engine.deliveredHistory.length,
          expiredOrderCount: engine.expiredOrderCount,
          isTestScore: engine.isTestConfigOnly,
          stars: null
        });
      }
    } else if (this.roundEnd?.isVisible()) {
      this.roundEnd.hide();
    }
    if (this.hudLayer) {
      this.hudLayer.hidden = !(this.model.roomPhase === 'PLAYING' || this.model.roomPhase === 'ENDED');
    }
    this.syncSeatAppearances();
    if (this.model.roomPhase !== 'LOBBY') this.pendingChefSelection = null;
    this.renderLobby(false);
  }

  /** Confirmed stage → presentation layout + camera bounds (the local engine only mirrors it). */
  private syncStageLayout(stage: Story16StageId): void {
    if (this.layoutEngine.getStage() !== stage) {
      this.layoutEngine.transitionToStage(stage, { eventSource: 'online_confirmed', autoInjectSushiCard: false });
    }
    const layout = this.layoutEngine.getActiveLayout();
    this.cameraRig?.setWorldBounds({
      minX: layout.boundsMinXZ[0],
      maxX: layout.boundsMaxXZ[0],
      minY: 0,
      maxY: 1.6,
      minZ: layout.boundsMinXZ[1],
      maxZ: layout.boundsMaxXZ[1]
    });
  }

  // -------------------------------------------------------------------------------------------
  // Connection
  // -------------------------------------------------------------------------------------------

  private handleTransportState(state: OnlineTransportConnectionState, detail: OnlineTransportStateDetail): void {
    if (this.disposed || this.intentionalLeave || !this.model.roomCode) return;
    if (detail.reason === 'error' && this.pendingChefSelection) {
      this.pendingChefSelection = null;
      this.renderLobby(false);
    }
    if (state === 'connected') {
      if (this.connectionMode === 'reconnecting' && !this.reconnectTimer) {
        this.connectionMode = 'connected';
        this.audio?.playEvent('multiplayer.recovered');
      }
      return;
    }
    if (state === 'reconnecting' || state === 'disconnected') this.beginAutoReconnect();
  }

  /** Neutral input at once, then /reconnect until the grace runs out (full snapshot on success). */
  private beginAutoReconnect(): void {
    if (this.connectionMode === 'reconnecting' || this.connectionMode === 'error') return;
    this.adapter?.handleDisconnect();
    this.connectionMode = 'reconnecting';
    this.audio?.stopAllLoops();
    this.audio?.playEvent('multiplayer.reconnecting');
    this.reconnectDeadlineMs = performance.now() + RECONNECT_WINDOW_MS;
    this.renderLobby(true);
    this.scheduleReconnect(0);
  }

  private scheduleReconnect(delayMs: number): void {
    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.attemptReconnect();
    }, delayMs);
  }

  private async attemptReconnect(): Promise<void> {
    const roomCode = this.model.roomCode;
    const sessionId = this.model.sessionId;
    if (this.disposed || !roomCode || !sessionId || this.connectionMode !== 'reconnecting') return;
    try {
      const ticket = await this.transport.reconnectRoom(roomCode, sessionId);
      this.applyTicket(ticket);
    } catch (error) {
      const reason = readRejectReason(error);
      const expired = reason === 'RECONNECT_GRACE_EXPIRED' || reason === 'ROOM_CLOSED' || reason === 'UNKNOWN_SESSION';
      if (expired || performance.now() >= this.reconnectDeadlineMs) {
        this.connectionMode = 'error';
        this.lobbyError = lobbyErrorFor(error);
        if (expired) this.clearStoredSession();
        this.renderLobby(true);
        return;
      }
      this.scheduleReconnect(RECONNECT_RETRY_MS);
    }
  }

  /** Version gap / new match: one full snapshot through /reconnect (also a new connection epoch). */
  private async resync(): Promise<void> {
    const roomCode = this.model.roomCode;
    const sessionId = this.model.sessionId;
    if (this.resyncInFlight || !roomCode || !sessionId || this.connectionMode !== 'connected') return;
    this.resyncInFlight = true;
    try {
      this.applyTicket(await this.transport.reconnectRoom(roomCode, sessionId));
    } catch (error) {
      console.warn('[Online16] Full snapshot resync failed.', error);
    } finally {
      this.resyncInFlight = false;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  /** Measured round trip to the room server's health endpoint (null until measured). */
  private startRttProbe(): void {
    if (this.rttTimer) return;
    const probe = async (): Promise<void> => {
      if (this.disposed || !this.model.roomCode) return;
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), RTT_PROBE_TIMEOUT_MS) : null;
      const started = performance.now();
      try {
        const res = await fetch(`${this.serverBaseUrl}/api/online/health`, {
          cache: 'no-store',
          signal: controller?.signal
        });
        await res.text();
        this.rttMs = res.ok ? Math.round(performance.now() - started) : null;
      } catch {
        this.rttMs = null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    };
    void probe();
    this.rttTimer = setInterval(() => void probe(), RTT_PROBE_INTERVAL_MS);
  }

  private stopRttProbe(): void {
    if (this.rttTimer) clearInterval(this.rttTimer);
    this.rttTimer = null;
    this.rttMs = null;
  }

  // -------------------------------------------------------------------------------------------
  // Presentation
  // -------------------------------------------------------------------------------------------

  /** Called once per event at its confirmed version: clips + sound only, never state. */
  private playPresentation(event: SyncEvent): void {
    const actorId = isActorId(event.actorId) ? event.actorId : null;
    const chef = actorId ? this.chefs.get(actorId) : undefined;
    const isLocal = actorId !== null && actorId === this.model.actorId;
    const now = this.lastFrameNowMs;
    const maybeVersion = (event as unknown as { version?: number }).version;
    const eventSeq = typeof maybeVersion === 'number' ? maybeVersion : Math.floor(now);
    const playCue = (cueId: string): void => {
      this.audio?.playEvent(cueId, {
        eventId: multiplayerEventId(1, eventSeq, cueId),
        actorId: actorId ?? undefined
      });
    };
    switch (event.kind) {
      case 'grip':
        chef?.visual.playAction('pickup');
        if (chef) chef.oneShotUntilMs = now + ONE_SHOT_CLIP_MS;
        playCue('ingredient.pickup');
        return;
      case 'release':
        chef?.visual.playAction('putdown');
        if (chef) chef.oneShotUntilMs = now + ONE_SHOT_CLIP_MS;
        playCue('ingredient.place');
        return;
      case 'chop':
        chef?.visual.playAction('chop');
        if (chef) chef.oneShotUntilMs = now + ONE_SHOT_CLIP_MS;
        if (isLocal && this.sceneBuilder) this.sceneBuilder.knifeVisualRoot.visible = true;
        playCue('station.chop_crisp');
        return;
      case 'wash':
        chef?.visual.playAction('chop');
        if (chef) chef.oneShotUntilMs = now + ONE_SHOT_CLIP_MS;
        if (isLocal && this.sceneBuilder) this.sceneBuilder.knifeVisualRoot.visible = false;
        playCue('wash.scrub');
        return;
      case 'serve':
        playCue('order.deliver_success');
        return;
      case 'reject':
        if (isLocal) playCue('order.deliver_reject');
        return;
      case 'round_end':
        this.audio?.stopAllLoops();
        this.audio?.setMusic(null, { fadeSec: 0.6 });
        playCue('round.time_up');
        return;
      default:
        return;
    }
  }

  private detachActorAppearance(actorId: ActorId): void {
    const existing = this.appearanceAttachments.get(actorId);
    if (!existing) return;
    existing.detach();
    this.appearanceAttachments.delete(actorId);
  }

  private detachAllAppearances(): void {
    for (const attachment of this.appearanceAttachments.values()) {
      attachment.detach();
    }
    this.appearanceAttachments.clear();
    this.desiredAppearanceByActor.clear();
  }

  private syncSeatAppearances(): void {
    for (const actorId of ACTOR_IDS) {
      const seat = this.model.seats.find((entry) => entry.actorId === actorId);
      const desired = seat?.occupied ? parseChefAppearanceId(seat.chefId) ?? 'default' : 'default';
      if (seat?.occupied && seat.seat === this.model.seat && seat.chefId !== undefined) {
        this.chefAppearance = desired;
      }
      if (this.desiredAppearanceByActor.get(actorId) === desired) continue;

      this.desiredAppearanceByActor.set(actorId, desired);
      this.detachActorAppearance(actorId);
      if (isStaticChefAppearanceId(desired)) void this.attachActorAppearance(actorId, desired);
    }
  }

  private async attachActorAppearance(actorId: ActorId, desired: StaticChefAppearanceId): Promise<void> {
    const template = await this.loadStaticTemplate(desired);
    if (!template || this.disposed || this.desiredAppearanceByActor.get(actorId) !== desired) return;
    if (this.appearanceAttachments.get(actorId)?.id === desired) return;

    const chef = this.chefs.get(actorId);
    const rest = this.restPoses.get(actorId);
    if (!chef || !rest) return;
    try {
      this.appearanceAttachments.set(actorId, attachStaticChefAppearance(chef.instance.rigRoot, rest, template));
    } catch (error) {
      console.warn(`[Online16] Chef '${template.id}' attach failed for ${actorId}; default chef stays.`, error);
    }
  }

  private localSeatState(): OnlineSeatPublicState | null {
    return this.model.seats.find((s) => s.seat === this.model.seat) ?? null;
  }

  private peerSeatState(): OnlineSeatPublicState | null {
    return this.model.seats.find((s) => s.seat !== this.model.seat) ?? null;
  }

  private renderLobby(force: boolean): void {
    const lobby = this.lobby;
    if (!lobby) return;
    let state: OnlineLobbyViewModel;
    const errorFields = this.lobbyError
      ? { errorCode: this.lobbyError.code, errorMessage: this.lobbyError.message }
      : {};
    if (!this.model.roomCode || this.connectionMode === 'idle' || (this.connectionMode === 'joining' && !this.model.roomPhase)) {
      state = {
        mode: this.lobbyError ? 'error' : 'idle',
        visible: true,
        busy: this.lobbyBusy,
        statusMessage: this.lobbyBusy ? '방에 연결하는 중…' : undefined,
        ...errorFields
      };
    } else if (this.connectionMode === 'reconnecting') {
      const grace = this.localSeatState()?.graceRemainingSeconds;
      state = {
        mode: 'reconnecting',
        visible: true,
        roomCode: this.model.roomCode,
        statusMessage: '연결이 끊겨 다시 연결하는 중…',
        reconnectGraceSeconds:
          typeof grace === 'number' ? grace : Math.max(0, Math.ceil((this.reconnectDeadlineMs - performance.now()) / 1000))
      };
    } else if (this.connectionMode === 'error') {
      state = { mode: 'error', visible: true, roomCode: this.model.roomCode, ...errorFields };
    } else if (this.model.roomPhase === 'LOBBY') {
      const localSeatNumber = this.model.seat === 'P2' ? 2 : 1;
      const seats: OnlineLobbySeatViewModel[] = this.model.seats.map((s) => ({
        seat: s.seat === 'P2' ? 2 : 1,
        occupied: s.occupied,
        isLocal: s.seat === this.model.seat,
        chefId: parseChefAppearanceId(s.chefId) ?? 'default',
        ready: s.ready,
        connected: s.connection === 'connected'
      }));
      const everyoneReady = this.model.seats.length === 2 && this.model.seats.every((s) => s.occupied && s.ready && s.connection === 'connected');
      state = {
        mode: 'lobby',
        visible: true,
        roomCode: this.model.roomCode,
        localSeat: localSeatNumber,
        seats,
        isHost: this.model.seat === 'P1',
        localReady: this.localSeatState()?.ready ?? false,
        pendingChefId: this.pendingChefSelection?.id,
        canStartMatch: this.model.seat === 'P1' && everyoneReady,
        copiedFeedback: this.lobbyCopied,
        busy: this.lobbyBusy
      };
    } else {
      if (lobby.getRoot() && lobby.getState().visible !== false) {
        lobby.setState({ ...lobby.getState(), visible: false });
        lobby.hide();
      }
      this.lastLobbySig = 'hidden';
      return;
    }
    const sig = JSON.stringify(state);
    if (!force && sig === this.lastLobbySig) return;
    this.lastLobbySig = sig;
    lobby.setState(state);
    lobby.show();
  }

  private renderBanner(): void {
    const banner = this.banner;
    if (!banner) return;
    const inGame =
      this.model.roomCode !== null && (this.model.roomPhase === 'PLAYING' || this.model.roomPhase === 'ENDED');
    if (!inGame) {
      if (this.lastBannerSig !== 'hidden') {
        banner.hide();
        this.lastBannerSig = 'hidden';
      }
      return;
    }
    const peer = this.peerSeatState();
    const peerState: OnlinePeerConnectionState =
      peer?.connection === 'connected' ? 'connected' : peer?.connection === 'grace' ? 'reconnecting' : 'disconnected';
    const localState: OnlinePeerConnectionState =
      this.connectionMode === 'connected' ? 'connected' : this.connectionMode === 'reconnecting' ? 'reconnecting' : 'disconnected';
    const state = {
      visible: true,
      roomCode: this.model.roomCode ?? undefined,
      localSeat: (this.model.seat === 'P2' ? 2 : 1) as 1 | 2,
      localConnectionState: localState,
      peerConnectionState: peerState,
      reconnectGraceSeconds: peer?.graceRemainingSeconds ?? null,
      rttMs: this.rttMs
    };
    const sig = JSON.stringify(state);
    if (sig === this.lastBannerSig) return;
    this.lastBannerSig = sig;
    banner.update(state);
    banner.show();
  }

  private showNotice(text: string): void {
    const el = this.noticeEl;
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  }

  // -------------------------------------------------------------------------------------------
  // Frame
  // -------------------------------------------------------------------------------------------

  private handleResize(w: number, h: number): void {
    this.cameraRig?.resize(w, h);
    this.touchPad?.setPortraitLayout(h > w);
  }

  private tickFrame(rawDtSec: number, nowMs: number): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(0, Number.isFinite(rawDtSec) ? rawDtSec : 0), 0.1);
    this.lastFrameNowMs = nowMs;
    this.clock.tickLive(dt);

    this.pollInput(nowMs);
    // Flushes confirmed events (exactly once) and advances remote interpolation.
    const frameNow = performance.now();
    this.sync.update(frameNow);
    this.updateChefs(dt, frameNow, nowMs);
    this.updateStage(dt);
    this.renderBanner();
    if (this.connectionMode === 'reconnecting') this.renderLobby(false);

    const camera = this.cameraRig;
    if (camera && this.host) {
      camera.update();
      this.host.renderer.render(this.scene, camera.getActiveCamera());
    }
  }

  private updateChefs(dt: number, syncNowMs: number, frameNowMs: number): void {
    const inRoom = this.model.roomCode !== null && this.model.engine !== null;
    for (const chef of this.chefs.values()) {
      const actor = this.model.actors.find((a) => a.actorId === chef.actorId);
      const occupied = this.model.seats.find((s) => s.actorId === chef.actorId)?.occupied ?? false;
      chef.instance.actorRoot.visible = inRoom && occupied;
      if (!inRoom || !actor) continue;

      if (chef.actorId === this.model.actorId) {
        // Own chef: newest confirmed pose, lightly smoothed (no gameplay prediction).
        const target = this.sync.getChefPose(chef.actorId) ?? { x: actor.x, z: actor.z, yaw: actor.yawRad };
        const alpha = chef.placed ? 1 - Math.exp(-LOCAL_POSE_SMOOTHING_PER_SEC * dt) : 1;
        chef.displayX += (target.x - chef.displayX) * alpha;
        chef.displayZ += (target.z - chef.displayZ) * alpha;
        const dyaw = Math.atan2(Math.sin(target.yaw - chef.displayYaw), Math.cos(target.yaw - chef.displayYaw));
        chef.displayYaw += dyaw * alpha;
      } else {
        // Other seat: 100 ms interpolated confirmed pose.
        const pose = this.sync.getInterpolatedPose(chef.actorId, syncNowMs) ?? { x: actor.x, z: actor.z, yaw: actor.yawRad };
        chef.displayX = pose.x;
        chef.displayZ = pose.z;
        chef.displayYaw = pose.yaw;
      }
      chef.placed = true;
      chef.instance.actorRoot.position.set(chef.displayX, 0, chef.displayZ);
      chef.instance.actorRoot.rotation.set(0, chef.displayYaw, 0);

      const carrying = (this.model.engine?.heldItemsByActor?.[chef.actorId] ?? null) !== null;
      if (chef.visual.isPlayingOneShotAction() && frameNowMs >= chef.oneShotUntilMs) {
        chef.visual.setLocomotion(actor.isMoving, carrying, 1, true);
        if (chef.actorId === this.model.actorId && this.sceneBuilder) this.sceneBuilder.knifeVisualRoot.visible = false;
      } else {
        chef.visual.setLocomotion(actor.isMoving, carrying, Math.max(0.65, actor.speedUnitsPerSec / 3.8));
      }
      chef.visual.stepAndEvaluateEvents(dt);
    }
  }

  private updateStage(dt: number): void {
    const builder = this.sceneBuilder;
    if (!builder) return;
    const layout = this.layoutEngine.getActiveLayout();
    const localChef = this.model.actorId ? this.chefs.get(this.model.actorId) : undefined;
    builder.syncLayout(
      layout,
      this.scene,
      localChef?.visual.getSocket('carry_socket'),
      localChef?.visual.getSocket('hand_r_socket')
    );
    const engine = this.model.engine ?? this.layoutEngine.getSnapshot();
    const localActor = this.model.actorId;
    // The server snapshot's `heldItem` is chef_1's hand; show this seat's own hand instead.
    const view: Story16StateSnapshot =
      this.model.engine && localActor
        ? {
            ...engine,
            heldItem: engine.heldItemsByActor?.[localActor] ?? null,
            activeActorId: localActor
          }
        : engine;
    const nearest =
      localChef && this.model.engine
        ? this.layoutEngine.findNearestStation(localChef.displayX, localChef.displayZ, localChef.displayYaw)
        : null;
    const isChopping = localChef?.visual.getCurrentClip() === 'chop' && nearest?.kind === 'chopping_board';
    builder.syncDynamicState(view, nearest, dt, isChopping);

    const others = ACTOR_IDS.filter((id) => id !== localActor && this.model.engine).map((id) => ({
      actorId: id,
      socket: this.chefs.get(id)?.visual.getSocket('carry_socket'),
      item: this.model.engine?.heldItemsByActor?.[id] ?? null
    }));
    builder.syncOtherChefHeldVisuals(others);
    if (this.model.engine && this.hudLayer && !this.hudLayer.hidden) this.hud?.render(view, nearest);
  }

  // -------------------------------------------------------------------------------------------
  // Session storage (page reload → resume the same seat within the grace)
  // -------------------------------------------------------------------------------------------

  private readStoredSession(): { roomCode: string; sessionId: string } | null {
    try {
      const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { roomCode?: unknown; sessionId?: unknown };
      return typeof parsed.roomCode === 'string' && typeof parsed.sessionId === 'string'
        ? { roomCode: parsed.roomCode, sessionId: parsed.sessionId }
        : null;
    } catch {
      return null;
    }
  }

  private writeStoredSession(roomCode: string, sessionId: string): void {
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ roomCode, sessionId }));
    } catch {
      // Storage unavailable: reload simply joins again.
    }
  }

  private clearStoredSession(): void {
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore.
    }
  }

  // -------------------------------------------------------------------------------------------
  // Dispose
  // -------------------------------------------------------------------------------------------

  /** Releases everything exactly once (safe to call repeatedly). */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.staticTemplateAbort.abort();
    this.ready = false;
    this.clearReconnectTimer();
    this.stopRttProbe();
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    if (this.copiedTimer) clearTimeout(this.copiedTimer);
    this.noticeTimer = null;
    this.copiedTimer = null;
    for (const unsubscribe of this.unsubscribers.splice(0)) unsubscribe();
    this.transport.dispose();
    this.adapter = null;
    this.sync.reset();
    window.removeEventListener('pointerdown', this.onFirstGesture);
    window.removeEventListener('keydown', this.onFirstGesture);

    // Render loop first, then the scene that it drew.
    this.host?.dispose();
    this.host = null;
    this.viewportLayout?.dispose();
    this.viewportLayout = null;
    this.keyboard?.dispose();
    this.keyboard = null;
    this.touchPad?.dispose();
    this.touchPad = null;
    this.audio?.dispose();
    this.audio = null;
    this.lobby?.dispose();
    this.lobby = null;
    this.banner?.dispose();
    this.banner = null;
    this.hud?.dispose();
    this.hud = null;
    this.hudLayer?.remove();
    this.hudLayer = null;
    this.roundEnd?.dispose();
    this.roundEnd = null;
    this.noticeEl?.remove();
    this.noticeEl = null;

    this.detachAllAppearances();
    for (const chef of this.chefs.values()) {
      chef.visual.dispose();
      chef.instance.disposeInstanceOnly();
    }
    this.chefs.clear();
    this.restPoses.clear();
    for (const template of this.staticTemplates.values()) template.dispose();
    this.staticTemplates.clear();
    this.staticTemplateLoads.clear();
    this.sceneBuilder?.dispose();
    this.sceneBuilder = null;
    // The stage pack's templates are held by the builder: dispose it after the builder.
    this.stagePack?.dispose();
    this.stagePack = null;
    this.externalFxHookHandler = null;
    this.lighting?.dispose();
    this.lighting = null;
    this.cameraRig?.dispose();
    this.cameraRig = null;
    this.dispatcher.reset();
    this.assetStore.dispose();
  }
}
