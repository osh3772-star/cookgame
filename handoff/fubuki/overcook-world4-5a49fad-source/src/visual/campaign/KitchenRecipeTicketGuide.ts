import {
  buildBaseCatalog,
  type FoodNode,
  type Operation,
  type VesselKind
} from '../kitchen/kitchen-core';
import { INGREDIENT_CATALOG_BY_ID } from '../kitchen/kitchen-catalog-data';

export interface RecipeTicketGuide {
  readonly recipeName: string;
  readonly vesselName: string;
  readonly ingredients: readonly { readonly labelKo: string; readonly count: number }[];
  readonly steps: readonly string[];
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

function describeFood(
  node: FoodNode,
  vesselName: string,
  omitReadyIngredients = false,
  suppressMixtureAction = false
): string[] {
  switch (node.kind) {
    case 'ingredient':
      if (node.prep === 'prepared') return [`${ingredientName(node.ingredientId)} 썰기`];
      return omitReadyIngredients ? [] : [`${ingredientName(node.ingredientId)} 그대로 사용`];
    case 'process': {
      const inputIsMixture = node.input.kind === 'group' && node.input.groupKind === 'mixture';
      const steps = describeFood(node.input, vesselName, true, node.operation === 'mix' && inputIsMixture);
      return [...steps, `${summarizeFood(node.input)} ${OPERATION_LABELS[node.operation]}`];
    }
    case 'group': {
      const steps = node.children.flatMap((child) =>
        describeFood(child, vesselName, omitReadyIngredients)
      );
      if (node.groupKind === 'assembly') {
        steps.push(`${vesselName} 조합: ${summarizeFood(node)}`);
      } else if (!suppressMixtureAction) {
        steps.push(`${summarizeFood(node)} 혼합하기`);
      }
      return steps;
    }
    default:
      throw new Error('Unsupported recipe food node.');
  }
}

function collectIngredients(food: FoodNode): readonly { readonly labelKo: string; readonly count: number }[] {
  const counts = new Map<string, number>();
  const visit = (node: FoodNode): void => {
    switch (node.kind) {
      case 'ingredient':
        counts.set(node.ingredientId, (counts.get(node.ingredientId) ?? 0) + 1);
        break;
      case 'process':
        visit(node.input);
        break;
      case 'group':
        node.children.forEach(visit);
        break;
    }
  };
  visit(food);
  return Array.from(counts, ([ingredientId, count]) => ({
    labelKo: ingredientName(ingredientId),
    count
  }));
}

function createGuide(recipe: ReturnType<typeof buildBaseCatalog>[number]): RecipeTicketGuide {
  const vesselName = VESSEL_LABELS[recipe.vessel];
  return {
    recipeName: recipe.labelKo,
    vesselName,
    ingredients: collectIngredients(recipe.food),
    steps: describeFood(recipe.food, vesselName)
  };
}

const RECIPE_TICKET_GUIDES = new Map<string, RecipeTicketGuide>(
  buildBaseCatalog().map((recipe) => [recipe.id, createGuide(recipe)] as const)
);

export function getKitchenRecipeTicketGuide(recipeId: string): RecipeTicketGuide | null {
  return RECIPE_TICKET_GUIDES.get(recipeId) ?? null;
}
