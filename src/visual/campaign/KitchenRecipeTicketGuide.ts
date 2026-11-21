import {
  buildBaseCatalog,
  type FoodNode,
  type Operation,
  type VesselKind
} from '../kitchen/kitchen-core';
import { DLC_RECIPE_CANDIDATES, INGREDIENT_CATALOG_BY_ID } from '../kitchen/kitchen-catalog-data';
import { HANGRY_HORDE11_RECIPE_CANDIDATES } from '../levels/HangryHorde11KitchenLayout';
import { HORDE11_SOUP_RECIPES_DEV } from '../levels/HangryHorde11SoupKitchen';
import { HANGRY_HORDE12_RECIPE_CANDIDATES } from '../levels/HangryHorde12KitchenLayout';

export interface RecipeTicketIngredient {
  readonly labelKo: string;
  readonly count: number;
  /** Catalog ingredient id (e.g. `fish`, `burger_bun`). */
  readonly ingredientId: string;
  /**
   * Icon atlas token for the state the recipe needs: `<id>:cooked` when it goes through a cooking
   * operation, `<id>:chopped` when it is prepared, otherwise `<id>`.
   */
  readonly iconToken: string;
}

export interface RecipeTicketGuide {
  readonly recipeName: string;
  readonly vesselName: string;
  readonly ingredients: readonly RecipeTicketIngredient[];
  readonly steps: readonly string[];
  /** Icon atlas tokens per step, aligned with `steps` (station first, then ingredients). */
  readonly stepIcons: readonly (readonly string[])[];
  /** Distinct work stations the recipe needs, in recipe order (`board`, `pot`, `pan`, …). */
  readonly toolTokens: readonly string[];
}

interface GuideStep {
  readonly text: string;
  readonly icons: readonly string[];
}

const VESSEL_LABELS: Readonly<Record<VesselKind, string>> = {
  plate: '접시',
  cup: '컵',
  mug: '머그컵',
  tray: '쟁반'
};

const OPERATION_LABELS: Readonly<Record<Operation, string>> = {
  boil: '삶기',
  pan: '팬에 굽기',
  deep_fry: '튀기기',
  mix: '혼합하기',
  bake: '오븐에 굽기',
  steam: '찌기',
  grill: '그릴에 굽기',
  blend: '갈기'
};

/**
 * Station sprite per cooking operation (icon atlas tokens). Operations without a matching station
 * sprite (deep fry, grill) carry no station icon rather than a misleading one.
 */
const OPERATION_TOOL_ICONS: Readonly<Record<Operation, string | null>> = {
  boil: 'pot',
  pan: 'pan',
  deep_fry: null,
  mix: 'mixer',
  bake: 'oven',
  steam: 'steamer',
  grill: null,
  blend: 'mixer'
};

const STATION_TOOL_TOKENS: ReadonlySet<string> = new Set(['board', 'pot', 'pan', 'steamer', 'mixer', 'oven']);

function ingredientName(ingredientId: string): string {
  return INGREDIENT_CATALOG_BY_ID.get(ingredientId)?.labelKo ?? '알 수 없는 재료';
}

function summarizeFood(node: FoodNode): string {
  switch (node.kind) {
    case 'ingredient':
      return ingredientName(node.ingredientId);
    case 'process':
      return summarizeFood(node.input);
    case 'group':
      return node.children.map(summarizeFood).join(' + ');
    default:
      throw new Error('Unsupported recipe food node.');
  }
}

/** Ingredient ids under `node` (through processes and groups), in order. */
function foodIngredientIds(node: FoodNode): string[] {
  switch (node.kind) {
    case 'ingredient':
      return [node.ingredientId];
    case 'process':
      return foodIngredientIds(node.input);
    case 'group':
      return node.children.flatMap(foodIngredientIds);
    default:
      return [];
  }
}

function describeFood(
  node: FoodNode,
  vesselName: string,
  vessel: VesselKind,
  omitReadyIngredients = false,
  suppressMixtureAction = false
): GuideStep[] {
  switch (node.kind) {
    case 'ingredient':
      if (node.prep === 'prepared') {
        return [
          {
            text: `${ingredientName(node.ingredientId)} 썰기`,
            icons: ['board', `${node.ingredientId}:chopped`]
          }
        ];
      }
      return omitReadyIngredients
        ? []
        : [{ text: `${ingredientName(node.ingredientId)} 그대로 사용`, icons: [node.ingredientId] }];
    case 'process': {
      const inputIsMixture = node.input.kind === 'group' && node.input.groupKind === 'mixture';
      const steps = describeFood(
        node.input,
        vesselName,
        vessel,
        true,
        node.operation === 'mix' && inputIsMixture
      );
      const tool = OPERATION_TOOL_ICONS[node.operation];
      const inputs = foodIngredientIds(node.input).map((id) => `${id}:cooked`);
      return [
        ...steps,
        {
          text: `${summarizeFood(node.input)} ${OPERATION_LABELS[node.operation]}`,
          icons: tool ? [tool, ...inputs] : inputs
        }
      ];
    }
    case 'group': {
      const steps = node.children.flatMap((child) =>
        describeFood(child, vesselName, vessel, omitReadyIngredients)
      );
      if (node.groupKind === 'assembly') {
        steps.push({
          text: `${vesselName} 조합: ${summarizeFood(node)}`,
          icons: vessel === 'plate' || vessel === 'tray' ? ['plate'] : []
        });
      } else if (!suppressMixtureAction) {
        steps.push({ text: `${summarizeFood(node)} 혼합하기`, icons: ['mixer'] });
      }
      return steps;
    }
    default:
      throw new Error('Unsupported recipe food node.');
  }
}

function collectIngredients(food: FoodNode): readonly RecipeTicketIngredient[] {
  const counts = new Map<string, number>();
  /** Most processed state seen per ingredient: cooked > chopped > whole. */
  const states = new Map<string, 'whole' | 'chopped' | 'cooked'>();
  const rank = { whole: 0, chopped: 1, cooked: 2 } as const;
  const visit = (node: FoodNode, cooked: boolean): void => {
    switch (node.kind) {
      case 'ingredient': {
        counts.set(node.ingredientId, (counts.get(node.ingredientId) ?? 0) + 1);
        const state = cooked ? 'cooked' : node.prep === 'prepared' ? 'chopped' : 'whole';
        const previous = states.get(node.ingredientId) ?? 'whole';
        if (rank[state] >= rank[previous]) states.set(node.ingredientId, state);
        break;
      }
      case 'process':
        visit(node.input, true);
        break;
      case 'group':
        node.children.forEach((child) => visit(child, cooked));
        break;
    }
  };
  visit(food, false);
  return Array.from(counts, ([ingredientId, count]) => {
    const state = states.get(ingredientId) ?? 'whole';
    return {
      labelKo: ingredientName(ingredientId),
      count,
      ingredientId,
      iconToken: state === 'whole' ? ingredientId : `${ingredientId}:${state}`
    };
  });
}

/** Distinct station tokens in recipe order (cutting board first when something is chopped). */
function collectToolTokens(steps: readonly GuideStep[]): readonly string[] {
  const tools: string[] = [];
  for (const step of steps) {
    const tool = step.icons[0];
    if (tool && STATION_TOOL_TOKENS.has(tool) && !tools.includes(tool)) tools.push(tool);
  }
  return tools;
}

function createGuide(recipe: {
  readonly id: string;
  readonly labelKo: string;
  readonly food: FoodNode;
  readonly vessel: VesselKind;
}): RecipeTicketGuide {
  const vesselName = VESSEL_LABELS[recipe.vessel];
  const steps = describeFood(recipe.food, vesselName, recipe.vessel);
  return {
    recipeName: recipe.labelKo,
    vesselName,
    ingredients: collectIngredients(recipe.food),
    steps: steps.map((step) => step.text),
    stepIcons: steps.map((step) => step.icons),
    toolTokens: collectToolTokens(steps)
  };
}

const RECIPE_TICKET_GUIDES = new Map<string, RecipeTicketGuide>(
  [
    ...buildBaseCatalog(),
    ...DLC_RECIPE_CANDIDATES,
    ...HANGRY_HORDE11_RECIPE_CANDIDATES,
    ...HORDE11_SOUP_RECIPES_DEV,
    ...HANGRY_HORDE12_RECIPE_CANDIDATES
  ].map((recipe) => [recipe.id, createGuide(recipe)] as const)
);

export function getKitchenRecipeTicketGuide(recipeId: string): RecipeTicketGuide | null {
  return RECIPE_TICKET_GUIDES.get(recipeId) ?? null;
}
