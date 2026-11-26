using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;
using Object = UnityEngine.Object;
using Phase = Overcooked.Story41Geometry.TrafficPhase;

namespace Overcooked.Tests
{
    /// <summary>
    /// Story 4-1 "도심 스시 거리": traffic-light cycle, car schedule, road walkability, curb shove targets,
    /// the layout that forces road crossings, and the rig (built with director / catalog / stations all null).
    /// </summary>
    public sealed class Story41GimmickTests
    {
        private const float ChefRadius = 0.28f;
        private const float SampleStep = 0.10f;

        private static KitchenCourseSpec Course() => SwampWorldCourses.Build("story-4-1");

        // ------------------------------------------------------------------ timing

        [Test]
        public void TrafficPhasesFollowTheSixteenSecondCycle()
        {
            Assert.That(Story41Geometry.PhaseAt(0f), Is.EqualTo(Phase.Walk));
            Assert.That(Story41Geometry.PhaseAt(9.49f), Is.EqualTo(Phase.Walk));
            Assert.That(Story41Geometry.PhaseAt(9.5f), Is.EqualTo(Phase.Warning));
            Assert.That(Story41Geometry.PhaseAt(10.99f), Is.EqualTo(Phase.Warning));
            Assert.That(Story41Geometry.PhaseAt(11f), Is.EqualTo(Phase.Cars));
            Assert.That(Story41Geometry.PhaseAt(15.99f), Is.EqualTo(Phase.Cars));
            Assert.That(Story41Geometry.PhaseAt(16f), Is.EqualTo(Phase.Walk));
            Assert.That(Story41Geometry.PhaseAt(16f * 3f + 12f), Is.EqualTo(Phase.Cars));
            Assert.That(Story41Geometry.PhaseAt(-1f), Is.EqualTo(Phase.Cars), "negative time wraps like the cycle");

            Assert.That(Story41Geometry.IsRoadOpen(5f), Is.True);
            Assert.That(Story41Geometry.IsRoadOpen(10f), Is.True, "warning keeps the road open");
            Assert.That(Story41Geometry.IsRoadOpen(12f), Is.False);
            Assert.That(Story41Geometry.SecondsUntilCars(5f), Is.EqualTo(6f).Within(1e-4f));
            Assert.That(Story41Geometry.SecondsUntilCars(12f), Is.EqualTo(0f));
            Assert.That(Story41Geometry.SecondsUntilWalk(12f), Is.EqualTo(4f).Within(1e-4f));
            Assert.That(Story41Geometry.SecondsUntilWalk(3f), Is.EqualTo(0f));

            // Rest pose (t = 0) is WALK and the walk window is long enough to cross (2.8 m road at 4.5 m/s ≈ 0.6 s).
            Assert.That(Story41Geometry.WarningStart, Is.GreaterThan(5f));
            Assert.That(Story41Geometry.CarsStart - Story41Geometry.WarningStart, Is.GreaterThanOrEqualTo(1f),
                "the amber warning must give time to leave the road");
        }

        [Test]
        public void WarningLampBlinksOnlyDuringWarning()
        {
            Assert.That(Story41Geometry.WarningBlinkOn(5f), Is.False);
            Assert.That(Story41Geometry.WarningBlinkOn(9.6f), Is.True);
            Assert.That(Story41Geometry.WarningBlinkOn(9.8f), Is.False);
            Assert.That(Story41Geometry.WarningBlinkOn(10.1f), Is.True);
            Assert.That(Story41Geometry.WarningBlinkOn(12f), Is.False);
        }

        // ------------------------------------------------------------------ cars

        [Test]
        public void CarsOnlyCrossTheFloorWhileTheRoadIsClosed()
        {
            bool sawCar = false;
            for (float t = 0f; t < Story41Geometry.CycleSeconds * 2f; t += 0.02f)
            {
                if (!Story41Geometry.AnyCarInPlayBand(t)) continue;
                sawCar = true;
                Assert.That(Story41Geometry.PhaseAt(t), Is.EqualTo(Phase.Cars), $"car over the floor at t={t:0.00} outside the red phase");
            }
            Assert.That(sawCar, Is.True, "no car ever drove through");

            for (int lane = 0; lane < Story41Geometry.LaneCount; lane++)
            for (int car = 0; car < Story41Geometry.CarsPerLane; car++)
            {
                Assert.That(Story41Geometry.CarDeparture(lane, car), Is.GreaterThanOrEqualTo(Story41Geometry.CarsStart));
                Assert.That(Story41Geometry.CarDeparture(lane, car) + Story41Geometry.CarTravelSeconds, Is.LessThanOrEqualTo(Story41Geometry.CycleSeconds),
                    $"lane {lane} car {car} is still driving when the light turns green");
                Assert.That(Story41Geometry.IsCarInPlayBand(lane == 0 ? Story41Geometry.CarSpawnNorthZ : Story41Geometry.CarSpawnSouthZ), Is.False,
                    "cars must spawn off the floor");
            }
        }

        [Test]
        public void LanesDriveInOppositeDirectionsInsideTheClosedBand()
        {
            Assert.That(float.IsNaN(Story41Geometry.CarZ(5f, 0)), Is.True, "no car during WALK");
            Assert.That(float.IsNaN(Story41Geometry.CarZ(10f, 1)), Is.True, "no car during WARNING");
            Assert.That(Story41Geometry.CarZ(11.5f, 0), Is.GreaterThan(Story41Geometry.CarZ(12.0f, 0)), "lane 0 drives south");
            Assert.That(Story41Geometry.CarZ(11.9f, 1), Is.LessThan(Story41Geometry.CarZ(12.3f, 1)), "lane 1 drives north");
            Assert.That(Story41Geometry.LaneDirection(0), Is.LessThan(0f));
            Assert.That(Story41Geometry.LaneDirection(1), Is.GreaterThan(0f));

            // Car bodies stay inside the band chefs are kept out of (chef centre >= ClosedHalfWidth).
            Assert.That(Story41Geometry.LaneX + Story41Geometry.CarHalfWidth,
                Is.LessThanOrEqualTo(Story41Geometry.ClosedHalfWidth - ChefRadius));
            Assert.That(Story41Geometry.ClosedHalfWidth, Is.GreaterThanOrEqualTo(Story41Geometry.RoadHalfWidth));
        }

        // ------------------------------------------------------------------ floor

        [Test]
        public void RestPoseIsWalkPhaseWithTheWholeRoadWalkable()
        {
            var course = Course();
            Assert.That(Story41Geometry.PhaseAt(0f), Is.EqualTo(Phase.Walk));
            for (float x = -course.halfX + ChefRadius; x <= course.halfX - ChefRadius; x += 0.2f)
            for (float z = -course.halfZ + ChefRadius; z <= course.halfZ - ChefRadius; z += 0.2f)
            {
                Assert.That(Story41Geometry.IsWalkableAtRest(x, z), Is.True, $"({x:0.00},{z:0.00})");
                Assert.That(Story41Geometry.IsWalkableAtRest(x, z), Is.EqualTo(Story41Geometry.IsWalkableAtTime(x, z, 0f)));
                Assert.That(SwampWorldCourses.IsWalkableAtRest(course, x, z), Is.EqualTo(Story41Geometry.IsWalkableAtRest(x, z)));
            }
            Assert.That(Story41Geometry.IsWalkableAtRest(0f, course.halfZ + 0.5f), Is.False, "off the floor");
        }

        [Test]
        public void ClosedRoadBlocksOnlyTheRoadBand()
        {
            Assert.That(Story41Geometry.IsWalkable(0f, 0f, false), Is.False);
            Assert.That(Story41Geometry.IsWalkable(1.0f, 2.0f, false), Is.False);
            Assert.That(Story41Geometry.IsWalkable(-1.45f, -2.0f, false), Is.False);
            Assert.That(Story41Geometry.IsWalkable(Story41Geometry.ClosedHalfWidth, 0f, false), Is.True);
            Assert.That(Story41Geometry.IsWalkable(-Story41Geometry.CurbShoveX, 1.0f, false), Is.True);
            Assert.That(Story41Geometry.IsWalkable(-4.6f, 1.0f, false), Is.True, "left kitchen");
            Assert.That(Story41Geometry.IsWalkable(4.2f, 1.0f, false), Is.True, "service lane");
            Assert.That(Story41Geometry.IsWalkableAtTime(0f, 0f, 12f), Is.False);
            Assert.That(Story41Geometry.IsWalkableAtTime(0f, 0f, 10f), Is.True);
        }

        [Test]
        public void ShoveTargetsLandOnTheNearerCurbClearOfStations()
        {
            var course = Course();
            for (float x = -1.49f; x <= 1.49f; x += 0.1f)
            for (float z = -course.halfZ + ChefRadius; z <= course.halfZ - ChefRadius; z += 0.15f)
            {
                var p = new Vector3(x, 0f, z);
                var target = Story41Geometry.ShoveTarget(p);
                Assert.That(Mathf.Sign(target.x), Is.EqualTo(x < 0f ? -1f : 1f), "shoved towards the nearer curb");
                Assert.That(Mathf.Abs(target.x), Is.EqualTo(Story41Geometry.CurbShoveX).Within(1e-5f));
                Assert.That(target.z, Is.EqualTo(z).Within(1e-5f));
                Assert.That(Story41Geometry.IsWalkable(target.x, target.z, false), Is.True, $"chef target {target}");
                Assert.That(InsideStationFootprint(course, target.x, target.z, ChefRadius), Is.False, $"chef target {target} inside a station");

                var item = Story41Geometry.ItemShoveTarget(p);
                Assert.That(Story41Geometry.IsOnClosedRoad(item.x), Is.False, $"item target {item}");
                Assert.That(Mathf.Abs(item.z), Is.LessThan(course.halfZ));
                Assert.That(InsideStationFootprint(course, item.x, item.z, 0.05f), Is.False, $"item target {item} inside a station");
            }
            // Out-of-range z is clamped back onto the floor.
            Assert.That(Story41Geometry.ShoveTarget(new Vector3(0.2f, 0f, 9f)).z, Is.EqualTo(Story41Geometry.HalfZ - ChefRadius).Within(1e-5f));
        }

        // ------------------------------------------------------------------ layout

        [Test]
        public void LayoutSplitsKitchenAndServiceAcrossTheRoad()
        {
            var course = Course();
            float rh = Story41Geometry.RoadHalfWidth;
            Assert.That(course.halfX, Is.EqualTo(Story41Geometry.HalfX));
            Assert.That(course.halfZ, Is.EqualTo(Story41Geometry.HalfZ));
            Assert.That(course.gridStep, Is.EqualTo(Story41Geometry.GridStep));
            Assert.That(course.autoCleanReturnedPlates, Is.False);

            Assert.That(course.chef1Spawn.x, Is.LessThan(-rh), "both chefs start in the left kitchen");
            Assert.That(course.chef2Spawn.x, Is.LessThan(-rh));

            KitchenStation_X(course, StationKind.ServingPass).ForEach(x => Assert.That(x, Is.GreaterThan(rh)));
            KitchenStation_X(course, StationKind.PlateReturn).ForEach(x => Assert.That(x, Is.GreaterThan(rh)));
            KitchenStation_X(course, StationKind.Sink).ForEach(x => Assert.That(x, Is.LessThan(-rh), "plates must cross the road to be washed"));
            KitchenStation_X(course, StationKind.ChoppingBoard).ForEach(x => Assert.That(x, Is.LessThan(-rh)));
            KitchenStation_X(course, StationKind.StovePot).ForEach(x => Assert.That(x, Is.LessThan(-rh)));
            Assert.That(course.stations.Where(s => s.crateIngredient == "fish" || s.crateIngredient == "shrimp").All(s => s.position.x > rh), Is.True);
            Assert.That(course.stations.Where(s => s.crateIngredient == "rice" || s.crateIngredient == "nori").All(s => s.position.x < -rh), Is.True);

            // Nothing stands on the road or the curb strips; both strips leave room for a chef while cars run.
            foreach (var s in course.stations)
                Assert.That(Mathf.Abs(s.position.x), Is.GreaterThanOrEqualTo(Story41Geometry.RoadsideColumnX - 1e-4f), s.stationId);
            float strip = Story41Geometry.RoadsideColumnX - course.gridStep * 0.44f - ChefRadius - Story41Geometry.ClosedHalfWidth;
            Assert.That(strip, Is.GreaterThanOrEqualTo(0.25f), "curb strip too narrow to walk while the road is closed");

            Assert.That(Story41Geometry.CrosswalkMinZ, Is.GreaterThan(-course.halfZ));
            Assert.That(Story41Geometry.CrosswalkMaxZ, Is.LessThan(course.halfZ));
            Assert.That(Story41Geometry.CrosswalkMinZ, Is.LessThan(Story41Geometry.CrosswalkMaxZ));
            Assert.That(Mathf.Abs(Story41Geometry.SignalPoleWest.z), Is.GreaterThan(course.halfZ), "signal poles stand off the floor");
            Assert.That(Mathf.Abs(Story41Geometry.BollardWest.z), Is.GreaterThan(course.halfZ), "bollards stand off the floor");
        }

        [Test]
        public void BothSidesStayWorkableWhileCarsRun()
        {
            var course = Course();
            Func<float, float, bool> closed = (x, z) => Story41Geometry.IsWalkable(x, z, false);
            var left = Flood(course, course.chef1Spawn, closed);
            Assert.That(left.Contains(Cell(course.chef2Spawn)), Is.True, "spawns must stay connected on red");
            var right = Flood(course, new Vector3(4.2f, 0f, 0.2f), closed);
            Assert.That(left.Overlaps(right), Is.False, "the closed road must actually separate the two sides");

            foreach (var st in course.stations)
            {
                var reach = st.position.x < 0f ? left : right;
                var c = new Vector2(st.position.x, st.position.z);
                Assert.That(reach.Any(p => (new Vector2(p.x, p.y) * SampleStep - c).sqrMagnitude < 1.15f * 1.15f), Is.True,
                    $"{st.stationId} unreachable from its own side while cars run");
            }
        }

        // ------------------------------------------------------------------ rig

        [Test]
        public void RigBuildsWithNullsInTheRestPose()
        {
            var go = new GameObject("S41_RigTest");
            try
            {
                var rig = go.AddComponent<Story41Rig>();
                rig.Initialize(null, null, null);
                Assert.That(rig.Phase, Is.EqualTo(Phase.Walk));
                Assert.That(rig.CarsRunning, Is.False);
                Assert.That(rig.ActiveCarCount, Is.EqualTo(0));
                Assert.That(rig.LitSignalColor.g, Is.GreaterThan(rig.LitSignalColor.r), "green light at rest");
                Assert.That(rig.GetSurfaceParent(Vector3.zero), Is.Null);
                Assert.That(CarRoots(go).Count, Is.EqualTo(Story41Geometry.LaneCount * Story41Geometry.CarsPerLane));
                Assert.That(CarRoots(go).All(c => !c.gameObject.activeSelf), Is.True, "cars hidden at rest");

                var course = Course();
                for (float x = -course.halfX; x <= course.halfX; x += 0.25f)
                for (float z = -course.halfZ; z <= course.halfZ; z += 0.25f)
                    Assert.That(rig.IsWalkable(new Vector3(x, 0f, z)), Is.EqualTo(Story41Geometry.IsWalkableAtRest(x, z)), $"({x},{z})");
            }
            finally
            {
                DestroyRig(go);
            }
        }

        [Test]
        public void RigRunsTheLightCycleAndTheCars()
        {
            var go = new GameObject("S41_RigCycle");
            try
            {
                var rig = go.AddComponent<Story41Rig>();
                rig.Initialize(null, null, null);
                rig.Step(0f, null);
                Assert.That(rig.Elapsed, Is.EqualTo(0f));

                StepTo(rig, 9.0f, null);
                Assert.That(rig.Phase, Is.EqualTo(Phase.Walk));
                Assert.That(rig.IsWalkable(Vector3.zero), Is.True);

                StepTo(rig, 9.7f, null);
                Assert.That(rig.Phase, Is.EqualTo(Phase.Warning));
                Assert.That(rig.WarningCount, Is.EqualTo(1));
                Assert.That(rig.IsWalkable(Vector3.zero), Is.True);

                StepTo(rig, 11.2f, null);
                Assert.That(rig.Phase, Is.EqualTo(Phase.Cars));
                Assert.That(rig.CarsRunning, Is.True);
                Assert.That(rig.IsWalkable(Vector3.zero), Is.True,
                    "step 3: the road never closes — cars collide per-vehicle instead");
                Assert.That(rig.IsWalkable(new Vector3(-2.0f, 0f, 0f)), Is.True);
                Assert.That(rig.LitSignalColor.r, Is.GreaterThan(rig.LitSignalColor.g), "red light while cars run");

                StepTo(rig, 12.5f, null);
                Assert.That(rig.ActiveCarCount, Is.GreaterThan(0));
                Assert.That(CarRoots(go).Count(c => c.gameObject.activeSelf), Is.EqualTo(rig.ActiveCarCount));
                var driving = CarRoots(go).First(c => c.gameObject.activeSelf);
                Assert.That(Mathf.Abs(Mathf.Abs(driving.localPosition.x) - Story41Geometry.LaneX), Is.LessThan(1e-4f), "cars stay in their lane");

                StepTo(rig, 16.3f, null);
                Assert.That(rig.Phase, Is.EqualTo(Phase.Walk));
                Assert.That(rig.ActiveCarCount, Is.EqualTo(0));
                Assert.That(rig.IsWalkable(Vector3.zero), Is.True);

                StepTo(rig, 16f + 9.8f, null);
                Assert.That(rig.WarningCount, Is.EqualTo(2), "one warning per cycle");
            }
            finally
            {
                DestroyRig(go);
            }
        }

        [Test]
        public void RigCarKnocksOnlyTheChefItTouchesToTheCurb()
        {
            var go = new GameObject("S41_RigHit");
            var chefA = new GameObject("S41_ChefHit").AddComponent<ChefController>();
            var chefB = new GameObject("S41_ChefSafe").AddComponent<ChefController>();
            try
            {
                var rig = go.AddComponent<Story41Rig>();
                rig.Initialize(null, null, null);
                // Lane 0 drives south through x = LaneCenterX(0); its first car reaches
                // z ≈ -0.6 at about t = 12.5 (spawn z 12 at t = 11, 8 m/s).
                chefA.transform.position = new Vector3(Story41Geometry.LaneCenterX(0), 0f, -0.6f);
                chefB.transform.position = new Vector3(-4.6f, 0f, 1.0f);
                var chefs = new List<ChefController> { chefA, null, chefB };

                StepTo(rig, 11.1f, chefs);
                Assert.That(rig.CarHitCount, Is.EqualTo(0), "the car has not reached the chef yet");
                Assert.That(Vector3.Distance(chefA.transform.position,
                    new Vector3(Story41Geometry.LaneCenterX(0), 0f, -0.6f)), Is.LessThan(1e-5f),
                    "step 3: nobody is moved just for standing on the road");

                StepTo(rig, 13.2f, chefs);
                Assert.That(rig.CarHitCount, Is.EqualTo(1), "the car must knock the chef it touches");
                Assert.That(Mathf.Abs(chefA.transform.position.x),
                    Is.EqualTo(Story41Geometry.CurbShoveX).Within(1e-4f), "knocked to the nearer curb");
                Assert.That(chefA.transform.position.z, Is.EqualTo(-0.6f).Within(1e-4f));
                Assert.That(Vector3.Distance(chefB.transform.position, new Vector3(-4.6f, 0f, 1.0f)),
                    Is.LessThan(1e-5f), "chefs off the road are untouched");
                Assert.That(rig.IsWalkable(chefA.transform.position), Is.True);

                StepTo(rig, 14.5f, chefs);
                Assert.That(rig.CarHitCount, Is.EqualTo(1), "a knocked chef is not hit again by the same pass");
            }
            finally
            {
                Object.DestroyImmediate(chefA.gameObject);
                Object.DestroyImmediate(chefB.gameObject);
                DestroyRig(go);
            }
        }

        [Test]
        public void RigClampLetsChefsCrossTheRoadAtAnyPhase()
        {
            var go = new GameObject("S41_RigClamp");
            try
            {
                var rig = go.AddComponent<Story41Rig>();
                rig.Initialize(null, null, null);

                var open = rig.ClampPosition(new Vector3(-1.7f, 0f, 1f), new Vector3(-1.2f, 0f, 1f), ChefRadius);
                Assert.That(Vector3.Distance(open, new Vector3(-1.2f, 0f, 1f)), Is.LessThan(1e-5f), "green: the road is floor");

                StepTo(rig, 11.5f, null);
                Assert.That(rig.CarsRunning, Is.True);

                // Step 3: crossing mid-road is allowed even while cars run — the
                // danger is the per-car collision, not a closed band.
                var crossing = rig.ClampPosition(new Vector3(-1.7f, 0f, 1f), new Vector3(-1.2f, 0f, 1f), ChefRadius);
                Assert.That(Vector3.Distance(crossing, new Vector3(-1.2f, 0f, 1f)), Is.LessThan(1e-5f), "red: the road is still floor");
                Assert.That(rig.IsWalkable(crossing), Is.True);

                var along = rig.ClampPosition(new Vector3(-1.7f, 0f, 1f), new Vector3(-1.7f, 0f, 1.3f), ChefRadius);
                Assert.That(Vector3.Distance(along, new Vector3(-1.7f, 0f, 1.3f)), Is.LessThan(1e-5f), "walking along the curb is allowed");

                var slide = rig.ClampPosition(new Vector3(1.6f, 0f, 0f), new Vector3(1.3f, 0f, 0.2f), ChefRadius);
                Assert.That(Vector3.Distance(slide, new Vector3(1.3f, 0f, 0.2f)), Is.LessThan(1e-5f), "diagonal moves cross freely");

                // Property sweep: from any walkable point, any short step ends on walkable floor.
                var course = Course();
                for (float x = -course.halfX + ChefRadius; x <= course.halfX - ChefRadius; x += 0.13f)
                for (float z = -course.halfZ + ChefRadius; z <= course.halfZ - ChefRadius; z += 0.37f)
                {
                    var prev = new Vector3(x, 0f, z);
                    if (!rig.IsWalkable(prev)) continue;
                    for (int d = 0; d < 8; d++)
                    {
                        float a = d * Mathf.PI * 0.25f;
                        var next = prev + new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * 0.3f;
                        var r = rig.ClampPosition(prev, next, ChefRadius);
                        Assert.That(rig.IsWalkable(r), Is.True, $"{prev} -> {next} gave {r}");
                    }
                }

                // A step that starts mid-road (always walkable now) lands on walkable floor.
                var rescued = rig.ClampPosition(new Vector3(0.3f, 0f, 0f), new Vector3(0.35f, 0f, 0f), ChefRadius);
                Assert.That(rig.IsWalkable(rescued), Is.True);
            }
            finally
            {
                DestroyRig(go);
            }
        }

        // ------------------------------------------------------------------ helpers

        private static void StepTo(Story41Rig rig, float t, IList<ChefController> chefs)
        {
            int guard = 0;
            while (rig.Elapsed < t - 1e-4f && guard++ < 100000)
                rig.Step(Mathf.Min(0.05f, t - rig.Elapsed), chefs);
        }

        private static List<Transform> CarRoots(GameObject rigGo)
        {
            var list = new List<Transform>();
            foreach (Transform child in rigGo.transform)
                if (child.name.StartsWith("Car_L", StringComparison.Ordinal)) list.Add(child);
            return list;
        }

        private static List<float> KitchenStation_X(KitchenCourseSpec course, StationKind kind)
        {
            var xs = course.stations.Where(s => s.kind == kind).Select(s => s.position.x).ToList();
            Assert.That(xs.Count, Is.GreaterThan(0), $"no {kind}");
            return xs;
        }

        private static bool InsideStationFootprint(KitchenCourseSpec course, float x, float z, float radius)
        {
            foreach (var s in course.stations)
            {
                float dx = Mathf.Max(0f, Mathf.Abs(x - s.position.x) - course.gridStep * 0.44f);
                float dz = Mathf.Max(0f, Mathf.Abs(z - s.position.z) - course.gridStep * 0.44f);
                if (dx * dx + dz * dz < radius * radius) return true;
            }
            return false;
        }

        private static Vector2Int Cell(Vector3 p) => new Vector2Int(Mathf.RoundToInt(p.x / SampleStep), Mathf.RoundToInt(p.z / SampleStep));

        /// <summary>Same flood fill as World4CourseTests, with a caller-supplied floor function.</summary>
        private static HashSet<Vector2Int> Flood(KitchenCourseSpec course, Vector3 seed, Func<float, float, bool> floor)
        {
            bool Open(Vector2Int cell)
            {
                float x = cell.x * SampleStep, z = cell.y * SampleStep;
                if (Mathf.Abs(x) > course.halfX - ChefRadius || Mathf.Abs(z) > course.halfZ - ChefRadius) return false;
                if (!floor(x, z)) return false;
                return !InsideStationFootprint(course, x, z, ChefRadius);
            }

            var start = Cell(seed);
            Assert.That(Open(start), Is.True, $"flood seed {seed} is blocked");
            var visited = new HashSet<Vector2Int> { start };
            var pending = new Queue<Vector2Int>();
            pending.Enqueue(start);
            var offsets = new[] { Vector2Int.left, Vector2Int.right, Vector2Int.up, Vector2Int.down };
            while (pending.Count > 0)
            {
                var current = pending.Dequeue();
                foreach (var o in offsets)
                {
                    var next = current + o;
                    if (visited.Contains(next) || !Open(next)) continue;
                    visited.Add(next);
                    pending.Enqueue(next);
                }
            }
            return visited;
        }

        /// <summary>DestroyImmediate does not run OnDestroy on edit-mode objects: release the rig's materials explicitly.</summary>
        private static void DestroyRig(GameObject go)
        {
            if (go == null) return;
            var rig = go.GetComponent<Story41Rig>();
            var field = typeof(Story41Rig).GetField("_ownedMaterials", BindingFlags.NonPublic | BindingFlags.Instance);
            if (rig != null && field != null && field.GetValue(rig) is List<Material> mats)
            {
                foreach (var m in mats)
                    if (m != null) Object.DestroyImmediate(m);
                mats.Clear();
            }
            Object.DestroyImmediate(go);
        }
    }
}
