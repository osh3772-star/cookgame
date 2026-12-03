using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G11 Winter — snowball score fight (user-confirmed baseline case).
    /// Y held rolls/grows a snowball (it only grows past size 1 while moving),
    /// A throws it along the facing. A hit is +10 and freezes the target
    /// (1.2/1.6/2.0 s by size); frozen chefs cannot be hit again, and get a
    /// short grace after thawing. Opposing balls cancel when they touch
    /// (equal sizes both shatter, a bigger ball loses the smaller one's size
    /// and flies on — user request 2026-12-02); snow bunkers block throws.
    /// </summary>
    public sealed class SnowballGame : MgGame
    {
        public const byte KindBall = 1;
        public const float ArenaRadius = 8f;
        const float Speed = 4.0f, ThrowSpeed = 13f, MaxRange = 11f;
        static readonly float[] SizeSpeed = { 1f, 0.95f, 0.85f, 0.7f };
        public static readonly float[] HitRadius = { 0f, 0.32f, 0.48f, 0.66f };
        static readonly int[] FreezeTicks = { 0, 36, 48, 60 };
        const int Size1Ticks = 9, Size2Ticks = 30, Size3Ticks = 60;

        public override MinigameFamily Family => MinigameFamily.Snowball;

        public SnowballGame()
        {
            Layout.shape = MgArenaShape.Circle;
            Layout.radius = ArenaRadius;
            Layout.obstacles.Add(MgObstacle.Box(-2.6f, 0f, 0.35f, 1.1f, 0.9f));
            Layout.obstacles.Add(MgObstacle.Box(2.6f, 0f, 0.35f, 1.1f, 0.9f));
            Layout.obstacles.Add(MgObstacle.Box(0f, 3.6f, 1.1f, 0.35f, 0.9f));
            Layout.obstacles.Add(MgObstacle.Box(0f, -3.6f, 1.1f, 0.35f, 0.9f));
            Layout.spawns = new[] { new Vector2(-5.5f, 0f), new Vector2(5.5f, 0f) };
            // Fits the whole r=8 arena (z -9..+8.6) at 16:9 with room for the HUD;
            // the old framing cut off the near third of the field.
            Layout.cameraPosition = new Vector3(0f, 17f, -12.5f);
            Layout.cameraLookAt = new Vector3(0f, 0f, -2f);
        }

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 90f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], -90f);
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                bool wasFrozen = b.Has(MgBodyFlags.Frozen);
                MgKin.TickTimers(ref b);
                if (wasFrozen && !b.Has(MgBodyFlags.Frozen)) { b.invulnTicks = 15; b.flags |= MgBodyFlags.Invulnerable; }
                if (b.Has(MgBodyFlags.Frozen))
                {
                    MgKin.Steer(ref b, Vector2.zero, 0f, 0f, 8f, MgRules.Dt);
                    MgKin.Integrate(ref b, MgRules.Dt);
                    continue;
                }

                var inp = input[s];
                bool holdY = inp.IsHeld(MgInput.HeldY);
                bool moving = inp.Move.sqrMagnitude > 0.04f;
                if (holdY && b.aux0 < 3)
                {
                    if (b.aux0 == 0 || moving) b.i0++;
                    b.aux0 = (byte)(b.i0 >= Size3Ticks ? 3 : b.i0 >= Size2Ticks ? 2 : b.i0 >= Size1Ticks ? 1 : 0);
                }
                b.Set(MgBodyFlags.Acting, holdY && b.aux0 < 3);
                b.Set(MgBodyFlags.Holding, b.aux0 > 0);

                if (pressed[s].a && b.aux0 > 0) Throw(m, s, ref b);
                if (pressed[s].b && b.cooldownTicks == 0) MgKin.StartDash(ref b, inp.Move, 8.5f, 6, 36);

                if (b.dashTicks == 0)
                    Walk(ref b, inp, Speed * SizeSpeed[b.aux0] * (holdY ? 0.8f : 1f));
                MgKin.Integrate(ref b, MgRules.Dt);
            }

            MgKin.Collide(ref w.Bodies[0], ref w.Bodies[1], 0.2f);
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.ClampCircle(ref b, ArenaRadius);
                foreach (var o in Layout.obstacles) MgKin.PushOutRect(ref b, o.Rect);
            }

            StepBalls(m);
        }

        private void Throw(MgMatch m, int s, ref MgBody b)
        {
            Vector2 dir = b.Facing;
            Vector2 start = b.pos + dir * 0.55f;
            int id = m.World.Spawn(KindBall, MgKin.X0Z(start, 0.9f), MgKin.X0Z(dir * ThrowSpeed), b.aux0, (sbyte)s);
            if (id >= 0) m.Events.Push(MgEventKind.Throw, s, -1, b.aux0, start.x, start.y);
            b.aux0 = 0;
            b.i0 = 0;
            b.flags &= ~MgBodyFlags.Holding;
        }

        /// <summary>Physical radius of a thrown ball (size 1..3); the view draws exactly this size.</summary>
        public static float BallRadius(int size) => 0.1f + Mathf.Clamp(size, 0, 3) * 0.05f;

        /// <summary>
        /// Opposing balls that touch at any moment of this tick cancel out:
        /// equal sizes both shatter; otherwise the bigger ball loses the
        /// smaller one's size and flies on. Swept against the relative motion,
        /// so head-on balls (26 m/s closing) can never tunnel through each other.
        /// </summary>
        private static void ResolveClashes(MgMatch m)
        {
            var w = m.World;
            var ents = w.Entities;
            for (int i = 0; i < ents.Length; i++)
            {
                if (!ents[i].alive || ents[i].kind != KindBall) continue;
                for (int j = i + 1; j < ents.Length && ents[i].alive; j++)
                {
                    if (!ents[j].alive || ents[j].kind != KindBall || ents[j].owner == ents[i].owner) continue;
                    ref var a = ref ents[i];
                    ref var b = ref ents[j];
                    Vector2 pa = MgKin.XZ(a.pos), pb = MgKin.XZ(b.pos);
                    Vector2 rel = pb - pa;
                    Vector2 step = (MgKin.XZ(b.vel) - MgKin.XZ(a.vel)) * MgRules.Dt;
                    float t = step.sqrMagnitude < 1e-8f ? 0f : Mathf.Clamp01(-Vector2.Dot(rel, step) / step.sqrMagnitude);
                    float reach = BallRadius(a.aux) + BallRadius(b.aux) + ClashGrace;
                    if ((rel + step * t).magnitude > reach) continue;

                    Vector2 at = (pa + MgKin.XZ(a.vel) * MgRules.Dt * t + pb + MgKin.XZ(b.vel) * MgRules.Dt * t) * 0.5f;
                    int sa = a.aux, sb = b.aux;
                    m.Events.Push(MgEventKind.Clash, a.owner, b.owner, Mathf.Min(sa, sb), at.x, at.y);
                    if (sa == sb) { w.Despawn(i); w.Despawn(j); }
                    else if (sa > sb) { a.aux = (byte)(sa - sb); w.Despawn(j); }
                    else { b.aux = (byte)(sb - sa); w.Despawn(i); }
                }
            }
        }

        const float ClashGrace = 0.08f;

        private void StepBalls(MgMatch m)
        {
            var w = m.World;
            var ents = w.Entities;
            ResolveClashes(m);
            for (int id = 0; id < ents.Length; id++)
            {
                if (!ents[id].alive || ents[id].kind != KindBall) continue;
                ref var e = ref ents[id];
                Vector2 from = MgKin.XZ(e.pos);
                e.pos += e.vel * MgRules.Dt;
                e.f0 += e.vel.magnitude * MgRules.Dt;
                Vector2 to = MgKin.XZ(e.pos);

                bool blocked = to.magnitude > ArenaRadius + 0.5f || e.f0 > MaxRange;
                if (!blocked)
                    foreach (var o in Layout.obstacles)
                        if (MgKin.SegmentHitsRect(from, to, o.Rect)) { blocked = true; break; }
                if (blocked)
                {
                    m.Events.Push(MgEventKind.Splash, e.owner, -1, e.aux, to.x, to.y);
                    w.Despawn(id);
                    continue;
                }

                int target = MgRules.Other(e.owner);
                ref var t = ref w.Bodies[target];
                if (t.Has(MgBodyFlags.Frozen | MgBodyFlags.Invulnerable | MgBodyFlags.Fallen)) continue;
                if (MgKin.SegmentDistance(from, to, t.pos) > t.radius + HitRadius[e.aux]) continue;

                t.flags |= MgBodyFlags.Frozen;
                t.flags &= ~(MgBodyFlags.Acting | MgBodyFlags.Dashing);
                t.stunTicks = FreezeTicks[e.aux];
                t.dashTicks = 0;
                t.vel = MgKin.XZ(e.vel).normalized * 2.5f;
                m.Events.Push(MgEventKind.Hit, e.owner, target, e.aux, t.pos.x, t.pos.y);
                int owner = e.owner;
                w.Despawn(id);
                if (m.Award(owner, 10, t.pos.x, t.pos.y)) return;
            }
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new SnowballAi(slot, d, seed, Layout);

        public override string HudHint(MgFrame f, int localSlot)
        {
            if ((uint)localSlot >= MgRules.Slots) return null;
            int size = f.bodies[localSlot].aux0;
            return size == 0 ? Oc2Loc.T("Y를 누른 채 움직이면 눈덩이가 커져요") : Oc2Loc.T("눈덩이 {0}단계 — A로 던지기", size);
        }
    }

    internal sealed class SnowballAi : MgAiBase
    {
        private readonly MgArenaLayout _layout;
        private readonly Dictionary<byte, Vector2> _ballLast = new Dictionary<byte, Vector2>();
        private Vector2 _oppLast;
        private bool _hasOpp;
        private float _strafe = 1f;
        private int _strafeTimer;
        private int _wantSize = 1;
        private int _aimTicks;
        private Vector2 _aimNoise;

        public SnowballAi(int slot, MgDifficulty d, uint seed, MgArenaLayout layout) : base(slot, d, seed) { _layout = layout; }

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            if (self.Has(MgBodyFlags.Frozen) || c.now.phase != MgPhase.Playing && c.now.phase != MgPhase.SuddenDeath)
                return Emit(c, Vector2.zero);

            Vector2 me = c.SelfPos, opp = c.OppPos;
            Vector2 oppVel = _hasOpp ? (opp - _oppLast) / MgRules.Dt : Vector2.zero;
            if (oppVel.magnitude > 9f) oppVel = Vector2.zero;
            _oppLast = opp; _hasOpp = true;
            Vector2 toOpp = opp - me;
            float dist = toOpp.magnitude;

            if (--_strafeTimer <= 0) { _strafeTimer = rng.Range(25, 70); if (rng.Chance(0.4f)) _strafe = -_strafe; }

            // Dodge incoming balls.
            bool dodge = false;
            Vector2 dodgeDir = Vector2.zero;
            for (int i = 0; i < c.seen.entityCount; i++)
            {
                var e = c.seen.entities[i];
                if (e.kind != SnowballGame.KindBall) continue;
                Vector2 p = new Vector2(e.pos.x, e.pos.z);
                if (e.owner != slot && _ballLast.TryGetValue(e.id, out var last))
                {
                    Vector2 v = (p - last) / MgRules.Dt;
                    if (v.sqrMagnitude > 4f)
                    {
                        Vector2 rel = me - p;
                        float tHit = Vector2.Dot(rel, v) / v.sqrMagnitude;
                        if (tHit > 0f && tHit < 0.55f && (p + v * tHit - me).magnitude < 0.95f)
                        {
                            dodge = true;
                            Vector2 perp = new Vector2(-v.y, v.x).normalized;
                            dodgeDir = Vector2.Dot(perp, rel) >= 0 ? perp : -perp;
                        }
                    }
                }
                _ballLast[e.id] = p;
            }
            if (dodge && self.timer == 0 && rng.Chance(0.15f + profile.skill * 0.45f))
                return Emit(c, dodgeDir, pressB: true);

            Vector2 strafe = new Vector2(-toOpp.y, toOpp.x).normalized * _strafe;
            float radial = Mathf.Clamp((dist - 6f) * 0.5f, -1f, 1f);
            Vector2 move = (strafe + toOpp.normalized * radial).normalized;
            if (me.magnitude > SnowballGame.ArenaRadius - 1.4f) move = (move - me.normalized * 1.5f).normalized;

            if (self.aux0 == 0 || (self.Has(MgBodyFlags.Acting) && self.aux0 < _wantSize))
            {
                if (self.aux0 == 0) _wantSize = rng.Chance(0.15f + profile.skill * 0.2f) ? (rng.Chance(0.4f) ? 3 : 2) : 1;
                return Emit(c, move, holdY: true);
            }

            // Holding a ball: lead the target, turn toward it, throw when lined up.
            if (_aimTicks-- <= 0) { _aimTicks = 20; _aimNoise = new Vector2(rng.Gaussian(), rng.Gaussian()) * profile.aimNoise; }
            float lead = Mathf.Lerp(0.2f, 1f, profile.skill);
            Vector2 aim = opp + oppVel * (dist / 13f) * lead + _aimNoise * Mathf.Max(1f, dist * 0.5f);
            Vector2 dir = aim - me;
            float yawTo = Mathf.Atan2(dir.x, dir.y) * Mathf.Rad2Deg;
            float err = Mathf.Abs(Mathf.DeltaAngle(self.yaw, yawTo));
            bool clear = true;
            foreach (var o in _layout.obstacles)
                if (MgKin.SegmentHitsRect(me, opp, o.Rect)) { clear = false; break; }
            float tol = Mathf.Lerp(22f, 7f, profile.skill);
            bool throwNow = err < tol && dist < 9.5f && clear && !c.Opp.Has(MgBodyFlags.Frozen);
            Vector2 walk = clear ? dir.normalized * (dist > 8f ? 1f : 0.35f) : move;
            return Emit(c, walk, pressA: throwNow);
        }
    }
}
