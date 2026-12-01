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
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// Egg pickup color check (2026-12-01): user report — an egg turns
    /// yellow the moment a chef picks it up. Captures the egg crate display
    /// (spawned Whole) and the same egg held by a chef through the exact
    /// crate dispense path ChefController uses (CreateIngredient with
    /// Oc2RecipeEngine.DefaultCrateState), logging the spawned model node
    /// names, mesh names and material base colors for both, so before/after
    /// runs compare pixel-for-pixel and node-for-node.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2egg_captures\<tag>\*.png where <tag> comes
    /// from C:\Users\eric5\oc2egg_tag.txt (default "run").
    /// </summary>
    [Category("EggPickup")]
    public sealed class EggPickupCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator CaptureEggPickup()
        {
            string tag = "run";
            string tagPath = @"C:\Users\eric5\oc2egg_tag.txt";
            if (File.Exists(tagPath))
            {
                string fromFile = File.ReadAllText(tagPath).Trim();
                if (!string.IsNullOrEmpty(fromFile)) tag = fromFile;
            }
            string outDir = Path.Combine(@"C:\Users\eric5\oc2egg_captures", tag);
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                var match = null as KitchenMatchDirector;
                yield return LoadStage("story-5-4", m => match = m);
                yield return WaitForShaderWarmup();
                double settleUntil = Time.realtimeSinceStartupAsDouble + 1.5d;
                while (Time.realtimeSinceStartupAsDouble < settleUntil) yield return null;

                // ---------- crate display (Whole) ----------
                var crate = FindStation("egg");
                Assert.That(crate, Is.Not.Null, "egg crate station not found");
                var display = crate.GetComponentsInChildren<Transform>(true)
                    .FirstOrDefault(t => t.name == "CrateDisplay_egg");
                Assert.That(display, Is.Not.Null, "crate egg display not found");
                LogVisualInfo("crate-display", display.gameObject);
                Assert.That(TryGetBounds(display.gameObject, out var displayBounds), Is.True);
                yield return CaptureCloseUp(outDir, "egg_crate_display", displayBounds.center);

                // ---------- held egg (exact crate dispense path) ----------
                var chef = UnityEngine.Object.FindObjectsByType<ChefController>(FindObjectsSortMode.None)
                    .FirstOrDefault(c => c.HeldData == null);
                Assert.That(chef, Is.Not.Null, "no empty-handed chef found");
                var crateState = Oc2RecipeEngine.DefaultCrateState("egg");
                Debug.Log($"[EGG] DefaultCrateState(egg) = {crateState}");
                chef.SpawnAndHoldExternal(KitchenItemData.CreateIngredient("egg", crateState));
                for (int i = 0; i < 12; i++) yield return null;
                Assert.That(chef.HeldView, Is.Not.Null, "chef holds no view after dispense");
                LogVisualInfo("held", chef.HeldView.gameObject);
                Assert.That(TryGetBounds(chef.HeldView.gameObject, out var heldBounds), Is.True);
                yield return CaptureCloseUp(outDir, "egg_held", heldBounds.center);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
            Debug.Log($"[EGG] DONE tag={tag} dir={outDir}");
        }

        private static KitchenStation FindStation(string stationId)
            => UnityEngine.Object.FindObjectsByType<KitchenStation>(FindObjectsSortMode.None)
                .FirstOrDefault(s => s.Spec != null && s.Spec.stationId == stationId);

        private static bool TryGetBounds(GameObject root, out Bounds bounds)
        {
            bounds = default;
            bool has = false;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                if (!r.enabled) continue;
                if (!has) { bounds = r.bounds; has = true; }
                else bounds.Encapsulate(r.bounds);
            }
            return has;
        }

        private static void LogVisualInfo(string label, GameObject root)
        {
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
            {
                if (t.name.StartsWith("Model_", StringComparison.Ordinal))
                    Debug.Log($"[EGG] {label} node={t.name}");
            }
            foreach (var mf in root.GetComponentsInChildren<MeshFilter>(true))
            {
                if (mf.sharedMesh != null)
                    Debug.Log($"[EGG] {label} mesh={mf.sharedMesh.name}");
            }
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var m = r.sharedMaterial;
                if (m == null) { Debug.Log($"[EGG] {label} renderer={r.name} material=NULL"); continue; }
                string baseCol = m.HasProperty("_BaseColor") ? m.GetColor("_BaseColor").ToString("F3") : "n/a";
                string tex = m.HasProperty("_BaseMap") && m.GetTexture("_BaseMap") != null
                    ? m.GetTexture("_BaseMap").name
                    : (m.mainTexture != null ? m.mainTexture.name : "none");
                Debug.Log($"[EGG] {label} renderer={r.name} material={m.name} baseColor={baseCol} tex={tex}");
            }
        }

        private static IEnumerator CaptureCloseUp(string outDir, string fileName, Vector3 target)
        {
            var main = Camera.main;
            Assert.That(main, Is.Not.Null);
            // The match camera rig re-poses Camera.main every frame, so a
            // moved main camera snaps back before the render request. Use a
            // temporary camera with the same FOV and post-processing instead.
            var camGo = new GameObject("EggCheckCloseCam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = main.fieldOfView;
            cam.nearClipPlane = main.nearClipPlane;
            cam.farClipPlane = main.farClipPlane;
            cam.clearFlags = main.clearFlags;
            cam.backgroundColor = main.backgroundColor;
            var extra = camGo.AddComponent<UniversalAdditionalCameraData>();
            extra.renderPostProcessing = true;
            Vector3 outward = new Vector3(target.x, 0f, target.z);
            if (outward.sqrMagnitude < 0.01f) outward = Vector3.back;
            outward.Normalize();
            cam.transform.position = target + outward * 1.15f + Vector3.up * 1.0f;
            cam.transform.LookAt(target + Vector3.up * 0.02f);
            yield return null;
            Capture(outDir, fileName, cam);
            UnityEngine.Object.Destroy(camGo);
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

        private static IEnumerator LoadStage(string stageId, Action<KitchenMatchDirector> assign)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return Await(() => match.State == KitchenMatchState.Playing, 900, "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            assign(match);
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static void Capture(string directory, string fileName, Camera useCamera = null)
        {
            var camera = useCamera != null ? useCamera : Camera.main;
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

                File.WriteAllBytes(Path.Combine(directory, $"{fileName}.png"), png.EncodeToPNG());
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
