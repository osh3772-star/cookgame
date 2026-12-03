using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// G5 Mine — two-lane minecart pumping race on a stadium oval. Alternate A
    /// and Y to pump (repeating one button is a third as strong). Lean into
    /// curves (stick left = inside) to keep speed; no lean bleeds speed, a
    /// wrong-way lean at speed derails you for 1.5 s. Switch lanes in the two
    /// straight switch zones (stick up = outer, down = inner). Gems in your
    /// lane +5, each lap +10. B brakes.
    ///
    /// Body scratch: f0 = track distance s, f1 = speed, f2 = lateral offset,
    /// aux0 = lane (0 inner, 1 outer), aux1 = lean (0 none, 1 in, 2 out),
    /// i0 = last pump button (1 A, 2 Y). Gem entity: f0 = s, aux = lane.
    /// </summary>
    public sealed class MineCartRaceGame : MgGame
    {
        public const byte KindGem = 1;
        public const float Straight = 22f, CurveR = 5f, LaneOffset = 0.6f;
        public static readonly float CurveLen = Mathf.PI * CurveR;
        public static readonly float LapLen = 2f * Straight + 2f * Mathf.PI * CurveR;
        const float MaxSpeed = 7f;

        public override MinigameFamily Family => MinigameFamily.MineCartRace;

        public MineCartRaceGame()
        {
            Layout.shape = MgArenaShape.Track;
            Layout.halfSize = new Vector2(Straight * 0.5f + CurveR, CurveR);
            Layout.spawns = new[] { Vector2.zero, Vector2.zero };
            Layout.cameraPosition = new Vector3(0f, 22f, -15f);
            Layout.cameraLookAt = new Vector3(0f, 0f, 0.5f);
            Layout.cameraFov = 44f;
        }

        // ---- track geometry: s ∈ [0, LapLen), counter-clockwise --------------
        // Bottom straight (z = -R) left→right, right curve, top straight right→left, left curve.
        public static bool InCurve(float s)
        {
            s = Mathf.Repeat(s, LapLen);
            return (s >= Straight && s < Straight + CurveLen) || s >= 2f * Straight + CurveLen;
        }

        public static bool InSwitchZone(float s)
        {
            s = Mathf.Repeat(s, LapLen);
            float top = Straight + CurveLen;
            return (s > 3f && s < Straight - 3f) || (s > top + 3f && s < top + Straight - 3f);
        }

        /// <summary>World XZ for track distance s and lateral offset (+ = outward).</summary>
        public static Vector2 TrackPoint(float s, float lateral, out float yawDeg)
        {
            s = Mathf.Repeat(s, LapLen);
            float h = Straight * 0.5f;
            float r = CurveR + lateral;
            if (s < Straight)
            {
                yawDeg = 90f;
                return new Vector2(-h + s, -r);
            }
            s -= Straight;
            if (s < CurveLen)
            {
                float a = -Mathf.PI * 0.5f + s / CurveR;
                yawDeg = 90f - a * Mathf.Rad2Deg - 90f;
                return new Vector2(h + Mathf.Cos(a) * r, Mathf.Sin(a) * r);
            }
            s -= CurveLen;
            if (s < Straight)
            {
                yawDeg = -90f;
                return new Vector2(h - s, r);
            }
            s -= Straight;
            float b = Mathf.PI * 0.5f + s / CurveR;
            yawDeg = 90f - b * Mathf.Rad2Deg - 90f;
            return new Vector2(-h + Mathf.Cos(b) * r, Mathf.Sin(b) * r);
        }

        public static float LaneLateral(int lane) => lane == 0 ? -LaneOffset : LaneOffset;

        public override void Setup(MgMatch m)
        {
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = NewBody(Vector2.zero, 90f, 0.5f);
                b.aux0 = (byte)s;
                b.f0 = 0f;
                b.f2 = LaneLateral(s);
                b.pos = TrackPoint(0f, b.f2, out b.yaw);
                m.World.Bodies[s] = b;
            }
            for (int i = 0; i < 2; i++) SpawnGem(m, 20f + i * 30f);
        }

        private void SpawnGem(MgMatch m, float s)
        {
            int lane = m.Rng.Range(0, 2);
            Vector2 p = TrackPoint(s, LaneLateral(lane), out _);
            int id = m.World.Spawn(KindGem, MgKin.X0Z(p, 0.6f), default, (byte)lane);
            if (id >= 0) m.World.Entities[id].f0 = Mathf.Repeat(s, LapLen);
        }

        public override void Step(MgMatch m, MgInput[] input, MgButtons[] pressed)
        {
            var w = m.World;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                ref var b = ref w.Bodies[s];
                MgKin.TickTimers(ref b);
                var inp = input[s];
                float speed = b.f1;
                bool derailed = b.Has(MgBodyFlags.Stunned);
                if (!derailed)
                {
                    float gain = 0f;
                    // A and Y in the same tick is one sloppy pump, not two good ones
                    // (mashing both together used to pump twice as fast as alternating).
                    if (pressed[s].a && pressed[s].y) gain += 0.13f;
                    else if (pressed[s].a) { gain += b.i0 == 2 ? 0.4f : 0.13f; b.i0 = 1; }
                    else if (pressed[s].y) { gain += b.i0 == 1 ? 0.4f : 0.13f; b.i0 = 2; }
                    speed += gain;
                    b.Set(MgBodyFlags.Acting, gain > 0f);
                    if (inp.IsHeld(MgInput.HeldB)) speed -= 5f * MgRules.Dt;
                }
                speed -= (0.45f + 0.06f * speed * speed) * MgRules.Dt;

                float lx = inp.Move.x;
                b.aux1 = (byte)(lx < -0.4f ? 1 : lx > 0.4f ? 2 : 0);
                if (!derailed && InCurve(b.f0))
                {
                    if (b.aux1 == 2 && speed > 5f)
                    {
                        b.flags |= MgBodyFlags.Stunned;
                        b.stunTicks = 45;
                        speed = 0f;
                        m.Events.Push(MgEventKind.Stun, s, -1, 0, b.pos.x, b.pos.y);
                    }
                    else if (b.aux1 != 1 && speed > 4f) speed *= 0.985f;
                }
                speed = Mathf.Clamp(speed, 0f, MaxSpeed);

                if (!derailed && InSwitchZone(b.f0))
                {
                    if (inp.Move.y > 0.5f) b.aux0 = 1;
                    else if (inp.Move.y < -0.5f) b.aux0 = 0;
                }
                b.f2 = Mathf.MoveTowards(b.f2, LaneLateral(b.aux0), 2.4f * MgRules.Dt);

                float prevS = b.f0;
                b.f0 += speed * MgRules.Dt;
                b.f1 = speed;
                if (b.f0 >= LapLen)
                {
                    b.f0 -= LapLen;
                    b.i1++;
                    m.Events.Push(MgEventKind.Lap, s, -1, b.i1, b.pos.x, b.pos.y);
                    if (m.Award(s, 10, b.pos.x, b.pos.y)) { Place(ref b); return; }
                }
                Place(ref b);
                b.vel = b.Facing * speed;

                // Gems in this lane between prevS and new s.
                var ents = w.Entities;
                for (int id = 0; id < ents.Length; id++)
                {
                    if (!ents[id].alive || ents[id].kind != KindGem) continue;
                    if (Mathf.Abs(LaneLateral(ents[id].aux) - b.f2) > 0.45f) continue;
                    float gs = ents[id].f0;
                    bool passed = prevS <= b.f0 ? gs >= prevS - 0.4f && gs <= b.f0 + 0.4f
                        : gs >= prevS - 0.4f || gs <= b.f0 + 0.4f;
                    if (!passed) continue;
                    m.Events.Push(MgEventKind.Pickup, s, -1, 5, ents[id].pos.x, ents[id].pos.z);
                    w.Despawn(id);
                    if (m.Award(s, 5, b.pos.x, b.pos.y)) return;
                }
            }

            // Rear-end: same lane, the trailing cart is held behind.
            ref var c0 = ref w.Bodies[0];
            ref var c1 = ref w.Bodies[1];
            if (Mathf.Abs(c0.f2 - c1.f2) < 0.5f)
            {
                float gap = Mathf.Repeat(c1.f0 - c0.f0, LapLen);   // c1 ahead of c0 by gap
                if (gap < 1.6f) Rear(m, ref c0, ref c1);
                else if (LapLen - gap < 1.6f) Rear(m, ref c1, ref c0);
            }

            if (w.Count(KindGem) < 2)
            {
                // Anywhere on the lap except right in front of either cart.
                for (int attempt = 0; attempt < 6; attempt++)
                {
                    float s = m.Rng.Range(0f, LapLen);
                    bool nearCart = false;
                    for (int c = 0; c < MgRules.Slots; c++)
                        if (Mathf.Repeat(s - w.Bodies[c].f0, LapLen) < 10f) nearCart = true;
                    if (nearCart) continue;
                    SpawnGem(m, s);
                    break;
                }
            }
        }

        private static void Rear(MgMatch m, ref MgBody back, ref MgBody front)
        {
            if (back.f1 <= front.f1) return;
            back.f1 = Mathf.Max(0f, front.f1 - 0.5f);
            m.Events.Push(MgEventKind.Bump, -1, -1, 0, back.pos.x, back.pos.y);
        }

        private static void Place(ref MgBody b)
        {
            b.pos = TrackPoint(b.f0, b.f2, out float yaw);
            b.yaw = yaw;
            b.y = 0f;
        }

        public override IMgAi CreateAi(int slot, MgDifficulty d, uint seed) => new MineCartAi(slot, d, seed);

        public override string HudHint(MgFrame f, int localSlot)
        {
            if ((uint)localSlot >= MgRules.Slots) return null;
            return Oc2Loc.T("A·Y 번갈아 펌핑 · 커브에서 ← 기울이기 · 전환 구간 ↑↓ 레인 변경");
        }
    }

    internal sealed class MineCartAi : MgAiBase
    {
        private float _pumpAcc;
        private bool _nextIsA = true;
        private bool _lateLean;
        private int _curveTicks;
        private float _lastS = -1f;

        public MineCartAi(int slot, MgDifficulty d, uint seed) : base(slot, d, seed) { }

        public override MgInput Think(in MgAiContext c)
        {
            var self = c.Self;
            if (c.now.phase != MgPhase.Playing && c.now.phase != MgPhase.SuddenDeath) return Emit(c, Vector2.zero);
            // Recover track distance from position (the frame carries positions, not s).
            float s = EstimateS(self.Pos, self.aux0);
            float speed = self.speed;
            float rate = Mathf.Lerp(4f, 7f, profile.skill) * (0.9f + rng.Value() * 0.2f);
            _pumpAcc += rate * MgRules.Dt;
            bool a = false, y = false;
            if (_pumpAcc >= 1f && !self.Has(MgBodyFlags.Stunned))
            {
                _pumpAcc -= 1f;
                bool wrong = rng.Chance(0.25f * (1f - profile.skill));
                bool pressA = _nextIsA ^ wrong;
                if (pressA) a = true; else y = true;
                _nextIsA = !pressA;
            }

            float look = speed * (profile.reactionTicks * MgRules.Dt + 0.15f);
            bool inCurve = MineCartRaceGame.InCurve(s);
            bool curveSoon = inCurve || MineCartRaceGame.InCurve(s + look);
            if (inCurve && !MineCartRaceGame.InCurve(_lastS)) { _lateLean = rng.Chance(0.35f * (1f - profile.skill)); _curveTicks = 0; }
            if (inCurve) _curveTicks++;
            float lean = curveSoon && !(_lateLean && inCurve && _curveTicks < 12) ? -1f : 0f;
            _lastS = s;
            bool brake = curveSoon && speed > 6.2f && profile.skill < 0.5f;

            // Lane: chase the nearest gem ahead, avoid sitting behind the rival.
            float laneY = 0f;
            if (MineCartRaceGame.InSwitchZone(s))
            {
                float best = 25f; int want = self.aux0;
                for (int i = 0; i < c.seen.entityCount; i++)
                {
                    var e = c.seen.entities[i];
                    if (e.kind != MineCartRaceGame.KindGem) continue;
                    float es = EstimateS(new Vector2(e.pos.x, e.pos.z), e.aux);
                    float ahead = Mathf.Repeat(es - s, MineCartRaceGame.LapLen);
                    if (ahead > 2f && ahead < best) { best = ahead; want = e.aux; }
                }
                var opp = c.Opp;
                float oppAhead = Mathf.Repeat(EstimateS(opp.Pos, opp.aux0) - s, MineCartRaceGame.LapLen);
                if (opp.aux0 == want && oppAhead < 6f && opp.speed < speed) want = 1 - want;
                if (want != self.aux0) laneY = want == 1 ? 1f : -1f;
            }
            return Emit(c, new Vector2(lean, laneY), holdB: brake, pressA: a, pressY: y);
        }

        /// <summary>Inverse of TrackPoint (nearest centre-line distance).</summary>
        public static float EstimateS(Vector2 p, int lane)
        {
            float h = MineCartRaceGame.Straight * 0.5f;
            float R = MineCartRaceGame.CurveR, L = MineCartRaceGame.LapLen, C = MineCartRaceGame.CurveLen;
            if (p.x >= -h && p.x <= h) return p.y < 0f ? p.x + h : MineCartRaceGame.Straight + C + (h - p.x);
            if (p.x > h)
            {
                float a = Mathf.Atan2(p.y, p.x - h);                 // -90°..90°
                return MineCartRaceGame.Straight + (a + Mathf.PI * 0.5f) * R;
            }
            float b = Mathf.Atan2(p.y, p.x + h);                     // 90°..270° (wraps)
            if (b < 0f) b += Mathf.PI * 2f;
            return Mathf.Repeat(2f * MineCartRaceGame.Straight + C + (b - Mathf.PI * 0.5f) * R, L);
        }
    }
}
