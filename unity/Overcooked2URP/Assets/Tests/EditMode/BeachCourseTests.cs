using System;
using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    public sealed class BeachCourseTests
    {
        // Numbers are the SPEC.md table (result-card measured). The confirmed player
        // count is the count that card was captured with; other counts fall back to
        // the same legacy thresholds and are never fabricated per-count entries.
        [TestCase(1, 210f, 1, 120, 280, 460, 720)]
        [TestCase(2, 208f, 1, 100, 220, 340, 540)]
        [TestCase(3, 209f, 2, 220, 500, 780, 1200)]
        [TestCase(4, 208f, 2, 180, 400, 620, 970)]
        [TestCase(5, 180f, 2, 160, 360, 560, 890)]
        [TestCase(6, 239f, 2, 120, 280, 460, 720)]
        [TestCase(7, 208f, 2, 120, 260, 420, 650)]
        [TestCase(8, 268f, 2, 200, 440, 700, 1080)]
        [TestCase(9, 238f, 2, 180, 380, 600, 930)]
        [TestCase(10, 238f, 2, 140, 300, 480, 750)]
        [TestCase(11, 238f, 2, 120, 280, 460, 720)]
        [TestCase(12, 390f, 2, 240, 540, 840, 1300)]
        [TestCase(13, 239f, 2, 100, 220, 340, 530)]
        public void CourseUsesSpecNumbersCraftableMenusAndConfiguredScores(
            int number, float duration, int confirmedPlayers, int one, int two, int three, int four)
        {
            string key = $"beach-{number:00}";
            var course = Oc2CourseData.GetCourse(key);
            var reference = Oc2CourseData.GetReferenceCourse(key);
            Assert.That(Oc2CourseData.NormalizeCourseKey(key), Is.EqualTo(key));
            Assert.That(course.stageId, Is.EqualTo(key));
            Assert.That(course.courseId, Is.EqualTo(key));
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.Beach));
            Assert.That(course.roundDurationSeconds, Is.EqualTo(duration));
            Assert.That(course.stations.Select(station => station.stationId), Is.Unique);
            Assert.That(course.stations.All(station => Math.Abs(station.position.x) <= course.halfX
                && Math.Abs(station.position.z) <= course.halfZ), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.ChoppingBoard), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.ServingPass), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.PlateReturn), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.Sink), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.TrashBin), Is.True);
            // A course needs a serving-vessel source: plates, cups (smoothie
            // courses) or the skewer stand (BBQ courses serve on the skewer).
            Assert.That(course.stations.Any(station => station.startsWithPlate || station.startsWithCup
                || station.kind == StationKind.SkewerStand), Is.True);
            Assert.That(course.recipes, Is.Not.Empty);
            // Reference R2.11: fish + flour is a rejected combination; beach-13 shares
            // the Kevin dumpling family, so no beach course offers a fish dumpling.
            Assert.That(course.recipes.Select(recipe => recipe.recipeId), Does.Not.Contain("dumpling_fish"));
            // Captured reference set stays in the builder; gameplay uses the
            // derived 1P/2P sets from Oc2StarTargets.
            Assert.That(reference.HasPlayerCountStarThresholds(confirmedPlayers), Is.True);
            Assert.That(reference.GetStarThresholds(confirmedPlayers), Is.EqualTo((one, two, three, four)));
            Assert.That(course.HasPlayerCountStarThresholds(confirmedPlayers), Is.True);

            foreach (var recipe in course.recipes)
                AssertRecipeCanBeMade(course, recipe);
            var derived = course.GetStarThresholds(confirmedPlayers);
            AssertRoundStars(course, confirmedPlayers, new[] { derived.star1, derived.star2, derived.star3, derived.star4 });
        }

        [Test]
        public void SurfAliasesResolveToBeachKeys()
        {
            Assert.That(Oc2CourseData.NormalizeCourseKey("surf-1-1"), Is.EqualTo("beach-01"));
            Assert.That(Oc2CourseData.NormalizeCourseKey("surf-2-4"), Is.EqualTo("beach-08"));
            Assert.That(Oc2CourseData.NormalizeCourseKey("surf-3-4"), Is.EqualTo("beach-12"));
            Assert.That(Oc2CourseData.NormalizeCourseKey("surf-kevin-1"), Is.EqualTo("beach-13"));
            Assert.That(Oc2CourseData.GetCourse("surf-1-1").stageId, Is.EqualTo("beach-01"));
        }

        private static void AssertRecipeCanBeMade(KitchenCourseSpec course, CourseRecipeSpec recipe)
        {
            var engine = new Oc2RecipeEngine(course);
            KitchenItemData vessel = BuildServableItem(course, recipe);
            for (int draw = 0; draw < course.recipes.Sum(item => Math.Max(1, item.orderWeight)) + 3
                && !engine.ActiveOrders.Any(order => order.recipe == recipe); draw++)
            {
                engine.SpawnNextOrder();
            }
            Assert.That(engine.DeliverPlate(vessel.platedTokens).accepted, Is.True, recipe.recipeId);
        }

        /// <summary>
        /// Simulates the course's own process for one recipe and returns the
        /// item that would be carried to the pass: a plate, a filled cup, or a
        /// cooked skewer.
        /// </summary>
        private static KitchenItemData BuildServableItem(KitchenCourseSpec course, CourseRecipeSpec recipe)
        {
            // Smoothie (step 6-A): chopped fruit in real quantities goes into
            // the blender jug; the finished drink is served in a cup.
            if (recipe.requiredTokens.Any(token => token.EndsWith(BeachProcessRules.DrinkTokenSuffix, StringComparison.Ordinal)))
            {
                Assert.That(recipe.ingredientCounts, Is.Not.Null.And.Not.Empty, recipe.recipeId);
                Assert.That(course.stations.Any(s => s.kind == StationKind.Blender && s.startsWithBlenderJug), Is.True, recipe.recipeId);
                Assert.That(course.stations.Any(s => s.startsWithCup), Is.True, recipe.recipeId);
                var jug = KitchenItemData.CreateBlenderJug();
                foreach (var line in recipe.ingredientCounts)
                {
                    AssertCrate(course, line.ingredientId);
                    Assert.That(Oc2RecipeEngine.CanChop(line.ingredientId, IngredientPrepState.Whole), Is.True, line.ingredientId);
                    for (int n = 0; n < line.count; n++)
                        Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug,
                            KitchenItemData.CreateIngredient(line.ingredientId, IngredientPrepState.Chopped)), Is.True, recipe.recipeId);
                }
                Assert.That(BeachProcessRules.IsBlendReady(course, jug), Is.True, recipe.recipeId);
                Assert.That(BeachProcessRules.BlendedDrinkRecipe(course, jug), Is.SameAs(recipe));
                var cup = KitchenItemData.CreateCup();
                cup.platedTokens.Add(BeachProcessRules.DrinkToken(recipe));
                Assert.That(BeachProcessRules.IsServableVessel(cup), Is.True, recipe.recipeId);
                return cup;
            }

            // Kebab (step 6-B): chopped ingredients are threaded onto a
            // skewer and the BBQ cooks the whole skewer in place.
            if (BeachProcessRules.IsKebabRecipe(recipe))
            {
                Assert.That(course.stations.Any(s => s.kind == StationKind.SkewerStand), Is.True, recipe.recipeId);
                Assert.That(course.stations.Any(s => s.kind == StationKind.Barbecue), Is.True, recipe.recipeId);
                Assert.That(course.stations.Any(s => s.startsWithBellows), Is.True, recipe.recipeId);
                var skewer = KitchenItemData.CreateSkewer();
                foreach (string token in recipe.requiredTokens)
                {
                    string ingredient = token.Split(':')[0];
                    AssertCrate(course, ingredient);
                    Assert.That(Oc2RecipeEngine.CanChop(ingredient, IngredientPrepState.Whole), Is.True, token);
                    Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer,
                        KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Chopped)), Is.True, recipe.recipeId);
                }
                Assert.That(BeachProcessRules.IsSkewerRaw(skewer), Is.True, recipe.recipeId);
                BeachProcessRules.CookSkewerContents(skewer);
                Assert.That(BeachProcessRules.IsSkewerCooked(skewer), Is.True, recipe.recipeId);
                Assert.That(BeachProcessRules.IsServableVessel(skewer), Is.True, recipe.recipeId);
                return skewer;
            }

            var plate = KitchenItemData.CreatePlate();
            bool hasOvenBase = false;
            Assert.That(recipe.requiredTokens, Is.Not.Empty);
            foreach (string token in recipe.requiredTokens)
            {
                string[] fields = token.Split(':');
                Assert.That(fields, Has.Length.EqualTo(2), recipe.recipeId);
                string ingredient = fields[0];
                string state = fields[1];
                if (ingredient.StartsWith("dumpling_", StringComparison.Ordinal))
                {
                    string filling = ingredient.Substring("dumpling_".Length);
                    AssertCrate(course, filling);
                    AssertCrate(course, "flour");
                    Assert.That(course.stations.Any(s => s.kind == StationKind.Mixer && s.startsWithMixingBowl), Is.True);
                    Assert.That(course.stations.Any(s => s.kind == StationKind.Steamer && s.startsWithSteamerBasket), Is.True);
                    var bowl = KitchenItemData.CreateMixingBowl();
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient(filling, IngredientPrepState.Chopped)), Is.True);
                    Assert.That(Oc2RecipeEngine.MixedDoughIngredientId(bowl), Is.EqualTo(ingredient));
                    Assert.That(Oc2RecipeEngine.NeedsSteaming(ingredient, IngredientPrepState.Mixed), Is.True);
                    var engine0 = new Oc2RecipeEngine(course);
                    Assert.That(engine0.TryAddIngredientToPlate(plate,
                        KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Steamed)), Is.True, recipe.recipeId);
                    continue;
                }

                // Batter cakes and pancakes (shared step 4/6 batter rules):
                // flour + egg (+ one chopped extra) mix in the bowl; oven
                // batters bake loose and pan batters fry in the pan.
                string batterForToken = state == "cooked"
                    ? Oc2RecipeEngine.OvenBatterForResult(ingredient) ?? Oc2RecipeEngine.PanBatterForResult(ingredient)
                    : null;
                if (batterForToken != null)
                {
                    string batterId = batterForToken;
                    bool ovenCake = Oc2RecipeEngine.OvenBatterForResult(ingredient) != null;
                    Assert.That(course.stations.Any(s => s.kind == StationKind.Mixer && s.startsWithMixingBowl), Is.True, token);
                    if (ovenCake)
                        Assert.That(course.stations.Any(s => s.kind == StationKind.PizzaOven), Is.True, token);
                    else
                        Assert.That(course.stations.Any(s => s.kind == StationKind.StovePan && s.startsWithPan), Is.True, token);
                    AssertCrate(course, "flour");
                    AssertCrate(course, "egg");
                    var bowl = KitchenItemData.CreateMixingBowl();
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True, token);
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient("egg", IngredientPrepState.Whole)), Is.True, token);
                    string extra = batterId.Substring("batter".Length).TrimStart('_');
                    if (extra.Length > 0)
                    {
                        AssertCrate(course, extra);
                        Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                            KitchenItemData.CreateIngredient(extra, IngredientPrepState.Chopped)), Is.True, token);
                    }
                    Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo(batterId), token);
                    var engine1 = new Oc2RecipeEngine(course);
                    Assert.That(engine1.TryAddIngredientToPlate(plate,
                        KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Cooked)), Is.True, recipe.recipeId);
                    continue;
                }

                AssertCrate(course, ingredient);
                var engine = new Oc2RecipeEngine(course);
                switch (state)
                {
                    case "chopped":
                        Assert.That(Oc2RecipeEngine.CanChop(ingredient, IngredientPrepState.Whole), Is.True, token);
                        Assert.That(engine.TryAddIngredientToPlate(plate,
                            KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Chopped)), Is.True, recipe.recipeId);
                        break;
                    case "cooked":
                        bool panPath = Oc2RecipeEngine.NeedsPanCooking(ingredient, IngredientPrepState.Chopped);
                        bool potPath = Oc2RecipeEngine.NeedsPotCooking(ingredient, IngredientPrepState.Whole);
                        bool ovenPath = ingredient is "dough" or "flour";
                        Assert.That(panPath || potPath || ovenPath, Is.True, token);
                        if (panPath)
                            Assert.That(course.stations.Any(s => s.kind == StationKind.StovePan && s.startsWithPan), Is.True, token);
                        if (ovenPath)
                        {
                            // Oven bases plate raw and bake in the oven (World3 test flow):
                            // dough:whole / flour:whole convert to the :cooked token there.
                            Assert.That(course.stations.Any(s => s.kind == StationKind.PizzaOven), Is.True, token);
                            hasOvenBase = true;
                            Assert.That(engine.TryAddIngredientToPlate(plate,
                                KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Whole)), Is.True, recipe.recipeId);
                        }
                        else
                        {
                            Assert.That(engine.TryAddIngredientToPlate(plate,
                                KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Cooked)), Is.True, recipe.recipeId);
                        }
                        break;
                    case "prepared":
                        Assert.That(Oc2RecipeEngine.DefaultCrateState(ingredient), Is.EqualTo(IngredientPrepState.Prepared), token);
                        Assert.That(engine.TryAddIngredientToPlate(plate,
                            KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Prepared)), Is.True, recipe.recipeId);
                        break;
                    case "steamed":
                        Assert.That(ingredient, Is.EqualTo("fish"), token);
                        Assert.That(course.stations.Any(s => s.kind == StationKind.Steamer && s.startsWithSteamerBasket), Is.True);
                        Assert.That(engine.TryAddIngredientToPlate(plate,
                            KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Steamed)), Is.True, recipe.recipeId);
                        break;
                    default:
                        Assert.Fail($"Unsupported token state {token} in {recipe.recipeId}");
                        break;
                }
            }

            if (hasOvenBase)
            {
                var engine2 = new Oc2RecipeEngine(course);
                Assert.That(engine2.CanBakePlate(plate), Is.True, recipe.recipeId);
                for (int i = 0; i < plate.platedTokens.Count; i++)
                {
                    if (plate.platedTokens[i] == "dough:whole") plate.platedTokens[i] = "dough:cooked";
                    if (plate.platedTokens[i] == "flour:whole") plate.platedTokens[i] = "flour:cooked";
                }
                plate.platedTokens.Sort(StringComparer.Ordinal);
            }
            return plate;
        }

        private static void AssertCrate(KitchenCourseSpec course, string ingredient)
        {
            Assert.That(course.stations.Any(station => station.kind == StationKind.Crate
                && station.crateIngredient == ingredient), Is.True, $"Missing {ingredient} crate in {course.stageId}.");
        }

        private static void AssertRoundStars(KitchenCourseSpec course, int players, int[] thresholds)
        {
            var engine = new Oc2RecipeEngine(course);
            int maximum = thresholds.Max();
            for (int i = 0; i < 200 && engine.Score < maximum; i++)
            {
                Assert.That(engine.ComputeStars(players), Is.EqualTo(thresholds.Count(score => score > 0 && score <= engine.Score)));
                Assert.That(engine.DeliverPlate(engine.ActiveOrders[0].recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(engine.Score, Is.GreaterThanOrEqualTo(maximum));
            Assert.That(engine.ComputeStars(players), Is.EqualTo(thresholds.Count(score => score > 0)));
        }
    }
}
