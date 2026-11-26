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
    /// Final QA step 0-A (prep phase, reference D 3.3): on prep courses the
    /// round clock must hold at the full duration until the first accepted
    /// delivery, while order ticket timers keep ticking; the first serve
    /// releases the round clock. Frame waits use Time.captureDeltaTime, so
    /// 75 frames advance game time by ~3 seconds deterministically.
    /// </summary>
    public sealed class Step0PrepTimerPlayModeTests
    {
        private static readonly string[] PrepStages = { "story-1-1", "story-3-1" };

        [UnityTest]
        public IEnumerator RoundClockHoldsUntilFirstServe([ValueSource(nameof(PrepStages))] string stageId)
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                Oc2GameSession.SelectedStageId = stageId;
                Oc2GameSession.SelectedStageTitleOverride = null;
                yield return SceneManager.LoadSceneAsync("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 200, "The round did not start.");

                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(match.Course.timerStartPolicy, Is.EqualTo(TimerStartPolicy.HoldUntilFirstServe));
                Assert.That(match.RoundTimerHeld, Is.True, "A prep course must start with the round clock held.");
                float full = match.Course.roundDurationSeconds;
                Assert.That(match.RemainingSeconds, Is.EqualTo(full).Within(0.01f));
                Assert.That(match.RecipeEngine.ActiveOrders, Is.Not.Empty);
                float ticketAtStart = match.RecipeEngine.ActiveOrders[0].remainingSeconds;

                // ~3 game-seconds of play: round clock frozen, ticket clock ticking.
                for (int i = 0; i < 75; i++) yield return null;
                Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing));
                Assert.That(match.RoundTimerHeld, Is.True);
                Assert.That(match.RemainingSeconds, Is.EqualTo(full).Within(0.01f),
                    "The round clock must not move before the first serve.");
                Assert.That(match.RecipeEngine.ActiveOrders[0].remainingSeconds, Is.LessThan(ticketAtStart - 1f),
                    "Order ticket timers must keep ticking during the prep hold.");

                // The first accepted delivery releases the round clock.
                var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
                var outcome = match.DeliverPlate(recipe.requiredTokens, Vector3.zero);
                Assert.That(outcome.accepted, Is.True, $"First delivery was rejected in {stageId}.");
                Assert.That(match.RoundTimerHeld, Is.False, "The first serve must release the round clock.");

                for (int i = 0; i < 50; i++) yield return null;
                Assert.That(match.RemainingSeconds, Is.LessThan(full - 1f),
                    "The round clock must run after the first serve.");
                TestContext.Progress.WriteLine(
                    $"{stageId}: prep hold verified; clock released at first serve, remaining {match.RemainingSeconds:0.0}s.");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        // Mirrors the save-isolation helper used by the other PlayMode suites:
        // rounds exercise normal progress recording while keeping the active
        // user's save and cloud profile isolated.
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
