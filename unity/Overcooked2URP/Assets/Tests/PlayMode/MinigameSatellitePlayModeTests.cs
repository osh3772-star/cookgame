using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// PlayMode verification & visual capture for minigame satellite beacons
    /// (design 2026-12-03 §5):
    ///  - All 78 satellite beacons spawn, old MinigameBtn on StageEntryCard is removed.
    ///  - Approaching a satellite opens MinigameEntryCard; Enter/Start launches MinigameArenaScene.
    ///  - Locked & under-development satellites inherit parent gates and block launch.
    ///  - Online host launches minigame via _launchOnlineMinigame; online guest sees "방장이 시작"
    ///    and cannot launch.
    ///  - Winning a minigame records a trophy win mark without altering cooking stars.
    ///  - Explicit visual capture writes world screenshots (castle, sushi, sky, mine, beach, winter),
    ///    locked satellite, Japanese card, and online guest card.
    /// </summary>
    public sealed class MinigameSatellitePlayModeTests
    {
        private const string CaptureOutDir = "Screenshots/minigame_satellites";

        private static IEnumerator WaitUntil(Func<bool> done, float seconds, string failMessage = null)
        {
            float deadline = Time.realtimeSinceStartup + seconds;
            while (!done() && Time.realtimeSinceStartup < deadline) yield return null;
            if (!string.IsNullOrEmpty(failMessage))
                Assert.That(done(), Is.True, failMessage);
        }

        private static string ReadChildTmpText(GameObject root)
        {
            if (root == null) return null;
            foreach (var component in root.GetComponentsInChildren<Component>(true))
            {
                if (component == null || component.GetType().Name != "TextMeshProUGUI") continue;
                return component.GetType().GetProperty("text")?.GetValue(component) as string;
            }
            return null;
        }

        private static string ReadTmpText(string objectName)
        {
            var go = GameObject.Find(objectName);
            return ReadChildTmpText(go);
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator SatelliteBeaconsSpawnSwitchCardsAndLaunchArena()
        {
            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                "WorldMapDirector did not initialize.");

            var map = WorldMapDirector.Instance;
            map.EnterExploreState(instant: true);
            yield return null;

            Assert.That(map.TotalStageCount, Is.EqualTo(78), "cooking stage beacon count must remain 78");
            Assert.That(map.SatelliteBeaconCount, Is.EqualTo(78), "every world-map stage resolved by MinigameCatalog needs a satellite");

            // Legacy MinigameBtn on StageEntryCard must be gone.
            Assert.That(GameObject.Find("MinigameBtn"), Is.Null, "legacy MinigameBtn must be removed from StageEntryCard");

            // At parent cooking beacon: cooking card active, minigame card hidden.
            map.JumpToStage("tutorial");
            yield return null;
            Assert.That(map.NearestBeacon, Is.Not.Null);
            Assert.That(map.NearestBeacon.IsMinigame, Is.False);
            Assert.That(GameObject.Find("StageEntryCard"), Is.Not.Null);
            Assert.That(GameObject.Find("MinigameEntryCard"), Is.Null, "MinigameEntryCard should be inactive at cooking beacon");

            // At satellite beacon: minigame card active, cooking card hidden.
            map.JumpToMinigame("beach-01");
            yield return null;
            Assert.That(map.NearestBeacon, Is.Not.Null);
            Assert.That(map.NearestBeacon.IsMinigame, Is.True);
            Assert.That(map.NearestBeacon.StageId, Is.EqualTo("beach-01"));
            Assert.That(GameObject.Find("StageEntryCard"), Is.Null, "StageEntryCard should be inactive at satellite beacon");
            var enterBtn = GameObject.Find("EnterMinigameBtn")?.GetComponent<Button>();
            Assert.That(enterBtn, Is.Not.Null);
            Assert.That(enterBtn.interactable, Is.True);
            var beachSpec = MinigameCatalog.Resolve("beach-01");
            Assert.That(beachSpec, Is.Not.Null);
            Assert.That(ReadTmpText("MinigameTitle"), Does.Contain("비치발리"));
            Assert.That(ReadTmpText("MinigameMeta"), Does.Contain(beachSpec.targetScore.ToString()));

            // Unified launch enters MinigameArenaScene directly.
            map.TryLaunchFocused();
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.CurrentMatch != null, 30f,
                "TryLaunchFocused on satellite did not load MinigameArenaScene.");
            Assert.That(MinigameDirector.Instance.CurrentMatch.Spec.family, Is.EqualTo(MinigameFamily.BeachVolley));
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator LockedAndUnderDevSatellitesInheritParentGatesAndRefuseLaunch()
        {
            using var session = new IsolatedSession();
            bool prevPlaytestUnlock = Oc2GameSession.PlaytestUnlockAllStages;
            try
            {
                Oc2GameSession.PlaytestUnlockAllStages = false;
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                    "WorldMapDirector did not initialize.");

                var map = WorldMapDirector.Instance;
                map.EnterExploreState(instant: true);
                yield return null;

                // 1. Progression-locked stage (story-1-2 before clearing 1-1)
                map.JumpToMinigame("story-1-2");
                yield return null;
                Assert.That(map.NearestBeacon?.IsMinigame, Is.True);
                Assert.That(map.NearestBeacon.IsLocked, Is.True, "satellite must inherit progression lock from parent");
                var enterBtn = GameObject.Find("EnterMinigameBtn")?.GetComponent<Button>();
                Assert.That(enterBtn, Is.Not.Null);
                Assert.That(enterBtn.interactable, Is.False);
                Assert.That(ReadChildTmpText(enterBtn.gameObject), Does.Contain("잠김"));
                map.TryLaunchFocused();
                for (int i = 0; i < 15; i++) yield return null;
                Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"),
                    "locked satellite must refuse launch");

                // 2. Under-development stage (story-7-3)
                map.JumpToMinigame("story-7-3");
                yield return null;
                Assert.That(map.NearestBeacon?.IsMinigame, Is.True);
                Assert.That(map.NearestBeacon.IsUnderDevelopment, Is.True);
                Assert.That(map.NearestBeacon.IsLocked, Is.True);
                enterBtn = GameObject.Find("EnterMinigameBtn")?.GetComponent<Button>();
                Assert.That(enterBtn, Is.Not.Null);
                Assert.That(enterBtn.interactable, Is.False);
                Assert.That(ReadChildTmpText(enterBtn.gameObject), Does.Contain("개발 중"));
                map.TryLaunchFocused();
                for (int i = 0; i < 15; i++) yield return null;
                Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"),
                    "under-development satellite must refuse launch");
            }
            finally
            {
                Oc2GameSession.PlaytestUnlockAllStages = prevPlaytestUnlock;
            }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator OnlineHostLaunchesMinigameFromSatelliteAndGuestSeesHostStarts()
        {
            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                "WorldMapDirector did not initialize.");

            var map = WorldMapDirector.Instance;
            int cookLaunches = 0;
            int mgLaunches = 0;
            string launchedMgStage = null;
            map.EnterOnlineMap("xmas-01", _ => cookLaunches++, id => { mgLaunches++; launchedMgStage = id; });
            yield return null;

            // Host moves to xmas-01 satellite and starts via unified TryLaunchFocused.
            map.JumpToMinigame("xmas-01");
            yield return null;
            Assert.That(map.NearestBeacon?.IsMinigame, Is.True);
            var enterBtn = GameObject.Find("EnterMinigameBtn")?.GetComponent<Button>();
            Assert.That(enterBtn, Is.Not.Null);
            Assert.That(enterBtn.interactable, Is.True, "host must be able to start minigame from satellite");
            map.TryLaunchFocused();
            Assert.That(mgLaunches, Is.EqualTo(1), "host launch must fire _launchOnlineMinigame");
            Assert.That(launchedMgStage, Is.EqualTo("xmas-01"));
            Assert.That(cookLaunches, Is.Zero, "satellite launch must not fire cooking callback");

            // Guest opens online map without host callbacks.
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                "WorldMapDirector did not reload for guest.");
            map = WorldMapDirector.Instance;
            map.EnterOnlineMap("xmas-01", null, null);
            yield return null;

            map.JumpToMinigame("xmas-01");
            yield return null;
            Assert.That(map.NearestBeacon?.IsMinigame, Is.True);
            enterBtn = GameObject.Find("EnterMinigameBtn")?.GetComponent<Button>();
            Assert.That(enterBtn, Is.Not.Null);
            Assert.That(enterBtn.interactable, Is.False, "guest must not be able to start minigame");
            Assert.That(ReadChildTmpText(enterBtn.gameObject), Is.EqualTo("방장이 시작"),
                "guest minigame card must display '방장이 시작'");
            map.TryLaunchFocused();
            for (int i = 0; i < 10; i++) yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"),
                "guest pressing confirm on satellite must stay on WorldMapScene");

            // Host start signal propagates stageId to guest arena entry: simulate receiving LoadMinigame(launchedMgStage).
            var guestLink = new SpotGuestLink();
            Oc2GameSession.SelectedStageId = launchedMgStage;
            MinigameDirector.PendingLink = guestLink;
            yield return SceneManager.LoadSceneAsync(MinigameDirector.SceneName);
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.IsGuest, 20f,
                "guest did not enter MinigameArenaScene on host start signal");
            Assert.That(guestLink.ReadyReports, Is.EqualTo(1), "guest must report ready to host on arena entry");
            Assert.That(Oc2GameSession.SelectedStageId, Is.EqualTo("xmas-01"));
        }

        private sealed class SpotGuestLink : IMinigameNetLink
        {
            public bool IsHost => false;
            public int LocalSlot => 1;
            public int HostRoster => 0;
            public int GuestRoster => 1;
            public bool PeerReady => true;
            public bool PeerPresent => true;
            public int ReadyReports;
            public void SendFrame(byte[] data, int length) { }
            public void SendEvents(byte[] data, int length) { }
            public void SendInput(byte[] data, int length) { }
            public void ReportReady() => ReadyReports++;
            public void RequestReturnToMap() { }
            public void Leave() { }
            public event Action<byte[], int> FrameReceived { add { } remove { } }
            public event Action<byte[], int> EventsReceived { add { } remove { } }
            public event Action<byte[], int> InputReceived { add { } remove { } }
            public event Action PeerLeft { add { } remove { } }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator MinigameWinRecordsTrophyMarkOnWorldMapWithoutAffectingStars()
        {
            using var session = new IsolatedSession();
            MinigameDirector.PendingLink = null;
            Oc2GameSession.SelectedStageId = "tutorial";
            yield return SceneManager.LoadSceneAsync(MinigameDirector.SceneName);
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.CurrentMatch != null, 20f,
                "MinigameDirector did not initialize.");

            var director = MinigameDirector.Instance;
            var match = director.CurrentMatch;
            match.SkipIntro(1);
            yield return WaitUntil(() => match.Phase == MgPhase.Playing, 15f, "Match did not reach Playing phase.");

            // Award target score to P1 (local slot 0) so the match finishes as a local win.
            match.Award(0, match.Spec.targetScore);
            yield return null;
            yield return null;

            Assert.That(match.Phase, Is.EqualTo(MgPhase.Result));
            Assert.That(Oc2GameSession.HasWonMinigame("tutorial"), Is.True, "local win must record minigame win mark");
            Assert.That(Oc2GameSession.TotalStars(), Is.Zero, "minigame win must not add cooking stars");

            // Return to WorldMapScene and verify the satellite displays the won trophy mark.
            Oc2GameSession.SkipTitleOnWorldMapLoad = true;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                "WorldMapDirector did not reload after win.");

            var map = WorldMapDirector.Instance;
            var sat = map.FindSatelliteBeacon("tutorial");
            Assert.That(sat, Is.Not.Null);
            Assert.That(sat.HasMinigameWin, Is.True, "satellite beacon must reflect saved trophy mark");
            map.JumpToMinigame("tutorial");
            yield return null;
            Assert.That(ReadTmpText("MinigameWinLabel"), Is.EqualTo("트로피 획득"));
            Assert.That(ReadTmpText("MinigameMeta"), Does.Contain("승리 기록 있음"));
        }

        [UnityTest]
        [Explicit]
        [Category("MinigameSatelliteCapture")]
        [Timeout(1200000)]
        public IEnumerator CaptureAllVerificationScreenshots()
        {
            string outDir = Path.GetFullPath(CaptureOutDir);
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            bool prevPlaytestUnlock = Oc2GameSession.PlaytestUnlockAllStages;
            Oc2Language prevLanguage = Oc2GameSession.Language;
            float prevCaptureDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                // Pre-record a win on tutorial & xmas-01 so we visually verify both won & unearned trophies!
                Oc2GameSession.PlaytestUnlockAllStages = true;
                Oc2GameSession.Language = Oc2Language.Korean;
                Oc2GameSession.RecordMinigameWin("tutorial");
                Oc2GameSession.RecordMinigameWin("xmas-01");

                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f,
                    "WorldMapDirector did not initialize for capture.");

                var map = WorldMapDirector.Instance;
                map.EnterExploreState(instant: true);
                yield return SettleFrames(12);

                // 6 world representative satellite beacons + cards
                (string stageId, string fileName)[] worlds =
                {
                    ("tutorial", "01_castle_tutorial_satellite"),
                    ("story-1-1", "02_sushi_1_1_satellite"),
                    ("story-1-5", "03_sky_1_5_satellite"),
                    ("story-2-4", "04_mine_2_4_satellite"),
                    ("beach-01", "05_beach_01_satellite"),
                    ("xmas-01", "06_winter_xmas_01_satellite"),
                };
                foreach (var (stageId, fileName) in worlds)
                {
                    map.JumpToMinigame(stageId);
                    yield return SettleFrames(10);
                    Assert.That(map.NearestBeacon?.IsMinigame, Is.True, $"expected minigame satellite at {stageId}");
                    CaptureWithUi(outDir, fileName);
                }

                // Under-development satellite (world 7)
                map.JumpToMinigame("story-7-3");
                yield return SettleFrames(10);
                CaptureWithUi(outDir, "07b_dev_satellite_7_3");

                // Online guest card ("방장이 시작")
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f);
                map = WorldMapDirector.Instance;
                map.EnterOnlineMap("xmas-01", null, null);
                yield return SettleFrames(8);
                map.JumpToMinigame("xmas-01");
                yield return SettleFrames(10);
                Assert.That(ReadChildTmpText(GameObject.Find("EnterMinigameBtn")), Is.EqualTo("방장이 시작"));
                CaptureWithUi(outDir, "09_online_guest_minigame_card");

                // Progression-locked satellite (PlaytestUnlockAllStages = false)
                Oc2GameSession.PlaytestUnlockAllStages = false;
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f);
                map = WorldMapDirector.Instance;
                map.EnterExploreState(instant: true);
                yield return SettleFrames(8);
                map.JumpToMinigame("story-1-2");
                yield return SettleFrames(10);
                Assert.That(map.NearestBeacon?.IsLocked, Is.True);
                CaptureWithUi(outDir, "07_locked_satellite_story_1_2");

                // Japanese mode minigame card (no tofu check)
                Oc2GameSession.PlaytestUnlockAllStages = true;
                Oc2GameSession.Language = Oc2Language.Japanese;
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return WaitUntil(() => WorldMapDirector.Instance != null && WorldMapDirector.Instance.Sampler != null, 20f);
                map = WorldMapDirector.Instance;
                map.EnterExploreState(instant: true);
                yield return SettleFrames(8);
                map.JumpToMinigame("story-1-1");
                yield return SettleFrames(10);
                Assert.That(ReadTmpText("MinigameTitle"), Is.EqualTo("回転寿司カバー記憶戦"));
                Assert.That(ReadChildTmpText(GameObject.Find("EnterMinigameBtn")), Is.EqualTo("ミニゲーム開始 (Enter)"));
                CaptureWithUi(outDir, "08_japanese_minigame_card");

                Debug.Log("[MGSAT_CAPTURE] DONE dir=" + outDir);
            }
            finally
            {
                Time.captureDeltaTime = prevCaptureDelta;
                Oc2GameSession.PlaytestUnlockAllStages = prevPlaytestUnlock;
                Oc2GameSession.Language = prevLanguage;
            }
        }

        private static IEnumerator SettleFrames(int frames)
        {
            for (int i = 0; i < frames; i++) yield return null;
        }

        private static void CaptureWithUi(string outDir, string stem)
        {
            const int width = 1920;
            const int height = 1080;
            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null, "Main Camera not found for capture");

            // Snap Main Camera directly to the follow camera's exact pose so batchmode timing never lags behind.
            var map = WorldMapDirector.Instance;
            if (map != null)
            {
                var followField = map.GetType().GetField("followCamera");
                var follow = followField?.GetValue(map) as Component;
                if (follow != null)
                {
                    camera.transform.SetPositionAndRotation(follow.transform.position, follow.transform.rotation);
                    camera.fieldOfView = 35f;
                }
            }

            var target = RenderTexture.GetTemporary(width, height, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(width, height, TextureFormat.RGB24, mipChain: false);
            var previousTarget = camera.targetTexture;
            var previousActive = RenderTexture.active;
            var flipped = new List<Canvas>();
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
                    "Capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);

                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, width, height), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                File.WriteAllBytes(Path.Combine(outDir, stem + ".png"), png.EncodeToPNG());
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
