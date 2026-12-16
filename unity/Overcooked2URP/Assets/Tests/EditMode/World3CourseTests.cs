using System;
using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    public sealed class World3CourseTests
    {
        [TestCase(1, 240, 340, 460, 830, StationKind.PizzaOven)]
        [TestCase(2, 160, 240, 320, 750, StationKind.StovePan)]
        [TestCase(3, 200, 280, 380, 660, StationKind.PizzaOven)]
        [TestCase(4, 160, 240, 300, 600, StationKind.StovePan)]
        [TestCase(5, 140, 180, 240, 830, StationKind.Fryer)]
        [TestCase(6, 240, 300, 400, 1050, StationKind.StovePot)]
        public void WorldMapCourseUsesItsNewRecipeAndScoreThresholds(
            int stage, int oneStar, int twoStars, int threeStars, int fourStars, StationKind cookware)
        {
            var course = Oc2CourseData.GetCourse($"story-3-{stage}");
            Assert.That(course.theme, Is.Not.EqualTo(KitchenTheme.CityMarket));
            Assert.That(Oc2CourseData.GetCourse($"3-{stage}").courseId, Is.EqualTo(course.courseId));
            var reference = Oc2CourseData.GetReferenceCourse($"story-3-{stage}");
            Assert.That(new[] { reference.star1Threshold, reference.star2Threshold, reference.star3Threshold, reference.star4Threshold },
                Is.EqualTo(new[] { oneStar, twoStars, threeStars, fourStars }));
            Assert.That(course.stations.Select(s => s.stationId).Distinct().Count(), Is.EqualTo(course.stations.Length));
            Assert.That(course.stations.Any(s => s.kind == cookware), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.ServingPass), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.PlateReturn), Is.True);
            Assert.That(course.stations.Any(s => s.startsWithPlate), Is.True);

            foreach (var recipe in course.recipes)
            {
                var engine = new Oc2RecipeEngine(course);
                var plate = KitchenItemData.CreatePlate();
                foreach (var token in recipe.requiredTokens)
                {
                    var parts = (token == "dough:cooked" ? "dough:whole" : token).Split(':');
                    Assert.That(course.stations.Any(station => station.kind == StationKind.Crate && station.crateIngredient == parts[0]),
                        Is.True, $"{recipe.recipeId} missing {parts[0]} crate");
                    var prep = Enum.Parse<IngredientPrepState>(parts[1], ignoreCase: true);
                    Assert.That(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(parts[0], prep)),
                        Is.True, $"{recipe.recipeId} rejected {token}");
                }

                if (cookware == StationKind.PizzaOven)
                {
                    Assert.That(engine.CanBakePizza(plate), Is.True, recipe.recipeId);
                    int rawBase = plate.platedTokens.IndexOf("dough:whole");
                    Assert.That(rawBase, Is.GreaterThanOrEqualTo(0));
                    plate.platedTokens[rawBase] = "dough:cooked";
                }

                while (!engine.ActiveOrders.Any(ticket => ticket.recipe == recipe))
                    engine.SpawnNextOrder();
                Assert.That(engine.DeliverPlate(plate.platedTokens).accepted, Is.True, recipe.recipeId);
            }

            // The streak target comes from the derived solo set that gameplay uses
            // (Oc2StarTargets), not from the captured reference set above.
            var streak = new Oc2RecipeEngine(course);
            int derivedFour = course.GetStarThresholds(1).star4;
            Assert.That(derivedFour, Is.GreaterThan(0));
            for (int i = 0; i < 200 && streak.Score < derivedFour; i++)
            {
                Assert.That(streak.ComputeStars(), Is.LessThan(4));
                var first = streak.ActiveOrders[0];
                Assert.That(streak.DeliverPlate(first.recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(streak.ComputeStars(), Is.EqualTo(4));
        }
    }
}
