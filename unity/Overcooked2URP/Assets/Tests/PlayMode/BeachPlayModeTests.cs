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
    public sealed class BeachPlayModeTests
    {
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13 };

        [UnityTest]
        public IEnumerator PlaysBeachRoundFromWorldMapBeacon([ValueSource(nameof(StageNumbers))] int number)
        {
            string stageId = $"beach-{number:00}";
            using var isolatedSave = new IsolatedSave(stageId);
            float priorCaptureDelta = Time.captureDeltaTime;
            float priorMaximumDelta = Time.maximumDeltaTime;
            float priorTimeScale = Time.timeScale;
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;

            try
            {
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
                Assert.That(match.Course.theme, Is.EqualTo(KitchenTheme.Beach));
                Assert.That(match.Chefs, Has.Count.EqualTo(2));
                Assert.That(match.RemainingSeconds, Is.EqualTo(match.Course.roundDurationSeconds).Within(0.25f));
                foreach (var chef in match.Chefs)
                    Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True,
                        $"Chef {chef.ChefIndex} spawn in {stageId}");
                Assert.That(match.RecipeEngine.ActiveOrders, Is.Not.Empty);

                var firstRecipe = match.RecipeEngine.ActiveOrders[0].recipe;
                // Serve through the director (the real serve path): the prep
                // courses (beach-01/05, HoldUntilFirstServe) only release the
                // round clock on a director delivery, so an engine-direct
                // delivery would leave the timer held forever.
                var serveStation = match.Stations.First(station => station.Spec.kind == StationKind.ServingPass);
                Assert.That(match.DeliverPlate(firstRecipe.requiredTokens, serveStation.transform.position).accepted, Is.True,
                    $"Delivery of {firstRecipe.recipeId} in {stageId}");

                Time.maximumDeltaTime = 1.1f;
                Time.captureDeltaTime = 1f;
                int maxFrames = Mathf.CeilToInt(match.RemainingSeconds) + 90;
                yield return AwaitCondition(() => match.State is KitchenMatchState.Won or KitchenMatchState.Lost,
                    maxFrames, "The beach round never reached its timer result.");
                Assert.That(match.RemainingSeconds, Is.Zero);
                Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1));
                TestContext.Progress.WriteLine($"{stageId}: 1 delivery, "
                    + $"{match.RecipeEngine.ExpiredCount} expired orders, {match.State}.");

                Time.captureDeltaTime = 0.04f;
                match.ReturnToWorldMap();
                yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
                Assert.That(Oc2GameSession.LastWorldMapStageId, Is.EqualTo(stageId));
            }
            finally
            {
                Time.captureDeltaTime = priorCaptureDelta;
                Time.maximumDeltaTime = priorMaximumDelta;
                Time.timeScale = priorTimeScale;
            }
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        // The world-map fade runs on unscaled real time, which Time.captureDeltaTime does
        // not drive (the 2026-11-25 session-bug fix): wait on real time, not frames.
        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private sealed class IsolatedSave : IDisposable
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

            internal IsolatedSave(string stageId)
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
