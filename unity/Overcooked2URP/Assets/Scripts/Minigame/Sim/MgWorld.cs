using System;
using UnityEngine;

namespace Overcooked.Minigame
{
    [Flags]
    public enum MgBodyFlags : ushort
    {
        None = 0,
        Stunned = 1 << 0,
        Frozen = 1 << 1,
        Fallen = 1 << 2,
        Holding = 1 << 3,
        Braced = 1 << 4,
        Dashing = 1 << 5,
        Airborne = 1 << 6,
        Invulnerable = 1 << 7,
        Respawned = 1 << 8,   // teleported this frame: viewers must not interpolate
        Acting = 1 << 9,      // work / chop / pump pose
        Parasol = 1 << 10,
        Slipping = 1 << 11,
    }

    /// <summary>
    /// One participant. pos is the simulation plane (XZ for top-down games;
    /// SkyDive maps it to a vertical plane in its view). Fields from i0 on are
    /// host-only scratch for the game rules and never go on the wire.
    /// </summary>
    public struct MgBody
    {
        public Vector2 pos, vel;
        public float y, vy;
        public float yaw;
        public float radius, mass;
        public MgBodyFlags flags;
        public int stunTicks, invulnTicks, cooldownTicks, dashTicks, lockTicks;
        public byte aux0, aux1;
        public sbyte lastHitBy;
        public int lastHitTick;
        public int i0, i1, i2;
        public float f0, f1, f2;

        public bool Has(MgBodyFlags f) => (flags & f) != 0;
        public void Set(MgBodyFlags f, bool on) { if (on) flags |= f; else flags &= ~f; }
        public Vector2 Facing => new Vector2(Mathf.Sin(yaw * Mathf.Deg2Rad), Mathf.Cos(yaw * Mathf.Deg2Rad));
        public bool CanAct => (flags & (MgBodyFlags.Stunned | MgBodyFlags.Frozen | MgBodyFlags.Fallen)) == 0;
    }

    /// <summary>Generic dynamic object shared by every game (balls, plates, tokens, tiles…).</summary>
    public struct MgEntity
    {
        public bool alive;
        public byte kind;
        public Vector3 pos, vel;
        public byte aux;
        public sbyte owner;
        public byte flags;
        public int timer;
        public float f0, f1;
        public int i0;
    }

    public sealed class MgWorld
    {
        public readonly MgBody[] Bodies = new MgBody[MgRules.Slots];
        public readonly MgEntity[] Entities = new MgEntity[MgRules.MaxEntities];
        public readonly byte[] Header = new byte[MgRules.GameHeaderBytes];

        public void Clear()
        {
            Array.Clear(Bodies, 0, Bodies.Length);
            Array.Clear(Entities, 0, Entities.Length);
            Array.Clear(Header, 0, Header.Length);
        }

        public int Spawn(byte kind, Vector3 pos, Vector3 vel = default, byte aux = 0, sbyte owner = -1)
        {
            for (int i = 0; i < Entities.Length; i++)
            {
                if (Entities[i].alive) continue;
                Entities[i] = new MgEntity { alive = true, kind = kind, pos = pos, vel = vel, aux = aux, owner = owner };
                return i;
            }
            return -1;
        }

        public void Despawn(int id)
        {
            if ((uint)id < (uint)Entities.Length) Entities[id].alive = false;
        }

        public int Count(byte kind)
        {
            int n = 0;
            for (int i = 0; i < Entities.Length; i++) if (Entities[i].alive && Entities[i].kind == kind) n++;
            return n;
        }

        public int CountAlive()
        {
            int n = 0;
            for (int i = 0; i < Entities.Length; i++) if (Entities[i].alive) n++;
            return n;
        }
    }

    /// <summary>Little-endian helpers for the 16-byte game header.</summary>
    public static class MgHeader
    {
        public static void U8(byte[] h, int i, int v) => h[i] = (byte)v;
        public static byte U8(byte[] h, int i) => h[i];
        public static sbyte S8(byte[] h, int i) => (sbyte)h[i];
        public static void S8(byte[] h, int i, int v) => h[i] = (byte)(sbyte)v;
        public static void U16(byte[] h, int i, int v) { h[i] = (byte)v; h[i + 1] = (byte)(v >> 8); }
        public static ushort U16(byte[] h, int i) => (ushort)(h[i] | (h[i + 1] << 8));
        public static void I16(byte[] h, int i, int v) => U16(h, i, (ushort)(short)Mathf.Clamp(v, short.MinValue, short.MaxValue));
        public static short I16(byte[] h, int i) => (short)U16(h, i);
    }

    /// <summary>Shared 2D (XZ) kinematics: disc bodies, simple impulses, sweeps.</summary>
    public static class MgKin
    {
        public static void TickTimers(ref MgBody b)
        {
            b.flags &= ~MgBodyFlags.Respawned;
            if (b.stunTicks > 0 && --b.stunTicks == 0) b.flags &= ~(MgBodyFlags.Stunned | MgBodyFlags.Frozen);
            if (b.invulnTicks > 0 && --b.invulnTicks == 0) b.flags &= ~MgBodyFlags.Invulnerable;
            if (b.cooldownTicks > 0) b.cooldownTicks--;
            if (b.lockTicks > 0) b.lockTicks--;
            if (b.dashTicks > 0 && --b.dashTicks == 0) b.flags &= ~MgBodyFlags.Dashing;
        }

        /// <summary>Velocity approaches wish*maxSpeed at accel m/s² (decel when idle).</summary>
        public static void Steer(ref MgBody b, Vector2 wish, float maxSpeed, float accel, float idleDecel, float dt)
        {
            Vector2 target = Vector2.ClampMagnitude(wish, 1f) * maxSpeed;
            float rate = wish.sqrMagnitude > 0.0025f ? accel : idleDecel;
            b.vel = Vector2.MoveTowards(b.vel, target, rate * dt);
        }

        public static void Integrate(ref MgBody b, float dt) => b.pos += b.vel * dt;

        public static void Face(ref MgBody b, Vector2 dir, float turnDegPerSec, float dt)
        {
            if (dir.sqrMagnitude < 0.04f) return;
            float target = Mathf.Atan2(dir.x, dir.y) * Mathf.Rad2Deg;
            b.yaw = Mathf.MoveTowardsAngle(b.yaw, target, turnDegPerSec * dt);
        }

        public static void StartDash(ref MgBody b, Vector2 dir, float speed, int ticks, int cooldown)
        {
            if (dir.sqrMagnitude < 0.01f) dir = b.Facing;
            b.vel = dir.normalized * speed;
            b.dashTicks = ticks;
            b.cooldownTicks = cooldown;
            b.flags |= MgBodyFlags.Dashing;
        }

        /// <summary>Disc-disc contact with impulse exchange. Returns closing speed (0 if no contact).</summary>
        public static float Collide(ref MgBody a, ref MgBody b, float restitution)
        {
            if (a.Has(MgBodyFlags.Fallen) || b.Has(MgBodyFlags.Fallen)) return 0f;
            Vector2 d = b.pos - a.pos;
            float r = a.radius + b.radius;
            float dist = d.magnitude;
            if (dist >= r || dist < 1e-5f) return 0f;
            Vector2 n = d / dist;
            float ma = Mathf.Max(0.01f, a.mass), mb = Mathf.Max(0.01f, b.mass);
            float overlap = r - dist;
            a.pos -= n * overlap * (mb / (ma + mb));
            b.pos += n * overlap * (ma / (ma + mb));
            float closing = Vector2.Dot(a.vel - b.vel, n);
            if (closing <= 0f) return 0f;
            float j = (1f + restitution) * closing / (1f / ma + 1f / mb);
            a.vel -= n * (j / ma);
            b.vel += n * (j / mb);
            return closing;
        }

        public static void ClampCircle(ref MgBody b, float radius)
        {
            float m = b.pos.magnitude;
            float lim = radius - b.radius;
            if (m <= lim || m < 1e-5f) return;
            Vector2 n = b.pos / m;
            b.pos = n * lim;
            float outward = Vector2.Dot(b.vel, n);
            if (outward > 0f) b.vel -= n * outward;
        }

        public static void ClampRect(ref MgBody b, Vector2 halfSize)
        {
            float hx = halfSize.x - b.radius, hz = halfSize.y - b.radius;
            if (b.pos.x < -hx) { b.pos.x = -hx; if (b.vel.x < 0) b.vel.x = 0; }
            if (b.pos.x > hx) { b.pos.x = hx; if (b.vel.x > 0) b.vel.x = 0; }
            if (b.pos.y < -hz) { b.pos.y = -hz; if (b.vel.y < 0) b.vel.y = 0; }
            if (b.pos.y > hz) { b.pos.y = hz; if (b.vel.y > 0) b.vel.y = 0; }
        }

        public static void PushOutCircle(ref MgBody b, Vector2 center, float radius, float bounce = 0f)
        {
            Vector2 d = b.pos - center;
            float r = radius + b.radius, m = d.magnitude;
            if (m >= r) return;
            Vector2 n = m < 1e-5f ? Vector2.up : d / m;
            b.pos = center + n * r;
            float into = Vector2.Dot(b.vel, n);
            if (into < 0f) b.vel -= n * into * (1f + bounce);
        }

        public static void PushOutRect(ref MgBody b, Rect rect)
        {
            float cx = Mathf.Clamp(b.pos.x, rect.xMin, rect.xMax);
            float cz = Mathf.Clamp(b.pos.y, rect.yMin, rect.yMax);
            Vector2 d = b.pos - new Vector2(cx, cz);
            float m = d.magnitude;
            if (m >= b.radius) return;
            Vector2 n;
            if (m < 1e-5f)
            {
                // Centre inside the box: push out along the shallowest axis.
                float l = b.pos.x - rect.xMin, r = rect.xMax - b.pos.x, dn = b.pos.y - rect.yMin, up = rect.yMax - b.pos.y;
                float min = Mathf.Min(Mathf.Min(l, r), Mathf.Min(dn, up));
                n = min == l ? Vector2.left : min == r ? Vector2.right : min == dn ? Vector2.down : Vector2.up;
                b.pos += n * (min + b.radius);
            }
            else
            {
                n = d / m;
                b.pos += n * (b.radius - m);
            }
            float into = Vector2.Dot(b.vel, n);
            if (into < 0f) b.vel -= n * into;
        }

        /// <summary>Closest distance from point p to segment ab.</summary>
        public static float SegmentDistance(Vector2 a, Vector2 b, Vector2 p)
        {
            Vector2 ab = b - a;
            float t = ab.sqrMagnitude < 1e-8f ? 0f : Mathf.Clamp01(Vector2.Dot(p - a, ab) / ab.sqrMagnitude);
            return Vector2.Distance(a + ab * t, p);
        }

        public static bool SegmentHitsRect(Vector2 a, Vector2 b, Rect r)
        {
            if (r.Contains(a) || r.Contains(b)) return true;
            // Sample — segments here are at most ~0.5 m per tick.
            for (int i = 1; i < 4; i++) if (r.Contains(Vector2.Lerp(a, b, i / 4f))) return true;
            return false;
        }

        public static Vector2 XZ(Vector3 v) => new Vector2(v.x, v.z);

        /// <summary>Pure-math 2D rotation (no engine calls, so rules stay testable headless).</summary>
        public static Vector2 Rotate(Vector2 v, float degrees)
        {
            float r = degrees * Mathf.Deg2Rad, c = Mathf.Cos(r), s = Mathf.Sin(r);
            return new Vector2(v.x * c - v.y * s, v.x * s + v.y * c);
        }
        public static Vector3 X0Z(Vector2 v, float y = 0f) => new Vector3(v.x, y, v.y);
    }
}
