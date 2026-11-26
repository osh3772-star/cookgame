using System.Linq;
using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 2 course-data expectations: tutorial trio salad, the
    /// 1-1 sashimi-only scope, the 1-6 phase-2 sushi station set, and the
    /// 1-4 floor belts the item-carry change relies on.
    /// </summary>
    public sealed class World1Step2CourseTests
    {
        [Test]
        public void TutorialEndsOnTrioSaladWithCucumberCrate()
        {
            var spec = Oc2CourseData.GetCourse("tutorial");
            var trio = spec.recipes.FirstOrDefault(r => r.recipeId == "salad_trio");
            Assert.IsNotNull(trio, "The tutorial guide needs the trio salad as its final order.");
            Assert.AreEqual(
                new[] { "lettuce:chopped", "tomato:chopped", "cucumber:chopped" },
                trio.requiredTokens);
            Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == "cucumber"),
                "The trio salad needs a cucumber crate in the tutorial kitchen.");
        }

        [Test]
        public void Story11StationsHaveNoRiceScopeLeft()
        {
            var spec = Oc2CourseData.GetCourse("story-1-1");
            Assert.IsFalse(spec.stations.Any(s => s.stationId.Contains("stove")),
                "1-1 must not keep the removed rice pots.");
            Assert.IsFalse(spec.stations.Any(s => s.stationId.Contains("rice") || s.stationId.Contains("nori")),
                "1-1 must not keep the removed rice/nori crates.");
            Assert.IsTrue(spec.stations.Any(s => s.crateIngredient == "fish"));
            Assert.IsTrue(spec.stations.Any(s => s.crateIngredient == "shrimp"));
        }

        [Test]
        public void Story16CarriesPhase2SushiRestaurantSet()
        {
            var spec = Oc2CourseData.GetCourse("story-1-6");
            Assert.IsTrue(spec.recipes.Any(r => r.recipeId == "sushi_fish"));
            Assert.IsTrue(spec.recipes.Any(r => r.recipeId == "sushi_shrimp"));

            var phase2 = spec.stations.Where(s => s.stationId.StartsWith("bal2_")).ToArray();
            Assert.GreaterOrEqual(phase2.Length, 12, "The phase-2 restaurant needs its own station set.");
            Assert.AreEqual(2, phase2.Count(s => s.kind == StationKind.StovePot && s.startsWithPot),
                "Phase 2 needs two rice pots.");
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "rice"));
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "nori"));
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "fish"));
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "shrimp"));
            // Leftover salad tickets stay servable after the crash.
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "lettuce"));
            Assert.IsTrue(phase2.Any(s => s.crateIngredient == "cucumber"));

            // Serving pass and plate return are shared between the phases.
            Assert.AreEqual(1, spec.stations.Count(s => s.kind == StationKind.ServingPass));
            Assert.AreEqual(1, spec.stations.Count(s => s.kind == StationKind.PlateReturn));
        }

        [Test]
        public void Story14FloorBeltsAreBidirectional()
        {
            var spec = Oc2CourseData.GetCourse("story-1-4");
            Assert.IsNotNull(spec.floorBelts);
            Assert.AreEqual(2, spec.floorBelts.Length);
            Assert.IsTrue(spec.floorBelts.Any(b => b.velocity.x > 0.8f));
            Assert.IsTrue(spec.floorBelts.Any(b => b.velocity.x < -0.8f));
        }

        [Test]
        public void World1ProgressionGateCoversExactlyTheFourRigStages()
        {
            Assert.IsTrue(World1Progression.IsWorld1Stage("tutorial"));
            Assert.IsTrue(World1Progression.IsWorld1Stage("story-1-2"));
            Assert.IsTrue(World1Progression.IsWorld1Stage("story-1-3"));
            Assert.IsTrue(World1Progression.IsWorld1Stage("story-1-6"));
            Assert.IsFalse(World1Progression.IsWorld1Stage("story-1-1"));
            Assert.IsFalse(World1Progression.IsWorld1Stage("story-1-4"));
            Assert.IsFalse(World1Progression.IsWorld1Stage("story-1-5"));
        }
    }
}
