using System;
using System.Collections.Generic;
using System.Linq;

namespace Overcooked
{
    /// <summary>
    /// Pure process rules for the beach pack's own cooking processes (final QA
    /// step 6): the smoothie blender + cup (reference R3.1) and the BBQ kebab
    /// skewer (reference R3.2). Kept beside Oc2RecipeEngine in the same style -
    /// deterministic, data-only, covered directly by EditMode tests - while the
    /// station ticks and chef interactions live in the Kitchen layer.
    /// </summary>
    public static class BeachProcessRules
    {
        // ---- Smoothies (R3.1) ----
        // Fruit is chopped, loaded into the blender jug in the recipe's exact
        // quantities, blended, and poured into a cup. A recipe is a smoothie
        // recipe when it carries ingredientCounts; its single required token
        // is the blended drink ("smoothie_strawberry:blended").

        public const string DrinkTokenSuffix = ":blended";

        public static bool IsSmoothieRecipe(CourseRecipeSpec recipe)
            => recipe != null && recipe.ingredientCounts != null && recipe.ingredientCounts.Length > 0;

        public static bool IsBlenderFruit(string ingredientId)
            => ingredientId?.ToLowerInvariant() is "strawberry" or "banana" or "pineapple" or "watermelon";

        /// <summary>The chopped-fruit multiset a smoothie recipe needs, as canonical tokens.</summary>
        public static List<string> SmoothieInputTokens(CourseRecipeSpec recipe)
        {
            var tokens = new List<string>();
            if (recipe?.ingredientCounts == null) return tokens;
            foreach (var line in recipe.ingredientCounts)
            {
                if (line == null || string.IsNullOrEmpty(line.ingredientId)) continue;
                for (int i = 0; i < line.count; i++)
                    tokens.Add($"{line.ingredientId.ToLowerInvariant()}:chopped");
            }
            tokens.Sort(StringComparer.Ordinal);
            return tokens;
        }

        public static bool CanAddToBlenderJug(KitchenCourseSpec course, KitchenItemData jug, KitchenItemData ingredient)
        {
            if (course == null || jug == null || ingredient == null) return false;
            if (jug.kind != HeldItemKind.BlenderJug || ingredient.kind != HeldItemKind.Ingredient) return false;
            if (jug.HasBlendedDrink) return false; // a finished drink waits for a cup, not more fruit
            if (ingredient.prepState != IngredientPrepState.Chopped) return false; // whole fruit is refused (R3.1)
            if (!IsBlenderFruit(ingredient.ingredientId)) return false;

            // The addition must keep the jug a sub-multiset of at least one
            // smoothie recipe on this course: quantities are real, so a fourth
            // strawberry or an off-menu mix can never enter the jug.
            var candidate = new List<string>(jug.contentTokens) { ingredient.CanonicalToken() };
            foreach (var recipe in course.recipes)
            {
                if (!IsSmoothieRecipe(recipe)) continue;
                if (IsSubMultiset(candidate, SmoothieInputTokens(recipe))) return true;
            }
            return false;
        }

        public static bool TryAddToBlenderJug(KitchenCourseSpec course, KitchenItemData jug, KitchenItemData ingredient)
        {
            if (!CanAddToBlenderJug(course, jug, ingredient)) return false;
            jug.contentTokens.Add(ingredient.CanonicalToken());
            jug.contentTokens.Sort(StringComparer.Ordinal);
            return true;
        }

        /// <summary>
        /// The smoothie recipe the jug's contents exactly match, or null while
        /// the mix is partial. Blending policy (step 6 design, R3.1 open point
        /// settled for the blender): blending starts only on an exact recipe
        /// match, and because a complete jug accepts no further fruit, the
        /// progress can never be diluted or reset by a late addition.
        /// </summary>
        public static CourseRecipeSpec BlendedDrinkRecipe(KitchenCourseSpec course, KitchenItemData jug)
        {
            if (course == null || jug == null || jug.kind != HeldItemKind.BlenderJug) return null;
            if (jug.HasBlendedDrink || jug.contentTokens.Count == 0) return null;
            foreach (var recipe in course.recipes)
            {
                if (!IsSmoothieRecipe(recipe)) continue;
                var needed = SmoothieInputTokens(recipe);
                if (needed.Count == jug.contentTokens.Count && IsSubMultiset(jug.contentTokens, needed))
                    return recipe;
            }
            return null;
        }

        public static bool IsBlendReady(KitchenCourseSpec course, KitchenItemData jug)
            => BlendedDrinkRecipe(course, jug) != null;

        /// <summary>The served token for a finished drink ("smoothie_strawberry:blended").</summary>
        public static string DrinkToken(CourseRecipeSpec recipe) => recipe.recipeId + DrinkTokenSuffix;

        // ---- Kebabs (R3.2) ----
        // Chopped ingredients are threaded onto a skewer in any order; the
        // skewer then cooks on the BBQ, which flips every token to its cooked
        // form in place. A recipe is a kebab recipe when its id starts with
        // "kebab_"; its requiredTokens are the cooked multiset.

        public const string KebabRecipePrefix = "kebab_";

        public static bool IsKebabRecipe(CourseRecipeSpec recipe)
            => recipe != null && recipe.recipeId != null
               && recipe.recipeId.StartsWith(KebabRecipePrefix, StringComparison.Ordinal);

        public static bool CanAddToSkewer(KitchenCourseSpec course, KitchenItemData skewer, KitchenItemData ingredient)
        {
            if (course == null || skewer == null || ingredient == null) return false;
            if (skewer.kind != HeldItemKind.Skewer || ingredient.kind != HeldItemKind.Ingredient) return false;
            if (ingredient.prepState != IngredientPrepState.Chopped) return false;
            if (skewer.platedTokens.Any(token => token.EndsWith(":cooked", StringComparison.OrdinalIgnoreCase)))
                return false; // a cooked skewer is finished - no late additions

            // Compare in cooked space: what is on the skewer now, plus the
            // candidate, must stay a sub-multiset of some kebab recipe.
            var candidate = skewer.platedTokens
                .Select(token => CookedForm(token))
                .Append(ingredient.ingredientId.ToLowerInvariant() + ":cooked")
                .ToList();
            foreach (var recipe in course.recipes)
            {
                if (!IsKebabRecipe(recipe)) continue;
                if (IsSubMultiset(candidate, recipe.requiredTokens)) return true;
            }
            return false;
        }

        public static bool TryAddToSkewer(KitchenCourseSpec course, KitchenItemData skewer, KitchenItemData ingredient)
        {
            if (!CanAddToSkewer(course, skewer, ingredient)) return false;
            skewer.platedTokens.Add(ingredient.CanonicalToken());
            skewer.platedTokens.Sort(StringComparer.Ordinal);
            return true;
        }

        /// <summary>True once every threaded token has been flipped to cooked by the BBQ.</summary>
        // Plain loops: these run every frame for a skewer on the BBQ, and
        // LINQ All() boxed the list enumerator each call.
        public static bool IsSkewerCooked(KitchenItemData skewer)
            => skewer != null && skewer.kind == HeldItemKind.Skewer && AllTokensEndWith(skewer.platedTokens, ":cooked");

        public static bool IsSkewerRaw(KitchenItemData skewer)
            => skewer != null && skewer.kind == HeldItemKind.Skewer && AllTokensEndWith(skewer.platedTokens, ":chopped");

        private static bool AllTokensEndWith(List<string> tokens, string suffix)
        {
            if (tokens == null || tokens.Count == 0) return false;
            for (int i = 0; i < tokens.Count; i++)
                if (!tokens[i].EndsWith(suffix, StringComparison.OrdinalIgnoreCase)) return false;
            return true;
        }

        /// <summary>Flips every threaded token to its cooked form (the BBQ finishing step).</summary>
        public static void CookSkewerContents(KitchenItemData skewer)
        {
            if (skewer == null || skewer.kind != HeldItemKind.Skewer) return;
            for (int i = 0; i < skewer.platedTokens.Count; i++)
                skewer.platedTokens[i] = CookedForm(skewer.platedTokens[i]);
            skewer.platedTokens.Sort(StringComparer.Ordinal);
        }

        private static string CookedForm(string token)
        {
            if (token != null && token.EndsWith(":chopped", StringComparison.OrdinalIgnoreCase))
                return token.Substring(0, token.Length - ":chopped".Length) + ":cooked";
            return token;
        }

        // ---- Serving vessels ----
        // Cups and skewers are served at the pass exactly like plates, but
        // they are not plates: the director routes them through DeliverVessel
        // so the cup joins the dish cycle and the skewer is consumed.

        public static bool IsServableVessel(KitchenItemData item)
        {
            if (item == null) return false;
            if (item.kind == HeldItemKind.Cup) return item.HasDrinkInCup;
            if (item.kind == HeldItemKind.Skewer) return IsSkewerCooked(item);
            return false;
        }

        private static bool IsSubMultiset(IReadOnlyList<string> subset, IReadOnlyList<string> superset)
        {
            if (subset.Count > superset.Count) return false;
            var remaining = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < superset.Count; i++)
            {
                remaining.TryGetValue(superset[i], out int n);
                remaining[superset[i]] = n + 1;
            }
            foreach (var item in subset)
            {
                if (!remaining.TryGetValue(item, out int n) || n <= 0) return false;
                remaining[item] = n - 1;
            }
            return true;
        }
    }
}
