using System;
using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    public sealed class KevinCourseTests
    {
        [TestCase(1, 240f, 1, 300, 380, 520, 920, 2, 2)]
        [TestCase(2, 210f, 2, 380, 480, 640, 0, 2, 2)]
        [TestCase(3, 280f, 1, 500, 1000, 1200, 0, 2, 3)]
        [TestCase(4, 240f, 2, 340, 420, 580, 960, 2, 4)]
        [TestCase(5, 240f, 1, 180, 240, 320, 620, 2, 2)]
        [TestCase(6, 240f, 2, 280, 360, 480, 900, 2, 2)]
        [TestCase(7, 270f, 1, 240, 300, 420, 800, 2, 2)]
        [TestCase(8, 240f, 1, 180, 220, 300, 700, 4, 5)]
        public void CourseUsesNativeLayoutCraftableMenusAndConfiguredScores(
            int number, float duration, int confirmedPlayers, int one, int two, int three, int four,
            int minMixers, int minSteamers)
        {
            string key = $"kevin-{number}";
            var course = Oc2CourseData.GetCourse(key);
            var reference = Oc2CourseData.GetReferenceCourse(key);
            Assert.That(Oc2CourseData.NormalizeCourseKey(key), Is.EqualTo(key));
            Assert.That(Oc2CourseData.GetCourse($"K{number}").stageId, Is.EqualTo(key));
            Assert.That(course.stageId, Is.EqualTo(key));
            Assert.That(course.courseId, Is.EqualTo(key));
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.Kevin));
            Assert.That(course.roundDurationSeconds, Is.EqualTo(duration));
            Assert.That(course.stations.Select(station => station.stationId), Is.Unique);
            Assert.That(course.stations.All(station => Math.Abs(station.position.x) <= course.halfX
                && Math.Abs(station.position.z) <= course.halfZ), Is.True);
            Assert.That(course.stations.Count(station => station.kind == StationKind.Mixer && station.startsWithMixingBowl),
                Is.GreaterThanOrEqualTo(minMixers));
            Assert.That(course.stations.Count(station => station.kind == StationKind.Steamer && station.startsWithSteamerBasket),
                Is.GreaterThanOrEqualTo(minSteamers));
            Assert.That(course.stations.Any(station => station.kind == StationKind.ChoppingBoard), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.ServingPass), Is.True);
            Assert.That(course.stations.Any(station => station.kind == StationKind.PlateReturn), Is.True);
            Assert.That(course.stations.Any(station => station.startsWithPlate), Is.True);
            Assert.That(course.recipes, Is.Not.Empty);
            // Reference R2.11: fish + flour is a rejected combination, so no Kevin
            // course may offer a fish dumpling (steamed fish itself stays on the menu).
            Assert.That(course.recipes.Select(recipe => recipe.recipeId), Does.Not.Contain("dumpling_fish"));
            if (number == 1)
            {
                Assert.That(course.stations.Count(station => station.stationId.StartsWith("pass_", StringComparison.Ordinal)
                    && station.startsWithPlate), Is.EqualTo(4));
                Assert.That(course.stations.Single(station => station.stationId == "pass_trash").kind, Is.EqualTo(StationKind.TrashBin));
            }
            if (number == 2)
            {
                Assert.That(course.recipes.SelectMany(recipe => recipe.requiredTokens), Does.Contain("fish:steamed")
                    .And.Contain("dumpling_beef:steamed").And.Contain("dumpling_carrot:steamed").And.Contain("dumpling_shrimp:steamed"));
            }
            if (number == 3)
            {
                Assert.That(reference.GetStarThresholds(2), Is.EqualTo((150, 350, 550, 850)));
                Assert.That(reference.HasPlayerCountStarThresholds(2), Is.True);
            }

            foreach (var recipe in course.recipes)
                AssertRecipeCanBeMade(course, recipe);

            // Captured reference sets stay in the builder; gameplay uses the
            // derived 1P/2P sets from Oc2StarTargets.
            var expected = (one, two, three, four);
            Assert.That(reference.GetStarThresholds(confirmedPlayers == 0 ? 1 : confirmedPlayers), Is.EqualTo(expected));
            if (confirmedPlayers > 0)
                Assert.That(reference.HasPlayerCountStarThresholds(confirmedPlayers), Is.True);
            else
                Assert.That(reference.starThresholdsByPlayerCount, Is.Null.Or.Empty);
            int players = confirmedPlayers == 0 ? 1 : confirmedPlayers;
            var derived = course.GetStarThresholds(players);
            AssertRoundStars(course, players, new[] { derived.star1, derived.star2, derived.star3, derived.star4 });
        }

        [Test]
        public void Kevin6KeepsSoloFallbackAndFloorBeltLoop()
        {
            var course = Oc2CourseData.GetCourse("kevin-6");
            var reference = Oc2CourseData.GetReferenceCourse("kevin-6");
            Assert.That(reference.GetStarThresholds(1), Is.EqualTo((160, 220, 320, 600)));
            Assert.That(reference.HasPlayerCountStarThresholds(1), Is.False);
            Assert.That(reference.GetStarThresholds(2), Is.EqualTo((280, 360, 480, 900)));
            Assert.That(course.floorBelts, Is.Not.Null.And.Length.EqualTo(4));
            Assert.That(Oc2CourseData.EvaluateBeltVelocityAt(course, 0f, -2.56f),
                Is.EqualTo(new UnityEngine.Vector2(0.85f, 0f)));
            Assert.That(Oc2CourseData.EvaluateBeltVelocityAt(course, 0.05f, 0f),
                Is.EqualTo(new UnityEngine.Vector2(0f, 0.85f)));
            Assert.That(Oc2CourseData.EvaluateBeltVelocityAt(course, -2.6f, 0.9f),
                Is.EqualTo(new UnityEngine.Vector2(0f, -0.85f)));
            Assert.That(Oc2CourseData.EvaluateBeltVelocityAt(course, -4.5f, 0.9f),
                Is.EqualTo(UnityEngine.Vector2.zero));
        }

        private static void AssertRecipeCanBeMade(KitchenCourseSpec course, CourseRecipeSpec recipe)
        {
            var engine = new Oc2RecipeEngine(course);
            var plate = KitchenItemData.CreatePlate();
            Assert.That(recipe.requiredTokens, Is.Not.Empty);
            foreach (string token in recipe.requiredTokens)
            {
                string[] fields = token.Split(':');
                Assert.That(fields, Has.Length.EqualTo(2));
                Assert.That(fields[1], Is.EqualTo("steamed"), recipe.recipeId);
                string ingredient = fields[0];
                if (ingredient.StartsWith("dumpling_", StringComparison.Ordinal))
                {
                    string filling = ingredient.Substring("dumpling_".Length);
                    AssertCrate(course, filling);
                    AssertCrate(course, "flour");
                    var bowl = KitchenItemData.CreateMixingBowl();
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
                    Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                        KitchenItemData.CreateIngredient(filling, IngredientPrepState.Chopped)), Is.True);
                    Assert.That(Oc2RecipeEngine.MixedDoughIngredientId(bowl), Is.EqualTo(ingredient));
                    Assert.That(Oc2RecipeEngine.NeedsSteaming(ingredient, IngredientPrepState.Mixed), Is.True);
                }
                else
                {
                    Assert.That(ingredient, Is.EqualTo("fish"));
                    AssertCrate(course, ingredient);
                    Assert.That(Oc2RecipeEngine.NeedsSteaming(ingredient, IngredientPrepState.Chopped), Is.True);
                }

                Assert.That(engine.TryAddIngredientToPlate(plate,
                    KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Steamed)), Is.True, recipe.recipeId);
            }

            for (int draw = 0; draw < course.recipes.Sum(item => Math.Max(1, item.orderWeight)) + 3
                && !engine.ActiveOrders.Any(order => order.recipe == recipe); draw++)
            {
                engine.SpawnNextOrder();
            }
            Assert.That(engine.DeliverPlate(plate.platedTokens).accepted, Is.True, recipe.recipeId);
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
