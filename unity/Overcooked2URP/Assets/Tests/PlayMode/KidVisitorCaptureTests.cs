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
    /// Verification captures for the kid visitor placement (2026-11-29):
    /// story-2-3 shuttle terrace (kid rides the moving shuttle across from
    /// the seated caramel guest) and story-1-1 bistro patio (kid stands by
    /// the diner group). Asserts the kid instance exists, runs the kid
    /// animator controller, and (2-3) actually travels with the shuttle.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2kid_captures\<stageId>.png
    /// </summary>
    [Category("KidVisitorCapture")]
    public sealed class KidVisitorCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator CaptureKidVisitorPlacements()
        {
            string outDir = @"C:\Users\eric5\oc2kid_captures";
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
                // ---- story-2-3: kid rides the shuttle terrace ----
                yield return LoadStage("story-2-3");
                yield return WaitForShaderWarmup();

                var kid = GameObject.Find("S23_ShuttleKidVisitor");
                Assert.That(kid, Is.Not.Null, "S23_ShuttleKidVisitor was not spawned");
                LogBounds("kid23", kid);
                var guest = GameObject.Find("S23_ShuttleVisitor");
                if (guest != null) LogBounds("guest23", guest);
                var dining = GameObject.Find("S23_DiningSet");
                if (dining != null) LogBounds("dining23", dining);

                var anim = kid.GetComponentInChildren<Animator>(true);
                Assert.That(anim, Is.Not.Null, "shuttle kid has no Animator");
                Assert.That(anim.runtimeAnimatorController, Is.Not.Null, "shuttle kid animator controller missing");
                Debug.Log($"[KID] 2-3 controller={anim.runtimeAnimatorController.name} " +
                          $"idle={anim.GetCurrentAnimatorStateInfo(0).IsName("Idle")} pos={kid.transform.position}");

                float x0 = kid.transform.position.x;
                int frames = 0;
                while (frames < 4000 && Mathf.Abs(kid.transform.position.x - x0) < 1.5f)
                {
                    yield return null;
                    frames++;
                }
                float dx = kid.transform.position.x - x0;
                Debug.Log($"[KID] 2-3 shuttle travel dx={dx:F2} after {frames} frames " +
                          $"(x0={x0:F2} x1={kid.transform.position.x:F2})");
                Assert.That(Mathf.Abs(dx), Is.GreaterThan(1.5f), "kid did not travel with the shuttle");
                Capture(outDir, "story-2-3_kid");

                // ---- story-1-1: kid stands by the bistro diners ----
                yield return LoadStage("story-1-1");

                var bkid = GameObject.Find("BistroKidVisitor");
                Assert.That(bkid, Is.Not.Null, "BistroKidVisitor was not spawned");
                LogBounds("kid11", bkid);
                var diners = GameObject.Find("BistroDinerVisitors");
                if (diners != null) LogBounds("diners11", diners);

                var banim = bkid.GetComponentInChildren<Animator>(true);
                Assert.That(banim, Is.Not.Null, "bistro kid has no Animator");
                Assert.That(banim.runtimeAnimatorController, Is.Not.Null, "bistro kid animator controller missing");
                Debug.Log($"[KID] 1-1 controller={banim.runtimeAnimatorController.name} " +
                          $"idle={banim.GetCurrentAnimatorStateInfo(0).IsName("Idle")} pos={bkid.transform.position}");

                double settleUntil = Time.realtimeSinceStartupAsDouble + 2.0d;
                while (Time.realtimeSinceStartupAsDouble < settleUntil) yield return null;
                Capture(outDir, "story-1-1_kid");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
            Debug.Log("[KID] DONE");
        }

        private static void LogBounds(string tag, GameObject go)
        {
            var rs = go.GetComponentsInChildren<Renderer>(true);
            if (rs.Length == 0)
            {
                Debug.Log($"[KID] {tag} no renderers");
                return;
            }
            Bounds b = rs[0].bounds;
            for (int i = 1; i < rs.Length; i++) b.Encapsulate(rs[i].bounds);
            Debug.Log($"[KID] {tag} bounds center={b.center} size={b.size} " +
                      $"minY={b.min.y:F3} rootY={go.transform.position.y:F3}");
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
