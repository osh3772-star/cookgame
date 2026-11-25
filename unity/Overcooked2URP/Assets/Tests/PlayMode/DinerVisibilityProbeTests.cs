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
    /// Temporary probe (Muse follow-up 2026-11-26, deleted after verification): the seated miner diners on
    /// story-2-4 / story-2-5 and the 4-6 table diners must exist, render with real bounds, and sit inside the
    /// game camera view. Captures go to OC2_DINER_PROBE_DIR when set.
    /// </summary>
    public sealed class DinerVisibilityProbeTests
    {
        private const string SaveKey = "oc2_urp_save_v1";
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;
        private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
        private static readonly string[] Stages = { "story-2-4", "story-2-5", "story-4-6" };

        [UnityTest]
        public IEnumerator DinerVisible([ValueSource(nameof(Stages))] string stageId)
        {
            string captureDirectory = Environment.GetEnvironmentVariable("OC2_DINER_PROBE_DIR");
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
                map.LaunchStage();

                yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150, "Ready countdown did not complete");
                yield return null;
                Assert.That(match.Course.stageId, Is.EqualTo(stageId));

                string dinerName = stageId == "story-4-6" ? "SeatedDiner" : "MineSeatedDiner";
                var diners = UnityEngine.Object.FindObjectsByType<GameObject>(FindObjectsSortMode.None)
                    .Where(go => go.name == dinerName).ToArray();
                Assert.That(diners.Length, Is.GreaterThanOrEqualTo(1), $"{stageId}: no {dinerName} in scene");

                var camera = Camera.main;
                Assert.That(camera, Is.Not.Null);
                foreach (var diner in diners)
                {
                    var renderers = diner.GetComponentsInChildren<Renderer>(true);
                    Assert.That(renderers.Length, Is.GreaterThanOrEqualTo(1), $"{stageId}: {dinerName} has no renderer");
                    Bounds b = renderers[0].bounds;
                    for (int i = 1; i < renderers.Length; i++) b.Encapsulate(renderers[i].bounds);
                    Vector3 vp = camera.WorldToViewportPoint(b.center);
                    TestContext.Progress.WriteLine(
                        $"PROBE {stageId} {dinerName} wp={diner.transform.position} bounds c={b.center} s={b.size} viewport=({vp.x:F3},{vp.y:F3},{vp.z:F1})");
                    Assert.That(b.size.y, Is.GreaterThan(0.3f), $"{stageId}: {dinerName} bounds too flat {b.size}");
                    Assert.That(vp.z, Is.GreaterThan(0f), $"{stageId}: {dinerName} behind camera");
                }

                Capture(captureDirectory, stageId, "probe");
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

        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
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
