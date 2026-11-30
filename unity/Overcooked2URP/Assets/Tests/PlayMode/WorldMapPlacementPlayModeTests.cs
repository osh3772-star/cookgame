using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Stage-7 placement-defect regressions on the live world map:
    ///  - the Far coral house and the Blue foreground kiosk hovered above
    ///    the sloped grass (bases never touched the terrain mesh);
    ///  - the Forest hut sat in the middle of the west-branch road;
    ///  - the 13 beach beacons stood on void/water grid cells, so the
    ///    truck could not drive to them and teleports dropped it over
    ///    open sea. They now sit on a kind-3 water-lane lagoon joined to
    ///    the east-coast shore, and the truck must drive there.
    /// </summary>
    public sealed class WorldMapPlacementPlayModeTests
    {
        [UnityTest]
        [Timeout(600000)]
        public IEnumerator HomeValleyHousesAreGroundedAndHutIsOffTheRoad()
        {
            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            yield return null;

            var mapRoot = GameObject.Find("WorldMapConnected");
            Assert.That(mapRoot, Is.Not.Null, "baked world map FBX instance not found");

            AssertGrounded(mapRoot.transform, "Far coral house ");
            AssertGrounded(mapRoot.transform, "Blue foreground kiosk ");

            // The hut (with its pennant) moved north off the road onto the
            // grass plot: its footprint must sample grass (kind 1) only.
            var hut = Collect(mapRoot.transform, "Forest hut ", "Forest pennant ");
            Assert.That(hut.Length, Is.GreaterThan(0), "forest hut group not found");
            Bounds hutBounds = CombinedBounds(hut);
            Assert.That(hutBounds.center.z, Is.GreaterThan(3.2f),
                $"hut should have shifted north off the road (baked centre z~1.97), got {hutBounds.center.z:F2}");

            var sampler = WorldMapTerrainSampler.LoadFromResources();
            for (int i = 0; i <= 2; i++)
            {
                for (int j = 0; j <= 2; j++)
                {
                    float x = Mathf.Lerp(hutBounds.min.x + 0.05f, hutBounds.max.x - 0.05f, i / 2f);
                    float z = Mathf.Lerp(hutBounds.min.z + 0.05f, hutBounds.max.z - 0.05f, j / 2f);
                    var s = sampler.Sample(x, z);
                    Assert.That(s.kind, Is.EqualTo(1),
                        $"hut footprint at ({x:F1},{z:F1}) must be grass (kind 1), got kind {s.kind} (2 = road)");
                }
            }

            AssertGrounded(mapRoot.transform, "Forest hut ", "Forest pennant ");
        }

        [UnityTest]
        [Timeout(600000)]
        public IEnumerator TruckDrivesFromCoastToBeachBeacons()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);

                // Start on land by 1-3 (nearest stage to the south-east
                // shore), then drive the BFS-verified route: coast road ->
                // water-lane entry strip -> beach lagoon -> far beacon.
                map.JumpToStage("story-1-3");
                var truck = map.Truck;
                Assert.That(truck, Is.Not.Null);

                yield return DriveTo(map, new Vector3(2f, 0f, -18f), "coast road");
                yield return DriveTo(map, new Vector3(18f, 0f, -21f), "water-lane entry");
                Assert.That(truck.OnWaterLane, Is.True, "truck should be on the water lane in the entry strip / lagoon");

                yield return DriveTo(map, new Vector3(18f, 0f, -24f), "beach-01");
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("beach-01"),
                    $"expected beach-01 as nearest beacon, got {map.NearestBeacon?.StageId}");
                Assert.That(truck.OnWaterLane, Is.True, "beach lagoon is a water lane (pontoons deployed)");

                yield return DriveTo(map, new Vector3(42f, 0f, -38f), "beach-13");
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("beach-13"),
                    $"expected beach-13 as nearest beacon, got {map.NearestBeacon?.StageId}");

                // Teleport (continue-game path) must also land on a drivable
                // water-lane cell, not over open sea.
                map.JumpToStage("beach-05");
                yield return null;
                var sampler = WorldMapTerrainSampler.LoadFromResources();
                var at = sampler.Sample(truck.transform.position.x, truck.transform.position.z);
                Assert.That(at.kind, Is.EqualTo(3),
                    $"teleported truck must rest on a water-lane cell, got kind {at.kind}");
                Assert.That(truck.OnWaterLane, Is.True);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
            }
        }

        [UnityTest]
        [Timeout(600000)]
        public IEnumerator TruckCrossesPreviouslyBlockedSeaRoutesToWinterAndIslands()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);

                var truck = map.Truck;
                Assert.That(truck, Is.Not.Null);

                // 1. Direct East Coast (W1) -> open sea -> Winter Island (previously blocked at x=12..20, z=-10..-14)
                map.JumpToStage("story-1-2");
                yield return DriveTo(map, new Vector3(14f, 0f, -12f), "east-coast open sea");
                Assert.That(truck.OnWaterLane, Is.True, "truck should float with pontoons in east-coast sea");
                yield return DriveTo(map, new Vector3(22f, 0f, -14f), "winter xmas-01 landfall");
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("xmas-01"),
                    $"expected xmas-01 after sea crossing, got {map.NearestBeacon?.StageId}");
                Assert.That(truck.OnWaterLane, Is.False, "winter island plaza should be solid land");

                // 2. Winter Island -> Northern Strait -> World 3 (previously blocked at z=-5..0)
                yield return DriveTo(map, new Vector3(30f, 0f, -2f), "winter-to-w3 strait");
                Assert.That(truck.OnWaterLane, Is.True, "strait between Winter Island and W3 must be navigable water");
                yield return DriveTo(map, new Vector3(26f, 0f, 5f), "w3 south coast");

                // 3. Direct South-East Sea Shortcut from Mainland to Beach (previously blocked pinhole at x=5..14, z=-21..-26)
                map.JumpToStage("story-1-3");
                yield return DriveTo(map, new Vector3(8f, 0f, -24f), "previously blocked south sea");
                Assert.That(truck.OnWaterLane, Is.True, "south-east sea shortcut must be open water");
                yield return DriveTo(map, new Vector3(18f, 0f, -24f), "beach-01 via direct sea");
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("beach-01"));
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
            }
        }

        private static IEnumerator DriveTo(WorldMapDirector map, Vector3 target, string leg)
        {
            var truck = map.Truck;
            int frames = 0;
            while (frames++ < 1500)
            {
                var p = truck.transform.position;
                float dx = target.x - p.x, dz = target.z - p.z;
                if (dx * dx + dz * dz <= 1.1f * 1.1f)
                {
                    yield break;
                }

                truck.EvalStepTowards(new Vector3(target.x, p.y, target.z), 0.04f);
                yield return null;
            }

            Assert.Fail($"drive leg '{leg}' never reached {target}; truck at {truck.transform.position}");
        }

        private static Transform[] Collect(Transform root, params string[] prefixes)
        {
            var parts = new List<Transform>();
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
            {
                if (t == root)
                {
                    continue;
                }

                if (prefixes.Any(prefix => t.name.StartsWith(prefix, StringComparison.Ordinal)))
                {
                    parts.Add(t);
                }
            }

            return parts.ToArray();
        }

        private static Bounds CombinedBounds(Transform[] group)
        {
            Bounds bounds = default;
            bool has = false;
            foreach (var t in group)
            {
                var r = t.GetComponent<Renderer>();
                if (r == null)
                {
                    continue;
                }

                if (!has)
                {
                    bounds = r.bounds;
                    has = true;
                }
                else
                {
                    bounds.Encapsulate(r.bounds);
                }
            }

            Assert.That(has, Is.True, "group has no renderers");
            return bounds;
        }

        // Independent measurement of the outcome: the terrain surface
        // under the group's footprint is sampled from the map meshes'
        // triangles; the group's base must be embedded into that surface
        // (the runtime seating applies a 0.04 embed) — never hovering
        // above it, never deeply buried.
        private static void AssertGrounded(Transform mapRoot, params string[] prefixes)
        {
            var group = Collect(mapRoot, prefixes);
            Assert.That(group.Length, Is.GreaterThan(0), $"group '{prefixes[0]}' not found");
            Bounds bounds = CombinedBounds(group);
            var groupSet = new HashSet<Transform>(group);

            var tris = new List<Vector3>();
            var expanded = bounds;
            expanded.Expand(new Vector3(0.6f, 2.0f, 0.6f));
            foreach (var mf in mapRoot.GetComponentsInChildren<MeshFilter>(true))
            {
                if (groupSet.Contains(mf.transform) || mf.sharedMesh == null)
                {
                    continue;
                }

                var r = mf.GetComponent<Renderer>();
                if (r == null || !r.bounds.Intersects(expanded) || !mf.sharedMesh.isReadable)
                {
                    continue;
                }

                var verts = mf.sharedMesh.vertices;
                var indices = mf.sharedMesh.triangles;
                var m = mf.transform.localToWorldMatrix;
                for (int i = 0; i + 2 < indices.Length; i += 3)
                {
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i]]));
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i + 1]]));
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i + 2]]));
                }
            }

            float lowest = float.PositiveInfinity;
            for (int i = 0; i <= 4; i++)
            {
                for (int j = 0; j <= 4; j++)
                {
                    float x = Mathf.Lerp(bounds.min.x + 0.05f, bounds.max.x - 0.05f, i / 4f);
                    float z = Mathf.Lerp(bounds.min.z + 0.05f, bounds.max.z - 0.05f, j / 4f);
                    if (TrySurfaceHeight(tris, x, z, bounds.min.y + 0.06f, out float y) && y < lowest)
                    {
                        lowest = y;
                    }
                }
            }

            if (float.IsPositiveInfinity(lowest))
            {
                // Mirror the production fallback: where the FBX terrain
                // meshes are not readable, the baked grid heights are the
                // reference surface.
                var sampler = WorldMapTerrainSampler.LoadFromResources();
                for (int i = 0; i <= 4; i++)
                {
                    for (int j = 0; j <= 4; j++)
                    {
                        float x = Mathf.Lerp(bounds.min.x + 0.05f, bounds.max.x - 0.05f, i / 4f);
                        float z = Mathf.Lerp(bounds.min.z + 0.05f, bounds.max.z - 0.05f, j / 4f);
                        float gy = sampler.Sample(x, z).heightY;
                        if (gy < lowest)
                        {
                            lowest = gy;
                        }
                    }
                }
            }

            Assert.That(float.IsPositiveInfinity(lowest), Is.False,
                $"no terrain surface measured under '{prefixes[0]}'");
            float gap = bounds.min.y - lowest;
            Debug.Log($"WMFIXTEST grounded '{prefixes[0]}' base={bounds.min.y:F3} surfaceLow={lowest:F3} gap={gap:F3}");
            Assert.That(gap, Is.LessThanOrEqualTo(-0.01f),
                $"'{prefixes[0]}' is not seated into the terrain (gap {gap:F3}; baked art sits at gap ~0 and reads as hovering)");
            Assert.That(gap, Is.GreaterThanOrEqualTo(-0.12f),
                $"'{prefixes[0]}' is buried {(-gap):F3} below the terrain");
        }

        private static bool TrySurfaceHeight(List<Vector3> tris, float x, float z, float maxY, out float height)
        {
            height = float.NegativeInfinity;
            bool found = false;
            for (int i = 0; i + 2 < tris.Count; i += 3)
            {
                var a = tris[i];
                var b = tris[i + 1];
                var c = tris[i + 2];
                float denom = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
                if (Mathf.Abs(denom) < 1e-9f)
                {
                    continue;
                }

                float w0 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / denom;
                float w1 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / denom;
                float w2 = 1f - w0 - w1;
                if (w0 < -1e-4f || w1 < -1e-4f || w2 < -1e-4f)
                {
                    continue;
                }

                float y = w0 * a.y + w1 * b.y + w2 * c.y;
                if (y <= maxY && y > height)
                {
                    height = y;
                    found = true;
                }
            }

            return found;
        }

        // Mirrors the save-isolation helper used by the other PlayMode
        // suites: keeps the active user's save and cloud profile isolated.
        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public IsolatedSession()
            {
                var authType = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = authType.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);

                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadLocalSave)
                    PlayerPrefs.SetString(SaveKey, _localSave);
                else
                    PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
