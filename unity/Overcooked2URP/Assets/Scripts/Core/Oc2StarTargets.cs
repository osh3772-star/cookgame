using System;
using System.Collections.Generic;

namespace Overcooked
{
    /// <summary>
    /// Star thresholds derived from this game's own scoring (2026-12-16,
    /// second pass).
    ///
    /// The course builders still carry the captured reference star sets, but
    /// those were taken from another game and never matched this project's
    /// score ledger (base points + remaining-time tip x combo - expiry).
    /// Oc2CourseData.GetCourse replaces them with the values computed here,
    /// for one player and for two players.
    ///
    /// IMPORTANT: these numbers come from a SIMULATION, NOT from play
    /// testing. The first pass assumed every dish was served with the green
    /// tip, which the real order board cannot give (4 orders always waiting,
    /// oldest first), so its targets were far too high. This pass plays each
    /// round against the real Oc2RecipeEngine instead:
    ///   1. a dish takes the work time below (perfect play, one chef; x1.12
    ///      on moving layouts; / 1.35 for two players; / skill);
    ///   2. the team always cooks the oldest order it can still finish in
    ///      time, and the engine scores the serve exactly as in a match
    ///      (seeded order flow, tip bands, combo, expiry);
    ///   3. each star is the simulated score at one skill level (share of
    ///      the perfect speed), rounded down to 10 so it stays reachable:
    ///      4 stars 100%, 3 stars 85%, 2 stars 60%, 1 star 40%.
    /// Tune the public constants below after real play; every course moves
    /// together. tools/balance/star_targets.py mirrors this file and prints
    /// the table for the tutorial and Worlds 1-2; the EditMode test
    /// Oc2StarTargetsTests prints every course to the Unity console.
    ///
    /// Not modelled (worth knowing when reading results): the 1P partner AI
    /// that chops and washes, stockpiling during the prep phase of
    /// hold-until-first-serve courses, and the exact cost of each gimmick.
    /// </summary>
    public static class Oc2StarTargets
    {
        // ---- Perfect-play work-time model (seconds, one chef) ----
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
        /// <summary>Time before the first dish can be started (not counted on hold-until-first-serve courses).</summary>
        public const float StartupSeconds = 8f;
        /// <summary>Extra time per dish on moving or split layouts (rafts, belts, gondolas, portals, floods...).</summary>
        public const float GimmickFactor = 1.12f;
        /// <summary>Two human chefs vs one chef helped by the partner AI.</summary>
        public const float TwoPlayerThroughput = 1.35f;

        // ---- Skill per star (share of the perfect speed) ----
        public const float Star1Skill = 0.40f;
        public const float Star2Skill = 0.60f;
        public const float Star3Skill = 0.85f;
        public const float Star4Skill = 1.00f;
        /// <summary>
        /// 1-star skill on the first story stage (story-1-1). It is the first
        /// real round most players ever play, with the controls still new,
        /// and 1 star there is what opens the rest of World 1.
        /// </summary>
        public const float FirstStageStar1Skill = 0.30f;
        public const string FirstStoryStageId = "story-1-1";

        /// <summary>Simulation step. 1/8 s is exact in binary, so order timers and the 6 s spawn cadence add up exactly.</summary>
        public const float SimStepSeconds = 0.125f;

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

        private readonly struct DerivedSets
        {
            public readonly (int star1, int star2, int star3, int star4) Solo;
            public readonly (int star1, int star2, int star3, int star4) Duo;
            public DerivedSets((int, int, int, int) solo, (int, int, int, int) duo) { Solo = solo; Duo = duo; }
        }

        // GetCourse builds a fresh spec on every call (world map cards, the
        // kitchen, save migration), and each derivation plays 8 short
        // simulated rounds, so the result is kept per stage.
        private static readonly Dictionary<string, DerivedSets> Cache =
            new Dictionary<string, DerivedSets>(StringComparer.OrdinalIgnoreCase);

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

            string cacheKey = $"{stageKey}|{spec.stageId}|{hasFourth}";
            if (!Cache.TryGetValue(cacheKey, out var sets))
            {
                sets = new DerivedSets(Compute(spec, 1, hasFourth), Compute(spec, 2, hasFourth));
                Cache[cacheKey] = sets;
            }
            var solo = sets.Solo;
            var duo = sets.Duo;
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

        /// <summary>Skill level (share of perfect speed) that a star stands for.</summary>
        public static float SkillForStar(int star) => star switch
        {
            1 => Star1Skill,
            2 => Star2Skill,
            3 => Star3Skill,
            _ => Star4Skill
        };

        /// <summary>1-star skill for this course (lower on the first story stage).</summary>
        public static float Star1SkillFor(KitchenCourseSpec spec) =>
            spec != null && string.Equals(spec.stageId, FirstStoryStageId, StringComparison.OrdinalIgnoreCase)
                ? FirstStageStar1Skill
                : Star1Skill;

        /// <summary>Derived thresholds for one player count (1 or 2). star4 is 0 when hasFourth is false.</summary>
        public static (int star1, int star2, int star3, int star4) Compute(KitchenCourseSpec spec, int playerCount, bool hasFourth)
        {
            int s1 = FloorTo10(SimulateScore(spec, playerCount, Star1SkillFor(spec)));
            int s2 = FloorTo10(SimulateScore(spec, playerCount, Star2Skill));
            int s3 = FloorTo10(SimulateScore(spec, playerCount, Star3Skill));
            int s4 = hasFourth ? FloorTo10(SimulateScore(spec, playerCount, Star4Skill)) : 0;
            if (s3 <= 0) return (0, 0, 0, 0);
            // Strictly increasing, at least 10 points apart.
            s1 = Math.Max(10, s1);
            s2 = Math.Max(s1 + 10, s2);
            s3 = Math.Max(s2 + 10, s3);
            if (hasFourth) s4 = Math.Max(s3 + 10, s4);
            return (s1, s2, s3, s4);
        }

        /// <summary>
        /// Plays one round of this course against the real order board at
        /// <paramref name="skill"/> (share of the perfect speed) and returns
        /// the final score. Deterministic: same course, same result.
        /// </summary>
        public static int SimulateScore(KitchenCourseSpec spec, int playerCount, float skill)
        {
            if (spec == null || spec.recipes == null || spec.recipes.Length == 0) return 0;
            if (!(skill > 0f) || !(spec.roundDurationSeconds > 0f)) return 0;

            double factor = (HasMovingLayout(spec) ? GimmickFactor : 1.0)
                / (playerCount >= 2 ? TwoPlayerThroughput : 1.0) / skill;
            float leg = WalkLegSeconds * WalkScale(spec);
            var seconds = new Dictionary<CourseRecipeSpec, double>();
            var ticks = new Dictionary<CourseRecipeSpec, int>();
            foreach (var r in spec.recipes)
            {
                if (r == null || seconds.ContainsKey(r)) continue;
                double s = DishSeconds(r, leg, spec.autoCleanReturnedPlates) * factor;
                seconds[r] = s;
                ticks[r] = Math.Max(1, (int)Math.Ceiling(s / SimStepSeconds - 1e-4));
            }

            var engine = new Oc2RecipeEngine(spec);
            bool holds = spec.timerStartPolicy == TimerStartPolicy.HoldUntilFirstServe;
            double workStart = holds ? 0.0 : StartupSeconds;
            double roundEnd = holds ? double.PositiveInfinity : spec.roundDurationSeconds;
            double safetyEnd = spec.roundDurationSeconds * 4.0;
            double elapsed = 0.0;
            CourseRecipeSpec target = null;
            int left = 0;

            while (elapsed < roundEnd && elapsed < safetyEnd)
            {
                engine.Tick(SimStepSeconds, out _, out _);
                elapsed += SimStepSeconds;
                if (elapsed <= workStart) continue;

                if (target == null)
                {
                    target = PickTarget(engine, seconds);
                    if (target == null) continue;
                    left = ticks.TryGetValue(target, out int t) ? t : 1;
                }
                left--;
                if (left > 0) continue;

                bool served = HasMatchingOrder(engine, target) && engine.DeliverPlate(target.requiredTokens).accepted;
                target = null;
                if (served && holds && double.IsPositiveInfinity(roundEnd))
                    roundEnd = elapsed + spec.roundDurationSeconds;
            }
            return engine.Score;
        }

        // The oldest order that can still be finished before it expires; if
        // none can, the oldest order (a late serve still beats an expiry).
        private static CourseRecipeSpec PickTarget(Oc2RecipeEngine engine, Dictionary<CourseRecipeSpec, double> seconds)
        {
            var orders = engine.ActiveOrders;
            for (int i = 0; i < orders.Count; i++)
            {
                var r = orders[i].recipe;
                if (r == null) continue;
                double need = seconds.TryGetValue(r, out double s) ? s : 0.0;
                if (orders[i].remainingSeconds > need) return r;
            }
            for (int i = 0; i < orders.Count; i++)
                if (orders[i].recipe != null) return orders[i].recipe;
            return null;
        }

        // A finished dish whose order expired meanwhile is set aside unless
        // another order wants the same dish (a real player would not serve
        // it and break the combo).
        private static bool HasMatchingOrder(Oc2RecipeEngine engine, CourseRecipeSpec dish)
        {
            var orders = engine.ActiveOrders;
            for (int i = 0; i < orders.Count; i++)
                if (orders[i].recipe != null && SameTokens(orders[i].recipe.requiredTokens, dish.requiredTokens)) return true;
            return false;
        }

        private static bool SameTokens(string[] a, string[] b)
        {
            if (a == null || b == null) return a == b;
            if (a.Length != b.Length) return false;
            var sa = new List<string>(a);
            var sb = new List<string>(b);
            sa.Sort(StringComparer.OrdinalIgnoreCase);
            sb.Sort(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < sa.Count; i++)
                if (!string.Equals(sa[i], sb[i], StringComparison.OrdinalIgnoreCase)) return false;
            return true;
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

        private static int FloorTo10(int v) => v <= 0 ? 0 : v / 10 * 10;
    }
}
