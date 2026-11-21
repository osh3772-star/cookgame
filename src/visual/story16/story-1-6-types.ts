export type Story16StageId =
  | 'balloon'
  | 'balloon_storm'
  | 'descent'
  | 'sushi_restaurant_after_crash';

/** READY (clock stopped) → PLAYING (clock runs) → ENDED (clock hit 0 once; no further play). */
export type Story16PlayPhase = 'READY' | 'PLAYING' | 'ENDED';

/** Observed round totals for the result screen. No stars or pass grade (thresholds unmeasured). */
export interface Story16RoundSummary {
  readonly score: number;
  readonly deliveredCount: number;
  readonly expiredOrderCount: number;
  /** True while the rule module is a TEST config (scores are not retail-measured). */
  readonly isTestScore: boolean;
  /** Increments each time a round ends, so hosts can react exactly once per end. */
  readonly roundEndSeq: number;
}

export type Story16RawIngredientId =
  | 'lettuce_whole'
  | 'tomato_whole'
  | 'cucumber_whole'
  | 'nori'
  | 'rice_raw';

export type Story16PreparedIngredientId =
  | 'lettuce'
  | 'tomato'
  | 'cucumber'
  | 'nori'
  | 'cooked_rice';

export type Story16RecipeKind =
  | 'salad_lettuce'
  | 'salad_lettuce_tomato'
  | 'salad_lettuce_tomato_cucumber'
  | 'sushi_cucumber';

export type Story16StationKind =
  | 'crate'
  | 'chopping_board'
  | 'plate_spawn'
  | 'counter'
  | 'stove_pot'
  | 'service_pass'
  | 'plate_return'
  | 'sink'
  | 'trash'
  | 'hazard_fire';

/**
 * Order lifecycle (engine-owned, one-way): `waiting` on creation → `ready` once a plate that
 * matches the order exists anywhere (a chef's hand or a counter) → `expired` when its lifetime runs
 * out. `waiting` may also go straight to `expired`; nothing ever goes back.
 */
export type Story16OrderLifecycle = 'waiting' | 'ready' | 'expired';

export interface Story16OrderCard {
  readonly orderId: string;
  readonly recipeKind: Story16RecipeKind;
  readonly labelKo: string;
  readonly requiredIngredients: readonly Story16PreparedIngredientId[];
  readonly createdAtRemainingSec: number;
  readonly sourceFrameRef: string;
  readonly isTestInput: true;
  /** Engine lifecycle state; absent on cards built outside the engine (treated as `waiting`). */
  readonly lifecycle?: Story16OrderLifecycle;
}

export interface Story16StationSpec {
  readonly stationId: string;
  readonly stageGroup: 'balloon' | 'restaurant' | 'both';
  readonly kind: Story16StationKind;
  readonly labelKo: string;
  readonly position: readonly [number, number, number];
  readonly workPoint: readonly [number, number, number];
  readonly standPointXZ: readonly [number, number];
  readonly crateIngredient?: Story16RawIngredientId;
  readonly fxHookId?: string;
  readonly stormShiftPosition?: readonly [number, number, number];
  readonly sourceFrameRef: string;
  readonly placementStatus: 'FRAME_OBSERVED_APPROX_XZ' | 'UNSEEN_BACK_ESTIMATED';
}

export interface Story16FxHookSpec {
  readonly fxHookId: string;
  readonly stage: Story16StageId;
  readonly kind: string;
  readonly anchorPosition: readonly [number, number, number];
  readonly ownerExpected: 'Astra M';
  readonly sourceFrameRef: string;
}

export interface Story16BoxColliderXZ {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface Story16StageLayout {
  readonly stage: Story16StageId;
  readonly titleKo: string;
  readonly boundsMinXZ: readonly [number, number];
  readonly boundsMaxXZ: readonly [number, number];
  readonly initialSpawnXZ: readonly [number, number];
  readonly colliders: readonly Story16BoxColliderXZ[];
  readonly stations: readonly Story16StationSpec[];
  readonly fxHooks: readonly Story16FxHookSpec[];
  readonly sourceFrameRef: string;
}

export interface Story16UnmeasuredManifest {
  readonly initialCountdownTrigger: 'UNMEASURED';
  readonly automaticCrashTriggerSeconds: 'UNMEASURED';
  readonly orderIntervalSeconds: 'UNMEASURED';
  readonly orderRngRule: 'UNMEASURED';
  readonly scoringFormula: 'UNMEASURED';
  readonly tipFormula: 'UNMEASURED';
  readonly penaltyFormula: 'UNMEASURED';
  readonly comboMultiplierRule: 'UNMEASURED';
  readonly fishSushiCardStatus: 'UNMEASURED_NEEDS_DIRECT_CARD_VERIFICATION';
}

export interface Story16DeliveryScoreEntry {
  readonly delta: number;
  readonly isTestConfigOnly: true;
  readonly note: string;
}

export interface Story16StageScheduleEntry {
  readonly atRemainingSeconds: number;
  readonly targetStage: Story16StageId;
}

export interface Story16PeriodicOrderSpawnConfig {
  readonly intervalSeconds: number;
  readonly maxQueueSize: number;
  readonly balloonPool: readonly Story16RecipeKind[];
  readonly restaurantPool: readonly Story16RecipeKind[];
}

export interface Story16TipAndComboScoringConfig {
  readonly tipPerOrderMax: number;
  readonly orderLifetimeSeconds: number;
  readonly maxComboMultiplier: number;
  readonly expiredPenaltyPoints: number;
}

/**
 * Replaceable rule/test-configuration contract.
 * Confirmed reference pack constants (250s / 0 score / confirmed recipes) live in config;
 * test-only queues & sample score deltas live inside implementations of this interface
 * so later logic research can swap ONLY the rule module without touching rendering or input.
 */
export interface IStory16RuleModule {
  readonly ruleModuleId: string;
  readonly isTestConfigOnly: boolean;
  readonly description: string;
  readonly initialRemainingSeconds: number;
  readonly initialScore: number;
  readonly automaticStageSchedule?: readonly Story16StageScheduleEntry[];
  readonly periodicOrderSpawn?: Story16PeriodicOrderSpawnConfig;
  readonly tipAndComboScoring?: Story16TipAndComboScoringConfig;
  createInitialOrderQueue(currentRemainingSec: number): Story16OrderCard[];
  onStageTransitionOrders(
    nextStage: Story16StageId,
    existingQueue: readonly Story16OrderCard[],
    currentRemainingSec: number,
    allocateOrderId: () => string
  ): Story16OrderCard[];
  getDeliveryScore(recipeKind: Story16RecipeKind): Story16DeliveryScoreEntry;
}

export type Story16HeldItem =
  | { readonly kind: 'raw'; readonly ingredient: Story16RawIngredientId }
  | { readonly kind: 'prepared'; readonly ingredient: Story16PreparedIngredientId }
  | { readonly kind: 'plate'; readonly ingredients: readonly Story16PreparedIngredientId[] }
  | { readonly kind: 'dirty_plate' };

export interface Story16StationRuntimeState {
  readonly stationId: string;
  readonly itemOnSurface:
    | null
    | { readonly kind: 'raw'; readonly ingredient: Story16RawIngredientId; readonly chopCount: number }
    | { readonly kind: 'prepared'; readonly ingredient: Story16PreparedIngredientId }
    | { readonly kind: 'plate'; readonly ingredients: readonly Story16PreparedIngredientId[] }
    | { readonly kind: 'dirty_plate'; readonly washCount: number };
  readonly cookingState?: {
    readonly input: 'rice_raw';
    readonly elapsedSec: number;
    readonly durationSec: number;
    readonly ready: boolean;
  } | null;
}

export interface Story16DeliveryReceipt {
  readonly orderId: string;
  readonly recipeKind: Story16RecipeKind;
  readonly labelKo: string;
  readonly scoreDelta: number;
  readonly remainingSecondsAtServe: number;
  readonly stageAtServe: Story16StageId;
  readonly isTestScoreDelta: true;
}

export interface Story16StateSnapshot {
  readonly phase: Story16PlayPhase;
  readonly stage: Story16StageId;
  readonly plateReturnMode: 'clean' | 'dirty';
  readonly countdownTriggerSource: string | null;
  readonly remainingSeconds: number;
  readonly formattedTime: string;
  readonly score: number;
  readonly comboStreak: number;
  /**
   * Tip multiplier the next serve would get: min(maxComboMultiplier, max(1, comboStreak)), same as
   * serving; always an integer >= 1 (1 when the rule module has no tipAndComboScoring).
   */
  readonly tipMultiplier: number;
  readonly expiredOrderCount: number;
  readonly ruleModuleId: string;
  readonly isTestConfigOnly: boolean;
  /**
   * Order lifetime (seconds) from the rule module's `tipAndComboScoring.orderLifetimeSeconds`;
   * `null` when the module has no valid lifetime (default rules: orders never expire).
   */
  readonly orderLifetimeSeconds: number | null;
  readonly orderQueue: readonly Story16OrderCard[];
  readonly deliveredHistory: readonly Story16DeliveryReceipt[];
  /** Active chef's hand (single-chef compatible). */
  readonly heldItem: Story16HeldItem | null;
  /** Two-chef play: which chef receives input, and each chef's hand. */
  readonly activeActorId: string;
  readonly heldItemsByActor: Readonly<Record<string, Story16HeldItem | null>>;
  readonly stations: readonly Story16StationRuntimeState[];
  readonly countsDownBeforeFirstDelivery: boolean;
  readonly hasUnfinishedSaladAndSushiCoexistence: boolean;
  readonly lastActionMessage: string;
}

/** Story 1-6 two-chef play: chef slot ids (chef_1 starts selected). */
export const STORY16_CHEF_IDS = ['chef_1', 'chef_2'] as const;
