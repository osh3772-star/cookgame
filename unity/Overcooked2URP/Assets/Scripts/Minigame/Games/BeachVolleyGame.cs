using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G10 Beach — 1v1 beach volley (user decision 2026-12-02: every game is
    /// 1v1). Slot 0 owns x &lt; 0, slot 1 owns x &gt; 0, net at x = 0 (1.6 m).
    /// A near the ball hits it: the first touch with a neutral stick sets the
    /// ball up for yourself, otherwise it goes over aimed by the stick
    /// (up/down = side, toward/away from the net = deep/short). B jumps; A in
    /// the air on a high ball is a fast spike. Max two touches per side. Ball
    /// lands in a court → the other side +10; out of bounds → the side that
    /// did not touch it last +10. The player who lost the point serves.
    ///
    /// Online: hits are judged against the ball position at the tick the
    /// player saw (input.viewTick).
    ///
    /// Header: [0] state (0 serve, 1 play, 2 point), [1] server, [2] last
    ///         toucher (sbyte), [3] touches, [4] touching side, [5-6] state
    ///         ticks, [7..12] ball velocity (cm/s ×3), [13] rally length (attacks
    ///         so far: every return flies a little faster, so rallies end).
    /// </summary>
    public sealed class BeachVolleyGame : MgGame
    {
        public const byte KindBall = 1;
        public const float HalfX = 4.5f, HalfZ = 2.5f, NetHeight = 1.6f, Gravity = 7.5f;
        public const int StateServe = 0, StatePlay = 1, StatePoint = 2;
        const float Reach = 1.05f, RunSpeed = 4.2f;

        private readonly Vector3[] _ballHistory = new Vector3[16];

        public override MinigameFamily Family => MinigameFamily.BeachVolley;
        public override bool UsesLagCompensation => true;

        public BeachVolleyGame()
        {
            Layout.shape = MgArenaShape.Court;
            Layout.halfSize = new Vector2(HalfX, HalfZ);
            Layout.spawns = new[] { new Vector2(-2.6f, 0f), new Vector2(2.6f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 8.8f, -11.5f);
            Layout.cameraLookAt = new Vector3(0f, 1.1f, 0.2f);
            Layout.cameraFov = 40f;
        }

        public static int SideOf(float x) => x < 0f ? 0 : 1;
        public static float SideSign(int slot) => slot == 0 ? -1f : 1f;

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 90f, 0.4f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], -90f, 0.4f);
            m.World.Spawn(KindBall, new Vector3(-2.6f, 1.8f, 0f));
            BeginServe(m, m.Rng.Range(0, 2));
        }

        private static void BeginServe(MgMatch m, int server)
        {
            var h = m.World.Header;
            MgHeader.U8(h, 0, StateServe);
            MgHeader.U8(h, 1, server);
            MgHeader.S8(h, 2, -1);
            MgHeader.U8(h, 3, 0);
            MgHeader.U8(h, 4, server);
            MgHeader.U16(h, 5, 120);
            MgHeader.U8(h, 13, 0);
            ref var b = ref m.World.Bodies[server];
            b.pos = new Vector2(SideSign(server) * 4.1f, 0f);
            b.vel = Vector2.zero;
            b.flags |= MgBodyFlags.Respawned;
            ref var o = ref m.World.Bodies[MgRules.Other(server)];
            if (Mathf.Abs(o.pos.x) > 4.2f) o.pos.x = SideSign(MgRules.Other(server)) * 2.6f;
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            var h = w.Header;
            ref var ball = ref w.Entities[0];
            int state = h[0];

            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                bool serving = state == StateServe && h[1] == s;
                if (!serving)
                {
                    MgKin.Steer(ref b, input[s].Move, RunSpeed, 30f, 30f, MgRules.Dt);
                    MgKin.Face(ref b, input[s].Move, 720f, MgRules.Dt);
                    MgKin.Integrate(ref b, MgRules.Dt);
                }
                float sign = SideSign(s);
                float xMin = sign < 0 ? -HalfX - 0.5f : 0.35f, xMax = sign < 0 ? -0.35f : HalfX + 0.5f;
                b.pos.x = Mathf.Clamp(b.pos.x, xMin, xMax);
                b.pos.y = Mathf.Clamp(b.pos.y, -HalfZ - 0.4f, HalfZ + 0.4f);
                if (pressed[s].b && b.y <= 0f && !serving) { b.vy = 4.2f; b.flags |= MgBodyFlags.Airborne; }
                if (b.Has(MgBodyFlags.Airborne))
                {
                    b.vy -= 12f * MgRules.Dt;
                    b.y += b.vy * MgRules.Dt;
                    if (b.y <= 0f) { b.y = 0f; b.vy = 0f; b.flags &= ~MgBodyFlags.Airborne; }
                }
            }

            int left = MgHeader.U16(h, 5);
            if (state == StateServe)
            {
                int server = h[1];
                var sb = w.Bodies[server];
                ball.pos = new Vector3(sb.pos.x, 1.8f, sb.pos.y);
                ball.vel = Vector3.zero;
                if (pressed[server].a || --left <= 0)
                {
                    float z = Mathf.Clamp(input[server].Move.y * 2.2f, -2.2f, 2.2f);
                    Vector3 target = new Vector3(-SideSign(server) * 2.8f, 0f, z);
                    ball.vel = Launch(ball.pos, target, 1.25f);
                    MgHeader.U8(h, 0, StatePlay);
                    MgHeader.S8(h, 2, server);
                    MgHeader.U8(h, 3, 0);
                    MgHeader.U8(h, 4, server);
                    m.Events.Push(MgEventKind.Serve, server, -1, 0, ball.pos.x, ball.pos.z);
                }
                else MgHeader.U16(h, 5, left);
            }
            else if (state == StatePoint)
            {
                if (--left <= 0) BeginServe(m, h[1]);
                else MgHeader.U16(h, 5, left);
            }
            else
            {
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    if (!pressed[s].a) continue;
                    int vt = input[s].viewTick;
                    int ago = vt > 0 && vt <= m.Tick ? Mathf.Clamp(m.Tick - vt, 0, MgRules.LagCompensationTicks) : 0;
                    Vector3 seenBall = _ballHistory[(m.Tick - ago) & 15];
                    if (ago == 0 || seenBall == Vector3.zero) seenBall = ball.pos;
                    TryHit(m, s, ref ball, seenBall, input[s]);
                }

                Vector3 prev = ball.pos;
                ball.vel.y -= Gravity * MgRules.Dt;
                ball.pos += ball.vel * MgRules.Dt;
                if (Mathf.Sign(prev.x) != Mathf.Sign(ball.pos.x) && ball.pos.y < NetHeight && Mathf.Abs(ball.pos.z) < HalfZ + 0.3f)
                {
                    ball.pos.x = Mathf.Sign(prev.x) * 0.06f;
                    ball.vel.x *= -0.35f;
                    m.Events.Push(MgEventKind.Bump, -1, -1, 0, ball.pos.x, ball.pos.z);
                }
                if (ball.pos.y <= 0.11f)
                {
                    ball.pos.y = 0.11f;
                    int landed = SideOf(ball.pos.x);
                    bool inside = Mathf.Abs(ball.pos.x) <= HalfX && Mathf.Abs(ball.pos.z) <= HalfZ;
                    int lastToucher = (sbyte)h[2];
                    int scorer = inside ? MgRules.Other(landed) : (lastToucher >= 0 ? MgRules.Other(lastToucher) : MgRules.Other(landed));
                    ball.vel = Vector3.zero;
                    MgHeader.U8(h, 0, StatePoint);
                    MgHeader.U8(h, 1, MgRules.Other(scorer));
                    MgHeader.U16(h, 5, 40);
                    m.Events.Push(inside ? MgEventKind.Splash : MgEventKind.Miss, scorer, landed, 0, ball.pos.x, ball.pos.z);
                    if (m.Award(scorer, 10, ball.pos.x, ball.pos.z)) { WriteVel(h, ball.vel); return; }
                }
            }
            _ballHistory[m.Tick & 15] = ball.pos;
            WriteVel(h, ball.vel);
        }

        private static void WriteVel(byte[] h, Vector3 v)
        {
            MgHeader.I16(h, 7, Mathf.RoundToInt(v.x * 100f));
            MgHeader.I16(h, 9, Mathf.RoundToInt(v.y * 100f));
            MgHeader.I16(h, 11, Mathf.RoundToInt(v.z * 100f));
        }

        public static Vector3 ReadVel(byte[] h) => new Vector3(MgHeader.I16(h, 7) / 100f, MgHeader.I16(h, 9) / 100f, MgHeader.I16(h, 11) / 100f);

        private void TryHit(MgMatch m, int s, ref MgEntity ball, Vector3 seenBall, in MgInput inp)
        {
            var h = m.World.Header;
            ref var b = ref m.World.Bodies[s];
            if (b.lockTicks > 0 || SideOf(seenBall.x) != s && Mathf.Abs(seenBall.x) > 0.3f) return;
            float horiz = Vector2.Distance(b.pos, new Vector2(seenBall.x, seenBall.z));
            float rel = seenBall.y - b.y;
            if (horiz > Reach || rel < 0.15f || rel > 2.5f) return;
            int touches = h[4] == s ? h[3] : 0;
            if (touches >= 2) return;
            touches++;
            MgHeader.U8(h, 3, touches);
            MgHeader.U8(h, 4, s);
            MgHeader.S8(h, 2, s);
            b.lockTicks = 8;
            b.flags |= MgBodyFlags.Acting;
            b.dashTicks = 0;

            float sign = SideSign(s);
            Vector3 from = new Vector3(Mathf.Abs(seenBall.x) < 0.2f ? sign * 0.2f : seenBall.x, Mathf.Max(0.5f, seenBall.y), seenBall.z);
            Vector2 mv = inp.Move;
            if (touches == 1 && mv.sqrMagnitude < 0.09f)
            {
                // Set: a high ball that comes down just in front of you.
                Vector3 target = new Vector3(b.pos.x - sign * 0.7f, 0f, b.pos.y);
                ball.pos = from;
                ball.vel = Launch(from, target, 1.2f, clearNet: false);
                m.Events.Push(MgEventKind.Hit, s, -1, 0, from.x, from.z);
                return;
            }
            float toward = -sign * mv.x;                        // + = pushing toward the net
            float depth = Mathf.Clamp(2.8f - toward * 1.6f, 1.2f, 4.4f);
            // A pure up/down aim (every vertical keyboard aim is a full ±1) stops just
            // inside the sideline; only an analog/diagonal push reaches 2.9 m and can
            // land out. (A flat 2.9 m reach sent every vertical keyboard shot out.)
            float reach = mv.x == 0f ? 2.3f : 2.9f;
            float zAim = Mathf.Clamp(mv.y * reach, -2.9f, 2.9f);
            Vector3 aim = new Vector3(-sign * depth, 0f, zAim);
            bool spike = b.Has(MgBodyFlags.Airborne) && seenBall.y >= 1.9f;
            int rally = Mathf.Min(255, h[13] + 1);
            MgHeader.U8(h, 13, rally);
            float flight = Mathf.Max(0.62f, 1.0f - 0.035f * rally);
            ball.pos = from;
            ball.vel = spike ? Launch(from, aim, 0.5f, clearNet: false) : Launch(from, aim, flight);
            m.Events.Push(spike ? MgEventKind.Clash : MgEventKind.Hit, s, -1, spike ? 1 : 0, from.x, from.z);
        }

        /// <summary>Ballistic launch to land at target after t seconds; lengthens t until the net is cleared.</summary>
        public static Vector3 Launch(Vector3 from, Vector3 target, float t, bool clearNet = true)
        {
            for (int k = 0; k < 8; k++)
            {
                Vector3 v = new Vector3((target.x - from.x) / t, (target.y - from.y + 0.5f * Gravity * t * t) / t, (target.z - from.z) / t);
                if (!clearNet || Mathf.Abs(v.x) < 1e-3f) return v;
                float tc = -from.x / v.x;
                if (tc <= 0f || tc >= t) return v;
                float yc = from.y + v.y * tc - 0.5f * Gravity * tc * tc;
                if (yc >= NetHeight + 0.3f) return v;
                t += 0.12f;
            }
            return new Vector3((target.x - from.x) / t, (target.y - from.y + 0.5f * Gravity * t * t) / t, (target.z - from.z) / t);
        }

        /// <summary>Where (and when) the ball will be at height y while falling, from position + velocity.</summary>
        public static bool PredictAtHeight(Vector3 p, Vector3 v, float y, out Vector3 at, out float time)
        {
            // y(t) = p.y + v.y t - g/2 t²  → largest root.
            float a = -0.5f * Gravity, bq = v.y, c = p.y - y;
            float disc = bq * bq - 4f * a * c;
            at = p; time = 0f;
            if (disc < 0f) return false;
            float t = (-bq - Mathf.Sqrt(disc)) / (2f * a);
            if (t < 0f) return false;
            time = t;
            at = new Vector3(p.x + v.x * t, y, p.z + v.z * t);
            return true;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new BeachVolleyAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot)
        {
            int state = f.header[0];
            if (state == StateServe && localSlot < 0) return Oc2Loc.T("P{0} 서브 — A로 서브 (위아래로 방향)", f.header[1] + 1);   // local 2P shares one screen
            if (state == StateServe) return f.header[1] == localSlot ? Oc2Loc.T("A로 서브 (스틱 위아래로 방향)") : Oc2Loc.T("상대 서브를 기다리세요");
            return Oc2Loc.T("공 근처에서 A — 첫 터치에 스틱을 놓으면 토스, B 점프 후 A는 스파이크");
        }
    }

    internal sealed class BeachVolleyAi : MgAiBase
    {
        private Vector2 _posNoise;
        private int _noiseTimer;
        private int _serveWait = -1;
        private int _hitCooldown;
        private int _judgedOut = -1;

        public BeachVolleyAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var h = c.seen.header;
            var self = c.Self;
            Vector2 me = c.SelfPos, opp = c.OppPos;
            float sign = BeachVolleyGame.SideSign(slot);
            if (c.seen.entityCount == 0) return Emit(c, Vector2.zero);
            Vector3 ball = c.seen.entities[0].pos;
            Vector3 vel = BeachVolleyGame.ReadVel(h);
            int state = h[0];
            if (_hitCooldown > 0) _hitCooldown--;

            if (state == BeachVolleyGame.StateServe)
            {
                if (h[1] != slot) { _serveWait = -1; return Emit(c, Toward(me, new Vector2(sign * 2.6f, 0f), 0.2f)); }
                if (_serveWait < 0) _serveWait = rng.Range(20, 45);
                bool serve = --_serveWait == 0;
                return Emit(c, new Vector2(0f, rng.Range(-1f, 1f)), pressA: serve);
            }
            if (state != BeachVolleyGame.StatePlay) return Emit(c, Toward(me, new Vector2(sign * 2.6f, 0f), 0.2f));

            if (--_noiseTimer <= 0)
            {
                _noiseTimer = 20;
                _posNoise = new Vector2(rng.Gaussian(), rng.Gaussian()) * Mathf.Lerp(0.5f, 0.1f, profile.skill);
            }
            int touches = h[4] == slot ? h[3] : 0;
            bool comingToMe = BeachVolleyGame.SideOf(ball.x) == slot || (vel.x * sign) > 0.2f;
            Vector2 goal = new Vector2(sign * 2.6f, 0f);
            if (comingToMe && BeachVolleyGame.PredictAtHeight(ball, vel, 1.1f, out var at, out _))
            {
                // A ball heading out is left alone (weaker players misjudge it sometimes).
                bool heading = BeachVolleyGame.PredictAtHeight(ball, vel, 0.11f, out var land, out _);
                bool outBall = heading && (Mathf.Abs(land.x) > BeachVolleyGame.HalfX + 0.05f || Mathf.Abs(land.z) > BeachVolleyGame.HalfZ + 0.05f);
                if (outBall && _judgedOut < 0) _judgedOut = rng.Chance(0.55f + profile.skill * 0.4f) ? 1 : 0;
                if (!outBall) _judgedOut = -1;
                bool letGo = outBall && _judgedOut == 1;
                if (!letGo && BeachVolleyGame.SideOf(at.x) == slot && Mathf.Abs(at.x) <= BeachVolleyGame.HalfX + 0.3f && Mathf.Abs(at.z) <= BeachVolleyGame.HalfZ + 0.3f)
                    goal = new Vector2(at.x, at.z) + _posNoise;
            }
            Vector2 move = Toward(me, goal, 0.1f);

            float horiz = Vector2.Distance(me, new Vector2(ball.x, ball.z));
            float rel = ball.y - self.y;
            bool inReach = BeachVolleyGame.SideOf(ball.x) == slot && horiz < 1.0f && rel > 0.3f && rel < 2.3f && _judgedOut != 1;
            bool jump = touches == 1 && ball.y > 2.2f && vel.y < 0f && horiz < 1.3f && !self.Has(MgBodyFlags.Airborne)
                        && rng.Chance(profile.skill * 0.5f);
            if (!inReach || _hitCooldown > 0 || touches >= 2) return Emit(c, move, pressB: jump);

            _hitCooldown = 10;
            int rally = h[13];
            bool set = touches == 0 && rng.Chance(0.35f + profile.skill * 0.35f);
            if (set) return Emit(c, Vector2.zero, pressA: true);
            // A rushed, late or long-rally touch can be shanked out of bounds.
            float shank = 0.05f + (1f - profile.skill) * 0.06f + rally * 0.02f + (horiz > 0.8f ? 0.06f : 0f);
            if (rng.Chance(shank)) return Emit(c, new Vector2(-sign * 0.15f, rng.Chance(0.5f) ? 1f : -1f), pressA: true);
            // Attack away from the rival: opposite z, deep if they stand short.
            float safe = Mathf.Lerp(0.95f, 0.8f, profile.skill);
            float zAim = Mathf.Clamp(-opp.y * 0.35f + rng.Gaussian() * profile.aimNoise * 1.5f, -safe, safe);
            float oppDepth = Mathf.Abs(opp.x);
            float toward = oppDepth < 2.5f ? -0.8f : 0.6f;          // push toward net = short
            Vector2 aim = new Vector2(-sign * toward, zAim);
            if (aim.sqrMagnitude < 0.09f) aim = new Vector2(0f, 0.5f);
            return Emit(c, aim, pressA: true);
        }
    }
}
