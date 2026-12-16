using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Stage-agnostic checks for World 4 (story-4-1 .. 4-6): routing from world-map ids, reference star targets,
    /// station sanity, every recipe craftable from the stage's crates, and every station reachable from the
    /// chef spawns at the stage's rest pose (same chef radius / station footprint as ChefController).
    /// Gimmick-specific behaviour is covered by World4/Story4XGimmickTests.
    /// </summary>
    public sealed class World4CourseTests
    {
        private const float ChefRadius = 0.28f;
        private const float SampleStep = 0.10f;

        // stage, courseId, theme, seconds, stars (1/2/3/4) — star targets from refs/SOURCES.md loading cards
        private static readonly object[] Stages =
        {
            new object[] { 1, SwampWorldCourses.CourseId41, KitchenTheme.CityRoadSushi, 180f, new[] { 140, 180, 240, 620 } },
            new object[] { 2, SwampWorldCourses.CourseId42, KitchenTheme.SwampRafts, 240f, new[] { 240, 300, 400, 790 } },
            new object[] { 3, SwampWorldCourses.CourseId43, KitchenTheme.SwampCamp, 240f, new[] { 180, 220, 300, 600 } },
            new object[] { 4, SwampWorldCourses.CourseId44, KitchenTheme.SwampRiver, 210f, new[] { 220, 280, 380, 800 } },
            new object[] { 5, SwampWorldCourses.CourseId45, KitchenTheme.SushiCross, 240f, new[] { 200, 260, 360, 650 } },
            new object[] { 6, SwampWorldCourses.CourseId46, KitchenTheme.MineDiner, 210f, new[] { 180, 240, 320, 800 } },
        };

        [TestCaseSource(nameof(Stages))]
        public void StageRoutesFromWorldMapAndMatchesReferenceTargets(int stage, string courseId, KitchenTheme theme, float seconds, int[] stars)
        {
            string stageId = $"story-4-{stage}";
            var course = Oc2CourseData.GetCourse(stageId, $"World 4 · 4-{stage}");
            Assert.That(course.stageId, Is.EqualTo(stageId));
            Assert.That(course.courseId, Is.EqualTo(courseId));
            Assert.That(course.theme, Is.EqualTo(theme));
            Assert.That(course.titleKo, Does.StartWith($"World 4 · 4-{stage} · "));
            Assert.That(Oc2CourseData.GetCourse($"4-{stage}").courseId, Is.EqualTo(courseId));
            Assert.That(Oc2CourseData.GetCourse(courseId).courseId, Is.EqualTo(courseId));
            Assert.That(Oc2CourseData.NormalizeCourseKey(stageId), Is.EqualTo(stageId));

            Assert.That(course.roundDurationSeconds, Is.EqualTo(seconds));
            var reference = Oc2CourseData.GetReferenceCourse(stageId);
            Assert.That(new[] { reference.star1Threshold, reference.star2Threshold, reference.star3Threshold, reference.star4Threshold }, Is.EqualTo(stars));
            Assert.That(SwampWorldCourses.OpeningTip(courseId), Is.Not.Null.And.Not.Empty);
        }

        [TestCaseSource(nameof(Stages))]
        public void StationsAreSaneAndEveryRecipeIsCraftable(int stage, string courseId, KitchenTheme theme, float seconds, int[] stars)
        {
            var course = Oc2CourseData.GetCourse($"story-4-{stage}");
            Assert.That(course.stations.Select(s => s.stationId).Distinct().Count(), Is.EqualTo(course.stations.Length), "duplicate station ids");
            Assert.That(course.stations.All(s => s.stationId.StartsWith($"s4{stage}_", StringComparison.Ordinal)), Is.True, "station ids must use the s4N_ prefix");
            Assert.That(course.stations.Count(s => s.kind == StationKind.ServingPass), Is.GreaterThanOrEqualTo(1));
            Assert.That(course.stations.Count(s => s.kind == StationKind.PlateReturn), Is.EqualTo(1));
            Assert.That(course.stations.Any(s => s.startsWithPlate), Is.True);
            Assert.That(course.stations.Any(s => s.kind == StationKind.TrashBin), Is.True);
            Assert.That(course.autoCleanReturnedPlates || course.stations.Any(s => s.kind == StationKind.Sink), Is.True);
            Assert.That(course.recipes.Length, Is.GreaterThanOrEqualTo(2));
            foreach (var s in course.stations)
            {
                Assert.That(Mathf.Abs(s.position.x), Is.LessThanOrEqualTo(course.halfX), s.stationId);
                Assert.That(Mathf.Abs(s.position.z), Is.LessThanOrEqualTo(course.halfZ), s.stationId);
                if (s.kind == StationKind.Crate) Assert.That(s.crateIngredient, Is.Not.Null.And.Not.Empty, s.stationId);
            }
            // No two stations share a cell.
            for (int i = 0; i < course.stations.Length; i++)
            for (int j = i + 1; j < course.stations.Length; j++)
            {
                var a = course.stations[i].position;
                var b = course.stations[j].position;
                Assert.That(Vector2.Distance(new Vector2(a.x, a.z), new Vector2(b.x, b.z)), Is.GreaterThan(course.gridStep * 0.7f),
                    $"{course.stations[i].stationId} overlaps {course.stations[j].stationId}");
            }

            foreach (var recipe in course.recipes)
            {
                var engine = new Oc2RecipeEngine(course);
                var plate = KitchenItemData.CreatePlate();
                foreach (string token in recipe.requiredTokens)
                {
                    string[] parts = token.Split(':');
                    string ingredient = parts[0];
                    Assert.That(course.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == ingredient), Is.True, $"{recipe.recipeId}: no crate for {token}");
                    var prep = Enum.Parse<IngredientPrepState>(parts[1], true);
                    AssertPrepStationExists(course, ingredient, prep, recipe.recipeId);
                    Assert.That(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(ingredient, prep)), Is.True, token);
                }
                // Make sure the recipe is on the board before delivering.
                for (int guard = 0; guard < 12 && engine.ActiveOrders.All(o => o.recipe.recipeId != recipe.recipeId); guard++)
                {
                    engine.Tick(30f, out _, out _);
                }
                Assert.That(engine.DeliverPlate(plate.platedTokens).accepted, Is.True, recipe.recipeId);
            }
        }

        [TestCaseSource(nameof(Stages))]
        public void EveryStationIsReachableAtRestPose(int stage, string courseId, KitchenTheme theme, float seconds, int[] stars)
        {
            var course = Oc2CourseData.GetCourse($"story-4-{stage}");
            var reach = ReachableCells(course, course.chef1Spawn);
            var second = Cell(course.chef2Spawn);
            Assert.That(reach.Contains(second), Is.True, $"{courseId}: chef spawns are disconnected at rest pose");
            foreach (var station in course.stations)
            {
                var center = new Vector2(station.position.x, station.position.z);
                Assert.That(reach.Any(p => (new Vector2(p.x, p.y) * SampleStep - center).sqrMagnitude < 1.15f * 1.15f),
                    Is.True, $"{courseId}: station {station.stationId} is out of reach at rest pose");
            }
        }

        [Test]
        public void World4StagesAreLaunchableFromTheWorldMapData()
        {
            var json = Resources.Load<TextAsset>("Data/worldmap_connected");
            Assert.That(json, Is.Not.Null);
            for (int stage = 1; stage <= 6; stage++)
            {
                Assert.That(json.text.Contains($"\"id\":\"story-4-{stage}\""), Is.True, $"story-4-{stage} missing on world map");
                Assert.That(SwampWorldCourses.IsWorld4Theme(Oc2CourseData.GetCourse($"story-4-{stage}").theme), Is.True);
            }
        }

        private static void AssertPrepStationExists(KitchenCourseSpec course, string ingredient, IngredientPrepState prep, string recipeId)
        {
            bool Has(StationKind k) => course.stations.Any(s => s.kind == k);
            switch (prep)
            {
                case IngredientPrepState.Chopped:
                    Assert.That(Has(StationKind.ChoppingBoard), Is.True, $"{recipeId}: {ingredient} needs a board");
                    break;
                case IngredientPrepState.Cooked:
                    bool ok = (Oc2RecipeEngine.NeedsPotCooking(ingredient, IngredientPrepState.Whole) && Has(StationKind.StovePot))
                        || (Oc2RecipeEngine.NeedsPanCooking(ingredient, IngredientPrepState.Chopped) && Has(StationKind.StovePan) && Has(StationKind.ChoppingBoard))
                        || (Oc2RecipeEngine.NeedsFryerCooking(ingredient, IngredientPrepState.Chopped) && Has(StationKind.Fryer) && Has(StationKind.ChoppingBoard));
                    Assert.That(ok, Is.True, $"{recipeId}: no cooking route for {ingredient}");
                    break;
            }
        }

        private static Vector2Int Cell(Vector3 p) => new Vector2Int(Mathf.RoundToInt(p.x / SampleStep), Mathf.RoundToInt(p.z / SampleStep));

        private static HashSet<Vector2Int> ReachableCells(KitchenCourseSpec course, Vector3 spawn)
        {
            var start = Cell(spawn);
            Assert.That(IsOpen(course, start), Is.True, $"{course.courseId}: chef spawns inside an obstacle or off the floor");
            var visited = new HashSet<Vector2Int> { start };
            var pending = new Queue<Vector2Int>();
            pending.Enqueue(start);
            var offsets = new[] { Vector2Int.left, Vector2Int.right, Vector2Int.up, Vector2Int.down };
            while (pending.Count > 0)
            {
                var current = pending.Dequeue();
                foreach (var offset in offsets)
                {
                    var next = current + offset;
                    if (!visited.Contains(next) && IsOpen(course, next))
                    {
                        visited.Add(next);
                        pending.Enqueue(next);
                    }
                }
            }
            return visited;
        }

        private static bool IsOpen(KitchenCourseSpec course, Vector2Int cell)
        {
            float x = cell.x * SampleStep;
            float z = cell.y * SampleStep;
            if (Mathf.Abs(x) > course.halfX - ChefRadius || Mathf.Abs(z) > course.halfZ - ChefRadius) return false;
            if (!SwampWorldCourses.IsWalkableAtRest(course, x, z)) return false;
            foreach (var station in course.stations)
            {
                float dx = Mathf.Max(0f, Mathf.Abs(x - station.position.x) - course.gridStep * 0.44f);
                float dz = Mathf.Max(0f, Mathf.Abs(z - station.position.z) - course.gridStep * 0.44f);
                if (dx * dx + dz * dz < ChefRadius * ChefRadius) return false;
            }
            return true;
        }
    }
}
