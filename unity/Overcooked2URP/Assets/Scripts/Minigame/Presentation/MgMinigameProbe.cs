using System;
using System.IO;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Development-build evidence for unattended online checks: with
    /// "-oc2poc-test-dir &lt;dir&gt;" each instance writes minigame-&lt;role&gt;.json twice a
    /// second (what it simulated or received), so a host and a guest process can
    /// be compared after a real Relay match. Release builds never create one.
    /// </summary>
    public sealed class MgMinigameProbe
    {
        [Serializable]
        private sealed class Snapshot
        {
            public string role;
            public string stage;
            public string family;
            public string phase;
            public int tick;
            public int score0;
            public int score1;
            public int target;
            public int winner;
            public string outcome;
            public int entities;
            public float body0x, body0z, body1x, body1z;
            public int framesRx, framesTx, eventsRx, inputsRx, inputsTx;
            public float rttMs;
            public int badFrames;
            public bool peerGone;
            public int bufferTicks;
            public float time;
        }

        private readonly string _path;
        private float _next;
        private readonly Snapshot _s = new Snapshot();

        private MgMinigameProbe(string path) { _path = path; }

        public static MgMinigameProbe TryCreate(string role)
        {
#if UNITY_EDITOR || DEVELOPMENT_BUILD
            string[] args = Environment.GetCommandLineArgs();
            int i = Array.IndexOf(args, "-oc2poc-test-dir") + 1;
            if (i == 0 || i >= args.Length) return null;
            try
            {
                string dir = Path.GetFullPath(args[i]);
                Directory.CreateDirectory(dir);
                return new MgMinigameProbe(Path.Combine(dir, $"minigame-{role}.json"));
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is ArgumentException)
            {
                Debug.LogWarning("[MgProbe] " + e.GetType().Name);
                return null;
            }
#else
            return null;
#endif
        }

        public void Write(string role, MinigameSpec spec, MgFrame f, MgMatch match, int framesRx, int framesTx, int eventsRx,
            int inputsRx, int inputsTx, float rttMs, int badFrames, bool peerGone, int bufferTicks)
        {
            float now = Time.unscaledTime;
            if (now < _next) return;
            _next = now + 0.5f;
            _s.role = role;
            _s.stage = spec.stageId;
            _s.family = spec.family.ToString();
            _s.phase = f.phase.ToString();
            _s.tick = f.tick;
            _s.score0 = f.score[0];
            _s.score1 = f.score[1];
            _s.target = spec.targetScore;
            _s.winner = match != null ? match.Winner : f.winner;
            _s.outcome = match != null ? match.Outcome.ToString() : f.outcome.ToString();
            _s.entities = f.entityCount;
            _s.body0x = f.bodies[0].x; _s.body0z = f.bodies[0].z;
            _s.body1x = f.bodies[1].x; _s.body1z = f.bodies[1].z;
            _s.framesRx = framesRx; _s.framesTx = framesTx; _s.eventsRx = eventsRx;
            _s.inputsRx = inputsRx; _s.inputsTx = inputsTx;
            _s.rttMs = rttMs;
            _s.badFrames = badFrames;
            _s.peerGone = peerGone;
            _s.bufferTicks = bufferTicks;
            _s.time = now;
            try
            {
                string tmp = _path + ".tmp";
                File.WriteAllText(tmp, JsonUtility.ToJson(_s, true));
                if (File.Exists(_path)) File.Delete(_path);
                File.Move(tmp, _path);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                // evidence only; never disturb the match
            }
        }
    }
}
