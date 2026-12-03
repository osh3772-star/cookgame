using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G3 Sky — endless cloud dive, seen from the side. The world scrolls up;
    /// without the parasol a chef sinks down the screen, holding Y opens the
    /// parasol and floats back up. Ingredient tokens rise from below: touch =
    /// +5 (golden +15). Birds tumble you for 1 s. Landing on the rival from
    /// above tumbles them briefly. Sim plane: pos.x = horizontal, pos.y =
    /// height inside the window.
    /// </summary>
    public sealed class SkyDiveGame : MgGame
    {
        public const byte KindToken = 1, KindGolden = 2, KindBird = 3;
        public const float HalfWidth = 6f, HalfHeight = 4.2f, WorldLift = 4.6f;
        const float RiseVy = 1.7f, DiveVy = -2.3f;

        private float _tokenAcc, _birdAcc, _scroll;

        public override MinigameFamily Family => MinigameFamily.SkyDive;

        public SkyDiveGame()
        {
            Layout.shape = MgArenaShape.SideShaft;
            Layout.halfSize = new Vector2(HalfWidth, HalfHeight);
            Layout.spawns = new[] { new Vector2(-2.5f, 1.5f), new Vector2(2.5f, 1.5f) };
            Layout.cameraPosition = new Vector3(0f, WorldLift, -15.5f);
            Layout.cameraLookAt = new Vector3(0f, WorldLift, 0f);
            Layout.cameraFov = 40f;
        }

        public override Vector3 ToWorld(Vector2 p, float y) => new Vector3(p.x, p.y + WorldLift, 0f);
        public override Vector3 EntityToWorld(Vector3 p) => new Vector3(p.x, p.y + WorldLift, 0f);
        // Face the camera (180) and lean toward the travel direction: yaw +60 = moving +X, so 180 - yaw (180 + yaw faced away).
        public override float ViewYaw(in MgBodyView b) => 180f - Mathf.Clamp(b.yaw, -60f, 60f);

        public override void Setup(MgMatch m)
        {
            m.World.Bodies[0] = NewBody(Layout.spawns[0], 0f, 0.45f);
            m.World.Bodies[1] = NewBody(Layout.spawns[1], 0f, 0.45f);
            _tokenAcc = _birdAcc = _scroll = 0f;
        }

        private float Ramp(MgMatch m) => Mathf.Clamp01(m.PlayTicks / (float)MgRules.MatchTicks);

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            float ramp = Ramp(m);
            float rise = 3.0f + 0.8f * ramp;
            _scroll += rise * MgRules.Dt;
            MgHeader.U16(w.Header, 0, Mathf.RoundToInt(_scroll * 100f) & 0xFFFF);

            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                var inp = input[s];
                bool tumbling = b.Has(MgBodyFlags.Stunned);
                bool parasol = !tumbling && inp.IsHeld(MgInput.HeldY);
                b.Set(MgBodyFlags.Parasol, parasol);
                float targetVy = tumbling ? -2.8f : parasol ? RiseVy : DiveVy;
                float vy = Mathf.MoveTowards(b.vel.y, targetVy, 7f * MgRules.Dt);
                float wishX = tumbling ? 0f : inp.Move.x;
                float vx = b.vel.x;
                if (pressed[s].b && b.cooldownTicks == 0 && !tumbling)
                {
                    vx = (Mathf.Abs(wishX) > 0.2f ? Mathf.Sign(wishX) : (b.yaw >= 0f ? 1f : -1f)) * 8.5f;
                    b.dashTicks = 7; b.cooldownTicks = 36; b.flags |= MgBodyFlags.Dashing;
                }
                if (b.dashTicks == 0) vx = Mathf.MoveTowards(vx, wishX * 4.2f, 14f * MgRules.Dt);
                b.vel = new Vector2(vx, vy);
                if (Mathf.Abs(wishX) > 0.2f) b.yaw = Mathf.Sign(wishX) * 60f;
                MgKin.Integrate(ref b, MgRules.Dt);
                if (b.pos.x < -HalfWidth + b.radius) { b.pos.x = -HalfWidth + b.radius; b.vel.x = 0f; }
                if (b.pos.x > HalfWidth - b.radius) { b.pos.x = HalfWidth - b.radius; b.vel.x = 0f; }
                if (b.pos.y < -HalfHeight) { b.pos.y = -HalfHeight; b.vel.y = Mathf.Max(0f, b.vel.y); }
                if (b.pos.y > HalfHeight) { b.pos.y = HalfHeight; b.vel.y = Mathf.Min(0f, b.vel.y); }
            }

            Stomp(m, 0, 1);
            Stomp(m, 1, 0);
            MgKin.Collide(ref w.Bodies[0], ref w.Bodies[1], 0.4f);

            // Spawning.
            _tokenAcc += MgRules.Dt * (0.75f + 0.25f * ramp);
            _birdAcc += MgRules.Dt * (0.35f + 0.35f * ramp);
            while (_tokenAcc >= 1f)
            {
                _tokenAcc -= 1f;
                byte kind = m.Rng.Chance(0.06f) ? KindGolden : KindToken;
                w.Spawn(kind, new Vector3(m.Rng.Range(-HalfWidth + 0.6f, HalfWidth - 0.6f), -HalfHeight - 1.4f, 0f), new Vector3(0f, rise, 0f),
                    (byte)m.Rng.Range(0, 6));
            }
            while (_birdAcc >= 1f)
            {
                _birdAcc -= 1f;
                float side = m.Rng.Chance(0.5f) ? 1f : -1f;
                w.Spawn(KindBird, new Vector3(m.Rng.Range(-HalfWidth + 0.8f, HalfWidth - 0.8f), -HalfHeight - 1.4f, 0f),
                    new Vector3(side * m.Rng.Range(0.6f, 1.6f), rise, 0f));
            }

            var ents = w.Entities;
            for (int id = 0; id < ents.Length; id++)
            {
                if (!ents[id].alive) continue;
                ref var e = ref ents[id];
                e.vel.y = rise;
                e.pos += e.vel * MgRules.Dt;
                if (e.kind == KindBird && Mathf.Abs(e.pos.x) > HalfWidth - 0.4f) e.vel.x = -e.vel.x;
                if (e.pos.y > HalfHeight + 1.6f) { w.Despawn(id); continue; }
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    ref var b = ref w.Bodies[s];
                    float d = Vector2.Distance(b.pos, new Vector2(e.pos.x, e.pos.y));
                    if (e.kind == KindBird)
                    {
                        if (d > 0.72f || b.Has(MgBodyFlags.Invulnerable | MgBodyFlags.Stunned)) continue;
                        b.flags |= MgBodyFlags.Stunned | MgBodyFlags.Invulnerable;
                        b.stunTicks = 30; b.invulnTicks = 54;
                        m.Events.Push(MgEventKind.Stun, s, -1, 0, e.pos.x, e.pos.y);
                        break;
                    }
                    if (d > 0.78f) continue;
                    int pts = e.kind == KindGolden ? 15 : 5;
                    m.Events.Push(MgEventKind.Pickup, s, -1, pts, e.pos.x, e.pos.y);
                    w.Despawn(id);
                    if (m.Award(s, pts, e.pos.x, e.pos.y)) return;
                    break;
                }
            }
        }

        private static void Stomp(MgMatch m, int top, int bottom)
        {
            ref var a = ref m.World.Bodies[top];
            ref var b = ref m.World.Bodies[bottom];
            float dh = a.pos.y - b.pos.y;
            if (dh < 0.45f || dh > 1.1f || Mathf.Abs(a.pos.x - b.pos.x) > 0.6f || a.vel.y > -0.5f) return;
            if (b.Has(MgBodyFlags.Stunned | MgBodyFlags.Invulnerable)) return;
            b.flags |= MgBodyFlags.Stunned | MgBodyFlags.Invulnerable;
            b.stunTicks = 18; b.invulnTicks = 40;
            a.vel.y = 2.5f;
            m.Events.Push(MgEventKind.Bump, top, bottom, 0, b.pos.x, b.pos.y);
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new SkyDiveAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot) => Oc2Loc.T("Y를 누르면 파라솔이 펴져 떠오르고, 놓으면 급강하합니다");
    }

    internal sealed class SkyDiveAi : MgAiBase
    {
        private int _target = -1;
        private int _retarget;

        public SkyDiveAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            Vector2 me = c.SelfPos;   // (x, height)
            float horizon = 0.7f + profile.skill * 1.3f;
            const float rise = 3.2f;

            if (--_retarget <= 0 || !c.seen.TryGetEntity((byte)Mathf.Max(0, _target), out _))
            {
                _retarget = profile.reactionTicks + 4;
                _target = -1;
                float best = 0f;
                for (int i = 0; i < c.seen.entityCount; i++)
                {
                    var e = c.seen.entities[i];
                    if (e.kind == SkyDiveGame.KindBird) continue;
                    float tArrive = (me.y - e.pos.y) / rise;
                    if (tArrive < 0.05f) continue;
                    float needX = Mathf.Abs(e.pos.x - me.x) / 4.2f;
                    if (needX > tArrive + 0.2f) continue;
                    float value = (e.kind == SkyDiveGame.KindGolden ? 15f : 5f) / (tArrive + 0.6f);
                    if (value > best) { best = value; _target = e.id; }
                }
            }

            float wantX = me.x;
            if (_target >= 0 && c.seen.TryGetEntity((byte)_target, out var tok)) wantX = tok.pos.x;
            // Birds: sidestep any bird that will reach our height soon in our lane.
            for (int i = 0; i < c.seen.entityCount; i++)
            {
                var e = c.seen.entities[i];
                if (e.kind != SkyDiveGame.KindBird) continue;
                float tArrive = (me.y - e.pos.y) / rise;
                if (tArrive < 0f || tArrive > horizon) continue;
                if (Mathf.Abs(e.pos.x - wantX) < 1.1f) wantX = e.pos.x + (me.x >= e.pos.x ? 1.6f : -1.6f);
            }
            wantX = Mathf.Clamp(wantX, -SkyDiveGame.HalfWidth + 0.6f, SkyDiveGame.HalfWidth - 0.6f);

            float hoverH = -0.8f + Mathf.Sin(c.now.tick * 0.02f + slot) * 0.6f;
            bool parasol = me.y < hoverH;
            float dx = wantX - me.x;
            Vector2 move = new Vector2(Mathf.Abs(dx) < 0.15f ? 0f : Mathf.Clamp(dx * 1.5f, -1f, 1f), 0f);
            bool dash = Mathf.Abs(dx) > 3f && rng.Chance(0.04f * profile.skill);
            if (self.Has(MgBodyFlags.Stunned)) return Emit(c, Vector2.zero);
            return Emit(c, move, holdY: parasol, pressB: dash);
        }
    }
}
