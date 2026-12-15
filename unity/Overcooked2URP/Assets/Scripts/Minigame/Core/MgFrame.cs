using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    public struct MgBodyView
    {
        public float x, z, y, yaw, speed;
        public ushort flags;
        public byte aux0, aux1, timer;

        public bool Has(MgBodyFlags f) => (flags & (ushort)f) != 0;
        public Vector2 Pos => new Vector2(x, z);
    }

    public struct MgEntityView
    {
        public byte id, kind, aux, flags;
        public sbyte owner;
        public Vector3 pos;
    }

    /// <summary>
    /// The presentation contract (design v3 §5-7): everything a viewer, the
    /// HUD or an AI may know about the match. The host captures one per tick
    /// from the simulation; guests decode it from the network. Both sides
    /// draw only from frames, so the guest screen equals the host screen.
    /// </summary>
    public sealed class MgFrame
    {
        public ushort tick;
        public MgPhase phase;
        public ushort phaseTicksLeft;
        public byte flags;               // bit0 sudden death reached, bit1 mirror
        public sbyte winner = -1;
        public MgOutcome outcome;
        public ushort echoSeq;           // last remote input sequence the host consumed (RTT probe)
        public readonly short[] score = new short[MgRules.Slots];
        public readonly MgBodyView[] bodies = new MgBodyView[MgRules.Slots];
        public readonly byte[] header = new byte[MgRules.GameHeaderBytes];
        public readonly MgEntityView[] entities = new MgEntityView[MgRules.MaxEntities];
        public int entityCount;

        public void CopyFrom(MgFrame o)
        {
            tick = o.tick; phase = o.phase; phaseTicksLeft = o.phaseTicksLeft; flags = o.flags;
            winner = o.winner; outcome = o.outcome; echoSeq = o.echoSeq;
            Array.Copy(o.score, score, score.Length);
            Array.Copy(o.bodies, bodies, bodies.Length);
            Array.Copy(o.header, header, header.Length);
            int count = Mathf.Clamp(o.entityCount, 0, Mathf.Min(o.entities.Length, entities.Length));
            Array.Copy(o.entities, entities, count);
            entityCount = count;
        }

        public bool TryGetEntity(byte id, out MgEntityView e)
        {
            for (int i = 0; i < entityCount && i < entities.Length; i++)
                if (entities[i].id == id) { e = entities[i]; return true; }
            e = default;
            return false;
        }

        public static void Capture(MgMatch m, MgFrame f)
        {
            f.tick = (ushort)m.Tick;
            f.phase = m.Phase;
            f.phaseTicksLeft = (ushort)Mathf.Clamp(m.PhaseTicksLeft, 0, ushort.MaxValue);
            f.flags = (byte)((m.Spec.variant == MgVariant.MirrorInput ? 2 : 0));
            f.winner = (sbyte)m.Winner;
            f.outcome = m.Outcome;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                f.score[s] = (short)Mathf.Clamp(m.Score[s], 0, short.MaxValue);
                ref var b = ref m.World.Bodies[s];
                f.bodies[s] = new MgBodyView
                {
                    x = b.pos.x, z = b.pos.y, y = b.y, yaw = b.yaw,
                    speed = b.vel.magnitude, flags = (ushort)b.flags,
                    aux0 = b.aux0, aux1 = b.aux1,
                    timer = (byte)Mathf.Clamp(Mathf.Max(b.stunTicks, b.lockTicks), 0, 255),
                };
            }
            Array.Copy(m.World.Header, f.header, f.header.Length);
            int n = 0;
            var ents = m.World.Entities;
            for (int i = 0; i < ents.Length; i++)
            {
                if (!ents[i].alive) continue;
                if (n >= f.entities.Length) break;
                f.entities[n++] = new MgEntityView
                {
                    id = (byte)i, kind = ents[i].kind, aux = ents[i].aux, flags = ents[i].flags,
                    owner = ents[i].owner, pos = ents[i].pos,
                };
            }
            f.entityCount = n;
            m.Game.Redact(f);
        }
    }

    /// <summary>
    /// Fixed-layout full snapshot (design v3 §6-3). Every packet is a complete
    /// state, so a dropped packet is healed by the next one — no diffs, no
    /// resend windows. Worst case 58 + 11×48 = 586 bytes.
    /// </summary>
    public static class MgFrameCodec
    {
        public const byte Version = 1;
        public const int HeaderBytes = 12;
        public const int BodyBytes = 13;
        public const int EntityBytes = 11;
        public const int MaxBytes = HeaderBytes + 2 * MgRules.Slots + BodyBytes * MgRules.Slots
            + MgRules.GameHeaderBytes + EntityBytes * MgRules.MaxEntities;

        public static int Write(MgFrame f, byte[] buf)
        {
            if (f == null || buf == null || buf.Length < MaxBytes) return 0;
            int p = 0;
            buf[p++] = Version;
            P16(buf, ref p, f.tick);
            buf[p++] = (byte)f.phase;
            P16(buf, ref p, f.phaseTicksLeft);
            buf[p++] = f.flags;
            buf[p++] = (byte)f.winner;
            buf[p++] = (byte)f.outcome;
            P16(buf, ref p, f.echoSeq);
            buf[p++] = (byte)f.entityCount;
            for (int s = 0; s < MgRules.Slots; s++) P16(buf, ref p, (ushort)f.score[s]);
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = f.bodies[s];
                P16(buf, ref p, (ushort)MgQuant.Cm(b.x));
                P16(buf, ref p, (ushort)MgQuant.Cm(b.z));
                P16(buf, ref p, (ushort)MgQuant.Cm(b.y));
                buf[p++] = MgQuant.Yaw(b.yaw);
                buf[p++] = (byte)Mathf.Clamp(Mathf.RoundToInt(b.speed * 20f), 0, 255);
                P16(buf, ref p, b.flags);
                buf[p++] = b.aux0;
                buf[p++] = b.aux1;
                buf[p++] = b.timer;
            }
            Array.Copy(f.header, 0, buf, p, MgRules.GameHeaderBytes);
            p += MgRules.GameHeaderBytes;
            int count = Mathf.Clamp(f.entityCount, 0, f.entities.Length);
            for (int i = 0; i < count; i++)
            {
                var e = f.entities[i];
                buf[p++] = e.id;
                buf[p++] = e.kind;
                P16(buf, ref p, (ushort)MgQuant.Cm(e.pos.x));
                P16(buf, ref p, (ushort)MgQuant.Cm(e.pos.y));
                P16(buf, ref p, (ushort)MgQuant.Cm(e.pos.z));
                buf[p++] = e.aux;
                buf[p++] = (byte)e.owner;
                buf[p++] = e.flags;
            }
            if (p > MgRules.MaxFrameBytes) throw new InvalidOperationException($"Minigame frame {p} B exceeds {MgRules.MaxFrameBytes} B");
            return p;
        }

        public static bool Read(byte[] buf, int length, MgFrame f)
        {
            if (f == null || buf == null || length < HeaderBytes || length > buf.Length || buf[0] != Version) return false;
            int p = 1;
            f.tick = G16(buf, ref p);
            f.phase = (MgPhase)buf[p++];
            f.phaseTicksLeft = G16(buf, ref p);
            f.flags = buf[p++];
            f.winner = (sbyte)buf[p++];
            f.outcome = (MgOutcome)buf[p++];
            f.echoSeq = G16(buf, ref p);
            int n = buf[p++];
            if (n > MgRules.MaxEntities) return false;
            int need = HeaderBytes + 2 * MgRules.Slots + BodyBytes * MgRules.Slots + MgRules.GameHeaderBytes + EntityBytes * n;
            if (length < need) return false;
            for (int s = 0; s < MgRules.Slots; s++) f.score[s] = (short)G16(buf, ref p);
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = new MgBodyView();
                b.x = MgQuant.M((short)G16(buf, ref p));
                b.z = MgQuant.M((short)G16(buf, ref p));
                b.y = MgQuant.M((short)G16(buf, ref p));
                b.yaw = MgQuant.YawDeg(buf[p++]);
                b.speed = buf[p++] / 20f;
                b.flags = G16(buf, ref p);
                b.aux0 = buf[p++];
                b.aux1 = buf[p++];
                b.timer = buf[p++];
                f.bodies[s] = b;
            }
            Array.Copy(buf, p, f.header, 0, MgRules.GameHeaderBytes);
            p += MgRules.GameHeaderBytes;
            for (int i = 0; i < n; i++)
            {
                var e = new MgEntityView();
                e.id = buf[p++];
                e.kind = buf[p++];
                float x = MgQuant.M((short)G16(buf, ref p));
                float y = MgQuant.M((short)G16(buf, ref p));
                float z = MgQuant.M((short)G16(buf, ref p));
                e.pos = new Vector3(x, y, z);
                e.aux = buf[p++];
                e.owner = (sbyte)buf[p++];
                e.flags = buf[p++];
                f.entities[i] = e;
            }
            f.entityCount = n;
            return true;
        }

        private static void P16(byte[] b, ref int p, ushort v) { b[p++] = (byte)v; b[p++] = (byte)(v >> 8); }
        private static ushort G16(byte[] b, ref int p) { ushort v = (ushort)(b[p] | (b[p + 1] << 8)); p += 2; return v; }
    }

    /// <summary>Guest input packet: sequence + MgInput + measured RTT (10 + 2 bytes).</summary>
    public static class MgInputCodec
    {
        public const int Bytes = 12;

        public static void Write(ushort seq, in MgInput i, ushort rttMs, byte[] buf)
        {
            buf[0] = (byte)seq; buf[1] = (byte)(seq >> 8);
            buf[2] = (byte)i.moveX; buf[3] = (byte)i.moveY; buf[4] = i.held;
            buf[5] = i.pressA; buf[6] = i.pressY; buf[7] = i.pressB;
            buf[8] = (byte)i.viewTick; buf[9] = (byte)(i.viewTick >> 8);
            buf[10] = (byte)rttMs; buf[11] = (byte)(rttMs >> 8);
        }

        public static bool Read(byte[] buf, int len, out ushort seq, out MgInput i, out ushort rttMs)
        {
            i = default; seq = 0; rttMs = 0;
            if (buf == null || len < Bytes) return false;
            seq = (ushort)(buf[0] | (buf[1] << 8));
            i.moveX = (sbyte)buf[2]; i.moveY = (sbyte)buf[3]; i.held = buf[4];
            i.pressA = buf[5]; i.pressY = buf[6]; i.pressB = buf[7];
            i.viewTick = (ushort)(buf[8] | (buf[9] << 8));
            rttMs = (ushort)(buf[10] | (buf[11] << 8));
            return true;
        }
    }

    /// <summary>Reliable event batch: count + 10 bytes per event.</summary>
    public static class MgEventCodec
    {
        public const int MaxEvents = 48;

        public static int Write(List<MgEvent> events, int start, byte[] buf, out int written)
        {
            if (events == null || buf == null || start < 0 || start > events.Count)
            {
                written = 0;
                return 0;
            }
            int n = Mathf.Min(MaxEvents, events.Count - start);
            int p = 0;
            buf[p++] = (byte)n;
            for (int k = 0; k < n; k++)
            {
                var e = events[start + k];
                buf[p++] = (byte)e.kind;
                buf[p++] = (byte)e.tick; buf[p++] = (byte)(e.tick >> 8);
                buf[p++] = (byte)e.slot; buf[p++] = (byte)e.other;
                buf[p++] = (byte)e.value; buf[p++] = (byte)(e.value >> 8);
                buf[p++] = (byte)e.x; buf[p++] = (byte)(e.x >> 8);
                buf[p++] = (byte)e.z; buf[p++] = (byte)(e.z >> 8);
            }
            written = n;
            return p;
        }

        public static void Read(byte[] buf, int len, List<MgEvent> into)
        {
            if (buf == null || len < 1) return;
            int n = buf[0], p = 1;
            for (int k = 0; k < n && p + 11 <= len; k++)
            {
                var e = new MgEvent
                {
                    kind = (MgEventKind)buf[p],
                    tick = (ushort)(buf[p + 1] | (buf[p + 2] << 8)),
                    slot = (sbyte)buf[p + 3], other = (sbyte)buf[p + 4],
                    value = (short)(buf[p + 5] | (buf[p + 6] << 8)),
                    x = (short)(buf[p + 7] | (buf[p + 8] << 8)),
                    z = (short)(buf[p + 9] | (buf[p + 10] << 8)),
                };
                into.Add(e);
                p += 11;
            }
        }

        public const int MaxBytes = 1 + MaxEvents * 11;
    }

    /// <summary>Ring of recent host frames (AI reaction delay, lag compensation, render interpolation).</summary>
    public sealed class MgFrameHistory
    {
        private readonly MgFrame[] _ring;
        private int _head = -1, _count;

        public MgFrameHistory(int capacity = 32)
        {
            if (capacity <= 0) throw new ArgumentException("Capacity must be positive.", nameof(capacity));
            _ring = new MgFrame[capacity];
            for (int i = 0; i < capacity; i++) _ring[i] = new MgFrame();
        }

        public int Count => _count;
        public MgFrame Latest => _count == 0 ? null : _ring[_head];

        public MgFrame Push(MgMatch m)
        {
            _head = (_head + 1) % _ring.Length;
            MgFrame.Capture(m, _ring[_head]);
            if (_count < _ring.Length) _count++;
            return _ring[_head];
        }

        public void Clear() { _head = -1; _count = 0; }

        /// <summary>Frame from `ago` ticks back (clamped to what is stored).</summary>
        public MgFrame Ago(int ago)
        {
            if (_count == 0) return null;
            ago = Mathf.Clamp(ago, 0, _count - 1);
            return _ring[(_head - ago + _ring.Length) % _ring.Length];
        }

        /// <summary>Stored frame whose tick equals `tick` (or the nearest older one).</summary>
        public MgFrame AtTick(int tick)
        {
            for (int k = 0; k < _count; k++)
            {
                var f = Ago(k);
                if (f.tick <= tick) return f;
            }
            return Ago(_count - 1);
        }
    }

    /// <summary>
    /// Guest-side jitter buffer. The render clock trails the newest frame by
    /// an adaptive delay (2 send intervals + measured jitter, 100–260 ms) and
    /// is nudged toward that target instead of jumping, so the view stays
    /// smooth under Relay jitter.
    /// </summary>
    public sealed class MgFrameInterpolator
    {
        private readonly MgFrame[] _ring = new MgFrame[12];
        private readonly float[] _arrival = new float[12];
        private int _head = -1, _count;
        private double _clock = -1;
        private float _jitter;            // seconds, smoothed
        private float _lastArrival = -1f;
        public float DelayTicks { get; private set; } = 4f;
        public float SecondsSinceFrame(float now) => _lastArrival < 0f ? float.PositiveInfinity : now - _lastArrival;
        public MgFrame Latest => _count == 0 ? null : _ring[_head];
        public int Count => _count;

        public MgFrameInterpolator()
        {
            for (int i = 0; i < _ring.Length; i++) _ring[i] = new MgFrame();
        }

        public void Reset() { _head = -1; _count = 0; _clock = -1; _lastArrival = -1f; _jitter = 0f; }

        public void Push(MgFrame f, float now)
        {
            if (_count > 0)
            {
                int d = TickDelta(f.tick, _ring[_head].tick);
                if (d == 0 || (d < 0 && d > -60)) return;      // duplicate / reordered
                if (d < 0 || d > 600) Reset();                  // rematch (tick restarted) or long stall
            }
            if (_lastArrival >= 0f)
            {
                float expected = MgRules.FrameSendEveryTicks * MgRules.Dt;
                float dev = Mathf.Abs((now - _lastArrival) - expected);
                _jitter = Mathf.Lerp(_jitter, dev, 0.1f);
            }
            _lastArrival = now;
            _head = (_head + 1) % _ring.Length;
            _ring[_head].CopyFrom(f);
            if (_count < _ring.Length) _count++;
            DelayTicks = Mathf.Clamp(2f * MgRules.FrameSendEveryTicks + _jitter * 2f * MgRules.TickRate, 3f, 8f);
        }

        private static int TickDelta(ushort a, ushort b) => (short)(a - b);

        /// <summary>Advances the render clock and writes the interpolated frame into `into`.</summary>
        public bool Sample(float dt, MgFrame into)
        {
            if (_count == 0) return false;
            var newest = _ring[_head];
            double target = newest.tick - DelayTicks;
            if (_clock < 0 || Math.Abs(_clock - target) > 15) _clock = target;
            _clock += dt * MgRules.TickRate;
            _clock += (target - _clock) * Mathf.Clamp01(dt * 2f);   // gentle drift correction
            if (_clock > newest.tick) _clock = newest.tick;

            // Find a (older) and b (newer) bracketing the clock.
            MgFrame a = null, b = null;
            for (int k = 0; k < _count; k++)
            {
                var f = _ring[(_head - k + _ring.Length) % _ring.Length];
                if (f.tick > _clock) b = f;
                else { a = f; break; }
            }
            if (a == null) { into.CopyFrom(_ring[(_head - (_count - 1) + _ring.Length) % _ring.Length]); return true; }
            if (b == null) { into.CopyFrom(a); return true; }
            float t = (float)((_clock - a.tick) / Math.Max(1, b.tick - a.tick));
            Lerp(a, b, t, into);
            return true;
        }

        public ushort ClockTick => (ushort)Math.Max(0, Math.Round(_clock));

        /// <summary>Discrete state from the older frame, positions blended.</summary>
        public static void Lerp(MgFrame a, MgFrame b, float t, MgFrame into)
        {
            into.CopyFrom(t < 0.999f ? a : b);
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var ba = a.bodies[s];
                var bb = b.bodies[s];
                if ((bb.flags & (ushort)MgBodyFlags.Respawned) != 0 || (ba.flags & (ushort)MgBodyFlags.Fallen) != (bb.flags & (ushort)MgBodyFlags.Fallen))
                    continue;
                var r = into.bodies[s];
                r.x = Mathf.Lerp(ba.x, bb.x, t);
                r.z = Mathf.Lerp(ba.z, bb.z, t);
                r.y = Mathf.Lerp(ba.y, bb.y, t);
                r.yaw = Mathf.LerpAngle(ba.yaw, bb.yaw, t);
                r.speed = Mathf.Lerp(ba.speed, bb.speed, t);
                into.bodies[s] = r;
            }
            for (int i = 0; i < into.entityCount; i++)
            {
                var e = into.entities[i];
                if (!b.TryGetEntity(e.id, out var eb) || eb.kind != e.kind) continue;
                if ((eb.pos - e.pos).sqrMagnitude > 9f) continue;   // teleport (respawn / reuse)
                e.pos = Vector3.Lerp(e.pos, eb.pos, t);
                into.entities[i] = e;
            }
        }
    }
}
