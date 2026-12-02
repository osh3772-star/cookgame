using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Visual verification for the Japanese localization wiring (2026-12-02):
    /// renders the main menu, the settings modal (with the new language row),
    /// the world-map HUD and the in-game HUD in Korean and in Japanese, and
    /// asserts the Japanese screens actually carry the translated strings.
    /// The PNGs are the tofu (missing-glyph) check: Japanese text must render
    /// with real glyphs via the Noto Sans JP fallback, not boxes.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2loc_captures\
    /// </summary>
    [Category("LocalizationCapture")]
    public sealed class LocalizationCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;
        private const string OutDir = @"C:\Users\eric5\oc2loc_captures";
        private const string SaveKey = "oc2_urp_save_v1";

        [UnityTest]
        [Explicit]
        [Timeout(1200000)]
        public IEnumerator CaptureKoreanAndJapaneseScreens()
        {
            Directory.CreateDirectory(OutDir);
            bool hadSave = PlayerPrefs.HasKey(SaveKey);
            string savedJson = hadSave ? PlayerPrefs.GetString(SaveKey) : null;
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                // ---------- Korean ----------
                Oc2GameSession.Language = Oc2Language.Korean;
                yield return LoadWorldMap();
                var director = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(director, Is.Not.Null);
                director.EnterMainMenuState();
                yield return Settle(1.2);
                Capture("ko_mainmenu");
                director.ToggleSettings(true);
                yield return Settle(0.8);
                Capture("ko_settings");
                AssertSceneTextContains("오디오 · 게임 설정");
                director.ToggleSettings(false);

                yield return LoadKitchen("story-1-1");
                Capture("ko_kitchen");

                // ---------- Japanese ----------
                Oc2GameSession.Language = Oc2Language.Japanese;
                yield return LoadWorldMap();
                director = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(director, Is.Not.Null);
                director.EnterMainMenuState();
                yield return Settle(1.2);
                Capture("ja_mainmenu");
                AssertSceneTextContains("ストーリーモード");
                AssertSceneTextContains("設定");
                director.ToggleSettings(true);
                yield return Settle(0.8);
                Capture("ja_settings");
                AssertSceneTextContains("オーディオ ・ ゲーム設定");
                AssertSceneTextContains("言語");
                AssertSceneTextContains("日本語");
                director.ToggleSettings(false);
                director.EnterExploreState(true);
                yield return Settle(1.5);
                Capture("ja_worldmap");
                // Online menu spot check: the panel strings come from the
                // same table (batch 2 in the translation pass).
                director.EnterOnlineMenuState();
                yield return Settle(1.5);
                Capture("ja_online");
                AssertSceneTextContains("ルーム作成");
                AssertSceneTextContains("コードで参加");

                yield return LoadKitchen("story-1-1");
                Capture("ja_kitchen");
                AssertSceneTextContains("メニュー (Esc)");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
                if (hadSave) PlayerPrefs.SetString(SaveKey, savedJson);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                // The static session payload was mutated by the language
                // flips; reload it from the restored save.
                Oc2GameSession.Language = Oc2Language.Korean;
            }
            Debug.Log("[LOC] DONE dir=" + OutDir);
        }

        private static IEnumerator LoadWorldMap()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return Await(() => UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>() != null,
                600, "WorldMapDirector did not appear.");
        }

        private static IEnumerator LoadKitchen(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return Await(() => match.State == KitchenMatchState.Playing, 900, "The round did not start.");
        }

        private static IEnumerator Settle(double seconds)
        {
            double until = Time.realtimeSinceStartupAsDouble + seconds;
            while (Time.realtimeSinceStartupAsDouble < until) yield return null;
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        // The test assembly does not reference TextMeshPro, so TMP label
        // state is read through reflection on the live components (same
        // pattern as LoadingScreenPlayModeTests).
        private static readonly Type TmpType =
            Type.GetType("TMPro.TextMeshProUGUI, Unity.TextMeshPro");

        private static void AssertSceneTextContains(string expected)
        {
            Assert.That(TmpType, Is.Not.Null, "TMP type not found");
            var textProp = TmpType.GetProperty("text");
            foreach (var obj in UnityEngine.Object.FindObjectsByType(TmpType, FindObjectsSortMode.None))
            {
                if (!(obj is Component comp) || !comp.gameObject.activeInHierarchy) continue;
                if (textProp.GetValue(comp) is string text && text.Contains(expected))
                    return;
            }
            Assert.Fail($"No active TMP text contains '{expected}'");
        }

        private static void Capture(string name)
        {
            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            var target = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, mipChain: false);
            var previousTarget = camera.targetTexture;
            var previousActive = RenderTexture.active;
            // The game UI lives on ScreenSpaceOverlay canvases, which never
            // enter a camera render. Flip root canvases to ScreenSpaceCamera
            // for this one render (reference resolution is 1920x1080, the
            // same as the target, so the layout maps 1:1), then restore.
            var flipped = new System.Collections.Generic.List<Canvas>();
            foreach (var canvas in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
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
                File.WriteAllBytes(Path.Combine(OutDir, name + ".png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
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
