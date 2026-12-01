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
    // xmas-05 regression (2026-12-01 user playtest reports):
    //  1) Bridge gust must push an idle chef off the deck into the river respawn
    //     through the real ChefController.StepMovement + WinterRig.Step path.
    //  2) Cross-river throws: the river was trimmed 3.00m -> 2.72m (bank edges
    //     |x| = 1.36) so the fixed 3.1m throw lands with margin from natural
    //     stances behind the edge (8-2 precedent: trim the gap, never raise the
    //     global throw range). A throw whose 3.1m target still falls short of
    //     the far bank must still splash.
    public sealed class Xmas05BridgeThrowPlayModeTests
    {
        private static readonly string OutDir = Path.Combine(Path.GetTempPath(), "xmas05_verify");

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator GustPushesIdleChefOffBridgeIntoRiverRespawn()
        {
            using var session = new ProbeSession();
            float prevCapture = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.05f;
            try
            {
                yield return LoadStage("xmas-05");
                var match = KitchenMatchDirector.Instance;
                var rig = match.ActiveRig as WinterRig;
                Assert.That(rig, Is.Not.Null);
                var chef = match.Chefs[0];

                chef.transform.position = new Vector3(0f, 0f, 0f); // bridge centre, no input
                bool sawGust = false, respawned = false;
                for (int f = 0; f < 1200 && !respawned; f++)
                {
                    yield return null;
                    if (rig.IsWindGustActive) sawGust = true;
                    if (sawGust && Mathf.Abs(chef.transform.position.x) > 3.0f) respawned = true;
                }
                Assert.That(sawGust, Is.True, "xmas-05 gust must activate");
                Assert.That(respawned, Is.True,
                    $"gust must push the idle chef off the bridge into the river respawn; chef ended at {chef.transform.position}");
            }
            finally { Time.captureDeltaTime = prevCapture; }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator CrossRiverThrowLandsWithMarginAfterTrim()
        {
            Directory.CreateDirectory(OutDir);
            using var session = new ProbeSession();
            float prevCapture = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.05f;
            try
            {
                yield return LoadStage("xmas-05");
                var match = KitchenMatchDirector.Instance;
                var chef = match.Chefs[0];
                var cam = Camera.main;

                // Open latitude (no stations near the west edge at z = 3.3).
                yield return ThrowAndAssert(match, chef, new Vector3(-1.36f, 0f, 3.3f),
                    "edge stance: target must land on the far bank");
                yield return ThrowAndAssert(match, chef, new Vector3(-1.70f, 0f, 3.3f),
                    "0.34m behind the edge: target must still land on the far bank");
                yield return ThrowAndAssert(match, chef, new Vector3(-2.60f, 0f, 3.3f),
                    "control: target falls short of the far bank and must splash");

                CaptureCamera(cam, Path.Combine(OutDir, "xmas05_after_fix_overview.png"));
            }
            finally { Time.captureDeltaTime = prevCapture; }
        }

        private static IEnumerator ThrowAndAssert(KitchenMatchDirector match, ChefController chef, Vector3 standPos, string label)
        {
            chef.transform.position = standPos;
            var yawField = typeof(ChefController).GetField("_yawDeg", BindingFlags.NonPublic | BindingFlags.Instance);
            yawField?.SetValue(chef, 90f);
            chef.transform.rotation = Quaternion.Euler(0f, 90f, 0f);
            if (chef.HeldData == null)
                chef.SpawnAndHoldExternal(KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole));
            yield return null; // one real frame: station collisions settle the stance

            Vector3 from = chef.transform.position;
            float targetX = from.x + 3.1f; // TriggerThrow: pos + forward * 3.1
            bool expectSurvive = targetX >= 1.36f; // far bank walkable edge after trim

            var thrown = chef.TriggerThrow();
            Assert.That(thrown, Is.Not.Null, $"{label}: throw must spawn (from {from})");
            for (int f = 0; f < 600 && match.ThrownItems.Count > 0; f++) yield return null;
            Assert.That(match.ThrownItems.Count, Is.EqualTo(0), $"{label}: thrown item never resolved");

            bool survived = match.FloorItems.Any(fi => fi.Data.ingredientId == "milk")
                || match.Stations.Any(st => st.Item != null && st.Item.ingredientId == "milk")
                || match.Chefs.Any(c => c.HeldData != null && c.HeldData.ingredientId == "milk");
            Assert.That(survived, Is.EqualTo(expectSurvive),
                $"{label}: from={from} targetX={targetX:F2} expectSurvive={expectSurvive} but survived={survived}");

            foreach (var fi in match.FloorItems.ToArray()) fi.TakeViewAndDestroy();
        }

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            for (int i = 0; i < 600 && match.State != KitchenMatchState.Playing; i++) yield return null;
            Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing), $"Stage {stageId} did not enter Playing state.");
        }

        private static void CaptureCamera(Camera camera, string outputPath)
        {
            if (camera == null) return;
            var target = RenderTexture.GetTemporary(1280, 720, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(1280, 720, TextureFormat.RGB24, mipChain: false);
            var prevTarget = camera.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                camera.targetTexture = target;
                Canvas.ForceUpdateCanvases();
                var req = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                RenderPipeline.SubmitRenderRequest(camera, req);
                RenderTexture.active = target;
                tex.ReadPixels(new Rect(0f, 0f, 1280, 720), 0, 0, recalculateMipMaps: false);
                tex.Apply(updateMipmaps: false);
                File.WriteAllBytes(outputPath, tex.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = prevTarget;
                RenderTexture.active = prevActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(tex);
            }
        }

        private sealed class ProbeSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private static readonly BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public ProbeSession()
            {
                var authType = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(a => a.GetType("PlayerAuthentication"))
                    .FirstOrDefault(t => t != null);
                _authField = authType?.GetField("signedIn", PrivateStatic);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField?.GetValue(null);
                _previousAuth = _authField?.GetValue(null);
                if (_authField != null)
                {
                    var offline = new TaskCompletionSource<bool>();
                    offline.SetResult(false);
                    _authField.SetValue(null, offline);
                }
                _saveField?.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField?.SetValue(null, _previousAuth);
                _saveField?.SetValue(null, _previousSave);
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
