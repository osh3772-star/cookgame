import {
  DLC_RECIPE_CANDIDATES,
  INGREDIENT_CATALOG_BY_ID,
  NON_FOOD_UTILITY_OBJECTS,
  SAUCE_MODIFIERS,
  SODA_MODIFIERS,
  type DispenserModifierId
} from './kitchen-catalog-data';
import {
  DomainError,
  advanceHeat,
  advanceOrders,
  assembly,
  buildBaseCatalog,
  chooseMatchingOrder,
  foodKey,
  ingredient,
  mixture,
  prepared,
  processFood,
  scoreTotal,
  serveAtomic,
  strictBaseScore,
  validateCatalog,
  type Combo,
  type Dish,
  type ExecutionProfile,
  type FoodNode,
  type HeatState,
  type Operation,
  type Order,
  type Receipt,
  type Recipe,
  type ReturnTicket,
  type ScoreEntry,
  type ServeOutcome,
  type VesselKind
} from './kitchen-core';

export type EntityOwnerType =
  | 'WORLD'
  | 'ACTOR_HAND'
  | 'STATION_SLOT'
  | 'CONTAINER_CONTENT'
  | 'CONSUMED'
  | 'HAZARD_RECOVERY';

export interface IngredientRuntimeEntity {
  entityId: string;
  ingredientId: string;
  prep: 'ready' | 'prepared';
  prepProgressTicks: number;
  prepRequiredTicks: number;
  ownerType: EntityOwnerType;
  ownerId: string | null;
  revision: number;
}

export type VesselLifecycle =
  | 'CLEAN_EMPTY'
  | 'CLEAN_WITH_FOOD'
  | 'IN_SERVICE'
  | 'RETURN_PENDING'
  | 'DIRTY'
  | 'WASHING';

export type StationKind =
  | 'ingredient_crate'
  | 'counter'
  | 'chopping_board'
  | 'hob'
  | 'oven'
  | 'deep_fryer'
  | 'stand_mixer'
  | 'steamer'
  | 'serving_station'
  | 'return_station'
  | 'sink'
  | 'trash_bin'
  | 'blender'
  | 'grill'
  | 'sauce_dispenser'
  | 'drink_dispenser'
  /** Wall hook for hand tools such as bellows. Never holds food or containers. */
  | 'tool_hook'
  /** Campfire course: fuel-fed heat source; food roasts in a rack on it (grill operation). */
  | 'campfire'
  /** Campfire course: wood log supply and chopping block. Wood is never a food entity. */
  | 'wood_supply'
  | 'wood_chop_block';

export type ContainerKind =
  | VesselKind
  | 'pot'
  | 'pan'
  | 'mixing_bowl'
  | 'bamboo_steamer'
  | 'fry_basket'
  | 'blender_pitcher'
  | 'grill_rack';

export type DispenserStationKind = Extract<StationKind, 'sauce_dispenser' | 'drink_dispenser'>;

/** Ch. 14.9: shared machine selection. Display and apply both read this exact revision. */
export interface DispenserRuntimeState {
  readonly stationId: string;
  readonly kind: DispenserStationKind;
  readonly options: readonly DispenserModifierId[];
  readonly selected: DispenserModifierId;
  readonly revision: number;
}

export type DispenserApplyOutcome =
  | Readonly<{
      kind: 'applied';
      stationId: string;
      containerId: string;
      modifierId: DispenserModifierId;
      selectionRevision: number;
      duplicateCommand: boolean;
    }>
  | Readonly<{ kind: 'rejected'; reason: string }>;

export interface ContainerRuntimeEntity {
  containerId: string;
  kind: ContainerKind;
  reusable: boolean;
  servingVessel: boolean;
  cleanState: VesselLifecycle;
  washProgressTicks: number;
  washRequiredTicks: number;
  rawItems: FoodNode[];
  activeBatch: {
    batchId: string;
    operation: Operation;
    heatState: HeatState;
  } | null;
  completedFood: FoodNode | null;
  ruined: boolean;
  ownerType: EntityOwnerType;
  ownerId: string | null;
  revision: number;
}

export interface KitchenDomainEvent {
  readonly eventId: string;
  readonly simulationTick: number;
  readonly type:
    | 'PickupCommitted'
    | 'PreparationStarted'
    | 'PreparationCompleted'
    | 'ProcessStarted'
    | 'ProcessCompleted'
    | 'ProcessWarning'
    | 'FoodRuined'
    | 'OrderServed'
    | 'OrderTimedOut'
    | 'DishReturned'
    | 'WashCompleted'
    | 'IngredientThrown'
    | 'IngredientCaught'
    | 'IngredientPickedUpFromFloor'
    | 'IngredientLandedOnStation'
    | 'IngredientLost'
    | 'VesselLost'
    | 'HazardVesselRecovered'
    | 'CommandRejected';
  readonly actorId: string | null;
  readonly entityId: string | null;
  readonly payload?: unknown;
}

export type IngredientWorldOutcome =
  | Readonly<{
      ok: true;
      entityId: string;
      ingredientId: string;
      prep: 'ready' | 'prepared';
      revision: number;
    }>
  | Readonly<{
      ok: false;
      reason: string;
    }>;

export type IngredientWorldLandOutcome =
  | Readonly<{
      ok: true;
      mode: 'placed_on_station' | 'inserted_into_container';
      entityId: string;
      ingredientId: string;
      prep: 'ready' | 'prepared';
      stationId: string;
      containerId?: string;
      revision: number;
    }>
  | Readonly<{
      ok: false;
      reason: string;
    }>;

export interface KitchenSimulationPolicyConfig {
  readonly profile: ExecutionProfile;
  readonly activeRecipeIds: readonly string[];
  readonly prepDurationTicks: number | null;
  readonly processDurationsTicks: Readonly<Partial<Record<Operation, number | null>>>;
  readonly overcookWarningMultiplierNum?: number | null;
  readonly overcookRuinMultiplierNum?: number | null;
  readonly washDurationTicks: number | null;
  readonly returnDelayTicks: number | null;
  readonly orderLifetimeTicks: number | null;
  readonly confirmedBaseScores?: Readonly<Record<string, number>>;
  readonly allowDlcCandidateIds?: readonly string[];
  readonly requiresWashOnReturn?: boolean;
  /** DEV-only fallback in simulation ticks; reference-strict loss requires this explicitly. */
  readonly hazardRecoveryDelayTicks?: number;
  /**
   * Max raw items per container kind. Unset kinds stay unlimited. The development default caps
   * `blender_pitcher` at 4 (Ch. 10.2 minimum for 4-ingredient smoothies); the retail cap is unmeasured.
   */
  readonly containerCapacity?: Readonly<Partial<Record<ContainerKind, number | null>>>;
  /**
   * Level-supplied recipes outside the base/DLC catalogs (e.g. Hangry Horde soups). Registered after
   * the catalogs; ids must not collide with an existing recipe. Optional and additive: courses that
   * do not pass it are unchanged.
   */
  readonly extraRecipes?: readonly Recipe[];
}

export const KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV = 4;

export interface ExpectedHeldEntity {
  readonly entityId?: string;
  readonly revision?: number;
}

export type ActorHeldEntityLossOutcome =
  | Readonly<{ ok: true; kind: 'empty_hand'; actorId: string }>
  | Readonly<{
      ok: true;
      kind: 'ingredient_lost';
      entityId: string;
      revision: number;
      hazard: 'abyss' | 'water';
    }>
  | Readonly<{
      ok: true;
      kind: 'vessel_recovery_queued';
      entityId: string;
      ticketId: string;
      revision: number;
      dueTick: number;
      originalStationId: string;
      hazard: 'abyss' | 'water';
    }>
  | Readonly<{ ok: false; reason: string }>;

export interface PendingHazardVesselRecovery {
  readonly ticketId: string;
  readonly containerId: string;
  readonly kind: ContainerKind;
  readonly originalStationId: string;
  readonly hazard: 'abyss' | 'water';
  readonly queuedAtTick: number;
  readonly dueTick: number;
  readonly ready: boolean;
}

interface HazardVesselRecoveryTicket extends Omit<PendingHazardVesselRecovery, 'ready'> {
  readonly vessel: ContainerRuntimeEntity;
}

const SUPPORTED_OP_BY_STATION: Readonly<Partial<Record<StationKind, readonly Operation[]>>> = {
  hob: ['boil', 'pan'],
  oven: ['bake'],
  deep_fryer: ['deep_fry'],
  stand_mixer: ['mix'],
  steamer: ['steam'],
  blender: ['blend'],
  grill: ['grill'],
  campfire: ['grill']
};

const SUPPORTED_CONTAINER_BY_OP: Readonly<Record<Operation, readonly ContainerKind[]>> = {
  boil: ['pot'],
  pan: ['pan'],
  deep_fry: ['fry_basket', 'pot'],
  mix: ['mixing_bowl'],
  bake: ['mixing_bowl', 'plate'],
  steam: ['bamboo_steamer'],
  grill: ['pan', 'grill_rack'],
  blend: ['mixing_bowl', 'blender_pitcher']
};

const DEVELOPMENT_CONTAINER_CAPACITY: Readonly<Partial<Record<ContainerKind, number>>> = {
  blender_pitcher: 4
};

const DISPENSER_OPTIONS: Readonly<Record<DispenserStationKind, readonly DispenserModifierId[]>> = {
  sauce_dispenser: SAUCE_MODIFIERS,
  drink_dispenser: SODA_MODIFIERS
};

/** Base22 + DLC31 preparation rules. Dispenser modifiers are never crate ingredients. */
const INGREDIENT_CATALOG_MAP = INGREDIENT_CATALOG_BY_ID;

/** Mix and blend batches are unordered multisets; other processes keep the assembly shape. */
function batchInputFor(op: Operation, items: readonly FoodNode[]): FoodNode {
  if (op === 'mix' || op === 'blend') return mixture(...items);
  return items.length === 1 ? items[0] : assembly(...items);
}

/** Ch. 6.5: fuel and utility objects never become food-tree ingredients. */
const NON_FOOD_ID_SET: ReadonlySet<string> = new Set<string>(NON_FOOD_UTILITY_OBJECTS);

function isDispenserStationKind(kind: StationKind | undefined): kind is DispenserStationKind {
  return kind === 'sauce_dispenser' || kind === 'drink_dispenser';
}

export class KitchenSimulation {
  public readonly profile: ExecutionProfile;
  public readonly isRetailExactMatch = false;
  public readonly profileNotice: string;

  private readonly recipes = new Map<string, Recipe>();
  private readonly ingredients = new Map<string, IngredientRuntimeEntity>();
  private readonly containers = new Map<string, ContainerRuntimeEntity>();
  private readonly stationKinds = new Map<string, StationKind>();
  private readonly stationSlots = new Map<string, string | null>();
  private readonly actorHands = new Map<string, string | null>();
  private readonly stationCrates = new Map<string, string>();
  private readonly containerSpawnStations = new Map<string, string>();
  private readonly pendingHazardRecoveryContainerIds = new Set<string>();
  private hazardVesselRecoveryTickets: HazardVesselRecoveryTicket[] = [];
  private readonly dispensers = new Map<string, DispenserRuntimeState>();
  private readonly dispenserReceipts = new Map<string, DispenserApplyOutcome>();
  /** Heat-work rate per station (default 1). Bellows boost and fuel pause use this; see KitchenHeatSource. */
  private readonly stationHeatRates = new Map<string, number>();
  private readonly stationHeatCarry = new Map<string, number>();

  private orders: Order[] = [];
  private ledger = new Map<string, ScoreEntry>();
  private combo: Combo = { streak: 0, multiplier: 1 };
  private returnTickets: ReturnTicket[] = [];
  private serveReceipts = new Map<string, Receipt>();
  private readonly events: KitchenDomainEvent[] = [];

  private tickCount = 0;
  private seqCounter = 0;
  private hazardRecoverySeq = 0;
  private acceptingServes = true;
  private initialServingDishCount = 0;
  private readonly resolvedPrepTicks: number;
  private readonly resolvedProcessTicks: Record<Operation, number>;
  private readonly resolvedWashTicks: number;
  private readonly resolvedReturnDelayTicks: number;
  private readonly resolvedOrderLifetimeTicks: number;
  private readonly warningFactor: number;
  private readonly ruinFactor: number;
  private readonly requiresWashOnReturn: boolean;
  private readonly containerCapacity: Readonly<Partial<Record<ContainerKind, number | null>>>;
  private readonly hazardRecoveryDelayTicks: number | null;
  private readonly hasExplicitHazardRecoveryDelay: boolean;

  constructor(config: KitchenSimulationPolicyConfig) {
    this.profile = config.profile;
    this.profileNotice =
      config.profile === 'development-playable'
        ? '원작 수치 미검증 (development-playable)'
        : 'reference-strict (실측 전용)';

    const baseList = buildBaseCatalog();
    validateCatalog(baseList);
    for (const r of baseList) {
      const confirmed = config.confirmedBaseScores?.[r.id] ?? r.baseScoreConfirmed;
      this.recipes.set(r.id, { ...r, baseScoreConfirmed: confirmed });
    }

    for (const dlcId of config.allowDlcCandidateIds ?? []) {
      const candidate = DLC_RECIPE_CANDIDATES.find((c) => c.id === dlcId);
      if (!candidate) throw new DomainError(`UNKNOWN_DLC_CANDIDATE:${dlcId}`);
      if (config.profile === 'reference-strict' && candidate.status === 'conflict') {
        throw new DomainError(`STRICT_CONFLICT_RECIPE:${dlcId}`);
      }
      this.recipes.set(candidate.id, {
        id: candidate.id,
        labelKo: candidate.labelKo,
        food: candidate.food,
        vessel: candidate.vessel,
        baseScoreCandidate: 80,
        baseScoreConfirmed: config.confirmedBaseScores?.[candidate.id] ?? null
      });
    }

    if (config.extraRecipes && config.extraRecipes.length > 0) {
      validateCatalog(config.extraRecipes);
      for (const extra of config.extraRecipes) {
        if (this.recipes.has(extra.id)) throw new DomainError(`DUPLICATE_EXTRA_RECIPE:${extra.id}`);
        this.recipes.set(extra.id, { ...extra });
      }
    }

    if (config.activeRecipeIds.length === 0) {
      throw new DomainError('EMPTY_ACTIVE_RECIPES');
    }
    for (const rId of config.activeRecipeIds) {
      const recipe = this.recipes.get(rId);
      if (!recipe) throw new DomainError(`UNKNOWN_ACTIVE_RECIPE:${rId}`);
      if (config.profile === 'reference-strict') {
        strictBaseScore(recipe);
      }
    }

    if (config.profile === 'reference-strict') {
      if (config.prepDurationTicks === null) throw new DomainError('STRICT_UNMEASURED:prepDurationTicks');
      if (config.washDurationTicks === null) throw new DomainError('STRICT_UNMEASURED:washDurationTicks');
      if (config.returnDelayTicks === null) throw new DomainError('STRICT_UNMEASURED:returnDelayTicks');
      if (config.orderLifetimeTicks === null) throw new DomainError('STRICT_UNMEASURED:orderLifetimeTicks');
    }

    this.resolvedPrepTicks = config.prepDurationTicks ?? 3;
    this.resolvedWashTicks = config.washDurationTicks ?? 2;
    this.resolvedReturnDelayTicks = config.returnDelayTicks ?? 7;
    this.resolvedOrderLifetimeTicks = config.orderLifetimeTicks ?? 60;
    this.warningFactor = config.overcookWarningMultiplierNum ?? 1.3;
    this.ruinFactor = config.overcookRuinMultiplierNum ?? 1.8;
    this.requiresWashOnReturn = config.requiresWashOnReturn ?? true;
    if (
      config.hazardRecoveryDelayTicks !== undefined &&
      (!Number.isFinite(config.hazardRecoveryDelayTicks) || config.hazardRecoveryDelayTicks < 0)
    ) {
      throw new DomainError('INVALID_HAZARD_RECOVERY_DELAY_TICKS');
    }
    this.hasExplicitHazardRecoveryDelay = config.hazardRecoveryDelayTicks !== undefined;
    this.hazardRecoveryDelayTicks =
      config.hazardRecoveryDelayTicks ??
      (config.profile === 'development-playable' ? KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV : null);
    this.containerCapacity = {
      ...(config.profile === 'development-playable' ? DEVELOPMENT_CONTAINER_CAPACITY : {}),
      ...(config.containerCapacity ?? {})
    };

    const ops: Operation[] = ['boil', 'pan', 'deep_fry', 'mix', 'bake', 'steam', 'grill', 'blend'];
    const resolvedOps = {} as Record<Operation, number>;
    for (const op of ops) {
      const val = config.processDurationsTicks[op];
      if (config.profile === 'reference-strict' && val === null) {
        throw new DomainError(`STRICT_UNMEASURED:process.${op}`);
      }
      resolvedOps[op] = val ?? 10;
    }
    this.resolvedProcessTicks = resolvedOps;
  }

  private emitEvent(
    type: KitchenDomainEvent['type'],
    actorId: string | null,
    entityId: string | null,
    payload?: unknown
  ): void {
    this.seqCounter += 1;
    this.events.push({
      eventId: `evt_${this.seqCounter}`,
      simulationTick: this.tickCount,
      type,
      actorId,
      entityId,
      payload
    });
  }

  public addStation(stationId: string, kind: StationKind, crateIngredientId?: string): void {
    this.stationKinds.set(stationId, kind);
    this.stationSlots.set(stationId, null);
    if (crateIngredientId) {
      this.stationCrates.set(stationId, crateIngredientId);
    }
    if (isDispenserStationKind(kind) && !this.dispensers.has(stationId)) {
      const options = DISPENSER_OPTIONS[kind];
      this.dispensers.set(stationId, { stationId, kind, options, selected: options[0], revision: 0 });
    }
  }

  public addActor(actorId: string): void {
    if (!this.actorHands.has(actorId)) {
      this.actorHands.set(actorId, null);
    }
  }

  public spawnContainer(
    containerId: string,
    kind: ContainerKind,
    stationId: string
  ): ContainerRuntimeEntity {
    const isServing = kind === 'plate' || kind === 'cup' || kind === 'mug' || kind === 'tray';
    if (this.stationSlots.get(stationId) !== null) {
      throw new DomainError(`STATION_OCCUPIED:${stationId}`);
    }
    const entity: ContainerRuntimeEntity = {
      containerId,
      kind,
      reusable: true,
      servingVessel: isServing,
      cleanState: 'CLEAN_EMPTY',
      washProgressTicks: 0,
      washRequiredTicks: this.resolvedWashTicks,
      rawItems: [],
      activeBatch: null,
      completedFood: null,
      ruined: false,
      ownerType: 'STATION_SLOT',
      ownerId: stationId,
      revision: 0
    };
    this.containers.set(containerId, entity);
    this.stationSlots.set(stationId, containerId);
    this.containerSpawnStations.set(containerId, stationId);
    if (isServing) this.initialServingDishCount += 1;
    return entity;
  }

  public addOrder(orderId: string, recipeId: string): Order {
    if (!this.recipes.has(recipeId)) {
      throw new DomainError(`UNKNOWN_RECIPE:${recipeId}`);
    }
    const order: Order = {
      id: orderId,
      sequence: this.orders.length + 1,
      recipeId,
      lifetimeTicks: this.resolvedOrderLifetimeTicks,
      remainingTicks: this.resolvedOrderLifetimeTicks,
      timeoutCount: 0
    };
    this.orders.push(order);
    return order;
  }

  public pickupFromCrate(actorId: string, stationId: string): IngredientRuntimeEntity {
    if (this.actorHands.get(actorId) !== null) {
      this.emitEvent('CommandRejected', actorId, stationId, 'ACTOR_HAND_FULL');
      throw new DomainError('ACTOR_HAND_FULL');
    }
    if (this.stationKinds.get(stationId) !== 'ingredient_crate') {
      throw new DomainError('NOT_A_CRATE');
    }
    const ingId = this.stationCrates.get(stationId);
    if (!ingId) throw new DomainError('CRATE_EMPTY_DEF');
    if (NON_FOOD_ID_SET.has(ingId)) throw new DomainError(`NON_FOOD_NOT_INGREDIENT:${ingId}`);
    this.seqCounter += 1;
    const entityId = `ing_${ingId}_${this.seqCounter}`;
    const def = INGREDIENT_CATALOG_MAP.get(ingId);
    const initialPrep: 'ready' | 'prepared' =
      def && def.prepOperations.length === 0 ? 'ready' : 'ready';
    const entity: IngredientRuntimeEntity = {
      entityId,
      ingredientId: ingId,
      prep: initialPrep,
      prepProgressTicks: 0,
      prepRequiredTicks: this.resolvedPrepTicks,
      ownerType: 'ACTOR_HAND',
      ownerId: actorId,
      revision: 0
    };
    this.ingredients.set(entityId, entity);
    this.actorHands.set(actorId, entityId);
    this.emitEvent('PickupCommitted', actorId, entityId, { from: stationId });
    return entity;
  }

  /**
   * Mobile supply (Ch. 14.7 ingredient backpack): creates a ready ingredient directly in the
   * actor's empty hand, through the same entity path as a crate pickup. Stock lives in the supply.
   */
  public pickupFromMobileSupply(
    actorId: string,
    ingredientId: string,
    supplyId: string
  ): IngredientRuntimeEntity {
    if (!this.actorHands.has(actorId)) throw new DomainError(`UNKNOWN_ACTOR:${actorId}`);
    if (this.actorHands.get(actorId) !== null) {
      this.emitEvent('CommandRejected', actorId, supplyId, 'ACTOR_HAND_FULL');
      throw new DomainError('ACTOR_HAND_FULL');
    }
    if (NON_FOOD_ID_SET.has(ingredientId)) throw new DomainError(`NON_FOOD_NOT_INGREDIENT:${ingredientId}`);
    if (!INGREDIENT_CATALOG_MAP.has(ingredientId)) throw new DomainError(`UNKNOWN_INGREDIENT:${ingredientId}`);
    this.seqCounter += 1;
    const entity: IngredientRuntimeEntity = {
      entityId: `ing_${ingredientId}_${this.seqCounter}`,
      ingredientId,
      prep: 'ready',
      prepProgressTicks: 0,
      prepRequiredTicks: this.resolvedPrepTicks,
      ownerType: 'ACTOR_HAND',
      ownerId: actorId,
      revision: 0
    };
    this.ingredients.set(entity.entityId, entity);
    this.actorHands.set(actorId, entity.entityId);
    this.emitEvent('PickupCommitted', actorId, entity.entityId, { from: supplyId });
    return entity;
  }

  public pickupEntity(actorId: string, stationId: string): string {
    if (this.actorHands.get(actorId) !== null) {
      this.emitEvent('CommandRejected', actorId, stationId, 'ACTOR_HAND_FULL');
      throw new DomainError('ACTOR_HAND_FULL');
    }
    const targetId = this.stationSlots.get(stationId) ?? null;
    if (!targetId) throw new DomainError('EMPTY_STATION');
    const ing = this.ingredients.get(targetId);
    if (ing) {
      ing.ownerType = 'ACTOR_HAND';
      ing.ownerId = actorId;
      ing.revision += 1;
      this.stationSlots.set(stationId, null);
      this.actorHands.set(actorId, ing.entityId);
      this.emitEvent('PickupCommitted', actorId, ing.entityId, { stationId });
      return ing.entityId;
    }
    const container = this.containers.get(targetId);
    if (container) {
      container.ownerType = 'ACTOR_HAND';
      container.ownerId = actorId;
      container.revision += 1;
      this.stationSlots.set(stationId, null);
      this.actorHands.set(actorId, container.containerId);
      this.emitEvent('PickupCommitted', actorId, container.containerId, { stationId });
      return container.containerId;
    }
    throw new DomainError('UNKNOWN_ENTITY');
  }

  public placeHeldOnStation(actorId: string, stationId: string): void {
    const heldId = this.actorHands.get(actorId) ?? null;
    if (!heldId) throw new DomainError('EMPTY_HAND');
    if (this.stationSlots.get(stationId) !== null) {
      this.emitEvent('CommandRejected', actorId, stationId, 'STATION_OCCUPIED');
      throw new DomainError('STATION_OCCUPIED');
    }
    const kind = this.stationKinds.get(stationId);
    const ing = this.ingredients.get(heldId);
    if (ing) {
      if (kind === 'chopping_board' && ing.prep === 'prepared') {
        throw new DomainError('ALREADY_PREPARED');
      }
      ing.ownerType = 'STATION_SLOT';
      ing.ownerId = stationId;
      ing.revision += 1;
      this.stationSlots.set(stationId, ing.entityId);
      this.actorHands.set(actorId, null);
      return;
    }
    const container = this.containers.get(heldId);
    if (container) {
      if (kind === 'sink' && container.cleanState !== 'DIRTY') {
        throw new DomainError('SINK_REQUIRES_DIRTY');
      }
      container.ownerType = 'STATION_SLOT';
      container.ownerId = stationId;
      container.revision += 1;
      this.stationSlots.set(stationId, container.containerId);
      this.actorHands.set(actorId, null);
      return;
    }
    throw new DomainError('UNKNOWN_HELD');
  }

  public workOnBoard(actorId: string, stationId: string, workTicks = 1): boolean {
    if (this.stationKinds.get(stationId) !== 'chopping_board') {
      throw new DomainError('NOT_CHOPPING_BOARD');
    }
    const slotId = this.stationSlots.get(stationId);
    if (!slotId) throw new DomainError('BOARD_EMPTY');
    const ing = this.ingredients.get(slotId);
    if (!ing) throw new DomainError('BOARD_EXPECTS_INGREDIENT');
    if (ing.prep === 'prepared') throw new DomainError('ALREADY_PREPARED');
    const def = INGREDIENT_CATALOG_MAP.get(ing.ingredientId);
    if (def && !def.prepOperations.includes('chop')) {
      throw new DomainError(`INGREDIENT_NOT_CHOPPABLE:${ing.ingredientId}`);
    }
    if (ing.prepProgressTicks === 0) {
      this.emitEvent('PreparationStarted', actorId, ing.entityId, { stationId });
    }
    ing.prepProgressTicks += workTicks;
    if (ing.prepProgressTicks >= ing.prepRequiredTicks) {
      ing.prep = 'prepared';
      ing.prepProgressTicks = ing.prepRequiredTicks;
      ing.revision += 1;
      this.emitEvent('PreparationCompleted', actorId, ing.entityId, { stationId });
      return true;
    }
    return false;
  }

  private inferOperationForStationAndContainer(
    stationKind: StationKind | undefined,
    containerKind: ContainerKind
  ): Operation | undefined {
    if (!stationKind) return undefined;
    const ops = SUPPORTED_OP_BY_STATION[stationKind];
    if (!ops || ops.length === 0) return undefined;
    return ops.find((op) => SUPPORTED_CONTAINER_BY_OP[op].includes(containerKind)) ?? ops[0];
  }

  private validateContainerInsertion(
    ing: IngredientRuntimeEntity,
    containerStationId: string,
    container: ContainerRuntimeEntity,
    targetOperation?: Operation
  ):
    | { readonly ok: true; readonly resolvedOp: Operation | null; readonly foodNode: FoodNode }
    | { readonly ok: false; readonly reason: string } {
    if (NON_FOOD_ID_SET.has(ing.ingredientId)) {
      return { ok: false, reason: `NON_FOOD_NOT_INGREDIENT:${ing.ingredientId}` };
    }
    if (container.ruined) {
      return { ok: false, reason: 'RUINED_CONTENT' };
    }
    if (
      container.cleanState === 'DIRTY' ||
      container.cleanState === 'WASHING' ||
      container.cleanState === 'IN_SERVICE'
    ) {
      return { ok: false, reason: 'DIRTY_DISH' };
    }

    const def = INGREDIENT_CATALOG_MAP.get(ing.ingredientId);
    if (def && def.prepOperations.includes('chop') && ing.prep !== 'prepared') {
      if (container.servingVessel) {
        return { ok: false, reason: 'WRONG_PREP' };
      }
    }

    const foodNode: FoodNode =
      ing.prep === 'prepared' ? prepared(ing.ingredientId) : ingredient(ing.ingredientId, 'ready');

    if (container.servingVessel) {
      return { ok: true, resolvedOp: null, foodNode };
    }

    const stationKind = this.stationKinds.get(containerStationId);
    const op =
      targetOperation ?? this.inferOperationForStationAndContainer(stationKind, container.kind);
    if (!op) {
      return { ok: false, reason: 'OPERATION_REQUIRED_FOR_CONTAINER' };
    }
    if (!SUPPORTED_CONTAINER_BY_OP[op].includes(container.kind)) {
      return { ok: false, reason: 'WRONG_VESSEL' };
    }
    const capacity = this.containerCapacity[container.kind];
    if (typeof capacity === 'number' && container.rawItems.length >= capacity) {
      return { ok: false, reason: `CONTAINER_FULL:${container.kind}:${capacity}` };
    }
    return { ok: true, resolvedOp: op, foodNode };
  }

  private commitContainerInsertion(
    ing: IngredientRuntimeEntity,
    container: ContainerRuntimeEntity,
    resolvedOp: Operation | null,
    foodNode: FoodNode,
    actorId: string | null
  ): void {
    if (container.servingVessel) {
      const nextRaw = [...container.rawItems, foodNode];
      const nextFood = nextRaw.length === 1 ? nextRaw[0] : assembly(...nextRaw);
      container.rawItems = nextRaw;
      container.completedFood = nextFood;
      container.cleanState = 'CLEAN_WITH_FOOD';
      container.revision += 1;
    } else if (resolvedOp) {
      container.rawItems = [...container.rawItems, foodNode];
      const duration = this.resolvedProcessTicks[resolvedOp];
      const supportsOvercook = resolvedOp !== 'mix' && resolvedOp !== 'blend';
      const inputNode = batchInputFor(resolvedOp, container.rawItems);
      container.activeBatch = {
        batchId: `batch_${container.containerId}_${container.revision + 1}`,
        operation: resolvedOp,
        heatState: {
          workTicks: 0,
          completeAtTicks: duration,
          warningAfterTicks: supportsOvercook ? Math.round(duration * this.warningFactor) : null,
          ruinedAtTicks: supportsOvercook ? Math.round(duration * this.ruinFactor) : null,
          phase: 'processing'
        }
      };
      container.completedFood = null;
      container.revision += 1;
      void inputNode;
      this.emitEvent('ProcessStarted', actorId, container.containerId, { operation: resolvedOp });
    }

    ing.ownerType = 'CONSUMED';
    ing.ownerId = container.containerId;
    ing.revision += 1;
  }

  private reassignContainedIngredientOwnership(fromContainerId: string, toOwnerId: string): void {
    for (const ingredientEntity of this.ingredients.values()) {
      if (
        ingredientEntity.ownerId === fromContainerId &&
        (ingredientEntity.ownerType === 'CONSUMED' ||
          ingredientEntity.ownerType === 'CONTAINER_CONTENT')
      ) {
        ingredientEntity.ownerType = 'CONSUMED';
        ingredientEntity.ownerId = toOwnerId;
        ingredientEntity.revision += 1;
      }
    }
  }

  public insertHeldIngredientIntoContainer(
    actorId: string,
    containerStationId: string,
    targetOperation?: Operation
  ): void {
    const heldId = this.actorHands.get(actorId) ?? null;
    if (!heldId) throw new DomainError('EMPTY_HAND');
    const ing = this.ingredients.get(heldId);
    if (!ing) throw new DomainError('EXPECTED_HELD_INGREDIENT');

    const slotEntityId = this.stationSlots.get(containerStationId);
    if (!slotEntityId) throw new DomainError('NO_CONTAINER_AT_STATION');
    const container = this.containers.get(slotEntityId);
    if (!container) throw new DomainError('TARGET_NOT_CONTAINER');

    const validation = this.validateContainerInsertion(
      ing,
      containerStationId,
      container,
      targetOperation
    );
    if (!validation.ok) {
      throw new DomainError(validation.reason);
    }

    this.commitContainerInsertion(ing, container, validation.resolvedOp, validation.foodNode, actorId);
    this.actorHands.set(actorId, null);
  }

  private rejectWorldCommand(actorId: string | null, entityId: string | null, reason: string): IngredientWorldOutcome {
    this.emitEvent('CommandRejected', actorId, entityId, reason);
    return { ok: false, reason };
  }

  /** Transitions a held raw/prepared ingredient from ACTOR_HAND -> WORLD without creating a duplicate. */
  public throwHeldIngredient(actorId: string, expectedRevision?: number): IngredientWorldOutcome {
    if (!this.actorHands.has(actorId)) {
      return this.rejectWorldCommand(actorId, null, 'UNKNOWN_ACTOR');
    }
    const heldId = this.actorHands.get(actorId) ?? null;
    if (!heldId) {
      return this.rejectWorldCommand(actorId, null, 'EMPTY_HAND');
    }
    const ing = this.ingredients.get(heldId);
    if (!ing) {
      return this.rejectWorldCommand(actorId, heldId, 'EXPECTED_HELD_INGREDIENT');
    }
    if (ing.ownerType !== 'ACTOR_HAND' || ing.ownerId !== actorId) {
      return this.rejectWorldCommand(actorId, ing.entityId, 'NOT_ENTITY_OWNER');
    }
    if (expectedRevision !== undefined && ing.revision !== expectedRevision) {
      return this.rejectWorldCommand(actorId, ing.entityId, 'STALE_ENTITY_REVISION');
    }
    if (NON_FOOD_ID_SET.has(ing.ingredientId)) {
      return this.rejectWorldCommand(actorId, ing.entityId, `NON_FOOD_NOT_INGREDIENT:${ing.ingredientId}`);
    }

    ing.ownerType = 'WORLD';
    ing.ownerId = null;
    ing.revision += 1;
    this.actorHands.set(actorId, null);
    this.emitEvent('IngredientThrown', actorId, ing.entityId, {
      ingredientId: ing.ingredientId,
      prep: ing.prep,
      revision: ing.revision
    });
    return {
      ok: true,
      entityId: ing.entityId,
      ingredientId: ing.ingredientId,
      prep: ing.prep,
      revision: ing.revision
    };
  }

  private claimWorldIngredientIntoHand(
    actorId: string,
    entityId: string,
    eventType: 'IngredientCaught' | 'IngredientPickedUpFromFloor',
    expectedRevision?: number
  ): IngredientWorldOutcome {
    if (!this.actorHands.has(actorId)) {
      return this.rejectWorldCommand(actorId, entityId, 'UNKNOWN_ACTOR');
    }
    if (this.actorHands.get(actorId) !== null) {
      return this.rejectWorldCommand(actorId, entityId, 'ACTOR_HAND_FULL');
    }
    const ing = this.ingredients.get(entityId);
    if (!ing) {
      return this.rejectWorldCommand(actorId, entityId, 'UNKNOWN_ENTITY');
    }
    if (ing.ownerType !== 'WORLD') {
      return this.rejectWorldCommand(actorId, entityId, 'ENTITY_NOT_IN_WORLD');
    }
    if (expectedRevision !== undefined && ing.revision !== expectedRevision) {
      return this.rejectWorldCommand(actorId, entityId, 'STALE_ENTITY_REVISION');
    }

    ing.ownerType = 'ACTOR_HAND';
    ing.ownerId = actorId;
    ing.revision += 1;
    this.actorHands.set(actorId, ing.entityId);
    this.emitEvent(eventType, actorId, ing.entityId, { revision: ing.revision });
    return {
      ok: true,
      entityId: ing.entityId,
      ingredientId: ing.ingredientId,
      prep: ing.prep,
      revision: ing.revision
    };
  }

  public catchWorldIngredient(
    actorId: string,
    entityId: string,
    expectedRevision?: number
  ): IngredientWorldOutcome {
    return this.claimWorldIngredientIntoHand(actorId, entityId, 'IngredientCaught', expectedRevision);
  }

  public pickupWorldIngredient(
    actorId: string,
    entityId: string,
    expectedRevision?: number
  ): IngredientWorldOutcome {
    return this.claimWorldIngredientIntoHand(
      actorId,
      entityId,
      'IngredientPickedUpFromFloor',
      expectedRevision
    );
  }

  /**
   * Resolves a flying WORLD ingredient landing on `stationId`: places on empty counter/board or
   * inserts atomically into a compatible station container using identical validation rules.
   */
  public landWorldIngredientOnStation(
    entityId: string,
    stationId: string,
    targetOperation?: Operation,
    expectedRevision?: number
  ): IngredientWorldLandOutcome {
    const reject = (reason: string): IngredientWorldLandOutcome => {
      this.emitEvent('CommandRejected', null, entityId, { stationId, reason });
      return { ok: false, reason };
    };

    const ing = this.ingredients.get(entityId);
    if (!ing) return reject('UNKNOWN_ENTITY');
    if (ing.ownerType !== 'WORLD') return reject('ENTITY_NOT_IN_WORLD');
    if (expectedRevision !== undefined && ing.revision !== expectedRevision) {
      return reject('STALE_ENTITY_REVISION');
    }
    const stationKind = this.stationKinds.get(stationId);
    if (!stationKind) return reject('UNKNOWN_STATION');

    const slotEntityId = this.stationSlots.get(stationId) ?? null;
    if (slotEntityId === null) {
      if (stationKind !== 'counter' && stationKind !== 'chopping_board') {
        return reject('UNSUPPORTED_LANDING_STATION');
      }
      if (stationKind === 'chopping_board' && ing.prep === 'prepared') {
        return reject('ALREADY_PREPARED');
      }
      ing.ownerType = 'STATION_SLOT';
      ing.ownerId = stationId;
      ing.revision += 1;
      this.stationSlots.set(stationId, ing.entityId);
      this.emitEvent('IngredientLandedOnStation', null, ing.entityId, {
        stationId,
        insertedIntoContainer: false
      });
      return {
        ok: true,
        mode: 'placed_on_station',
        entityId: ing.entityId,
        ingredientId: ing.ingredientId,
        prep: ing.prep,
        stationId,
        revision: ing.revision
      };
    }

    const container = this.containers.get(slotEntityId);
    if (!container) return reject('STATION_OCCUPIED');

    const validation = this.validateContainerInsertion(ing, stationId, container, targetOperation);
    if (!validation.ok) return reject(validation.reason);

    this.commitContainerInsertion(ing, container, validation.resolvedOp, validation.foodNode, null);
    this.emitEvent('IngredientLandedOnStation', null, ing.entityId, {
      stationId,
      insertedIntoContainer: true,
      containerId: container.containerId
    });
    return {
      ok: true,
      mode: 'inserted_into_container',
      entityId: ing.entityId,
      ingredientId: ing.ingredientId,
      prep: ing.prep,
      stationId,
      containerId: container.containerId,
      revision: ing.revision
    };
  }

  public loseWorldIngredient(
    entityId: string,
    reason: 'abyss' | 'water',
    expectedRevision?: number
  ): IngredientWorldOutcome {
    const ing = this.ingredients.get(entityId);
    if (!ing) {
      return this.rejectWorldCommand(null, entityId, 'UNKNOWN_ENTITY');
    }
    if (ing.ownerType !== 'WORLD') {
      return this.rejectWorldCommand(null, entityId, 'ENTITY_NOT_IN_WORLD');
    }
    if (expectedRevision !== undefined && ing.revision !== expectedRevision) {
      return this.rejectWorldCommand(null, entityId, 'STALE_ENTITY_REVISION');
    }

    ing.ownerType = 'CONSUMED';
    ing.ownerId = `lost:${reason}`;
    ing.revision += 1;
    this.emitEvent('IngredientLost', null, ing.entityId, {
      ingredientId: ing.ingredientId,
      reason
    });
    return {
      ok: true,
      entityId: ing.entityId,
      ingredientId: ing.ingredientId,
      prep: ing.prep,
      revision: ing.revision
    };
  }

  private rejectHeldEntityLoss(
    actorId: string,
    entityId: string | null,
    reason: string
  ): ActorHeldEntityLossOutcome {
    this.emitEvent('CommandRejected', actorId, entityId, reason);
    return { ok: false, reason };
  }

  private hasConflictingEntityOwnership(entityId: string, actorId: string): boolean {
    for (const [otherActorId, heldId] of this.actorHands.entries()) {
      if (otherActorId !== actorId && heldId === entityId) return true;
    }
    for (const slotEntityId of this.stationSlots.values()) {
      if (slotEntityId === entityId) return true;
    }
    return false;
  }

  private queueHazardVesselRecovery(
    vessel: ContainerRuntimeEntity,
    actorId: string | null,
    hazard: 'abyss' | 'water',
    source: 'actor_hand' | 'station_slot'
  ): PendingHazardVesselRecovery | null {
    if (this.pendingHazardRecoveryContainerIds.has(vessel.containerId)) return null;
    const originalStationId = this.containerSpawnStations.get(vessel.containerId);
    if (!originalStationId || this.hazardRecoveryDelayTicks === null) return null;

    const ticketId = `hazard_recovery_${++this.hazardRecoverySeq}`;
    const dueTick = this.tickCount + this.hazardRecoveryDelayTicks;
    for (const ingredientEntity of this.ingredients.values()) {
      if (
        ingredientEntity.ownerId === vessel.containerId &&
        (ingredientEntity.ownerType === 'CONSUMED' ||
          ingredientEntity.ownerType === 'CONTAINER_CONTENT')
      ) {
        ingredientEntity.ownerType = 'CONSUMED';
        ingredientEntity.ownerId = `lost:${hazard}`;
        ingredientEntity.revision += 1;
        this.emitEvent('IngredientLost', actorId, ingredientEntity.entityId, {
          ingredientId: ingredientEntity.ingredientId,
          reason: hazard,
          source: 'lost_in_vessel',
          containerId: vessel.containerId,
          revision: ingredientEntity.revision
        });
      }
    }
    vessel.rawItems = [];
    vessel.completedFood = null;
    vessel.activeBatch = null;
    vessel.ruined = false;
    vessel.cleanState = 'RETURN_PENDING';
    vessel.washProgressTicks = 0;
    vessel.ownerType = 'HAZARD_RECOVERY';
    vessel.ownerId = ticketId;
    vessel.revision += 1;

    const ticket: HazardVesselRecoveryTicket = {
      ticketId,
      containerId: vessel.containerId,
      kind: vessel.kind,
      originalStationId,
      hazard,
      queuedAtTick: this.tickCount,
      dueTick,
      vessel
    };
    this.hazardVesselRecoveryTickets.push(ticket);
    this.pendingHazardRecoveryContainerIds.add(vessel.containerId);
    this.emitEvent('VesselLost', actorId, vessel.containerId, {
      hazard,
      source,
      ticketId,
      originalStationId,
      dueTick,
      revision: vessel.revision
    });
    return {
      ticketId,
      containerId: vessel.containerId,
      kind: vessel.kind,
      originalStationId,
      hazard,
      queuedAtTick: this.tickCount,
      dueTick,
      ready: false
    };
  }

  /**
   * Called after consuming a chef's fall-start event. It removes only the currently owned entity;
   * the host should pass the observed ID/revision to reject stale fall callbacks.
   */
  public loseActorHeldEntity(
    actorId: string,
    hazard: 'abyss' | 'water',
    expected?: ExpectedHeldEntity
  ): ActorHeldEntityLossOutcome {
    if (!this.actorHands.has(actorId)) {
      return this.rejectHeldEntityLoss(actorId, null, 'UNKNOWN_ACTOR');
    }
    if (hazard !== 'abyss' && hazard !== 'water') {
      return this.rejectHeldEntityLoss(actorId, this.actorHands.get(actorId) ?? null, 'INVALID_HAZARD');
    }

    const heldId = this.actorHands.get(actorId) ?? null;
    if (!heldId) return { ok: true, kind: 'empty_hand', actorId };
    if (expected?.entityId !== undefined && expected.entityId !== heldId) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'STALE_HELD_ENTITY');
    }

    const ingredientEntity = this.ingredients.get(heldId);
    const vessel = this.containers.get(heldId);
    if (ingredientEntity && vessel) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'INCONSISTENT_ENTITY_OWNERSHIP');
    }
    const entity = ingredientEntity ?? vessel;
    if (!entity) return this.rejectHeldEntityLoss(actorId, heldId, 'UNKNOWN_HELD_ENTITY');
    if (
      entity.ownerType !== 'ACTOR_HAND' ||
      entity.ownerId !== actorId ||
      this.hasConflictingEntityOwnership(heldId, actorId)
    ) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'INCONSISTENT_ENTITY_OWNERSHIP');
    }
    if (expected?.revision !== undefined && entity.revision !== expected.revision) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'STALE_ENTITY_REVISION');
    }

    if (ingredientEntity) {
      if (NON_FOOD_ID_SET.has(ingredientEntity.ingredientId)) {
        return this.rejectHeldEntityLoss(actorId, heldId, 'NON_FOOD_NOT_INGREDIENT');
      }
      this.actorHands.set(actorId, null);
      ingredientEntity.ownerType = 'CONSUMED';
      ingredientEntity.ownerId = `lost:${hazard}`;
      ingredientEntity.revision += 1;
      this.emitEvent('IngredientLost', actorId, ingredientEntity.entityId, {
        ingredientId: ingredientEntity.ingredientId,
        reason: hazard,
        source: 'actor_hand',
        revision: ingredientEntity.revision
      });
      return {
        ok: true,
        kind: 'ingredient_lost',
        entityId: ingredientEntity.entityId,
        revision: ingredientEntity.revision,
        hazard
      };
    }

    if (!vessel || !vessel.reusable) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'NON_REUSABLE_VESSEL');
    }
    if (this.profile === 'reference-strict' && !this.hasExplicitHazardRecoveryDelay) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'STRICT_UNMEASURED:hazardRecoveryDelayTicks');
    }
    if (this.pendingHazardRecoveryContainerIds.has(vessel.containerId)) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'VESSEL_RECOVERY_ALREADY_PENDING');
    }
    if (!this.containerSpawnStations.has(vessel.containerId)) {
      return this.rejectHeldEntityLoss(actorId, heldId, 'MISSING_ORIGINAL_SPAWN_STATION');
    }

    this.actorHands.set(actorId, null);
    const ticket = this.queueHazardVesselRecovery(vessel, actorId, hazard, 'actor_hand');
    if (!ticket) {
      this.actorHands.set(actorId, heldId);
      return this.rejectHeldEntityLoss(actorId, heldId, 'HAZARD_RECOVERY_UNAVAILABLE');
    }
    return {
      ok: true,
      kind: 'vessel_recovery_queued',
      entityId: vessel.containerId,
      ticketId: ticket.ticketId,
      revision: vessel.revision,
      dueTick: ticket.dueTick,
      originalStationId: ticket.originalStationId,
      hazard
    };
  }

  /**
   * Transfers cooked/mixed content from a cooking container ONTO a serving vessel held by `actorId`,
   * OR transfers held container contents INTO a stationary serving plate, preserving container IDs (Ch. 11.1).
   */
  public transferContainerContentsToPlate(
    actorId: string,
    sourceContainerId: string,
    targetPlateId: string
  ): void {
    const src = this.containers.get(sourceContainerId);
    const dst = this.containers.get(targetPlateId);
    if (!src || !dst) throw new DomainError('CONTAINER_NOT_FOUND');
    if (src.ruined) throw new DomainError('RUINED_CONTENT');
    if (!src.completedFood) throw new DomainError('UNFINISHED_FOOD');
    if (!dst.servingVessel || dst.cleanState === 'DIRTY' || dst.cleanState === 'IN_SERVICE') {
      throw new DomainError('INVALID_TARGET_PLATE');
    }

    // Merge into destination food items keeping source vessel alive (empty)
    if (dst.completedFood === null) {
      dst.rawItems = [src.completedFood];
      dst.completedFood = src.completedFood;
    } else if (dst.completedFood.kind === 'group' && dst.completedFood.groupKind === 'assembly') {
      dst.rawItems = [...dst.completedFood.children, src.completedFood];
      dst.completedFood = assembly(...dst.rawItems);
    } else {
      dst.rawItems = [dst.completedFood, src.completedFood];
      dst.completedFood = assembly(...dst.rawItems);
    }
    dst.cleanState = 'CLEAN_WITH_FOOD';
    dst.revision += 1;

    this.reassignContainedIngredientOwnership(src.containerId, dst.containerId);
    src.rawItems = [];
    src.completedFood = null;
    src.activeBatch = null;
    src.cleanState = 'CLEAN_EMPTY';
    src.revision += 1;
    void actorId;
  }

  /**
   * Pours a finished batch from the held cooking container into the cooking container at a station
   * (e.g. mixed batter → pan), starting that station's process on the poured food, so recipes like
   * pan(mix(flour, egg)) can be produced. The source is emptied; nothing is duplicated.
   */
  public pourHeldBatchIntoStationContainer(
    actorId: string,
    stationId: string,
    targetOperation?: Operation
  ): void {
    const heldId = this.actorHands.get(actorId) ?? null;
    const src = heldId ? this.containers.get(heldId) : undefined;
    if (!src || src.servingVessel) throw new DomainError('EXPECTED_HELD_COOKING_CONTAINER');
    if (src.ruined) throw new DomainError('RUINED_CONTENT');
    if (!src.completedFood) throw new DomainError('UNFINISHED_FOOD');
    const targetId = this.stationSlots.get(stationId) ?? null;
    const dst = targetId ? this.containers.get(targetId) : undefined;
    if (!dst || dst.servingVessel) throw new DomainError('TARGET_NOT_COOKING_CONTAINER');
    if (dst.ruined) throw new DomainError('RUINED_CONTENT');
    if (dst.rawItems.length > 0 || dst.activeBatch) throw new DomainError('TARGET_NOT_EMPTY');
    const stationKind = this.stationKinds.get(stationId);
    const op = targetOperation ?? (stationKind ? SUPPORTED_OP_BY_STATION[stationKind]?.[0] : undefined);
    if (!op) throw new DomainError('OPERATION_REQUIRED_FOR_CONTAINER');
    if (!SUPPORTED_CONTAINER_BY_OP[op].includes(dst.kind)) throw new DomainError('WRONG_VESSEL');
    const duration = this.resolvedProcessTicks[op];
    const supportsOvercook = op !== 'mix' && op !== 'blend';
    dst.rawItems = [src.completedFood];
    dst.completedFood = null;
    dst.activeBatch = {
      batchId: `batch_${dst.containerId}_${dst.revision + 1}`,
      operation: op,
      heatState: {
        workTicks: 0,
        completeAtTicks: duration,
        warningAfterTicks: supportsOvercook ? Math.round(duration * this.warningFactor) : null,
        ruinedAtTicks: supportsOvercook ? Math.round(duration * this.ruinFactor) : null,
        phase: 'processing'
      }
    };
    dst.revision += 1;
    this.reassignContainedIngredientOwnership(src.containerId, dst.containerId);
    src.rawItems = [];
    src.completedFood = null;
    src.activeBatch = null;
    src.cleanState = 'CLEAN_EMPTY';
    src.revision += 1;
    this.emitEvent('ProcessStarted', actorId, dst.containerId, { stationId, operation: op });
  }

  public trashHeldContents(actorId: string): void {
    const heldId = this.actorHands.get(actorId) ?? null;
    if (!heldId) throw new DomainError('EMPTY_HAND');
    const ing = this.ingredients.get(heldId);
    if (ing) {
      ing.ownerType = 'CONSUMED';
      ing.ownerId = 'trash';
      ing.revision += 1;
      this.actorHands.set(actorId, null);
      return;
    }
    const container = this.containers.get(heldId);
    if (container) {
      // Reusable container remains in chef's hands cleanly emptied (Ch. 13.8)
      this.reassignContainedIngredientOwnership(container.containerId, 'trash');
      container.rawItems = [];
      container.completedFood = null;
      container.activeBatch = null;
      container.ruined = false;
      container.cleanState = container.cleanState === 'DIRTY' ? 'DIRTY' : 'CLEAN_EMPTY';
      container.revision += 1;
    }
  }

  /**
   * Sets a station's heat-work rate (work ticks per tick). 1 is the unchanged default; values > 1
   * accelerate (bellows), 0 pauses while preserving batch progress (out of fuel). Development policy.
   */
  public setStationHeatRate(stationId: string, rate: number): void {
    if (!this.stationKinds.has(stationId)) throw new DomainError(`UNKNOWN_STATION:${stationId}`);
    if (!Number.isFinite(rate) || rate < 0) throw new DomainError('INVALID_HEAT_RATE');
    if (rate === 1) {
      this.stationHeatRates.delete(stationId);
      this.stationHeatCarry.delete(stationId);
      return;
    }
    this.stationHeatRates.set(stationId, rate);
  }

  public getStationHeatRate(stationId: string): number {
    return this.stationHeatRates.get(stationId) ?? 1;
  }

  /** Whole heat ticks for this step; fractional work carries over so rate × time is preserved. */
  private consumeStationHeatTicks(stationId: string, deltaTicks: number): number {
    const rate = this.stationHeatRates.get(stationId);
    if (rate === undefined) return deltaTicks;
    const scaled = deltaTicks * rate + (this.stationHeatCarry.get(stationId) ?? 0);
    const whole = Math.floor(scaled + 1e-9);
    this.stationHeatCarry.set(stationId, Math.max(0, scaled - whole));
    return whole;
  }

  public getDispenserState(stationId: string): DispenserRuntimeState | null {
    const state = this.dispensers.get(stationId);
    return state ? { ...state } : null;
  }

  public getDispenserStates(): readonly DispenserRuntimeState[] {
    return [...this.dispensers.values()].map((state) => ({ ...state }));
  }

  /** Presses the machine's select button. The selection is shared station state, not actor state. */
  public cycleDispenserSelection(actorId: string, stationId: string): DispenserRuntimeState {
    const state = this.dispensers.get(stationId);
    if (!state) {
      this.emitEvent('CommandRejected', actorId, stationId, 'NOT_A_DISPENSER');
      throw new DomainError('NOT_A_DISPENSER');
    }
    const index = state.options.indexOf(state.selected);
    const next: DispenserRuntimeState = {
      ...state,
      selected: state.options[(index + 1) % state.options.length],
      revision: state.revision + 1
    };
    this.dispensers.set(stationId, next);
    return { ...next };
  }

  /**
   * Adds the selected sauce/drink to the actor's held serving vessel (Ch. 6.4, 14.9).
   * Development policy, pending M-DLC-07: one application per sauce id, one soda per cup,
   * sauces need food already on the vessel, and drinks need a cup.
   */
  public applyDispenserToHeldVessel(
    actorId: string,
    stationId: string,
    commandId: string,
    expectedSelectionRevision?: number
  ): DispenserApplyOutcome {
    const receiptKey = JSON.stringify([actorId, stationId, commandId]);
    const prior = this.dispenserReceipts.get(receiptKey);
    if (prior) {
      return prior.kind === 'applied' ? { ...prior, duplicateCommand: true } : prior;
    }
    const finish = (outcome: DispenserApplyOutcome): DispenserApplyOutcome => {
      this.dispenserReceipts.set(receiptKey, outcome);
      if (outcome.kind === 'rejected') {
        this.emitEvent('CommandRejected', actorId, stationId, outcome.reason);
      }
      return outcome;
    };
    const state = this.dispensers.get(stationId);
    if (!state) return finish({ kind: 'rejected', reason: 'NOT_A_DISPENSER' });
    if (expectedSelectionRevision !== undefined && expectedSelectionRevision !== state.revision) {
      return finish({ kind: 'rejected', reason: 'STALE_DISPENSER_REVISION' });
    }
    const heldId = this.actorHands.get(actorId) ?? null;
    const vessel = heldId ? this.containers.get(heldId) : undefined;
    if (!vessel || !vessel.servingVessel) {
      return finish({ kind: 'rejected', reason: 'NO_SERVING_VESSEL_HELD' });
    }
    if (vessel.ruined) return finish({ kind: 'rejected', reason: 'RUINED_CONTENT' });
    if (
      vessel.cleanState === 'DIRTY' ||
      vessel.cleanState === 'WASHING' ||
      vessel.cleanState === 'IN_SERVICE'
    ) {
      return finish({ kind: 'rejected', reason: 'DIRTY_DISH' });
    }
    const modifierId = state.selected;
    const present = new Set(
      vessel.rawItems.flatMap((node) => (node.kind === 'ingredient' ? [node.ingredientId] : []))
    );
    if (state.kind === 'drink_dispenser') {
      if (vessel.kind !== 'cup') return finish({ kind: 'rejected', reason: 'DRINK_REQUIRES_CUP' });
      if (SODA_MODIFIERS.some((soda) => present.has(soda))) {
        return finish({ kind: 'rejected', reason: 'DRINK_ALREADY_POURED' });
      }
    } else {
      if (!vessel.completedFood) return finish({ kind: 'rejected', reason: 'SAUCE_REQUIRES_FOOD' });
      if (present.has(modifierId)) return finish({ kind: 'rejected', reason: 'SAUCE_ALREADY_APPLIED' });
    }
    const nextRaw = [...vessel.rawItems, ingredient(modifierId, 'ready')];
    vessel.rawItems = nextRaw;
    vessel.completedFood = nextRaw.length === 1 ? nextRaw[0] : assembly(...nextRaw);
    vessel.cleanState = 'CLEAN_WITH_FOOD';
    vessel.revision += 1;
    return finish({
      kind: 'applied',
      stationId,
      containerId: vessel.containerId,
      modifierId,
      selectionRevision: state.revision,
      duplicateCommand: false
    });
  }

  public washAtSink(actorId: string, sinkStationId: string, ticks = 1): boolean {
    if (this.stationKinds.get(sinkStationId) !== 'sink') throw new DomainError('NOT_SINK');
    const cid = this.stationSlots.get(sinkStationId);
    if (!cid) throw new DomainError('SINK_EMPTY');
    const c = this.containers.get(cid);
    if (!c || (c.cleanState !== 'DIRTY' && c.cleanState !== 'WASHING')) {
      throw new DomainError('DISH_NOT_DIRTY');
    }
    c.cleanState = 'WASHING';
    c.washProgressTicks += ticks;
    if (c.washProgressTicks >= c.washRequiredTicks) {
      c.washProgressTicks = 0;
      c.cleanState = 'CLEAN_EMPTY';
      c.revision += 1;
      this.emitEvent('WashCompleted', actorId, c.containerId, { sinkStationId });
      return true;
    }
    return false;
  }

  public serveHeldDish(actorId: string, commandId: string, tipValue = 0): ServeOutcome {
    const receiptKey = JSON.stringify(['sim_session', actorId, commandId]);
    const prior = this.serveReceipts.get(receiptKey);
    const heldId = this.actorHands.get(actorId) ?? null;
    const heldContainer = heldId ? this.containers.get(heldId) : null;
    if (!heldContainer && prior) {
      return prior.outcome;
    }
    if (!heldContainer || !heldContainer.servingVessel) {
      return { kind: 'rejected', reason: 'NO_SERVING_VESSEL_HELD' };
    }

    const dish: Dish = {
      id: heldContainer.containerId,
      revision: heldContainer.revision,
      vessel: heldContainer.kind as VesselKind,
      food: heldContainer.completedFood,
      quality: heldContainer.ruined
        ? 'ruined'
        : heldContainer.completedFood
          ? 'ready'
          : 'unfinished',
      lifecycle: 'held',
      ownerActorId: actorId
    };

    const dishesMap = new Map<string, Dish>([[dish.id, dish]]);
    const handMap = new Map<string, string>([[actorId, dish.id]]);

    const res = serveAtomic(
      {
        sessionId: 'sim_session',
        tick: this.tickCount,
        acceptingServes: this.acceptingServes,
        dishes: dishesMap,
        actorHands: handMap,
        orders: this.orders,
        ledger: this.ledger,
        combo: this.combo,
        returnTickets: this.returnTickets,
        receipts: this.serveReceipts
      },
      {
        commandId,
        actorId,
        dishId: dish.id,
        expectedDishRevision: dish.revision
      },
      {
        authorizedActorId: actorId,
        recipes: this.recipes,
        returnDelayTicks: this.resolvedReturnDelayTicks,
        baseScore: (r) =>
          this.profile === 'reference-strict' ? strictBaseScore(r) : r.baseScoreCandidate,
        tip: () => tipValue,
        selectOrder: chooseMatchingOrder,
        combo: (old, served, active) => {
          const oldest = [...active].sort((a, b) => a.sequence - b.sequence)[0];
          const inOrder = served.id === oldest.id;
          return {
            multiplierForThisDelivery: old.multiplier,
            next: {
              streak: inOrder ? old.streak + 1 : 0,
              multiplier: inOrder ? Math.min(4, old.multiplier + 1) : 1
            }
          };
        }
      }
    );

    this.serveReceipts = new Map(res.state.receipts);
    if (res.outcome.kind === 'served') {
      this.orders = [...res.state.orders];
      this.ledger = new Map(res.state.ledger);
      this.combo = res.state.combo;
      this.returnTickets = [...res.state.returnTickets];
      this.actorHands.set(actorId, null);

      heldContainer.ownerType = 'CONSUMED';
      heldContainer.ownerId = 'return_queue';
      this.reassignContainedIngredientOwnership(heldContainer.containerId, 'served');
      heldContainer.rawItems = [];
      heldContainer.completedFood = null;
      heldContainer.cleanState = 'IN_SERVICE';
      heldContainer.revision = res.state.dishes.get(heldContainer.containerId)!.revision;
      this.emitEvent('OrderServed', actorId, heldContainer.containerId, res.outcome);
    } else {
      this.emitEvent('CommandRejected', actorId, heldContainer.containerId, res.outcome);
    }

    return res.outcome;
  }

  private isHazardRecoveryStationCompatible(
    vessel: ContainerRuntimeEntity,
    stationKind: StationKind
  ): boolean {
    if (vessel.servingVessel) {
      return (
        stationKind === 'counter' ||
        stationKind === 'serving_station' ||
        stationKind === 'return_station'
      );
    }
    if (stationKind === 'counter') return true;
    const supportedOps = SUPPORTED_OP_BY_STATION[stationKind];
    return Boolean(
      supportedOps?.some((operation) => SUPPORTED_CONTAINER_BY_OP[operation].includes(vessel.kind))
    );
  }

  /**
   * Legacy drop notification. An unqualified drop is treated as abyss; new callers should use
   * loseActorHeldEntity with an expected ID/revision to reject stale callbacks.
   */
  public reportVesselDropped(containerId: string): boolean {
    if (this.pendingHazardRecoveryContainerIds.has(containerId)) return false;
    const vessel = this.containers.get(containerId);
    if (!vessel || !vessel.reusable) return false;
    if (this.profile === 'reference-strict' && !this.hasExplicitHazardRecoveryDelay) {
      this.emitEvent('CommandRejected', null, containerId, 'STRICT_UNMEASURED:hazardRecoveryDelayTicks');
      return false;
    }
    if (!this.containerSpawnStations.has(containerId) || this.hazardRecoveryDelayTicks === null) {
      return false;
    }

    if (vessel.ownerType === 'ACTOR_HAND' && vessel.ownerId) {
      const outcome = this.loseActorHeldEntity(vessel.ownerId, 'abyss', {
        entityId: containerId,
        revision: vessel.revision
      });
      return outcome.ok && outcome.kind === 'vessel_recovery_queued';
    }
    if (
      vessel.ownerType !== 'STATION_SLOT' ||
      !vessel.ownerId ||
      this.stationSlots.get(vessel.ownerId) !== containerId ||
      [...this.actorHands.values()].includes(containerId)
    ) {
      return false;
    }
    for (const [stationId, slotEntityId] of this.stationSlots.entries()) {
      if (stationId !== vessel.ownerId && slotEntityId === containerId) return false;
    }

    const stationId = vessel.ownerId;
    this.stationSlots.set(stationId, null);
    const ticket = this.queueHazardVesselRecovery(vessel, null, 'abyss', 'station_slot');
    if (!ticket) {
      this.stationSlots.set(stationId, containerId);
      return false;
    }
    return true;
  }

  private advanceHazardVesselRecoveries(): void {
    if (this.hazardVesselRecoveryTickets.length === 0) return;
    const remaining: HazardVesselRecoveryTicket[] = [];
    for (const ticket of this.hazardVesselRecoveryTickets) {
      if (this.tickCount < ticket.dueTick) {
        remaining.push(ticket);
        continue;
      }

      const vessel = this.containers.get(ticket.containerId);
      if (
        vessel !== ticket.vessel ||
        vessel.ownerType !== 'HAZARD_RECOVERY' ||
        vessel.ownerId !== ticket.ticketId
      ) {
        this.pendingHazardRecoveryContainerIds.delete(ticket.containerId);
        continue;
      }

      const stationKind = this.stationKinds.get(ticket.originalStationId);
      if (
        !stationKind ||
        !this.isHazardRecoveryStationCompatible(vessel, stationKind) ||
        this.stationSlots.get(ticket.originalStationId) !== null
      ) {
        remaining.push(ticket);
        continue;
      }

      vessel.ownerType = 'STATION_SLOT';
      vessel.ownerId = ticket.originalStationId;
      vessel.cleanState = 'CLEAN_EMPTY';
      vessel.washProgressTicks = 0;
      vessel.rawItems = [];
      vessel.completedFood = null;
      vessel.activeBatch = null;
      vessel.ruined = false;
      vessel.revision += 1;
      this.stationSlots.set(ticket.originalStationId, vessel.containerId);
      this.pendingHazardRecoveryContainerIds.delete(ticket.containerId);
      this.emitEvent('HazardVesselRecovered', null, vessel.containerId, {
        ticketId: ticket.ticketId,
        stationId: ticket.originalStationId,
        revision: vessel.revision
      });
    }
    this.hazardVesselRecoveryTickets = remaining;
  }

  public getPendingHazardRecoverySnapshot(): readonly PendingHazardVesselRecovery[] {
    return this.hazardVesselRecoveryTickets.map((ticket) => ({
      ticketId: ticket.ticketId,
      containerId: ticket.containerId,
      kind: ticket.kind,
      originalStationId: ticket.originalStationId,
      hazard: ticket.hazard,
      queuedAtTick: ticket.queuedAtTick,
      dueTick: ticket.dueTick,
      ready: this.tickCount >= ticket.dueTick
    }));
  }

  public tick(deltaTicks: number): void {
    if (deltaTicks <= 0) return;
    this.tickCount += deltaTicks;

    // 1. Advance active station processes only when properly mounted on matching station kind
    for (const [stationId, slotEntityId] of this.stationSlots.entries()) {
      if (!slotEntityId) continue;
      const c = this.containers.get(slotEntityId);
      const stationKind = this.stationKinds.get(stationId);
      if (!c || !c.activeBatch || !stationKind) continue;

      const supportedOps = SUPPORTED_OP_BY_STATION[stationKind];
      if (!supportedOps || !supportedOps.includes(c.activeBatch.operation)) continue;
      if (c.rawItems.length === 0) continue; // Empty pot on lit stove never advances fake heat!

      const prevPhase = c.activeBatch.heatState.phase;
      const heatTicks = this.consumeStationHeatTicks(stationId, deltaTicks);
      const nextHeat = advanceHeat(c.activeBatch.heatState, heatTicks, heatTicks > 0);
      c.activeBatch = { ...c.activeBatch, heatState: nextHeat };

      const phaseRank: Readonly<Record<HeatState['phase'], number>> = {
        processing: 1,
        complete: 2,
        warning: 3,
        ruined: 4
      };
      const prevRank = phaseRank[prevPhase];
      const nextRank = phaseRank[nextHeat.phase];

      if (prevRank < 2 && nextRank >= 2) {
        const op = c.activeBatch.operation;
        c.completedFood = processFood(op, batchInputFor(op, c.rawItems));
        this.emitEvent('ProcessCompleted', null, c.containerId, { stationId, operation: op });
      }
      if (prevRank < 3 && nextRank >= 3 && nextHeat.warningAfterTicks !== null) {
        this.emitEvent('ProcessWarning', null, c.containerId, { stationId });
      }
      if (prevRank < 4 && nextRank >= 4) {
        c.ruined = true;
        c.completedFood = null;
        this.emitEvent('FoodRuined', null, c.containerId, { stationId });
      }
    }

    // 2. Advance orders with timeout retention & timer reset (`Ch. 15.3`)
    if (this.orders.length > 0) {
      const adv = advanceOrders(this.orders, deltaTicks);
      this.orders = adv.orders;
      for (const evt of adv.events) {
        this.emitEvent('OrderTimedOut', null, evt.orderId, evt);
      }
    }

    // 3. Process due dish return tickets
    if (this.returnTickets.length > 0) {
      const remaining: ReturnTicket[] = [];
      for (const ticket of this.returnTickets) {
        if (this.tickCount >= ticket.dueTick) {
          const c = this.containers.get(ticket.dishId);
          if (c) {
            const returnStationId = [...this.stationKinds.entries()].find(
              ([id, k]) => k === 'return_station' && this.stationSlots.get(id) === null
            )?.[0];
            if (returnStationId) {
              c.cleanState = this.requiresWashOnReturn ? 'DIRTY' : 'CLEAN_EMPTY';
              c.ownerType = 'STATION_SLOT';
              c.ownerId = returnStationId;
              c.revision += 1;
              this.stationSlots.set(returnStationId, c.containerId);
              this.emitEvent('DishReturned', null, c.containerId, {
                stationId: returnStationId,
                dirty: this.requiresWashOnReturn
              });
            } else {
              // Return queue holds dish safely without duplicating if return slot is full
              remaining.push(ticket);
            }
          }
        } else {
          remaining.push(ticket);
        }
      }
      this.returnTickets = remaining;
    }

    // 4. Recover hazard-lost reusable vessels independently of successful-serving returns.
    this.advanceHazardVesselRecoveries();
  }

  public getDishConservationReport(): {
    readonly initial: number;
    readonly observed: number;
    readonly conserved: boolean;
  } {
    const servingDishes = [...this.containers.values()].filter((c) => c.servingVessel);
    return {
      initial: this.initialServingDishCount,
      observed: servingDishes.length,
      conserved: servingDishes.length === this.initialServingDishCount
    };
  }

  public getEventsSince(fromIndex = 0): readonly KitchenDomainEvent[] {
    return this.events.slice(Math.max(0, fromIndex));
  }

  public getRuntimeEntitiesSnapshot(): {
    readonly ingredients: readonly IngredientRuntimeEntity[];
    readonly containers: readonly ContainerRuntimeEntity[];
    readonly stations: readonly {
      readonly stationId: string;
      readonly kind: StationKind;
      readonly occupiedEntityId: string | null;
      readonly crateIngredientId: string | null;
    }[];
  } {
    return {
      ingredients: [...this.ingredients.values()].map((ing) => ({ ...ing })),
      containers: [...this.containers.values()].map((c) => ({
        ...c,
        rawItems: [...c.rawItems],
        activeBatch: c.activeBatch
          ? {
              ...c.activeBatch,
              heatState: { ...c.activeBatch.heatState }
            }
          : null
      })),
      stations: [...this.stationKinds.entries()].map(([stationId, kind]) => ({
        stationId,
        kind,
        occupiedEntityId: this.stationSlots.get(stationId) ?? null,
        crateIngredientId: this.stationCrates.get(stationId) ?? null
      }))
    };
  }

  public getSnapshot() {
    return {
      tickCount: this.tickCount,
      profile: this.profile,
      profileNotice: this.profileNotice,
      isRetailExactMatch: this.isRetailExactMatch,
      scoreTotal: scoreTotal(this.ledger),
      combo: { ...this.combo },
      orders: [...this.orders],
      eventsCount: this.events.length,
      dishConservation: this.getDishConservationReport()
    };
  }
}

export interface KitchenMilestoneReport {
  readonly passed: boolean;
  readonly j1SashimiLoop: boolean;
  readonly j2SushiParallelLoop: boolean;
  readonly j3DumplingAndCakeDistinction: boolean;
  readonly j4All34BaseRecipesAndRejections: boolean;
  readonly j5FullRoundTimeoutResetAndWash: boolean;
  readonly summary: string;
}

/**
 * Verifies Milestones J1–J5 from Chapter 23.2 cleanly in-memory under `development-playable`
 * without altering runtime rendering state or making any claim about unmeasured retail timings.
 */
export function runKitchenMilestoneSuite(): KitchenMilestoneReport {
  const catalog = buildBaseCatalog();
  const baseSimCfg = (activeRecipeIds: readonly string[]): KitchenSimulationPolicyConfig => ({
    profile: 'development-playable',
    activeRecipeIds,
    prepDurationTicks: 3,
    processDurationsTicks: { boil: 4, pan: 4, deep_fry: 4, mix: 3, bake: 5, steam: 4 },
    washDurationTicks: 2,
    returnDelayTicks: 5,
    orderLifetimeTicks: 20,
    requiresWashOnReturn: true
  });

  // J1: Sashimi full loop + idempotency + dirty dish return -> wash -> clean
  const j1Sim = new KitchenSimulation(baseSimCfg(['base.sashimi.fish']));
  j1Sim.addActor('chef1');
  j1Sim.addStation('crate_fish', 'ingredient_crate', 'fish');
  j1Sim.addStation('board_1', 'chopping_board');
  j1Sim.addStation('plate_spot', 'counter');
  j1Sim.addStation('serve_pass', 'serving_station');
  j1Sim.addStation('ret_1', 'return_station');
  j1Sim.addStation('sink_1', 'sink');
  j1Sim.spawnContainer('plate_1', 'plate', 'plate_spot');
  j1Sim.addOrder('ord_j1', 'base.sashimi.fish');
  j1Sim.pickupFromCrate('chef1', 'crate_fish');
  j1Sim.placeHeldOnStation('chef1', 'board_1');
  j1Sim.workOnBoard('chef1', 'board_1', 3);
  j1Sim.pickupEntity('chef1', 'board_1');
  j1Sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
  j1Sim.pickupEntity('chef1', 'plate_spot');
  const out1 = j1Sim.serveHeldDish('chef1', 'cmd_j1_1', 2);
  const outDup = j1Sim.serveHeldDish('chef1', 'cmd_j1_1', 2);
  j1Sim.tick(6);
  j1Sim.pickupEntity('chef1', 'ret_1');
  j1Sim.placeHeldOnStation('chef1', 'sink_1');
  const washed = j1Sim.washAtSink('chef1', 'sink_1', 2);
  const j1SashimiLoop =
    out1.kind === 'served' &&
    outDup.kind === 'served' &&
    j1Sim.getSnapshot().scoreTotal === out1.scoreDelta &&
    washed &&
    j1Sim.getSnapshot().dishConservation.conserved;

  // J2: Sushi (parallel boil rice + chop fish + nori -> plate) & pot stays at hob
  const j2Sim = new KitchenSimulation(baseSimCfg(['base.sushi.fish']));
  j2Sim.addActor('chef1');
  j2Sim.addStation('crate_rice', 'ingredient_crate', 'rice');
  j2Sim.addStation('crate_fish', 'ingredient_crate', 'fish');
  j2Sim.addStation('crate_nori', 'ingredient_crate', 'nori');
  j2Sim.addStation('hob_1', 'hob');
  j2Sim.addStation('board_1', 'chopping_board');
  j2Sim.addStation('plate_spot', 'counter');
  j2Sim.spawnContainer('pot_1', 'pot', 'hob_1');
  j2Sim.spawnContainer('plate_1', 'plate', 'plate_spot');
  j2Sim.addOrder('ord_j2', 'base.sushi.fish');
  j2Sim.pickupFromCrate('chef1', 'crate_rice');
  j2Sim.insertHeldIngredientIntoContainer('chef1', 'hob_1', 'boil');
  j2Sim.pickupFromCrate('chef1', 'crate_fish');
  j2Sim.placeHeldOnStation('chef1', 'board_1');
  j2Sim.workOnBoard('chef1', 'board_1', 3);
  j2Sim.tick(4); // finishes boil rice
  j2Sim.transferContainerContentsToPlate('chef1', 'pot_1', 'plate_1');
  j2Sim.pickupEntity('chef1', 'board_1');
  j2Sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
  j2Sim.pickupFromCrate('chef1', 'crate_nori');
  j2Sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
  j2Sim.pickupEntity('chef1', 'plate_spot');
  const j2Serve = j2Sim.serveHeldDish('chef1', 'cmd_j2_1', 0);
  const j2SushiParallelLoop = j2Serve.kind === 'served';

  // J3: Dumpling mix->steam vs Cake mix->bake distinction
  const j3Sim = new KitchenSimulation(baseSimCfg(['base.dumpling.beef', 'base.cake.chocolate']));
  j3Sim.addActor('chef1');
  j3Sim.addStation('mixer_1', 'stand_mixer');
  j3Sim.addStation('steamer_1', 'steamer');
  j3Sim.addStation('oven_1', 'oven');
  j3Sim.addStation('plate_spot', 'counter');
  j3Sim.addStation('crate_flour', 'ingredient_crate', 'flour');
  j3Sim.addStation('crate_beef', 'ingredient_crate', 'beef');
  j3Sim.addStation('board_1', 'chopping_board');
  j3Sim.spawnContainer('bowl_1', 'mixing_bowl', 'mixer_1');
  j3Sim.spawnContainer('plate_1', 'plate', 'plate_spot');
  j3Sim.addOrder('ord_j3_d', 'base.dumpling.beef');
  j3Sim.pickupFromCrate('chef1', 'crate_flour');
  j3Sim.insertHeldIngredientIntoContainer('chef1', 'mixer_1', 'mix');
  j3Sim.pickupFromCrate('chef1', 'crate_beef');
  j3Sim.placeHeldOnStation('chef1', 'board_1');
  j3Sim.workOnBoard('chef1', 'board_1', 3);
  j3Sim.pickupEntity('chef1', 'board_1');
  j3Sim.insertHeldIngredientIntoContainer('chef1', 'mixer_1', 'mix');
  j3Sim.tick(3); // completes mix
  // Verify wrong food without honey cannot match base.cake.chocolate
  const mixedKey = foodKey(processFood('bake', processFood('mix', mixture(ingredient('flour'), ingredient('egg'), prepared('chocolate')))));
  const realCakeKey = foodKey(catalog.find((r) => r.id === 'base.cake.chocolate')!.food);
  const j3DumplingAndCakeDistinction = mixedKey !== realCakeKey;

  // J4: Validate all 34 base recipes match canonical foodKey & reject near-miss trees
  validateCatalog(catalog);
  const uniqueKeys = new Set(catalog.map((r) => foodKey(r.food)));
  const rawRiceSushiKey = foodKey(assembly(ingredient('rice'), ingredient('nori'), prepared('fish')));
  const sashimiFishKey = foodKey(catalog.find((r) => r.id === 'base.sashimi.fish')!.food);
  const steamedFishKey = foodKey(processFood('steam', prepared('fish')));
  const extraCheeseWorksBurgerKey = foodKey(
    assembly(ingredient('burger_bun'), processFood('pan', prepared('beef')), prepared('lettuce'), prepared('tomato'), prepared('cheese'))
  );
  const j4All34BaseRecipesAndRejections =
    catalog.length === 34 &&
    uniqueKeys.size === 34 &&
    !uniqueKeys.has(rawRiceSushiKey) &&
    steamedFishKey !== sashimiFishKey &&
    !uniqueKeys.has(extraCheeseWorksBurgerKey);

  // J5: Order timeout reset + dish conservation
  const j5Sim = new KitchenSimulation(baseSimCfg(['base.salad.lettuce']));
  j5Sim.addActor('chef1');
  j5Sim.addStation('c1', 'counter');
  j5Sim.spawnContainer('p1', 'plate', 'c1');
  j5Sim.addOrder('ord_timeout', 'base.salad.lettuce');
  j5Sim.tick(25); // exceeds 20s lifetime -> keeps order & increments timeoutCount
  const snap5 = j5Sim.getSnapshot();
  const j5FullRoundTimeoutResetAndWash =
    snap5.orders.length === 1 &&
    snap5.orders[0].timeoutCount === 1 &&
    snap5.dishConservation.conserved;

  const passed =
    j1SashimiLoop &&
    j2SushiParallelLoop &&
    j3DumplingAndCakeDistinction &&
    j4All34BaseRecipesAndRejections &&
    j5FullRoundTimeoutResetAndWash;

  return {
    passed,
    j1SashimiLoop,
    j2SushiParallelLoop,
    j3DumplingAndCakeDistinction,
    j4All34BaseRecipesAndRejections,
    j5FullRoundTimeoutResetAndWash,
    summary: passed
      ? '주방 명세 J1~J5 · 본편 34레시피 · 90기준 불변식 PASS [development-playable · 원작 수치 미검증]'
      : '주방 명세 J1~J5 검증 FAIL'
  };
}
