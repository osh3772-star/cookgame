using System;
using System.Collections;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Arena scene smoke for every family, the guest pipeline over an
    /// in-process link, and the world map → minigame → world map round trip.
    /// Waits are real-time deadlines (batch frames are sub-millisecond).
    /// </summary>
    public sealed class MinigamePlayModeTests
    {
        private static readonly string[] Representative =
        {
            "tutorial", "story-1-1", "story-1-5", "story-2-1", "story-2-4", "story-5-4",
            "story-6-2", "city-market-3-1", "kevin-1", "beach-01", "xmas-01",
        };

        private static IEnumerator WaitUntil(Func<bool> done, float seconds)
        {
            float deadline = Time.realtimeSinceStartup + seconds;
            while (!done() && Time.realtimeSinceStartup < deadline) yield return null;
        }

        [UnityTest]
        [Timeout(600000)]
        public IEnumerator Every_family_arena_loads_and_runs([ValueSource(nameof(Representative))] string stageId)
        {
            MinigameDirector.PendingLink = null;
            Oc2GameSession.SelectedStageId = stageId;
            SceneManager.LoadScene(MinigameDirector.SceneName);
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.CurrentMatch != null, 20f);
            var d = MinigameDirector.Instance;
            Assert.IsNotNull(d, "director was not bootstrapped");
            Assert.IsNotNull(d.CurrentMatch);
            Assert.AreEqual(MinigameCatalog.FamilyFor(stageId), d.CurrentMatch.Spec.family);
            Assert.IsNotNull(GameObject.Find("MgChef_P1"));
            Assert.IsNotNull(GameObject.Find("MgChef_P2"));
            d.CurrentMatch.SkipIntro(1);
            int start = d.CurrentMatch.Tick;
            yield return WaitUntil(() => false, 2.5f);
            Assert.Greater(d.CurrentMatch.Tick, start + 20, "the arena should be simulating");
            Assert.AreNotEqual(MgPhase.Intro, d.CurrentMatch.Phase);
        }

        private sealed class FakeGuestLink : IMinigameNetLink
        {
            public bool IsHost => false;
            public int LocalSlot => 1;
            public int HostRoster => 0;
            public int GuestRoster => 3;
            public bool PeerReady => true;
            public bool PeerPresent => true;
            public int ReadyReports, InputsSent, Leaves;
            public ushort LastViewTick;
            public void SendFrame(byte[] data, int length) { }
            public void SendEvents(byte[] data, int length) { }
            public void SendInput(byte[] data, int length)
            {
                InputsSent++;
                if (MgInputCodec.Read(data, length, out _, out var i, out _)) LastViewTick = i.viewTick;
            }
            public void ReportReady() => ReadyReports++;
            public void RequestReturnToMap() { }
            public void Leave() => Leaves++;
            public event Action<byte[], int> FrameReceived;
            public event Action<byte[], int> EventsReceived;
            public event Action<byte[], int> InputReceived { add { } remove { } }
            public event Action PeerLeft { add { } remove { } }
            public void PushFrame(byte[] b, int n) => FrameReceived?.Invoke(b, n);
            public void PushEvents(byte[] b, int n) => EventsReceived?.Invoke(b, n);
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator Guest_renders_host_frames_and_streams_input()
        {
            var link = new FakeGuestLink();
            MinigameDirector.PendingLink = link;
            Oc2GameSession.SelectedStageId = "xmas-01";
            SceneManager.LoadScene(MinigameDirector.SceneName);
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.IsGuest, 20f);
            var d = MinigameDirector.Instance;
            Assert.IsNotNull(d);
            Assert.IsTrue(d.IsGuest);
            Assert.IsNull(d.CurrentMatch, "a guest must never simulate");
            Assert.AreEqual(1, link.ReadyReports);

            var spec = MinigameCatalog.Resolve("xmas-01");
            var host = new MgMatch(spec, 9);
            host.Kinds[0] = host.Kinds[1] = MgSlotKind.Ai;
            host.SkipIntro(1);
            var hist = new MgFrameHistory();
            hist.Push(host);
            var ais = new[] { host.Game.CreateAi(0, MgDifficulty.Hard, 1), host.Game.CreateAi(1, MgDifficulty.Hard, 2) };
            var inputs = new MgInput[2];
            var buf = new byte[2048];
            var events = new System.Collections.Generic.List<MgEvent>();
            var ebuf = new byte[MgEventCodec.MaxBytes];
            float acc = 0f;
            float until = Time.realtimeSinceStartup + 4f;
            float last = Time.realtimeSinceStartup;
            while (Time.realtimeSinceStartup < until)
            {
                float now = Time.realtimeSinceStartup;
                acc += now - last;
                last = now;
                while (acc >= MgRules.Dt)
                {
                    acc -= MgRules.Dt;
                    for (int s = 0; s < 2; s++) inputs[s] = ais[s].Think(new MgAiContext(hist.Latest, hist.Ago(5), s, spec, host.Game.Layout));
                    host.Step(inputs);
                    var f = hist.Push(host);
                    if (host.Tick % 2 == 0) link.PushFrame(buf, MgFrameCodec.Write(f, buf));
                    events.Clear();
                    host.Events.Drain(events);
                    if (events.Count > 0) link.PushEvents(ebuf, MgEventCodec.Write(events, 0, ebuf, out _));
                }
                yield return null;
            }
            Assert.Greater(d.LastRenderedFrame.tick, 30, "guest should be drawing host frames");
            Assert.Greater(link.InputsSent, 40, "guest should stream input at ~30 Hz");
            Assert.Greater(link.LastViewTick, 0, "inputs must carry the viewed tick for lag compensation");
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator World_map_to_minigame_and_back()
        {
            MinigameDirector.PendingLink = null;
            Oc2GameSession.SkipTitleOnWorldMapLoad = true;
            SceneManager.LoadScene("WorldMapScene");
            yield return WaitUntil(() => WorldMapDirector.Instance != null, 20f);
            yield return WaitUntil(() => false, 1f);
            Assert.IsNotNull(WorldMapDirector.Instance);
            WorldMapDirector.Instance.LaunchMinigame("beach-01");
            // The launch records the beacon to return to synchronously; check it here,
            // before scene loads that other world-map suites may still be driving.
            Assert.AreEqual("beach-01", Oc2GameSession.LastWorldMapStageId, "the launch must remember its beacon");
            yield return WaitUntil(() => MinigameDirector.Instance != null && MinigameDirector.Instance.CurrentMatch != null, 30f);
            Assert.IsNotNull(MinigameDirector.Instance, "minigame scene did not open from the world map");
            Assert.AreEqual(MinigameFamily.BeachVolley, MinigameDirector.Instance.CurrentMatch.Spec.family);
            MinigameDirector.Instance.ExitToWorldMap();
            yield return WaitUntil(() => SceneManager.GetActiveScene().name == "WorldMapScene" && WorldMapDirector.Instance != null, 30f);
            Assert.AreEqual("WorldMapScene", SceneManager.GetActiveScene().name);
        }
    }
}
