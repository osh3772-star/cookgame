using System.Collections;
using System.IO;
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
    /// Low-spec mode, real-graphics PlayMode verification (2026-12-03):
    /// loads the actual world map scene, flips the toggle through the
    /// settings modal's own LowSpecBtn, and asserts the live pipeline
    /// values and the main camera's post-processing flag really change —
    /// then flips back and asserts exact restoration. Screenshots of the
    /// settings card in both states land in the worktree root as evidence
    /// (lowspec_off.png / lowspec_on.png), rendered through a URP render
    /// request like LocalizationCaptureTests (batchmode has no Game View
    /// texture for ScreenCapture).
    ///
    /// State hygiene: the play session is shared by the whole suite, so
    /// restoration lives in TearDown (iterator finally blocks are not
    /// guaranteed to run when the framework aborts a UnityTest).
    /// </summary>
    public sealed class LowSpecModePlayModeTests
    {
        private const string SaveKey = "oc2_urp_save_v1";
        private const string EvidenceDir = @"C:\Users\eric5\oc2-lowspec-wt";
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        private bool _hadSave;
        private string _savedJson;
        private bool _originalMode;

        [SetUp]
        public void SetUp()
        {
            _hadSave = PlayerPrefs.HasKey(SaveKey);
            _savedJson = _hadSave ? PlayerPrefs.GetString(SaveKey) : null;
            _originalMode = Oc2GameSession.LowSpecMode;
        }

        [TearDown]
        public void TearDown()
        {
            Oc2GameSession.LowSpecMode = _originalMode;
            Oc2QualityMode.Apply(_originalMode);
            if (_hadSave) PlayerPrefs.SetString(SaveKey, _savedJson);
            else PlayerPrefs.DeleteKey(SaveKey);
            PlayerPrefs.Save();
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator SettingsToggleAppliesAndRestoresInWorldMap()
        {
            Oc2GameSession.LowSpecMode = false;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return new WaitForSeconds(1.0f);

            var director = Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(director, Is.Not.Null, "world map director present");
            director.EnterMainMenuState();
            yield return new WaitForSeconds(0.8f);

            var asset = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset
                        ?? GraphicsSettings.defaultRenderPipeline as UniversalRenderPipelineAsset;
            Assert.That(asset, Is.Not.Null, "active URP asset present");
            float origScale = asset.renderScale;
            float origShadow = asset.shadowDistance;

            var cam = Camera.main;
            UniversalAdditionalCameraData camData = cam != null ? cam.GetComponent<UniversalAdditionalCameraData>() : null;
            if (camData == null)
            {
                foreach (var c in Object.FindObjectsByType<Camera>(FindObjectsSortMode.None))
                {
                    camData = c.GetComponent<UniversalAdditionalCameraData>();
                    if (camData != null) { cam = c; break; }
                }
            }
            Assert.That(camData, Is.Not.Null, "a scene camera carries URP camera data");
            bool origPost = camData.renderPostProcessing;

            // The settings modal must contain the low-spec toggle.
            Button lowBtn = null;
            foreach (var b in Resources.FindObjectsOfTypeAll<Button>())
            {
                if (b != null && b.name == "LowSpecBtn") { lowBtn = b; break; }
            }
            Assert.That(lowBtn, Is.Not.Null, "settings modal has a LowSpecBtn");

            director.ToggleSettings(true);
            yield return new WaitForSeconds(0.6f);
            Capture("lowspec_off");

            // Flip through the real UI button.
            lowBtn.onClick.Invoke();
            yield return new WaitForSeconds(0.6f);

            Assert.That(Oc2GameSession.LowSpecMode, Is.True, "session flag on after click");
            Assert.That(Oc2QualityMode.IsLowSpec, Is.True);
            Assert.That(asset.renderScale, Is.EqualTo(0.7f).Within(0.001f), "render scale dropped to 0.7");
            Assert.That(asset.shadowDistance, Is.EqualTo(0f), "shadows off (distance 0)");
            Assert.That(asset.msaaSampleCount, Is.EqualTo(1), "MSAA off");
            Assert.That(asset.supportsHDR, Is.False, "HDR off");
            Assert.That(QualitySettings.globalTextureMipmapLimit, Is.EqualTo(1), "mipmap limit lowered");
            Assert.That(camData.renderPostProcessing, Is.False, "post-processing off on the live camera");
            Capture("lowspec_on");

            // Flip back through the same button: exact restoration.
            lowBtn.onClick.Invoke();
            yield return new WaitForSeconds(0.6f);

            Assert.That(Oc2GameSession.LowSpecMode, Is.False);
            Assert.That(Oc2QualityMode.IsLowSpec, Is.False);
            Assert.That(asset.renderScale, Is.EqualTo(origScale), "render scale restored");
            Assert.That(asset.shadowDistance, Is.EqualTo(origShadow), "shadow distance restored");
            Assert.That(camData.renderPostProcessing, Is.EqualTo(origPost), "post-processing restored");

            director.ToggleSettings(false);
        }

        private static void Capture(string name)
        {
            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            var target = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, mipChain: false);
            var previousTarget = camera.targetTexture;
            var previousActive = RenderTexture.active;
            // ScreenSpaceOverlay canvases never enter a camera render; flip
            // root canvases to ScreenSpaceCamera for this one render, then
            // restore (same approach as LocalizationCaptureTests).
            var flipped = new System.Collections.Generic.List<Canvas>();
            foreach (var canvas in Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            {
                if (canvas == null || !canvas.isRootCanvas || canvas.renderMode != RenderMode.ScreenSpaceOverlay) continue;
                canvas.renderMode = RenderMode.ScreenSpaceCamera;
                canvas.worldCamera = camera;
                canvas.planeDistance = 5f;
                flipped.Add(canvas);
            }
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
                Directory.CreateDirectory(EvidenceDir);
                File.WriteAllBytes(Path.Combine(EvidenceDir, name + ".png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                Object.Destroy(png);
                foreach (var canvas in flipped)
                {
                    if (canvas == null) continue;
                    canvas.renderMode = RenderMode.ScreenSpaceOverlay;
                    canvas.worldCamera = null;
                }
            }
        }
    }
}
