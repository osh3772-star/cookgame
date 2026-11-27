using System;
using System.Collections;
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
    /// Beach follow-up verification (after final QA step 6): the three
    /// gimmicks that waited on the shared step 4/5 components, driven
    /// through the same entry points real input uses - the joystick drive
    /// interface the chef controller routes movement into (5-1 pattern),
    /// an empty-handed button interaction (6-3 pattern), and the
    /// extinguisher spray path against the floor-fire rig (5-2 pattern).
    /// </summary>
    public sealed class BeachFollowUpPlayModeTests
    {
        [UnityTest]
        public IEnumerator Beach06JoystickRaftCarriesStationsAndChefBetweenShores()
        {
            yield return LaunchStage("beach-06");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var rig = match.ActiveRig as BeachRig;
            Assert.That(rig, Is.Not.Null);
            Assert.That(rig.HasRaft, Is.True, "beach-06 must build its raft deck.");
            var joystickRig = match.ActiveRig as IJoystickRig;
            Assert.That(joystickRig, Is.Not.Null, "The beach rig must expose the joystick drive.");

            var lever = match.Stations.Single(s => s.Spec.stationId == "beach06_lever");
            var bbq = match.Stations.Single(s => s.Spec.stationId == "beach06_bbq");
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);

            // The channel is water: only the shores and the raft itself can
            // be stood on.
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, 2.0f)), Is.False,
                "Open water north of the raft must not be walkable.");
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, 3.1f)), Is.True, "North shore.");
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, -3.1f)), Is.True, "South shore.");

            // Park the chef on the raft and drive north: stations and the
            // chef ride the deck, and the docked raft bridges the gap.
            chef.transform.position = new Vector3(2.5f, 0f, 0f);
            float bbqZ = bbq.transform.position.z;
            float chefZ = chef.transform.position.z;
            for (int i = 0; i < 10; i++)
            {
                joystickRig.DriveJoystick(chef, lever, Vector2.up, 0.32f);
                yield return null;
            }
            Assert.That(rig.RaftZ, Is.GreaterThan(0.9f), "The lever drive did not move the raft.");
            Assert.That(bbq.transform.position.z, Is.GreaterThan(bbqZ + 0.5f),
                "The BBQ station did not ride the raft.");
            Assert.That(chef.transform.position.z, Is.GreaterThan(chefZ + 0.5f),
                "The chef standing on the raft was not carried.");
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, 2.0f)), Is.True,
                "Docked at the north shore, the raft must bridge the gap.");

            for (int i = 0; i < 20; i++)
            {
                joystickRig.DriveJoystick(chef, lever, Vector2.down, 0.32f);
                yield return null;
            }
            Assert.That(rig.RaftZ, Is.LessThan(-0.9f), "The raft did not reach the south dock.");
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, -2.0f)), Is.True,
                "Docked at the south shore, the raft must bridge the gap.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator Beach11ButtonRotatesBothIngredientStands()
        {
            yield return LaunchStage("beach-11");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var rig = match.ActiveRig as BeachRig;
            Assert.That(rig, Is.Not.Null);
            var flour = match.Stations.Single(s => s.Spec.stationId == "beach11_crate_flour");
            var button = match.Stations.Single(s => s.Spec.stationId == "beach11_button_n");
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);

            Assert.That(rig.StandYawDeg, Is.EqualTo(0f));
            Assert.That(flour.transform.position.x, Is.EqualTo(-3.72f).Within(0.05f));
            Assert.That(flour.transform.position.z, Is.EqualTo(0f).Within(0.05f));
            // Pool water refuses feet; the stand deck itself can be used.
            Assert.That(match.IsPositionWalkable(new Vector3(-3.1f, 0f, 0.95f)), Is.False,
                "The pool around the west stand must not be walkable.");
            Assert.That(match.IsPositionWalkable(new Vector3(-4.0f, 0f, 0f)), Is.True,
                "The west stand's deck must be walkable.");

            // Real input path: face the far-side button empty-handed and
            // interact - the rig hook queues a quarter turn.
            FaceStation(match, chef, button);
            chef.TriggerInteract();
            Assert.That(rig.StandRotationCount, Is.EqualTo(1), "The button press did not reach the rig.");
            yield return AwaitCondition(() => rig.StandTargetYawDeg - rig.StandYawDeg < 0.5f, 150,
                "The stands never finished their quarter turn.");
            Assert.That(rig.StandTargetYawDeg, Is.EqualTo(90f));

            // The flour crate rode from the west slot to the north slot of
            // the west stand.
            Assert.That(flour.transform.position.x, Is.EqualTo(-3.1f).Within(0.05f),
                "The flour crate did not ride the rotating stand.");
            Assert.That(flour.transform.position.z, Is.EqualTo(0.62f).Within(0.05f),
                "The flour crate did not ride the rotating stand.");
            // With the deck turned, the walkable slot moved with it.
            Assert.That(match.IsPositionWalkable(new Vector3(-3.1f, 0f, 0.95f)), Is.True,
                "After the turn, the deck's north slot must be walkable.");
            Assert.That(match.IsPositionWalkable(new Vector3(-4.0f, 0f, 0f)), Is.False,
                "After the turn, the pool west of the stand is water again.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator Beach10FloorFireIgnitesBlocksAndExtinguishes()
        {
            yield return LaunchStage("beach-10");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var fireRig = match.ActiveRig as IFloorFireRig;
            Assert.That(fireRig, Is.Not.Null, "The beach rig must expose the floor-fire path.");
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);

            // First ignition is scheduled at 30 s; run game time faster.
            Time.captureDeltaTime = 0.32f;
            yield return AwaitCondition(() => fireRig.AnyBurning, 300,
                "The beach-10 floor fire never ignited.");
            Vector3 zone = fireRig.FirstBurningZoneCenter;
            Assert.That(match.IsPositionWalkable(zone), Is.False,
                "A burning zone must block its tile.");

            var extinguisher = match.Stations.Single(s => s.Spec.stationId == "beach10_work_s");
            FaceStation(match, chef, extinguisher);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.FireExtinguisher),
                "The work counter did not hand over the extinguisher.");

            // Spray down whichever zones are burning (5-2 pattern): stand
            // next to the burning zone, face it, and work the extinguisher.
            bool sawToolPose = false;
            for (int i = 0; i < 60 && fireRig.AnyBurning; i++)
            {
                Vector3 zoneCenter = fireRig.FirstBurningZoneCenter;
                Vector3 flat = chef.transform.position - zoneCenter;
                flat.y = 0f;
                if (flat.magnitude > 1.3f)
                {
                    bool placed = false;
                    for (int direction = 0; direction < 16 && !placed; direction++)
                    {
                        Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                        Vector3 approach = zoneCenter + outward * 1.0f;
                        approach.y = chef.transform.position.y;
                        if (!match.IsPositionWalkable(approach)) continue;
                        chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                        placed = true;
                    }
                    Assert.That(placed, Is.True, "No playable position next to the burning zone.");
                }
                chef.TriggerWork(0.4f);
                if (chef.IsUsingTool) sawToolPose = true;
                yield return null;
            }
            Assert.That(sawToolPose, Is.True,
                "Spraying the extinguisher never raised the tool-use pose (IsUsingTool).");
            Assert.That(fireRig.AnyBurning, Is.False, "The extinguisher did not clear the floor fires.");
            chef.TriggerWork(0.4f);
            Assert.That(chef.IsUsingTool, Is.False,
                "The tool-use pose must clear once nothing is burning.");
            Time.captureDeltaTime = 0.04f;
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator Beach10WaterGunDousesFloorFireInItsCone()
        {
            yield return LaunchStage("beach-10");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var fireRig = match.ActiveRig as IFloorFireRig;
            Assert.That(fireRig, Is.Not.Null, "The beach rig must expose the floor-fire path.");
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);

            // First ignition is scheduled at 30 s; run game time faster.
            Time.captureDeltaTime = 0.32f;
            yield return AwaitCondition(() => fireRig.AnyBurning, 300,
                "The beach-10 floor fire never ignited.");

            var gun = match.Stations.Single(s => s.Spec.stationId == "beach10_gun");
            FaceStation(match, chef, gun);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.WaterGun),
                "The gun counter did not hand over the water gun.");

            bool sawGunToolPose = false;
            // Spray the burning zones down with the gun. The chef stands
            // 2.2 m off the zone centre - far outside the extinguisher
            // point path's reach, well inside the gun's 3.4 m cone - so a
            // clear can only come through the cone path.
            for (int i = 0; i < 60 && fireRig.AnyBurning; i++)
            {
                Vector3 zoneCenter = fireRig.FirstBurningZoneCenter;
                Vector3 flat = chef.transform.position - zoneCenter;
                flat.y = 0f;
                if (flat.magnitude > 2.5f || flat.magnitude < 1.9f)
                {
                    bool placed = false;
                    for (int direction = 0; direction < 16 && !placed; direction++)
                    {
                        Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                        Vector3 approach = zoneCenter + outward * 2.2f;
                        approach.y = chef.transform.position.y;
                        if (!match.IsPositionWalkable(approach)) continue;
                        chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                        placed = true;
                    }
                    Assert.That(placed, Is.True, "No playable position in cone range of the burning zone.");
                }
                Vector3 aim = zoneCenter - chef.transform.position;
                aim.y = 0f;
                if (aim.sqrMagnitude > 0.001f)
                    chef.transform.rotation = Quaternion.LookRotation(aim.normalized);
                chef.TriggerWork(0.4f);
                if (chef.IsUsingTool) sawGunToolPose = true;
                yield return null;
            }
            Assert.That(sawGunToolPose, Is.True,
                "Spraying the water gun never raised the tool-use pose (IsUsingTool).");
            Assert.That(fireRig.AnyBurning, Is.False, "The water gun did not clear the floor fires.");
            Time.captureDeltaTime = 0.04f;
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        // ---- Driving helpers (step 2 / step 6 PlayMode harness pattern) ----

        private static void FaceStation(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 0.94f, 1.12f, 0.76f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    if (!match.IsPositionWalkable(approach))
                        continue;

                    float halfStation = match.Course.gridStep * 0.44f;
                    bool overlapsStation = match.Stations.Any(other =>
                    {
                        Vector3 delta = approach - other.transform.position;
                        float dx = Mathf.Max(0f, Mathf.Abs(delta.x) - halfStation);
                        float dz = Mathf.Max(0f, Mathf.Abs(delta.z) - halfStation);
                        return Mathf.Abs(delta.y) < 0.5f && dx * dx + dz * dz < 0.28f * 0.28f;
                    });
                    if (overlapsStation)
                        continue;

                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station)
                        return;
                }
            }
            Assert.Fail($"No playable interaction position around {station.Spec.stationId} at {center}.");
        }

        // ---- Stage launch (same world-map path as the beach suites) ----

        private IEnumerator LaunchStage(string stageId)
        {
            _saveHolder = new ProcessIsolatedSave(stageId);
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage(stageId);
            Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
            Assert.That(map.IsStageLocked(stageId), Is.False);
            map.TryLaunchStage(stageId);
            yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150,
                "The ready countdown did not start the round.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
        }

        private ProcessIsolatedSave _saveHolder;

        [TearDown]
        public void RestoreSave()
        {
            _saveHolder?.Dispose();
            _saveHolder = null;
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private sealed class ProcessIsolatedSave : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            internal ProcessIsolatedSave(string stageId)
            {
                var auth = AppDomain.CurrentDomain.GetAssemblies().Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = auth.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);

                var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
                int index = Array.FindIndex(stages, stage => stage.id == stageId);
                Assert.That(index, Is.GreaterThan(0), $"Missing {stageId} map stage.");
                var save = new Oc2SavePayload { partnerAiEnabled = false };
                save.records.Add(new StageRecord { stageId = stages[index - 1].id, bestStars = 1 });
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, save);
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadSave)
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
