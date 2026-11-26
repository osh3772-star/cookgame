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
    /// Final QA step 2 follow-up PlayMode verification for story 1-3's
    /// east sushi belt: the belt scenery is built along the east wall,
    /// chefs are kept west of its inner edge (the reference work floor
    /// ends at the right counter column), and the right column itself -
    /// cucumber crate included - stays fully usable from the west.
    /// </summary>
    public sealed class Story13BeltPlayModeTests
    {
        [UnityTest]
        public IEnumerator Story13BeltDressesTheEastStripAndBlocksChefs()
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadStage("story-1-3");
                var match = _loadedMatch;
                var rig = match.ActiveRig as IStory13BeltRig;
                Assert.That(rig, Is.Not.Null, "Story 1-3 must run under the sushi belt rig.");
                Assert.That(rig.BeltRoot, Is.Not.Null, "The belt scenery was not built.");
                Assert.That(rig.BeltRoot.childCount, Is.GreaterThanOrEqualTo(9),
                    "Expected 4 belt panels, 4 tops, the centre seam and 2 fish emblems.");

                // The strip itself is not work floor; the kitchen side is.
                Assert.That(match.IsPositionWalkable(new Vector3(4.0f, 0f, 0f)), Is.False,
                    "The belt strip must not be walkable.");
                Assert.That(match.IsPositionWalkable(new Vector3(3.0f, 0f, 0f)), Is.True,
                    "The floor west of the belt must stay walkable.");

                // Walk the south lane east: without the belt the chef would
                // reach the room clamp (halfX - radius = 3.97); the belt
                // must stop the chef at its inner edge instead.
                var chef = match.Chefs[0];
                chef.SetExternalControl(true);
                chef.transform.position = new Vector3(-1.0f, 0f, -3.0f);
                var eastTarget = new Vector3(match.Course.halfX, 0f, -3.0f);
                for (int i = 0; i < 40; i++)
                    chef.StepMoveToward(eastTarget, 0.1f);
                Assert.That(chef.transform.position.x, Is.LessThan(Story13BeltGeometry.BeltWestEdgeX - 0.2f),
                    "The chef walked into the belt strip.");
                Assert.That(chef.transform.position.x, Is.GreaterThan(Story13BeltGeometry.BeltWestEdgeX - 0.45f),
                    "The chef stopped well short of the belt - the clamp is too aggressive.");

                // The right column still works from the west: take a
                // cucumber out of its crate.
                var crate = Station(match, "s13_crate_cucumber");
                FaceStation(match, chef, crate);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("cucumber"),
                    "The cucumber crate on the right column is no longer reachable.");
                chef.SetExternalControl(false);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        // ---- driving helpers (real interaction path, mirrored from the
        // step 2 PlayMode suite) ----

        private static KitchenStation Station(KitchenMatchDirector match, string stationId)
            => match.Stations.First(s => s.Spec.stationId == stationId);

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

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static KitchenMatchDirector _loadedMatch;

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return Await(() => match.State == KitchenMatchState.Playing, 200, "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            _loadedMatch = match;
        }

        // Mirrors the save-isolation helper used by the other PlayMode suites.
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
