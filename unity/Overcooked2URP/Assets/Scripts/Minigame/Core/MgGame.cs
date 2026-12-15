using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    public enum MgArenaShape : byte { Circle, Rect, Oval, SideShaft, Track, Court }

    /// <summary>Static obstacle in the simulation plane (box or round).</summary>
    public struct MgObstacle
    {
        public bool round;
        public Vector2 center;
        public Vector2 halfSize;   // boxes
        public float radius;       // round
        public float height;

        public Rect Rect => new Rect(center - halfSize, halfSize * 2f);

        public static MgObstacle Box(float x, float z, float hx, float hz, float height = 1f)
            => new MgObstacle { center = new Vector2(x, z), halfSize = new Vector2(hx, hz), height = height };

        public static MgObstacle Round(float x, float z, float r, float height = 1f)
            => new MgObstacle { round = true, center = new Vector2(x, z), radius = r, height = height };
    }

    /// <summary>
    /// Pure arena geometry. The simulation owns it; the view builds the
    /// visible arena from it, so collision bounds and visuals cannot drift.
    /// </summary>
    public sealed class MgArenaLayout
    {
        public MgArenaShape shape;
        public float radius;
        public Vector2 halfSize;
        public readonly List<MgObstacle> obstacles = new List<MgObstacle>();
        public Vector2[] spawns = { new Vector2(-2f, 0f), new Vector2(2f, 0f) };
        public Vector3 cameraPosition = new Vector3(0f, 13f, -10f);
        public Vector3 cameraLookAt = Vector3.zero;
        public float cameraFov = 42f;
    }

    /// <summary>
    /// One rule module. Step runs only on the host, only in Playing and
    /// SuddenDeath. Rules process slots in ascending order and entities in
    /// ascending id order, so "who reached the target first in the same tick"
    /// is decided by that order (design v3 §2-2).
    /// </summary>
    public abstract class MgGame
    {
        public abstract MinigameFamily Family { get; }
        public MgArenaLayout Layout { get; protected set; } = new MgArenaLayout();

        public abstract void Setup(MgMatch m);
        public abstract void Step(MgMatch m, MgInput[] input, MgButtons[] pressed);
        public virtual void OnPhase(MgMatch m, MgPhase phase) { }

        /// <summary>Strips hidden information from a captured frame (every viewer and the AI see the redacted frame).</summary>
        public virtual void Redact(MgFrame frame) { }

        /// <summary>Timing-judged games rewind remote presses to the tick the player saw.</summary>
        public virtual bool UsesLagCompensation => false;

        public abstract IMgAi CreateAi(int slot, MgDifficulty difficulty, uint seed);

        /// <summary>Bottom HUD line derived from the frame only (works on guests).</summary>
        public virtual string HudHint(MgFrame frame, int localSlot) => null;

        /// <summary>Sim plane → world position for the view (SkyDive overrides to a vertical plane).</summary>
        public virtual Vector3 ToWorld(Vector2 p, float y) => new Vector3(p.x, y, p.y);

        /// <summary>Entity position → world (identity except vertical-plane games).</summary>
        public virtual Vector3 EntityToWorld(Vector3 p) => p;

        /// <summary>Yaw the view should give a chef (side-view games face left/right).</summary>
        public virtual float ViewYaw(in MgBodyView b) => b.yaw;

        // ---- helpers shared by rule modules ----

        protected static void Walk(ref MgBody b, in MgInput input, float speed, float accel = 40f, float decel = 40f)
        {
            Vector2 wish = b.CanAct ? input.Move : Vector2.zero;
            MgKin.Steer(ref b, wish, speed, accel, decel, MgRules.Dt);
            MgKin.Face(ref b, wish, 720f, MgRules.Dt);
        }

        protected static MgBody NewBody(Vector2 pos, float yaw, float radius = 0.42f, float mass = 1f)
            => new MgBody { pos = pos, yaw = yaw, radius = radius, mass = mass, lastHitBy = -1, lastHitTick = -9999 };
    }

    public static class MgGameFactory
    {
        public static MgGame Create(MinigameFamily family) => family switch
        {
            MinigameFamily.CastleShove => new CastleShoveGame(),
            MinigameFamily.SushiMemory => new SushiMemoryGame(),
            MinigameFamily.SkyDive => new SkyDiveGame(),
            MinigameFamily.RaftKeepAway => new RaftKeepAwayGame(),
            MinigameFamily.MineCartRace => new MineCartRaceGame(),
            MinigameFamily.RuneFloor => new RuneFloorGame(),
            MinigameFamily.MeteorCatch => new MeteorCatchGame(),
            MinigameFamily.MarketCrane => new MarketCraneGame(),
            MinigameFamily.ChopTiming => new ChopTimingGame(),
            MinigameFamily.BeachVolley => new BeachVolleyGame(),
            _ => new SnowballGame(),
        };
    }

    // ------------------------------------------------------------------
    // AI
    // ------------------------------------------------------------------

    public interface IMgAi
    {
        MgInput Think(in MgAiContext ctx);
    }

    /// <summary>
    /// What an AI may look at: the redacted current frame for its own body
    /// and the redacted frame from reactionTicks ago for everything else.
    /// It never reads the simulation directly, so it cannot see hidden state.
    /// </summary>
    public readonly struct MgAiContext
    {
        public readonly MgFrame now;
        public readonly MgFrame seen;
        public readonly int slot;
        public readonly MinigameSpec spec;
        public readonly MgArenaLayout layout;

        public MgAiContext(MgFrame now, MgFrame seen, int slot, MinigameSpec spec, MgArenaLayout layout)
        {
            if (now == null) throw new ArgumentNullException(nameof(now));
            if (seen == null) throw new ArgumentNullException(nameof(seen));
            if (slot < 0 || slot >= MgRules.Slots) throw new ArgumentOutOfRangeException(nameof(slot));
            if (now.bodies == null || now.bodies.Length <= slot || seen.bodies == null || seen.bodies.Length <= MgRules.Other(slot))
                throw new ArgumentException("Frame bodies are missing.", nameof(now));
            this.now = now; this.seen = seen; this.slot = slot; this.spec = spec; this.layout = layout;
        }

        public MgBodyView Self => now.bodies[slot];
        public MgBodyView Opp => seen.bodies[MgRules.Other(slot)];
        public Vector2 SelfPos => new Vector2(now.bodies[slot].x, now.bodies[slot].z);
        public Vector2 OppPos => new Vector2(seen.bodies[MgRules.Other(slot)].x, seen.bodies[MgRules.Other(slot)].z);
    }

    public struct MgAiProfile
    {
        public int reactionTicks;
        public float aimNoise;
        public float speedScale;
        public float skill;          // 0..1 generic competence knob

        public static MgAiProfile For(MgDifficulty d) => d switch
        {
            MgDifficulty.Easy => new MgAiProfile { reactionTicks = 12, aimNoise = 0.35f, speedScale = 0.85f, skill = 0.35f },
            MgDifficulty.Normal => new MgAiProfile { reactionTicks = 8, aimNoise = 0.2f, speedScale = 0.94f, skill = 0.65f },
            _ => new MgAiProfile { reactionTicks = 5, aimNoise = 0.08f, speedScale = 1f, skill = 0.9f },
        };
    }

    /// <summary>AI base: owns press counters and a seeded RNG, emits MgInput like a human.</summary>
    public abstract class MgAiBase : IMgAi
    {
        protected readonly int slot;
        protected readonly MgAiProfile profile;
        protected MgRandom rng;
        private byte _a, _y, _b;

        protected MgAiBase(int slot, MgDifficulty d, uint seed)
        {
            this.slot = slot;
            profile = MgAiProfile.For(d);
            rng = new MgRandom(seed ^ (uint)(slot * 7919 + 17));
        }

        public abstract MgInput Think(in MgAiContext ctx);

        protected MgInput Emit(in MgAiContext ctx, Vector2 move, bool holdY = false, bool holdB = false,
            bool pressA = false, bool pressY = false, bool pressB = false)
        {
            if (pressA) _a++;
            if (pressY) _y++;
            if (pressB) _b++;
            byte held = (byte)((holdY ? MgInput.HeldY : 0) | (holdB ? MgInput.HeldB : 0));
            return MgInput.FromMove(move * profile.speedScale, held, _a, _y, _b, ctx.now.tick);
        }

        protected static Vector2 Toward(Vector2 from, Vector2 to, float arrive = 0.15f)
        {
            Vector2 d = to - from;
            float m = d.magnitude;
            if (m < arrive) return Vector2.zero;
            return m < 0.8f ? d / 0.8f : d / m;
        }
    }
}
