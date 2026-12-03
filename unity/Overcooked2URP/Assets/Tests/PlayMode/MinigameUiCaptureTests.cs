using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Explicit visual check of the minigame UI: for a few games, captures the
    /// rules card (intro), the in-play HUD and the result card WITH the overlay
    /// UI (canvases are flipped to camera space for the shot). Output goes to
    /// %OC2_MG_CAPTURE_DIR% (default: temporaryCachePath/mg_ui).
    /// </summary>
    [Category("MinigameUiCapture")]
    public sealed class MinigameUiCaptureTests
    {
        private static readonly string[] Stages = { "xmas-01", "story-1-1", "beach-01", "kevin-1" };

        [UnityTest]
        [Explicit]
        [Timeout(900000)]
        public IEnumerator CaptureHudStates()
        {
            string dir = Environment.GetEnvironmentVariable("OC2_MG_CAPTURE_DIR");
            if (string.IsNullOrEmpty(dir)) dir = Path.Combine(Application.temporaryCachePath, "mg_ui");
            Directory.CreateDirectory(dir);
            float prevCapture = Time.captureDeltaTime;
            Time.captureDeltaTime = 1f / 30f;
            try
            {
                foreach (string stage in Stages)
                {
                    var previous = MinigameDirector.Instance;
                    MinigameDirector.PendingLink = null;
                    Oc2GameSession.SelectedStageId = stage;
                    SceneManager.LoadScene(MinigameDirector.SceneName);
                    float deadline = Time.realtimeSinceStartup + 20f;
                    while ((MinigameDirector.Instance == null || MinigameDirector.Instance == previous || MinigameDirector.Instance.CurrentMatch == null)
                           && Time.realtimeSinceStartup < deadline)
                        yield return null;
                    var d = MinigameDirector.Instance;
                    Assert.IsNotNull(d, stage);
                    string fam = d.CurrentMatch.Spec.family.ToString();
                    for (int i = 0; i < 20; i++) yield return null;
                    Capture(Path.Combine(dir, $"{fam}_1_intro.png"));
                    d.CurrentMatch.SkipIntro(1);
                    for (int i = 0; i < 150; i++) yield return null;
                    Capture(Path.Combine(dir, $"{fam}_2_play.png"));
                    d.CurrentMatch.Award(0, d.CurrentMatch.Spec.targetScore);
                    for (int i = 0; i < 45; i++) yield return null;
                    Capture(Path.Combine(dir, $"{fam}_3_result.png"));
                }
            }
            finally { Time.captureDeltaTime = prevCapture; }
        }

        private static void Capture(string path)
        {
            const int w = 1600, h = 900;
            var cam = Camera.main;
            Assert.IsNotNull(cam);
            var flipped = new List<Canvas>();
            foreach (var canvas in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            {
                if (canvas == null || !canvas.isRootCanvas || canvas.renderMode != RenderMode.ScreenSpaceOverlay) continue;
                canvas.renderMode = RenderMode.ScreenSpaceCamera;
                canvas.worldCamera = cam;
                canvas.planeDistance = cam.nearClipPlane + 0.05f;
                flipped.Add(canvas);
            }
            var rt = RenderTexture.GetTemporary(w, h, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(w, h, TextureFormat.RGB24, false);
            var prevTarget = cam.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                cam.targetTexture = rt;
                Canvas.ForceUpdateCanvases();
                cam.Render();
                RenderTexture.active = rt;
                tex.ReadPixels(new Rect(0, 0, w, h), 0, 0, false);
                tex.Apply(false);
                File.WriteAllBytes(path, tex.EncodeToPNG());
            }
            finally
            {
                cam.targetTexture = prevTarget;
                RenderTexture.active = prevActive;
                RenderTexture.ReleaseTemporary(rt);
                UnityEngine.Object.Destroy(tex);
                foreach (var canvas in flipped)
                {
                    canvas.renderMode = RenderMode.ScreenSpaceOverlay;
                    canvas.worldCamera = null;
                }
            }
        }
    }
}
