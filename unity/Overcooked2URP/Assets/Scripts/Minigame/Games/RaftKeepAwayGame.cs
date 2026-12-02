using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G4 Water — golden-fish keep-away on rafts. Heavy raft inertia and a
    /// slow clockwise current. Touch the free fish to grab it; while holding
    /// it you earn +5 every 2 s but drift 15% slower. Ramming the holder hard
    /// (or with the B paddle dash) knocks the fish loose; the holder can A
    /// tail-slap a chaser in front of them.
    /// </summary>
    public sealed class RaftKeepAwayGame : MgGame
    {
        public const byte KindFish = 1;
        public const float PondRadius = 7f;
        const float Speed = 4.0f, HolderSpeed = 3.4f, Accel = 3.6f, Drag = 1.3f;
        const int HoldScoreTicks = 60, GrabLockTicks = 30;

        public override MinigameFamily Family => MinigameFamily.RaftKeepAway;

        public RaftKeepAwayGame()
        {
            Layout.shape = MgArenaShape.Circle;
            Layout.radius = PondRadius;
            Layout.obstacles.Add(MgObstacle.Round(0f, 3.1f, 0.7f, 0.8f));
            Layout.obstacles.Add(MgObstacle.Round(-2.7f, -1.7f, 0.7f, 0.8f));
            Layout.obstacles.Add(MgObstacle.Round(2.7f, -1.7f, 0.7f, 0.8f));
            Layout.spawns = new[] { new Vector2(-4.6f, 0f), new Vector2(4.6f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 13.5f, -9.5f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.5f);
        }

        public static Vector2 Current(Vector2 p) => new Vector2(p.y, -p.x).normalized * (p.magnitude > 0.5f ? 0.4f : 0f);

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 90f, 0.75f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], -90f, 0.75f);
            m.World.Spawn(KindFish, new Vector3(0f, 0.3f, 0f));
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            ref var fish = ref w.Entities[0];
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                var inp = input[s];
                bool holder = fish.alive && fish.owner == s;
                b.Set(MgBodyFlags.Holding, holder);
                b.mass = holder ? 1.2f : 1f;
                if (pressed[s].b && b.cooldownTicks == 0 && b.CanAct)
                {
                    b.vel += (inp.Move.sqrMagnitude > 0.04f ? inp.Move.normalized : b.Facing) * 4.5f;
                    b.dashTicks = 10; b.cooldownTicks = 60; b.flags |= MgBodyFlags.Dashing;
                    m.Events.Push(MgEventKind.Dash, s, -1, 0, b.pos.x, b.pos.y);
                }
                if (holder && pressed[s].a && b.i1 <= 0) TailSlap(m, s, ref b);
                if (b.i1 > 0) b.i1--;
                Vector2 wish = b.CanAct ? inp.Move : Vector2.zero;
                MgKin.Steer(ref b, wish, holder ? HolderSpeed : Speed, Accel, Drag, MgRules.Dt);
                MgKin.Face(ref b, wish, 240f, MgRules.Dt);
                b.pos += (b.vel + Current(b.pos)) * MgRules.Dt;
                MgKin.ClampCircle(ref b, PondRadius);
                foreach (var o in Layout.obstacles) MgKin.PushOutCircle(ref b, o.center, o.radius, 0.5f);
                if (holder && ++b.i0 >= HoldScoreTicks)
                {
                    b.i0 = 0;
                    if (m.Award(s, 5, b.pos.x, b.pos.y)) return;
                }
                if (!holder) b.i0 = 0;
            }

            ref var r0 = ref w.Bodies[0];
            ref var r1 = ref w.Bodies[1];
            bool d0 = r0.Has(MgBodyFlags.Dashing), d1 = r1.Has(MgBodyFlags.Dashing);
            float closing = MgKin.Collide(ref r0, ref r1, 0.6f);
            if (closing > 0f)
            {
                m.Events.Push(MgEventKind.Bump, -1, -1, (int)(closing * 10f), (r0.pos.x + r1.pos.x) * 0.5f, (r0.pos.y + r1.pos.y) * 0.5f);
                if (fish.alive && fish.owner >= 0)
                {
                    int holder = fish.owner;
                    bool rammerDashed = holder == 0 ? d1 : d0;
                    if (closing >= 2.3f || rammerDashed) KnockLoose(m, holder);
                }
            }

            // Fish: carried, or drifting and grabbable.
            if (fish.owner >= 0)
            {
                var hb = w.Bodies[fish.owner];
                fish.pos = MgKin.X0Z(hb.pos, 0.55f);
            }
            else
            {
                fish.timer = Mathf.Max(0, fish.timer - 1);
                Vector2 p = MgKin.XZ(fish.pos);
                Vector2 v = MgKin.XZ(fish.vel);
                v = Vector2.MoveTowards(v, Current(p), 3f * MgRules.Dt);
                p += v * MgRules.Dt;
                if (p.magnitude > PondRadius - 0.6f) { p = p.normalized * (PondRadius - 0.6f); v = -v * 0.4f; }
                fish.pos = MgKin.X0Z(p, 0.3f);
                fish.vel = MgKin.X0Z(v);
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    ref var b = ref w.Bodies[s];
                    if (b.lockTicks > 0 || !b.CanAct || Vector2.Distance(b.pos, p) > b.radius + 0.35f) continue;
                    fish.owner = (sbyte)s;
                    fish.vel = Vector3.zero;
                    b.i0 = 0;
                    m.Events.Push(MgEventKind.Pickup, s, -1, 0, p.x, p.y);
                    break;
                }
            }
        }

        private void KnockLoose(MgMatch m, int holder)
        {
            var w = m.World;
            ref var fish = ref w.Entities[0];
            ref var hb = ref w.Bodies[holder];
            ref var rb = ref w.Bodies[MgRules.Other(holder)];
            Vector2 dir = (hb.pos - rb.pos).normalized;
            Vector2 p = hb.pos + dir * 1.8f;
            if (p.magnitude > PondRadius - 0.6f) p = p.normalized * (PondRadius - 0.6f);
            fish.owner = -1;
            fish.pos = MgKin.X0Z(p, 0.3f);
            fish.vel = MgKin.X0Z(dir * 2f);
            hb.lockTicks = GrabLockTicks;
            hb.i0 = 0;
            m.Events.Push(MgEventKind.Steal, MgRules.Other(holder), holder, 0, p.x, p.y);
        }

        private static void TailSlap(MgMatch m, int s, ref MgBody b)
        {
            b.i1 = 90;
            m.Events.Push(MgEventKind.Hit, s, -1, 0, b.pos.x, b.pos.y);
            ref var o = ref m.World.Bodies[MgRules.Other(s)];
            Vector2 to = o.pos - b.pos;
            if (to.magnitude > 1.6f + o.radius || Vector2.Angle(b.Facing, to) > 75f) return;
            o.vel += to.normalized * 5f;
            o.flags |= MgBodyFlags.Stunned;
            o.stunTicks = 12;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new RaftKeepAwayAi(slot, d, seed, Layout);

        public override string HudHint(MgFrame f, int localSlot)
        {
            if (f.entityCount == 0) return null;
            var fish = f.entities[0];
            if (localSlot < 0) return Oc2Loc.T("황금 생선을 들고 버티면 2초마다 5점 — 들이받아 뺏으세요");
            if (fish.owner == localSlot) return Oc2Loc.T("생선을 지키세요! A 꼬리치기");
            return fish.owner < 0 ? Oc2Loc.T("황금 생선을 잡으세요") : Oc2Loc.T("들이받아서 생선을 뺏으세요! B 노 대시");
        }
    }

    internal sealed class RaftKeepAwayAi : MgAiBase
    {
        private readonly MgArenaLayout _layout;
        private Vector2 _oppLast;

        public RaftKeepAwayAi(int slot, MgDifficulty d, uint seed, MgArenaLayout layout) : base(slot, d, seed) { _layout = layout; }

        public override MgInput Think(in MgAiContext c)
        {
            Vector2 me = c.SelfPos, opp = c.OppPos;
            Vector2 oppVel = (opp - _oppLast) / MgRules.Dt;
            if (oppVel.magnitude > 10f) oppVel = Vector2.zero;
            _oppLast = opp;
            if (c.seen.entityCount == 0) return Emit(c, Vector2.zero);
            var fish = c.seen.entities[0];
            Vector2 fishPos = new Vector2(fish.pos.x, fish.pos.z);
            Vector2 move;
            bool dash = false, slap = false;

            if (c.now.entityCount > 0 && c.now.entities[0].owner == slot)
            {
                // Flee: away from the chaser, toward open water, around rocks.
                Vector2 away = (me - opp);
                float d = away.magnitude;
                move = away.normalized * Mathf.Clamp01(4f / Mathf.Max(0.5f, d));
                move += -me * (me.magnitude > RaftKeepAwayGame.PondRadius - 2.2f ? 0.35f : 0.05f);
                foreach (var o in _layout.obstacles)
                {
                    Vector2 r = me - o.center;
                    if (r.magnitude < o.radius + 1.6f) move += r.normalized * 0.8f;
                }
                Vector2 tangent = new Vector2(-away.y, away.x).normalized;
                move += tangent * 0.4f * (slot == 0 ? 1f : -1f);
                move = move.normalized;
                slap = d < 1.9f && Vector2.Angle(new Vector2(Mathf.Sin(c.Self.yaw * Mathf.Deg2Rad), Mathf.Cos(c.Self.yaw * Mathf.Deg2Rad)), opp - me) < 60f
                       && rng.Chance(0.2f + profile.skill * 0.5f);
                // Escape burst when the chaser closes in.
                dash = d < 2.4f && !slap && rng.Chance(0.02f + profile.skill * 0.08f);
            }
            else if (fish.owner < 0)
            {
                move = Toward(me, fishPos + RaftKeepAwayGame.Current(fishPos) * 0.5f, 0.05f);
                if (move == Vector2.zero) move = (fishPos - me).normalized;
            }
            else
            {
                float lead = Mathf.Lerp(0.05f, 0.35f, profile.skill);
                Vector2 aim = opp + oppVel * lead;
                Vector2 to = aim - me;
                move = to.normalized;
                Vector2 vel = new Vector2(c.Self.speed * Mathf.Sin(c.Self.yaw * Mathf.Deg2Rad), c.Self.speed * Mathf.Cos(c.Self.yaw * Mathf.Deg2Rad));
                float aligned = Vector2.Angle(vel.sqrMagnitude > 0.1f ? vel : move, opp - me);
                dash = to.magnitude < 2.6f && aligned < 35f && rng.Chance(0.05f + profile.skill * 0.25f);
            }
            return Emit(c, move, pressA: slap, pressB: dash);
        }
    }
}
