using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G7 Vortex / lab — meteor ingredient catch. Each meteor shows its
    /// shadow 1.2 s before landing; whoever stands closest to the centre
    /// inside the shadow (0.85 m) when it lands catches it: +5, golden +15.
    /// Spiked meteors stun the catcher for 1.5 s. Drops come faster and in
    /// larger numbers over time; B is a body-check dash.
    ///
    /// Meteor entity: pos.y = height (falls from 9 m), timer = ticks to land,
    /// kind 1 normal, 2 golden, 3 spiked.
    /// </summary>
    public sealed class MeteorCatchGame : MgGame
    {
        public const byte KindNormal = 1, KindGolden = 2, KindSpiked = 3;
        public const float Half = 5.5f, CatchRadius = 0.85f, DropHeight = 9f;
        public const int FallTicks = 36;
        private float _spawnAcc;

        public override MinigameFamily Family => MinigameFamily.MeteorCatch;

        public MeteorCatchGame()
        {
            Layout.shape = MgArenaShape.Rect;
            Layout.halfSize = new Vector2(Half, Half);
            Layout.spawns = new[] { new Vector2(-2f, 0f), new Vector2(2f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 13.5f, -9f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.6f);
        }

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 90f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], -90f);
            _spawnAcc = 0.5f;
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                if (pressed[s].b && b.cooldownTicks == 0 && b.CanAct) MgKin.StartDash(ref b, input[s].Move, 8f, 6, 40);
                if (b.dashTicks == 0) Walk(ref b, input[s], 4.5f);
                MgKin.Integrate(ref b, MgRules.Dt);
                MgKin.ClampRect(ref b, Layout.halfSize);
            }
            ref var a = ref w.Bodies[0];
            ref var c = ref w.Bodies[1];
            if (MgKin.Collide(ref a, ref c, 0.3f) > 0f)
            {
                Vector2 n = (c.pos - a.pos).normalized;
                if (a.Has(MgBodyFlags.Dashing)) c.vel += n * 3.5f;
                if (c.Has(MgBodyFlags.Dashing)) a.vel -= n * 3.5f;
            }

            float ramp = Mathf.Clamp01(m.PlayTicks / (float)MgRules.MatchTicks);
            float interval = Mathf.Lerp(1.5f, 0.85f, ramp);
            int maxAlive = 2 + Mathf.RoundToInt(ramp * 2f);
            _spawnAcc += MgRules.Dt / interval;
            while (_spawnAcc >= 1f)
            {
                _spawnAcc -= 1f;
                if (w.CountAlive() >= maxAlive) continue;
                if (TryPickSpot(m, out Vector2 p))
                {
                    float r = m.Rng.Value();
                    byte kind = r < 0.1f ? KindGolden : r < 0.28f ? KindSpiked : KindNormal;
                    int id = w.Spawn(kind, new Vector3(p.x, DropHeight, p.y), default, (byte)m.Rng.Range(0, 6));
                    if (id >= 0) w.Entities[id].timer = FallTicks - Mathf.RoundToInt(ramp * 8f);
                }
            }

            var ents = w.Entities;
            for (int id = 0; id < ents.Length; id++)
            {
                if (!ents[id].alive) continue;
                ref var e = ref ents[id];
                if (e.i0 == 0) e.i0 = e.timer;   // remember the full fall length for height
                e.timer--;
                e.pos.y = DropHeight * Mathf.Max(0f, e.timer) / Mathf.Max(1, e.i0);
                if (e.timer > 0) continue;
                Vector2 p = new Vector2(e.pos.x, e.pos.z);
                int catcher = -1;
                float best = CatchRadius;
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    var b = w.Bodies[s];
                    if (!b.CanAct) continue;
                    float d = Vector2.Distance(b.pos, p);
                    if (d < best) { best = d; catcher = s; }
                }
                byte kind = e.kind;
                w.Despawn(id);
                if (catcher < 0) { m.Events.Push(MgEventKind.Splash, -1, -1, kind, p.x, p.y); continue; }
                if (kind == KindSpiked)
                {
                    ref var b = ref w.Bodies[catcher];
                    b.flags |= MgBodyFlags.Stunned;
                    b.stunTicks = 45;
                    b.vel = Vector2.zero;
                    m.Events.Push(MgEventKind.Stun, catcher, -1, 0, p.x, p.y);
                    continue;
                }
                int pts = kind == KindGolden ? 15 : 5;
                m.Events.Push(MgEventKind.Pickup, catcher, -1, pts, p.x, p.y);
                if (m.Award(catcher, pts, p.x, p.y)) return;
            }
        }

        private static bool TryPickSpot(MgMatch m, out Vector2 p)
        {
            for (int attempt = 0; attempt < 8; attempt++)
            {
                p = new Vector2(m.Rng.Range(-Half + 0.7f, Half - 0.7f), m.Rng.Range(-Half + 0.7f, Half - 0.7f));
                bool ok = true;
                foreach (var e in m.World.Entities)
                    if (e.alive && Vector2.Distance(p, new Vector2(e.pos.x, e.pos.z)) < 1.8f) { ok = false; break; }
                if (ok) return true;
            }
            p = default;
            return false;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new MeteorCatchAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot) => Oc2Loc.T("그림자 한가운데에 서서 받으세요 — 붉은 가시 운석은 피하기");
    }

    internal sealed class MeteorCatchAi : MgAiBase
    {
        private readonly Dictionary<byte, bool> _recognised = new Dictionary<byte, bool>();
        private readonly List<byte> _stale = new List<byte>();
        private int _target = -1;

        public MeteorCatchAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            Vector2 me = c.SelfPos, opp = c.OppPos;
            if (c.Self.Has(MgBodyFlags.Stunned)) return Emit(c, Vector2.zero);
            float speed = 4.5f * profile.speedScale;
            float bestScore = 0f;
            int best = -1;
            Vector2 bestPos = me;
            for (int i = 0; i < c.seen.entityCount; i++)
            {
                var e = c.seen.entities[i];
                Vector2 p = new Vector2(e.pos.x, e.pos.z);
                float eta = e.pos.y / MeteorCatchGame.DropHeight * (MeteorCatchGame.FallTicks * MgRules.Dt);
                float travel = Mathf.Max(0f, Vector2.Distance(me, p) - 0.3f) / speed;
                if (travel > eta + 0.1f) continue;
                if (!_recognised.TryGetValue(e.id, out bool spotted))
                {
                    spotted = rng.Chance(0.45f + profile.skill * 0.5f);
                    _recognised[e.id] = spotted;
                }
                if (e.kind == MeteorCatchGame.KindSpiked && spotted) continue;
                float value = e.kind == MeteorCatchGame.KindGolden ? 15f : 5f;
                if (Vector2.Distance(opp, p) < Vector2.Distance(me, p) - 0.6f) value *= 0.35f;
                float score = value / (eta + 0.3f);
                if (score > bestScore) { bestScore = score; best = e.id; bestPos = p; }
            }
            // Entity slots are reused by later meteors: forget ids that left the frame,
            // so one unlucky "not spotted" roll does not stick to a slot all match.
            _stale.Clear();
            foreach (var id in _recognised.Keys) if (!c.seen.TryGetEntity(id, out _)) _stale.Add(id);
            foreach (var id in _stale) _recognised.Remove(id);
            _target = best;
            if (best < 0) return Emit(c, Toward(me, Vector2.zero, 1.2f) * 0.5f);

            // Avoid standing under a known spiked shadow while walking.
            Vector2 move = Toward(me, bestPos, 0.08f);
            bool contest = Vector2.Distance(opp, bestPos) < 1.2f && Vector2.Distance(me, opp) < 1.5f
                           && rng.Chance(0.04f + 0.12f * profile.skill);
            return Emit(c, contest ? (opp - me).normalized : move, pressB: contest);
        }
    }
}
