using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G2 Sushi — covered-plate memory duel on a conveyor loop. Each round:
    /// all lids open for 2 s, close, the belt rushes for 0.8 s, then an order
    /// appears. A opens the plate in front of you: right dish = +10 and the
    /// round ends; wrong dish stays open 2 s for both players to see and
    /// locks your hands for 1.5 s. Ten plates = five dishes × 2.
    ///
    /// Header: [0] round state (0 reveal, 1 rush, 2 order, 3 resolve)
    ///         [1] order dish, [2-3] state ticks left, [4] round, [5] belt dir (0/1)
    /// Plate entity: aux = dish (0xFF when closed after redaction),
    ///               flags bit0 open, bit1 matched.
    /// </summary>
    public sealed class SushiMemoryGame : MgGame
    {
        public const byte KindPlate = 1;
        public const int Plates = 10, Dishes = 5;
        public const float BeltA = 5.0f, BeltB = 3.2f;
        public const byte FlagOpen = 1, FlagMatched = 2;
        public const int StateReveal = 0, StateRush = 1, StateOrder = 2, StateResolve = 3;
        const float BeltSpeed = 0.034f;      // revolutions per second
        const float ReachRadius = 1.35f;

        public static readonly string[] DishNamesKo = { "연어 초밥", "새우 초밥", "참치 초밥", "오이 김밥", "달걀 초밥" };

        private float _beltT;

        public override MinigameFamily Family => MinigameFamily.SushiMemory;

        public SushiMemoryGame()
        {
            Layout.shape = MgArenaShape.Oval;
            Layout.halfSize = new Vector2(BeltA, BeltB);
            Layout.spawns = new[] { new Vector2(-1.6f, 0f), new Vector2(1.6f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 12f, -8.5f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.3f);
        }

        public static Vector2 BeltPoint(float t)
        {
            float a = t * Mathf.PI * 2f;
            return new Vector2(Mathf.Cos(a) * BeltA, Mathf.Sin(a) * BeltB);
        }

        public override void Setup(MgMatch m)
        {
            var w = m.World;
            w.Bodies[0] = NewBody(Layout.spawns[0], 0f);
            w.Bodies[1] = NewBody(Layout.spawns[1], 0f);
            _beltT = 0f;
            for (int i = 0; i < Plates; i++)
            {
                w.Spawn(KindPlate, Vector3.zero);
                w.Entities[i].f0 = i / (float)Plates;
            }
            StartRound(m, 0);
        }

        private void StartRound(MgMatch m, int round)
        {
            var w = m.World;
            var dishes = new List<byte>(Plates);
            for (int i = 0; i < Plates; i++) dishes.Add((byte)(i % Dishes));
            m.Rng.Shuffle(dishes);
            for (int i = 0; i < Plates; i++)
            {
                w.Entities[i].aux = dishes[i];
                w.Entities[i].flags = FlagOpen;
                w.Entities[i].timer = 0;
            }
            MgHeader.U8(w.Header, 0, StateReveal);
            MgHeader.U8(w.Header, 1, m.Rng.Range(0, Dishes));
            MgHeader.U16(w.Header, 2, 60);
            MgHeader.U8(w.Header, 4, round);
            MgHeader.U8(w.Header, 5, m.Rng.Chance(0.5f) ? 1 : 0);
            m.Events.Push(MgEventKind.Reveal, -1, -1, round);
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            var h = w.Header;
            int state = h[0];
            int left = MgHeader.U16(h, 2);
            float dir = h[5] == 1 ? -1f : 1f;
            float speed = BeltSpeed * (state == StateRush ? 4f : 1f);
            _beltT = Mathf.Repeat(_beltT + dir * speed * MgRules.Dt, 1f);
            for (int i = 0; i < Plates; i++)
            {
                ref var e = ref w.Entities[i];
                Vector2 p = BeltPoint(Mathf.Repeat(e.f0 + _beltT, 1f));
                e.pos = new Vector3(p.x, 0.55f, p.y);
                if (state == StateOrder && e.timer > 0 && --e.timer == 0) e.flags = (byte)(e.flags & ~FlagOpen);
            }

            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                if (pressed[s].b && b.cooldownTicks == 0) MgKin.StartDash(ref b, input[s].Move, 8f, 5, 30);
                if (b.dashTicks == 0) Walk(ref b, input[s], 4.4f);
                MgKin.Integrate(ref b, MgRules.Dt);
                ClampInsideBelt(ref b);
                b.Set(MgBodyFlags.Acting, b.lockTicks > 0);
                if (state == StateOrder && pressed[s].a && b.lockTicks == 0)
                    if (TryOpen(m, s, ref b)) return;
            }
            MgKin.Collide(ref w.Bodies[0], ref w.Bodies[1], 0.3f);

            // A correct open switched the state mid-tick: the new state's
            // timer was just set and must not be decremented until next tick.
            if (h[0] != state) return;

            if (--left > 0) { MgHeader.U16(h, 2, left); return; }
            switch (state)
            {
                case StateReveal:
                    for (int i = 0; i < Plates; i++) w.Entities[i].flags = 0;
                    MgHeader.U8(h, 0, StateRush); MgHeader.U16(h, 2, 25);
                    break;
                case StateRush:
                    MgHeader.U8(h, 0, StateOrder); MgHeader.U16(h, 2, 30 * 20);
                    m.Events.Push(MgEventKind.Call, -1, -1, h[1]);
                    break;
                case StateOrder:   // nobody found it in 20 s: reshuffle
                case StateResolve:
                    StartRound(m, h[4] + 1);
                    break;
            }
        }

        private bool TryOpen(MgMatch m, int s, ref MgBody b)
        {
            var w = m.World;
            int best = -1;
            float bestD = ReachRadius;
            for (int i = 0; i < Plates; i++)
            {
                var e = w.Entities[i];
                if ((e.flags & FlagOpen) != 0) continue;
                float d = Vector2.Distance(b.pos, MgKin.XZ(e.pos));
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best < 0) return false;
            ref var plate = ref w.Entities[best];
            plate.flags = FlagOpen;
            int order = w.Header[1];
            if (plate.aux == order)
            {
                plate.flags |= FlagMatched;
                MgHeader.U8(w.Header, 0, StateResolve);
                MgHeader.U16(w.Header, 2, 18);
                for (int i = 0; i < Plates; i++) w.Entities[i].flags |= FlagOpen;
                return m.Award(s, 10, plate.pos.x, plate.pos.z);
            }
            plate.timer = 60;
            b.lockTicks = 45;
            m.Events.Push(MgEventKind.Miss, s, -1, plate.aux, plate.pos.x, plate.pos.z);
            return false;
        }

        private static void ClampInsideBelt(ref MgBody b)
        {
            float a = BeltA - 1.05f, c = BeltB - 1.05f;
            float k = (b.pos.x * b.pos.x) / (a * a) + (b.pos.y * b.pos.y) / (c * c);
            if (k <= 1f) return;
            float s = 1f / Mathf.Sqrt(k);
            b.pos *= s;
            b.vel *= 0.5f;
        }

        public override void Redact(MgFrame f)
        {
            for (int i = 0; i < f.entityCount; i++)
                if (f.entities[i].kind == KindPlate && (f.entities[i].flags & FlagOpen) == 0)
                    f.entities[i].aux = 0xFF;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new SushiMemoryAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot)
        {
            int dish = f.header[1];
            string name = dish < DishNamesKo.Length ? Oc2Loc.T(DishNamesKo[dish]) : "?";
            return f.header[0] switch
            {
                StateReveal => Oc2Loc.T("접시를 기억하세요!"),
                StateRush => Oc2Loc.T("벨트가 돌아갑니다…"),
                StateOrder => Oc2Loc.T("주문: {0} — 벨트 앞에서 A로 열기", name),
                _ => Oc2Loc.T("정답: {0}", name),
            };
        }
    }

    internal sealed class SushiMemoryAi : MgAiBase
    {
        private readonly int[] _belief = new int[SushiMemoryGame.Plates];
        private readonly int[] _revealSeen = new int[SushiMemoryGame.Plates];
        private readonly bool[] _seenOpen = new bool[SushiMemoryGame.Plates];
        private int _lastRound = -1;
        private int _lastState = -1;
        private int _wait;
        private int _target = -1;

        public SushiMemoryAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed)
        {
            for (int i = 0; i < _belief.Length; i++) _belief[i] = -1;
        }

        private float MemoryChance => 0.3f + profile.skill * 0.6f;

        public override MgInput Think(in MgAiContext c)
        {
            var f = c.seen;
            int state = f.header[0], round = f.header[4];
            if (round != _lastRound)
            {
                for (int i = 0; i < _belief.Length; i++) { _belief[i] = -1; _revealSeen[i] = -1; _seenOpen[i] = false; }
                _lastRound = round;
                _target = -1;
            }

            // Reveal: note every dish; when the lids close each plate is
            // remembered with a skill-based chance. Later, a plate opened by a
            // miss is learned once (both players saw it).
            for (int i = 0; i < f.entityCount; i++)
            {
                var e = f.entities[i];
                if (e.kind != SushiMemoryGame.KindPlate || e.id >= _belief.Length) continue;
                if (e.aux == 0xFF) { _seenOpen[e.id] = false; continue; }
                if (state == SushiMemoryGame.StateReveal) { _revealSeen[e.id] = e.aux; continue; }
                if (!_seenOpen[e.id]) { _seenOpen[e.id] = true; if (rng.Chance(0.5f + profile.skill * 0.45f)) _belief[e.id] = e.aux; }
            }
            if (state == SushiMemoryGame.StateRush && _lastState == SushiMemoryGame.StateReveal)
                for (int i = 0; i < _belief.Length; i++)
                    _belief[i] = _revealSeen[i] >= 0 && rng.Chance(MemoryChance) ? _revealSeen[i] : -1;
            _lastState = state;

            Vector2 me = c.SelfPos;
            if (state != SushiMemoryGame.StateOrder || c.Self.timer > 0) return Emit(c, Toward(me, Vector2.zero, 0.8f) * 0.5f);

            int order = f.header[1];
            if (_target < 0 || _target >= f.entityCount || !PlateClosed(c.now, _target))
            {
                _target = -1;
                float best = float.MaxValue;
                for (int i = 0; i < c.now.entityCount; i++)
                {
                    var e = c.now.entities[i];
                    if (e.kind != SushiMemoryGame.KindPlate || (e.flags & SushiMemoryGame.FlagOpen) != 0) continue;
                    bool known = _belief[e.id] == order;
                    bool unknown = _belief[e.id] < 0;
                    if (!known && !unknown) continue;
                    float cost = Vector2.Distance(me, new Vector2(e.pos.x, e.pos.z)) + (known ? 0f : 6f + rng.Value() * 2f);
                    if (cost < best) { best = cost; _target = e.id; }
                }
                _wait = profile.reactionTicks;
            }
            if (_target < 0 || !c.now.TryGetEntity((byte)_target, out var plate)) return Emit(c, Vector2.zero);
            Vector2 p = new Vector2(plate.pos.x, plate.pos.z);
            Vector2 stand = p * 0.72f;
            float d = Vector2.Distance(me, p);
            bool open = d < 1.15f && --_wait <= 0;
            if (open) _wait = profile.reactionTicks + 4;
            return Emit(c, Toward(me, stand, 0.2f), pressA: open);
        }

        private static bool PlateClosed(MgFrame f, int id) =>
            f.TryGetEntity((byte)id, out var e) && (e.flags & SushiMemoryGame.FlagOpen) == 0;
    }
}
