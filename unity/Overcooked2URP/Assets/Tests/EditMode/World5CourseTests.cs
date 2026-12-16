using System;
using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    public sealed class World5CourseTests
    {
        [TestCase(1, 240, 300, 420, 700, "rice:cooked", StationKind.StovePot)]
        [TestCase(2, 180, 220, 300, 580, "burger_bun:prepared", StationKind.StovePan)]
        [TestCase(3, 120, 140, 200, 680, "tortilla:prepared", StationKind.StovePot)]
        [TestCase(4, 160, 200, 280, 1150, "pancake:cooked", StationKind.Mixer)]
        [TestCase(5, 160, 200, 280, 650, "pasta:cooked", StationKind.StovePot)]
        [TestCase(6, 280, 360, 480, 950, "pasta:cooked", StationKind.StovePot)]
        public void WorldMapCoursesExposeCraftableMenusAndScoreTargets(
            int stage, int first, int second, int third, int fourth, string menuToken, StationKind cookware)
        {
            string stageId = $"story-5-{stage}";
            var course = Oc2CourseData.GetCourse(stageId);
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.World5));
            Assert.That(Oc2CourseData.GetCourse($"5-{stage}").courseId, Is.EqualTo(course.courseId));
            Assert.That(Oc2CourseData.NormalizeCourseKey(course.courseId), Is.EqualTo(stageId));
            var reference = Oc2CourseData.GetReferenceCourse(stageId);
            Assert.That(new[] { reference.star1Threshold, reference.star2Threshold, reference.star3Threshold, reference.star4Threshold },
                Is.EqualTo(new[] { first, second, third, fourth }));
            Assert.That(course.stations.Select(s => s.stationId).Distinct().Count(), Is.EqualTo(course.stations.Length));
            Assert.That(course.stations.Any(s => s.kind == cookware), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.ServingPass), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.PlateReturn), Is.True);
            Assert.That(course.stations.Any(s => s.startsWithPlate), Is.True);
            Assert.That(course.recipes.Any(r => r.requiredTokens.Contains(menuToken)), Is.True);

            foreach (var recipe in course.recipes)
            {
                var engine = new Oc2RecipeEngine(course);
                var plate = KitchenItemData.CreatePlate();
                foreach (var token in recipe.requiredTokens)
                {
                    string[] parts = (token == "flour:cooked" ? "flour:whole" : token).Split(':');
                    // Batter results (pancakes / cakes) come out of the mixing
                    // bowl, not a crate — the course needs a mixer instead.
                    if (parts[0] is "pancake" or "pancake_chocolate" or "cake_chocolate" or "cake_honey" or "cake_carrot")
                    {
                        Assert.That(course.stations.Any(s => s.kind == StationKind.Mixer),
                            Is.True, $"{recipe.recipeId} needs a mixing station.");
                    }
                    else
                    {
                        Assert.That(course.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == parts[0]),
                            Is.True, $"{recipe.recipeId} needs a {parts[0]} crate.");
                    }
                    var prep = Enum.Parse<IngredientPrepState>(parts[1], ignoreCase: true);
                    Assert.That(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(parts[0], prep)),
                        Is.True, $"{recipe.recipeId} rejected {token}.");
                }

                if (plate.platedTokens.Contains("flour:whole"))
                {
                    Assert.That(engine.CanBakePlate(plate), Is.True);
                    plate.platedTokens[plate.platedTokens.IndexOf("flour:whole")] = "flour:cooked";
                }

                for (int i = 0; i < course.recipes.Length && !engine.ActiveOrders.Any(o => o.recipe == recipe); i++)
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
                Assert.That(streak.DeliverPlate(streak.ActiveOrders[0].recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(streak.ComputeStars(), Is.EqualTo(4));
        }
    }
}
