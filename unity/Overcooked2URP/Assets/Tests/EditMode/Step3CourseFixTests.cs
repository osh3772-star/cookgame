using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 3: the five missing orders (3-3 pepperoni pizza, 3-4 lettuce+tomato
    /// burger, 4-3 plain burger, 4-5 cucumber maki, 4-6 mushroom burrito), the World 3
    /// route changes (3-1 sliders, 3-2 bridge switching, 3-3 alternating split, 3-4
    /// canal, 3-5 raft serving) and the World 4 gimmick fixes (4-3 belt reversal,
    /// 4-4 per-bridge wind).
    /// </summary>
    public sealed class Step3CourseFixTests
    {
        private static KitchenCourseSpec Course(string stageId) => Oc2CourseData.GetCourse(stageId);

        private static bool HasRecipe(KitchenCourseSpec course, string recipeId) =>
            course.recipes.Any(r => r.recipeId == recipeId);

        private static bool HasCrate(KitchenCourseSpec course, string ingredient) =>
            course.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == ingredient);

        // ------------------------------------------------------------------ missing orders

        [Test]
        public void PepperoniIsAChoppableIngredientWithLabelAndCrateOnlyIn33()
        {
            Assert.That(Oc2RecipeEngine.CanChop("pepperoni", IngredientPrepState.Whole), Is.True);
            Assert.That(Oc2RecipeEngine.CanChop("pepperoni", IngredientPrepState.Chopped), Is.False);
            Assert.That(Oc2CourseData.IngredientLabelsKo["pepperoni"], Is.EqualTo("페퍼로니"));

            var c33 = Course("story-3-3");
            Assert.That(HasRecipe(c33, "pizza_pepperoni"), Is.True);
            Assert.That(HasCrate(c33, "pepperoni"), Is.True);
            // The shared pizza menu must not leak pepperoni into 3-1 (no crate there).
            Assert.That(HasRecipe(Course("story-3-1"), "pizza_pepperoni"), Is.False);
        }

        [Test]
        public void TomatoLettuceBurgerOnlyIn34()
        {
            var c34 = Course("story-3-4");
            Assert.That(HasRecipe(c34, "burger_tomato_lettuce"), Is.True);
            Assert.That(HasCrate(c34, "tomato"), Is.True);
            // 3-2 shares the base burger menu but has no tomato crate.
            Assert.That(HasRecipe(Course("story-3-2"), "burger_tomato_lettuce"), Is.False);
        }

        [Test]
        public void MissingWorld4OrdersAreConnected()
        {
            Assert.That(HasRecipe(Course("story-4-3"), "s43_basic_burger"), Is.True);

            var c45 = Course("story-4-5");
            Assert.That(HasRecipe(c45, "s45_maki_cucumber"), Is.True);
            Assert.That(HasCrate(c45, "cucumber"), Is.True);

            var c46 = Course("story-4-6");
            Assert.That(HasRecipe(c46, "s46_burrito_mushroom"), Is.True);
            Assert.That(HasCrate(c46, "mushroom"), Is.True, "the mushroom crate rides the supply train");
            Assert.That(Story46Geometry.SupplyIngredients, Contains.Item("mushroom"));
            Assert.That(Story46Geometry.SupplyIngredients.Length, Is.EqualTo(Story46Geometry.SupplyRestZ.Length));
        }

        // ------------------------------------------------------------------ world 3 routes

        [Test]
        public void DiningRoomPlateCountersSlide()
        {
            var spec = Course("story-3-1").world3Castle;
            Assert.That(spec.slidingStations, Contains.Item("plate_west"));
            Assert.That(spec.slidingStations, Contains.Item("plate_east"));
            Assert.That(spec.slideOffset.x, Is.EqualTo(1.88f).Within(1e-4f));
        }

        [Test]
        public void SlidingCountersAlternateTheSplitDirection()
        {
            var spec = Course("story-3-3").world3Castle;
            Assert.That(spec.slideOffset.x, Is.EqualTo(3.5f).Within(1e-4f));
            Assert.That(spec.slideOffsetAlternate.z, Is.EqualTo(1.55f).Within(1e-4f));
        }

        [Test]
        public void BridgeSwitchingMatchesTheCaptures()
        {
            // Start frame: centre island linked to the WEST island (area 4).
            Assert.That(World3CastleSpec.ActiveBridgeIndex(0f, 30f), Is.EqualTo(4));
            Assert.That(World3CastleSpec.ActiveBridgeIndex(29.9f, 30f), Is.EqualTo(4));
            // Mid capture (~112 s in): linked to the EAST island (area 3).
            Assert.That(World3CastleSpec.ActiveBridgeIndex(30f, 30f), Is.EqualTo(3));
            Assert.That(World3CastleSpec.ActiveBridgeIndex(112f, 30f), Is.EqualTo(3));
            Assert.That(World3CastleSpec.ActiveBridgeIndex(60f, 30f), Is.EqualTo(4));

            var spec = Course("story-3-2").world3Castle;
            Assert.That(spec.switchingBridges, Is.True);
            Assert.That(spec.bridgeSwitchSeconds, Is.EqualTo(30f).Within(1e-4f));
        }

        [Test]
        public void HatchCourtHasNoFixedNorthBypass()
        {
            var areas = Course("story-3-4").world3Castle.walkableAreas;
            Assert.That(areas.Length, Is.EqualTo(3));
            // The rear strip is only the hatch pocket now.
            Assert.That(areas[2].xMin, Is.EqualTo(-2.45f).Within(1e-4f));
            Assert.That(areas[2].xMax, Is.EqualTo(2.45f).Within(1e-4f));
            Assert.That(areas[2].yMin, Is.EqualTo(2.86f).Within(1e-4f));
            // The canal between the banks (crossed by portal) is not floor any more,
            // while both banks and the hatch pocket are.
            Assert.That(areas.Any(a => a.Contains(new Vector2(0f, 0.5f))), Is.False, "canal centre");
            Assert.That(areas.Any(a => a.Contains(new Vector2(-3f, 0f))), Is.True, "west bank");
            Assert.That(areas.Any(a => a.Contains(new Vector2(3f, 0f))), Is.True, "east bank");
            Assert.That(areas.Any(a => a.Contains(new Vector2(0f, 3.1f))), Is.True, "hatch pocket");
            Assert.That(areas.Any(a => a.Contains(new Vector2(-1.55f, 3.1f))), Is.True, "portal landing");
        }

        [Test]
        public void RaftServingRidesThePrepRaft()
        {
            var c35 = Course("story-3-5");
            var prep = c35.stations.First(s => s.stationId == "s35_prep_n");
            Assert.That(prep.kind, Is.EqualTo(StationKind.ServingPass));
            Assert.That(prep.position.x, Is.LessThan(0f), "serving is on the west (prep) raft");
            var old = c35.stations.First(s => s.stationId == "s35_serving");
            Assert.That(old.kind, Is.EqualTo(StationKind.Counter), "the old shore pass is a plain counter now");
        }

        // ------------------------------------------------------------------ world 4 gimmicks

        [Test]
        public void Belt43ReversesEveryThirtySeconds()
        {
            Assert.That(Story43Geometry.DirectionAt(0f), Is.EqualTo(1));
            Assert.That(Story43Geometry.DirectionAt(29.9f), Is.EqualTo(1));
            Assert.That(Story43Geometry.DirectionAt(30f), Is.EqualTo(-1));
            Assert.That(Story43Geometry.DirectionAt(59.9f), Is.EqualTo(-1));
            Assert.That(Story43Geometry.DirectionAt(60f), Is.EqualTo(1));
        }

        [Test]
        public void Belt43RigCarriesVirtualTokensBackwardsAfterReversal()
        {
            var go = new GameObject("S43_Step3Rig");
            try
            {
                var rig = go.AddComponent<Story43Rig>();
                rig.Initialize(null, null, null);
                rig.SetVirtualItemForTest(5, 7);
                // 44 ticks of 0.7 s: ticks 1..42 run forward (tick time < 30 s),
                // ticks 43..44 run reversed: 5 + 42 - 2 = 45 → cell 45 % 38 = 7.
                for (float t = 0f; t < 30.8f; t += 0.05f) rig.Step(0.05f, null);
                Assert.That(rig.VirtualItemAt(7), Is.EqualTo(7), "42 forward ticks then 2 reversed: (5 + 42 - 2) % 38 = 7");
                Assert.That(rig.VirtualItemAt(11), Is.EqualTo(0), "an always-forward belt would have put it at (5 + 44) % 38 = 11");
                Assert.That(rig.VirtualItemAt(5), Is.EqualTo(0));
            }
            finally
            {
                Object.DestroyImmediate(go);
            }
        }

        [Test]
        public void Wind44BlowsOppositeWaysOverTheTwoBridges()
        {
            for (float t = 0f; t < 48f; t += 3.7f)
            {
                Assert.That(Story44Geometry.WindDirectionAt(t, Story44Geometry.BridgeNorthZ),
                    Is.EqualTo(-Story44Geometry.WindDirectionAt(t, Story44Geometry.BridgeSouthZ)), $"t={t}");
            }
            // Mid-gust of the first cycle (gust runs 9..12 s): full and opposite drift.
            Assert.That(Story44Geometry.StrengthAt(10.5f), Is.GreaterThan(0f));
            float north = Story44Geometry.ChefDriftVelocityX(10.5f, Story44Geometry.BridgeNorthZ);
            float south = Story44Geometry.ChefDriftVelocityX(10.5f, Story44Geometry.BridgeSouthZ);
            Assert.That(north, Is.GreaterThan(0f), "first cycle blows the north bridge east");
            Assert.That(south, Is.EqualTo(-north).Within(1e-4f));
            float itemNorth = Story44Geometry.ItemDriftVelocityX(10.5f, Story44Geometry.BridgeNorthZ);
            float itemSouth = Story44Geometry.ItemDriftVelocityX(10.5f, Story44Geometry.BridgeSouthZ);
            Assert.That(itemSouth, Is.EqualTo(-itemNorth).Within(1e-4f));
            // The single-argument cycle helpers keep their original meaning.
            Assert.That(Story44Geometry.ChefDriftVelocityX(10.5f), Is.EqualTo(north).Within(1e-4f));
        }
    }
}
