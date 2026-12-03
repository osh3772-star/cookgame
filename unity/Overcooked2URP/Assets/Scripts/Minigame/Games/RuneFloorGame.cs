using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G6 Magic school / mirror — rune-floor reaction duel on a 4×4 grid of
    /// four colours. The cauldron calls a colour; when the window closes every
    /// other tile sinks and anyone on it falls until the next round. Standing
    /// on a right tile = +5, first to reach one = +5 more. From round 8 a
    /// "reverse" call means: any tile except that colour. B shoves. Story 5-5
    /// mirrors left/right input (handled by MgMatch for everyone, AI included).
    ///
    /// Header: [0] state (0 shuffle, 1 call, 2 sink), [1] colour, [2] reverse,
    ///         [3-4] ticks left, [5] round, [6] first arrival slot (sbyte).
    /// Tile entity id 0..15: aux = colour, flags bit0 = sunk.
    /// </summary>
    public sealed class RuneFloorGame : MgGame
    {
        public const byte KindTile = 1;
        public const int Grid = 4, Colours = 4;
        public const float TileSize = 1.8f;
        public const int StateShuffle = 0, StateCall = 1, StateSink = 2;
        public static readonly string[] ColourNamesKo = { "빨강", "파랑", "초록", "노랑" };
        public static readonly Color[] ColourValues =
        {
            new Color(0.93f, 0.3f, 0.3f), new Color(0.27f, 0.5f, 0.95f), new Color(0.3f, 0.82f, 0.42f), new Color(0.98f, 0.82f, 0.25f),
        };
        static float Half => Grid * TileSize * 0.5f;

        public override MinigameFamily Family => MinigameFamily.RuneFloor;

        public RuneFloorGame()
        {
            Layout.shape = MgArenaShape.Rect;
            Layout.halfSize = new Vector2(Half, Half);
            Layout.spawns = new[] { new Vector2(-TileSize * 0.5f, -TileSize * 0.5f), new Vector2(TileSize * 0.5f, TileSize * 0.5f) };
            Layout.cameraPosition = new Vector3(0f, 11.5f, -7.5f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.4f);
        }

        public static Vector2 TileCenter(int id) => new Vector2((id % Grid - 1.5f) * TileSize, (id / Grid - 1.5f) * TileSize);

        public static int TileAt(Vector2 p)
        {
            int ix = Mathf.FloorToInt(p.x / TileSize + Grid * 0.5f);
            int iz = Mathf.FloorToInt(p.y / TileSize + Grid * 0.5f);
            if (ix < 0 || iz < 0 || ix >= Grid || iz >= Grid) return -1;
            return iz * Grid + ix;
        }

        public static bool IsSafe(byte colour, int called, bool reverse) => reverse ? colour != called : colour == called;

        public override void Setup(MgMatch m)
        {
            var w = m.World;
            w.Bodies[0] = NewBody(Layout.spawns[0], 0f);
            w.Bodies[1] = NewBody(Layout.spawns[1], 180f);
            for (int i = 0; i < Grid * Grid; i++)
            {
                Vector2 c = TileCenter(i);
                w.Spawn(KindTile, new Vector3(c.x, 0f, c.y), default, (byte)(i % Colours));
            }
            MgHeader.U8(w.Header, 0, StateShuffle);
            MgHeader.U16(w.Header, 3, 30);
            MgHeader.U8(w.Header, 5, 0);
            MgHeader.S8(w.Header, 6, -1);
        }

        private void BeginCall(MgMatch m)
        {
            var w = m.World;
            int round = w.Header[5] + 1;
            bool reverse = round >= 8 && m.Rng.Chance(0.3f);
            int colour = m.Rng.Range(0, Colours);
            int wanted = reverse ? 11 : (round <= 10 ? 3 : 2);
            var palette = new List<byte>(16);
            for (int i = 0; i < wanted; i++) palette.Add((byte)colour);
            while (palette.Count < 16)
            {
                byte c = (byte)m.Rng.Range(0, Colours);
                if (c != colour) palette.Add(c);
            }
            m.Rng.Shuffle(palette);
            for (int i = 0; i < 16; i++) { w.Entities[i].aux = palette[i]; w.Entities[i].flags = 0; }
            MgHeader.U8(w.Header, 0, StateCall);
            MgHeader.U8(w.Header, 1, colour);
            MgHeader.U8(w.Header, 2, reverse ? 1 : 0);
            MgHeader.U16(w.Header, 3, Mathf.Max(36, 75 - 3 * round));
            MgHeader.U8(w.Header, 5, round);
            MgHeader.S8(w.Header, 6, -1);
            m.Events.Push(MgEventKind.Call, -1, -1, colour + (reverse ? 10 : 0));
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            var h = w.Header;
            int state = h[0], colour = h[1];
            bool reverse = h[2] == 1;

            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                if (b.Has(MgBodyFlags.Fallen)) { b.y = Mathf.Max(-3f, b.y - 5f * MgRules.Dt); continue; }
                if (pressed[s].b && b.cooldownTicks == 0) MgKin.StartDash(ref b, input[s].Move, 7f, 6, 30);
                if (b.dashTicks == 0) Walk(ref b, input[s], 4.3f, 45f, 45f);
                MgKin.Integrate(ref b, MgRules.Dt);
                MgKin.ClampRect(ref b, Layout.halfSize);
            }
            ref var a = ref w.Bodies[0];
            ref var c = ref w.Bodies[1];
            float closing = MgKin.Collide(ref a, ref c, 0.4f);
            if (closing > 0f)
            {
                Vector2 n = (c.pos - a.pos).normalized;
                if (a.Has(MgBodyFlags.Dashing)) c.vel += n * 4f;
                if (c.Has(MgBodyFlags.Dashing)) a.vel -= n * 4f;
            }

            if (state == StateCall && (sbyte)h[6] < 0)
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    var b = w.Bodies[s];
                    int t = TileAt(b.pos);
                    if (b.Has(MgBodyFlags.Fallen) || t < 0 || !IsSafe(w.Entities[t].aux, colour, reverse)) continue;
                    MgHeader.S8(h, 6, s);
                    break;
                }

            int left = MgHeader.U16(h, 3) - 1;
            if (left > 0) { MgHeader.U16(h, 3, left); return; }
            switch (state)
            {
                case StateShuffle:
                    BeginCall(m);
                    break;
                case StateCall:
                    for (int i = 0; i < 16; i++)
                        if (!IsSafe(w.Entities[i].aux, colour, reverse)) w.Entities[i].flags = 1;
                    MgHeader.U8(h, 0, StateSink);
                    MgHeader.U16(h, 3, 45);
                {
                    var pts = new int[MgRules.Slots];
                    for (int s = 0; s < MgRules.Slots; s++)
                    {
                        ref var b = ref w.Bodies[s];
                        if (b.Has(MgBodyFlags.Fallen)) continue;
                        int t = TileAt(b.pos);
                        if (t < 0 || w.Entities[t].flags == 1)
                        {
                            b.flags |= MgBodyFlags.Fallen;
                            m.Events.Push(MgEventKind.Fall, s, -1, 0, b.pos.x, b.pos.y);
                            continue;
                        }
                        pts[s] = 5 + ((sbyte)h[6] == s ? 5 : 0);
                    }
                    // Both survivors are scored at the same instant: the first-arrival
                    // bonus, not slot order, decides a sudden death.
                    var b0 = w.Bodies[0];
                    var b1 = w.Bodies[1];
                    if (m.AwardBoth(pts[0], b0.pos.x, b0.pos.y, pts[1], b1.pos.x, b1.pos.y)) return;
                    break;
                }
                case StateSink:
                    for (int i = 0; i < 16; i++) w.Entities[i].flags = 0;
                    for (int s = 0; s < MgRules.Slots; s++)
                    {
                        ref var b = ref w.Bodies[s];
                        if (!b.Has(MgBodyFlags.Fallen)) continue;
                        b.flags = MgBodyFlags.Respawned;
                        b.pos = s == 0 ? new Vector2(-0.45f, 0f) : new Vector2(0.45f, 0f);
                        b.vel = Vector2.zero;
                        b.y = 0f;
                    }
                    MgHeader.U8(h, 0, StateShuffle);
                    MgHeader.U16(h, 3, 24);
                    break;
            }
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new RuneFloorAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot)
        {
            int colour = f.header[1];
            string name = colour < ColourNamesKo.Length ? Oc2Loc.T(ColourNamesKo[colour]) : "?";
            return f.header[0] switch
            {
                StateCall when f.header[2] == 1 => Oc2Loc.T("반전 주문! {0}만 빼고 아무 타일", name),
                StateCall => Oc2Loc.T("{0} 타일로!", name),
                StateSink => Oc2Loc.T("가라앉는 중…"),
                _ => Oc2Loc.T("다음 주문을 기다리세요"),
            };
        }
    }

    internal sealed class RuneFloorAi : MgAiBase
    {
        private int _round = -1;
        private int _target = -1;
        private bool _understood;

        public RuneFloorAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        // The mirror kitchen flips moveX for everyone after input: pre-flip every intent so the AI goes where it means to.
        private static Vector2 Mirror(in MgAiContext c, Vector2 v) => c.spec.variant == MgVariant.MirrorInput ? new Vector2(-v.x, v.y) : v;

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            if (self.Has(MgBodyFlags.Fallen)) return Emit(c, Vector2.zero);
            var f = c.seen;   // the call is seen with reaction delay
            Vector2 me = c.SelfPos;
            if (f.header[0] != RuneFloorGame.StateCall) return Emit(c, Mirror(c, Toward(me, Vector2.zero, 0.6f) * 0.6f));

            int round = f.header[5], colour = f.header[1];
            bool reverse = f.header[2] == 1;
            if (round != _round)
            {
                _round = round;
                _understood = !reverse || rng.Chance(0.6f + profile.skill * 0.38f);
                _target = -1;
            }
            bool believedReverse = reverse && _understood;
            Vector2 opp = c.OppPos;
            int cur = RuneFloorGame.TileAt(me);
            if (_target < 0 || TileTakenByOpp(_target, opp))
            {
                float best = float.MaxValue;
                for (int i = 0; i < f.entityCount; i++)
                {
                    var e = f.entities[i];
                    if (e.kind != RuneFloorGame.KindTile || !RuneFloorGame.IsSafe(e.aux, colour, believedReverse)) continue;
                    Vector2 tc = RuneFloorGame.TileCenter(e.id);
                    float cost = Vector2.Distance(me, tc) + (TileTakenByOpp(e.id, opp) ? 2.5f : 0f);
                    if (cost < best) { best = cost; _target = e.id; }
                }
            }
            if (_target < 0) return Emit(c, Vector2.zero);
            Vector2 goal = RuneFloorGame.TileCenter(_target);
            if (cur == _target && Vector2.Distance(me, goal) < 0.5f)
            {
                bool shove = Vector2.Distance(me, opp) < 1.3f && RuneFloorGame.TileAt(opp) == _target && rng.Chance(0.05f + 0.1f * profile.skill);
                return Emit(c, shove ? Mirror(c, (opp - me).normalized) : Vector2.zero, pressB: shove);
            }
            Vector2 move = Toward(me, goal, 0.2f);
            if (c.spec.variant == MgVariant.MirrorInput) move.x = -move.x;   // the match mirrors it back
            return Emit(c, move);
        }

        private static bool TileTakenByOpp(int tile, Vector2 opp) => RuneFloorGame.TileAt(opp) == tile;
    }
}
