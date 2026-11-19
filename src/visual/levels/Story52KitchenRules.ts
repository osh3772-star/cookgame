/**
 * Story 5-2 vegetable-prep & serving rules runtime (pure; no THREE, no timers).
 * Owner: course/rules worker. Host wiring: integration (Claude Opus) — the controller and scene are
 * not modified here.
 *
 * Why this module exists
 * ----------------------
 * `Story52KitchenCourse.ts` publishes the 5-2 stations, recipes and ticket evidence, but the shared
 * kitchen engine stays deliberately generic:
 *  - `insertHeldIngredientIntoContainer` rejects unchopped produce only when the target is a serving
 *    vessel. Raw tomato or raw beef can go into a pan and produce a food tree no burger order can
 *    match.
 *  - a plate accepts any base-catalog ingredient, so a 5-2 plate could assemble a non-burger dish.
 * This module turns those gaps into 5-2-only decisions the host calls at the existing interaction
 * points. The engine remains the authority: every `allowed: true` result still goes through the
 * normal `KitchenSimulation` call. No shared recipe or station behavior changes.
 *
 * Evidence
 * --------
 * 2P video https://www.youtube.com/watch?v=uNxh-JFhFaE and H255 frames
 * `duo-1.jpg` (02:55), `duo-2.jpg` (01:40), `duo-3.jpg` (00:01).
 * Opening bar at video 00:16 (in-game 03:58): exactly two tickets, leftmost is bun + pan-beef +
 * cheese. The third ticket (basic) appears by 03:43. Tomato and lettuce are chopped on the three
 * boards; every burger ticket carries the pan-with-steam sub-icon under the meat.
 */
import {
  buildBaseCatalog,
  chooseMatchingOrder,
  foodKey,
  type FoodNode,
  type Order,
  type Recipe
} from '../kitchen/kitchen-core';
import type { ContainerKind, VesselLifecycle } from '../kitchen/kitchen-simulation';
import {
  STORY52_BOARD_STATION_IDS,
  STORY52_COURSE_ID,
  STORY52_HOB_STATION_IDS,
  STORY52_RECIPE_IDS,
  STORY52_SERVING_STATION_ID
} from './Story52KitchenLayout';

/* ------------------------------------------------------------------------------------------
 * Constants
 * ---------------------------------------------------------------------------------------- */

/**
 * Host DEV prep duration. The controller already uses 3 work ticks for every course; 5-2 keeps the
 * same value so only the 5-2 decision layer changes. Not a retail measurement.
 */
export const STORY52_PREP_DURATION_TICKS_DEV = 3;

/** Host DEV serving tip. The controller already passes 8; the observed x4 is the combo multiplier. */
export const STORY52_SERVE_TIP_DEV = 8;

/** 5-2 uses plates only; cups/mugs/trays are not part of the burger course. */
export const STORY52_PLATE_VESSEL = 'plate' as const satisfies ContainerKind;

export const STORY52_RULES_STATIONS = {
  servingStationId: STORY52_SERVING_STATION_ID,
  boardStationIds: STORY52_BOARD_STATION_IDS,
  panStationIds: STORY52_HOB_STATION_IDS
} as const;

/* ------------------------------------------------------------------------------------------
 * Prep table
 * ---------------------------------------------------------------------------------------- */

export type Story52IngredientRole = 'bun' | 'protein' | 'dairy' | 'vegetable';

export interface Story52IngredientPrepRule {
  readonly ingredientId: string;
  readonly labelKo: string;
  readonly role: Story52IngredientRole;
  /** The base burger recipes use `prepared(...)`, so the engine requires board work. */
  readonly boardRequired: boolean;
  /** Only beef is heated; cheese/lettuce/tomato are added after chopping. */
  readonly heatOperation: 'pan' | null;
  /** True only when the 5-2 footage itself shows this ingredient on a board. */
  readonly observedOnBoard: boolean;
  readonly evidence: string;
}

/**
 * Beef and cheese are `prepared` in the base burger recipes, so the shared engine already requires
 * board work for them. Their board work is not separately measured in the 5-2 footage; the
 * observation column stays false rather than claiming a shot we did not check.
 */
export const STORY52_PREP_RULES = [
  {
    ingredientId: 'burger_bun',
    labelKo: '번',
    role: 'bun',
    boardRequired: false,
    heatOperation: null,
    observedOnBoard: false,
    evidence: 'ready in the north-stem bun crate at READY/GO (00:12~00:13)'
  },
  {
    ingredientId: 'beef',
    labelKo: '소고기',
    role: 'protein',
    boardRequired: true,
    heatOperation: 'pan',
    observedOnBoard: false,
    evidence:
      'every 5-2 ticket carries the pan-with-steam sub-icon under the meat; base.burger.* uses pan(prepared(beef))'
  },
  {
    ingredientId: 'cheese',
    labelKo: '치즈',
    role: 'dairy',
    boardRequired: true,
    heatOperation: null,
    observedOnBoard: false,
    evidence: 'base.burger.cheese* uses prepared(cheese); the 5-2 ticket shows the cheese wedge as-is'
  },
  {
    ingredientId: 'lettuce',
    labelKo: '양상추',
    role: 'vegetable',
    boardRequired: true,
    heatOperation: null,
    observedOnBoard: true,
    evidence: 'chopped on a board in the 2P footage; base.burger.cheese_lettuce/lettuce_tomato use prepared(lettuce)'
  },
  {
    ingredientId: 'tomato',
    labelKo: '토마토',
    role: 'vegetable',
    boardRequired: true,
    heatOperation: null,
    observedOnBoard: true,
    evidence: 'chopped on a board in the 2P footage; base.burger.lettuce_tomato uses prepared(tomato)'
  }
] as const satisfies readonly Story52IngredientPrepRule[];

const STORY52_PREP_RULES_BY_ID: ReadonlyMap<string, Story52IngredientPrepRule> = new Map(
  STORY52_PREP_RULES.map((rule) => [rule.ingredientId, rule] as const)
);

export const STORY52_VEGETABLE_IDS = ['lettuce', 'tomato'] as const;

export function getStory52PrepRule(ingredientId: string): Story52IngredientPrepRule | null {
  return STORY52_PREP_RULES_BY_ID.get(ingredientId) ?? null;
}

/* ------------------------------------------------------------------------------------------
 * Board work decision
 * ---------------------------------------------------------------------------------------- */

export type Story52BoardWorkStatus =
  | 'not_story52_ingredient'
  | 'no_prep_required'
  | 'already_prepared'
  | 'chopping'
  | 'completed';

export interface Story52BoardWorkInput {
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  readonly prepProgressTicks: number;
  readonly prepRequiredTicks: number;
  /** True when the host's `workOnBoard()` call that produced this state returned completed. */
  readonly completedNow?: boolean;
}

export interface Story52BoardWorkDecision {
  readonly status: Story52BoardWorkStatus;
  readonly ingredientId: string;
  readonly labelKo: string;
  readonly boardWorkAllowed: boolean;
  readonly progressTicks: number;
  readonly requiredTicks: number;
  readonly remainingTicks: number;
  readonly progressText: string;
  readonly messageKo: string;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

/**
 * Interprets the engine's per-entity prep counters for a 5-2 board. The host still calls
 * `simulation.workOnBoard(...)`; this only decides what to show and whether the ingredient belongs
 * to the 5-2 course.
 */
export function evaluateStory52BoardWork(input: Story52BoardWorkInput): Story52BoardWorkDecision {
  const rule = STORY52_PREP_RULES_BY_ID.get(input.ingredientId);
  if (!rule) {
    return {
      status: 'not_story52_ingredient',
      ingredientId: input.ingredientId,
      labelKo: input.ingredientId,
      boardWorkAllowed: false,
      progressTicks: 0,
      requiredTicks: 0,
      remainingTicks: 0,
      progressText: '-',
      messageKo: `${input.ingredientId}은(는) 5-2 버거 재료가 아닙니다.`
    };
  }
  if (!rule.boardRequired) {
    return {
      status: 'no_prep_required',
      ingredientId: rule.ingredientId,
      labelKo: rule.labelKo,
      boardWorkAllowed: false,
      progressTicks: 0,
      requiredTicks: 0,
      remainingTicks: 0,
      progressText: '손질 불필요',
      messageKo: `${rule.labelKo}은(는) 손질 없이 사용합니다.`
    };
  }

  const requiredTicks = Math.max(1, clampInt(input.prepRequiredTicks, 1, Number.MAX_SAFE_INTEGER));
  const progressTicks = clampInt(input.prepProgressTicks, 0, requiredTicks);

  if (input.prep === 'prepared') {
    const completedNow = input.completedNow === true;
    return {
      status: completedNow ? 'completed' : 'already_prepared',
      ingredientId: rule.ingredientId,
      labelKo: rule.labelKo,
      boardWorkAllowed: false,
      progressTicks: requiredTicks,
      requiredTicks,
      remainingTicks: 0,
      progressText: '완료',
      messageKo: completedNow
        ? `${rule.labelKo} 손질 완료!`
        : `${rule.labelKo}은(는) 이미 손질되었습니다.`
    };
  }

  const remainingTicks = Math.max(0, requiredTicks - progressTicks);
  return {
    status: 'chopping',
    ingredientId: rule.ingredientId,
    labelKo: rule.labelKo,
    boardWorkAllowed: true,
    progressTicks,
    requiredTicks,
    remainingTicks,
    progressText: `${progressTicks}/${requiredTicks}`,
    messageKo: `${rule.labelKo} 손질 ${progressTicks}/${requiredTicks}`
  };
}

/* ------------------------------------------------------------------------------------------
 * Plate / pan insertion decisions
 * ---------------------------------------------------------------------------------------- */

export type Story52PlateRejectReason =
  | 'NOT_A_PLATE'
  | 'NOT_STORY52_INGREDIENT'
  | 'NEEDS_CHOPPING';

export interface Story52PlateInsertInput {
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  readonly vesselKind: ContainerKind;
}

export type Story52PlateInsertDecision =
  | {
      readonly allowed: true;
      readonly ingredientId: string;
      readonly labelKo: string;
      readonly messageKo: string;
    }
  | {
      readonly allowed: false;
      readonly reason: Story52PlateRejectReason;
      readonly ingredientId: string;
      readonly labelKo: string;
      readonly messageKo: string;
    };

/**
 * Pre-gate for putting a held ingredient onto a 5-2 plate. The shared engine would reject raw
 * choppables with `WRONG_PREP`, but it would accept non-burger ingredients (fish, rice, ...). This
 * keeps the plate on the four 5-2 burger variants and gives the player a course-specific message.
 */
export function evaluateStory52PlateInsert(
  input: Story52PlateInsertInput
): Story52PlateInsertDecision {
  const rule = STORY52_PREP_RULES_BY_ID.get(input.ingredientId);
  const labelKo = rule?.labelKo ?? input.ingredientId;
  if (input.vesselKind !== STORY52_PLATE_VESSEL) {
    return {
      allowed: false,
      reason: 'NOT_A_PLATE',
      ingredientId: input.ingredientId,
      labelKo,
      messageKo: '5-2 버거는 접시에만 담을 수 있습니다.'
    };
  }
  if (!rule) {
    return {
      allowed: false,
      reason: 'NOT_STORY52_INGREDIENT',
      ingredientId: input.ingredientId,
      labelKo,
      messageKo: `${labelKo}은(는) 5-2 버거 재료가 아닙니다.`
    };
  }
  if (rule.boardRequired && input.prep !== 'prepared') {
    return {
      allowed: false,
      reason: 'NEEDS_CHOPPING',
      ingredientId: rule.ingredientId,
      labelKo: rule.labelKo,
      messageKo: `${rule.labelKo}을(를) 먼저 도마에서 손질하세요.`
    };
  }
  return {
    allowed: true,
    ingredientId: rule.ingredientId,
    labelKo: rule.labelKo,
    messageKo: `${rule.labelKo} 접시에 담기`
  };
}

export type Story52PanRejectReason =
  | 'WRONG_OPERATION'
  | 'PAN_ACCEPTS_BEEF_ONLY'
  | 'NEEDS_CHOPPING';

export interface Story52PanInsertInput {
  readonly ingredientId: string;
  readonly prep: 'ready' | 'prepared';
  readonly operation: string | null;
}

export type Story52PanInsertDecision =
  | {
      readonly allowed: true;
      readonly ingredientId: string;
      readonly labelKo: string;
      readonly messageKo: string;
    }
  | {
      readonly allowed: false;
      readonly reason: Story52PanRejectReason;
      readonly ingredientId: string;
      readonly labelKo: string;
      readonly messageKo: string;
    };

/**
 * Pre-gate for a 5-2 pan. Every observed 5-2 ticket is bun + pan-cooked beef; no other ingredient
 * enters a pan in the footage. The shared engine lets raw beef (and even tomato) into a pan and
 * only fails later at order matching, so this rejects the action before the food tree is built.
 */
export function evaluateStory52PanInsert(input: Story52PanInsertInput): Story52PanInsertDecision {
  const rule = STORY52_PREP_RULES_BY_ID.get(input.ingredientId);
  const labelKo = rule?.labelKo ?? input.ingredientId;
  if (input.operation !== 'pan') {
    return {
      allowed: false,
      reason: 'WRONG_OPERATION',
      ingredientId: input.ingredientId,
      labelKo,
      messageKo: '5-2에서는 팬(pan) 조리만 사용합니다.'
    };
  }
  if (input.ingredientId !== 'beef') {
    return {
      allowed: false,
      reason: 'PAN_ACCEPTS_BEEF_ONLY',
      ingredientId: input.ingredientId,
      labelKo,
      messageKo: '5-2 팬에는 손질한 소고기만 넣습니다.'
    };
  }
  if (!rule || input.prep !== 'prepared') {
    return {
      allowed: false,
      reason: 'NEEDS_CHOPPING',
      ingredientId: input.ingredientId,
      labelKo,
      messageKo: '소고기를 먼저 도마에서 손질하세요.'
    };
  }
  return {
    allowed: true,
    ingredientId: input.ingredientId,
    labelKo: rule.labelKo,
    messageKo: '소고기 팬 조리 시작'
  };
}

/* ------------------------------------------------------------------------------------------
 * Serving decision
 * ---------------------------------------------------------------------------------------- */

export type Story52ServeRejectReason =
  | 'WRONG_STATION'
  | 'NOT_A_PLATE'
  | 'WRONG_VESSEL'
  | 'DIRTY_PLATE'
  | 'RUINED_FOOD'
  | 'EMPTY_PLATE'
  | 'NOT_STORY52_DISH'
  | 'NO_MATCHING_ORDER';

export interface Story52HeldDishSnapshot {
  readonly kind: ContainerKind;
  readonly servingVessel: boolean;
  readonly cleanState: VesselLifecycle;
  readonly ruined: boolean;
  readonly completedFood: FoodNode | null;
}

export interface Story52ServeInput {
  readonly stationId: string;
  readonly held: Story52HeldDishSnapshot | null;
  readonly orders: readonly Order[];
  /** Defaults to `STORY52_SERVE_TIP_DEV`. */
  readonly tipValue?: number;
}

export type Story52ServeDecision =
  | {
      readonly allowed: true;
      readonly orderId: string;
      readonly recipeId: string;
      readonly labelKo: string;
      readonly tipValue: number;
      readonly messageKo: string;
    }
  | {
      readonly allowed: false;
      readonly reason: Story52ServeRejectReason;
      readonly messageKo: string;
    };

let story52RecipesCache: readonly Recipe[] | null = null;
let story52RecipeByFoodKeyCache: ReadonlyMap<string, Recipe> | null = null;

function story52Recipes(): readonly Recipe[] {
  if (story52RecipesCache) return story52RecipesCache;
  const allowed = new Set<string>(STORY52_RECIPE_IDS);
  story52RecipesCache = buildBaseCatalog().filter((recipe) => allowed.has(recipe.id));
  return story52RecipesCache;
}

function story52RecipeByFoodKey(): ReadonlyMap<string, Recipe> {
  if (story52RecipeByFoodKeyCache) return story52RecipeByFoodKeyCache;
  const map = new Map<string, Recipe>();
  for (const recipe of story52Recipes()) {
    map.set(foodKey(recipe.food), recipe);
  }
  story52RecipeByFoodKeyCache = map;
  return map;
}

function normalizeServeTip(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return STORY52_SERVE_TIP_DEV;
  }
  return Math.floor(value);
}

/** Korean ticket label for HUD use. Falls back to the id for unknown recipes. */
export function getStory52TicketLabel(recipeId: string): string {
  return story52Recipes().find((recipe) => recipe.id === recipeId)?.labelKo ?? recipeId;
}

/**
 * Pre-gate for the west serving hatch. The host still calls `simulation.serveHeldDish(...)` on
 * `allowed: true`; this only rejects wrong station, wrong vessel, dirty/ruined plates, non-burger
 * dishes and dishes with no live ticket before the engine consumes the plate.
 */
export function evaluateStory52Serve(input: Story52ServeInput): Story52ServeDecision {
  if (input.stationId !== STORY52_SERVING_STATION_ID) {
    return {
      allowed: false,
      reason: 'WRONG_STATION',
      messageKo: '5-2 배식은 서쪽 해치에서만 가능합니다.'
    };
  }
  const held = input.held;
  if (!held || !held.servingVessel) {
    return {
      allowed: false,
      reason: 'NOT_A_PLATE',
      messageKo: '접시를 들고 서쪽 해치에서 배식하세요.'
    };
  }
  if (held.kind !== STORY52_PLATE_VESSEL) {
    return {
      allowed: false,
      reason: 'WRONG_VESSEL',
      messageKo: '5-2 버거는 접시에만 담아 배식할 수 있습니다.'
    };
  }
  if (
    held.cleanState === 'DIRTY' ||
    held.cleanState === 'WASHING' ||
    held.cleanState === 'IN_SERVICE' ||
    held.cleanState === 'RETURN_PENDING'
  ) {
    return {
      allowed: false,
      reason: 'DIRTY_PLATE',
      messageKo: '더러운 접시입니다. 동쪽 반환대 → 중앙 싱크에서 씻으세요.'
    };
  }
  if (held.ruined) {
    return {
      allowed: false,
      reason: 'RUINED_FOOD',
      messageKo: '탄 음식은 배식할 수 없습니다.'
    };
  }
  if (!held.completedFood) {
    return {
      allowed: false,
      reason: 'EMPTY_PLATE',
      messageKo: '빈 접시입니다.'
    };
  }

  const recipe = story52RecipeByFoodKey().get(foodKey(held.completedFood));
  if (!recipe) {
    return {
      allowed: false,
      reason: 'NOT_STORY52_DISH',
      messageKo: '5-2 주문은 버거 4종만 받습니다.'
    };
  }

  const matching = input.orders.filter((order) => order.recipeId === recipe.id);
  if (matching.length === 0) {
    return {
      allowed: false,
      reason: 'NO_MATCHING_ORDER',
      messageKo: `현재 주문에 ${recipe.labelKo}이(가) 없습니다.`
    };
  }
  const order = chooseMatchingOrder(matching);
  if (!order) {
    return {
      allowed: false,
      reason: 'NO_MATCHING_ORDER',
      messageKo: `현재 주문에 ${recipe.labelKo}이(가) 없습니다.`
    };
  }

  return {
    allowed: true,
    orderId: order.id,
    recipeId: recipe.id,
    labelKo: recipe.labelKo,
    tipValue: normalizeServeTip(input.tipValue),
    messageKo: `${recipe.labelKo} 배식 성공!`
  };
}

/* ------------------------------------------------------------------------------------------
 * Status
 * ---------------------------------------------------------------------------------------- */

export const STORY52_PREP_STATUS =
  'Tomato and lettuce are visibly chopped on the three 5-2 boards. Beef and cheese are required to be prepared by the base burger recipes, but their board work is not separately measured in the 5-2 footage. The host DEV prep duration stays 3 ticks.' as const;

export const STORY52_SERVING_STATUS =
  'The west hatch is the only serving fixture. Only the four 5-2 burger variants are accepted, on a clean plate, with a live matching ticket. The tip value is the host DEV value 8; the observed x4 is the combo multiplier.' as const;

export const STORY52_RULES_METADATA = {
  courseId: STORY52_COURSE_ID,
  recipeIds: STORY52_RECIPE_IDS,
  prepDurationTicksDev: STORY52_PREP_DURATION_TICKS_DEV,
  serveTipDev: STORY52_SERVE_TIP_DEV,
  stations: STORY52_RULES_STATIONS,
  prepRules: STORY52_PREP_RULES,
  status: {
    prep: STORY52_PREP_STATUS,
    serving: STORY52_SERVING_STATUS
  }
} as const;

export const STORY52_RULES_READINESS = {
  prepRules: 'ready_observed',
  servingRules: 'ready_observed',
  hostWiring: 'connected',
  verification: 'pending_fubuki'
} as const;
