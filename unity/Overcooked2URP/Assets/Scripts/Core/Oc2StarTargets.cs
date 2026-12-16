using System;
using System.Collections.Generic;

namespace Overcooked
{
    /// <summary>
    /// Star thresholds derived from this game's own scoring (2026-12-16).
    ///
    /// The course builders still carry the captured reference star sets, but
    /// those were taken from another game and never matched this project's
    /// score ledger (base points + remaining-time tip x combo - expiry), so
    /// 1-3 stars were nearly free and only the 4th star was a real goal.
    /// Oc2CourseData.GetCourse now replaces them with the values computed
    /// here, for one player and for two players.
    ///
    /// IMPORTANT: these numbers come from a throughput model, NOT from play
    /// testing. The model estimates how many dishes an expert can finish per
    /// round from the course's own recipes, kitchen size, round length and
    /// moving-layout gimmicks, then sets each star as a fixed share of that
    /// expert score. Tune the public constants below after real play; every
    /// course moves together. tools/balance/star_targets.py mirrors this file
    /// line by line and prints the full table.
    /// </summary>
    public static class Oc2StarTargets
    {
        // ---- Expert work-time model (seconds, one chef) ----
        /// <summary>One walk between two stations in a kitchen the size of 1-1 (4.5 m/s chef, short turns).</summary>
        public const float WalkLegSeconds = 1.1f;
        /// <summary>halfX + halfZ of story-1-1; larger kitchens scale every walk leg by their own sum over this.</summary>
        public const float ReferenceKitchenHalfSum = 8.15f;
        public const float MinWalkScale = 0.8f;
        public const float MaxWalkScale = 1.6f;
        /// <summary>One pick-up or put-down.</summary>
        public const float HandleSeconds = 0.35f;
        /// <summary>KitchenStation chopping board time.</summary>
        public const float ChopSeconds = 1.45f;
        /// <summary>KitchenStation sink time per dirty plate.</summary>
        public const float WashSeconds = 1.35f;
        /// <summary>Time before the first dish can possibly be served (not counted on hold-until-first-serve courses).</summary>
        public const float StartupSeconds = 8f;
        /// <summary>Extra time per dish on moving or split layouts (rafts, belts, gondolas, portals, floods...).</summary>
        public const float GimmickFactor = 1.12f;
        /// <summary>Share of the ideal model that a top player really reaches.</summary>
        public const float TopEfficiency = 0.85f;
        /// <summary>Two human chefs vs one chef helped by the partner AI.</summary>
        public const float TwoPlayerThroughput = 1.35f;

        // ---- Star shares of the top (expert) score ----
        // 1 star: a first run that serves a handful of dishes at x1 tips.
        // 2 to 4 stars: evenly spaced steps up to the expert run.
        public const float Star1Share = 0.15f;
        public const float Star2Share = 0.40f;
        public const float Star3Share = 0.70f;
        public const float Star4Share = 1.00f;

        /// <summary>Stages that keep their own reference stars (special clear rules).</summary>
        private static readonly HashSet<string> KeepReferenceStages =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                // World 6 finale: a 25-minute wave stage whose clear is judged
                // by designated orders (World6Finale), not by a normal round.
                "story-6-6"
            };

        public static bool KeepsReferenceStars(string stageKey) =>
            !string.IsNullOrEmpty(stageKey) && KeepReferenceStages.Contains(stageKey);

        /// <summary>
        /// Replaces the spec's star thresholds with derived 1- and 2-player
        /// sets. A course keeps a 4th star only if its reference set had one,
        /// so the number of stars shown on the world map does not change.
        /// </summary>
        public static void ApplyTo(KitchenCourseSpec spec, string stageKey)
        {
            if (spec == null || spec.recipes == null || spec.recipes.Length == 0) return;
            if (KeepsReferenceStars(stageKey)) return;

            var ref1 = spec.GetStarThresholds(1);
            var ref2 = spec.GetStarThresholds(2);
            bool hasFourth = ref1.star4 > 0 || ref2.star4 > 0;

            var solo = Compute(spec, 1, hasFourth);
            var duo = Compute(spec, 2, hasFourth);
            if (solo.star3 <= 0 || duo.star3 <= 0) return; // model could not run: keep reference

            spec.star1Threshold = solo.star1;
            spec.star2Threshold = solo.star2;
            spec.star3Threshold = solo.star3;
            spec.star4Threshold = solo.star4;
            spec.starThresholdsByPlayerCount = new[]
            {
                new PlayerCountStarThresholds { playerCount = 1, star1Threshold = solo.star1, star2Threshold = solo.star2, star3Threshold = solo.star3, star4Threshold = solo.star4 },
                new PlayerCountStarThresholds { playerCount = 2, star1Threshold = duo.star1, star2Threshold = duo.star2, star3Threshold = duo.star3, star4Threshold = duo.star4 }
            };
        }

        /// <summary>Derived thresholds for one player count (1 or 2). star4 is 0 when hasFourth is false.</summary>
        public static (int star1, int star2, int star3, int star4) Compute(KitchenCourseSpec spec, int playerCount, bool hasFourth)
        {
            float top = TopScore(spec, playerCount);
            if (!(top > 0f)) return (0, 0, 0, 0);

            int s1 = Round10(top * Star1Share);
            int s2 = Round10(top * Star2Share);
            int s3 = Round10(top * Star3Share);
            int s4 = hasFourth ? Round10(top * Star4Share) : 0;
            // Strictly increasing, at least 10 points apart.
            s1 = Math.Max(10, s1);
            s2 = Math.Max(s1 + 10, s2);
            s3 = Math.Max(s2 + 10, s3);
            if (hasFourth) s4 = Math.Max(s3 + 10, s4);
            return (s1, s2, s3, s4);
        }

        /// <summary>Expected score of an expert run: every dish served fresh (green tip) on an unbroken combo.</summary>
        public static float TopScore(KitchenCourseSpec spec, int playerCount)
        {
            float dishes = TopDishCount(spec, playerCount);
            if (!(dishes > 0f)) return 0f;
            float basePoints = AverageBasePoints(spec);
            return dishes * basePoints + Oc2RecipeEngine.TipFreshPoints * StreakMultiplierSum(dishes);
        }

        /// <summary>Dishes an expert team finishes in one round.</summary>
        public static float TopDishCount(KitchenCourseSpec spec, int playerCount)
        {
            float dishSeconds = AverageDishSeconds(spec);
            if (!(dishSeconds > 0f)) return 0f;
            bool holds = spec.timerStartPolicy == TimerStartPolicy.HoldUntilFirstServe;
            float playable = spec.roundDurationSeconds - (holds ? 0f : StartupSeconds);
            if (playable <= 0f) return 0f;
            float dishes = playable / (dishSeconds * (HasMovingLayout(spec) ? GimmickFactor : 1f)) * TopEfficiency;
            if (playerCount >= 2) dishes *= TwoPlayerThroughput;
            return dishes;
        }

        /// <summary>Sum of the x1..x4 tip multipliers over n dishes served on one unbroken streak.</summary>
        public static float StreakMultiplierSum(float n)
        {
            if (n <= 0f) return 0f;
            if (n >= 3f) return 4f * n - 6f;
            return n * (n + 1f) * 0.5f;
        }

        public static float AverageBasePoints(KitchenCourseSpec spec)
        {
            float sum = 0f, weight = 0f;
            foreach (var r in spec.recipes)
            {
                if (r == null) continue;
                float w = Math.Max(1, r.orderWeight);
                sum += r.basePoints * w;
                weight += w;
            }
            return weight > 0f ? sum / weight : 0f;
        }

        public static float AverageDishSeconds(KitchenCourseSpec spec)
        {
            float leg = WalkLegSeconds * WalkScale(spec);
            float sum = 0f, weight = 0f;
            foreach (var r in spec.recipes)
            {
                if (r == null) continue;
                float w = Math.Max(1, r.orderWeight);
                sum += DishSeconds(r, leg, spec.autoCleanReturnedPlates) * w;
                weight += w;
            }
            return weight > 0f ? sum / weight : 0f;
        }

        public static float WalkScale(KitchenCourseSpec spec)
        {
            float half = spec.halfX + spec.halfZ;
            if (!(half > 0f)) return 1f;
            return Math.Max(MinWalkScale, Math.Min(MaxWalkScale, half / ReferenceKitchenHalfSum));
        }

        /// <summary>One chef's work time for one dish of this recipe; cooking, mixing and baking run in the background.</summary>
        public static float DishSeconds(CourseRecipeSpec recipe, float leg, bool autoCleanPlates)
        {
            // Plate handling: fetch a plate, carry the dish to the pass, serve.
            float seconds = 2f * leg + 2f * HandleSeconds;
            // Dirty plates come back to the return and must be washed first.
            if (!autoCleanPlates) seconds += WashSeconds + leg + 2f * HandleSeconds;
            if (recipe.requiredTokens == null) return seconds;
            foreach (var token in recipe.requiredTokens)
                seconds += TokenSeconds(recipe, token, leg);
            return seconds;
        }

        private static float TokenSeconds(CourseRecipeSpec recipe, string token, float leg)
        {
            if (string.IsNullOrEmpty(token)) return 0f;
            int colon = token.IndexOf(':');
            string id = (colon >= 0 ? token.Substring(0, colon) : token).ToLowerInvariant();
            string state = colon >= 0 ? token.Substring(colon + 1).ToLowerInvariant() : string.Empty;

            if (IsBasicIngredient(id))
            {
                bool choppable = Oc2RecipeEngine.CanChop(id, IngredientPrepState.Whole);
                switch (state)
                {
                    case "chopped":
                        // crate -> board, chop, board -> plate
                        return 2f * leg + ChopSeconds + 2f * HandleSeconds;
                    case "prepared":
                    case "whole":
                        // crate -> plate
                        return leg + 2f * HandleSeconds;
                    default:
                        // cooked / steamed / fried / baked: crate -> (board) -> cooker -> plate
                        return 3f * leg + (choppable ? ChopSeconds : 0f) + 3f * HandleSeconds;
                }
            }

            // Compound product (cake, pancake, smoothie, dumpling, drinks...):
            // every ingredient is fetched into a mixer/blender/bowl, then the
            // product moves to its cooker and finally onto the plate.
            float total = 2f * leg + 3f * HandleSeconds;
            foreach (var part in CompoundParts(recipe, id))
            {
                total += leg + 2f * HandleSeconds;
                if (Oc2RecipeEngine.CanChop(part, IngredientPrepState.Whole)) total += ChopSeconds;
            }
            return total;
        }

        private static List<string> CompoundParts(CourseRecipeSpec recipe, string productId)
        {
            var parts = new List<string>();
            if (recipe.ingredientCounts != null && recipe.ingredientCounts.Length > 0)
            {
                foreach (var c in recipe.ingredientCounts)
                {
                    if (c == null || string.IsNullOrEmpty(c.ingredientId)) continue;
                    for (int i = 0; i < Math.Max(1, c.count); i++) parts.Add(c.ingredientId.ToLowerInvariant());
                }
                if (parts.Count > 0) return parts;
            }
            if (recipe.iconIds != null)
            {
                foreach (var icon in recipe.iconIds)
                {
                    string id = (icon ?? string.Empty).ToLowerInvariant();
                    if (id.StartsWith("cooked_", StringComparison.Ordinal)) id = id.Substring(7);
                    if (IsBasicIngredient(id)) parts.Add(id);
                }
                if (parts.Count >= 2) return parts;
            }
            // No usable icon list: estimate from the product name.
            parts.Clear();
            int count = productId.StartsWith("cake", StringComparison.Ordinal) ? 3
                : productId.StartsWith("pancake_", StringComparison.Ordinal) ? 3
                : 2;
            for (int i = 0; i < count; i++) parts.Add("flour");
            return parts;
        }

        // Ingredients that come straight out of a crate. Anything else in a
        // recipe token (cake_*, pancake*, smoothie_*, dumpling_*, hot_chocolate,
        // xmas_*...) is a compound product built from several of these.
        private static readonly HashSet<string> CrateIngredients = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "lettuce", "tomato", "cucumber", "fish", "shrimp", "rice", "nori", "beef", "pasta",
            "chicken", "potato", "mushroom", "tortilla", "burger_bun", "cheese", "dough", "flour",
            "egg", "chocolate", "carrot", "pepperoni", "honey", "strawberry", "banana", "pineapple",
            "watermelon", "milk", "whipped_cream", "marshmallow", "dried_fruit", "orange"
        };

        private static bool IsBasicIngredient(string id) =>
            !string.IsNullOrEmpty(id) && CrateIngredients.Contains(id);

        /// <summary>Courses where stations move, belts carry chefs, or the kitchen is split by hazards.</summary>
        public static bool HasMovingLayout(KitchenCourseSpec spec)
        {
            if (spec.usesMovingGondola || spec.cityShuttle != null || spec.world3Castle != null) return true;
            if (spec.floorBelts != null && spec.floorBelts.Length > 0) return true;
            switch (spec.theme)
            {
                case KitchenTheme.SkyBalloon:
                case KitchenTheme.ConveyorBistro:
                case KitchenTheme.SkyGondola:
                case KitchenTheme.RiverRafts:
                case KitchenTheme.SkyGondola22:
                case KitchenTheme.SkyShuttle23:
                case KitchenTheme.MineChasm:
                case KitchenTheme.MineTurntable:
                case KitchenTheme.CityRoadSushi:
                case KitchenTheme.SwampRafts:
                case KitchenTheme.SwampRiver:
                case KitchenTheme.SushiCross:
                case KitchenTheme.World3Water:
                case KitchenTheme.World5:
                case KitchenTheme.World6:
                    return true;
                default:
                    return false;
            }
        }

        private static int Round10(float v) => (int)Math.Round(v / 10f, MidpointRounding.AwayFromZero) * 10;
    }
}
