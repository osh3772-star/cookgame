using System;
using System.Collections.Generic;
using System.Linq;

namespace Overcooked
{
    /// <summary>
    /// Pure deterministic process rules for the Winter / Christmas expansion (§1 Decision 1, §2-1):
    ///  1) Hot Chocolate (4-combination order generator + milk/chopped-chocolate pot boiling + cup pouring + topping assembly)
    ///  2) Christmas Desserts (Cookie: flour+egg+dried_fruit; Pudding: Cookie+orange -> Mixer -> Oven -> Plate)
    /// Covered directly by EditMode NUnit tests.
    /// </summary>
    public static class WinterProcessRules
    {
        public const string HotChocoId = "hot_chocolate";
        public const string HotChocoCookedToken = "hot_chocolate:cooked";
        public const string MilkWholeToken = "milk:whole";
        public const string ChocolateChoppedToken = "chocolate:chopped";
        public const string WhippedCreamToken = "whipped_cream:prepared";
        public const string MarshmallowToken = "marshmallow:prepared";

        public const string CookieBatterId = "batter_xmas_cookie";
        public const string PuddingBatterId = "batter_xmas_pudding";
        public const string CookieResultId = "xmas_cookie";
        public const string PuddingResultId = "xmas_pudding";

        /// <summary>
        /// Deterministic 4-combination Hot Chocolate order pool generator (§1 Decision 1):
        /// Generates {Plain, +Cream} or all 4 combinations {Plain, +Cream, +Marshmallow, +Cream+Marshmallow}
        /// with configurable marshmallow emphasis weight (elevated on xmas-06).
        /// </summary>
        public static CourseRecipeSpec[] BuildHotChocolateMenu(bool includeMarshmallow, int marshmallowWeight = 1)
        {
            int mWeight = Math.Max(1, marshmallowWeight);
            var list = new List<CourseRecipeSpec>
            {
                new CourseRecipeSpec
                {
                    recipeId = "hot_choco_plain",
                    titleKo = Oc2Loc.T("핫초콜릿"),
                    requiredTokens = new[] { HotChocoCookedToken },
                    iconIds = new[] { "milk", "chocolate" },
                    basePoints = 65,
                    orderDuration = 80f,
                    orderWeight = 1
                },
                new CourseRecipeSpec
                {
                    recipeId = "hot_choco_cream",
                    titleKo = Oc2Loc.T("크림 핫초콜릿"),
                    requiredTokens = new[] { HotChocoCookedToken, WhippedCreamToken },
                    iconIds = new[] { "milk", "chocolate", "whipped_cream" },
                    basePoints = 85,
                    orderDuration = 85f,
                    orderWeight = 1
                }
            };

            if (includeMarshmallow)
            {
                list.Add(new CourseRecipeSpec
                {
                    recipeId = "hot_choco_marshmallow",
                    titleKo = Oc2Loc.T("마시멜로 핫초콜릿"),
                    requiredTokens = new[] { HotChocoCookedToken, MarshmallowToken },
                    iconIds = new[] { "milk", "chocolate", "marshmallow" },
                    basePoints = 85,
                    orderDuration = 85f,
                    orderWeight = mWeight
                });
                list.Add(new CourseRecipeSpec
                {
                    recipeId = "hot_choco_deluxe",
                    titleKo = Oc2Loc.T("스페셜 핫초콜릿"),
                    requiredTokens = new[] { HotChocoCookedToken, MarshmallowToken, WhippedCreamToken },
                    iconIds = new[] { "milk", "chocolate", "whipped_cream", "marshmallow" },
                    basePoints = 105,
                    orderDuration = 92f,
                    orderWeight = mWeight
                });
            }

            return list.ToArray();
        }

        public static CourseRecipeSpec[] BuildDessertMenu(bool includePudding, int dessertWeight = 1)
        {
            int w = Math.Max(1, dessertWeight);
            var list = new List<CourseRecipeSpec>
            {
                new CourseRecipeSpec
                {
                    recipeId = CookieResultId,
                    titleKo = Oc2Loc.T("크리스마스 쿠키"),
                    requiredTokens = new[] { CookieResultId + ":cooked" },
                    iconIds = new[] { "flour", "egg", "dried_fruit" },
                    basePoints = 110,
                    orderDuration = 95f,
                    orderWeight = w
                }
            };

            if (includePudding)
            {
                list.Add(new CourseRecipeSpec
                {
                    recipeId = PuddingResultId,
                    titleKo = Oc2Loc.T("크리스마스 푸딩"),
                    requiredTokens = new[] { PuddingResultId + ":cooked" },
                    iconIds = new[] { "flour", "egg", "dried_fruit", "orange" },
                    basePoints = 135,
                    orderDuration = 105f,
                    orderWeight = w
                });
            }

            return list.ToArray();
        }

        public static bool IsHotChocolateRecipe(CourseRecipeSpec recipe)
            => recipe?.requiredTokens != null && recipe.requiredTokens.Any(t => string.Equals(t, HotChocoCookedToken, StringComparison.OrdinalIgnoreCase));

        public static bool IsWinterDessertResult(string ingredientId)
            => ingredientId is CookieResultId or PuddingResultId;

        public static bool IsWinterBatterId(string ingredientId)
            => ingredientId is CookieBatterId or PuddingBatterId;

        public static bool IsHotChocolatePotIngredient(string ingredientId, IngredientPrepState state)
        {
            if (string.Equals(ingredientId, "milk", StringComparison.OrdinalIgnoreCase))
                return state is IngredientPrepState.Whole or IngredientPrepState.Prepared;
            if (string.Equals(ingredientId, "chocolate", StringComparison.OrdinalIgnoreCase))
                return state == IngredientPrepState.Chopped;
            return false;
        }

        public static string CanonicalPotToken(string ingredientId, IngredientPrepState state)
        {
            if (string.Equals(ingredientId, "milk", StringComparison.OrdinalIgnoreCase))
                return MilkWholeToken;
            if (string.Equals(ingredientId, "chocolate", StringComparison.OrdinalIgnoreCase) && state == IngredientPrepState.Chopped)
                return ChocolateChoppedToken;
            return null;
        }

        public static bool CanAddToHotChocolatePot(KitchenItemData pot, KitchenItemData ingredient)
        {
            if (pot == null || ingredient == null) return false;
            if (pot.kind != HeldItemKind.Pot || ingredient.kind != HeldItemKind.Ingredient) return false;
            if (!string.IsNullOrEmpty(pot.ingredientId)) return false; // already boiling or cooked
            string tok = CanonicalPotToken(ingredient.ingredientId, ingredient.prepState);
            if (tok == null) return false;
            return !pot.contentTokens.Contains(tok);
        }

        /// <summary>
        /// Loads milk (whole) or chopped chocolate into a pot. Once both are present,
        /// promotes the pot to boiling "hot_chocolate" so the existing StovePot boil/burn pipeline drives it.
        /// </summary>
        public static bool TryAddToHotChocolatePot(KitchenItemData pot, KitchenItemData ingredient, out bool readyToBoil)
        {
            readyToBoil = false;
            if (!CanAddToHotChocolatePot(pot, ingredient)) return false;
            string tok = CanonicalPotToken(ingredient.ingredientId, ingredient.prepState);
            pot.contentTokens.Add(tok);
            pot.contentTokens.Sort(StringComparer.Ordinal);

            if (pot.contentTokens.Contains(MilkWholeToken) && pot.contentTokens.Contains(ChocolateChoppedToken))
            {
                pot.contentTokens.Clear();
                pot.ingredientId = HotChocoId;
                pot.prepState = IngredientPrepState.Whole;
                pot.progress01 = 0.05f;
                readyToBoil = true;
            }
            return true;
        }

        public static bool CanPourHotChocolateToCup(KitchenItemData pot, KitchenItemData cup)
        {
            return pot != null && cup != null
                && pot.kind == HeldItemKind.Pot
                && string.Equals(pot.ingredientId, HotChocoId, StringComparison.OrdinalIgnoreCase)
                && pot.prepState == IngredientPrepState.Cooked
                && cup.IsEmptyCup;
        }

        public static bool TryPourHotChocolateToCup(KitchenItemData pot, KitchenItemData cup)
        {
            if (!CanPourHotChocolateToCup(pot, cup)) return false;
            cup.platedTokens.Add(HotChocoCookedToken);
            cup.platedTokens.Sort(StringComparer.Ordinal);
            pot.ingredientId = null;
            pot.prepState = IngredientPrepState.Whole;
            pot.progress01 = 0f;
            pot.contentTokens.Clear();
            return true;
        }

        public static bool IsHotChocolateTopping(string ingredientId)
            => string.Equals(ingredientId, "whipped_cream", StringComparison.OrdinalIgnoreCase)
               || string.Equals(ingredientId, "marshmallow", StringComparison.OrdinalIgnoreCase);

        public static bool HasHotChocolateInCup(KitchenItemData cup)
            => cup != null && cup.kind == HeldItemKind.Cup && !cup.isDirty
               && cup.platedTokens.Contains(HotChocoCookedToken);

        public static bool CanAddToppingToCup(KitchenCourseSpec course, KitchenItemData cup, string toppingIngredientId)
        {
            if (course == null || !HasHotChocolateInCup(cup) || !IsHotChocolateTopping(toppingIngredientId))
                return false;
            string tok = toppingIngredientId.ToLowerInvariant() + ":prepared";
            if (cup.platedTokens.Contains(tok)) return false;

            var candidate = new List<string>(cup.platedTokens) { tok };
            candidate.Sort(StringComparer.Ordinal);
            foreach (var r in course.recipes)
            {
                if (!IsHotChocolateRecipe(r)) continue;
                if (IsSubMultiset(candidate, r.requiredTokens)) return true;
            }
            return false;
        }

        public static bool TryAddToppingToCup(KitchenCourseSpec course, KitchenItemData cup, string toppingIngredientId)
        {
            if (!CanAddToppingToCup(course, cup, toppingIngredientId)) return false;
            cup.platedTokens.Add(toppingIngredientId.ToLowerInvariant() + ":prepared");
            cup.platedTokens.Sort(StringComparer.Ordinal);
            return true;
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
            for (int i = 0; i < subset.Count; i++)
            {
                if (!remaining.TryGetValue(subset[i], out int n) || n <= 0) return false;
                remaining[subset[i]] = n - 1;
            }
            return true;
        }
    }
}
