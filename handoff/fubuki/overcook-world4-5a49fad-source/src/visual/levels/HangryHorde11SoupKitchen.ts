/**
 * Night of the Hangry Horde story 1-1 — soup pot cooking and serving (level runtime).
 *
 * Reference: work/references/fubuki-6448ce9/hangry-horde-1-1-wave24 (soup kitchen; potato, onion,
 * carrot and a leek-like vegetable prepared on a button device, not a normal board).
 *
 * Reuses the shared engine path end to end (no new engine):
 * - pot on a hob: `insertHeldIngredientIntoContainer(actor, hob, 'boil')` keeps every added item in
 *   `rawItems` and restarts one boil batch over all of them → `boil(assembly(...prepared veg))`;
 * - plating: `transferContainerContentsToPlate(actor, pot, plate)` moves the cooked soup onto the
 *   plate and leaves the pot empty and reusable (no duplication; ingredient ownership follows);
 * - serving/scoring/dirty return: the normal `serveHeldDish` flow matches the plate against the
 *   recipes below, registered through the engine's additive `extraRecipes` option.
 *
 * Unknown originals are DEV/parameterised: soup recipe set (default: three of one vegetable),
 * serving vessel (plate; the engine has no bowl kind), pot capacity 3, boil time, score.
 */
import {
  assembly,
  foodKey,
  prepared,
  processFood,
  type FoodNode,
  type Recipe
} from '../kitchen/kitchen-core';
import type {
  ContainerRuntimeEntity,
  KitchenSimulation,
  KitchenSimulationPolicyConfig
} from '../kitchen/kitchen-simulation';

/** Vegetables the soup pot accepts (prepared only). Matches the prep station's supported list. */
export const HORDE11_SOUP_VEGETABLES = ['potato', 'onion', 'carrot', 'leek'] as const;
export type Horde11SoupVegetable = (typeof HORDE11_SOUP_VEGETABLES)[number];

export const HORDE11_SOUP_POT_CAPACITY_DEV = 3;
export const HORDE11_SOUP_BOIL_TICKS_DEV = 6;
export const HORDE11_SOUP_BASE_SCORE_DEV = 60;

const VEG_LABEL_KO: Readonly<Record<string, string>> = {
  potato: '감자',
  onion: '양파',
  carrot: '당근',
  leek: '리크'
};

/** Soup food tree exactly as the pot produces it: boil over an assembly of prepared vegetables. */
export function horde11SoupFood(vegetables: readonly string[]): FoodNode {
  const items = vegetables.map((v) => prepared(v));
  return processFood('boil', items.length === 1 ? items[0] : assembly(...items));
}

export function createHorde11SoupRecipe(id: string, labelKo: string, vegetables: readonly string[]): Recipe {
  return {
    id,
    labelKo,
    food: horde11SoupFood(vegetables),
    vessel: 'plate',
    baseScoreCandidate: HORDE11_SOUP_BASE_SCORE_DEV,
    baseScoreConfirmed: null
  };
}

/** DEV default menu: one soup per vegetable, three of it (original 1-1 menu unmeasured). */
export const HORDE11_SOUP_RECIPES_DEV: readonly Recipe[] = HORDE11_SOUP_VEGETABLES.map((v) =>
  createHorde11SoupRecipe(`horde.soup.${v}`, `${VEG_LABEL_KO[v]} 수프 (DEV · ${VEG_LABEL_KO[v]}×3)`, [v, v, v])
);

/**
 * Policy fields the integrator merges into the course's `KitchenSimulationPolicyConfig`.
 * `activeRecipeIds` defaults to the given recipes; pot capacity and boil time are DEV.
 */
export function horde11SoupPolicyPatch(
  recipes: readonly Recipe[] = HORDE11_SOUP_RECIPES_DEV,
  potCapacity = HORDE11_SOUP_POT_CAPACITY_DEV,
  boilTicks = HORDE11_SOUP_BOIL_TICKS_DEV
): Pick<KitchenSimulationPolicyConfig, 'extraRecipes' | 'activeRecipeIds' | 'containerCapacity'> & {
  readonly processDurationsTicks: { readonly boil: number };
} {
  return {
    extraRecipes: recipes,
    activeRecipeIds: recipes.map((r) => r.id),
    containerCapacity: { pot: potCapacity },
    processDurationsTicks: { boil: boilTicks }
  };
}

export type Horde11PotPhase = 'empty' | 'filling' | 'cooking' | 'cooked' | 'burning' | 'ruined';

export interface Horde11PotState {
  readonly potId: string;
  readonly stationId: string | null;
  readonly phase: Horde11PotPhase;
  /** Vegetable ids added so far (prepared). */
  readonly contents: readonly string[];
  readonly capacity: number;
  /** 0..1 while cooking; 1 when cooked. */
  readonly progress: number;
  /** Recipe the current contents would serve as, if any. */
  readonly matchedRecipeId: string | null;
}

export interface Horde11SoupResult {
  readonly ok: boolean;
  readonly action:
    | 'soup_add'
    | 'soup_plated'
    | 'soup_rejected'
    | 'none';
  readonly message: string;
  readonly reason?: string;
}

function vegetablesOf(food: FoodNode | null, raw: readonly FoodNode[]): string[] {
  const nodes = raw.length > 0 ? raw : food ? [food] : [];
  const out: string[] = [];
  const walk = (n: FoodNode): void => {
    if (n.kind === 'ingredient') out.push(n.ingredientId);
    else if (n.kind === 'group') n.children.forEach(walk);
    else walk(n.input);
  };
  nodes.forEach(walk);
  return out;
}

export class HangryHorde11SoupRuntime {
  private readonly recipeByKey: ReadonlyMap<string, string>;
  private readonly accepted: ReadonlySet<string>;

  public constructor(
    private readonly simulation: KitchenSimulation,
    private readonly options: {
      readonly recipes?: readonly Recipe[];
      readonly potCapacity?: number;
      readonly vegetables?: readonly string[];
    } = {}
  ) {
    const recipes = options.recipes ?? HORDE11_SOUP_RECIPES_DEV;
    this.recipeByKey = new Map(recipes.map((r) => [foodKey(r.food), r.id]));
    this.accepted = new Set(options.vegetables ?? HORDE11_SOUP_VEGETABLES);
  }

  private get capacity(): number {
    return this.options.potCapacity ?? HORDE11_SOUP_POT_CAPACITY_DEV;
  }

  /** Recipe id a finished food tree matches (order-independent), or null. */
  public matchSoupRecipe(food: FoodNode | null): string | null {
    return food ? this.recipeByKey.get(foodKey(food)) ?? null : null;
  }

  private potAt(stationId: string): ContainerRuntimeEntity | null {
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const occupant = runtime.stations.find((s) => s.stationId === stationId)?.occupiedEntityId ?? null;
    const pot = occupant ? runtime.containers.find((c) => c.containerId === occupant) ?? null : null;
    return pot && pot.kind === 'pot' ? pot : null;
  }

  private heldContainer(actorId: string): ContainerRuntimeEntity | null {
    return (
      this.simulation
        .getRuntimeEntitiesSnapshot()
        .containers.find((c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId) ?? null
    );
  }

  private stateOf(pot: ContainerRuntimeEntity, stationId: string | null): Horde11PotState {
    const contents = vegetablesOf(pot.completedFood, pot.rawItems);
    const heat = pot.activeBatch?.heatState ?? null;
    let phase: Horde11PotPhase;
    let progress = 0;
    if (pot.ruined || heat?.phase === 'ruined') {
      phase = 'ruined';
      progress = 1;
    } else if (pot.completedFood && heat?.phase === 'warning') {
      phase = 'burning';
      progress = 1;
    } else if (pot.completedFood) {
      phase = 'cooked';
      progress = 1;
    } else if (heat && heat.phase === 'processing') {
      phase = 'cooking';
      progress = heat.completeAtTicks > 0 ? Math.min(1, heat.workTicks / heat.completeAtTicks) : 0;
    } else {
      phase = contents.length > 0 ? 'filling' : 'empty';
    }
    const food = pot.completedFood ?? (contents.length > 0 ? horde11SoupFood(contents) : null);
    return {
      potId: pot.containerId,
      stationId,
      phase,
      contents,
      capacity: this.capacity,
      progress,
      matchedRecipeId: phase === 'ruined' ? null : this.matchSoupRecipe(food)
    };
  }

  /** Pot sitting on `stationId` (hob or counter), or null. For HUD/progress rings. */
  public getPotState(stationId: string): Horde11PotState | null {
    const pot = this.potAt(stationId);
    return pot ? this.stateOf(pot, stationId) : null;
  }

  /** Pot in a chef's hands, or null. */
  public getHeldPotState(actorId: string): Horde11PotState | null {
    const held = this.heldContainer(actorId);
    return held && held.kind === 'pot' ? this.stateOf(held, null) : null;
  }

  /**
   * Shared pot-input rule for hand deposits and thrown (projectile) landings: only prepared soup
   * vegetables, into a pot that is present, not ruined and not full. The engine path that performs
   * the insertion stays the caller's (hand: insert; projectile: the shared landing path).
   */
  public checkPotInput(
    potStationId: string,
    ingredientId: string,
    prep: string
  ): { readonly ok: true } | { readonly ok: false; readonly reason: string; readonly message: string } {
    if (!this.accepted.has(ingredientId)) {
      return { ok: false, reason: 'NOT_SOUP_VEGETABLE', message: '수프에 넣을 수 없는 재료입니다.' };
    }
    if (prep !== 'prepared') {
      return { ok: false, reason: 'NOT_PREPARED', message: '채소를 먼저 손질 장치에서 손질하세요.' };
    }
    const pot = this.potAt(potStationId);
    if (!pot) return { ok: false, reason: 'NO_POT', message: '여기에는 냄비가 없습니다.' };
    const state = this.stateOf(pot, potStationId);
    if (state.phase === 'ruined') {
      return { ok: false, reason: 'RUINED_CONTENT', message: '탄 수프는 먼저 버리세요.' };
    }
    if (state.contents.length >= this.capacity) {
      return { ok: false, reason: 'POT_FULL', message: `냄비가 가득 찼습니다 (${this.capacity}개).` };
    }
    return { ok: true };
  }

  /** True when `stationId` currently holds a pot (soup rules apply to any pot, not only hobs). */
  public hasPotAt(stationId: string): boolean {
    return this.potAt(stationId) !== null;
  }

  /**
   * Adds the chef's held vegetable to the pot at `potStationId`. Only prepared soup vegetables are
   * accepted; contents are kept and the boil restarts over all of them (engine behaviour).
   */
  public addHeldToPot(actorId: string, potStationId: string): Horde11SoupResult {
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const held = runtime.ingredients.find((i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId) ?? null;
    if (!held) return { ok: false, action: 'none', message: '냄비에 넣을 손질된 채소를 들고 있어야 합니다.' };
    const check = this.checkPotInput(potStationId, held.ingredientId, held.prep);
    if (!check.ok) return { ok: false, action: 'soup_rejected', message: check.message, reason: check.reason };
    const countBefore = this.getPotState(potStationId)?.contents.length ?? 0;
    try {
      this.simulation.insertHeldIngredientIntoContainer(actorId, potStationId, 'boil');
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      return { ok: false, action: 'soup_rejected', message: `냄비에 넣을 수 없습니다: ${reason}`, reason };
    }
    return { ok: true, action: 'soup_add', message: `냄비에 넣었습니다 (${countBefore + 1}/${this.capacity}).` };
  }

  /** Chef holds an empty clean plate; the cooked soup in the pot at `potStationId` goes onto it. */
  public ladleIntoHeldPlate(actorId: string, potStationId: string): Horde11SoupResult {
    const plate = this.heldContainer(actorId);
    const pot = this.potAt(potStationId);
    return this.plate(actorId, pot, potStationId, plate);
  }

  /** Chef holds the pot; the cooked soup goes onto the plate sitting at `plateStationId`. */
  public pourHeldPotOntoPlate(actorId: string, plateStationId: string): Horde11SoupResult {
    const pot = this.heldContainer(actorId);
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const occupant = runtime.stations.find((s) => s.stationId === plateStationId)?.occupiedEntityId ?? null;
    const plate = occupant ? runtime.containers.find((c) => c.containerId === occupant) ?? null : null;
    return this.plate(actorId, pot && pot.kind === 'pot' ? pot : null, null, plate);
  }

  private plate(
    actorId: string,
    pot: ContainerRuntimeEntity | null,
    potStationId: string | null,
    plate: ContainerRuntimeEntity | null
  ): Horde11SoupResult {
    if (!pot) return { ok: false, action: 'soup_rejected', message: '수프 냄비가 없습니다.', reason: 'NO_POT' };
    if (!plate || !plate.servingVessel) {
      return { ok: false, action: 'soup_rejected', message: '빈 접시가 필요합니다.', reason: 'NO_PLATE' };
    }
    if (plate.cleanState === 'DIRTY' || plate.completedFood !== null) {
      return { ok: false, action: 'soup_rejected', message: '깨끗한 빈 접시에만 담을 수 있습니다.', reason: 'PLATE_NOT_EMPTY' };
    }
    const state = this.stateOf(pot, potStationId);
    if (state.phase !== 'cooked' && state.phase !== 'burning') {
      return {
        ok: false,
        action: 'soup_rejected',
        message: state.phase === 'ruined' ? '탄 수프는 담을 수 없습니다.' : '수프가 아직 다 끓지 않았습니다.',
        reason: state.phase === 'ruined' ? 'RUINED_CONTENT' : 'UNFINISHED_FOOD'
      };
    }
    try {
      this.simulation.transferContainerContentsToPlate(actorId, pot.containerId, plate.containerId);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      return { ok: false, action: 'soup_rejected', message: `접시에 담을 수 없습니다: ${reason}`, reason };
    }
    const label = state.matchedRecipeId ? '' : ' (메뉴에 없는 조합)';
    return { ok: true, action: 'soup_plated', message: `수프를 접시에 담았습니다${label}. 냄비는 다시 쓸 수 있습니다.` };
  }
}
