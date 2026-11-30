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
    /// 2026-11-29 polish pass, case A: the shared fire emitter
    /// (Oc2VfxDirector.AttachFireEffect) was scaled up x1.45 against the
    /// reference fires. These assertions pin the new baseline so a later
    /// tuning edit cannot silently shrink it back: at the default 0.3
    /// base radius the scale factor s is 1.45.
    /// </summary>
    public sealed class FireEffectScaleTests
    {
        [UnityTest]
        [Timeout(60000)]
        public IEnumerator SharedFireEmitterUsesBoostedBaseline()
        {
            var vfx = Oc2VfxDirector.Instance;
            Assert.That(vfx, Is.Not.Null);
            var parent = new GameObject("FireScaleProbe");
            GameObject root = null;
            try
            {
                root = vfx.AttachFireEffect(parent.transform, Vector3.zero);
                Assert.That(root, Is.Not.Null);
                yield return null; // let the systems run a frame

                const float s = 1.45f;
                var flame = root.transform.Find("Flames")?.GetComponent<ParticleSystem>();
                Assert.That(flame, Is.Not.Null, "Fire effect has no Flames layer.");
                Assert.That(flame.main.startSize.constantMax, Is.EqualTo(0.36f * s).Within(0.01f),
                    "Flame particle size did not scale with the boosted baseline.");
                Assert.That(flame.main.startSpeed.constantMax,
                    Is.EqualTo(1.6f * Mathf.Sqrt(s)).Within(0.03f),
                    "Flame rise speed did not scale with sqrt(s).");
                Assert.That(flame.emission.rateOverTime.constant, Is.EqualTo(30f * s).Within(0.6f),
                    "Flame emission rate did not scale with the boosted baseline.");
                Assert.That(flame.main.maxParticles, Is.EqualTo(Mathf.RoundToInt(48f * s)),
                    "Flame particle cap did not scale with the boosted baseline.");
                Assert.That(flame.shape.radius, Is.EqualTo(0.16f * s).Within(0.005f),
                    "Flame cone radius did not scale with the boosted baseline.");

                var smoke = root.transform.Find("Smoke")?.GetComponent<ParticleSystem>();
                Assert.That(smoke, Is.Not.Null, "Fire effect has no Smoke layer.");
                Assert.That(smoke.main.startSize.constantMax, Is.EqualTo(0.48f * s).Within(0.01f),
                    "Smoke particle size did not scale with the boosted baseline.");
                Assert.That(smoke.main.maxParticles, Is.EqualTo(Mathf.RoundToInt(22f * s)),
                    "Smoke particle cap did not scale with the boosted baseline.");
            }
            finally
            {
                if (root != null) UnityEngine.Object.Destroy(root);
                UnityEngine.Object.Destroy(parent);
            }
        }
    }

    /// <summary>
    /// 2026-11-29 polish pass, case B: per-stage BGM tracks are 32.768 s
    /// hard loops whose wrap point steps ~0.15 in one sample (about 13x
    /// the tracks' own 95th-percentile step, measured on the WAVs).
    /// Oc2AudioDirector now restarts the clip on the idle source and
    /// crossfades the pair across the wrap (WatchBgmLoopPoint, 0.75 s
    /// window). This test seeks to just before the loop point and proves
    /// the pair overlaps and swaps instead of hard-looping, and that a
    /// clip change called mid-fade still wins.
    /// </summary>
    public sealed class BgmLoopCrossfadeTests
    {
        private const string StageKeyA = "bgm_stage_story-1-1";
        private const string StageKeyB = "bgm_stage_story-1-2";

        [UnityTest]
        [Timeout(180000)]
        public IEnumerator StageBgmCrossfadesAtLoopPointAndClipChangeStillWins()
        {
            var director = Oc2AudioDirector.Instance;
            Assert.That(director, Is.Not.Null);
            Assert.That(director.HasClip(StageKeyA), Is.True, "Stage track A is not loaded.");
            Assert.That(director.HasClip(StageKeyB), Is.True, "Stage track B is not loaded.");

            director.PlayBgm(StageKeyA);
            yield return WaitRealtime(() =>
                director.BgmSource != null && director.BgmSource.isPlaying &&
                director.BgmSource.clip != null && director.BgmSource.clip.name == StageKeyA,
                20d, "Stage BGM never started playing.");
            var first = director.BgmSource;
            var clip = first.clip;
            Assert.That(clip.name, Is.EqualTo(StageKeyA));
            Assert.That(clip.length, Is.GreaterThan(10f), "Stage track is unexpectedly short.");

            // Seek into the loop-fade window (opens 0.75 s before the
            // end): the watcher must start the restarted copy on the idle
            // source, so for a while both sources of the pair are playing
            // the same clip.
            first.time = clip.length - 0.6f;
            yield return WaitRealtime(() => PlayingSourceCount(director, clip) >= 2,
                5d, "The loop crossfade never overlapped the source pair.");
            yield return WaitRealtime(() => director.BgmSource != first,
                8d, "The loop crossfade never swapped the source pair.");
            var restarted = director.BgmSource;
            Assert.That(restarted.isPlaying, Is.True, "The restarted source is not playing after the swap.");
            Assert.That(restarted.clip, Is.SameAs(clip), "The loop crossfade changed the clip.");
            Assert.That(restarted.time, Is.LessThan(5f),
                "The active source did not restart from the top of the clip.");
            Assert.That(first.isPlaying, Is.False, "The old source kept playing after the swap.");

            // Clip-change precedence: start another loop fade, then change
            // the track mid-fade - the change must win.
            restarted.time = restarted.clip.length - 0.6f;
            yield return WaitRealtime(() => PlayingSourceCount(director, clip) >= 2,
                5d, "The second loop crossfade never started.");
            director.PlayBgm(StageKeyB);
            yield return WaitRealtime(() =>
                director.BgmSource != null && director.BgmSource.isPlaying &&
                director.BgmSource.clip != null && director.BgmSource.clip.name == StageKeyB,
                10d, "A clip change during a loop crossfade did not take over.");
        }

        private static int PlayingSourceCount(Oc2AudioDirector director, AudioClip clip)
        {
            int count = 0;
            foreach (var src in director.GetComponents<AudioSource>())
            {
                if (src != null && src.isPlaying && src.clip == clip) count++;
            }
            return count;
        }

        private static IEnumerator WaitRealtime(Func<bool> condition, double timeoutSeconds, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + timeoutSeconds;
            while (!condition() && Time.realtimeSinceStartupAsDouble < deadline) yield return null;
            Assert.That(condition(), Is.True, failure);
        }
    }

    /// <summary>
    /// Before/after captures for the fire scale pass: a lit StovePan on
    /// beach-07 and the Kevin-4 hearth mid-cycle, in the standard
    /// gameplay framing so the frames line up with the QA diagnostics.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2fire_captures\<tag>\<stageId>-<label>.png
    /// where <tag> comes from C:\Users\eric5\oc2fire_tag.txt (default "run").
    /// </summary>
    [Category("FireScaleCapture")]
    public sealed class FireScaleCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator CaptureFireSet()
        {
            string tag = "run";
            string tagPath = @"C:\Users\eric5\oc2fire_tag.txt";
            if (File.Exists(tagPath))
            {
                string fromFile = File.ReadAllText(tagPath).Trim();
                if (!string.IsNullOrEmpty(fromFile)) tag = fromFile;
            }
            string outDir = Path.Combine(@"C:\Users\eric5\oc2fire_captures", tag);
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            int previousTargetFrameRate = Application.targetFrameRate;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            // ParticleSystems clock in realtime while the uncapped test
            // loop runs hundreds of fps with an inflated game clock: at
            // the capture point the hearth emitters were only ~0.04 s old
            // (1-4 particles each) even mid-burn. Capping the frame rate
            // makes realtime and game time roughly agree, so emitters
            // reach steady state inside the 4 game-second burn window.
            Application.targetFrameRate = 30;
            try
            {
                // beach-07: ignite a StovePan and let the fire build.
                var match = null as KitchenMatchDirector;
                yield return LoadStage("beach-07", m => match = m);
                var pan = match.Stations.FirstOrDefault(s => s.Spec.kind == StationKind.StovePan);
                Assert.That(pan, Is.Not.Null, "beach-07 has no StovePan station.");
                var ignite = typeof(KitchenStation).GetMethod("IgniteBurner",
                    BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.That(ignite, Is.Not.Null, "KitchenStation.IgniteBurner not found.");
                Assert.That((bool)ignite.Invoke(pan, null), Is.True, "The pan did not ignite.");
                Assert.That(pan.IsOnFire, Is.True);
                yield return Frames(40); // 1.6 game-seconds at captureDeltaTime 0.04: steady state
                LogFireParticles("beach-07 pan", pan.transform);
                Capture(outDir, "beach-07", "panfire");
                CaptureCloseUp(outDir, "beach-07", "panfire-closeup",
                    pan.transform.position + new Vector3(0f, 2.8f, -2.4f),
                    pan.transform.position + new Vector3(0f, 0.4f, 0f));

                // kevin-4: wait for the hearth cycle to light, then shoot.
                yield return LoadStage("kevin-4", m => match = m);
                var rig = match.ActiveRig as KevinKitchenRig;
                Assert.That(rig, Is.Not.Null, "kevin-4 has no KevinKitchenRig.");
                double deadline = Time.realtimeSinceStartupAsDouble + 120d;
                while (!rig.HearthFlamesActive && Time.realtimeSinceStartupAsDouble < deadline)
                    yield return null;
                Assert.That(rig.HearthFlamesActive, Is.True, "The hearth never ignited.");
                // The burn window is 4 game-seconds (phase 10-14 of 16).
                // Wait frames, not realtime: captureDeltaTime fixes dt at
                // 0.04 s/frame, so 30 frames is a deterministic 1.2
                // game-seconds - steady state, well inside the burn. (A
                // realtime settle lands anywhere in the cycle because the
                // frame rate varies with machine load.)
                yield return Frames(30);
                Assert.That(rig.HearthFlamesActive, Is.True, "The hearth cooled before the capture.");
                LogFireParticles("kevin-4 hearth", (rig as MonoBehaviour).transform);
                Capture(outDir, "kevin-4", "hearth");
                CaptureCloseUp(outDir, "kevin-4", "hearth-closeup",
                    new Vector3(0f, 3.4f, -3.6f), new Vector3(0f, 0.3f, 0f));
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
                Application.targetFrameRate = previousTargetFrameRate;
            }
            Debug.Log($"[FIRE] DONE tag={tag} dir={outDir}");
        }

        private static void LogFireParticles(string label, Transform scope)
        {
            int systems = 0;
            long alive = 0;
            foreach (var ps in scope.GetComponentsInChildren<ParticleSystem>(true))
            {
                if (ps == null || !ps.gameObject.activeInHierarchy) continue;
                systems++;
                alive += ps.particleCount;
            }
            Debug.Log($"[FIRE] {label}: active particle systems={systems}, alive particles={alive}");
        }

        private static IEnumerator Frames(int count)
        {
            for (int i = 0; i < count; i++) yield return null;
        }

        private static IEnumerator Settle(double seconds)
        {
            double until = Time.realtimeSinceStartupAsDouble + seconds;
            while (Time.realtimeSinceStartupAsDouble < until) yield return null;
        }

        private static IEnumerator LoadStage(string stageId, Action<KitchenMatchDirector> assign)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            int frames = 0;
            while (match.State != KitchenMatchState.Playing && frames < 900)
            {
                frames++;
                yield return null;
            }
            Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing), "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            assign(match);
        }

        private static void Capture(string directory, string stageId, string label)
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

                File.WriteAllBytes(Path.Combine(directory, $"{stageId}-{label}.png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
        }

        private static void CaptureCloseUp(string directory, string stageId, string label,
            Vector3 cameraPos, Vector3 lookAt)
        {
            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            var previousPos = camera.transform.position;
            var previousRot = camera.transform.rotation;
            try
            {
                camera.transform.position = cameraPos;
                camera.transform.LookAt(lookAt);
                Capture(directory, stageId, label);
            }
            finally
            {
                camera.transform.position = previousPos;
                camera.transform.rotation = previousRot;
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
