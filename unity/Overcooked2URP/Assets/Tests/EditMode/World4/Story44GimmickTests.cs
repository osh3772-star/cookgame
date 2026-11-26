using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Story 4-4 "늪 강": river / bridge floor, the 12 s wind-gust cycle (calm → warning → gust, alternating east / west),
    /// the pure push helpers (chefs never blown into the river, loose ingredients lost off the open banks) and the
    /// runtime rig driven by Step() with director / catalog / stations all null.
    /// </summary>
    public sealed class Story44GimmickTests
    {
        private const float Dt = 0.02f;
        private readonly List<Object> _cleanup = new List<Object>();

        [TearDown]
        public void TearDown()
        {
            for (int i = 0; i < _cleanup.Count; i++)
            {
                if (_cleanup[i] != null) Object.DestroyImmediate(_cleanup[i]);
            }
            _cleanup.Clear();
        }

        // ------------------------------------------------------------------ course & layout

        [Test]
        public void CourseFollowsTheReferenceLayout()
        {
            var course = Oc2CourseData.GetCourse("story-4-4");
            Assert.That(course.courseId, Is.EqualTo(SwampWorldCourses.CourseId44));
            Assert.That(course.theme, Is.EqualTo(KitchenTheme.SwampRiver));
            Assert.That(course.halfX, Is.EqualTo(Story44Geometry.HalfX));
            Assert.That(course.halfZ, Is.EqualTo(Story44Geometry.HalfZ));
            Assert.That(course.gridStep, Is.EqualTo(Story44Geometry.GridStep));
            Assert.That(course.autoCleanReturnedPlates, Is.False);
            Assert.That(course.recipes.Select(r => r.recipeId), Is.EquivalentTo(new[] { "s44_chicken_chips", "s44_fried_chicken", "s44_chips" }));
            Assert.That(course.recipes.Single(r => r.recipeId == "s44_chicken_chips").requiredTokens, Is.EquivalentTo(new[] { "chicken:cooked", "potato:cooked" }));

            CourseStationSpec One(System.Func<CourseStationSpec, bool> f) => course.stations.Single(s => f(s));
            // chicken / sink / trash on the west island, potato / serving / plate return on the east: food and plates cross the river
            Assert.That(One(s => s.kind == StationKind.Crate && s.crateIngredient == "chicken").position.x, Is.LessThan(0f));
            Assert.That(One(s => s.kind == StationKind.Crate && s.crateIngredient == "potato").position.x, Is.GreaterThan(0f));
            Assert.That(One(s => s.kind == StationKind.Sink).position.x, Is.LessThan(0f));
            Assert.That(One(s => s.kind == StationKind.TrashBin).position.x, Is.LessThan(0f));
            Assert.That(One(s => s.kind == StationKind.PlateReturn).position.x, Is.GreaterThan(0f));
            Assert.That(course.stations.Where(s => s.kind == StationKind.ServingPass).All(s => s.position.x > 0f), Is.True);
            var fryers = course.stations.Where(s => s.kind == StationKind.Fryer).ToArray();
            Assert.That(fryers.Length, Is.EqualTo(2));
            Assert.That(fryers.Count(s => s.position.x < 0f), Is.EqualTo(1), "one fryer per island");
            var boards = course.stations.Where(s => s.kind == StationKind.ChoppingBoard).ToArray();
            Assert.That(boards.Count(s => s.position.x < 0f), Is.EqualTo(1));
            Assert.That(boards.Count(s => s.position.x > 0f), Is.EqualTo(1));
            Assert.That(course.stations.Any(s => s.startsWithExtinguisher), Is.True);

            float half = course.gridStep * 0.44f;
            foreach (var s in course.stations)
            {
                Assert.That(Mathf.Abs(s.position.x) - half, Is.GreaterThanOrEqualTo(Story44Geometry.BankWalkX), $"{s.stationId} must stand on an island");
                float yaw = Mathf.Repeat(s.yawDeg, 360f);
                if (s.position.z >= 3f) Assert.That(yaw, Is.EqualTo(180f).Within(0.01f), s.stationId);
                else if (s.position.z <= -3f) Assert.That(yaw, Is.EqualTo(0f).Within(0.01f), s.stationId);
                else if (s.position.x <= -5f) Assert.That(yaw, Is.EqualTo(90f).Within(0.01f), s.stationId);
                else if (s.position.x >= 5f) Assert.That(yaw, Is.EqualTo(270f).Within(0.01f), s.stationId);
            }

            Assert.That(course.chef1Spawn.x * course.chef2Spawn.x, Is.LessThan(0f), "one chef per island");
            Assert.That(Story44Geometry.IsWalkableAtRest(course.chef1Spawn.x, course.chef1Spawn.z), Is.True);
            Assert.That(Story44Geometry.IsWalkableAtRest(course.chef2Spawn.x, course.chef2Spawn.z), Is.True);
        }

        [Test]
        public void RestPoseIsCalmAndFloorIsTwoIslandsJoinedByTwoBridges()
        {
            Assert.That(Story44Geometry.PhaseAt(0f), Is.EqualTo(Story44GustPhase.Calm));
            Assert.That(Story44Geometry.GustAt(0f).strength, Is.EqualTo(0f));

            var course = Oc2CourseData.GetCourse("story-4-4");
            for (float x = -5.5f; x <= 5.5f; x += 0.1f)
            {
                for (float z = -3.4f; z <= 3.4f; z += 0.1f)
                {
                    Assert.That(SwampWorldCourses.IsWalkableAtRest(course, x, z), Is.EqualTo(Story44Geometry.IsWalkableAtRest(x, z)));
                }
            }

            Assert.That(Story44Geometry.IsWalkableAtRest(-3f, 0f), Is.True, "west island");
            Assert.That(Story44Geometry.IsWalkableAtRest(3f, 0f), Is.True, "east island");
            Assert.That(Story44Geometry.IsWalkableAtRest(0f, 0f), Is.False, "river between the bridges");
            Assert.That(Story44Geometry.IsWalkableAtRest(0f, 2.7f), Is.False, "river north of the north bridge");
            Assert.That(Story44Geometry.IsWalkableAtRest(0f, -2.7f), Is.False, "river south of the south bridge");
            Assert.That(Story44Geometry.IsWalkableAtRest(1.1f, 0f), Is.False, "bank wall line");
            foreach (float zc in new[] { Story44Geometry.BridgeNorthZ, Story44Geometry.BridgeSouthZ })
            {
                for (float x = -1.5f; x <= 1.5f; x += 0.05f)
                {
                    Assert.That(Story44Geometry.IsWalkableAtRest(x, zc), Is.True, $"bridge {zc} at x {x}");
                }
                Assert.That(Story44Geometry.IsWalkableAtRest(0f, zc + Story44Geometry.BridgeWalkHalfWidth + 0.05f), Is.False, "off the bridge deck");
            }
        }

        // ------------------------------------------------------------------ gust timing

        [Test]
        public void GustCycleRunsCalmWarningGustAndAlternatesDirection()
        {
            Assert.That(Story44Geometry.PhaseAt(5f), Is.EqualTo(Story44GustPhase.Calm));
            Assert.That(Story44Geometry.PhaseAt(Story44Geometry.WarningStart + 0.1f), Is.EqualTo(Story44GustPhase.Warning));
            Assert.That(Story44Geometry.PhaseAt(Story44Geometry.GustStart + 0.1f), Is.EqualTo(Story44GustPhase.Gust));
            Assert.That(Story44Geometry.PhaseAt(Story44Geometry.GustPeriod + 0.1f), Is.EqualTo(Story44GustPhase.Calm));
            Assert.That(Story44Geometry.WarningDuration, Is.EqualTo(1.5f).Within(1e-4f));
            Assert.That(Story44Geometry.GustDuration, Is.EqualTo(3f).Within(1e-4f));
            Assert.That(Story44Geometry.GustStart + Story44Geometry.GustDuration, Is.LessThanOrEqualTo(Story44Geometry.GustPeriod + 1e-4f));

            // warning: streaks but no force
            Assert.That(Story44Geometry.StrengthAt(Story44Geometry.WarningStart + 0.7f), Is.EqualTo(0f));
            Assert.That(Story44Geometry.StreakVisibilityAt(Story44Geometry.WarningStart + 0.7f), Is.GreaterThan(0f));
            Assert.That(Story44Geometry.StreakVisibilityAt(3f), Is.EqualTo(0f));
            // full strength in the middle of the gust
            Assert.That(Story44Geometry.StrengthAt(Story44Geometry.GustStart + 1.5f), Is.EqualTo(1f).Within(1e-4f));

            // smooth ramp in / out, continuous everywhere, never outside 0..1
            float prev = Story44Geometry.StrengthAt(0f);
            for (float t = 0.01f; t < 36f; t += 0.01f)
            {
                float s = Story44Geometry.StrengthAt(t);
                Assert.That(s, Is.InRange(0f, 1f));
                Assert.That(Mathf.Abs(s - prev), Is.LessThan(0.05f), $"strength jumps at {t}");
                prev = s;
            }
            for (float g = 0f; g < Story44Geometry.GustRamp - 0.05f; g += 0.05f)
            {
                Assert.That(Story44Geometry.StrengthAt(Story44Geometry.GustStart + g + 0.05f),
                    Is.GreaterThanOrEqualTo(Story44Geometry.StrengthAt(Story44Geometry.GustStart + g)));
                float end = Story44Geometry.GustStart + Story44Geometry.GustDuration;
                Assert.That(Story44Geometry.StrengthAt(end - g - 0.05f),
                    Is.GreaterThanOrEqualTo(Story44Geometry.StrengthAt(end - g)));
            }

            for (int cycle = 0; cycle < 6; cycle++)
            {
                float mid = cycle * Story44Geometry.GustPeriod + Story44Geometry.GustStart + 1.5f;
                int expected = cycle % 2 == 0 ? 1 : -1;
                var gust = Story44Geometry.GustAt(mid);
                Assert.That(gust.direction, Is.EqualTo(expected), $"cycle {cycle}");
                Assert.That(gust.strength, Is.EqualTo(1f).Within(1e-4f));
                Assert.That(Story44Geometry.ChefDriftVelocityX(mid), Is.EqualTo(expected * Story44Geometry.ChefGustSpeed).Within(1e-4f));
                Assert.That(Story44Geometry.ItemDriftVelocityX(mid), Is.EqualTo(expected * Story44Geometry.ItemGustSpeed).Within(1e-4f));
            }

            Assert.That(Story44Geometry.NextWarningTime(0f), Is.EqualTo(Story44Geometry.WarningStart).Within(1e-4f));
            Assert.That(Story44Geometry.NextWarningTime(8f), Is.EqualTo(Story44Geometry.GustPeriod + Story44Geometry.WarningStart).Within(1e-4f));
            Assert.That(4.5f - Story44Geometry.ChefGustSpeed, Is.GreaterThan(2f), "chefs can still walk against the wind");
        }

        [Test]
        public void WindStreaksAndFlagsFollowTheGustClock()
        {
            float halfSpan = Story44Geometry.HalfX + 1.5f;
            for (int i = 0; i < Story44Geometry.StreakCount; i++)
            {
                for (float t = 7.5f; t < 12f; t += 0.25f)
                {
                    Assert.That(Mathf.Abs(Story44Geometry.StreakX(i, t)), Is.LessThanOrEqualTo(halfSpan + 1e-3f));
                }
                Assert.That(Mathf.Abs(Story44Geometry.StreakZ(i)), Is.LessThan(Story44Geometry.HalfZ));
                // streaks slide downwind unless they wrap around; step 3: the south
                // bridge's streaks blow opposite to the north bridge's
                float laneSign = Story44Geometry.StreakZ(i) >= 0f ? 1f : -1f;
                float dxEast = Story44Geometry.StreakX(i, 10.01f) - Story44Geometry.StreakX(i, 10f);
                float dxWest = Story44Geometry.StreakX(i, 22.01f) - Story44Geometry.StreakX(i, 22f);
                Assert.That(dxEast * laneSign > 0f || dxEast * laneSign < -halfSpan, Is.True, $"streak {i} cycle 0");
                Assert.That(dxWest * laneSign < 0f || dxWest * laneSign > halfSpan, Is.True, $"streak {i} cycle 1");
            }

            Assert.That(Story44Geometry.FlagLiftAt(3f), Is.EqualTo(0f));
            Assert.That(Story44Geometry.FlagLiftAt(Story44Geometry.WarningStart + 0.5f), Is.InRange(0.1f, 0.35f));
            Assert.That(Story44Geometry.FlagLiftAt(Story44Geometry.GustStart + 1.5f), Is.EqualTo(1f).Within(1e-4f));
            float prev = Story44Geometry.FlagLiftAt(0f);
            for (float t = 0.01f; t < 24f; t += 0.01f)
            {
                float lift = Story44Geometry.FlagLiftAt(t);
                Assert.That(Mathf.Abs(lift - prev), Is.LessThan(0.06f), $"flag lift jumps at {t}");
                prev = lift;
            }
        }

        // ------------------------------------------------------------------ pure push helpers

        [Test]
        public void ChefDriftNeverBlowsAChefIntoTheRiver()
        {
            // every walkable start point, through one east and one west gust
            for (float x0 = -5.3f; x0 <= 5.3f; x0 += 0.2f)
            {
                for (float z0 = -3.2f; z0 <= 3.2f; z0 += 0.2f)
                {
                    if (!Story44Geometry.IsWalkableAtRest(x0, z0)) continue;
                    var p = new Vector3(x0, 0f, z0);
                    for (float t = Story44Geometry.GustStart; t < 2f * Story44Geometry.GustPeriod; t += Dt)
                    {
                        p = Story44Geometry.DriftChef(p, Story44Geometry.ChefDriftVelocityX(t), Dt);
                        Assert.That(Story44Geometry.IsWalkableAtRest(p.x, p.z), Is.True, $"start ({x0:0.0},{z0:0.0}) t {t:0.00} -> {p}");
                    }
                }
            }

            // off the bridges a chef is pinned at the bank line
            var bank = SimulateChefDrift(new Vector3(3f, 0f, 0f), Story44Geometry.GustPeriod, 2f * Story44Geometry.GustPeriod);
            Assert.That(bank.x, Is.EqualTo(Story44Geometry.BankWalkX).Within(1e-4f));
            // on a bridge the wind carries the chef across to the other island
            var crossed = SimulateChefDrift(new Vector3(-1.6f, 0f, Story44Geometry.BridgeNorthZ), 0f, Story44Geometry.GustPeriod);
            Assert.That(crossed.x, Is.GreaterThan(Story44Geometry.BankWalkX + 1f));
            Assert.That(crossed.z, Is.EqualTo(Story44Geometry.BridgeNorthZ));
            // room walls stop the drift
            var wall = SimulateChefDrift(new Vector3(4.6f, 0f, 0.4f), 0f, Story44Geometry.GustPeriod);
            Assert.That(wall.x, Is.LessThanOrEqualTo(Story44Geometry.HalfX - Story44Geometry.ChefRadius + 1e-4f));
            // calm: no drift
            var calm = Story44Geometry.DriftChef(new Vector3(-3f, 0f, 1f), Story44Geometry.ChefDriftVelocityX(2f), Dt);
            Assert.That(calm, Is.EqualTo(new Vector3(-3f, 0f, 1f)));
        }

        [Test]
        public void LooseIngredientsSlideAndAreLostOnlyOffTheOpenBanks()
        {
            // north of the north bridge the bank is open: a westward gust tips the item into the river
            var lostItem = SimulateItem(new Vector3(2.5f, 0.04f, 2.7f), Story44Geometry.GustPeriod, 2f * Story44Geometry.GustPeriod, out bool lost, out float lostAt);
            Assert.That(lost, Is.True);
            Assert.That(Story44Geometry.IsOverWater(lostItem.x, lostItem.z), Is.True, "splash point is over the water");
            Assert.That(lostAt, Is.InRange(Story44Geometry.GustPeriod + Story44Geometry.GustStart, 2f * Story44Geometry.GustPeriod));

            // between the bridges the low bank wall stops it
            var walled = SimulateItem(new Vector3(2.5f, 0.04f, 0.3f), Story44Geometry.GustPeriod, 2f * Story44Geometry.GustPeriod, out lost, out _);
            Assert.That(lost, Is.False);
            Assert.That(walled.x, Is.EqualTo(Story44Geometry.BankWallOuterX + Story44Geometry.ItemRadius).Within(1e-3f));

            // a bridge deck carries it across (east gust of cycle 0)
            var deck = SimulateItem(new Vector3(-2.0f, 0.04f, Story44Geometry.BridgeSouthZ), 0f, Story44Geometry.GustPeriod, out lost, out _);
            Assert.That(lost, Is.False);
            Assert.That(deck.x, Is.GreaterThan(Story44Geometry.BankWalkX));

            // sliding away from the river stops at the room wall
            var room = SimulateItem(new Vector3(4.0f, 0.04f, 0.4f), 0f, Story44Geometry.GustPeriod, out lost, out _);
            Assert.That(lost, Is.False);
            Assert.That(room.x, Is.EqualTo(Story44Geometry.HalfX - 0.2f).Within(1e-3f));

            // something already over the water is lost immediately; calm wind leaves items alone
            Story44Geometry.StepItem(new Vector3(0f, 0.04f, 0f), 0f, Dt, out lost);
            Assert.That(lost, Is.True);
            var still = Story44Geometry.StepItem(new Vector3(-3f, 0.04f, 2f), 0f, Dt, out lost);
            Assert.That(lost, Is.False);
            Assert.That(still, Is.EqualTo(new Vector3(-3f, 0.04f, 2f)));
            // items are faster than chefs
            Assert.That(Story44Geometry.ItemGustSpeed, Is.GreaterThan(Story44Geometry.ChefGustSpeed));
        }

        [Test]
        public void ClampChefAlwaysReturnsWalkableAndFunnelsOntoBridges()
        {
            var dirs = new[]
            {
                new Vector3(1f, 0f, 0f), new Vector3(-1f, 0f, 0f), new Vector3(0f, 0f, 1f), new Vector3(0f, 0f, -1f),
                new Vector3(0.7071f, 0f, 0.7071f), new Vector3(-0.7071f, 0f, 0.7071f), new Vector3(0.7071f, 0f, -0.7071f), new Vector3(-0.7071f, 0f, -0.7071f)
            };
            for (float x = -5.3f; x <= 5.3f; x += 0.1f)
            {
                for (float z = -3.3f; z <= 3.3f; z += 0.1f)
                {
                    if (!Story44Geometry.IsWalkableAtRest(x, z)) continue;
                    var prev = new Vector3(x, 0f, z);
                    foreach (var d in dirs)
                    {
                        var r = Story44Geometry.ClampChef(prev, prev + d * 0.16f);
                        Assert.That(Story44Geometry.IsWalkableAtRest(r.x, r.z), Is.True, $"{prev} + {d}");
                    }
                }
            }

            // walking west off the bank just south of the north bridge steers the chef toward the deck
            var from = new Vector3(1.3f, 0f, 1.0f);
            var steered = Story44Geometry.ClampChef(from, new Vector3(1.15f, 0f, 1.0f));
            Assert.That(steered.z, Is.GreaterThan(from.z));
            Assert.That(Story44Geometry.IsWalkableAtRest(steered.x, steered.z), Is.True);
        }

        [Test]
        public void StationFootprintsBlockTheWind()
        {
            var centres = new[] { new Vector2(0f, 0f) };
            float half = Story44Geometry.GridStep * 0.44f;
            Assert.That(Story44Geometry.StationClearance(0.7f, 0f, centres, 1, half), Is.EqualTo(0.7f - half).Within(1e-4f));
            Assert.That(Story44Geometry.StationClearance(0.7f, 0f, null, 0, half), Is.EqualTo(float.PositiveInfinity));
            // pushing into a station is refused, moving away / sliding out of a footprint is allowed
            Assert.That(Story44Geometry.WindMoveClearOfStations(new Vector3(0.7f, 0f, 0f), new Vector3(0.6f, 0f, 0f), 0.28f, centres, 1, half), Is.False);
            Assert.That(Story44Geometry.WindMoveClearOfStations(new Vector3(0.6f, 0f, 0f), new Vector3(0.7f, 0f, 0f), 0.28f, centres, 1, half), Is.True);
            Assert.That(Story44Geometry.WindMoveClearOfStations(new Vector3(0.1f, 0f, 0f), new Vector3(0.0f, 0f, 0f), 0.28f, centres, 1, half), Is.True);
            Assert.That(Story44Geometry.WindMoveClearOfStations(new Vector3(1.2f, 0f, 0f), new Vector3(1.1f, 0f, 0f), 0.28f, centres, 1, half), Is.True);
        }

        // ------------------------------------------------------------------ runtime rig

        [Test]
        public void RigInitializesWithNullsInTheCalmRestPose()
        {
            var rig = NewRig();
            Assert.That(rig.Elapsed, Is.EqualTo(0f));
            Assert.That(rig.Phase, Is.EqualTo(Story44GustPhase.Calm));
            Assert.That(rig.Strength, Is.EqualTo(0f));
            Assert.That(rig.Direction, Is.EqualTo(1));
            Assert.That(rig.VisibleStreakCount, Is.EqualTo(0));
            Assert.That(rig.VisibleLeafCount, Is.EqualTo(0));
            Assert.That(rig.StationFootprintCount, Is.EqualTo(Oc2CourseData.GetCourse("story-4-4").stations.Length),
                "without live stations the rig falls back to the course layout");

            for (float x = -5.5f; x <= 5.5f; x += 0.25f)
            {
                for (float z = -3.4f; z <= 3.4f; z += 0.25f)
                {
                    var p = new Vector3(x, 0f, z);
                    Assert.That(rig.IsWalkable(p), Is.EqualTo(Story44Geometry.IsWalkableAtRest(x, z)));
                    Assert.That(rig.GetSurfaceParent(p), Is.Null);
                }
            }
            Assert.DoesNotThrow(() => rig.Step(0.1f, null));
            Assert.DoesNotThrow(() => rig.Step(0.1f, new List<ChefController>()));
        }

        [Test]
        public void RigWarnsThenGustsAndPushesChefsToTheBankNotIntoTheRiver()
        {
            var rig = NewRig();
            var chef = NewChef(new Vector3(-3f, 0f, -1f));
            var chefs = new List<ChefController> { chef };

            StepUntil(rig, chefs, Story44Geometry.WarningStart + 0.5f);
            Assert.That(rig.Phase, Is.EqualTo(Story44GustPhase.Warning));
            Assert.That(rig.WarningCount, Is.EqualTo(1));
            Assert.That(rig.Strength, Is.EqualTo(0f));
            Assert.That(rig.VisibleStreakCount, Is.GreaterThan(0), "streaks appear during the warning");
            Assert.That(chef.transform.position.x, Is.EqualTo(-3f).Within(1e-5f), "no force during the warning");

            StepUntil(rig, chefs, Story44Geometry.GustStart + 1.5f);
            Assert.That(rig.Phase, Is.EqualTo(Story44GustPhase.Gust));
            Assert.That(rig.GustCount, Is.EqualTo(1));
            Assert.That(rig.Strength, Is.EqualTo(1f).Within(1e-3f));
            Assert.That(rig.Direction, Is.EqualTo(1));
            Assert.That(rig.VisibleLeafCount, Is.GreaterThan(0));
            // Step 3: the two bridges blow opposite ways — this chef stands on the
            // south side (z = -1), so cycle 0's gust pushes them WEST, not east.
            Assert.That(chef.transform.position.x, Is.LessThan(-3f), "the south-side gust blows west in cycle 0");

            StepUntil(rig, chefs, Story44Geometry.GustPeriod + 1f);
            Assert.That(rig.Phase, Is.EqualTo(Story44GustPhase.Calm));
            Assert.That(rig.VisibleStreakCount, Is.EqualTo(0));
            Vector3 p = chef.transform.position;
            // Step 3: blown west across the west island, the chef pins against the
            // west counter (s44_counter_w3) — station footprints stop the wind like
            // walls, so the drift ends at the counter's clearance ring and never
            // reaches the room wall behind it; still never into the river.
            var counterW3 = Oc2CourseData.GetCourse("story-4-4").stations.Single(s => s.stationId == "s44_counter_w3");
            float counterPinX = counterW3.position.x + Story44Geometry.GridStep * 0.44f + Story44Geometry.ChefRadius;
            Assert.That(p.x, Is.EqualTo(counterPinX).Within(0.05f), "pinned against the west counter");
            Assert.That(rig.IsWalkable(p), Is.True);
            Assert.That(rig.ChefDriftDistance, Is.GreaterThan(1.5f));
            Assert.That(rig.ChefRescueCount, Is.EqualTo(0));
        }

        [Test]
        public void RigCarriesChefsAcrossABridgeOnTheWestGustAndStationsStopThem()
        {
            var rig = NewRig();
            var onBridge = NewChef(new Vector3(1.6f, 0f, Story44Geometry.BridgeNorthZ));
            var byBoard = NewChef(new Vector3(-4.75f, 0f, 0.4f)); // just west of the west chopping board (-4.0, 0.4)
            var chefs = new List<ChefController> { onBridge, byBoard };

            // cycle 0 blows east: the board blocks the west-island chef
            StepUntil(rig, chefs, Story44Geometry.GustPeriod);
            float half = Story44Geometry.GridStep * 0.44f;
            float stop = -4.0f - half - Story44Geometry.ChefRadius;
            Assert.That(byBoard.transform.position.x, Is.LessThanOrEqualTo(stop + 1e-3f));
            Assert.That(byBoard.transform.position.x, Is.GreaterThan(-4.75f), "drifted up to the board");

            // cycle 1 blows west: a chef standing at the east bridge mouth is carried over the north bridge
            // (re-placed here because cycle 0's east gust has carried it away from the mouth)
            onBridge.transform.position = new Vector3(1.6f, 0f, Story44Geometry.BridgeNorthZ);
            StepUntil(rig, chefs, 2f * Story44Geometry.GustPeriod);
            Assert.That(rig.GustCount, Is.EqualTo(2));
            Vector3 p = onBridge.transform.position;
            Assert.That(p.x, Is.LessThan(-Story44Geometry.BankWalkX), "crossed to the west island");
            Assert.That(rig.IsWalkable(p), Is.True);
        }

        [Test]
        public void RigClampAndRescueKeepChefsOnTheFloor()
        {
            var rig = NewRig();
            for (float x = -5.3f; x <= 5.3f; x += 0.2f)
            {
                for (float z = -3.2f; z <= 3.2f; z += 0.2f)
                {
                    if (!Story44Geometry.IsWalkableAtRest(x, z)) continue;
                    var prev = new Vector3(x, 0f, z);
                    var r = rig.ClampPosition(prev, prev + new Vector3(-0.15f, 0f, 0.05f), 0.28f);
                    Assert.That(rig.IsWalkable(r), Is.True);
                }
            }
            // a chef that somehow ended up in the river is returned to the stone
            var fromRiver = rig.ClampPosition(new Vector3(0f, 0f, 0f), new Vector3(0.05f, 0f, 0f), 0.28f);
            Assert.That(rig.IsWalkable(fromRiver), Is.True);

            var stranded = NewChef(new Vector3(0f, 0f, 0.2f));
            rig.Step(Dt, new List<ChefController> { stranded });
            Assert.That(rig.IsWalkable(stranded.transform.position), Is.True);
            Assert.That(rig.ChefRescueCount, Is.EqualTo(1));
        }

        [Test]
        public void RigIsDeterministic()
        {
            var a = NewRig();
            var b = NewRig();
            var ca = NewChef(new Vector3(2.4f, 0f, -0.6f));
            var cb = NewChef(new Vector3(2.4f, 0f, -0.6f));
            var la = new List<ChefController> { ca };
            var lb = new List<ChefController> { cb };
            for (int i = 0; i < 1500; i++)
            {
                a.Step(Dt, la);
                b.Step(Dt, lb);
            }
            Assert.That(a.Elapsed, Is.EqualTo(b.Elapsed));
            Assert.That(ca.transform.position, Is.EqualTo(cb.transform.position));
            Assert.That(a.Phase, Is.EqualTo(b.Phase));
            Assert.That(a.WarningCount, Is.EqualTo(2));
        }

        // ------------------------------------------------------------------ helpers

        private Story44Rig NewRig()
        {
            var go = new GameObject("Story44RigTest");
            _cleanup.Add(go);
            var rig = go.AddComponent<Story44Rig>();
            rig.Initialize(null, null, null);
            return rig;
        }

        private ChefController NewChef(Vector3 pos)
        {
            var go = new GameObject("Story44ChefTest");
            _cleanup.Add(go);
            go.transform.position = pos;
            return go.AddComponent<ChefController>();
        }

        private static void StepUntil(Story44Rig rig, IList<ChefController> chefs, float time)
        {
            int guard = 0;
            while (rig.Elapsed < time - 1e-4f && guard++ < 100000) rig.Step(Dt, chefs);
        }

        private static Vector3 SimulateChefDrift(Vector3 p, float from, float to)
        {
            for (float t = from; t < to; t += Dt) p = Story44Geometry.DriftChef(p, Story44Geometry.ChefDriftVelocityX(t), Dt);
            return p;
        }

        private static Vector3 SimulateItem(Vector3 p, float from, float to, out bool lost, out float lostAt)
        {
            lost = false;
            lostAt = -1f;
            for (float t = from; t < to; t += Dt)
            {
                p = Story44Geometry.StepItem(p, Story44Geometry.ItemDriftVelocityX(t), Dt, out lost);
                if (lost)
                {
                    lostAt = t;
                    return p;
                }
            }
            return p;
        }
    }
}
