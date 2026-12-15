using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G9 Challenge kitchens — cutting-board timing. Both chefs get the same
    /// ingredient at the same time; a knife marker sweeps across the board and
    /// Y (the normal chop key) must be pressed as it passes each cut line.
    /// Perfect ±1.2 ticks (±40 ms), good ±3.5 ticks (±117 ms). All lines
    /// perfect = +10, all lines at least good = +5. A rotten ingredient must
    /// not be cut (leaving it alone = +5). Pressing with no line nearby locks
    /// the knife for a third of a second, so mashing does not pay.
    ///
    /// Online: judged on the host at the tick the player was looking at
    /// (input.viewTick), so a guest's timing is not shifted by latency.
    ///
    /// Header: [0] state (0 gap, 1 active), [1] round, [2-3] start tick,
    ///         [4] duration ticks, [5] line count, [6..10] line positions
    ///         (0..255 across the board), [11] rotten, [12-13] state ticks left.
    /// Body: aux0 = perfect mask, aux1 = good mask; i0 = judged mask, i1 = cut a rotten one.
    /// </summary>
    public sealed class ChopTimingGame : MgGame
    {
        public const int StateGap = 0, StateActive = 1;
        public const float PerfectTicks = 1.2f, GoodTicks = 3.5f, SearchTicks = 6f;
        public static readonly Vector2[] Boards = { new Vector2(-2.3f, 0f), new Vector2(2.3f, 0f) };

        public override MinigameFamily Family => MinigameFamily.ChopTiming;
        public override bool UsesLagCompensation => true;

        public ChopTimingGame()
        {
            Layout.shape = MgArenaShape.Rect;
            Layout.halfSize = new Vector2(4.5f, 2.5f);
            Layout.spawns = new[] { Boards[0] + new Vector2(0f, -1.1f), Boards[1] + new Vector2(0f, -1.1f) };
            Layout.cameraPosition = new Vector3(0f, 7.2f, -6.2f);
            Layout.cameraLookAt = new Vector3(0f, 0.6f, 0.2f);
            Layout.cameraFov = 40f;
        }

        public static float LineTick(byte[] h, int i) => MgHeader.U16(h, 2) + h[6 + i] / 255f * h[4];

        public override void Setup(MgMatch m)
        {
            for (int s = 0; s < MgRules.Slots; s++) m.World.Bodies[s] = NewBody(Layout.spawns[s], 0f);
            MgHeader.U8(m.World.Header, 0, StateGap);
            MgHeader.U8(m.World.Header, 1, 0);
            MgHeader.U16(m.World.Header, 12, 30);
        }

        private void StartRound(MgMatch m)
        {
            var h = m.World.Header;
            int round = h[1] + 1;
            int duration = Mathf.Max(54, 96 - round * 3);
            int lines = Mathf.Min(5, 3 + (round > 3 ? 1 : 0) + (round > 8 ? 1 : 0));
            bool rotten = round > 3 && m.Rng.Chance(0.12f);
            MgHeader.U8(h, 0, StateActive);
            MgHeader.U8(h, 1, round);
            MgHeader.U16(h, 2, m.Tick + 6);
            MgHeader.U8(h, 4, duration);
            MgHeader.U8(h, 5, lines);
            // Spread lines over 15%..90% of the sweep with a minimum gap.
            float span = 0.75f / lines;
            for (int i = 0; i < 5; i++)
            {
                float pos = i < lines ? 0.15f + span * i + m.Rng.Range(0.12f, 0.88f) * span * 0.8f : 0f;
                h[6 + i] = (byte)Mathf.Clamp(Mathf.RoundToInt(pos * 255f), 0, 255);
            }
            MgHeader.U8(h, 11, rotten ? 1 : 0);
            MgHeader.U16(h, 12, 6 + duration + 8);
            MgHeader.U8(h, 14, m.Rng.Range(0, 6));   // ingredient look
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref m.World.Bodies[s];
                b.aux0 = b.aux1 = 0;
                b.i0 = b.i1 = 0;
            }
            m.Events.Push(MgEventKind.Call, -1, -1, round);
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            var h = w.Header;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                b.pos = Layout.spawns[s];
                b.vel = Vector2.zero;
                b.yaw = 0f;
                // Hold the chop pose for 8 ticks so the swing reads (and survives the 15 Hz frames to the guest).
                if (b.i2 > 0) b.i2--;
                b.Set(MgBodyFlags.Acting, b.i2 > 0);
                if (!pressed[s].y || h[0] != StateActive) continue;
                b.i2 = 8;
                b.Set(MgBodyFlags.Acting, true);
                if (b.lockTicks > 0) continue;
                int vt = input[s].viewTick;
                float judge = vt > 0 && vt <= m.Tick && m.Tick - vt <= MgRules.LagCompensationTicks ? vt : m.Tick;
                Judge(m, s, ref b, judge);
            }

            int left = MgHeader.U16(h, 12) - 1;
            if (left > 0) { MgHeader.U16(h, 12, left); return; }
            if (h[0] == StateGap) { StartRound(m); return; }

            // Round over: score both boards.
            int lines = h[5];
            int full = (1 << lines) - 1;
            bool rotten = h[11] == 1;
            var pts = new int[MgRules.Slots];
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = w.Bodies[s];
                if (rotten) pts[s] = b.i1 == 0 ? 5 : 0;
                else if ((b.aux0 & full) == full) pts[s] = 10;
                else if (((b.aux0 | b.aux1) & full) == full) pts[s] = 5;
                else pts[s] = 0;
                if (pts[s] == 10) m.Events.Push(MgEventKind.Perfect, s, -1, pts[s], Boards[s].x, Boards[s].y);
            }
            // Both boards are scored at the same instant: slot order must not decide a win.
            if (m.AwardBoth(pts[0], Boards[0].x, Boards[0].y, pts[1], Boards[1].x, Boards[1].y)) return;
            MgHeader.U8(h, 0, StateGap);
            MgHeader.U16(h, 12, 24);
        }

        private static void Judge(MgMatch m, int s, ref MgBody b, float judgeTick)
        {
            var h = m.World.Header;
            if (h[11] == 1) { b.i1 = 1; m.Events.Push(MgEventKind.Miss, s, -1, 99, Boards[s].x, Boards[s].y); return; }
            int best = -1;
            float bestD = SearchTicks;
            for (int i = 0; i < h[5]; i++)
            {
                if ((b.i0 & (1 << i)) != 0) continue;
                float d = Mathf.Abs(judgeTick - LineTick(h, i));
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best < 0) { b.lockTicks = 10; return; }
            b.i0 |= 1 << best;
            if (bestD <= PerfectTicks) { b.aux0 |= (byte)(1 << best); m.Events.Push(MgEventKind.Perfect, s, -1, best, Boards[s].x, Boards[s].y); }
            else if (bestD <= GoodTicks) { b.aux1 |= (byte)(1 << best); m.Events.Push(MgEventKind.Good, s, -1, best, Boards[s].x, Boards[s].y); }
            else m.Events.Push(MgEventKind.Miss, s, -1, best, Boards[s].x, Boards[s].y);
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new ChopTimingAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot)
        {
            if (f.header[0] != StateActive) return Oc2Loc.T("다음 재료가 옵니다…");
            return f.header[11] == 1 ? Oc2Loc.T("상한 재료! 썰지 말고 참으세요") : Oc2Loc.T("칼선이 지나갈 때 Y로 썰기!");
        }
    }

    internal sealed class ChopTimingAi : MgAiBase
    {
        private readonly float[] _plan = new float[5];
        private int _round = -1;
        private int _next;
        private bool _skipRotten;

        public ChopTimingAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var h = c.now.header;
            if (h[0] != ChopTimingGame.StateActive) return Emit(c, Vector2.zero);
            int planCount = Mathf.Min((int)h[5], _plan.Length);
            if (h[1] != _round)
            {
                _round = h[1];
                _next = 0;
                float sigma = Mathf.Lerp(2.8f, 0.85f, profile.skill);
                for (int i = 0; i < planCount; i++) _plan[i] = ChopTimingGame.LineTick(h, i) + rng.Gaussian() * sigma;
                _skipRotten = h[11] == 1 && rng.Chance(0.7f + profile.skill * 0.28f);
            }
            if (_skipRotten || _next >= planCount) return Emit(c, Vector2.zero);
            bool cut = c.now.tick >= _plan[_next];
            if (cut) _next++;
            return Emit(c, Vector2.zero, pressY: cut);
        }
    }
}
