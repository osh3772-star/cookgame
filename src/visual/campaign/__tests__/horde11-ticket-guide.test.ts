import { describe, expect, it } from 'vitest';
import { getKitchenRecipeTicketGuide } from '../KitchenRecipeTicketGuide';
import { HANGRY_HORDE11_RECIPE_IDS } from '../../levels/HangryHorde11KitchenLayout';

describe('Hangry Horde 1-1 recipe ticket guides', () => {
  it('resolves Korean names, ingredients, and pot/board tools for every Horde 1-1 soup order', () => {
    for (const recipeId of HANGRY_HORDE11_RECIPE_IDS) {
      const guide = getKitchenRecipeTicketGuide(recipeId);
      expect(guide, recipeId).not.toBeNull();
      expect(guide!.recipeName).not.toBe('알 수 없음');
      expect(guide!.ingredients).toHaveLength(3);
      expect(guide!.toolTokens).toContain('board');
      expect(guide!.toolTokens).toContain('pot');
    }
    expect(getKitchenRecipeTicketGuide('horde.soup.onion_potato_carrot')?.recipeName).toBe(
      '양파·감자·당근 수프'
    );
    expect(getKitchenRecipeTicketGuide('horde.soup.onion_potato_leek')?.recipeName).toBe(
      '양파·감자·리크 수프'
    );
  });
});
