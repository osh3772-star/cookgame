using System;
using System.Collections;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// World 4 end-to-end: enter each stage from the world-map beacon, wait for the round to start, then simulate
    /// ~45 s of play while asserting chefs never leave the playable surface and the stage gimmick visibly acts.
    /// Set OC2_WORLD4_QA_ARTIFACTS to a folder to also save start/mid 1280x720 captures for visual review.
    /// </summary>
    public sealed class World4PlayModeTests
    {
        private const string SaveKey = "oc2_urp_save_v1";
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;
        private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6 };

        [UnityTest]
        public IEnumerator EnterFromWorldMapAndRunGimmick([ValueSource(nameof(StageNumbers))] int stage)
        {
            string stageId = $"story-4-{stage}";
            string captureDirectory = Environment.GetEnvironmentVariable("OC2_WORLD4_QA_ARTIFACTS");
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            try
            {
                Time.captureDeltaTime = 0.04f;
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;

                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon, Is.Not.Null, stageId);
                Assert.That(map.NearestBeacon.StageId, Is.EqualTo(stageId));
                Assert.That(map.NearestBeacon.IsHighlightPlayable, Is.True, "World 4 beacons should be highlighted as playable");
                map.LaunchStage();

                yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150, "Ready countdown did not complete");
                yield return null;

                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(SwampWorldCourses.IsWorld4Theme(match.Course.theme), Is.True);
                Assert.That(match.ActiveRig, Is.Not.Null);
                Assert.That(match.ActiveRig.GetType().Name, Is.EqualTo($"Story4{stage}Rig"));
                Assert.That(match.Chefs.Count, Is.EqualTo(2));
                Assert.That(match.Stations.Count, Is.EqualTo(match.Course.stations.Length));
                AssertChefsOnPlayableSurface(match);
                Capture(captureDirectory, stageId, "start");

                var probe = World4GimmickProbe.Begin(stage, match);

                // ~45 s of simulated play at 0.1 s steps (partner AI off, chefs idle unless the probe drives them).
                Time.captureDeltaTime = 0.1f;
                for (int frame = 0; frame < 450; frame++)
                {
                    probe.Tick(match, frame * 0.1f);
                    yield return null;
                    Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing));
                    AssertChefsOnPlayableSurface(match);
                    if (frame == 220) Capture(captureDirectory, stageId, "mid");
                }

                probe.AssertObserved(match);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
            }
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        // The world-map fade (WorldMapHudView.FadeOutAndRun) runs on unscaled real time, which Time.captureDeltaTime does
        // not drive. A frame budget times out once the editor is warm and batch frames take ~1 ms, so wait on real time.
        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private static void AssertChefsOnPlayableSurface(KitchenMatchDirector match)
        {
            foreach (var chef in match.Chefs)
                Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True,
                    $"{match.Course.stageId} chef {chef.ChefIndex} at {chef.transform.position}");
        }

        private static void Capture(string directory, string stageId, string phase)
        {
            if (string.IsNullOrWhiteSpace(directory))
                return;

            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            var target = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, mipChain: false);
            var previousTarget = camera.targetTexture;
            var previousActive = RenderTexture.active;
            try
            {
                camera.targetTexture = target;
                Canvas.ForceUpdateCanvases();
                var request = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True, "The capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);
                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                Directory.CreateDirectory(directory);
                File.WriteAllBytes(Path.Combine(directory, $"{stageId}-{phase}.png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
        }

        // Keeps the player's save and cloud profile untouched while the rounds record progress.
        private sealed class IsolatedSession : IDisposable
        {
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
