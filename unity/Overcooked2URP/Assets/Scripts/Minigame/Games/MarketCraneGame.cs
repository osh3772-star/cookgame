using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G8 City market — crane grab. Each player drives an overhead trolley
    /// (body) over a shared crate pile; body.y is the claw height. Hold Y to
    /// lower the claw, release to close and lift. A crate is caught when the
    /// claw closes within 0.38 m of its centre; a heavy crate grabbed more
    /// than 0.15 m off-centre slips out after 1 s. Carry it over your own bin
    /// (claw up) to bank it: normal +10, heavy +20, golden +30. The two
    /// trolleys run on rails at different heights and pass over each other;
    /// only a B ram connects — and knocks the other trolley's crate loose.
    /// (Solid trolleys let two players wedge each other over one crate forever.)
    /// Crate entity: kind 1 normal, 2 heavy, 3 golden; owner = carrier slot.
    /// </summary>
    public sealed class MarketCraneGame : MgGame
    {
        public const byte KindNormal = 1, KindHeavy = 2, KindGolden = 3;
        public const float HalfX = 6.2f, HalfZ = 4.4f, ClawTop = 2.8f, ClawBottom = 0.5f, BinRadius = 1.0f;
        public static readonly Vector2[] Bins = { new Vector2(-5.3f, 0f), new Vector2(5.3f, 0f) };
        const float GrabTolerance = 0.38f, HeavyTolerance = 0.15f;

        public override MinigameFamily Family => MinigameFamily.MarketCrane;

        public MarketCraneGame()
        {
            Layout.shape = MgArenaShape.Rect;
            Layout.halfSize = new Vector2(HalfX, HalfZ);
            Layout.spawns = new[] { new Vector2(-4.2f, 0f), new Vector2(4.2f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 14f, -9.5f);
            Layout.cameraLookAt = new Vector3(0f, 0.6f, 0.4f);
        }

        public static int Points(byte kind) => kind == KindGolden ? 30 : kind == KindHeavy ? 20 : 10;

        public override void Setup(MgMatch m)
        {
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = NewBody(Layout.spawns[s], 0f, 0.55f);
                b.y = ClawTop;
                m.World.Bodies[s] = b;
            }
            for (int i = 0; i < 8; i++) SpawnCrate(m);
        }

        private static void SpawnCrate(MgMatch m)
        {
            for (int attempt = 0; attempt < 10; attempt++)
            {
                Vector2 p = new Vector2(m.Rng.Range(-3.4f, 3.4f), m.Rng.Range(-3.4f, 3.4f));
                bool ok = true;
                foreach (var e in m.World.Entities)
                    if (e.alive && e.owner < 0 && Vector2.Distance(p, new Vector2(e.pos.x, e.pos.z)) < 0.9f) { ok = false; break; }
                if (!ok) continue;
                int heavies = 0;
                foreach (var e in m.World.Entities) if (e.alive && e.owner < 0 && e.kind == KindHeavy) heavies++;
                float r = m.Rng.Value();
                byte kind = r < 0.08f ? KindGolden : r < 0.3f && heavies < 2 ? KindHeavy : KindNormal;
                m.World.Spawn(kind, new Vector3(p.x, 0.25f, p.y));
                return;
            }
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                var inp = input[s];
                int carried = Carried(w, s);
                bool lowering = inp.IsHeld(MgInput.HeldY) && carried < 0;
                if (lowering) b.y = Mathf.MoveTowards(b.y, ClawBottom, 2.6f * MgRules.Dt);
                else
                {
                    if (b.i0 == 1 && carried < 0) TryGrab(m, s, ref b);   // claw was down and just released
                    b.y = Mathf.MoveTowards(b.y, ClawTop, 2.2f * MgRules.Dt);
                }
                b.i0 = lowering && b.y <= ClawBottom + 0.15f ? 1 : (lowering ? b.i0 : 0);
                b.Set(MgBodyFlags.Acting, lowering);
                carried = Carried(w, s);
                b.Set(MgBodyFlags.Holding, carried >= 0);

                float speed = b.y < 2f ? 1.0f : carried >= 0 ? (w.Entities[carried].kind == KindHeavy ? 2.1f : 2.6f) : 3.1f;
                // The dash is a ram for stealing, not a travel boost: only with the
                // claw up and empty, every 3 s (spamming it used to beat any AI).
                bool canRam = carried < 0 && !lowering && b.y > ClawTop - 0.3f;
                if (pressed[s].b && b.cooldownTicks == 0 && canRam) MgKin.StartDash(ref b, inp.Move, 6.5f, 8, 90);
                if (b.dashTicks == 0)
                {
                    MgKin.Steer(ref b, inp.Move, speed, 10f, 12f, MgRules.Dt);
                    MgKin.Face(ref b, inp.Move, 400f, MgRules.Dt);
                }
                MgKin.Integrate(ref b, MgRules.Dt);
                MgKin.ClampRect(ref b, Layout.halfSize);

                if (carried >= 0)
                {
                    ref var crate = ref w.Entities[carried];
                    crate.pos = new Vector3(b.pos.x, b.y - 0.45f, b.pos.y);
                    if (crate.timer > 0 && --crate.timer == 0) { Drop(m, carried, s, MgEventKind.Miss); continue; }
                    if (Vector2.Distance(b.pos, Bins[s]) < BinRadius && b.y > 1.5f)
                    {
                        byte kind = crate.kind;
                        w.Despawn(carried);
                        m.Events.Push(MgEventKind.Pickup, s, -1, Points(kind), b.pos.x, b.pos.y);
                        if (m.Award(s, Points(kind), b.pos.x, b.pos.y)) return;
                    }
                }
            }

            ref var a = ref w.Bodies[0];
            ref var c = ref w.Bodies[1];
            bool d0 = a.Has(MgBodyFlags.Dashing), d1 = c.Has(MgBodyFlags.Dashing);
            float closing = d0 || d1 ? MgKin.Collide(ref a, ref c, 0.4f) : 0f;
            if (closing > 0f)
            {
                m.Events.Push(MgEventKind.Bump, -1, -1, 0, (a.pos.x + c.pos.x) * 0.5f, (a.pos.y + c.pos.y) * 0.5f);
                if (d0) { int k = Carried(w, 1); if (k >= 0) Drop(m, k, 1, MgEventKind.Steal); }
                if (d1) { int k = Carried(w, 0); if (k >= 0) Drop(m, k, 0, MgEventKind.Steal); }
            }

            // Dropped crates fall back to the floor.
            for (int id = 0; id < w.Entities.Length; id++)
            {
                ref var e = ref w.Entities[id];
                if (!e.alive || e.owner >= 0 || e.pos.y <= 0.25f) continue;
                e.pos.y = Mathf.Max(0.25f, e.pos.y - 6f * MgRules.Dt);
            }
            int onFloor = 0;
            foreach (var e in w.Entities) if (e.alive && e.owner < 0) onFloor++;
            if (onFloor < 6) SpawnCrate(m);
        }

        private static int Carried(MgWorld w, int s)
        {
            for (int i = 0; i < w.Entities.Length; i++) if (w.Entities[i].alive && w.Entities[i].owner == s) return i;
            return -1;
        }

        private static void TryGrab(MgMatch m, int s, ref MgBody b)
        {
            var w = m.World;
            int best = -1;
            float bestD = GrabTolerance;
            for (int i = 0; i < w.Entities.Length; i++)
            {
                var e = w.Entities[i];
                if (!e.alive || e.owner >= 0 || e.pos.y > 0.4f) continue;
                float d = Vector2.Distance(b.pos, new Vector2(e.pos.x, e.pos.z));
                if (d < bestD) { bestD = d; best = i; }
            }
            if (best < 0) { m.Events.Push(MgEventKind.Miss, s, -1, 0, b.pos.x, b.pos.y); return; }
            ref var crate = ref w.Entities[best];
            crate.owner = (sbyte)s;
            crate.timer = crate.kind == KindHeavy && bestD > HeavyTolerance ? 30 : 0;
            crate.flags = (byte)(crate.timer > 0 ? 1 : 0);   // bit0 slipping
            m.Events.Push(MgEventKind.Pickup, s, -1, 0, b.pos.x, b.pos.y);
        }

        private static void Drop(MgMatch m, int id, int s, MgEventKind why)
        {
            ref var crate = ref m.World.Entities[id];
            crate.owner = -1;
            crate.timer = 0;
            crate.flags = 0;
            // A steal is credited to the rammer (slot) with the victim as the other side, like Raft.
            if (why == MgEventKind.Steal) m.Events.Push(why, MgRules.Other(s), s, 0, crate.pos.x, crate.pos.z);
            else m.Events.Push(why, s, -1, 0, crate.pos.x, crate.pos.z);
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new MarketCraneAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot) => Oc2Loc.T("Y를 누르고 있으면 집게가 내려가고, 떼면 집어 올립니다 — 내 바구니로!");
    }

    internal sealed class MarketCraneAi : MgAiBase
    {
        private int _target = -1;
        private Vector2 _offset;
        private int _settle;
        private bool _lowering;
        private float _bestDist = float.MaxValue;
        private int _stall;
        private int _avoid = -1;

        public MarketCraneAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            Vector2 me = c.SelfPos, opp = c.OppPos;
            bool carrying = self.Has(MgBodyFlags.Holding);
            if (!carrying && !_lowering && self.y < MarketCraneGame.ClawTop - 0.25f)
                return Emit(c, Vector2.zero);      // claw still rising after a release
            if (carrying)
            {
                _lowering = false;
                Vector2 bin = MarketCraneGame.Bins[slot];
                return Emit(c, Toward(me, bin, 0.3f));
            }
            // Ram a rival carrying past us.
            var o = c.Opp;
            if (o.Has(MgBodyFlags.Holding) && Vector2.Distance(me, opp) < 1.9f && rng.Chance(0.03f + 0.1f * profile.skill))
                return Emit(c, (opp - me).normalized, pressB: true);

            if (_target < 0 || !c.seen.TryGetEntity((byte)_target, out var t) || t.owner >= 0)
            {
                _target = -1;
                float best = 0f;
                for (int i = 0; i < c.seen.entityCount; i++)
                {
                    var e = c.seen.entities[i];
                    if (e.owner >= 0 || e.id == _avoid) continue;
                    Vector2 ep = new Vector2(e.pos.x, e.pos.z);
                    float v = MarketCraneGame.Points(e.kind) / (Vector2.Distance(me, ep) + 1.5f);
                    if (e.kind == MarketCraneGame.KindHeavy && profile.skill < 0.6f) v *= 0.3f;   // risky for an imprecise claw
                    if (Vector2.Distance(opp, ep) < Vector2.Distance(me, ep)) v *= 0.35f;   // the rival is closer
                    if (Mathf.Sign(ep.x) == Mathf.Sign(MarketCraneGame.Bins[slot].x)) v *= 1.3f;   // own side
                    if (v > best) { best = v; _target = e.id; }
                }
                float sigma = Mathf.Lerp(0.2f, 0.06f, profile.skill);
                _offset = new Vector2(rng.Gaussian(), rng.Gaussian()) * sigma;
                _settle = 0;
                _bestDist = float.MaxValue;
                _stall = 0;
                if (_target < 0) return Emit(c, Vector2.zero);
                c.seen.TryGetEntity((byte)_target, out t);
            }
            Vector2 goal = new Vector2(t.pos.x, t.pos.z) + _offset;
            float d = Vector2.Distance(me, goal);
            if (!_lowering && d > 0.12f)
            {
                // Not getting closer for a second (rival on it, crate pushed): pick another.
                if (d < _bestDist - 0.05f) { _bestDist = d; _stall = 0; }
                else if (++_stall > 30) { _avoid = _target; _target = -1; return Emit(c, Vector2.zero); }
                _settle = 0;
                return Emit(c, Toward(me, goal, 0.05f) * Mathf.Clamp01(d * 1.5f + 0.2f));
            }
            // Over the crate: lower until the bottom, then release (one more tick without Y).
            _lowering = true;
            _settle++;
            bool hold = self.y > MarketCraneGame.ClawBottom + 0.1f || _settle < 3;
            if (!hold) { _target = -1; _lowering = false; }
            return Emit(c, Vector2.zero, holdY: hold);
        }
    }
}
