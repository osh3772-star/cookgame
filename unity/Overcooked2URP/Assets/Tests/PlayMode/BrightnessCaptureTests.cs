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
    /// One-off before/after capture set for the 2026-11-29 global object
    /// brightness pass. Renders the live gameplay camera (post-processing
    /// included) for a bright outdoor stage, the user-reported swamp stage
    /// 8-2, the darkest ambient theme (MineChasm) and the separate
    /// CityMarket night lighting path, then logs the effective lighting
    /// values so the frames can be tied to measured settings.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2bright_captures\<tag>\<stageId>.png where
    /// <tag> comes from C:\Users\eric5\oc2bright_tag.txt (default "run").
    /// </summary>
    [Category("BrightnessCapture")]
    public sealed class BrightnessCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;
        private static readonly string[] StageIds =
        {
            "story-1-1",        // bright outdoor
            "story-8-2",        // user-reported swamp stage (default lighting branch)
            "story-2-4",        // MineChasm: darkest trilight ambient + fog
            "city-market-3-5",  // CityMarket night station: separate lighting path
        };

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator CaptureBrightnessSet()
        {
            string tag = "run";
            string tagPath = @"C:\Users\eric5\oc2bright_tag.txt";
            if (File.Exists(tagPath))
            {
                string fromFile = File.ReadAllText(tagPath).Trim();
                if (!string.IsNullOrEmpty(fromFile)) tag = fromFile;
            }
            string outDir = Path.Combine(@"C:\Users\eric5\oc2bright_captures", tag);
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            // Deterministic game-time advance per frame, mirroring the other
            // PlayMode suites: the round countdown is time-based, so raw
            // batch frames (~1 ms each) never reach Playing.
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                bool first = true;
                foreach (string stageId in StageIds)
                {
                    yield return LoadStage(stageId);
                    if (first)
                    {
                        first = false;
                        yield return WaitForShaderWarmup();
                    }
                    // Let the round settle (countdown banners clear, ambient
                    // props running) before grabbing the frame.
                    double settleUntil = Time.realtimeSinceStartupAsDouble + 2.5d;
                    while (Time.realtimeSinceStartupAsDouble < settleUntil) yield return null;

                    LogEffectiveLighting(stageId);
                    Capture(outDir, stageId);
                }
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
            Debug.Log($"[BRIGHT] DONE tag={tag} dir={outDir}");
        }

        private static void LogEffectiveLighting(string stageId)
        {
            var key = GameObject.Find("KeyLight")?.GetComponent<Light>();
            var fill = GameObject.Find("FillLight")?.GetComponent<Light>();
            float exposure = float.NaN;
            var volume = UnityEngine.Object.FindAnyObjectByType<Volume>();
            if (volume != null && volume.profile != null &&
                volume.profile.TryGet(out ColorAdjustments adjustments))
            {
                exposure = adjustments.postExposure.value;
            }
            Debug.Log(
                $"[BRIGHT] {stageId} sky={RenderSettings.ambientSkyColor} " +
                $"eq={RenderSettings.ambientEquatorColor} gnd={RenderSettings.ambientGroundColor} " +
                $"key={(key != null ? key.intensity.ToString("F2") : "?")} " +
                $"fill={(fill != null ? fill.intensity.ToString("F2") : "?")} " +
                $"fog={RenderSettings.fog} {RenderSettings.fogStartDistance:F0}-{RenderSettings.fogEndDistance:F0} " +
                $"postExposure={exposure:F2}");
        }

        private static IEnumerator WaitForShaderWarmup()
        {
            var shaderUtilType = Type.GetType("UnityEditor.ShaderUtil, UnityEditor");
            var compilingProp = shaderUtilType?.GetProperty("anythingCompiling", BindingFlags.Public | BindingFlags.Static);
            for (int w = 0; w < 120; w++)
            {
                yield return null;
                bool compiling = compilingProp != null && (bool)compilingProp.GetValue(null);
                if (!compiling && w >= 10) break;
            }
        }

        private static KitchenMatchDirector _loadedMatch;

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return Await(() => match.State == KitchenMatchState.Playing, 900, "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            _loadedMatch = match;
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static void Capture(string directory, string stageId)
        {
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
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True,
                    "The capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);

                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                var center = png.GetPixel(CaptureWidth / 2, CaptureHeight / 2);
                Assert.That(center.maxColorComponent, Is.GreaterThan(0.02f), "The frame appears unrendered");

                File.WriteAllBytes(Path.Combine(directory, $"{stageId}.png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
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
