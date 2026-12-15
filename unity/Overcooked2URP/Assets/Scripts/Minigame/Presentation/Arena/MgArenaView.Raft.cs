using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildRaft(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#1F4E5F");
            Floor(Oc2Palette.Hex("#3E6B3A"), 40f, -0.05f);
            // Glossy drifting teal water; its top (-0.005) sits just under the lily pads (top 0.01) so they never z-fight.
            var pond = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.035f, 0f), new Vector3(L.radius * 2f, 0.03f, L.radius * 2f), new Color(0.24f, 0.56f, 0.77f, 0.92f), 0.92f, 0f, 0.05f, "Pond");
            MgEnvironment.Water(pond, "#17707D", "#5FCBD0", new Vector2(3f, 3f), new Vector2(0.012f, 0.007f));
            int rockIdx = 0;
            foreach (var o in L.obstacles)
            {
                if (Art("MgPondRock", new Vector3(o.center.x, -0.05f, o.center.y), o.radius / 0.7f, rockIdx++ * 77f) == null)
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(o.center.x, 0.15f, o.center.y), new Vector3(o.radius * 2f, o.height, o.radius * 2f), Oc2Palette.Hex("#7C7F86"), 0.2f);
            }
            for (int i = 0; i < 10; i++)
            {
                float a = i * Mathf.PI * 0.2f;
                Vector3 p = new Vector3(Mathf.Cos(a) * (L.radius + 0.6f), 0f, Mathf.Sin(a) * (L.radius + 0.6f));
                if (Art("MgReeds", p, Jitter(i, 0.9f, 1.3f), i * 61f) == null)
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + Vector3.up * 0.15f, new Vector3(0.8f, 0.3f, 0.8f), Oc2Palette.Hex("#5E8F45"), 0.2f);
            }
            for (int i = 0; i < 8; i++)
            {
                float a = (i + 0.5f) * Mathf.PI * 0.25f;
                float r = L.radius * Jitter(i + 3, 0.72f, 0.9f);
                Art("MgLilyPad", new Vector3(Mathf.Cos(a) * r, 0.0f, Mathf.Sin(a) * r), Jitter(i + 9, 0.7f, 1.1f), i * 97f);
            }
            BuildRaftMeadow(L);
            BuildRaftMeadowDetails();
        }

        /// <summary>
        /// Pond-in-a-meadow set dressing, all outside the pond (radius 7). The camera
        /// (0, 13.5, -9.5) looks steeply down, so its view on the ground runs from
        /// z = -5.7 (x +-8.9) to z = 11.7 (x +-16): the far bank holds a boardwalk,
        /// bench and lemonade stall, orchard trees frame the four upper corners and
        /// the camera side (z &lt; 0) only gets low things (bushes, stones, pebbles).
        /// StageCraft props face local +z, so FacePond turns their front to the water.
        /// Fixed positions and Jitter only: identical on host and guest.
        /// </summary>
        private void BuildRaftMeadow(MgArenaLayout L)
        {
            const float G = -0.06f;   // top of the grass floor
            float R = L.radius;
            Color leaf = Oc2Palette.Hex("#4C8B3B");
            Color white = Oc2Palette.Hex("#FFF4E2"), yellow = Oc2Palette.Hex("#FFD34D");
            Color[] blooms = { Oc2Palette.Hex("#F48FB8"), Oc2Palette.Hex("#B79CF2"), Oc2Palette.Hex("#FF8B6A"), Oc2Palette.Hex("#FFD34D"), Oc2Palette.Hex("#FFF4E2") };
            Color stoneA = Oc2Palette.Hex("#B9B4A5"), stoneB = Oc2Palette.Hex("#A19C8D");

            float FacePond(float x, float z) => Mathf.Atan2(-x, -z) * Mathf.Rad2Deg;
            GameObject P(string name, float x, float z, float scale, float yaw) => Prop(name, new Vector3(x, G, z), scale, yaw);

            void Bush(float x, float z, int i)
            {
                float s = Jitter(700 + i, 0.85f, 1.15f);
                var c = new Vector3(x, 0f, z);
                MgVisuals.Prim(PrimitiveType.Sphere, _root, c + new Vector3(0f, 0.12f, 0f), new Vector3(0.85f * s, 0.42f, 0.85f * s), leaf, 0.25f, 0f, 0f, "FlowerBush");
                Color main = blooms[i % blooms.Length];
                float a0 = Jitter(710 + i, 0f, 120f);
                for (int k = 0; k < 3; k++)
                {
                    float a = (a0 + k * 120f) * Mathf.Deg2Rad;
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, c + new Vector3(Mathf.Cos(a) * 0.24f * s, 0.3f, Mathf.Sin(a) * 0.24f * s),
                        new Vector3(0.17f, 0.12f, 0.17f), main, 0.3f, 0f, 0.12f, "Blossom");
                }
                MgVisuals.Prim(PrimitiveType.Sphere, _root, c + new Vector3(0f, 0.34f, 0f), new Vector3(0.15f, 0.1f, 0.15f), i % 2 == 0 ? white : yellow, 0.3f, 0f, 0.12f, "Blossom");
            }

            void Stone(float x, float z, int i)
            {
                float s = Jitter(600 + i, 0.85f, 1.15f);
                var st = MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, -0.045f, z), new Vector3(0.66f * s, 0.12f, 0.52f * s), i % 2 == 0 ? stoneA : stoneB, 0.2f, 0f, 0f, "SteppingStone");
                st.transform.localRotation = Quaternion.Euler(0f, Jitter(620 + i, 0f, 180f), 0f);
            }

            void Worn(float x, float z, float sx, float sz, float yaw)
            {
                var w = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.075f, z), new Vector3(sx, 0.03f, sz), Oc2Palette.Hex("#86704F"), 0.1f, 0f, 0f, "WornGround");
                w.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                MgEnvironment.Surface(w, MgGround.Dirt, "#6E5A3E", "#9B8361", new Vector2(sx / 2.2f, sz / 2.2f), 0.1f);
            }

            // Shoreline: dry sand under the reed ring, then a darker wet band at the waterline.
            float bankR = R + 0.6f, wetR = R + 0.22f;
            var bank = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.065f, 0f), new Vector3(bankR * 2f, 0.03f, bankR * 2f), Oc2Palette.Hex("#BFAB7C"), 0.15f, 0f, 0f, "PondBank");
            MgEnvironment.Surface(bank, MgGround.Sand, "#A8956A", "#D6C391", new Vector2(8f, 8f), 0.12f);
            var wet = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.05f, 0f), new Vector3(wetR * 2f, 0.03f, wetR * 2f), Oc2Palette.Hex("#8A7853"), 0.4f, 0f, 0f, "PondWetEdge");
            MgEnvironment.Surface(wet, MgGround.Sand, "#76654A", "#9C8862", new Vector2(8f, 8f), 0.45f);

            // Far bank (top of the screen): boardwalk with a lantern, mooring posts, a path into the meadow.
            P("ReedBoardwalk", 0f, 8.15f, 1.25f, FacePond(0f, 8.15f));
            P("ArcadeLantern", -1.6f, 8.6f, 1.25f, 160f);
            Glow(new Vector3(-1.6f, 0.75f, 8.6f), Oc2Palette.Hex("#FFC46B"), 4.5f, 2.2f, 0.2f);
            P("MooringBay", -4.45f, 6.75f, 1f, FacePond(-4.45f, 6.75f));
            Stone(0.5f, 9.4f, 0);
            Stone(-0.15f, 10.25f, 1);
            Stone(0.45f, 11.1f, 2);
            Bush(-3.4f, 9.0f, 0);
            Bush(2.2f, 9.3f, 1);
            Bush(-5.6f, 8.9f, 2);
            // Bench with its lantern looking over the water, and a lemonade stall beside it.
            P("AlpineLanternBench", 3.9f, 7.75f, 1f, FacePond(3.9f, 7.75f));
            Glow(new Vector3(3.9f, 1.35f, 7.75f), Oc2Palette.Hex("#FFD08A"), 4f, 1.8f, 0.15f);
            P("CitrusPier", 6.6f, 8.0f, 1.05f, FacePond(6.6f, 8.0f));
            Glow(new Vector3(6.1f, 1.4f, 7.4f), Oc2Palette.Hex("#FFB46A"), 3.5f, 1.6f, 0.12f);

            // Right bank: picnic under the orchard trees, a reedy rock shelf at the waterline.
            P("OrchardTree", 10.4f, 6.0f, 1.85f, 70f);
            P("OrchardTree", 10.5f, 1.6f, 1.6f, 200f);
            Worn(9.4f, 4.6f, 2.6f, 2.0f, 300f);
            P("TerraceDiningSet", 9.4f, 4.6f, 1f, 300f);
            P("QuarryEscarpment", 8.7f, 0.5f, 0.85f, 220f);
            P("ReedBank", 7.85f, 2.1f, 1f, 10f);
            // Camera side, low only: a stepping-stone trail, flowers, a glowing toadstool, a pebble.
            Stone(7.95f, -3.3f, 3);
            Stone(8.7f, -2.3f, 4);
            Stone(9.25f, -1.2f, 5);
            Bush(8.6f, -4.2f, 3);
            Bush(10.3f, -0.2f, 4);
            P("LagoonFungi", 9.75f, -2.6f, 0.32f, 25f);
            Glow(new Vector3(9.75f, 0.45f, -2.6f), Oc2Palette.Hex("#FF9AD5"), 2.5f, 1.2f);
            Art("MgPondRock", new Vector3(7.3f, -0.05f, -5.1f), 0.35f, 140f);

            // Left bank: an orchard grove with a fruit cart and magic mushrooms, rocks and reeds at the water.
            P("OrchardTree", -10.3f, 6.2f, 1.95f, 20f);
            P("OrchardTree", -10.4f, 2.0f, 1.7f, 140f);
            Worn(-7.9f, 7.6f, 2.3f, 1.6f, FacePond(-7.9f, 7.6f));
            P("OrchardCart", -7.9f, 7.6f, 1f, FacePond(-7.9f, 7.6f));
            P("LagoonFungi", -8.7f, 4.1f, 0.55f, 40f);
            Glow(new Vector3(-8.7f, 0.7f, 4.1f), Oc2Palette.Hex("#7FE3FF"), 3f, 1.5f);
            P("TidalOutcrop", -8.9f, 0.3f, 0.85f, 30f);
            P("ReedBank", -7.85f, 1.9f, 1f, 70f);
            // Camera side, low only: stones hugging the shore, flowers, a pebble.
            Art("MgPondRock", new Vector3(-9.4f, -0.05f, -0.2f), 0.4f, 75f);
            for (int i = 0; i < 5; i++)
            {
                float a = (220f - i * 8f) * Mathf.Deg2Rad;
                Stone(Mathf.Cos(a) * 8.6f, Mathf.Sin(a) * 8.6f, 6 + i);
            }
            Bush(-9.0f, -3.9f, 5);
            Bush(-10.2f, -1.6f, 6);
        }

        /// <summary>
        /// Second dressing layer around the pond, still all outside the bank (r &gt; 8):
        /// a split-rail fence and a worn trail along the top edge of the view (z 8.5-12),
        /// a fallen log with toadstools and a glowing mushroom in the near-left corner,
        /// a duck family waddling to a puddle in the near-right corner, a lantern by the
        /// picnic terrace and wildflower patches. Camera-side pieces stay under 0.55 m.
        /// Fixed positions and Jitter only: identical on host and guest.
        /// </summary>
        private void BuildRaftMeadowDetails()
        {
            const float G = -0.06f;   // top of the grass floor
            Color postC = Oc2Palette.Hex("#8A6845"), railC = Oc2Palette.Hex("#A8845A");
            Color bark = Oc2Palette.Hex("#7A5636"), heart = Oc2Palette.Hex("#D9B886"), moss = Oc2Palette.Hex("#5E9B3E");
            Color stem = Oc2Palette.Hex("#F3E9D2"), cap = Oc2Palette.Hex("#E2513D");
            Color duckWhite = Oc2Palette.Hex("#F6F2E6"), duckling = Oc2Palette.Hex("#FFD84A"), beak = Oc2Palette.Hex("#F28C28");
            Color leaves = Oc2Palette.Hex("#4F8F3C");
            Color pink = Oc2Palette.Hex("#F48FB8"), lilac = Oc2Palette.Hex("#B79CF2"), coral = Oc2Palette.Hex("#FF8B6A");
            Color yellow = Oc2Palette.Hex("#FFD34D"), white = Oc2Palette.Hex("#FFF4E2");

            float Toward(float x, float z, float tx, float tz) => Mathf.Atan2(tx - x, tz - z) * Mathf.Rad2Deg;

            // Split-rail fence: jittered posts joined by two slightly sagging rails per span.
            void Fence(float x0, float x1, int posts, float z, int seed)
            {
                Vector3 prev = Vector3.zero;
                for (int i = 0; i < posts; i++)
                {
                    float h = Jitter(seed + i, 0.72f, 0.84f);
                    var p = new Vector3(Mathf.Lerp(x0, x1, i / (posts - 1f)), G, z + Jitter(seed + 10 + i, -0.08f, 0.08f));
                    var post = MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + new Vector3(0f, h * 0.5f, 0f), new Vector3(0.11f, h * 0.5f, 0.11f), postC, 0.15f, 0f, 0f, "FencePost");
                    post.transform.localRotation = Quaternion.Euler(Jitter(seed + 20 + i, -4f, 4f), 0f, Jitter(seed + 30 + i, -4f, 4f));
                    if (i > 0)
                    {
                        Vector3 d = p - prev;
                        float yaw = Mathf.Atan2(-d.z, d.x) * Mathf.Rad2Deg;
                        for (int k = 0; k < 2; k++)
                        {
                            float y = (k == 0 ? 0.3f : 0.58f) + Jitter(seed + 40 + i * 2 + k, -0.03f, 0.03f);
                            var rail = MgVisuals.Prim(PrimitiveType.Cube, _root, (p + prev) * 0.5f + new Vector3(0f, y, 0f), new Vector3(d.magnitude + 0.12f, 0.06f, 0.07f), railC, 0.15f, 0f, 0f, "FenceRail");
                            rail.transform.localRotation = Quaternion.Euler(0f, yaw, Jitter(seed + 60 + i * 2 + k, -2f, 2f));
                        }
                    }
                    prev = p;
                }
            }

            void Toadstool(Transform parent, Vector3 at, float s)
            {
                MgVisuals.Prim(PrimitiveType.Cylinder, parent, at + new Vector3(0f, 0.06f * s, 0f), new Vector3(0.05f * s, 0.06f * s, 0.05f * s), stem, 0.3f, 0f, 0f, "ToadstoolStem");
                MgVisuals.Prim(PrimitiveType.Sphere, parent, at + new Vector3(0f, 0.13f * s, 0f), new Vector3(0.17f * s, 0.09f * s, 0.17f * s), cap, 0.45f, 0f, 0.05f, "ToadstoolCap");
            }

            // Local +z is the duck's forward: body, head and beak.
            void Duck(float x, float z, float yaw, bool chick)
            {
                float s = chick ? 0.55f : 1f;
                Color body = chick ? duckling : duckWhite;
                var d = new GameObject(chick ? "Duckling" : "Duck").transform;
                d.SetParent(_root, false);
                d.localPosition = new Vector3(x, G, z);
                d.localRotation = Quaternion.Euler(0f, yaw, 0f);
                MgVisuals.Prim(PrimitiveType.Sphere, d, new Vector3(0f, 0.1f, -0.02f) * s, new Vector3(0.26f, 0.19f, 0.38f) * s, body, 0.35f, 0f, 0f, "DuckBody");
                MgVisuals.Prim(PrimitiveType.Sphere, d, new Vector3(0f, 0.25f, 0.14f) * s, Vector3.one * (0.16f * s), body, 0.35f, 0f, 0f, "DuckHead");
                MgVisuals.Prim(PrimitiveType.Cube, d, new Vector3(0f, 0.235f, 0.25f) * s, new Vector3(0.07f, 0.03f, 0.09f) * s, beak, 0.3f, 0f, 0f, "DuckBeak");
            }

            // A low leafy mound dotted with five blooms.
            void Wildflowers(float x, float z, float rad, int seed, Color a, Color b)
            {
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, G, z), new Vector3(rad * 2f, 0.1f, rad * 1.6f), leaves, 0.2f, 0f, 0f, "FlowerLeaves");
                for (int k = 0; k < 5; k++)
                {
                    float ang = (k * 72f + Jitter(seed + k, -20f, 20f)) * Mathf.Deg2Rad;
                    float dist = rad * Jitter(seed + 10 + k, 0.2f, 0.7f);
                    var at = new Vector3(x + Mathf.Cos(ang) * dist, G + Jitter(seed + 20 + k, 0.06f, 0.09f), z + Mathf.Sin(ang) * dist * 0.8f);
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, at, new Vector3(0.14f, 0.08f, 0.14f), k % 2 == 0 ? a : b, 0.3f, 0f, 0.12f, "Wildflower");
                }
            }

            // Top edge of the view: a trail from the boardwalk through a gap in the meadow fence.
            var trail = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0.2f, -0.076f, 10.2f), new Vector3(1.1f, 0.03f, 3.4f), Oc2Palette.Hex("#86704F"), 0.1f, 0f, 0f, "MeadowTrail");
            trail.transform.localRotation = Quaternion.Euler(0f, 4f, 0f);
            MgEnvironment.Surface(trail, MgGround.Dirt, "#6E5A3E", "#9B8361", new Vector2(0.5f, 1.5f), 0.1f);
            Fence(-7.0f, -1.2f, 5, 10.35f, 820);
            Fence(1.6f, 4.5f, 3, 10.35f, 1100);
            Wildflowers(-6.3f, 10.05f, 0.45f, 900, coral, yellow);
            Wildflowers(1.9f, 10.15f, 0.4f, 930, pink, white);

            // Near-left corner, low only: a mossy fallen log with toadstools, a glowing mushroom, flowers.
            var log = new GameObject("FallenLog").transform;
            log.SetParent(_root, false);
            log.localPosition = new Vector3(-8.05f, G + 0.15f, -5.3f);
            log.localRotation = Quaternion.Euler(0f, 15f, 0f);
            MgVisuals.Prim(PrimitiveType.Cylinder, log, Vector3.zero, new Vector3(0.34f, 0.65f, 0.34f), bark, 0.15f, 0f, 0f, "LogBark").transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            for (int k = -1; k <= 1; k += 2)
                MgVisuals.Prim(PrimitiveType.Cylinder, log, new Vector3(k * 0.652f, 0f, 0f), new Vector3(0.29f, 0.006f, 0.29f), heart, 0.2f, 0f, 0f, "LogEnd").transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            MgVisuals.Prim(PrimitiveType.Sphere, log, new Vector3(0.12f, 0.155f, 0.02f), new Vector3(0.55f, 0.08f, 0.24f), moss, 0.2f, 0f, 0f, "LogMoss");
            Toadstool(log, new Vector3(-0.38f, 0.15f, 0.04f), 0.8f);
            Toadstool(_root, new Vector3(-8.85f, G, -4.9f), 1.25f);
            Toadstool(_root, new Vector3(-8.5f, G, -4.75f), 0.9f);
            Toadstool(_root, new Vector3(-7.25f, G, -5.2f), 1.05f);
            Prop("LagoonFungi", new Vector3(-8.9f, G, -2.95f), 0.3f, 30f);
            Glow(new Vector3(-8.9f, 0.45f, -2.95f), Oc2Palette.Hex("#B79CFF"), 2.6f, 1.3f);
            Wildflowers(-9.45f, -1.05f, 0.4f, 960, pink, white);

            // Near-right corner, low only: a muddy puddle with a lily pad and a reed tuft, ducks heading for it.
            var rim = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(8.35f, -0.058f, -5.35f), new Vector3(1.55f, 0.012f, 1.08f), Oc2Palette.Hex("#6E5A3E"), 0.3f, 0f, 0f, "PuddleRim");
            rim.transform.localRotation = Quaternion.Euler(0f, 20f, 0f);
            MgEnvironment.Surface(rim, MgGround.Dirt, "#5A4630", "#7E6A4C", new Vector2(1f, 0.7f), 0.35f);
            var puddle = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(8.35f, -0.052f, -5.35f), new Vector3(1.3f, 0.015f, 0.85f), new Color(0.24f, 0.56f, 0.77f), 0.9f, 0f, 0f, "Puddle");
            puddle.transform.localRotation = Quaternion.Euler(0f, 20f, 0f);
            MgEnvironment.Water(puddle, "#1E7A84", "#6FD0CF", new Vector2(1.2f, 0.8f), new Vector2(0.008f, 0.005f));
            Art("MgLilyPad", new Vector3(8.55f, -0.036f, -5.42f), 0.34f, 75f);
            Art("MgReeds", new Vector3(8.95f, G, -5.0f), 0.4f, 40f);
            Duck(7.85f, -4.75f, Toward(7.85f, -4.75f, 8.35f, -5.35f), false);
            Duck(7.72f, -4.3f, Toward(7.72f, -4.3f, 7.85f, -4.75f), true);
            Duck(7.62f, -3.95f, Toward(7.62f, -3.95f, 7.72f, -4.3f), true);
            Duck(7.95f, -3.9f, Toward(7.95f, -3.9f, 7.72f, -4.3f), true);
            Wildflowers(9.2f, -3.55f, 0.4f, 990, lilac, yellow);

            // Right bank: a lantern beside the picnic terrace, its warm pool on the grass.
            Prop("ArcadeLantern", new Vector3(10.8f, G, 3.35f), 1.15f, Toward(10.8f, 3.35f, 0f, 0f));
            Glow(new Vector3(10.8f, 0.7f, 3.35f), Oc2Palette.Hex("#FFC46B"), 4f, 1.8f, 0.18f);
        }

        private static void CreateRaft(Transform t, MgEntityView e)
        {
            if (Child("MgGoldenFish", t, Vector3.zero) == null)
            {
                MgVisuals.Prim(PrimitiveType.Capsule, t, Vector3.zero, new Vector3(0.28f, 0.42f, 0.28f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f, "MgGoldenFish").transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0f, -0.45f), new Vector3(0.05f, 0.3f, 0.2f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f).name = "Tail";
            }
            MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.3f, 0f), new Vector3(0.9f, 0.004f, 0.9f), new Color(1f, 0.86f, 0.3f, 0.45f), 0.2f, 0f, 1.2f, "FishGlow");
        }

        private static void UpdateRaft(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            if (e.owner >= 0) t.position += Vector3.up * 1.0f;   // held overhead
            else t.position += Vector3.up * (0.12f + Mathf.Sin(Time.time * 3f + e.id) * 0.06f);
            t.Rotate(0f, (e.owner >= 0 ? 40f : 120f) * dt, 0f);
            var fishGlow = t.Find("FishGlow");
            if (fishGlow != null) fishGlow.gameObject.SetActive(e.owner < 0);
        }
    }
}
