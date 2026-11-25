using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using G = Overcooked.Story42Geometry;

namespace Overcooked.Tests
{
    /// <summary>
    /// Story 4-2 "늪지 뗏목": join/split cycle, raft walkability, portal pads and the runtime rig
    /// (created with Initialize(null, null, null); Step is driven manually, Update/Start never run).
    /// </summary>
    public sealed class Story42GimmickTests
    {
        private const float Eps = 1e-3f;
        private readonly List<UnityEngine.Object> _spawned = new List<UnityEngine.Object>();
        private readonly List<Story42Rig> _rigs = new List<Story42Rig>();

        [TearDown]
        public void TearDown()
        {
            for (int i = 0; i < _rigs.Count; i++)
            {
                if (_rigs[i] != null) _rigs[i].ReleaseMaterials();
            }
            _rigs.Clear();
            for (int i = 0; i < _spawned.Count; i++)
            {
                if (_spawned[i] != null) UnityEngine.Object.DestroyImmediate(_spawned[i]);
            }
            _spawned.Clear();
        }

        private Story42Rig NewRig()
        {
            var go = new GameObject("S42RigTest");
            _spawned.Add(go);
            var rig = go.AddComponent<Story42Rig>();
            _rigs.Add(rig);
            rig.Initialize(null, null, null);
            return rig;
        }

        private ChefController NewChef(Vector3 pos)
        {
            var go = new GameObject("S42ChefTest");
            _spawned.Add(go);
            go.transform.position = pos;
            return go.AddComponent<ChefController>();
        }

        private static void AssertNear(Vector3 actual, Vector3 expected, string message = null)
        {
            Assert.That(Vector2.Distance(new Vector2(actual.x, actual.z), new Vector2(expected.x, expected.z)), Is.LessThan(Eps),
                $"{message} expected {expected} got {actual}");
        }

        // ------------------------------------------------------------------ pure geometry

        [Test]
        public void CycleStartsApartThenJoinsMergesAndSplits()
        {
            Assert.That(G.SeparationAt(0f), Is.EqualTo(G.ApartSeparation));
            Assert.That(G.PhaseAt(0f), Is.EqualTo(Story42RaftPhase.Apart));
            Assert.That(G.PhaseAt(G.JoinStart + 0.1f), Is.EqualTo(Story42RaftPhase.Joining));
            Assert.That(G.PhaseAt(G.RestTime), Is.EqualTo(Story42RaftPhase.Merged));
            Assert.That(G.SeparationAt(G.MergedStart + 0.01f), Is.EqualTo(0f));
            Assert.That(G.SeparationAt(G.RestTime), Is.EqualTo(0f));
            Assert.That(G.PhaseAt(G.SplitStart + 0.5f), Is.EqualTo(Story42RaftPhase.Splitting));
            Assert.That(G.PhaseAt(G.ApartStart + 0.5f), Is.EqualTo(Story42RaftPhase.Apart));
            Assert.That(G.SeparationAt(G.ApartStart + 0.5f), Is.EqualTo(G.ApartSeparation));

            float mid = G.SeparationAt(G.JoinStart + G.JoinDuration * 0.5f);
            Assert.That(mid, Is.GreaterThan(0.05f).And.LessThan(G.ApartSeparation - 0.05f));

            float prev = G.SeparationAt(G.JoinStart);
            for (float t = G.JoinStart; t <= G.MergedStart; t += 0.05f)
            {
                float s = G.SeparationAt(t);
                Assert.That(s, Is.LessThanOrEqualTo(prev + 1e-5f), $"join must close monotonically (t={t})");
                prev = s;
            }
            prev = G.SeparationAt(G.SplitStart);
            for (float t = G.SplitStart; t <= G.ApartStart; t += 0.05f)
            {
                float s = G.SeparationAt(t);
                Assert.That(s, Is.GreaterThanOrEqualTo(prev - 1e-5f), $"split must open monotonically (t={t})");
                prev = s;
            }

            for (float t = 0f; t < G.CyclePeriod; t += 0.7f)
            {
                Assert.That(G.SeparationAt(t + G.CyclePeriod), Is.EqualTo(G.SeparationAt(t)).Within(1e-3f), $"periodic at {t}");
                Assert.That(G.PhaseAt(t + G.CyclePeriod + 0.01f), Is.EqualTo(G.PhaseAt(t + 0.01f)), $"phase periodic at {t}");
            }

            Assert.That(G.IsSplitWarning(G.SplitStart - 1f), Is.True);
            Assert.That(G.IsSplitWarning(G.RestTime), Is.False);
            Assert.That(G.IsSplitWarning(G.SplitStart + 0.1f), Is.False);
            Assert.That(G.MergedDuration, Is.GreaterThanOrEqualTo(8f), "merged window long enough to use the seam");
        }

        [Test]
        public void RestPoseIsMergedAndOneConnectedFloor()
        {
            float restS = G.SeparationAt(G.RestTime);
            Assert.That(G.IsMerged(restS), Is.True);
            for (float x = -5.4f; x <= 5.4f; x += 0.1f)
            for (float z = -3.9f; z <= 3.9f; z += 0.1f)
            {
                Assert.That(G.IsWalkableAtRest(x, z), Is.EqualTo(G.IsWalkable(x, z, restS)), $"({x},{z})");
            }
            Assert.That(G.IsWalkableAtRest(0f, 0f), Is.True, "seam is walkable when merged");
            Assert.That(G.IsWalkableAtRest(0f, 2.3f), Is.True);
            Assert.That(G.IsWalkableAtRest(0f, -2.3f), Is.True);
            Assert.That(G.IsWalkableAtRest(3.4f, 0f), Is.False, "station rim");
            Assert.That(G.IsWalkableAtRest(0f, 2.6f), Is.False, "outer station row");
            Assert.That(G.IsWalkableAtRest(0f, -2.6f), Is.False, "outer station row");
        }

        [Test]
        public void WaterGapIsNotWalkableWhileApart()
        {
            float s = G.ApartSeparation;
            float edge = s + G.SeamInset(s);
            for (int i = 0; i <= 30; i++)
            {
                float x = -3.0f + i * 0.2f;
                for (float z = -edge + 0.01f; z < edge - 0.01f; z += 0.05f)
                {
                    Assert.That(G.IsWalkable(x, z, s), Is.False, $"gap ({x},{z}) must be water");
                }
                Assert.That(G.IsOnRaftA(x, edge + 0.01f, s), Is.True);
                Assert.That(G.IsOnRaftB(x, -edge - 0.01f, s), Is.True);
            }
            Assert.That(G.IsOnRaftA(0f, s + G.WalkDepth - 0.01f, s), Is.True, "raft A carries its full deck north");
            Assert.That(G.IsOnRaftA(0f, s + G.WalkDepth + 0.05f, s), Is.False);
            Assert.That(G.IsOnRaftB(0f, -s - G.WalkDepth + 0.01f, s), Is.True);
            Assert.That(G.IsOnRaftB(0f, -s - G.WalkDepth - 0.05f, s), Is.False);
            Assert.That(G.RaftCenterA(0f).z - G.RaftCenterB(0f).z, Is.EqualTo(G.DeckDepth + 2f * s).Within(1e-4f));
            Assert.That(G.RaftCenterA(G.RestTime).z, Is.EqualTo(G.DeckDepth * 0.5f).Within(1e-4f));
        }

        [Test]
        public void CarryWithRaftMovesRidersAndSeamStandersGoWithTheNearerRaft()
        {
            AssertNear(G.CarryWithRaft(new Vector3(1f, 0f, 1f), 0f, G.ApartSeparation), new Vector3(1f, 0f, 1f + G.ApartSeparation), "A rider");
            AssertNear(G.CarryWithRaft(new Vector3(-1f, 0f, -1f), 0f, G.ApartSeparation), new Vector3(-1f, 0f, -1f - G.ApartSeparation), "B rider");

            Vector3 north = G.CarryWithRaft(new Vector3(0.1f, 0f, 0.02f), 0f, G.ApartSeparation);
            Vector3 south = G.CarryWithRaft(new Vector3(-0.1f, 0f, -0.02f), 0f, G.ApartSeparation);
            Assert.That(G.IsOnRaftA(north.x, north.z, G.ApartSeparation), Is.True, $"north seam stander {north}");
            Assert.That(G.IsOnRaftB(south.x, south.z, G.ApartSeparation), Is.True, $"south seam stander {south}");

            // joining: riders come back to their rest spot
            AssertNear(G.CarryWithRaft(new Vector3(1f, 0f, 1f + G.ApartSeparation), G.ApartSeparation, 0f), new Vector3(1f, 0f, 1f), "A rider joins");
        }

        [Test]
        public void PortalPadsAndExitsSitOnFreeWalkableCellsOfTheirRaft()
        {
            var course = SwampWorldCourses.Build("story-4-2");
            float half = course.gridStep * 0.44f;
            var spots = new[]
            {
                (G.RaftA, G.PortalPadLocalA), (G.RaftA, G.PortalExitLocalA),
                (G.RaftB, G.PortalPadLocalB), (G.RaftB, G.PortalExitLocalB)
            };
            foreach (var (raft, local) in spots)
            {
                foreach (var st in course.stations)
                {
                    float dx = Mathf.Max(0f, Mathf.Abs(local.x - st.position.x) - half);
                    float dz = Mathf.Max(0f, Mathf.Abs(local.y - st.position.z) - half);
                    Assert.That(dx * dx + dz * dz, Is.GreaterThanOrEqualTo(G.ChefRadius * G.ChefRadius),
                        $"{local} is blocked by {st.stationId}");
                }
                foreach (float s in new[] { 0f, 0.01f, 0.05f, 0.3f, G.ApartSeparation })
                {
                    float z = local.y + G.RaftOffsetZ(raft, s);
                    Assert.That(G.IsOnRaft(raft, local.x, z, s), Is.True, $"{local} off raft {raft} at s={s}");
                }
            }

            foreach (float s in new[] { 0f, G.ApartSeparation })
            {
                AssertNear(G.PortalDestination(G.RaftA, s), G.PortalExitB(s), "A pad leads to B");
                AssertNear(G.PortalDestination(G.RaftB, s), G.PortalExitA(s), "B pad leads to A");
                Vector3 ea = G.PortalExitA(s), eb = G.PortalExitB(s);
                Assert.That(G.PortalPadAt(ea.x, ea.z, s), Is.EqualTo(-1), "arrivals step off the pad");
                Assert.That(G.PortalPadAt(eb.x, eb.z, s), Is.EqualTo(-1), "arrivals step off the pad");
                Vector3 pa = G.PortalPadA(s), pb = G.PortalPadB(s);
                Assert.That(G.PortalPadAt(pa.x, pa.z, s), Is.EqualTo(G.RaftA));
                Assert.That(G.PortalPadAt(pb.x, pb.z, s), Is.EqualTo(G.RaftB));
            }

            Assert.That(G.ShouldTeleport(G.PortalDwellSeconds - 0.01f, 0f), Is.False);
            Assert.That(G.ShouldTeleport(G.PortalDwellSeconds, 0f), Is.True);
            Assert.That(G.ShouldTeleport(1f, 0.2f), Is.False, "cooldown blocks the portal");
        }

        [Test]
        public void StationsRideTheRaftNamedByTheirPrefix()
        {
            var course = SwampWorldCourses.Build("story-4-2");
            int a = 0, b = 0;
            foreach (var st in course.stations)
            {
                if (st.stationId.StartsWith("s42_a_")) { a++; Assert.That(st.position.z, Is.GreaterThan(0f), st.stationId); }
                else if (st.stationId.StartsWith("s42_b_")) { b++; Assert.That(st.position.z, Is.LessThan(0f), st.stationId); }
                else Assert.Fail($"{st.stationId} rides no raft");
                Assert.That(Mathf.Abs(st.position.x), Is.LessThanOrEqualTo(G.DeckHalfX), st.stationId);
                Assert.That(Mathf.Abs(st.position.z), Is.LessThanOrEqualTo(G.DeckDepth), st.stationId);
            }
            Assert.That(a, Is.GreaterThan(0));
            Assert.That(b, Is.GreaterThan(0));
            // ref work split: fryers on A, serving hatch / plate return / meat crates on B -> food must cross
            foreach (var st in course.stations)
            {
                if (st.kind == StationKind.Fryer) Assert.That(st.stationId, Does.StartWith("s42_a_"));
                if (st.kind == StationKind.ServingPass || st.kind == StationKind.PlateReturn) Assert.That(st.stationId, Does.StartWith("s42_b_"));
                if (st.kind == StationKind.Crate && (st.crateIngredient == "chicken" || st.crateIngredient == "potato"))
                    Assert.That(st.stationId, Does.StartWith("s42_b_"));
            }
            Assert.That(G.IsWalkableAtRest(course.chef1Spawn.x, course.chef1Spawn.z) && course.chef1Spawn.z > 0f, Is.True, "chef 1 on raft A");
            Assert.That(G.IsWalkableAtRest(course.chef2Spawn.x, course.chef2Spawn.z) && course.chef2Spawn.z < 0f, Is.True, "chef 2 on raft B");
        }

        // ------------------------------------------------------------------ runtime rig

        [Test]
        public void RigStartsApartAndMatchesTheRestPoseWhenMerged()
        {
            var rig = NewRig();
            Assert.That(rig.Separation, Is.EqualTo(G.ApartSeparation));
            Assert.That(rig.Phase, Is.EqualTo(Story42RaftPhase.Apart));
            Assert.That(rig.RaftPivotA.localPosition.z, Is.EqualTo(G.ApartSeparation).Within(1e-4f));
            Assert.That(rig.RaftPivotB.localPosition.z, Is.EqualTo(-G.ApartSeparation).Within(1e-4f));
            Assert.That(rig.IsWalkable(Vector3.zero), Is.False, "water between the rafts at the start");
            Assert.That(rig.StationsOnA + rig.StationsOnB, Is.EqualTo(0));

            rig.Step(G.RestTime, null);
            Assert.That(rig.IsMerged, Is.True);
            Assert.That(rig.Phase, Is.EqualTo(Story42RaftPhase.Merged));
            Assert.That(rig.MergeCount, Is.EqualTo(1));
            Assert.That(rig.RaftPivotA.localPosition.z, Is.EqualTo(0f).Within(1e-4f));
            Assert.That(rig.RaftPivotB.localPosition.z, Is.EqualTo(0f).Within(1e-4f));
            for (float x = -5.2f; x <= 5.2f; x += 0.1f)
            for (float z = -3.8f; z <= 3.8f; z += 0.1f)
            {
                Assert.That(rig.IsWalkable(new Vector3(x, 0f, z)), Is.EqualTo(G.IsWalkableAtRest(x, z)), $"({x},{z})");
            }
        }

        [Test]
        public void RigCarriesChefsWithTheirRaftThroughJoinAndSplit()
        {
            var rig = NewRig();
            float s0 = G.ApartSeparation;
            var a = NewChef(new Vector3(-1.2f, 0f, 1.6f + s0));
            var b = NewChef(new Vector3(0.4f, 0f, -1.6f - s0));
            var chefs = new List<ChefController> { a, b };

            while (rig.Elapsed < G.MergedStart + 0.5f)
            {
                rig.Step(0.05f, chefs);
                Assert.That(rig.IsWalkable(a.transform.position) && rig.IsWalkable(b.transform.position), Is.True, $"t={rig.Elapsed}");
            }
            AssertNear(a.transform.position, new Vector3(-1.2f, 0f, 1.6f), "A rider after join");
            AssertNear(b.transform.position, new Vector3(0.4f, 0f, -1.6f), "B rider after join");

            while (rig.Elapsed < G.ApartStart + 0.5f)
            {
                rig.Step(0.05f, chefs);
                Assert.That(rig.IsWalkable(a.transform.position) && rig.IsWalkable(b.transform.position), Is.True, $"t={rig.Elapsed}");
            }
            AssertNear(a.transform.position, new Vector3(-1.2f, 0f, 1.6f + s0), "A rider after split");
            AssertNear(b.transform.position, new Vector3(0.4f, 0f, -1.6f - s0), "B rider after split");
            Assert.That(rig.TeleportCount, Is.EqualTo(0));
        }

        [Test]
        public void SeamStandersAreKeptOnTheNearerRaftWhenTheRaftsSplit()
        {
            var rig = NewRig();
            rig.Step(G.RestTime, null);
            var north = NewChef(new Vector3(0.2f, 0f, 0.03f));
            var south = NewChef(new Vector3(-0.2f, 0f, -0.03f));
            var chefs = new List<ChefController> { north, south };
            while (rig.Elapsed < G.ApartStart + 0.5f)
            {
                rig.Step(0.05f, chefs);
                Assert.That(rig.IsWalkable(north.transform.position), Is.True, $"north t={rig.Elapsed}");
                Assert.That(rig.IsWalkable(south.transform.position), Is.True, $"south t={rig.Elapsed}");
            }
            Vector3 n = north.transform.position, s = south.transform.position;
            Assert.That(G.IsOnRaftA(n.x, n.z, rig.Separation), Is.True, $"north stander {n}");
            Assert.That(G.IsOnRaftB(s.x, s.z, rig.Separation), Is.True, $"south stander {s}");
            Assert.That(rig.RelocatedChefCount, Is.GreaterThan(0));
        }

        [Test]
        public void ClampKeepsChefsOnTheirRaftUntilTheSeamIsClosed()
        {
            var rig = NewRig();
            float s = rig.Separation;
            Vector3 onA = new Vector3(0f, 0f, s + 0.4f);
            Vector3 onB = new Vector3(0f, 0f, -s - 0.4f);
            Vector3 r = rig.ClampPosition(onA, onB, G.ChefRadius);
            Assert.That(G.IsOnRaftA(r.x, r.z, s), Is.True, "cannot cross open water");
            AssertNear(rig.ClampPosition(onA, onA + new Vector3(0.1f, 0f, 0.1f), G.ChefRadius), onA + new Vector3(0.1f, 0f, 0.1f), "free movement on deck");

            // almost joined: a dash must not hop the last few centimetres of water
            rig.Step(G.JoinStart + 2.6f, null);
            s = rig.Separation;
            Assert.That(G.IsMerged(s), Is.False);
            Assert.That(s, Is.LessThan(0.2f));
            Vector3 nearA = new Vector3(0f, 0f, 2f * s + 0.02f);
            Vector3 nearB = new Vector3(0f, 0f, -2f * s - 0.02f);
            Assert.That(rig.IsWalkable(nearA) && rig.IsWalkable(nearB), Is.True);
            r = rig.ClampPosition(nearA, nearB, G.ChefRadius);
            Assert.That(G.IsOnRaftA(r.x, r.z, s), Is.True, "hop across a narrow gap is blocked");

            // merged: the seam is open floor
            rig.Step(G.MergedStart + 1f - rig.Elapsed, null);
            Assert.That(rig.IsMerged, Is.True);
            Vector3 from = new Vector3(0f, 0f, 0.3f), to = new Vector3(0f, 0f, -0.3f);
            AssertNear(rig.ClampPosition(from, to, G.ChefRadius), to, "walk across the merged seam");
        }

        [Test]
        public void PortalSendsAChefAcrossAfterTheDwellAndRespectsTheCooldown()
        {
            var rig = NewRig();
            float s = rig.Separation;
            var chef = NewChef(G.PortalPadA(s));
            var chefs = new List<ChefController> { chef };

            // walking over the pad (one frame) does not teleport
            rig.Step(0.1f, chefs);
            chef.transform.position = G.PortalExitA(s);
            rig.Step(0.1f, chefs);
            chef.transform.position = G.PortalPadA(s);
            rig.Step(0.1f, chefs);
            rig.Step(0.1f, chefs);
            Assert.That(rig.TeleportCount, Is.EqualTo(0), "dwell restarts after stepping off");
            rig.Step(0.1f, chefs);
            Assert.That(rig.TeleportCount, Is.EqualTo(1));
            AssertNear(chef.transform.position, G.PortalExitB(rig.Separation), "arrives at raft B's pad exit");
            Assert.That(G.IsOnRaftB(chef.transform.position.x, chef.transform.position.z, rig.Separation), Is.True);

            // straight back onto B's pad: blocked by the cooldown for a while
            chef.transform.position = G.PortalPadB(rig.Separation);
            for (int i = 0; i < 10; i++) rig.Step(0.1f, chefs);
            Assert.That(rig.TeleportCount, Is.EqualTo(1), "cooldown");
            for (int i = 0; i < 15 && rig.TeleportCount == 1; i++) rig.Step(0.1f, chefs);
            Assert.That(rig.TeleportCount, Is.EqualTo(2));
            AssertNear(chef.transform.position, G.PortalExitA(rig.Separation), "back on raft A");
            Assert.That(rig.Phase, Is.EqualTo(Story42RaftPhase.Apart), "test ran while apart");
        }

        [Test]
        public void PortalAlsoWorksWhileMerged()
        {
            var rig = NewRig();
            rig.Step(G.RestTime, null);
            var chef = NewChef(G.PortalPadB(0f));
            var chefs = new List<ChefController> { chef };
            for (int i = 0; i < 4; i++) rig.Step(0.1f, chefs);
            Assert.That(rig.TeleportCount, Is.EqualTo(1));
            AssertNear(chef.transform.position, G.PortalExitA(0f), "merged teleport");
        }

        [Test]
        public void SurfaceParentAndPortalVisualsFollowTheRafts()
        {
            var rig = NewRig();
            float s = rig.Separation;
            Assert.That(rig.GetSurfaceParent(new Vector3(0f, 0f, s + 1f)), Is.SameAs(rig.RaftPivotA));
            Assert.That(rig.GetSurfaceParent(new Vector3(0f, 0f, -s - 1f)), Is.SameAs(rig.RaftPivotB));
            Assert.That(rig.GetSurfaceParent(Vector3.zero), Is.Null, "water gap");
            Assert.That(rig.GetSurfaceParent(new Vector3(8f, 0f, 0f)), Is.Null);

            Assert.That(rig.PortalVisual(G.RaftA).IsChildOf(rig.RaftPivotA), Is.True);
            Assert.That(rig.PortalVisual(G.RaftB).IsChildOf(rig.RaftPivotB), Is.True);
            AssertNear(rig.PortalVisual(G.RaftA).position, G.PortalPadA(s), "pad A visual");
            AssertNear(rig.PortalVisual(G.RaftB).position, G.PortalPadB(s), "pad B visual");

            rig.Step(G.RestTime, null);
            Assert.That(rig.GetSurfaceParent(new Vector3(0f, 0f, 0.05f)), Is.SameAs(rig.RaftPivotA));
            Assert.That(rig.GetSurfaceParent(new Vector3(0f, 0f, -0.05f)), Is.SameAs(rig.RaftPivotB));
            AssertNear(rig.PortalVisual(G.RaftA).position, G.PortalPadA(0f), "pad A visual merged");
            AssertNear(rig.PortalVisual(G.RaftB).position, G.PortalPadB(0f), "pad B visual merged");
        }

        [Test]
        public void NoChefIsEverLeftOnWaterOverTwoFullCycles()
        {
            var rig = NewRig();
            float s0 = rig.Separation;
            var chefs = new List<ChefController>
            {
                NewChef(new Vector3(-0.3f, 0f, s0 + 0.3f)),
                NewChef(new Vector3(2.5f, 0f, s0 + 2.2f)),
                NewChef(new Vector3(0.3f, 0f, -s0 - 0.3f)),
                NewChef(new Vector3(-2.5f, 0f, -s0 - 2.2f))
            };
            int[] startRaft = new int[chefs.Count];
            for (int i = 0; i < chefs.Count; i++) startRaft[i] = G.RaftIndexOf(chefs[i].transform.position.z);

            float[] dts = { 0.016f, 0.033f, 0.05f, 0.021f };
            int k = 0;
            while (rig.Elapsed < G.CyclePeriod * 2f)
            {
                rig.Step(dts[k++ % dts.Length], chefs);
                for (int i = 0; i < chefs.Count; i++)
                {
                    Vector3 p = chefs[i].transform.position;
                    Assert.That(rig.IsWalkable(p), Is.True, $"chef {i} on water at t={rig.Elapsed}: {p}");
                    if (!rig.IsMerged)
                        Assert.That(G.IsOnRaft(startRaft[i], p.x, p.z, rig.Separation), Is.True, $"chef {i} switched raft at t={rig.Elapsed}");
                }
            }
            Assert.That(rig.MergeCount, Is.EqualTo(2));
        }

        [Test]
        public void RigIsDeterministic()
        {
            var r1 = NewRig();
            var r2 = NewRig();
            float[] dts = { 0.02f, 0.13f, 0.5f, 0.007f, 1.1f };
            for (int i = 0; i < 80; i++)
            {
                r1.Step(dts[i % dts.Length], null);
                r2.Step(dts[i % dts.Length], null);
                Assert.That(r1.Separation, Is.EqualTo(r2.Separation));
                Assert.That(r1.Phase, Is.EqualTo(r2.Phase));
            }
        }
    }
}
