/**
 * Story 5-3 burrito cooking/plating gates (pure; no THREE, no timers). Owner: integration (Claude Opus).
 *
 * Every rule is derived from the shared base catalog recipes `base.burrito.{beef,chicken,mushroom}`
 * = assembly(tortilla, boil(rice), pan(prepared protein)) filtered by `STORY53_RECIPE_IDS`; nothing is
 * hand-listed. The order observation (03:56 opening bar beef + mushroom, chicken later) is already
 * applied by the controller's order cycle, so this module does not touch orders.
 *
 * What the shared engine already does (NOT duplicated here — the host keeps calling it):
 *  - chopping on boards: `KitchenSimulation.workOnBoard` (prep ticks from the course policy);
 *  - cooking in pots/pans, burn/ruin: process batches started by `insertHeldIngredientIntoContainer`;
 *  - raw choppables onto a plate: rejected by the engine (`WRONG_PREP`);
 *  - pot/pan → plate: `transferContainerContentsToPlate`;
 *  - serving: `serveHeldDish` → `serveAtomic` matches the plate against live orders
 *    (`NO_MATCHING_ORDER`, `WRONG_VESSEL`, dirty/ruined/unfinished rejected);
 *  - washing/return: sink + return station with the shared wash/return ticks.
 *
 * What the engine does NOT check, and this module adds for 5-3 only:
 *  1. Pot/pan input: the engine accepts any ingredient into any pot/pan and any count (no capacity for
 *     pot/pan), so raw beef in a pan, rice in a pan, tortilla in a pot or two proteins in one pan
 *     build food trees no burrito order can match. Gate: the batch input must be exactly one input of
 *     that operation in a 5-3 recipe (boil ← rice, pan ← chopped beef|chicken|mushroom).
 *  2. Plate contents: the engine accepts raw rice or a chopped protein straight onto a plate and any
 *     duplicate (two tortillas, two pans), which again can never match. Gate: after adding, the
 *     plate's top-level parts must be a sub-multiset of at least one 5-3 burrito.
 *  3. Pouring a finished batch into another cooking container: no 5-3 recipe nests processes, so the
 *     same input gate rejects it.
 */
import {
  buildBaseCatalog,
  foodKey,
  ingredient,
  prepared,
  type FoodNode,
  type Operation,
  type Recipe
} from '../kitchen/kitchen-core';
import { STORY53_RECIPE_IDS } from './Story53KitchenLayout';

export const STORY53_RULES_SOURCE = {
  recipes: 'base catalog base.burrito.* filtered by STORY53_RECIPE_IDS (assembly(tortilla, boil(rice), pan(prepared protein)))',
  orders: 'opening bar beef + mushroom at 03:56 (2P), chicken later — applied by the controller order cycle',
  unverified: [
    'pot/pan capacity in the original (single input assumed from the recipe trees)',
    'whether a tortilla can be stacked with nothing else on a plate before the fillings (allowed here: it is a recipe part)'
  ]
} as const;

/* ------------------------------------------------------------------------------------------
 * Recipe-derived tables (built once, lazily)
 * ---------------------------------------------------------------------------------------- */

interface Story53RecipeTables {
  readonly recipes: readonly Recipe[];
  /** Per recipe: multiset of top-level part keys (assembly children). */
  readonly partMultisets: readonly ReadonlyMap<string, number>[];
  /** Operation → allowed single batch input keys. */
  readonly processInputs: ReadonlyMap<Operation, ReadonlySet<string>>;
  /** Every part key that appears in any 5-3 recipe. */
  readonly allPartKeys: ReadonlySet<string>;
  /** Raw/prepared ingredient keys that only appear inside a process (must be cooked first). */
  readonly cookFirstKeys: ReadonlyMap<string, Operation>;
}

let tablesCache: Story53RecipeTables | null = null;

function topLevelParts(food: FoodNode): readonly FoodNode[] {
  return food.kind === 'group' && food.groupKind === 'assembly' ? food.children : [food];
}

function toMultiset(nodes: readonly FoodNode[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const n of nodes) {
    const k = foodKey(n);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

function collectProcesses(node: FoodNode, out: Map<Operation, Set<string>>, cookFirst: Map<string, Operation>): void {
  if (node.kind === 'process') {
    const set = out.get(node.operation) ?? new Set<string>();
    set.add(foodKey(node.input));
    out.set(node.operation, set);
    if (node.input.kind === 'ingredient') cookFirst.set(foodKey(node.input), node.operation);
    collectProcesses(node.input, out, cookFirst);
  } else if (node.kind === 'group') {
    for (const child of node.children) collectProcesses(child, out, cookFirst);
  }
}

function story53Tables(): Story53RecipeTables {
  if (tablesCache) return tablesCache;
  const allowed = new Set<string>(STORY53_RECIPE_IDS);
  const recipes = buildBaseCatalog().filter((r) => allowed.has(r.id));
  const processInputs = new Map<Operation, Set<string>>();
  const cookFirst = new Map<string, Operation>();
  const partMultisets: Map<string, number>[] = [];
  const allPartKeys = new Set<string>();
  for (const recipe of recipes) {
    const parts = topLevelParts(recipe.food);
    partMultisets.push(toMultiset(parts));
    for (const p of parts) allPartKeys.add(foodKey(p));
    collectProcesses(recipe.food, processInputs, cookFirst);
  }
  tablesCache = { recipes, partMultisets, processInputs, allPartKeys, cookFirstKeys: cookFirst };
  return tablesCache;
}

const OP_LABEL_KO: Readonly<Partial<Record<Operation, string>>> = {
  boil: '냄비',
  pan: '팬'
};

const INGREDIENT_LABEL_KO: Readonly<Record<string, string>> = {
  tortilla: '토르티야',
  rice: '쌀',
  beef: '소고기',
  chicken: '닭고기',
  mushroom: '버섯'
};

function labelOf(ingredientId: string): string {
  return INGREDIENT_LABEL_KO[ingredientId] ?? ingredientId;
}

/** Food node for a held ingredient exactly as the engine will build it. */
export function story53IngredientNode(ingredientId: string, prep: 'ready' | 'prepared'): FoodNode {
  return prep === 'prepared' ? prepared(ingredientId) : ingredient(ingredientId, 'ready');
}

/* ------------------------------------------------------------------------------------------
 * 1 + 3. Pot / pan batch input
 * ---------------------------------------------------------------------------------------- */

export type Story53CookRejectReason =
  | 'NO_OPERATION'
  | 'CONTAINER_HAS_INPUT'
  | 'NEEDS_CHOPPING'
  | 'WRONG_COOKWARE'
  | 'NOT_STORY53_INPUT';

export type Story53CookDecision =
  | { readonly allowed: true; readonly operation: Operation; readonly messageKo: string }
  | { readonly allowed: false; readonly reason: Story53CookRejectReason; readonly messageKo: string };

export interface Story53CookInput {
  /** What would enter the batch (held ingredient node, or a poured finished batch). */
  readonly input: FoodNode;
  /** Operation the host resolved for the station/container (`resolveOperationForStationAndContainer`). */
  readonly operation: Operation | null | undefined;
  /** Items already in the target pot/pan (`rawItems.length`). */
  readonly containerItemCount: number;
}

export function evaluateStory53CookInput(req: Story53CookInput): Story53CookDecision {
  const tables = story53Tables();
  if (!req.operation) {
    return { allowed: false, reason: 'NO_OPERATION', messageKo: '이 용기로는 조리할 수 없습니다.' };
  }
  const allowedInputs = tables.processInputs.get(req.operation);
  const key = foodKey(req.input);
  const ingredientId = req.input.kind === 'ingredient' ? req.input.ingredientId : null;
  const label = ingredientId ? labelOf(ingredientId) : '조리된 음식';
  const vessel = OP_LABEL_KO[req.operation] ?? '조리 용기';

  if (!allowedInputs || !allowedInputs.has(key)) {
    if (ingredientId && req.input.kind === 'ingredient' && req.input.prep === 'ready') {
      const preparedKey = foodKey(prepared(ingredientId));
      if (allowedInputs?.has(preparedKey)) {
        return {
          allowed: false,
          reason: 'NEEDS_CHOPPING',
          messageKo: `${label}는 도마에서 먼저 손질해야 ${vessel}에 넣을 수 있습니다.`
        };
      }
    }
    const rightOp = tables.cookFirstKeys.get(key);
    if (rightOp) {
      return {
        allowed: false,
        reason: 'WRONG_COOKWARE',
        messageKo: `${label}는 ${OP_LABEL_KO[rightOp] ?? '다른 조리 용기'}에서 조리합니다.`
      };
    }
    return {
      allowed: false,
      reason: 'NOT_STORY53_INPUT',
      messageKo: `5-3 부리토의 ${vessel}에는 ${label}를 넣지 않습니다.`
    };
  }
  if (req.containerItemCount > 0) {
    return {
      allowed: false,
      reason: 'CONTAINER_HAS_INPUT',
      messageKo: `${vessel}에 이미 재료가 있습니다 (부리토 한 개 분량씩 조리).`
    };
  }
  return { allowed: true, operation: req.operation, messageKo: `${vessel}에 ${label} 투입` };
}

/* ------------------------------------------------------------------------------------------
 * 2. Plate contents
 * ---------------------------------------------------------------------------------------- */

export type Story53PlateRejectReason = 'COOK_FIRST' | 'NOT_BURRITO_PART' | 'NO_BURRITO_FITS';

export type Story53PlateDecision =
  | { readonly allowed: true; readonly messageKo: string }
  | { readonly allowed: false; readonly reason: Story53PlateRejectReason; readonly messageKo: string };

export interface Story53PlateAddInput {
  /** Current plate food (`completedFood`), or null when empty. */
  readonly plateFood: FoodNode | null;
  /** What is being added: a held ingredient node, or a pot/pan `completedFood`. */
  readonly added: FoodNode;
}

export function evaluateStory53PlateAdd(req: Story53PlateAddInput): Story53PlateDecision {
  const tables = story53Tables();
  const addedParts = topLevelParts(req.added);
  for (const part of addedParts) {
    const key = foodKey(part);
    if (tables.allPartKeys.has(key)) continue;
    const op = tables.cookFirstKeys.get(key);
    const name = part.kind === 'ingredient' ? labelOf(part.ingredientId) : '이 음식';
    if (op) {
      return {
        allowed: false,
        reason: 'COOK_FIRST',
        messageKo: `${name}는 ${OP_LABEL_KO[op] ?? '조리 용기'}에서 익힌 뒤 접시에 담습니다.`
      };
    }
    return { allowed: false, reason: 'NOT_BURRITO_PART', messageKo: `${name}는 5-3 부리토 재료가 아닙니다.` };
  }
  const next = toMultiset([...(req.plateFood ? topLevelParts(req.plateFood) : []), ...addedParts]);
  const fits = tables.partMultisets.some((recipe) =>
    [...next.entries()].every(([k, n]) => (recipe.get(k) ?? 0) >= n)
  );
  if (!fits) {
    return {
      allowed: false,
      reason: 'NO_BURRITO_FITS',
      messageKo: '부리토 한 개에는 토르티야·밥·속재료(소고기/닭고기/버섯 중 하나)가 하나씩만 들어갑니다.'
    };
  }
  return { allowed: true, messageKo: '접시에 담기' };
}

export const STORY53_RULES_READINESS = {
  status: 'rules_ready_dev',
  hostWiring: 'Kitchen34PlayController story53 branches (insert / pour / transfer)',
  verification: 'pending_fubuki'
} as const;
