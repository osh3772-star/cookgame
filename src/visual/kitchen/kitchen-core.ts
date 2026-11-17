/**
 * Independent reference implementation from `design/kitchen-logic-spec/Overcooked2_Kitchen_Recipe_Logic_Spec_v1.0.md` (Chapter 26.3).
 * Not original proprietary code; numeric policies must be injected explicitly by caller/profile.
 */

export type EvidenceGrade =
  | 'OFFICIAL'
  | 'PRIMARY_GUIDE'
  | 'CODE_ANALYSIS'
  | 'DERIVED'
  | 'PROPOSED'
  | 'UNMEASURED'
  | 'CONFLICT';

export type ExecutionProfile = 'reference-strict' | 'development-playable';

export interface EvidenceRef {
  readonly sourceId: string;
  readonly grade: EvidenceGrade;
  readonly note?: string;
}

export type Prep = 'ready' | 'prepared';
export type Operation = 'boil' | 'pan' | 'deep_fry' | 'mix' | 'bake' | 'steam' | 'grill' | 'blend';
export type FoodNode =
  | Readonly<{ kind: 'ingredient'; ingredientId: string; prep: Prep }>
  | Readonly<{ kind: 'group'; groupKind: 'assembly' | 'mixture'; children: readonly FoodNode[] }>
  | Readonly<{ kind: 'process'; operation: Operation; input: FoodNode }>;

export class DomainError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'DomainError';
  }
}

function ensure(ok: boolean, code: string): asserts ok {
  if (!ok) throw new DomainError(code);
}

export function nat(value: number, name: string): number {
  ensure(Number.isSafeInteger(value) && value >= 0, `INVALID_NONNEGATIVE_INTEGER:${name}`);
  return value;
}

function positive(value: number, name: string): number {
  nat(value, name);
  ensure(value > 0, `EXPECTED_POSITIVE:${name}`);
  return value;
}

function safeSum(a: number, b: number): number {
  const result = a + b;
  ensure(Number.isSafeInteger(result), 'INTEGER_OVERFLOW');
  return result;
}

function id(value: string): string {
  ensure(typeof value === 'string' && value.length > 0 && value.length <= 160, 'INVALID_ID');
  return value;
}

export const ingredient = (ingredientId: string, prep: Prep = 'ready'): FoodNode => ({
  kind: 'ingredient',
  ingredientId: id(ingredientId),
  prep
});
export const prepared = (ingredientId: string): FoodNode => ingredient(ingredientId, 'prepared');
export const assembly = (...children: FoodNode[]): FoodNode => ({
  kind: 'group',
  groupKind: 'assembly',
  children
});
export const mixture = (...children: FoodNode[]): FoodNode => ({
  kind: 'group',
  groupKind: 'mixture',
  children
});
export const processFood = (operation: Operation, input: FoodNode): FoodNode => ({
  kind: 'process',
  operation,
  input
});

/** Canonicalizes group child ordering only. Preserves operation nesting and repeated ingredients. */
export function foodKey(food: FoodNode): string {
  const budget = { nodes: 0 };
  function walk(node: FoodNode, depth: number): unknown {
    ensure(depth <= 64 && ++budget.nodes <= 1024, 'FOOD_TREE_LIMIT');
    switch (node.kind) {
      case 'ingredient':
        id(node.ingredientId);
        ensure(node.prep === 'ready' || node.prep === 'prepared', 'INVALID_PREP');
        return ['ingredient', node.ingredientId, node.prep];
      case 'group': {
        ensure(node.groupKind === 'assembly' || node.groupKind === 'mixture', 'INVALID_GROUP');
        ensure(node.children.length > 0 && node.children.length <= 32, 'INVALID_GROUP_SIZE');
        const keys = node.children.map((child) => JSON.stringify(walk(child, depth + 1))).sort();
        return ['group', node.groupKind, keys];
      }
      case 'process':
        ensure(
          ['boil', 'pan', 'deep_fry', 'mix', 'bake', 'steam', 'grill', 'blend'].includes(
            node.operation
          ),
          'INVALID_OPERATION'
        );
        return ['process', node.operation, walk(node.input, depth + 1)];
      default:
        throw new DomainError('INVALID_FOOD_NODE');
    }
  }
  return JSON.stringify(walk(food, 0));
}

export function ingredientCount(food: FoodNode): number {
  foodKey(food);
  function count(node: FoodNode): number {
    if (node.kind === 'ingredient') return 1;
    if (node.kind === 'process') return count(node.input);
    return node.children.reduce((sum, child) => sum + count(child), 0);
  }
  return count(food);
}

export type VesselKind = 'plate' | 'cup' | 'mug' | 'tray';
export interface Recipe {
  readonly id: string;
  readonly labelKo: string;
  readonly food: FoodNode;
  readonly vessel: VesselKind;
  readonly baseScoreCandidate: number;
  readonly baseScoreConfirmed: number | null;
}

/** Independent data builder representing the 34 base-game recipes (Ch. 9 & 26.3). */
export function buildBaseCatalog(): Recipe[] {
  const list: Recipe[] = [];
  const c = prepared;
  const i = ingredient;
  const op = processFood;
  const a = assembly;
  const m = (...xs: FoodNode[]) => op('mix', mixture(...xs));
  const p = (x: FoodNode) => op('pan', x);
  const b = (x: FoodNode) => op('boil', x);
  const d = (x: FoodNode) => op('deep_fry', x);
  const o = (x: FoodNode) => op('bake', x);
  const s = (x: FoodNode) => op('steam', x);
  function add(key: string, labelKo: string, food: FoodNode, bonus: number): void {
    list.push({
      id: `base.${key}`,
      labelKo,
      food,
      vessel: 'plate',
      baseScoreCandidate: bonus + 20 * ingredientCount(food),
      baseScoreConfirmed: null
    });
  }
  add('salad.lettuce', '양상추 샐러드', c('lettuce'), 0);
  add('salad.tomato', '토마토 샐러드', a(c('lettuce'), c('tomato')), 0);
  add('salad.cucumber', '오이 포함 샐러드', a(c('lettuce'), c('tomato'), c('cucumber')), 0);
  add('sashimi.fish', '생선 사시미', c('fish'), 0);
  add('sashimi.shrimp', '새우 사시미', c('shrimp'), 0);
  add('sushi.fish', '생선 초밥', a(b(i('rice')), i('nori'), c('fish')), 0);
  add('sushi.cucumber', '오이 초밥', a(b(i('rice')), i('nori'), c('cucumber')), 0);
  add('sushi.mixed', '생선·오이 초밥', a(b(i('rice')), i('nori'), c('fish'), c('cucumber')), 0);
  for (const [key, label] of [
    ['tomato', '토마토'],
    ['beef', '소고기'],
    ['mushroom', '버섯']
  ] as const) {
    add(`pasta.${key}`, `${label} 파스타`, a(b(i('pasta')), p(c(key))), 20);
  }
  add('pasta.seafood', '해산물 파스타', a(b(i('pasta')), p(c('fish')), p(c('shrimp'))), 20);
  add('steam.fish', '생선찜', s(c('fish')), 20);
  for (const [key, label] of [
    ['beef', '소고기'],
    ['carrot', '당근'],
    ['shrimp', '새우']
  ] as const) {
    add(`dumpling.${key}`, `${label} 만두`, s(m(i('flour'), c(key))), 40);
  }
  const burger = (...extras: FoodNode[]) => a(i('burger_bun'), p(c('beef')), ...extras);
  add('burger.basic', '기본 버거', burger(), 0);
  add('burger.cheese', '치즈버거', burger(c('cheese')), 0);
  add('burger.cheese_lettuce', '양상추 치즈버거', burger(c('cheese'), c('lettuce')), 0);
  add('burger.lettuce_tomato', '양상추·토마토 버거', burger(c('lettuce'), c('tomato')), 0);
  for (const [key, label] of [
    ['beef', '소고기'],
    ['chicken', '닭고기'],
    ['mushroom', '버섯']
  ] as const) {
    add(`burrito.${key}`, `${label} 부리토`, a(i('tortilla'), b(i('rice')), p(c(key))), 20);
  }
  add('fried.potato', '감자튀김', d(c('potato')), 20);
  add('fried.chicken', '닭고기 튀김', d(c('chicken')), 20);
  add('fried.combo', '닭고기·감자튀김', a(d(c('chicken')), d(c('potato'))), 20);
  const pizza = (...extras: FoodNode[]) => o(a(c('pizza_dough'), c('tomato'), c('cheese'), ...extras));
  add('pizza.cheese', '기본 피자', pizza(), 20);
  add('pizza.pepperoni', '페퍼로니 피자', pizza(c('pepperoni')), 20);
  add('pizza.chicken', '닭고기 피자', pizza(c('chicken')), 20);
  add('pancake.plain', '기본 팬케이크', p(m(i('flour'), i('egg'))), 20);
  add('pancake.chocolate', '초콜릿 팬케이크', p(m(i('flour'), i('egg'), c('chocolate'))), 20);
  const cake = (...extras: FoodNode[]) => o(m(i('flour'), i('egg'), c('honey'), ...extras));
  add('cake.honey', '꿀 케이크', cake(), 40);
  add('cake.chocolate', '초콜릿 케이크', cake(c('chocolate')), 40);
  add('cake.carrot', '당근 케이크', cake(c('carrot')), 40);
  return list;
}

export function validateCatalog(recipes: readonly Recipe[]): void {
  const ids = new Set<string>();
  const signatures = new Set<string>();
  for (const recipe of recipes) {
    id(recipe.id);
    ensure(!ids.has(recipe.id), 'DUPLICATE_RECIPE_ID');
    ids.add(recipe.id);
    const signature = JSON.stringify([recipe.vessel, foodKey(recipe.food)]);
    ensure(!signatures.has(signature), 'AMBIGUOUS_RECIPE_SIGNATURE');
    signatures.add(signature);
    nat(recipe.baseScoreCandidate, 'baseScoreCandidate');
    if (recipe.baseScoreConfirmed !== null) nat(recipe.baseScoreConfirmed, 'baseScoreConfirmed');
  }
}

export function strictBaseScore(recipe: Recipe): number {
  ensure(recipe.baseScoreConfirmed !== null, `UNMEASURED_BASE_SCORE:${recipe.id}`);
  return nat(recipe.baseScoreConfirmed!, 'baseScoreConfirmed');
}

export interface Order {
  readonly id: string;
  readonly sequence: number;
  readonly recipeId: string;
  readonly lifetimeTicks: number;
  readonly remainingTicks: number;
  readonly timeoutCount: number;
}

function validateOrder(order: Order): void {
  id(order.id);
  id(order.recipeId);
  nat(order.sequence, 'sequence');
  positive(order.lifetimeTicks, 'lifetimeTicks');
  positive(order.remainingTicks, 'remainingTicks');
  ensure(order.remainingTicks <= order.lifetimeTicks, 'ORDER_TIME_OUT_OF_RANGE');
  nat(order.timeoutCount, 'timeoutCount');
}

/** Observed candidate policy: picks the matching order with least remaining time. */
export function chooseMatchingOrder(orders: readonly Order[]): Order | null {
  orders.forEach(validateOrder);
  if (orders.length === 0) return null;
  return [...orders].sort(
    (a, b) =>
      a.remainingTicks - b.remainingTicks ||
      a.sequence - b.sequence ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )[0];
}

export interface TimeoutEvent {
  readonly id: string;
  readonly orderId: string;
  readonly ordinal: number;
}

/** Timeout retention policy: keeps order active on expiry and resets its timer (Ch. 15.3). */
export function advanceOrders(
  orders: readonly Order[],
  deltaTicks: number
): {
  orders: Order[];
  events: TimeoutEvent[];
} {
  nat(deltaTicks, 'deltaTicks');
  const events: TimeoutEvent[] = [];
  const next = orders.map((order) => {
    validateOrder(order);
    if (deltaTicks < order.remainingTicks) {
      return { ...order, remainingTicks: order.remainingTicks - deltaTicks };
    }
    const extra = deltaTicks - order.remainingTicks;
    const count = 1 + Math.floor(extra / order.lifetimeTicks);
    ensure(count <= 10000, 'TIMEOUT_EVENT_BUDGET_EXCEEDED');
    const timeoutCount = safeSum(order.timeoutCount, count);
    for (let index = 1; index <= count; index++) {
      const ordinal = order.timeoutCount + index;
      events.push({ id: JSON.stringify(['timeout', order.id, ordinal]), orderId: order.id, ordinal });
    }
    return {
      ...order,
      timeoutCount,
      remainingTicks: order.lifetimeTicks - (extra % order.lifetimeTicks)
    };
  });
  return { orders: next, events };
}

export interface ScoreEntry {
  readonly id: string;
  readonly kind: 'serve' | 'timeout' | 'wrong_serve';
  readonly baseScore: number;
  readonly tipBeforeMultiplier: number;
  readonly tipMultiplier: number;
  readonly tipScore: number;
  readonly penalty: number;
  readonly delta: number;
}

export function serveScore(
  entryId: string,
  base: number,
  tip: number,
  multiplier: number
): ScoreEntry {
  ensure(
    typeof entryId === 'string' && entryId.length > 0 && entryId.length <= 2048,
    'INVALID_ENTRY_ID'
  );
  nat(base, 'base');
  nat(tip, 'tip');
  positive(multiplier, 'multiplier');
  const tipScore = tip * multiplier;
  nat(tipScore, 'tipScore');
  return {
    id: entryId,
    kind: 'serve',
    baseScore: base,
    tipBeforeMultiplier: tip,
    tipMultiplier: multiplier,
    tipScore,
    penalty: 0,
    delta: safeSum(base, tipScore)
  };
}

export function penaltyScore(
  entryId: string,
  kind: 'timeout' | 'wrong_serve',
  amount: number
): ScoreEntry {
  ensure(
    typeof entryId === 'string' && entryId.length > 0 && entryId.length <= 2048,
    'INVALID_ENTRY_ID'
  );
  nat(amount, 'penalty');
  return {
    id: entryId,
    kind,
    baseScore: 0,
    tipBeforeMultiplier: 0,
    tipMultiplier: 1,
    tipScore: 0,
    penalty: amount,
    delta: -amount
  };
}

export function appendScore(
  ledger: ReadonlyMap<string, ScoreEntry>,
  entry: ScoreEntry
): Map<string, ScoreEntry> {
  const previous = ledger.get(entry.id);
  if (previous) {
    ensure(JSON.stringify(previous) === JSON.stringify(entry), 'SCORE_ID_CONFLICT');
    return new Map(ledger);
  }
  const result = new Map(ledger);
  result.set(entry.id, entry);
  return result;
}

export function scoreTotal(ledger: ReadonlyMap<string, ScoreEntry>): number {
  let sum = 0;
  for (const item of ledger.values()) sum = safeSum(sum, item.delta);
  return sum;
}

export interface HeatState {
  readonly workTicks: number;
  readonly completeAtTicks: number;
  readonly warningAfterTicks: number | null;
  readonly ruinedAtTicks: number | null;
  readonly phase: 'processing' | 'complete' | 'warning' | 'ruined';
}

export function advanceHeat(
  state: HeatState,
  deltaTicks: number,
  heatEnabled: boolean
): HeatState {
  nat(state.workTicks, 'workTicks');
  nat(deltaTicks, 'deltaTicks');
  positive(state.completeAtTicks, 'completeAtTicks');
  if (state.warningAfterTicks !== null) {
    nat(state.warningAfterTicks, 'warningAfterTicks');
    ensure(state.warningAfterTicks >= state.completeAtTicks, 'INVALID_WARNING_THRESHOLD');
  }
  if (state.ruinedAtTicks !== null) {
    positive(state.ruinedAtTicks, 'ruinedAtTicks');
    ensure(
      state.ruinedAtTicks > (state.warningAfterTicks ?? state.completeAtTicks),
      'INVALID_RUIN_THRESHOLD'
    );
  }
  if (!heatEnabled || state.phase === 'ruined') return { ...state };
  const workTicks = safeSum(state.workTicks, deltaTicks);
  const phase =
    state.ruinedAtTicks !== null && workTicks >= state.ruinedAtTicks
      ? 'ruined'
      : state.warningAfterTicks !== null && workTicks > state.warningAfterTicks
        ? 'warning'
        : workTicks >= state.completeAtTicks
          ? 'complete'
          : 'processing';
  return { ...state, workTicks, phase };
}

export interface ItemSlot {
  readonly id: string;
  readonly entityId: string | null;
  readonly revision: number;
}

export function transferWholeEntity(
  slots: ReadonlyMap<string, ItemSlot>,
  fromId: string,
  toId: string,
  expectedFromRevision: number,
  expectedToRevision: number
): Map<string, ItemSlot> {
  ensure(fromId !== toId, 'SAME_SLOT');
  const from = slots.get(fromId);
  const to = slots.get(toId);
  ensure(!!from && !!to, 'SLOT_NOT_FOUND');
  nat(from!.revision, 'fromRevision');
  nat(to!.revision, 'toRevision');
  ensure(
    from!.revision === expectedFromRevision && to!.revision === expectedToRevision,
    'STALE_REVISION'
  );
  ensure(from!.entityId !== null, 'EMPTY_SOURCE');
  ensure(to!.entityId === null, 'OCCUPIED_TARGET');
  const result = new Map(slots);
  result.set(fromId, { ...from!, entityId: null, revision: safeSum(from!.revision, 1) });
  result.set(toId, { ...to!, entityId: from!.entityId, revision: safeSum(to!.revision, 1) });
  return result;
}

export interface Dish {
  readonly id: string;
  readonly revision: number;
  readonly vessel: VesselKind;
  readonly food: FoodNode | null;
  readonly quality: 'ready' | 'unfinished' | 'ruined';
  readonly lifecycle: 'held' | 'in_service' | 'returned';
  readonly ownerActorId: string | null;
}
export interface Combo {
  readonly streak: number;
  readonly multiplier: number;
}
export interface ReturnTicket {
  readonly id: string;
  readonly dishId: string;
  readonly dueTick: number;
}
export interface ServeCommand {
  readonly commandId: string;
  readonly actorId: string;
  readonly dishId: string;
  readonly expectedDishRevision: number;
}
export type ServeOutcome =
  | Readonly<{ kind: 'served'; orderId: string; scoreEntryId: string; scoreDelta: number }>
  | Readonly<{ kind: 'rejected'; reason: string }>;
export interface Receipt {
  readonly fingerprint: string;
  readonly outcome: ServeOutcome;
}
export interface ServeState {
  readonly sessionId: string;
  readonly tick: number;
  readonly acceptingServes: boolean;
  readonly dishes: ReadonlyMap<string, Dish>;
  readonly actorHands: ReadonlyMap<string, string>;
  readonly orders: readonly Order[];
  readonly ledger: ReadonlyMap<string, ScoreEntry>;
  readonly combo: Combo;
  readonly returnTickets: readonly ReturnTicket[];
  readonly receipts: ReadonlyMap<string, Receipt>;
}
export interface ServePolicies {
  readonly authorizedActorId: string;
  readonly recipes: ReadonlyMap<string, Recipe>;
  readonly returnDelayTicks: number;
  readonly baseScore: (recipe: Recipe) => number;
  readonly tip: (order: Order, recipe: Recipe) => number;
  readonly combo: (
    old: Combo,
    served: Order,
    active: readonly Order[]
  ) => {
    multiplierForThisDelivery: number;
    next: Combo;
  };
  readonly selectOrder: (matching: readonly Order[]) => Order | null;
}

export function serveAtomic(
  state: ServeState,
  cmd: ServeCommand,
  policies: ServePolicies
): {
  state: ServeState;
  outcome: ServeOutcome;
} {
  id(state.sessionId);
  id(cmd.commandId);
  id(cmd.actorId);
  id(cmd.dishId);
  nat(state.tick, 'tick');
  nat(cmd.expectedDishRevision, 'expectedDishRevision');
  const key = JSON.stringify([state.sessionId, cmd.actorId, cmd.commandId]);
  const fingerprint = JSON.stringify([cmd.actorId, cmd.dishId, cmd.expectedDishRevision]);
  if (policies.authorizedActorId !== cmd.actorId) {
    return { state, outcome: { kind: 'rejected', reason: 'NOT_AUTHORIZED' } };
  }
  const previous = state.receipts.get(key);
  if (previous) {
    ensure(previous.fingerprint === fingerprint, 'COMMAND_ID_CONFLICT');
    return { state, outcome: previous.outcome };
  }
  function finish(
    next: ServeState,
    outcome: ServeOutcome
  ): { state: ServeState; outcome: ServeOutcome } {
    const receipts = new Map(next.receipts);
    receipts.set(key, { fingerprint, outcome });
    return { state: { ...next, receipts }, outcome };
  }
  const reject = (reason: string) => finish(state, { kind: 'rejected', reason });
  if (!state.acceptingServes) return reject('ROUND_NOT_ACCEPTING');
  const dish = state.dishes.get(cmd.dishId);
  if (!dish) return reject('DISH_NOT_FOUND');
  if (dish.revision !== cmd.expectedDishRevision) return reject('STALE_REVISION');
  if (
    dish.lifecycle !== 'held' ||
    dish.ownerActorId !== cmd.actorId ||
    state.actorHands.get(cmd.actorId) !== dish.id
  ) {
    return reject('NOT_HELD_BY_ACTOR');
  }
  if (dish.quality !== 'ready') {
    return reject(dish.quality === 'ruined' ? 'RUINED_FOOD' : 'UNFINISHED_FOOD');
  }
  if (!dish.food) return reject('EMPTY_DISH');
  const keyOfFood = foodKey(dish.food);
  let hasFoodMatch = false;
  const matching = state.orders.filter((order) => {
    validateOrder(order);
    const recipe = policies.recipes.get(order.recipeId);
    ensure(!!recipe, 'ORDER_RECIPE_MISSING');
    const foodMatches = foodKey(recipe!.food) === keyOfFood;
    if (foodMatches) hasFoodMatch = true;
    return foodMatches && recipe!.vessel === dish.vessel;
  });
  if (matching.length === 0) return reject(hasFoodMatch ? 'WRONG_VESSEL' : 'NO_MATCHING_ORDER');
  const selected = policies.selectOrder(matching);
  ensure(
    selected !== null && matching.some((order) => order.id === selected.id),
    'INVALID_ORDER_POLICY'
  );
  const order = matching.find((item) => item.id === selected!.id)!;
  const recipe = policies.recipes.get(order.recipeId)!;
  const combo = policies.combo(state.combo, order, state.orders);
  nat(combo.next.streak, 'nextComboStreak');
  positive(combo.next.multiplier, 'nextComboMultiplier');
  const entryId = JSON.stringify(['serve', state.sessionId, cmd.actorId, cmd.commandId]);
  const entry = serveScore(
    entryId,
    policies.baseScore(recipe),
    policies.tip(order, recipe),
    combo.multiplierForThisDelivery
  );
  const ledger = appendScore(state.ledger, entry);
  scoreTotal(ledger);
  const dueTick = safeSum(state.tick, nat(policies.returnDelayTicks, 'returnDelayTicks'));
  const nextRevision = safeSum(dish.revision, 1);
  const dishes = new Map(state.dishes);
  dishes.set(dish.id, {
    ...dish,
    revision: nextRevision,
    food: null,
    lifecycle: 'in_service',
    ownerActorId: null
  });
  const actorHands = new Map(state.actorHands);
  actorHands.delete(cmd.actorId);
  const next: ServeState = {
    ...state,
    dishes,
    actorHands,
    ledger,
    combo: combo.next,
    orders: state.orders.filter((item) => item.id !== order.id),
    returnTickets: [...state.returnTickets, { id: `return:${entryId}`, dishId: dish.id, dueTick }]
  };
  return finish(next, {
    kind: 'served',
    orderId: order.id,
    scoreEntryId: entryId,
    scoreDelta: entry.delta
  });
}
