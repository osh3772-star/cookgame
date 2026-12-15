using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    // One menu per kitchen. A partially assembled dish keeps its ingredient meshes
    // until its container and every ingredient match a recipe on this menu.
    internal sealed class KitchenServingMenu
    {
        private readonly Dictionary<(HeldItemKind, string), string> _recipes = new();
        private readonly Dictionary<string, GameObject> _models = new(StringComparer.Ordinal);
        private Dictionary<string, Sprite> _art;

        internal Dictionary<string, Sprite> Art => _art ??= LoadArt();

        internal KitchenServingMenu(KitchenCourseSpec course)
        {
            if (course?.recipes == null) return;
            foreach (var recipe in course.recipes)
            {
                if (recipe?.requiredTokens == null || recipe.requiredTokens.Length == 0) continue;
                var kind = BeachProcessRules.IsKebabRecipe(recipe) ? HeldItemKind.Skewer :
                    BeachProcessRules.IsSmoothieRecipe(recipe) || WinterProcessRules.IsHotChocolateRecipe(recipe)
                        ? HeldItemKind.Cup : HeldItemKind.Plate;
                string tokens = TokenKey(recipe.requiredTokens);
                _recipes[(kind, tokens)] = Illustration(recipe, tokens);
            }
        }

        internal static Dictionary<string, Sprite> LoadArt()
        {
            var result = new Dictionary<string, Sprite>(StringComparer.Ordinal);
            foreach (var sprite in Resources.LoadAll<Sprite>("Sprites/service_menu"))
                result.Add(sprite.name, sprite);
            return result;
        }

        internal static string Illustration(CourseRecipeSpec recipe) =>
            recipe?.requiredTokens == null ? null : Illustration(recipe, TokenKey(recipe.requiredTokens));

        private static string Illustration(CourseRecipeSpec recipe, string tokens) =>
            tokens == "fish-chopped_nori-prepared_rice-cooked" &&
            recipe.recipeId?.IndexOf("maki", StringComparison.Ordinal) >= 0 ? "fish_maki" : tokens;

        private static string TokenKey(IReadOnlyList<string> tokens)
        {
            var sorted = new string[tokens.Count];
            for (int i = 0; i < sorted.Length; i++) sorted[i] = tokens[i];
            Array.Sort(sorted, StringComparer.Ordinal);
            return string.Join("_", sorted).Replace(':', '-');
        }

        internal bool TryPlace(KitchenItemData item, Transform parent, out string artKey)
        {
            artKey = null;
            if (item == null) return false;
            if (item.isDirty || item.platedTokens == null || item.platedTokens.Count == 0 ||
                !_recipes.TryGetValue((item.kind, TokenKey(item.platedTokens)), out artKey)) return false;

            if (!_models.TryGetValue(artKey, out var model))
            {
                model = Resources.Load<GameObject>("ServingMenu/" + artKey);
                _models.Add(artKey, model);
            }
            if (model == null) return false;
            var food = UnityEngine.Object.Instantiate(model, parent, false);
            food.name = "ServingFood";
            return true;
        }
    }
}
