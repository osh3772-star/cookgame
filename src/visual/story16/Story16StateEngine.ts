import type { KitchenAudioCue } from '../audio/KitchenAudioBus';
import type {
  Story16AudioEventListener,
  Story16AudioMaterial
} from './story16-audio-events';
import {
  assembly,
  buildBaseCatalog,
  foodKey,
  ingredient,
  prepared,
  processFood,
  type FoodNode
} from '../kitchen/kitchen-core';
import {
  BALLOON_STATIONS,
  RESTAURANT_STATIONS,
  buildOrderCard,
  createDefaultStory16TestRuleModule,
  getStageLayout
} from './story-1-6-config';
import { STORY16_CHEF_IDS } from './story-1-6-types';
import type {
  IStory16RuleModule,
  Story16DeliveryReceipt,
  Story16HeldItem,
  Story16OrderCard,
  Story16PlayPhase,
  Story16PreparedIngredientId,
  Story16RawIngredientId,
  Story16RecipeKind,
  Story16StageId,
  Story16StageLayout,
  Story16RoundSummary,
  Story16StateSnapshot,
  Story16StationRuntimeState,
  Story16StationSpec
} from './story-1-6-types';

const CHOP_REQUIRED_STEPS = 3;
const WASH_REQUIRED_STEPS = 2;
const RICE_COOK_DURATION_SEC = 2.2;

const BASE_CATALOG_BY_ID = new Map(buildBaseCatalog().map((r) => [r.id, foodKey(r.food)]));
const CANONICAL_FOOD_KEY_BY_RECIPE: Readonly<Record<Story16RecipeKind, string>> = {
  salad_lettuce: BASE_CATALOG_BY_ID.get('base.salad.lettuce') ?? '',
  salad_lettuce_tomato: BASE_CATALOG_BY_ID.get('base.salad.tomato') ?? '',
  salad_lettuce_tomato_cucumber: BASE_CATALOG_BY_ID.get('base.salad.cucumber') ?? '',
  sushi_cucumber: BASE_CATALOG_BY_ID.get('base.sushi.cucumber') ?? ''
};

function platedIngredientsToFoodKey(
  ingredients: readonly Story16PreparedIngredientId[]
): string | null {
  if (ingredients.length === 0) return null;
  const nodes: FoodNode[] = [];
  for (const id of ingredients) {
    if (id === 'nori') {
      nodes.push(ingredient('nori', 'ready'));
    } else if (id === 'cooked_rice') {
      nodes.push(processFood('boil', ingredient('rice', 'ready')));
    } else {
      nodes.push(prepared(id));
    }
  }
  const tree: FoodNode = nodes.length === 1 ? nodes[0] : assembly(...nodes);
  return foodKey(tree);
}

interface MutableStationState {
  itemOnSurface:
    | null
    | { kind: 'raw'; ingredient: Story16RawIngredientId; chopCount: number }
    | { kind: 'prepared'; ingredient: Story16PreparedIngredientId }
    | { kind: 'plate'; ingredients: Story16PreparedIngredientId[] }
    | { kind: 'dirty_plate'; washCount: number };
  cookingState: {
    input: 'rice_raw';
    elapsedSec: number;
    durationSec: number;
    ready: boolean;
  } | null;
}

function toPreparedIfRawReady(raw: Story16RawIngredientId): Story16PreparedIngredientId | null {
  if (raw === 'nori') return 'nori';
  return null;
}

function rawAfterChop(raw: Story16RawIngredientId): Story16PreparedIngredientId | null {
  switch (raw) {
    case 'lettuce_whole':
      return 'lettuce';
    case 'tomato_whole':
      return 'tomato';
    case 'cucumber_whole':
      return 'cucumber';
    default:
      return null;
  }
}

export function formatRemainingClock(seconds: number): string {
  if (!Number.isFinite(seconds) || Number.isNaN(seconds)) return '00:00';
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function sameIngredientSet(
  a: readonly Story16PreparedIngredientId[],
  b: readonly Story16PreparedIngredientId[]
): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, idx) => v === sb[idx]);
}

function ingredientLabelKo(id: Story16PreparedIngredientId | Story16RawIngredientId): string {
  switch (id) {
    case 'lettuce_whole':
      return '통양상추';
    case 'tomato_whole':
      return '통토마토';
    case 'cucumber_whole':
      return '통오이';
    case 'lettuce':
      return '손질 양상추';
    case 'tomato':
      return '손질 토마토';
    case 'cucumber':
      return '손질 오이';
    case 'nori':
      return '김(노리)';
    case 'rice_raw':
      return '생쌀';
    case 'cooked_rice':
      return '익힌 밥';
  }
}

/**
 * Pure deterministic gameplay state machine for Overcooked 2 Main Story 1-6.
 * Keeps stage transitions decoupled from countdown, order queue IDs, and score.
 */
export class Story16StateEngine {
  private ruleModule: IStory16RuleModule;
  private phase: Story16PlayPhase = 'READY';
  private stage: Story16StageId = 'balloon';
  private plateReturnMode: 'clean' | 'dirty' = 'clean';
  private countdownTriggerSource: string | null = null;
  private remainingSeconds: number;
  private score: number;
  private comboStreak = 0;
  private expiredOrderCount = 0;
  private spawnAccumulatorSec = 0;
  private spawnCursor = 0;
  private readonly triggeredAutoStages = new Set<Story16StageId>();
  private nextOrderSeq = 10;
  private roundEndSeq = 0;
  private cueListener: ((cue: KitchenAudioCue) => void) | null = null;
  private audioListener: Story16AudioEventListener | null = null;
  private audioEventSeq = 0;
  /** loopKey -> loop cue id, so start/stop are emitted exactly once per state change. */
  private readonly audioLoops = new Map<string, string>();
  /** Sink work activity: the water loop stops after a short idle gap, not on every frame. */
  private readonly washActivity = new Map<string, { idleSec: number; started: boolean }>();
  private timeWarningEmitted = false;
  /**
   * Served plates still owed back to the kitchen because every return/plate spot was occupied at
   * serve time. They land on the first free spot later (each tick), so no plate leaves the round.
   */
  private pendingPlateReturns = 0;

  private orderQueue: Story16OrderCard[];
  private readonly deliveredHistory: Story16DeliveryReceipt[] = [];
  /**
   * Two-chef play: one hand slot per chef. All existing interaction code reads/writes `heldItem`,
   * which always resolves to the active chef's slot, so items move between surfaces and exactly
   * one hand (never duplicated). Item objects are rebuilt with copied ingredient arrays on transfer.
   */
  private readonly heldItems = new Map<string, Story16HeldItem | null>(
    STORY16_CHEF_IDS.map((id) => [id, null])
  );
  /** Chefs in this session: chef_1/chef_2 by default; local co-op may configure up to chef_4. */
  private actorIds: readonly string[] = STORY16_CHEF_IDS;
  private activeActorId: string = STORY16_CHEF_IDS[0];
  private get heldItem(): Story16HeldItem | null {
    return this.heldItems.get(this.activeActorId) ?? null;
  }
  private set heldItem(item: Story16HeldItem | null) {
    this.heldItems.set(this.activeActorId, item);
  }
  private readonly stationStates = new Map<string, MutableStationState>();
  private lastActionMessage = 'READY? 시작 신호 대기 중 (04:10 · 0점)';

  constructor(initialRuleModule?: IStory16RuleModule) {
    this.ruleModule = initialRuleModule ?? createDefaultStory16TestRuleModule();
    this.remainingSeconds = this.ruleModule.initialRemainingSeconds;
    this.score = this.ruleModule.initialScore;
    this.orderQueue = this.ruleModule.createInitialOrderQueue(this.remainingSeconds);
    if (!this.orderQueue || this.orderQueue.length === 0) {
      this.orderQueue = [
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce', this.remainingSeconds),
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce_tomato', this.remainingSeconds),
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce_tomato_cucumber', this.remainingSeconds)
      ];
    }
    this.initializeAllStations();
  }

  public setPlateReturnMode(mode: 'clean' | 'dirty'): void {
    this.plateReturnMode = mode;
    this.lastActionMessage =
      mode === 'dirty'
        ? '접시 반납 모드: 설거지 필요(dirty_plate → 싱크대 C 2타)'
        : '접시 반납 모드: 바로 재사용(clean plate)';
  }

  public getPlateReturnMode(): 'clean' | 'dirty' {
    return this.plateReturnMode;
  }

  private initializeAllStations(): void {
    this.stopAllAudioLoops();
    this.stationStates.clear();
    const seen = new Set<string>();
    for (const s of [...BALLOON_STATIONS, ...RESTAURANT_STATIONS]) {
      if (seen.has(s.stationId)) continue;
      seen.add(s.stationId);
      const isInitialPlate = s.kind === 'plate_spawn';
      this.stationStates.set(s.stationId, {
        itemOnSurface: isInitialPlate ? { kind: 'plate', ingredients: [] } : null,
        cookingState: null
      });
    }
  }

  public allocateOrderId = (): string => {
    this.nextOrderSeq += 1;
    return `ord_test_${this.nextOrderSeq}`;
  };

  public replaceRuleModule(
    nextModule: IStory16RuleModule,
    options?: { readonly preserveActiveSession?: boolean }
  ): void {
    this.ruleModule = nextModule;
    // Apply initial rule state (04:10 / 0 score / rule initial orders) when still in READY phase before play starts,
    // or when explicitly requested (`preserveActiveSession === false`). Never wipe spawn/stage tracking when preserving an active session.
    const shouldResetInitialState =
      options?.preserveActiveSession === false ||
      (this.phase === 'READY' &&
        this.deliveredHistory.length === 0 &&
        !options?.preserveActiveSession);
    if (shouldResetInitialState) {
      this.spawnAccumulatorSec = 0;
      this.spawnCursor = 0;
      this.triggeredAutoStages.clear();
      this.remainingSeconds = nextModule.initialRemainingSeconds;
      this.score = nextModule.initialScore;
      this.orderQueue = nextModule.createInitialOrderQueue(this.remainingSeconds);
      this.comboStreak = 0;
      this.expiredOrderCount = 0;
      this.resetChefHands();
      this.lastActionMessage = `규칙 모듈 초기화 적용됨: ${nextModule.ruleModuleId} (${this.orderQueue.length}건)`;
      return;
    }
    this.lastActionMessage = `규칙 모듈 교체됨: ${nextModule.ruleModuleId}`;
  }

  public getActiveLayout(): Story16StageLayout {
    return getStageLayout(this.stage);
  }

  public getPhase(): Story16PlayPhase {
    return this.phase;
  }

  public getStage(): Story16StageId {
    return this.stage;
  }

  /** Active chef's hand (compatible with the single-chef callers). */
  public getHeldItem(): Story16HeldItem | null {
    return this.heldItem;
  }

  public getHeldItemFor(actorId: string): Story16HeldItem | null {
    return this.heldItems.get(actorId) ?? null;
  }

  public getActorIds(): readonly string[] {
    return this.actorIds;
  }

  /**
   * Local co-op 3–4 players: sets the session's chefs (first id is the observed default). Hands of
   * chefs that stay keep their item; removed chefs' items are dropped from play. Solo/2-player
   * sessions never call this and keep chef_1/chef_2.
   */
  public configureActors(actorIds: readonly string[]): void {
    const unique = [...new Set(actorIds.filter((id) => typeof id === 'string' && id.length > 0))];
    if (unique.length === 0) return;
    for (const id of [...this.heldItems.keys()]) {
      if (!unique.includes(id)) this.heldItems.delete(id);
    }
    for (const id of unique) {
      if (!this.heldItems.has(id)) this.heldItems.set(id, null);
    }
    this.actorIds = unique;
    if (!unique.includes(this.activeActorId)) this.activeActorId = unique[0];
  }

  public getActiveActorId(): string {
    return this.activeActorId;
  }

  /** Switches which chef's hand the interaction APIs use. Each hand keeps its item. */
  public setActiveActor(actorId: string): boolean {
    if (!this.heldItems.has(actorId)) return false;
    if (actorId !== this.activeActorId) {
      this.activeActorId = actorId;
      this.lastActionMessage = `셰프 교대: ${actorId} 조작 (V)`;
      this.emitAudioCue('player.switch', { entityId: actorId });
    }
    return true;
  }

  /**
   * Local co-op: runs the existing interaction for `actorId`'s hand without changing the observed
   * active chef. Each call touches exactly one hand, so two chefs can act in the same frame.
   */
  public interactAtPositionAs(
    actorId: string,
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): ReturnType<Story16StateEngine['interactAtPosition']> {
    if (!this.heldItems.has(actorId)) {
      return { ok: false, action: 'none', stationId: null, message: `알 수 없는 셰프: ${actorId}` };
    }
    const observed = this.activeActorId;
    this.activeActorId = actorId;
    try {
      return this.interactAtPosition(chefX, chefZ, yawRad);
    } finally {
      this.activeActorId = observed;
    }
  }

  /** Local co-op: chop/wash for `actorId`; board and sink progress stay per station. */
  public chopAtPositionAs(
    actorId: string,
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): ReturnType<Story16StateEngine['chopAtPosition']> {
    if (!this.heldItems.has(actorId)) {
      return { chopped: false, completed: false, stationId: null };
    }
    const observed = this.activeActorId;
    this.activeActorId = actorId;
    try {
      return this.chopAtPosition(chefX, chefZ, yawRad);
    } finally {
      this.activeActorId = observed;
    }
  }

  /**
   * Story 1-6 던지기 (T/Q 키):
   * 들고 있는 식재료(원재료/손질재료)를 바라보는 방향으로 던져 작업대, 도마, 냄비, 또는 접시에 전달합니다.
   * 접시나 오염 접시는 던질 수 없습니다.
   */
  public throwHeldItem(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly message: string;
    readonly targetStationId: string | null;
  } {
    if (this.phase === 'ENDED') {
      return { ok: false, message: '라운드 종료', targetStationId: null };
    }
    const held = this.heldItem;
    if (!held) {
      return { ok: false, message: '던질 재료를 들고 있지 않습니다.', targetStationId: null };
    }
    if (held.kind === 'plate' || held.kind === 'dirty_plate') {
      return { ok: false, message: '접시는 던질 수 없습니다.', targetStationId: null };
    }

    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    const layout = this.getActiveLayout();

    let targetStation: Story16StationSpec | null = null;
    let targetDist = Infinity;

    for (const s of layout.stations) {
      const dx = s.position[0] - chefX;
      const dz = s.position[2] - chefZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.4 || dist > 3.8) continue;
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot > 0.72 && dist < targetDist) {
        const st = this.stationStates.get(s.stationId);
        if (st) {
          if (s.kind === 'counter' && !st.itemOnSurface) {
            targetStation = s;
            targetDist = dist;
          } else if (
            s.kind === 'chopping_board' &&
            !st.itemOnSurface &&
            held.kind === 'raw' &&
            rawAfterChop(held.ingredient) !== null
          ) {
            targetStation = s;
            targetDist = dist;
          } else if (
            s.kind === 'stove_pot' &&
            !st.itemOnSurface &&
            held.kind === 'raw' &&
            held.ingredient === 'rice_raw'
          ) {
            targetStation = s;
            targetDist = dist;
          } else if (
            (s.kind === 'counter' || s.kind === 'plate_spawn' || s.kind === 'plate_return') &&
            st.itemOnSurface?.kind === 'plate' &&
            held.kind === 'prepared' &&
            !st.itemOnSurface.ingredients.includes(held.ingredient)
          ) {
            targetStation = s;
            targetDist = dist;
          }
        }
      }
    }

    if (targetStation) {
      const st = this.stationStates.get(targetStation.stationId)!;
      const targetHadPlate = st.itemOnSurface?.kind === 'plate';
      if (targetStation.kind === 'counter' && !st.itemOnSurface) {
        st.itemOnSurface =
          held.kind === 'raw'
            ? { kind: 'raw', ingredient: held.ingredient, chopCount: 0 }
            : held;
      } else if (targetStation.kind === 'chopping_board' && !st.itemOnSurface && held.kind === 'raw') {
        st.itemOnSurface = { kind: 'raw', ingredient: held.ingredient, chopCount: 0 };
      } else if (targetStation.kind === 'stove_pot' && held.kind === 'raw' && held.ingredient === 'rice_raw') {
        st.cookingState = {
          input: 'rice_raw',
          ready: false,
          elapsedSec: 0,
          durationSec: RICE_COOK_DURATION_SEC
        };
      } else if (st.itemOnSurface?.kind === 'plate' && held.kind === 'prepared') {
        st.itemOnSurface = {
          kind: 'plate',
          ingredients: [...st.itemOnSurface.ingredients, held.ingredient]
        };
      }
      this.heldItem = null;
      this.lastActionMessage = `${ingredientLabelKo(held.ingredient)} 던져서 ${targetStation.labelKo}에 안착! (T/Q)`;
      const throwMaterial =
        held.kind === 'raw' ? Story16StateEngine.audioMaterialForRaw(held.ingredient) : 'soft';
      this.emitAudioCue('ingredient.throw', { seed: this.audioEventSeq });
      if (targetStation.kind === 'stove_pot') {
        this.emitAudioCue('ingredient.insert_dry', {
          entityId: targetStation.stationId,
          material: 'dry'
        });
      } else if (targetHadPlate) {
        this.emitAudioCue('ingredient.combine', {
          entityId: targetStation.stationId,
          material: throwMaterial
        });
      } else {
        this.emitAudioCue('ingredient.place', {
          entityId: targetStation.stationId,
          material: throwMaterial
        });
      }
      return { ok: true, message: this.lastActionMessage, targetStationId: targetStation.stationId };
    }

    // 빈 카운터 방향으로 던지기
    let emptyCounter: Story16StationSpec | null = null;
    let emptyDist = Infinity;
    for (const s of layout.stations) {
      if (s.kind !== 'counter') continue;
      const st = this.stationStates.get(s.stationId);
      if (st && !st.itemOnSurface) {
        const dx = s.position[0] - chefX;
        const dz = s.position[2] - chefZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.4 && dist < 3.8) {
          const dot = (dx * fwdX + dz * fwdZ) / dist;
          if (dot > 0.65 && dist < emptyDist) {
            emptyDist = dist;
            emptyCounter = s;
          }
        }
      }
    }
    if (emptyCounter) {
      const st = this.stationStates.get(emptyCounter.stationId)!;
      st.itemOnSurface =
        held.kind === 'raw' ? { kind: 'raw', ingredient: held.ingredient, chopCount: 0 } : held;
      this.heldItem = null;
      this.lastActionMessage = `${ingredientLabelKo(held.ingredient)} 던져서 ${emptyCounter.labelKo}에 놓임 (T/Q)`;
      this.emitAudioCue('ingredient.throw', { seed: this.audioEventSeq });
      this.emitAudioCue('ingredient.place', {
        entityId: emptyCounter.stationId,
        material: held.kind === 'raw' ? Story16StateEngine.audioMaterialForRaw(held.ingredient) : 'soft'
      });
      return { ok: true, message: this.lastActionMessage, targetStationId: emptyCounter.stationId };
    }

    return { ok: false, message: '던질 방향에 받을 수 있는 작업대가 없습니다.', targetStationId: null };
  }

  /**
   * Optional sound-cue hook (Story 1-6 app wires KitchenAudioBus here). Called only at pickup,
   * board chop completion, successful serve, mismatched serve and round end. `null` removes it;
   * without a listener nothing happens. Listener errors never affect the round.
   */
  public setCueListener(listener: ((cue: KitchenAudioCue) => void) | null): void {
    this.cueListener = listener;
  }

  private emitCue(cue: KitchenAudioCue): void {
    const listener = this.cueListener;
    if (!listener) return;
    try {
      listener(cue);
    } catch {
      // Sound is feedback only; never let it break the engine.
    }
  }

  /**
   * Structured audio hook used by the page audio runtime. It reports confirmed state changes only:
   * no sound is emitted for rejected interactions, previews or re-delivered snapshots.
   */
  public setAudioEventListener(listener: Story16AudioEventListener | null): void {
    this.audioListener = listener;
  }

  private nextAudioEventId(): string {
    this.audioEventSeq += 1;
    return `s16:${this.audioEventSeq}`;
  }

  private emitAudioCue(
    cueId: string,
    detail: {
      readonly entityId?: string;
      readonly seed?: number;
      readonly material?: Story16AudioMaterial;
    } = {}
  ): void {
    const listener = this.audioListener;
    if (!listener) return;
    try {
      listener({
        kind: 'cue',
        cueId,
        eventId: this.nextAudioEventId(),
        entityId: detail.entityId,
        actorId: this.activeActorId,
        seed: detail.seed,
        material: detail.material
      });
    } catch {
      // Sound is feedback only.
    }
  }

  private emitAudioLoopStart(loopCueId: string, loopKey: string, entityId?: string): void {
    if (this.audioLoops.has(loopKey)) return;
    this.audioLoops.set(loopKey, loopCueId);
    const listener = this.audioListener;
    if (!listener) return;
    try {
      listener({
        kind: 'loop_start',
        loopCueId,
        loopKey,
        eventId: this.nextAudioEventId(),
        entityId
      });
    } catch {
      // Sound is feedback only.
    }
  }

  private emitAudioLoopStop(loopKey: string): void {
    if (!this.audioLoops.has(loopKey)) return;
    this.audioLoops.delete(loopKey);
    const listener = this.audioListener;
    if (!listener) return;
    try {
      listener({
        kind: 'loop_stop',
        loopKey,
        eventId: this.nextAudioEventId()
      });
    } catch {
      // Sound is feedback only.
    }
  }

  private stopAllAudioLoops(): void {
    for (const loopKey of [...this.audioLoops.keys()]) this.emitAudioLoopStop(loopKey);
    this.washActivity.clear();
  }

  /** Sound material for a raw ingredient, used to pick a chop/contact variant. */
  private static audioMaterialForRaw(ingredient: Story16RawIngredientId): Story16AudioMaterial {
    switch (ingredient) {
      case 'tomato_whole':
        return 'wet';
      case 'lettuce_whole':
      case 'cucumber_whole':
        return 'crisp';
      case 'nori':
        return 'soft';
      case 'rice_raw':
        return 'dry';
      default:
        return 'soft';
    }
  }

  private static audioMaterialForPrepared(
    ingredient: Story16PreparedIngredientId
  ): Story16AudioMaterial {
    switch (ingredient) {
      case 'tomato':
        return 'wet';
      case 'lettuce':
      case 'cucumber':
        return 'crisp';
      default:
        return 'soft';
    }
  }

  private static chopCueForRaw(ingredient: Story16RawIngredientId): string {
    const material = Story16StateEngine.audioMaterialForRaw(ingredient);
    if (material === 'wet') return 'station.chop_wet';
    if (material === 'soft') return 'station.chop_soft';
    return 'station.chop_crisp';
  }

  /** Empties every chef's hand and selects the first chef (preset / reset / session restart). */
  public resetChefHands(): void {
    for (const id of this.actorIds) this.heldItems.set(id, null);
    this.activeActorId = this.actorIds[0];
  }

  /** Clock reached 0 while PLAYING: end exactly once. */
  private endRound(): void {
    if (this.phase === 'ENDED') return;
    this.phase = 'ENDED';
    this.roundEndSeq += 1;
    this.emitCue('round_end');
    this.emitAudioCue('round.time_up', { entityId: `round:${this.roundEndSeq}` });
    this.stopAllAudioLoops();
    this.lastActionMessage = `라운드 종료 — 점수 ${this.score} · 배식 ${this.deliveredHistory.length} · 만료 ${this.expiredOrderCount}`;
  }

  public getRoundSummary(): Story16RoundSummary {
    return {
      score: this.score,
      deliveredCount: this.deliveredHistory.length,
      expiredOrderCount: this.expiredOrderCount,
      isTestScore: this.ruleModule.isTestConfigOnly,
      roundEndSeq: this.roundEndSeq
    };
  }

  /**
   * Retry: back to the current rule module's initial setup on balloon/READY — clock, score,
   * orders, stations/cooking, both hands, chef selection and delivery history are all reset.
   */
  public restartRound(): void {
    this.phase = 'READY';
    this.stage = 'balloon';
    this.roundEndSeq = 0;
    this.countdownTriggerSource = null;
    this.timeWarningEmitted = false;
    this.stopAllAudioLoops();
    this.spawnAccumulatorSec = 0;
    this.spawnCursor = 0;
    this.triggeredAutoStages.clear();
    this.remainingSeconds = this.ruleModule.initialRemainingSeconds;
    this.score = this.ruleModule.initialScore;
    this.orderQueue = this.ruleModule.createInitialOrderQueue(this.remainingSeconds);
    if (!this.orderQueue || this.orderQueue.length === 0) {
      this.orderQueue = [
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce', this.remainingSeconds),
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce_tomato', this.remainingSeconds),
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce_tomato_cucumber', this.remainingSeconds)
      ];
    }
    this.comboStreak = 0;
    this.expiredOrderCount = 0;
    this.deliveredHistory.length = 0;
    this.pendingPlateReturns = 0;
    this.initializeAllStations();
    this.resetChefHands();
    this.lastActionMessage = `다시 하기 — READY (${formatRemainingClock(this.remainingSeconds)} · ${this.score}점)`;
  }

  public startCountdown(triggerSource = 'manual_start_signal'): boolean {
    if (this.phase === 'PLAYING' || this.phase === 'ENDED') {
      return false;
    }
    this.phase = 'PLAYING';
    this.countdownTriggerSource = triggerSource;
    this.timeWarningEmitted = false;
    this.lastActionMessage = `카운트다운 시작 (${triggerSource}) — 첫 배식 전에도 타이머 감소`;
    this.emitAudioCue('round.go');
    return true;
  }

  /** QA helper (`?timeLeft=`): jumps remaining time without triggering spurious order expiries. */
  public setRemainingSecondsForQa(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const clamped = Math.max(0, Math.min(this.ruleModule.initialRemainingSeconds, seconds));
    this.remainingSeconds = clamped;
    this.orderQueue = this.orderQueue.map((card) => ({ ...card, createdAtRemainingSec: clamped }));
  }

  public resetToTestPreset(
    preset: 'salads_3' | 'ps4_163232' | 'ps4_163240' | 'coexistence_163254' = 'salads_3'
  ): void {
    const t = this.remainingSeconds;
    if (preset === 'salads_3') {
      this.orderQueue = this.ruleModule.createInitialOrderQueue(t);
    } else if (preset === 'ps4_163232') {
      this.orderQueue = [
        buildOrderCard('ord_163232_1', 'salad_lettuce', t),
        buildOrderCard('ord_163232_2', 'salad_lettuce_tomato', t)
      ];
    } else if (preset === 'ps4_163240') {
      this.orderQueue = [
        buildOrderCard('ord_163240_1', 'salad_lettuce', t),
        buildOrderCard('ord_163240_2', 'salad_lettuce_tomato_cucumber', t),
        buildOrderCard('ord_163240_3', 'salad_lettuce_tomato_cucumber', t),
        buildOrderCard('ord_163240_4', 'salad_lettuce_tomato', t)
      ];
    } else {
      this.orderQueue = [
        buildOrderCard('ord_163254_1', 'salad_lettuce', t),
        buildOrderCard('ord_163254_2', 'salad_lettuce_tomato_cucumber', t),
        buildOrderCard('ord_163254_3', 'salad_lettuce_tomato', t),
        buildOrderCard('ord_163254_4', 'sushi_cucumber', t)
      ];
    }
    // A preset starts from empty hands for both chefs with chef_1 selected.
    this.resetChefHands();
    this.lastActionMessage = `테스트 주문 큐 로드: ${preset} (${this.orderQueue.length}장)`;
  }

  public appendOrderCardForTest(recipeKind: Story16RecipeKind): Story16OrderCard {
    const card = buildOrderCard(this.allocateOrderId(), recipeKind, this.remainingSeconds);
    this.orderQueue = [...this.orderQueue, card];
    this.lastActionMessage = `주문 추가 [TEST]: ${card.labelKo} (${card.orderId})`;
    return card;
  }

  public ensureSushiOrderCoexistence(): void {
    const hasSalad = this.orderQueue.some((o) => o.recipeKind !== 'sushi_cucumber');
    if (!hasSalad) {
      this.orderQueue = [
        buildOrderCard(this.allocateOrderId(), 'salad_lettuce_tomato', this.remainingSeconds),
        ...this.orderQueue
      ];
    }
    if (!this.orderQueue.some((o) => o.recipeKind === 'sushi_cucumber')) {
      this.orderQueue = [
        ...this.orderQueue,
        buildOrderCard(this.allocateOrderId(), 'sushi_cucumber', this.remainingSeconds)
      ];
    }
    this.lastActionMessage = '샐러드 + 김/익힌 밥/오이 초밥 동시 표시 확인 상태';
  }

  /**
   * Stage transition handler (`balloon -> balloon_storm -> descent -> sushi_restaurant_after_crash`).
   * Strictly preserves remainingSeconds, score, deliveredHistory, and existing order IDs/items.
   */
  public transitionToStage(
    nextStage: Story16StageId,
    options: { readonly eventSource?: string; readonly autoInjectSushiCard?: boolean } = {}
  ): void {
    const prevStage = this.stage;
    this.stage = nextStage;
    this.triggeredAutoStages.add(nextStage);
    this.syncStationStatesToLayout();

    if (options.autoInjectSushiCard !== false) {
      this.orderQueue = this.ruleModule.onStageTransitionOrders(
        nextStage,
        this.orderQueue,
        this.remainingSeconds,
        this.allocateOrderId
      );
    }

    const src = options.eventSource ? ` [${options.eventSource}]` : '';
    this.lastActionMessage = `스테이지 전환${src}: ${prevStage} → ${nextStage} (시간·점수·기존 주문ID 유지)`;
  }

  /**
   * Keeps `stationStates` to the stations of the current stage layout. States of stations that are
   * not in the new layout are dropped: whatever sat on them (plates, ingredients) and any pot that
   * was cooking there are lost with the station, since that station no longer exists on this stage
   * (otherwise those invisible items still count for order readiness). Stations kept by the new
   * layout (balloon -> storm -> descent share the `balloon_*` ids) keep their state as-is. Stations
   * of the new layout without a state (e.g. the restaurant after the balloon stages pruned it) get
   * the same fresh state as round start (a clean plate on each plate spawn). Chef hands are untouched.
   */
  private syncStationStatesToLayout(): void {
    const stations = getStageLayout(this.stage).stations;
    const keep = new Set(stations.map((s) => s.stationId));
    for (const id of [...this.stationStates.keys()]) {
      if (keep.has(id)) continue;
      const removed = this.stationStates.get(id);
      if (removed?.cookingState) this.emitAudioLoopStop(`pot:${id}`);
      this.washActivity.delete(id);
      this.emitAudioLoopStop(`sink:${id}`);
      this.stationStates.delete(id);
    }
    for (const s of stations) {
      if (this.stationStates.has(s.stationId)) continue;
      this.stationStates.set(s.stationId, {
        itemOnSurface: s.kind === 'plate_spawn' ? { kind: 'plate', ingredients: [] } : null,
        cookingState: null
      });
    }
  }

  /**
   * Advances countdown (only when PLAYING), active cooking pots,
   * and optional measured rule timers (automatic transitions, periodic spawns, expiry).
   */
  public tick(dtSec: number): void {
    // ENDED freezes the round: no orders, cooking, scoring or stage schedule advance.
    if (!Number.isFinite(dtSec) || Number.isNaN(dtSec) || dtSec <= 0 || this.phase === 'ENDED') return;

    if (this.phase === 'PLAYING') {
      this.remainingSeconds = Math.max(0, this.remainingSeconds - dtSec);
      if (this.remainingSeconds <= 0) {
        this.endRound();
        return;
      }

      // Same 30-second threshold as the HUD urgency effect; it is a project cue, not an original
      // measured value.
      if (!this.timeWarningEmitted && this.remainingSeconds <= 30) {
        this.timeWarningEmitted = true;
        this.emitAudioCue('round.time_warning', { entityId: 'round' });
      }

      // 1. Optional automatic stage transitions supplied by external R rule pack
      const schedule = this.ruleModule.automaticStageSchedule;
      if (schedule && schedule.length > 0) {
        const sorted = [...schedule].sort((a, b) => b.atRemainingSeconds - a.atRemainingSeconds);
        for (const entry of sorted) {
          if (
            this.remainingSeconds <= entry.atRemainingSeconds &&
            !this.triggeredAutoStages.has(entry.targetStage)
          ) {
            this.triggeredAutoStages.add(entry.targetStage);
            if (this.stage !== entry.targetStage) {
              this.transitionToStage(entry.targetStage, { eventSource: 'r_rule_schedule' });
            }
          }
        }
      }

      // 2. Optional order expiry & penalty supplied by external R rule pack (Ch. 15.3 timer reset retention)
      const tipCfg = this.ruleModule.tipAndComboScoring;
      if (tipCfg && tipCfg.orderLifetimeSeconds > 0 && this.orderQueue.length > 0) {
        let expiredNow = 0;
        const updatedQueue = this.orderQueue.map((card) => {
          // A ticket expires exactly once: an already-expired card is never counted, penalised or
          // re-timed again (it stays on the board, servable, with lifecycle `expired` for good).
          if (card.lifecycle === 'expired') return card;
          const ageSec = card.createdAtRemainingSec - this.remainingSeconds;
          if (ageSec >= tipCfg.orderLifetimeSeconds) {
            expiredNow += 1;
            // Retention rule (Ch. 15.3): the card stays and its clock restarts once, at expiry.
            return { ...card, createdAtRemainingSec: this.remainingSeconds, lifecycle: 'expired' as const };
          }
          return card;
        });
        if (expiredNow > 0) {
          this.orderQueue = updatedQueue;
          this.expiredOrderCount += expiredNow;
          this.comboStreak = 0;
          const penalty = Number.isFinite(tipCfg.expiredPenaltyPoints) ? tipCfg.expiredPenaltyPoints : 0;
          this.score = Math.max(0, this.score - penalty * expiredNow);
          this.lastActionMessage = `주문 만료 재설정 (${expiredNow}건) — 콤보 초기화 (-${penalty * expiredNow})`;
          // One failure sound per tick, however many tickets expired together (reuses 'reject').
          this.emitCue('reject');
          this.emitAudioCue('order.expired', { entityId: 'orders', seed: expiredNow });
        }
      }

      // 3. Optional periodic order spawn supplied by external R rule pack
      const spawnCfg = this.ruleModule.periodicOrderSpawn;
      if (spawnCfg && spawnCfg.intervalSeconds > 0) {
        this.spawnAccumulatorSec += dtSec;
        while (this.spawnAccumulatorSec >= spawnCfg.intervalSeconds) {
          this.spawnAccumulatorSec -= spawnCfg.intervalSeconds;
          // Spawn room counts live tickets only: expired tickets stay on the board (retention rule,
          // still servable) but no longer block new orders, so the board never freezes on failures.
          // Cards without a lifecycle (initial cards / older snapshots) count as live.
          const liveTickets = this.orderQueue.filter((c) => c.lifecycle !== 'expired').length;
          if (liveTickets < spawnCfg.maxQueueSize) {
            const pool =
              this.stage === 'sushi_restaurant_after_crash'
                ? spawnCfg.restaurantPool
                : spawnCfg.balloonPool;
            if (pool.length > 0) {
              const recipe = pool[this.spawnCursor % pool.length];
              this.spawnCursor += 1;
              const card = buildOrderCard(this.allocateOrderId(), recipe, this.remainingSeconds);
              this.orderQueue = [...this.orderQueue, card];
              this.emitAudioCue('order.new', { entityId: card.orderId });
            }
          }
        }
      }
    }

    // Owed plates land as soon as a return/plate spot frees up (or a stage change offers new spots).
    this.flushPendingPlateReturns();

    const activeLayout = this.getActiveLayout();
    for (const spec of activeLayout.stations) {
      if (spec.kind !== 'stove_pot') continue;
      const st = this.stationStates.get(spec.stationId);
      if (st?.cookingState && !st.cookingState.ready) {
        st.cookingState.elapsedSec += dtSec;
        if (st.cookingState.elapsedSec >= st.cookingState.durationSec) {
          st.cookingState.elapsedSec = st.cookingState.durationSec;
          st.cookingState.ready = true;
          this.lastActionMessage = `${spec.labelKo} 밥 짓기 완료! 접시로 옮기세요.`;
          this.emitAudioCue('cook.ready', { entityId: spec.stationId });
          this.emitAudioLoopStop(`pot:${spec.stationId}`);
        }
      }
    }

    // Wash water is a state loop, but the engine has no "work hold" event. A short idle gap after
    // the last scrub hit ends it, so a player walking away never leaves water running.
    if (this.washActivity.size > 0) {
      for (const [stationId, activity] of [...this.washActivity]) {
        activity.idleSec += dtSec;
        if (activity.started && activity.idleSec > 0.45) {
          activity.started = false;
          this.emitAudioLoopStop(`sink:${stationId}`);
          this.emitAudioCue('wash.stop', { entityId: stationId });
        }
        if (!activity.started && activity.idleSec > 2) this.washActivity.delete(stationId);
      }
    }
  }

  public findNearestStation(
    chefX: number,
    chefZ: number,
    yawRad = 0,
    maxDist = 1.65
  ): Story16StationSpec | null {
    const layout = this.getActiveLayout();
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
      const facingPenalty = (1 - dot) * 0.12;
      const totalScore = dist + facingPenalty;
      if (totalScore < bestScore) {
        bestScore = totalScore;
        best = s;
      }
    }
    return best;
  }

  /**
   * Executes Space-key interaction at the nearest reachable station.
   */
  public interactAtPosition(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly action:
      | 'pickup_ingredient'
      | 'pickup_plate'
      | 'pickup_dirty_plate'
      | 'place_on_board'
      | 'place_in_pot'
      | 'place_dirty_in_sink'
      | 'scoop_cooked_rice'
      | 'add_to_plate'
      | 'place_item_on_station'
      | 'served_order'
      | 'trashed'
      | 'none';
    readonly stationId: string | null;
    readonly message: string;
    readonly servedReceipt?: Story16DeliveryReceipt;
  } {
    if (this.phase === 'ENDED') {
      return { ok: false, action: 'none', stationId: null, message: '라운드 종료 — 다시 하기를 선택하세요.' };
    }
    const station = this.findNearestStation(chefX, chefZ, yawRad);
    if (!station) {
      return {
        ok: false,
        action: 'none',
        stationId: null,
        message: '주변에 상호작용할 작업대가 없습니다.'
      };
    }
    const st = this.stationStates.get(station.stationId)!;

    // 1. Trash disposal
    if (station.kind === 'trash') {
      if (!this.heldItem) {
        return {
          ok: false,
          action: 'none',
          stationId: station.stationId,
          message: '버릴 재료가 없습니다.'
        };
      }
      if (this.heldItem.kind === 'plate') {
        this.heldItem = { kind: 'plate', ingredients: [] };
        this.lastActionMessage = '접시 내용물을 비웠습니다.';
      } else {
        this.heldItem = null;
        this.lastActionMessage = '재료를 폐기했습니다.';
      }
      this.emitAudioCue('trash.food', { entityId: station.stationId });
      return {
        ok: true,
        action: 'trashed',
        stationId: station.stationId,
        message: this.lastActionMessage
      };
    }

    // 2. Service pass submission
    if (station.kind === 'service_pass') {
      if (!this.heldItem || this.heldItem.kind !== 'plate') {
        return {
          ok: false,
          action: 'none',
          stationId: station.stationId,
          message: '완성된 접시를 들고 배식대에 제출하세요.'
        };
      }
      const res = this.submitPlatedIngredients(this.heldItem.ingredients);
      if (!res.matched || !res.receipt) {
        this.lastActionMessage = `주문 불일치 (${this.heldItem.ingredients.join('+') || '빈 접시'})`;
        this.emitCue('reject');
        this.emitAudioCue('order.deliver_reject', { entityId: station.stationId });
        return {
          ok: false,
          action: 'none',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }
      this.heldItem = null;
      this.spawnCleanPlateOnReturn();
      this.lastActionMessage = `배식 완료: ${res.receipt.labelKo} (+${res.receipt.scoreDelta} TEST 점수)`;
      this.emitCue('serve');
      this.emitAudioCue('order.deliver_success', {
        entityId: res.receipt.orderId,
        seed: this.comboStreak
      });
      return {
        ok: true,
        action: 'served_order',
        stationId: station.stationId,
        message: this.lastActionMessage,
        servedReceipt: res.receipt
      };
    }

    // 3. Ingredient crate pickup (raw choppables, or instant-ready nori, or raw rice)
    if (station.kind === 'crate' && station.crateIngredient) {
      if (this.heldItem) {
        return {
          ok: false,
          action: 'none',
          stationId: station.stationId,
          message: '양손에 이미 물건이 있습니다.'
        };
      }
      const readyImmediate = toPreparedIfRawReady(station.crateIngredient);
      this.heldItem = readyImmediate
        ? { kind: 'prepared', ingredient: readyImmediate }
        : { kind: 'raw', ingredient: station.crateIngredient };
      this.lastActionMessage = `${station.labelKo}에서 ${ingredientLabelKo(station.crateIngredient)} 꺼냄`;
      this.emitCue('pickup');
      this.emitAudioCue('ingredient.take_source', {
        entityId: station.stationId,
        material: Story16StateEngine.audioMaterialForRaw(station.crateIngredient)
      });
      return {
        ok: true,
        action: 'pickup_ingredient',
        stationId: station.stationId,
        message: this.lastActionMessage
      };
    }

    // 4. Stove pot (`rice_raw -> cooked_rice`)
    if (station.kind === 'stove_pot') {
      if (this.heldItem?.kind === 'raw' && this.heldItem.ingredient === 'rice_raw' && !st.cookingState) {
        this.heldItem = null;
        st.cookingState = {
          input: 'rice_raw',
          elapsedSec: 0,
          durationSec: RICE_COOK_DURATION_SEC,
          ready: false
        };
        this.lastActionMessage = `${station.labelKo}에 생쌀 투입 (가열 시작)`;
        this.emitAudioCue('ingredient.insert_dry', {
          entityId: station.stationId,
          material: 'dry'
        });
        this.emitAudioLoopStart('cook.boil', `pot:${station.stationId}`, station.stationId);
        return {
          ok: true,
          action: 'place_in_pot',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }
      if (st.cookingState?.ready) {
        if (this.heldItem?.kind === 'plate') {
          if (!this.heldItem.ingredients.includes('cooked_rice')) {
            this.heldItem = {
              kind: 'plate',
              ingredients: [...this.heldItem.ingredients, 'cooked_rice']
            };
            st.cookingState = null;
            this.lastActionMessage = '들고 있는 접시에 익힌 밥을 담았습니다.';
            this.emitAudioCue('ingredient.transfer_portion', {
              entityId: station.stationId,
              material: 'soft'
            });
            this.emitAudioLoopStop(`pot:${station.stationId}`);
            return {
              ok: true,
              action: 'scoop_cooked_rice',
              stationId: station.stationId,
              message: this.lastActionMessage
            };
          }
        } else if (!this.heldItem) {
          this.heldItem = { kind: 'prepared', ingredient: 'cooked_rice' };
          st.cookingState = null;
          this.lastActionMessage = '익힌 밥을 꺼냈습니다.';
          this.emitCue('pickup');
          this.emitAudioCue('ingredient.pickup', {
            entityId: station.stationId,
            material: 'soft'
          });
          this.emitAudioLoopStop(`pot:${station.stationId}`);
          return {
            ok: true,
            action: 'scoop_cooked_rice',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
      }
      const potDuration = st.cookingState && st.cookingState.durationSec > 0 ? st.cookingState.durationSec : 1;
      const potPct = st.cookingState ? Math.min(100, Math.max(0, Math.round((st.cookingState.elapsedSec / potDuration) * 100))) : 0;
      return {
        ok: false,
        action: 'none',
        stationId: station.stationId,
        message: st.cookingState
          ? st.cookingState.ready
            ? '밥이 다 익었습니다 (빈 손이나 접시로 꺼내세요).'
            : `밥 짓는 중 (${potPct}%)`
          : '생쌀을 들고 밥솥에 넣으세요.'
      };
    }

    // 5. Chopping board interactions
    if (station.kind === 'chopping_board') {
      if (
        !st.itemOnSurface &&
        this.heldItem?.kind === 'raw' &&
        rawAfterChop(this.heldItem.ingredient) !== null
      ) {
        st.itemOnSurface = {
          kind: 'raw',
          ingredient: this.heldItem.ingredient,
          chopCount: 0
        };
        this.heldItem = null;
        this.lastActionMessage = `${station.labelKo}에 ${ingredientLabelKo(st.itemOnSurface.ingredient)} 올림 (C로 썰기)`;
        this.emitAudioCue('ingredient.place', {
          entityId: station.stationId,
          material: Story16StateEngine.audioMaterialForRaw(st.itemOnSurface.ingredient)
        });
        return {
          ok: true,
          action: 'place_on_board',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }

      if (st.itemOnSurface?.kind === 'prepared') {
        const prep = st.itemOnSurface.ingredient;
        if (!this.heldItem) {
          this.heldItem = { kind: 'prepared', ingredient: prep };
          st.itemOnSurface = null;
          this.lastActionMessage = `${ingredientLabelKo(prep)} 집음`;
          this.emitCue('pickup');
          this.emitAudioCue('ingredient.pickup', {
            entityId: station.stationId,
            material: Story16StateEngine.audioMaterialForPrepared(prep)
          });
          return {
            ok: true,
            action: 'pickup_ingredient',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
        if (this.heldItem.kind === 'plate' && !this.heldItem.ingredients.includes(prep)) {
          this.heldItem = {
            kind: 'plate',
            ingredients: [...this.heldItem.ingredients, prep]
          };
          st.itemOnSurface = null;
          this.lastActionMessage = `접시에 ${ingredientLabelKo(prep)} 추가함`;
          this.emitAudioCue('ingredient.combine', {
            entityId: station.stationId,
            material: Story16StateEngine.audioMaterialForPrepared(prep)
          });
          return {
            ok: true,
            action: 'add_to_plate',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
      }

      if (st.itemOnSurface?.kind === 'raw' && !this.heldItem && st.itemOnSurface.chopCount === 0) {
        this.heldItem = { kind: 'raw', ingredient: st.itemOnSurface.ingredient };
        st.itemOnSurface = null;
        this.lastActionMessage = `${ingredientLabelKo(this.heldItem.ingredient)} 다시 집음`;
        this.emitCue('pickup');
        this.emitAudioCue('ingredient.pickup', {
          entityId: station.stationId,
          material: Story16StateEngine.audioMaterialForRaw(this.heldItem.ingredient)
        });
        return {
          ok: true,
          action: 'pickup_ingredient',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }
      return {
        ok: false,
        action: 'none',
        stationId: station.stationId,
        message: '도마에 손질할 통재료를 올리거나 C 키로 써세요.'
      };
    }

    // 6. Plates / counters / plate_return / sink
    if (
      station.kind === 'plate_spawn' ||
      station.kind === 'plate_return' ||
      station.kind === 'counter' ||
      station.kind === 'sink'
    ) {
      // Place dirty plate into sink for washing (`163240.png` chef washing plate at sink)
      if (station.kind === 'sink' && this.heldItem?.kind === 'dirty_plate' && !st.itemOnSurface) {
        st.itemOnSurface = { kind: 'dirty_plate', washCount: 0 };
        this.heldItem = null;
        this.lastActionMessage = `${station.labelKo}에 오염 접시 올림 (C로 2회 설거지)`;
        this.emitAudioCue('plate.place', { entityId: station.stationId, material: 'ceramic' });
        return {
          ok: true,
          action: 'place_dirty_in_sink',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }

      // Guard against plating ingredients onto an unwashed dirty plate
      if (this.heldItem?.kind === 'prepared' && st.itemOnSurface?.kind === 'dirty_plate') {
        return {
          ok: false,
          action: 'none',
          stationId: station.stationId,
          message: '오염 접시는 싱크대(C 2회)에서 씻은 뒤 사용하세요.'
        };
      }

      // Combine held prepared ingredient onto counter plate
      if (this.heldItem?.kind === 'prepared' && st.itemOnSurface?.kind === 'plate') {
        const prep = this.heldItem.ingredient;
        if (st.itemOnSurface.ingredients.includes(prep)) {
          return {
            ok: false,
            action: 'none',
            stationId: station.stationId,
            message: `접시에 이미 ${ingredientLabelKo(prep)}가 담겨 있습니다.`
          };
        }
        st.itemOnSurface = {
          kind: 'plate',
          ingredients: [...st.itemOnSurface.ingredients, prep]
        };
        this.heldItem = null;
        this.lastActionMessage = `접시에 ${ingredientLabelKo(prep)} 올림 (${st.itemOnSurface.ingredients.length}종)`;
        this.emitAudioCue('ingredient.combine', {
          entityId: station.stationId,
          material: Story16StateEngine.audioMaterialForPrepared(prep)
        });
        return {
          ok: true,
          action: 'add_to_plate',
          stationId: station.stationId,
          message: this.lastActionMessage
        };
      }

      // Combine counter prepared ingredient onto held plate
      if (this.heldItem?.kind === 'plate' && st.itemOnSurface?.kind === 'prepared') {
        const prep = st.itemOnSurface.ingredient;
        if (!this.heldItem.ingredients.includes(prep)) {
          this.heldItem = {
            kind: 'plate',
            ingredients: [...this.heldItem.ingredients, prep]
          };
          st.itemOnSurface = null;
          this.lastActionMessage = `손에 든 접시에 ${ingredientLabelKo(prep)} 담음`;
          this.emitAudioCue('ingredient.combine', {
            entityId: station.stationId,
            material: Story16StateEngine.audioMaterialForPrepared(prep)
          });
          return {
            ok: true,
            action: 'add_to_plate',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
      }

      // Pick up from station surface
      if (!this.heldItem && st.itemOnSurface) {
        if (st.itemOnSurface.kind === 'dirty_plate' && st.itemOnSurface.washCount === 0) {
          this.heldItem = { kind: 'dirty_plate' };
          st.itemOnSurface = null;
          this.lastActionMessage = '오염 접시 집음 (싱크대로 가져가세요)';
          this.emitCue('pickup');
          this.emitAudioCue('plate.pickup', { entityId: station.stationId, material: 'ceramic' });
          return {
            ok: true,
            action: 'pickup_dirty_plate',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
        if (st.itemOnSurface.kind === 'plate') {
          this.heldItem = { kind: 'plate', ingredients: [...st.itemOnSurface.ingredients] };
          st.itemOnSurface = null;
          this.lastActionMessage = `접시 집음 (${this.heldItem.ingredients.length}종 재료)`;
          this.emitCue('pickup');
          this.emitAudioCue('plate.pickup', { entityId: station.stationId, material: 'ceramic' });
          return {
            ok: true,
            action: 'pickup_plate',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
        if (st.itemOnSurface.kind === 'prepared') {
          this.heldItem = { kind: 'prepared', ingredient: st.itemOnSurface.ingredient };
          st.itemOnSurface = null;
          this.lastActionMessage = `${ingredientLabelKo(this.heldItem.ingredient)} 집음`;
          this.emitCue('pickup');
          this.emitAudioCue('ingredient.pickup', {
            entityId: station.stationId,
            material: Story16StateEngine.audioMaterialForPrepared(this.heldItem.ingredient)
          });
          return {
            ok: true,
            action: 'pickup_ingredient',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
      }

      // Place held item on empty surface
      if (this.heldItem && !st.itemOnSurface) {
        if (this.heldItem.kind === 'dirty_plate') {
          st.itemOnSurface = { kind: 'dirty_plate', washCount: 0 };
          this.heldItem = null;
          this.lastActionMessage = `${station.labelKo}에 오염 접시 내려놓음`;
          this.emitAudioCue('plate.place', { entityId: station.stationId, material: 'ceramic' });
          return {
            ok: true,
            action: 'place_item_on_station',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
        if (this.heldItem.kind === 'plate') {
          const isCleanPlateStack =
            this.heldItem.ingredients.length === 0 &&
            (station.kind === 'plate_spawn' || station.kind === 'plate_return');
          st.itemOnSurface = { kind: 'plate', ingredients: [...this.heldItem.ingredients] };
          this.heldItem = null;
          this.lastActionMessage = `${station.labelKo}에 접시 내려놓음`;
          this.emitAudioCue(isCleanPlateStack ? 'plate.stack' : 'plate.place', {
            entityId: station.stationId,
            material: 'ceramic'
          });
          return {
            ok: true,
            action: 'place_item_on_station',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
        if (this.heldItem.kind === 'prepared') {
          st.itemOnSurface = { kind: 'prepared', ingredient: this.heldItem.ingredient };
          this.heldItem = null;
          this.lastActionMessage = `${station.labelKo}에 ${ingredientLabelKo(st.itemOnSurface.ingredient)} 놓음`;
          this.emitAudioCue('ingredient.place', {
            entityId: station.stationId,
            material: Story16StateEngine.audioMaterialForPrepared(st.itemOnSurface.ingredient)
          });
          return {
            ok: true,
            action: 'place_item_on_station',
            stationId: station.stationId,
            message: this.lastActionMessage
          };
        }
      }
    }

    return {
      ok: false,
      action: 'none',
      stationId: station.stationId,
      message: `${station.labelKo}: 현재 상태에서 수행할 작업 없음`
    };
  }

  /**
   * Executes C-key chop at the nearest chopping board (3 hits)
   * OR dishwashing at the nearest sink with a dirty plate (2 hits).
   */
  public chopAtPosition(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly chopped: boolean;
    readonly completed: boolean;
    readonly actionKind?: 'chop' | 'wash';
    readonly stationId: string | null;
    readonly resultIngredient?: Story16PreparedIngredientId;
    readonly workPoint?: readonly [number, number, number];
  } {
    if (this.phase === 'ENDED') {
      return { chopped: false, completed: false, stationId: null };
    }
    const layout = this.getActiveLayout();

    // Check sink first if a dirty plate sits inside it nearby
    let bestSink: Story16StationSpec | null = null;
    let bestSinkDist = Infinity;
    for (const s of layout.stations) {
      if (s.kind !== 'sink') continue;
      const dist = Math.hypot(s.position[0] - chefX, s.position[2] - chefZ);
      const stCheck = this.stationStates.get(s.stationId);
      if (dist <= 1.65 && stCheck?.itemOnSurface?.kind === 'dirty_plate' && dist < bestSinkDist) {
        bestSinkDist = dist;
        bestSink = s;
      }
    }
    if (bestSink) {
      const stSink = this.stationStates.get(bestSink.stationId)!;
      if (stSink.itemOnSurface?.kind === 'dirty_plate') {
        const nextWash = stSink.itemOnSurface.washCount + 1;
        const activity = this.washActivity.get(bestSink.stationId) ?? { idleSec: 0, started: false };
        activity.idleSec = 0;
        this.washActivity.set(bestSink.stationId, activity);
        if (!activity.started) {
          activity.started = true;
          this.emitAudioCue('wash.start', { entityId: bestSink.stationId });
          this.emitAudioLoopStart('wash.water', `sink:${bestSink.stationId}`, bestSink.stationId);
        }
        this.emitAudioCue('wash.scrub', { entityId: bestSink.stationId, seed: nextWash });
        if (nextWash >= WASH_REQUIRED_STEPS) {
          stSink.itemOnSurface = { kind: 'plate', ingredients: [] };
          this.lastActionMessage = `${bestSink.labelKo} 설거지 완료! 깨끗한 접시 생성`;
          this.emitAudioCue('wash.complete', { entityId: bestSink.stationId });
          this.emitAudioLoopStop(`sink:${bestSink.stationId}`);
          this.emitAudioCue('wash.stop', { entityId: bestSink.stationId });
          this.washActivity.delete(bestSink.stationId);
          return {
            chopped: true,
            completed: true,
            actionKind: 'wash',
            stationId: bestSink.stationId,
            workPoint: bestSink.workPoint
          };
        }
        stSink.itemOnSurface = { kind: 'dirty_plate', washCount: nextWash };
        this.lastActionMessage = `${bestSink.labelKo} 설거지 중 (${nextWash}/${WASH_REQUIRED_STEPS})`;
        return {
          chopped: true,
          completed: false,
          actionKind: 'wash',
          stationId: bestSink.stationId,
          workPoint: bestSink.workPoint
        };
      }
    }

    let bestBoard: Story16StationSpec | null = null;
    let bestDist = Infinity;
    for (const s of layout.stations) {
      if (s.kind !== 'chopping_board') continue;
      const dist = Math.hypot(s.position[0] - chefX, s.position[2] - chefZ);
      if (dist <= 1.65) {
        const inv = dist > 1e-4 ? 1 / dist : 0;
        const dot =
          ((s.position[0] - chefX) * Math.sin(yawRad) +
            (s.position[2] - chefZ) * Math.cos(yawRad)) *
          inv;
        const score = dist + (1 - dot) * 0.12;
        if (score < bestDist) {
          bestDist = score;
          bestBoard = s;
        }
      }
    }

    if (!bestBoard) {
      return { chopped: false, completed: false, stationId: null };
    }
    const st = this.stationStates.get(bestBoard.stationId)!;
    if (st.itemOnSurface?.kind !== 'raw') {
      return { chopped: false, completed: false, stationId: bestBoard.stationId };
    }

    const nextCount = st.itemOnSurface.chopCount + 1;
    const chopMaterial = Story16StateEngine.audioMaterialForRaw(st.itemOnSurface.ingredient);
    this.emitAudioCue(Story16StateEngine.chopCueForRaw(st.itemOnSurface.ingredient), {
      entityId: bestBoard.stationId,
      seed: nextCount,
      material: chopMaterial
    });
    if (nextCount >= CHOP_REQUIRED_STEPS) {
      const done = rawAfterChop(st.itemOnSurface.ingredient);
      if (!done) {
        return { chopped: false, completed: false, stationId: bestBoard.stationId };
      }
      st.itemOnSurface = { kind: 'prepared', ingredient: done };
      this.lastActionMessage = `${bestBoard.labelKo} 썰기 완료: ${ingredientLabelKo(done)}!`;
      this.emitCue('chop');
      this.emitAudioCue('station.chop_complete', {
        entityId: bestBoard.stationId,
        material: chopMaterial
      });
      return {
        chopped: true,
        completed: true,
        actionKind: 'chop',
        stationId: bestBoard.stationId,
        resultIngredient: done,
        workPoint: bestBoard.workPoint
      };
    }

    st.itemOnSurface = {
      kind: 'raw',
      ingredient: st.itemOnSurface.ingredient,
      chopCount: nextCount
    };
    this.lastActionMessage = `${bestBoard.labelKo} 썰기 (${nextCount}/${CHOP_REQUIRED_STEPS})`;
    return {
      chopped: true,
      completed: false,
      actionKind: 'chop',
      stationId: bestBoard.stationId,
      workPoint: bestBoard.workPoint
    };
  }

  private submitPlatedIngredients(ingredients: readonly Story16PreparedIngredientId[]): {
    matched: boolean;
    receipt?: Story16DeliveryReceipt;
  } {
    const platedFoodKey = platedIngredientsToFoodKey(ingredients);

    // Select the matching order with least remaining lifetime (highest createdAtRemainingSec, tie-break by index — Ch. 15.4)
    let matchIndex = -1;
    let oldestCreatedSec = -Infinity;
    for (let i = 0; i < this.orderQueue.length; i++) {
      const card = this.orderQueue[i];
      const matchesCanonical =
        Boolean(CANONICAL_FOOD_KEY_BY_RECIPE[card.recipeKind]) &&
        CANONICAL_FOOD_KEY_BY_RECIPE[card.recipeKind] === platedFoodKey;
      const matchesIngredients = sameIngredientSet(card.requiredIngredients, ingredients);
      if (matchesIngredients || (matchesCanonical && platedFoodKey !== null)) {
        if (card.createdAtRemainingSec > oldestCreatedSec) {
          oldestCreatedSec = card.createdAtRemainingSec;
          matchIndex = i;
        }
      }
    }
    if (matchIndex < 0) {
      this.comboStreak = 0;
      return { matched: false };
    }

    const matchedCard = this.orderQueue[matchIndex];
    this.orderQueue = [
      ...this.orderQueue.slice(0, matchIndex),
      ...this.orderQueue.slice(matchIndex + 1)
    ];

    this.comboStreak += 1;
    const scoreEntry = this.ruleModule.getDeliveryScore(matchedCard.recipeKind);
    let totalDelta = Number.isFinite(scoreEntry.delta) ? scoreEntry.delta : 0;
    const tipCfg = this.ruleModule.tipAndComboScoring;
    if (tipCfg) {
      const elapsedSec = Math.max(0, matchedCard.createdAtRemainingSec - this.remainingSeconds);
      const lifetime = Number.isFinite(tipCfg.orderLifetimeSeconds) && tipCfg.orderLifetimeSeconds > 0
        ? tipCfg.orderLifetimeSeconds
        : 1;
      const lifeRatio = Math.max(0, Math.min(1, 1 - elapsedSec / lifetime));
      const maxTip = Number.isFinite(tipCfg.tipPerOrderMax) ? tipCfg.tipPerOrderMax : 0;
      // An expired ticket earns no tip: its clock was restarted at expiry (retention rule), so the
      // life ratio would otherwise read as fresh and pay a full tip. Base score is still paid.
      const baseTip = matchedCard.lifecycle === 'expired' ? 0 : Math.round(maxTip * lifeRatio);
      const maxCombo = Number.isFinite(tipCfg.maxComboMultiplier) ? tipCfg.maxComboMultiplier : 1;
      const comboMult = Math.min(maxCombo, Math.max(1, this.comboStreak));
      const bonus = baseTip * comboMult;
      if (Number.isFinite(bonus)) totalDelta += bonus;
    }

    this.score = Math.max(0, Math.round(Number.isFinite(this.score + totalDelta) ? this.score + totalDelta : this.score));

    const receipt: Story16DeliveryReceipt = {
      orderId: matchedCard.orderId,
      recipeKind: matchedCard.recipeKind,
      labelKo: matchedCard.labelKo,
      scoreDelta: totalDelta,
      remainingSecondsAtServe: this.remainingSeconds,
      stageAtServe: this.stage,
      isTestScoreDelta: true
    };
    this.deliveredHistory.push(receipt);

    return { matched: true, receipt };
  }

  /** A served plate comes back now if a return/plate spot is free, otherwise as soon as one is. */
  private spawnCleanPlateOnReturn(): void {
    this.pendingPlateReturns += 1;
    this.flushPendingPlateReturns();
  }

  private flushPendingPlateReturns(): void {
    if (this.pendingPlateReturns <= 0) return;
    const layout = this.getActiveLayout();
    const candidates = layout.stations.filter(
      (s) => s.kind === 'plate_return' || s.kind === 'plate_spawn'
    );
    for (const c of candidates) {
      if (this.pendingPlateReturns <= 0) return;
      const st = this.stationStates.get(c.stationId);
      if (st && !st.itemOnSurface) {
        st.itemOnSurface =
          this.plateReturnMode === 'dirty'
            ? { kind: 'dirty_plate', washCount: 0 }
            : { kind: 'plate', ingredients: [] };
        this.pendingPlateReturns -= 1;
        this.emitAudioCue('plate.return', { entityId: c.stationId, material: 'ceramic' });
      }
    }
  }

  /**
   * One-way order lifecycle upkeep: cards without a state become `waiting`; a `waiting` card becomes
   * `ready` once a plate matching it (same rule as serving) sits in any chef's hand or on any
   * station; `expired` is set by the expiry rule in tick() and never changes. `ready` never goes
   * back to `waiting`, even if that plate is later changed or dropped.
   */
  private refreshOrderLifecycles(): void {
    const plates: (readonly Story16PreparedIngredientId[])[] = [];
    for (const item of this.heldItems.values()) {
      if (item && item.kind === 'plate') plates.push(item.ingredients);
    }
    for (const state of this.stationStates.values()) {
      const surface = state.itemOnSurface;
      if (surface && surface.kind === 'plate') plates.push(surface.ingredients);
    }
    let changed = false;
    const next = this.orderQueue.map((card) => {
      const current = card.lifecycle ?? 'waiting';
      let target = current;
      if (current === 'waiting' && plates.some((plate) => this.plateMatchesOrder(card, plate))) {
        target = 'ready';
      }
      if (card.lifecycle === target) return card;
      changed = true;
      return { ...card, lifecycle: target };
    });
    if (changed) this.orderQueue = next;
  }

  /** Same match rule as serving (ingredient multiset, or canonical food key). */
  private plateMatchesOrder(card: Story16OrderCard, ingredients: readonly Story16PreparedIngredientId[]): boolean {
    if (ingredients.length === 0) return false;
    if (sameIngredientSet(card.requiredIngredients, ingredients)) return true;
    const platedFoodKey = platedIngredientsToFoodKey(ingredients);
    const canonical = CANONICAL_FOOD_KEY_BY_RECIPE[card.recipeKind];
    return Boolean(canonical) && platedFoodKey !== null && canonical === platedFoodKey;
  }

  /** Same multiplier rule as serving (comboMult); integer >= 1, 1 without tip/combo scoring. */
  private currentTipMultiplier(): number {
    const tipCfg = this.ruleModule.tipAndComboScoring;
    if (!tipCfg) return 1;
    const maxCombo = Number.isFinite(tipCfg.maxComboMultiplier) ? tipCfg.maxComboMultiplier : 1;
    const mult = Math.min(maxCombo, Math.max(1, this.comboStreak));
    return Number.isFinite(mult) ? Math.max(1, Math.floor(mult)) : 1;
  }

  public getSnapshot(): Story16StateSnapshot {
    this.refreshOrderLifecycles();
    const layout = this.getActiveLayout();
    const stations: Story16StationRuntimeState[] = layout.stations.map((spec) => {
      const st = this.stationStates.get(spec.stationId);
      return {
        stationId: spec.stationId,
        itemOnSurface: st?.itemOnSurface ?? null,
        cookingState: st?.cookingState ? { ...st.cookingState } : null
      };
    });

    const hasSalad = this.orderQueue.some((o) => o.recipeKind !== 'sushi_cucumber');
    const hasSushi = this.orderQueue.some((o) => o.recipeKind === 'sushi_cucumber');
    // Same validity rule as the tip lifetime in serving (finite and > 0); otherwise no lifetime.
    const tipCfg = this.ruleModule.tipAndComboScoring;
    const orderLifetimeSeconds =
      tipCfg && Number.isFinite(tipCfg.orderLifetimeSeconds) && tipCfg.orderLifetimeSeconds > 0
        ? tipCfg.orderLifetimeSeconds
        : null;

    return {
      phase: this.phase,
      stage: this.stage,
      plateReturnMode: this.plateReturnMode,
      countdownTriggerSource: this.countdownTriggerSource,
      remainingSeconds: Number(this.remainingSeconds.toFixed(3)),
      formattedTime: formatRemainingClock(this.remainingSeconds),
      score: this.score,
      comboStreak: this.comboStreak,
      tipMultiplier: this.currentTipMultiplier(),
      expiredOrderCount: this.expiredOrderCount,
      ruleModuleId: this.ruleModule.ruleModuleId,
      isTestConfigOnly: this.ruleModule.isTestConfigOnly,
      orderLifetimeSeconds,
      orderQueue: this.orderQueue,
      deliveredHistory: [...this.deliveredHistory],
      heldItem: this.heldItem,
      activeActorId: this.activeActorId,
      heldItemsByActor: Object.fromEntries(this.actorIds.map((id) => [id, this.heldItems.get(id) ?? null])),
      stations,
      countsDownBeforeFirstDelivery: this.phase === 'PLAYING' && this.deliveredHistory.length === 0,
      hasUnfinishedSaladAndSushiCoexistence: hasSalad && hasSushi,
      lastActionMessage: this.lastActionMessage
    };
  }
}
