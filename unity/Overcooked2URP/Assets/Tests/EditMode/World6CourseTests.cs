using System;
using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    public sealed class World6CourseTests
    {
        [TestCase(1, 420, 520, 700, 0, "cake_honey:cooked", StationKind.Mixer, 240f)]
        [TestCase(2, 180, 220, 300, 650, "pancake:cooked", StationKind.Mixer, 210f)]
        [TestCase(3, 280, 360, 520, 850, "pancake:cooked", StationKind.Mixer, 240f)]
        [TestCase(4, 140, 180, 260, 600, "dough:cooked", StationKind.PizzaOven, 240f)]
        [TestCase(5, 180, 220, 300, 480, "burger_bun:prepared", StationKind.StovePan, 240f)]
        [TestCase(6, 500, 1000, 1500, 1900, "flour:cooked", StationKind.PizzaOven, 1500f)]
        public void WorldMapCoursesExposeCraftableMenusAndScoreTargets(
            int stage, int first, int second, int third, int fourth, string menuToken, StationKind cookware, float expectedDuration)
        {
            string stageId = $"story-6-{stage}";
            var course = Oc2CourseData.GetCourse(stageId);
            Assert.That(course.courseId, Is.EqualTo($"world6-{stage}"));
            Assert.That(course.roundDurationSeconds, Is.EqualTo(expectedDuration));
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.World6));
            Assert.That(Oc2CourseData.GetCourse($"6-{stage}").courseId, Is.EqualTo(course.courseId));
            Assert.That(Oc2CourseData.NormalizeCourseKey(course.courseId), Is.EqualTo(stageId));
            var reference = Oc2CourseData.GetReferenceCourse(stageId);
            Assert.That(new[] { reference.star1Threshold, reference.star2Threshold, reference.star3Threshold, reference.star4Threshold },
                Is.EqualTo(new[] { first, second, third, fourth }));
            Assert.That(course.stations.Select(s => s.stationId).Distinct().Count(), Is.EqualTo(course.stations.Length));
            Assert.That(course.stations.Any(s => s.kind == cookware), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.ServingPass), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.PlateReturn), Is.True);
            Assert.That(course.stations.Any(s => s.startsWithPlate), Is.True);
            Assert.That(course.recipes, Is.Not.Empty);
            Assert.That(course.recipes.Any(r => r.requiredTokens.Contains(menuToken)), Is.True);

            foreach (var recipe in course.recipes)
            {
                var engine = new Oc2RecipeEngine(course);
                var plate = KitchenItemData.CreatePlate();
                foreach (var token in recipe.requiredTokens)
                {
                    string[] parts = (token is "flour:cooked" or "dough:cooked" ? token.Replace(":cooked", ":whole") : token).Split(':');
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

                if (plate.platedTokens.Contains("flour:whole") || plate.platedTokens.Contains("dough:whole"))
                {
                    Assert.That(engine.CanBakePlate(plate), Is.True);
                    int index = plate.platedTokens.FindIndex(token => token is "flour:whole" or "dough:whole");
                    plate.platedTokens[index] = plate.platedTokens[index].Replace(":whole", ":cooked");
                }

                for (int i = 0; i < course.recipes.Length && !engine.ActiveOrders.Any(o => o.recipe == recipe); i++)
                    engine.SpawnNextOrder();

                Assert.That(engine.DeliverPlate(plate.platedTokens).accepted, Is.True, recipe.recipeId);
            }

            var streak = new Oc2RecipeEngine(course);
            // ComputeStars() rates the solo (1-player) table, so the streak
            // target must come from that same table: 6-2 documents a solo set
            // (160/200/280/600) below the headline thresholds asserted above
            // (180/220/300/650), and bounding the loop by the headline star 4
            // (650) would trip the star cap as soon as the score passes the
            // solo star 4 (600). The other stages' solo sets equal their
            // headline sets, so their bounds are unchanged.
            var solo = course.GetStarThresholds(1);
            int highestTarget = solo.star4 > 0 ? solo.star4 : solo.star3;
            int highestStars = solo.star4 > 0 ? 4 : 3;
            for (int i = 0; i < 200 && streak.Score < highestTarget; i++)
            {
                Assert.That(streak.ComputeStars(), Is.LessThan(highestStars));
                Assert.That(streak.DeliverPlate(streak.ActiveOrders[0].recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(streak.ComputeStars(), Is.EqualTo(highestStars));
        }
    }
}
