using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Explicit visual check of the minigame art: loads one stage per family,
    /// lets the match run a few seconds and writes a 1600x900 frame per arena to
    /// %OC2_MG_CAPTURE_DIR% (default: temporaryCachePath/mg_captures).
    /// </summary>
    [Category("MinigameArtCapture")]
    public sealed class MinigameArtCaptureTests
    {
        private static readonly string[] Stages =
        {
            "tutorial", "story-1-1", "story-1-5", "story-2-1", "story-2-4", "story-5-4",
            "story-6-2", "city-market-3-1", "kevin-1", "beach-01", "xmas-01",
        };

        [UnityTest]
        [Explicit]
        [Timeout(900000)]
        public IEnumerator CaptureEveryArena()
        {
            string dir = Environment.GetEnvironmentVariable("OC2_MG_CAPTURE_DIR");
            if (string.IsNullOrEmpty(dir)) dir = Path.Combine(Application.temporaryCachePath, "mg_captures");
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
                    d.CurrentMatch.SkipIntro(1);
                    for (int i = 0; i < 150; i++) yield return null;   // ~5 s of play at the fixed capture step
                    Capture(Path.Combine(dir, $"{d.CurrentMatch.Spec.family}_{stage}.png"));
                }
            }
            finally { Time.captureDeltaTime = prevCapture; }
        }

        private static void Capture(string path)
        {
            const int w = 1600, h = 900;
            var cam = Camera.main;
            Assert.IsNotNull(cam);
            var rt = RenderTexture.GetTemporary(w, h, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(w, h, TextureFormat.RGB24, false);
            var prevTarget = cam.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                cam.targetTexture = rt;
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
            }
        }
    }
}
