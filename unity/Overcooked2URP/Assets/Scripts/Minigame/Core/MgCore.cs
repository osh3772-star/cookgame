using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>One minigame per theme family (design v3 §3). Values are wire-stable.</summary>
    public enum MinigameFamily : byte
    {
        None = 0,
        CastleShove = 1,
        SushiMemory = 2,
        SkyDive = 3,
        RaftKeepAway = 4,
        MineCartRace = 5,
        RuneFloor = 6,
        MeteorCatch = 7,
        MarketCrane = 8,
        ChopTiming = 9,
        BeachVolley = 10,
        Snowball = 11,
    }

    public enum MgDifficulty : byte { Easy = 0, Normal = 1, Hard = 2 }
    public enum MgVariant : byte { None = 0, MirrorInput = 1 }
    public enum MgPhase : byte { Intro = 0, Countdown = 1, Playing = 2, SuddenDeath = 3, Result = 4 }
    public enum MgSlotKind : byte { LocalHuman = 0, RemoteHuman = 1, Ai = 2 }
    public enum MgOutcome : byte { None = 0, Winner = 1, Draw = 2, Forfeit = 3 }

    /// <summary>
    /// Shared match frame (design v3 §2-2, user decision 2026-12-02: every
    /// minigame is a 1-vs-1). One tick = 1/30 s on the host; guests never
    /// simulate.
    /// </summary>
    public static class MgRules
    {
        public const int TickRate = 30;
        public const float Dt = 1f / TickRate;
        public const int IntroTicks = 4 * TickRate;
        public const int CountdownTicks = 3 * TickRate;
        public const int MatchTicks = 180 * TickRate;
        public const int SuddenDeathTicks = 30 * TickRate;
        public const int Slots = 2;
        public const int MaxEntities = 48;
        public const int GameHeaderBytes = 16;
        public const int FrameSendEveryTicks = 2;           // 15 Hz snapshots
        public const int MaxFrameBytes = 1150;              // under NGO's 1264 B unreliable cap
        public const int LagCompensationTicks = 12;         // 400 ms rewind cap

        public static int Other(int slot) => slot == 0 ? 1 : 0;
    }

    /// <summary>
    /// Quantized per-tick input. Local players go through the same
    /// quantization as remote ones so both behave identically. Buttons
    /// travel as rolling press counters: a dropped or duplicated packet can
    /// neither lose nor repeat a press.
    /// </summary>
    public struct MgInput
    {
        public const byte HeldA = 1, HeldY = 2, HeldB = 4;

        public sbyte moveX, moveY;
        public byte held;
        public byte pressA, pressY, pressB;
        /// <summary>Tick the player was looking at when this input was produced (lag compensation).</summary>
        public ushort viewTick;

        public Vector2 Move
        {
            get
            {
                var v = new Vector2(moveX / 127f, moveY / 127f);
                return v.sqrMagnitude > 1f ? v.normalized : v;
            }
        }

        public bool IsHeld(byte mask) => (held & mask) != 0;

        public static sbyte Quantize(float v) => (sbyte)Mathf.Clamp(Mathf.RoundToInt(v * 127f), -127, 127);

        public static MgInput FromMove(Vector2 move, byte held, byte a, byte y, byte b, ushort viewTick)
        {
            move = Vector2.ClampMagnitude(move, 1f);
            return new MgInput
            {
                moveX = Quantize(move.x), moveY = Quantize(move.y), held = held,
                pressA = a, pressY = y, pressB = b, viewTick = viewTick,
            };
        }
    }

    /// <summary>New presses this tick, derived from the press counters.</summary>
    public struct MgButtons
    {
        public bool a, y, b;
    }

    /// <summary>Turns rolling press counters into per-tick press edges, per slot.</summary>
    public sealed class MgPressTracker
    {
        private readonly byte[] _a = new byte[MgRules.Slots];
        private readonly byte[] _y = new byte[MgRules.Slots];
        private readonly byte[] _b = new byte[MgRules.Slots];
        private readonly bool[] _primed = new bool[MgRules.Slots];

        public void Reset(int slot)
        {
            if (slot < 0 || slot >= _primed.Length) return;
            _primed[slot] = false;
        }

        public MgButtons Consume(int slot, in MgInput input)
        {
            if (slot < 0 || slot >= _primed.Length) return default;
            if (!_primed[slot])
            {
                _primed[slot] = true;
                _a[slot] = input.pressA;
                _y[slot] = input.pressY;
                _b[slot] = input.pressB;
                return default;
            }
            var r = new MgButtons
            {
                a = Fresh(input.pressA, ref _a[slot]),
                y = Fresh(input.pressY, ref _y[slot]),
                b = Fresh(input.pressB, ref _b[slot]),
            };
            return r;
        }

        private static bool Fresh(byte now, ref byte last)
        {
            int diff = (byte)(now - last);
            if (diff == 0 || diff >= 128) return false;   // >=128: stale / reordered counter
            last = now;
            return true;
        }
    }

    /// <summary>Small deterministic xorshift RNG (host only; reproducible tests).</summary>
    public struct MgRandom
    {
        private uint _s;

        public MgRandom(uint seed) { _s = seed == 0 ? 0x9E3779B9u : seed; }

        public uint NextU()
        {
            uint x = _s;
            x ^= x << 13; x ^= x >> 17; x ^= x << 5;
            return _s = x;
        }

        public float Value() => (NextU() & 0xFFFFFF) / 16777216f;
        public float Range(float min, float max) => min + (max - min) * Value();
        public int Range(int min, int maxExclusive) => maxExclusive <= min ? min : min + (int)(NextU() % (uint)(maxExclusive - min));
        public bool Chance(float p) => Value() < p;

        public float Gaussian()
        {
            float u1 = Mathf.Max(1e-6f, Value()), u2 = Value();
            return Mathf.Sqrt(-2f * Mathf.Log(u1)) * Mathf.Cos(2f * Mathf.PI * u2);
        }

        public void Shuffle<T>(IList<T> list)
        {
            for (int i = list.Count - 1; i > 0; i--)
            {
                int j = Range(0, i + 1);
                (list[i], list[j]) = (list[j], list[i]);
            }
        }

        public static uint Hash(string s)
        {
            unchecked
            {
                uint h = 2166136261u;
                if (s != null) foreach (char c in s) h = (h ^ c) * 16777619u;
                return h;
            }
        }
    }

    public enum MgEventKind : byte
    {
        None = 0, Score, Hit, Fall, Pickup, Miss, Reveal, Call, Splash, Clash,
        Steal, Lap, Perfect, Good, Throw, Bump, Serve, Phase, Win, Draw, Forfeit, Stun, Dash,
    }

    /// <summary>Discrete feedback event (sfx / popups). Scores themselves ride the frame.</summary>
    public struct MgEvent
    {
        public MgEventKind kind;
        public ushort tick;
        public sbyte slot, other;
        public short value;
        public short x, z;      // centimetres

        public Vector3 Position => new Vector3(x / 100f, 0f, z / 100f);
    }

    public sealed class MgEventQueue
    {
        private readonly List<MgEvent> _pending = new List<MgEvent>(32);
        public int Count => _pending.Count;
        public int CurrentTick { get; set; }

        public void Push(MgEventKind kind, int slot = -1, int other = -1, int value = 0, float x = 0f, float z = 0f)
        {
            if (_pending.Count >= 64) return;
            _pending.Add(new MgEvent
            {
                kind = kind, tick = (ushort)CurrentTick, slot = (sbyte)slot, other = (sbyte)other,
                value = (short)Mathf.Clamp(value, short.MinValue, short.MaxValue),
                x = MgQuant.Cm(x), z = MgQuant.Cm(z),
            });
        }

        public void Drain(List<MgEvent> into)
        {
            into.AddRange(_pending);
            _pending.Clear();
        }

        public void Clear() => _pending.Clear();
    }

    public static class MgQuant
    {
        public static short Cm(float metres) => (short)Mathf.Clamp(Mathf.RoundToInt(metres * 100f), short.MinValue, short.MaxValue);
        public static float M(short cm) => cm / 100f;
        public static byte Yaw(float deg) => (byte)Mathf.RoundToInt(Mathf.Repeat(deg, 360f) * (256f / 360f)) ;
        public static float YawDeg(byte b) => b * (360f / 256f);
    }
}
