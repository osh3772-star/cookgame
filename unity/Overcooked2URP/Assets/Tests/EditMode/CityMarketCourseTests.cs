using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    public sealed class CityMarketCourseTests
    {
        private const float ChefRadius = 0.28f;
        private const float SampleStep = 0.10f;

        [TestCase(1, "city_market_plaza")]
        [TestCase(2, "city_market_rooftop")]
        [TestCase(3, "city_market_warehouse")]
        [TestCase(4, "city_market_greenhouse")]
        [TestCase(5, "city_market_station")]
        [TestCase(6, "city_market_festival")]
        public void ArchivedCityMarketCourseRemainsPlayable(int stage, string courseId)
        {
            string stageId = $"city-market-3-{stage}";
            var course = Oc2CourseData.GetCourse(stageId, $"3-{stage}");
            Assert.That(course.stageId, Is.EqualTo(stageId));
            Assert.That(course.courseId, Is.EqualTo(courseId));
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.CityMarket));
            Assert.That(Oc2CourseData.GetCourse(courseId).courseId, Is.EqualTo(courseId));
            Assert.That(course.stations.Select(s => s.stationId).Distinct().Count(), Is.EqualTo(course.stations.Length));
            Assert.That(course.stations.Count(s => s.kind == StationKind.ServingPass), Is.EqualTo(1));
            Assert.That(course.stations.Count(s => s.kind == StationKind.PlateReturn), Is.EqualTo(1));
            Assert.That(course.stations.Any(s => s.startsWithPlate), Is.True);
            Assert.That(course.autoCleanReturnedPlates || course.stations.Any(s => s.kind == StationKind.Sink), Is.True);

            // Check both docks and the middle of the shuttle route against the same station clearance as the chef controller.
            var route = course.cityShuttle;
            if (route == null)
            {
                AssertReachability(course);
            }
            else
            {
                var shuttle = course.stations.Single(s => s.stationId == route.stationId);
                float start = shuttle.position.x;
                foreach (float x in new[] { start, (start + route.destinationX) * 0.5f, route.destinationX })
                {
                    shuttle.position.x = x;
                    AssertReachability(course);
                }
            }

            foreach (var recipe in course.recipes)
            {
                var engine = new Oc2RecipeEngine(course);
                var order = engine.ActiveOrders.First(o => o.recipe.recipeId == recipe.recipeId);
                var plate = KitchenItemData.CreatePlate();
                foreach (string token in order.recipe.requiredTokens)
                {
                    string[] parts = token.Split(':');
                    string ingredient = parts[0];
                    Assert.That(course.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == ingredient), Is.True, token);
                    var prep = Enum.Parse<IngredientPrepState>(parts[1], true);
                    Assert.That(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(ingredient, prep)), Is.True, token);
                }
                Assert.That(engine.DeliverPlate(plate.platedTokens).accepted, Is.True, recipe.recipeId);
            }
        }

        private static void AssertReachability(KitchenCourseSpec course)
        {
            var first = ReachableCells(course, course.chef1Spawn);
            var secondSpawn = new Vector2Int(
                Mathf.RoundToInt(course.chef2Spawn.x / SampleStep), Mathf.RoundToInt(course.chef2Spawn.z / SampleStep));
            Assert.That(first.Contains(secondSpawn), Is.True, $"{course.courseId} starting positions are disconnected");

            foreach (var station in course.stations)
            {
                var center = new Vector2(station.position.x, station.position.z);
                Assert.That(first.Any(p => (new Vector2(p.x, p.y) * SampleStep - center).sqrMagnitude < 1.15f * 1.15f),
                    Is.True, $"{course.courseId} station {station.stationId} is out of reach");
            }
        }

        private static HashSet<Vector2Int> ReachableCells(KitchenCourseSpec course, Vector3 spawn)
        {
            var start = new Vector2Int(Mathf.RoundToInt(spawn.x / SampleStep), Mathf.RoundToInt(spawn.z / SampleStep));
            Assert.That(IsOpen(course, start), Is.True, $"{course.courseId} chef spawns inside an obstacle");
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
            if (Mathf.Abs(x) > course.halfX - ChefRadius || Mathf.Abs(z) > course.halfZ - ChefRadius)
                return false;

            foreach (var station in course.stations)
            {
                if (OverlapsBox(x, z, station.position, course.gridStep * 0.44f))
                    return false;
            }
            if (course.planterPositions != null)
            {
                foreach (var planter in course.planterPositions)
                {
                    if (OverlapsBox(x, z, planter, 0.24f))
                        return false;
                }
            }
            return true;
        }

        private static bool OverlapsBox(float x, float z, Vector3 box, float halfExtent)
        {
            float dx = Mathf.Max(0f, Mathf.Abs(x - box.x) - halfExtent);
            float dz = Mathf.Max(0f, Mathf.Abs(z - box.z) - halfExtent);
            return dx * dx + dz * dz < ChefRadius * ChefRadius;
        }
    }
}
