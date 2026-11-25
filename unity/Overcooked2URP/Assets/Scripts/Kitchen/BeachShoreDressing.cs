using UnityEngine;

namespace Overcooked
{
    // Shore dressing for the beach stages: the finish layer that makes each
    // room read as a complete place without any prop models. Everything is
    // procedural primitives on the sand margins outside the deck, and every
    // scatter/rock/tuft position is checked against BeachPropSlots so prop
    // footprints stay empty for the model swap pass.
    //
    // Stage branches follow the customer reference pack (refs/spec):
    // - beach-06 is a raft on open water: the sand surround is flooded and
    //   rocky shores close the north/south edges.
    // - beach-13 is an indoor pool room: terracotta trim walls and a pool
    //   lane replace the open-beach dressing.
    // - beach-12 adds the central plank walkway from its reference layout.
    internal static class BeachShoreDressing
    {
        internal static void Build(Transform root, KitchenCourseSpec course)
        {
            var group = new GameObject("ShoreDressing");
            group.transform.SetParent(root, false);
            var g = group.transform;
            float hx = course.halfX, hz = course.halfZ;
            float w = hx * 2f, d = hz * 2f;
            var slots = BeachPropSlots.SlotsFor(course.courseId);
            int seed = Mathf.Abs(course.courseId.GetHashCode());

            if (course.courseId == "beach-06")
            {
                WaterSurround(g, w, d);
                RockShores(g, hx, hz, seed);
                return;
            }
            if (course.courseId == "beach-13")
            {
                PoolTrim(g, hx, hz, w, d);
                return;
            }

            WetSandAndSea(g, hx, hz, w);
            FoamScallops(g, hx, hz, w, seed);
            BoardwalkAndFence(g, hx, hz, w);
            Berms(g, hx, hz, w, d);
            CornerPosts(g, hx, hz);
            Scatter(g, hx, hz, slots, seed);
            Rocks(g, hx, hz, slots);
            GrassTufts(g, hx, hz, slots);
            if (course.courseId == "beach-12")
                BeachShape.Panel(g, "Banquet walkway", 0f, 0f, 1.15f, d, "#8A6238", 0.0095f);
        }

        // Darker wet-sand band along the waterline and a deep-sea extension so
        // the horizon is water, not void, past the first sea strip.
        private static void WetSandAndSea(Transform g, float hx, float hz, float w)
        {
            BeachShape.Panel(g, "Wet sand", 0f, hz + 1.11f, w + 3.2f, 0.38f, "#D9BC7E", 0.0035f);
            BeachShape.Panel(g, "Far sea", 0f, hz + 6.15f, w + 6f, 4.5f, "#1F7FA8", 0.0035f);
        }

        // Broken foam patches along the shoreline instead of one hard line.
        private static void FoamScallops(Transform g, float hx, float hz, float w, int seed)
        {
            for (int i = 0; i < 9; i++)
            {
                float jitter = Jitter(seed, i, 0.5f);
                float x = -w / 2f + (i + 0.5f) * (w / 9f) + jitter;
                float sx = 0.55f + 0.3f * Mathf.Abs(Jitter(seed, i + 40, 1f));
                BeachShape.Shape(g, "Foam patch", PrimitiveType.Sphere,
                    new Vector3(x, 0.004f, hz + 1.03f + Jitter(seed, i + 80, 0.08f)),
                    new Vector3(sx, 0.035f, 0.15f), "#EAFBFF");
            }
        }

        // Foreground boardwalk with a rope fence (posts + rope spans), echoing
        // the reference boardwalk; the centre gap stays open as the entrance.
        private static void BoardwalkAndFence(Transform g, float hx, float hz, float w)
        {
            BeachShape.Panel(g, "Boardwalk", 0f, -(hz + 1.31f), w + 3.2f, 0.58f, "#A9743F", 0.0045f);
            for (int i = -3; i <= 3; i++)
                BeachShape.Panel(g, "Boardwalk joint", i * (w / 7f), -(hz + 1.31f), 0.05f, 0.56f, "#8A6238", 0.0055f);

            float z = -(hz + 1.04f);
            float extent = hx + 1.2f;
            int posts = Mathf.Max(4, Mathf.RoundToInt((extent * 2f) / 1.85f));
            float prevX = 0f;
            bool hasPrev = false;
            for (int i = 0; i <= posts; i++)
            {
                float x = -extent + i * (extent * 2f / posts);
                if (Mathf.Abs(x) < 0.85f) { hasPrev = false; continue; }
                string color = i % 2 == 0 ? "#8FCBCE" : "#B79FD1";
                BeachShape.Shape(g, "Fence post", PrimitiveType.Cylinder,
                    new Vector3(x, 0.26f, z), new Vector3(0.075f, 0.26f, 0.075f), color);
                if (hasPrev)
                {
                    float mid = (prevX + x) / 2f, len = Mathf.Abs(x - prevX);
                    BeachShape.Block(g, "Fence rope", new Vector3(mid, 0.42f, z),
                        new Vector3(len, 0.04f, 0.04f), "#E8D9AE");
                }
                prevX = x;
                hasPrev = true;
            }
        }

        // Low sand berms close the diorama on the three land sides; the north
        // stays open to the sea.
        private static void Berms(Transform g, float hx, float hz, float w, float d)
        {
            BeachShape.Block(g, "South berm", new Vector3(0f, 0.10f, -(hz + 1.52f)),
                new Vector3(w + 3.6f, 0.20f, 0.55f), "#DEC48E");
            BeachShape.Block(g, "East berm", new Vector3(hx + 1.52f, 0.10f, 0f),
                new Vector3(0.55f, 0.20f, d + 3.6f), "#DEC48E");
            BeachShape.Block(g, "West berm", new Vector3(-(hx + 1.52f), 0.10f, 0f),
                new Vector3(0.55f, 0.20f, d + 3.6f), "#DEC48E");
        }

        private static void CornerPosts(Transform g, float hx, float hz)
        {
            for (int sx = -1; sx <= 1; sx += 2)
                for (int sz = -1; sz <= 1; sz += 2)
                    BeachShape.Shape(g, "Deck corner post", PrimitiveType.Cylinder,
                        new Vector3(sx * (hx + 0.12f), 0.188f, sz * (hz + 0.12f)),
                        new Vector3(0.10f, 0.18f, 0.10f), "#7A5230");
        }

        // Shells and pebbles scattered on the dry south band and the wet north
        // band; anything that would land inside a prop footprint is skipped.
        private static void Scatter(Transform g, float hx, float hz, BeachPropSlot[] slots, int seed)
        {
            string[] shellColors = { "#FFFFFF", "#F6C6D8", "#F2C14E" };
            for (int i = 0; i < 8; i++)
            {
                float x = -hx + 0.9f + i * ((hx * 2f - 1.8f) / 7f) + Jitter(seed, i + 120, 0.3f);
                float z = -(hz + 0.55f) + Jitter(seed, i + 140, 0.12f);
                if (!ClearOfSlots(slots, x, z, 0.30f)) continue;
                BeachShape.Shape(g, "Shell", PrimitiveType.Sphere,
                    new Vector3(x, 0.012f, z), new Vector3(0.11f, 0.03f, 0.09f), shellColors[i % 3]);
            }
            for (int i = 0; i < 4; i++)
            {
                float x = -hx + 1.4f + i * ((hx * 2f - 2.8f) / 3f) + Jitter(seed, i + 160, 0.3f);
                float z = hz + 1.12f + Jitter(seed, i + 180, 0.08f);
                if (!ClearOfSlots(slots, x, z, 0.30f)) continue;
                BeachShape.Shape(g, "Shell", PrimitiveType.Sphere,
                    new Vector3(x, 0.012f, z), new Vector3(0.10f, 0.03f, 0.08f), shellColors[(i + 1) % 3]);
            }
            BeachShape.Shape(g, "Starfish scatter", PrimitiveType.Sphere,
                new Vector3(hx - 1.3f, 0.012f, hz + 1.06f), new Vector3(0.22f, 0.04f, 0.22f), "#F08A3C");
        }

        private static void Rocks(Transform g, float hx, float hz, BeachPropSlot[] slots)
        {
            Rock(g, slots, hx + 1.28f, hz + 1.02f, 0.60f, 0.30f, "#9AA3A8");
            Rock(g, slots, -hx - 1.32f, -hz - 0.55f, 0.50f, 0.24f, "#8A9298");
            Rock(g, slots, hx - 0.70f, hz + 1.08f, 0.42f, 0.20f, "#9AA3A8");
        }

        private static void Rock(Transform g, BeachPropSlot[] slots, float x, float z, float sx, float sy, string color)
        {
            if (!ClearOfSlots(slots, x, z, Mathf.Max(sx, 0.45f) * 0.5f + 0.25f))
            {
                x += 0.7f;
                if (!ClearOfSlots(slots, x, z, 0.5f)) return;
            }
            BeachShape.Shape(g, "Rock", PrimitiveType.Sphere,
                new Vector3(x, sy * 0.32f, z), new Vector3(sx, sy, sx * 0.8f), color);
        }

        private static void GrassTufts(Transform g, float hx, float hz, BeachPropSlot[] slots)
        {
            Tuft(g, slots, -hx - 0.42f, hz - 0.15f);
            Tuft(g, slots, hx + 0.40f, -hz + 0.55f);
            Tuft(g, slots, -hx - 0.40f, -hz - 0.30f);
            Tuft(g, slots, hx + 0.45f, hz - 0.35f);
        }

        private static void Tuft(Transform g, BeachPropSlot[] slots, float x, float z)
        {
            if (!ClearOfSlots(slots, x, z, 0.45f)) return;
            for (int i = 0; i < 3; i++)
            {
                float a = i * 120f * Mathf.Deg2Rad;
                var blade = BeachShape.Shape(g, "Grass tuft", PrimitiveType.Sphere,
                    new Vector3(x + Mathf.Cos(a) * 0.07f, 0.15f, z + Mathf.Sin(a) * 0.07f),
                    new Vector3(0.09f, 0.34f, 0.09f), i % 2 == 0 ? "#58B368" : "#3E9B4F");
                blade.transform.localRotation = Quaternion.Euler(Mathf.Sin(a) * 12f, 0f, Mathf.Cos(a) * 12f);
            }
        }

        // beach-06: flood the surround so the deck reads as a raft, then close
        // the north/south edges with sandy rock clusters like the reference.
        private static void WaterSurround(Transform g, float w, float d)
        {
            BeachShape.Panel(g, "Raft water", 0f, 0f, w + 7.5f, d + 7.5f, "#2E9BC6", 0.0062f);
            BeachShape.Panel(g, "Far sea", 0f, 0f, w + 16f, d + 16f, "#1F7FA8", 0.0030f);
        }

        private static void RockShores(Transform g, float hx, float hz, int seed)
        {
            string[] colors = { "#A89F8D", "#978A72" };
            for (int side = -1; side <= 1; side += 2)
            {
                for (int i = 0; i < 6; i++)
                {
                    float x = -hx - 0.6f + i * ((hx * 2f + 1.2f) / 5f) + Jitter(seed, i + side * 20 + 200, 0.25f);
                    float sx = 0.6f + 0.5f * Mathf.Abs(Jitter(seed, i + side * 30 + 220, 1f));
                    float sy = 0.28f + 0.18f * Mathf.Abs(Jitter(seed, i + side * 40 + 240, 1f));
                    BeachShape.Shape(g, "Shore rock", PrimitiveType.Sphere,
                        new Vector3(x, sy * 0.30f, side * (hz + 1.15f) + Jitter(seed, i + 260, 0.15f)),
                        new Vector3(sx, sy, sx * 0.75f), colors[(i + (side > 0 ? 1 : 0)) % 2]);
                }
            }
        }

        // beach-13: terracotta trim walls around the deck and a pool lane on
        // the north margin, echoing the indoor-pool reference.
        private static void PoolTrim(Transform g, float hx, float hz, float w, float d)
        {
            BeachShape.Block(g, "Pool wall N", new Vector3(0f, 0.25f, hz + 0.30f),
                new Vector3(w + 0.78f, 0.50f, 0.18f), "#B5533C");
            BeachShape.Block(g, "Pool wall S", new Vector3(0f, 0.25f, -(hz + 0.30f)),
                new Vector3(w + 0.78f, 0.50f, 0.18f), "#B5533C");
            BeachShape.Block(g, "Pool wall E", new Vector3(hx + 0.30f, 0.25f, 0f),
                new Vector3(0.18f, 0.50f, d + 0.78f), "#B5533C");
            BeachShape.Block(g, "Pool wall W", new Vector3(-(hx + 0.30f), 0.25f, 0f),
                new Vector3(0.18f, 0.50f, d + 0.78f), "#B5533C");
            BeachShape.Block(g, "Pool wall cap N", new Vector3(0f, 0.52f, hz + 0.30f),
                new Vector3(w + 0.86f, 0.05f, 0.26f), "#D97B5F");
            BeachShape.Block(g, "Pool wall cap S", new Vector3(0f, 0.52f, -(hz + 0.30f)),
                new Vector3(w + 0.86f, 0.05f, 0.26f), "#D97B5F");
            BeachShape.Panel(g, "Pool lane", 0f, hz + 0.85f, w + 0.6f, 0.80f, "#35B6C9", 0.005f);
        }

        private static bool ClearOfSlots(BeachPropSlot[] slots, float x, float z, float extra)
        {
            foreach (var slot in slots)
            {
                float dx = slot.Position.x - x, dz = slot.Position.z - z;
                float min = slot.Radius + extra;
                if (dx * dx + dz * dz < min * min) return false;
            }
            return true;
        }

        // Deterministic per-stage jitter in [-range, +range].
        private static float Jitter(int seed, int i, float range)
        {
            int h = (seed * 31 + i * 7919) & 0xFFFF;
            return ((h / 65535f) * 2f - 1f) * range;
        }
    }
}
