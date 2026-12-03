using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G1 Castle — buttered banquet-table shove (ring-out). Low friction makes
    /// momentum matter; B is a pan dash that hits hard, Y braces (heavy,
    /// immobile). Knocking the rival off the table within 3 s of the last
    /// contact scores +10 for the toucher; a self-inflicted fall scores
    /// nothing. Fallen chefs respawn after 2 s with 1.5 s of protection. The
    /// butter melts: the table shrinks from 5.0 m to 3.4 m over the 180 s, so
    /// careful bracing cannot stall a match forever; bracing itself lasts at
    /// most 1.5 s before it has to recharge. Header [0-1] = radius (cm).
    /// </summary>
    public sealed class CastleShoveGame : MgGame
    {
        public const float TableRadius = 5.0f, FinalRadius = 3.4f;
        const int BraceTicks = 45;
        const float Speed = 3.8f, Accel = 7f, Glide = 3.6f;
        const int CreditTicks = 90, RespawnTicks = 60;

        public override MinigameFamily Family => MinigameFamily.CastleShove;

        public CastleShoveGame()
        {
            Layout.shape = MgArenaShape.Circle;
            Layout.radius = TableRadius;
            Layout.spawns = new[] { new Vector2(-2.4f, 0f), new Vector2(2.4f, 0f) };
            Layout.cameraPosition = new Vector3(0f, 11.5f, -8.2f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.4f);
        }

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 90f, 0.45f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], -90f, 0.45f);
        }

        public static float RadiusAt(int playTicks) =>
            Mathf.Lerp(TableRadius, FinalRadius, Mathf.Clamp01(playTicks / (float)MgRules.MatchTicks));

        public static float RadiusFrom(byte[] header)
        {
            int cm = MgHeader.U16(header, 0);
            return cm > 0 ? cm / 100f : TableRadius;
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            float radius = RadiusAt(m.PlayTicks);
            MgHeader.U16(w.Header, 0, Mathf.RoundToInt(radius * 100f));
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                if (b.Has(MgBodyFlags.Fallen))
                {
                    b.y -= 6f * MgRules.Dt;
                    if (--b.i0 <= 0) Respawn(m, s, ref b);
                    continue;
                }
                var inp = input[s];
                // Brace stamina with a lockout: once it runs out it stays off
                // until Y is released (it used to flicker on/off every tick).
                bool holdY = inp.IsHeld(MgInput.HeldY);
                if (b.i2 == 1 && !holdY) b.i2 = 0;
                bool brace = holdY && b.i2 == 0 && b.dashTicks == 0 && b.i1 < BraceTicks;
                if (brace) { if (++b.i1 >= BraceTicks) b.i2 = 1; }
                else b.i1 = Mathf.Max(0, b.i1 - 1);
                b.Set(MgBodyFlags.Braced, brace);
                b.mass = brace ? 2.0f : 1f;
                if (pressed[s].b && b.cooldownTicks == 0 && !brace)
                {
                    Vector2 dir = inp.Move.sqrMagnitude > 0.04f ? inp.Move : b.Facing;
                    b.vel = Vector2.ClampMagnitude(b.vel + dir.normalized * 4.6f, 6.5f);
                    b.dashTicks = 9;
                    b.cooldownTicks = 48;
                    b.flags |= MgBodyFlags.Dashing;
                    m.Events.Push(MgEventKind.Dash, s, -1, 0, b.pos.x, b.pos.y);
                }
                if (brace) MgKin.Steer(ref b, Vector2.zero, 0f, 0f, 9f, MgRules.Dt);
                else if (b.dashTicks == 0)
                {
                    MgKin.Steer(ref b, inp.Move, Speed, Accel, Glide, MgRules.Dt);
                    MgKin.Face(ref b, inp.Move, 540f, MgRules.Dt);
                }
                MgKin.Integrate(ref b, MgRules.Dt);
            }

            ref var a = ref w.Bodies[0];
            ref var c = ref w.Bodies[1];
            bool shielded = a.Has(MgBodyFlags.Invulnerable) || c.Has(MgBodyFlags.Invulnerable);
            float closing = shielded ? 0f : MgKin.Collide(ref a, ref c, 0.85f);
            if (closing > 0f)
            {
                Vector2 n = (c.pos - a.pos).normalized;
                if (a.Has(MgBodyFlags.Dashing) && !c.Has(MgBodyFlags.Braced)) c.vel += n * 3.2f / c.mass;
                if (c.Has(MgBodyFlags.Dashing) && !a.Has(MgBodyFlags.Braced)) a.vel -= n * 3.2f / a.mass;
                a.lastHitBy = 1; a.lastHitTick = m.Tick;
                c.lastHitBy = 0; c.lastHitTick = m.Tick;
                if (closing > 1.5f) m.Events.Push(MgEventKind.Bump, -1, -1, (int)(closing * 10f), (a.pos.x + c.pos.x) * 0.5f, (a.pos.y + c.pos.y) * 0.5f);
            }

            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                if (b.Has(MgBodyFlags.Fallen) || b.pos.magnitude <= radius + 0.05f) continue;
                b.flags |= MgBodyFlags.Fallen;
                b.flags &= ~(MgBodyFlags.Dashing | MgBodyFlags.Braced);
                b.i0 = RespawnTicks;
                m.Events.Push(MgEventKind.Fall, s, b.lastHitBy, 0, b.pos.x, b.pos.y);
                bool credited = b.lastHitBy >= 0 && m.Tick - b.lastHitTick <= CreditTicks;
                if (credited && m.Award(b.lastHitBy, 10, b.pos.x, b.pos.y)) return;
            }
        }

        private void Respawn(MgMatch m, int s, ref MgBody b)
        {
            Vector2 other = m.World.Bodies[MgRules.Other(s)].pos;
            float r = RadiusAt(m.PlayTicks);
            Vector2 spot = other.sqrMagnitude > 0.1f ? -other.normalized * Mathf.Min(2.2f, r - 1.2f) : Layout.spawns[s] * (r / TableRadius);
            b.pos = spot;
            b.vel = Vector2.zero;
            b.y = 0f;
            b.yaw = Mathf.Atan2(-spot.x, -spot.y) * Mathf.Rad2Deg;
            b.flags = MgBodyFlags.Invulnerable | MgBodyFlags.Respawned;
            b.invulnTicks = 45;
            b.lastHitBy = -1;
            b.mass = 1f;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new CastleShoveAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot) => Oc2Loc.T("B 돌진으로 밀어내고, Y를 누르고 버티세요");
    }

    internal sealed class CastleShoveAi : MgAiBase
    {
        private int _hesitate;
        private float _flank;
        private int _flankTimer;

        public CastleShoveAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            if (self.Has(MgBodyFlags.Fallen) || (c.now.phase != MgPhase.Playing && c.now.phase != MgPhase.SuddenDeath))
                return Emit(c, Vector2.zero);
            Vector2 me = c.SelfPos, opp = c.OppPos;
            var oppView = c.Opp;
            if (oppView.Has(MgBodyFlags.Fallen)) return Emit(c, Toward(me, Vector2.zero, 0.4f));

            float edge = CastleShoveGame.RadiusFrom(c.now.header);
            // Defend: near the edge with the rival charging → brace or step in.
            bool danger = me.magnitude > edge - 1.4f && oppView.Has(MgBodyFlags.Dashing) && (opp - me).magnitude < 2.6f;
            if (danger && rng.Chance(0.25f + profile.skill * 0.45f)) return Emit(c, Vector2.zero, holdY: true);
            if (me.magnitude > edge - 0.9f) return Emit(c, Toward(me, Vector2.zero));

            // Attack: circle to a flanking spot behind the rival (relative to the
            // nearest edge), then charge so the push carries them off the table.
            if (--_flankTimer <= 0) { _flankTimer = rng.Range(40, 100); _flank = rng.Range(-40f, 40f); }
            Vector2 outward = opp.sqrMagnitude > 0.01f ? opp.normalized : Vector2.right;
            Vector2 approach = MgKin.Rotate(outward, _flank);
            Vector2 behind = opp - approach * 1.7f;
            if (behind.magnitude > edge - 1f) behind = behind.normalized * (edge - 1f);
            Vector2 toOpp = opp - me;
            float tol = Mathf.Lerp(55f, 35f, profile.skill);
            bool pushesOut = Vector2.Angle(toOpp, outward) < tol;
            // No contact while either side is invulnerable: a dash would only slide past and off the table.
            bool shielded = self.Has(MgBodyFlags.Invulnerable) || oppView.Has(MgBodyFlags.Invulnerable);
            if (toOpp.magnitude < 2.4f && pushesOut && !shielded && !self.Has(MgBodyFlags.Dashing))
            {
                if (_hesitate-- <= 0)
                {
                    _hesitate = profile.reactionTicks + rng.Range(0, 8);
                    return Emit(c, toOpp.normalized, pressB: true);
                }
            }
            Vector2 move = Toward(me, behind, 0.3f);
            if (move == Vector2.zero) move = toOpp.normalized * 0.4f;
            return Emit(c, move);
        }
    }
}
