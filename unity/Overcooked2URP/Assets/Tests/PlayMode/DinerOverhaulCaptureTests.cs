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
    /// End-to-end visual & functional verification suite for the 100x Customer Overhaul.
    /// Loads every major customer showcase stage in Unity 6.3 URP, verifies zero broken/magenta
    /// materials, verifies Oc2DinerLifeController + Animator playback & CelebrateAll reactions,
    /// and writes 1920x1080 URP screenshots for human/agent inspection.
    /// Explicit: only runs when selected by filter.
    /// </summary>
    [Category("DinerOverhaulCapture")]
    public sealed class DinerOverhaulCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1800000)]
        public IEnumerator CaptureAllCustomerStagesAndVerify()
        {
            string outDir = @"C:\Users\eric5\.gemini\antigravity\brain\46026509-888a-40e4-9330-d28cb57a184a\scratch\unity_captures";
            Directory.CreateDirectory(outDir);

            string[] stages =
            {
                "story-1-1",
                "story-2-1",
                "story-2-2",
                "story-2-3",
                "story-2-6",
                "story-3-1",
                "story-4-1",
                "story-4-6",
                "story-5-1",
                "story-6-4",
                "story-6-5",
                "xmas-01",
            };

            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            var failures = new System.Collections.Generic.List<string>();
            try
            {
                bool warmed = false;
                foreach (string stageId in stages)
                {
                    yield return LoadStage(stageId);
                    if (!warmed)
                    {
                        yield return WaitForShaderWarmup();
                        warmed = true;
                    }

                    // Sample skeletal bone rotations before & after ticking 20 frames to prove real bone motion!
                    var controllers = UnityEngine.Object.FindObjectsByType<Oc2DinerLifeController>(FindObjectsSortMode.None);
                    var tracked = new System.Collections.Generic.List<(string name, System.Collections.Generic.List<(Transform bone, Quaternion startRot)> bones)>();
                    foreach (var ctrl in controllers)
                    {
                        var list = new System.Collections.Generic.List<(Transform bone, Quaternion startRot)>();
                        foreach (var tr in ctrl.GetComponentsInChildren<Transform>(true))
                        {
                            string n = tr.name;
                            if (n == "head" || n == "chest" || n == "spine" || n == "pelvis" ||
                                n.IndexOf("Spine", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                n.IndexOf("Head", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                n.IndexOf("Arm", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                list.Add((tr, tr.localRotation));
                            }
                        }
                        if (list.Count > 0) tracked.Add((ctrl.name, list));
                    }

                    // Let idle animation tick ~20 frames
                    for (int f = 0; f < 20; f++) yield return null;

                    int movingControllers = 0;
                    foreach (var item in tracked)
                    {
                        bool moved = false;
                        foreach (var b in item.bones)
                        {
                            if (b.bone != null && Quaternion.Angle(b.startRot, b.bone.localRotation) > 0.05f)
                            {
                                moved = true;
                                break;
                            }
                        }
                        if (moved) movingControllers++;
                        else Debug.LogWarning($"[DINER_QA] {stageId} static rig: {item.name}");
                    }

                    int animCount = 0;
                    int badShaderCount = 0;
                    foreach (var ctrl in controllers)
                    {
                        var anims = ctrl.GetComponentsInChildren<Animator>(true);
                        foreach (var a in anims)
                        {
                            if (a.runtimeAnimatorController != null) animCount++;
                        }
                        var rends = ctrl.GetComponentsInChildren<Renderer>(true);
                        foreach (var r in rends)
                        {
                            foreach (var m in r.sharedMaterials)
                            {
                                if (m == null || m.shader == null || m.shader.name.Contains("Hidden/InternalErrorShader"))
                                {
                                    badShaderCount++;
                                    Debug.LogError($"[DINER_QA] {stageId} bad material on {r.name}: {(m == null ? "NULL" : m.shader?.name)}");
                                }
                            }
                        }
                    }

                    Debug.Log($"[DINER_QA] {stageId}: lifeControllers={controllers.Length}, boundAnimators={animCount}, movingBones={movingControllers}/{tracked.Count}, badShaders={badShaderCount}");
                    if (controllers.Length == 0) failures.Add($"{stageId}: 0 Oc2DinerLifeController");
                    if (tracked.Count > 0 && movingControllers < tracked.Count)
                        failures.Add($"{stageId}: only {movingControllers}/{tracked.Count} customer rigs animated bones!");
                    if (badShaderCount > 0) failures.Add($"{stageId}: {badShaderCount} bad shaders");

                    // Capture idle stage view
                    Capture(outDir, stageId);

                    // Also exercise CelebrateAll reaction on every stage and ensure zero exceptions!
                    Oc2DinerLifeController.CelebrateAll(Vector3.zero, 1.5f);
                    for (int f = 0; f < 10; f++) yield return null;
                }
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
                Time.timeScale = prevScale;
            }
            Assert.That(failures, Is.Empty, "Customer QA failures:\n" + string.Join("\n", failures));
            Debug.Log("[DINER_QA] ALL_STAGES_VERIFIED");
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

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            for (int i = 0; i < 900 && match.State != KitchenMatchState.Playing; i++) yield return null;
            Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing), $"Stage {stageId} did not enter Playing.");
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
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True, "Graphics URP required");
                RenderPipeline.SubmitRenderRequest(camera, request);
                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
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
                    .Select(a => a.GetType("PlayerAuthentication"))
                    .First(t => t != null);
                _authField = authType.GetField("signedIn", PrivateStatic);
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
                if (_hadLocalSave) PlayerPrefs.SetString(SaveKey, _localSave);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
