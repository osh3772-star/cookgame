using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildCrane(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#9FC3D9");
            Floor(Oc2Palette.Hex("#C8B89A"), 40f, 0f);
            // Gantry in glossy enamel over steel (was a flat half-metal plastic).
            for (int sx = -1; sx <= 1; sx += 2)
            {
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * (MarketCraneGame.HalfX + 0.3f), 3.9f, 0f), new Vector3(0.25f, 0.25f, MarketCraneGame.HalfZ * 2f + 0.8f), Oc2Palette.Hex(CraneEnamel), CraneEnamelSmooth, CraneEnamelMetal);
                for (int sz = -1; sz <= 1; sz += 2)
                    MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * (MarketCraneGame.HalfX + 0.3f), 1.95f, sz * (MarketCraneGame.HalfZ + 0.3f)), new Vector3(0.25f, 3.9f, 0.25f), Oc2Palette.Hex(CraneEnamel), CraneEnamelSmooth, CraneEnamelMetal);
            }
            BuildCraneGantryTrim();
            for (int s = 0; s < 2; s++)
            {
                Vector2 bp = MarketCraneGame.Bins[s];
                if (Art("MgBasket", new Vector3(bp.x, 0f, bp.y), MarketCraneGame.BinRadius * 0.93f, 0f, MgVisuals.SlotColors[s]) == null)
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(bp.x, 0.35f, bp.y), new Vector3(MarketCraneGame.BinRadius * 2f, 0.35f, MarketCraneGame.BinRadius * 2f), MgVisuals.SlotColors[s], 0.3f, 0f, 0.2f, $"Bin_P{s + 1}");
            }
            var stage = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.01f, 0f), new Vector3(7.4f, 0.02f, 7.4f), Oc2Palette.Hex("#B5A487"), 0.2f);
            MgEnvironment.Surface(stage, MgGround.Planks, "#9A7A52", "#C9A878", new Vector2(1.5f, 1.5f), 0.3f);
            for (int k = 0; k < 4; k++)   // stacked stock behind the floor
                Art(k % 2 == 0 ? "MgProduceCrate" : "MgCrateHeavy", new Vector3(-3f + k * 2f, 0.3f, MarketCraneGame.HalfZ + 1.4f), 1.1f, k * 23f);
            BuildCraneMarket();
        }

        private const string CraneEnamel = "#E8A93A";
        private const float CraneEnamelSmooth = 0.72f, CraneEnamelMetal = 0.2f;

        /// <summary>
        /// Gantry detail: steel foot plates, three black hazard bands at the foot of
        /// each column, steel corner caps, 45-degree knee braces and a dark trolley
        /// rail along each top beam. Everything sits on the gantry lines (|x| = 6.5),
        /// outside the trolley range, so it never covers the yard.
        /// </summary>
        private void BuildCraneGantryTrim()
        {
            Color enamel = Oc2Palette.Hex(CraneEnamel), steel = Oc2Palette.Hex("#454A53"), hazard = Oc2Palette.Hex("#24262B");
            float gx = MarketCraneGame.HalfX + 0.3f, gz = MarketCraneGame.HalfZ + 0.3f;
            for (int sx = -1; sx <= 1; sx += 2)
            {
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * gx, 4.045f, 0f), new Vector3(0.09f, 0.04f, gz * 2f + 0.2f), steel, 0.55f, 0.7f, 0f, "GantryRail");
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    var foot = new Vector3(sx * gx, 0f, sz * gz);
                    MgVisuals.Prim(PrimitiveType.Cube, _root, foot + new Vector3(0f, 0.035f, 0f), new Vector3(0.56f, 0.07f, 0.56f), steel, 0.45f, 0.6f, 0f, "GantryFoot");
                    for (int b = 0; b < 3; b++)
                        MgVisuals.Prim(PrimitiveType.Cube, _root, foot + new Vector3(0f, 0.32f + b * 0.32f, 0f), new Vector3(0.262f, 0.16f, 0.262f), hazard, 0.55f, 0.1f, 0f, "HazardBand");
                    MgVisuals.Prim(PrimitiveType.Cube, _root, foot + new Vector3(0f, 3.9f, 0f), new Vector3(0.34f, 0.36f, 0.34f), steel, 0.5f, 0.6f, 0f, "GantryCap");
                    var brace = MgVisuals.Prim(PrimitiveType.Cube, _root, foot + new Vector3(0f, 3.48f, -sz * 0.32f), new Vector3(0.11f, 0.11f, 0.95f), enamel, CraneEnamelSmooth, CraneEnamelMetal, 0f, "GantryBrace");
                    brace.transform.localRotation = Quaternion.Euler(sz * 45f, 0f, 0f);
                }
            }
        }

        /// <summary>
        /// Open-air market around the crane yard. The camera (0, 14, -9.5) looks
        /// steeply down: on the ground its view runs from z = -5.6 (x +-9.2) to
        /// z = 12.4 (x +-16.6), and the trolleys ride at 3.6 m inside x +-6.2,
        /// z +-4.4. A paved street with two food stalls, parasol stands, the crate
        /// depot, pennant towers and a string of lights lines the far side
        /// (z > 6.3); a lemonade stall with a fruit cart (left) and a grill stall
        /// with a dining table and shop counter (right) stand at |x| > 7.3, where
        /// nothing can come between the camera and the yard; the camera side
        /// (z &lt; -4.8) only gets low crates, sacks, a puddle and a drain cover.
        /// StageCraft props face local +z. Fixed positions and Jitter only:
        /// identical on host and guest. 37 props, 8 lights.
        /// </summary>
        private void BuildCraneMarket()
        {
            const float SW = 0.11f;   // top of the far pavement
            GameObject P(string name, float x, float y, float z, float s, float yaw) => Prop(name, new Vector3(x, y, z), s, yaw);
            // Pier huts: the deck is the pivot and the posts reach 0.8 m below it; sink them so the deck sits at a stall height.
            void Stall(string name, float x, float y, float z, float s, float yaw) => P(name, x, y + 0.55f * s, z, s, yaw);
            // Crates are centred on their pivot; returns the top so they can be stacked.
            float Crate(bool heavy, float x, float y, float z, float s, float yaw)
            {
                float h = (heavy ? 0.65f : 0.42f) * s;
                Art(heavy ? "MgCrateHeavy" : "MgProduceCrate", new Vector3(x, y + h * 0.5f, z), s, yaw);
                return y + h;
            }
            Color warm = Oc2Palette.Hex("#FFC46B"), iron = Oc2Palette.Hex("#30343A");

            // Ground: sandstone pavement with a pale kerb under the far street, painted bay lines around the gantry.
            var street = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.05f, 9.7f), new Vector3(34f, 0.12f, 6.6f), Oc2Palette.Hex("#C9B593"), 0.25f, 0f, 0f, "MarketPavement");
            MgEnvironment.Surface(street, MgGround.Tiles, "#A88A66", "#E2CBA4", new Vector2(34f / 3.2f, 6.6f / 3.2f), 0.25f);
            var kerb = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.07f, 6.48f), new Vector3(34f, 0.16f, 0.26f), Oc2Palette.Hex("#D9D0BF"), 0.3f, 0f, 0f, "MarketKerb");
            MgEnvironment.Surface(kerb, MgGround.Tiles, "#B9AE9A", "#E6DDCB", new Vector2(8.5f, 0.25f), 0.3f);
            Color bayPaint = Oc2Palette.Hex("#E9B847");
            float lx = MarketCraneGame.HalfX + 0.7f, lz = MarketCraneGame.HalfZ + 0.7f;
            for (int s = -1; s <= 1; s += 2)
            {
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * lx, 0f, 0f), new Vector3(0.12f, 0.012f, lz * 2f + 0.12f), bayPaint, 0.3f, 0f, 0f, "BayLine");
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0f, s * lz), new Vector3(lx * 2f - 0.12f, 0.012f, 0.12f), bayPaint, 0.3f, 0f, 0f, "BayLine");
            }
            void Puddle(float x, float z, float sx, float sz, float yaw)
            {
                var p = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.004f, z), new Vector3(sx, 0.006f, sz), Oc2Palette.Hex("#7C8A93"), 0.9f, 0f, 0f, "Puddle");
                p.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                MgEnvironment.Water(p, "#5F707B", "#A7B9C4", new Vector2(sx / 2.2f, sz / 2.2f), new Vector2(0.004f, 0.003f));
            }
            Puddle(-4.8f, -5.5f, 1.6f, 0.6f, 6f);
            Puddle(10.9f, 4.6f, 1.4f, 0.8f, 25f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-2.7f, -0.002f, -5.4f), new Vector3(0.78f, 0.006f, 0.78f), Oc2Palette.Hex("#3E434A"), 0.45f, 0.5f, 0f, "DrainCover");

            // Far street, left to right: pennant tower, bakery, parasol stand, crate depot with the winch, parasol stand, burger stall, pennant tower.
            P("PennantTower", -11.7f, SW + 0.31f, 7.1f, 1.3f, 20f);
            Stall("BoardwalkBakery", -8.3f, SW, 7.4f, 1.15f, 167f);
            Glow(new Vector3(-8.1f, 1.8f, 6.7f), Oc2Palette.Hex("#FFB664"), 4f, 2f, 0.1f);
            Art("MgParasolOpen", new Vector3(-4.7f, SW, 7.75f), 1.7f, 20f, Oc2Palette.Hex("#E9A23B"));
            Crate(false, -5.15f, SW, 6.9f, 1.05f, 10f);
            Crate(false, -4.55f, SW, 6.85f, 1.05f, -8f);
            Crate(true, -4.0f, SW, 7.3f, 0.8f, 30f);
            P("CableWindlass", 0f, SW, 7.9f, 1.25f, 180f);
            float pile = Crate(true, -1.95f, SW, 7.6f, 1f, 12f);
            Crate(true, -1.45f, SW, 7.0f, 0.9f, -20f);
            Crate(false, -1.95f, pile, 7.6f, 1f, 40f);
            P("ParcelSled", 2.25f, SW - 0.07f, 7.45f, 1f, 160f);
            Art("MgParasolOpen", new Vector3(4.8f, SW, 7.75f), 1.7f, -15f, Oc2Palette.Hex("#3DAE5A"));
            Crate(false, 4.4f, SW, 6.9f, 1.05f, 4f);
            Crate(false, 5.0f, SW, 6.8f, 1.05f, -14f);
            Crate(true, 5.65f, SW, 7.35f, 0.8f, -25f);
            Stall("BoardwalkBurger", 8.4f, SW, 7.55f, 1.15f, 197f);
            Glow(new Vector3(8.2f, 1.8f, 6.9f), Oc2Palette.Hex("#FFB664"), 4f, 2f, 0.1f);
            P("PennantTower", 11.8f, SW + 0.31f, 6.9f, 1.3f, -24f);

            // String lights between two iron lamp posts on the kerb, sagging over the depot. The posts stand
            // at |x| = 6 so on screen they clear the far gantry columns instead of doubling them.
            const float PostX = 6f, PostZ = 6.5f, PostTop = 3.1f, RopeY = 2.95f, Sag = 0.6f;
            for (int s = -1; s <= 1; s += 2)
            {
                float h = PostTop - 0.15f;
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(s * PostX, 0.15f + h * 0.5f, PostZ), new Vector3(0.1f, h * 0.5f, 0.1f), iron, 0.5f, 0.6f, 0f, "LampPost");
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * PostX, PostTop + 0.12f, PostZ), new Vector3(0.2f, 0.24f, 0.2f), Oc2Palette.Hex("#FFE2A0"), 0.4f, 0f, 1.4f, "LampHead");
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * PostX, PostTop + 0.27f, PostZ), new Vector3(0.28f, 0.06f, 0.28f), iron, 0.5f, 0.6f, 0f, "LampCap");
            }
            Vector3 Rope(float t)
            {
                float x = Mathf.Lerp(-PostX, PostX, t), u = x / PostX;
                return new Vector3(x, RopeY - Sag * (1f - u * u), PostZ);
            }
            const int Segments = 10;
            for (int i = 0; i < Segments; i++)
            {
                Vector3 a = Rope(i / (float)Segments), b = Rope((i + 1) / (float)Segments);
                var seg = MgVisuals.Prim(PrimitiveType.Cube, _root, (a + b) * 0.5f, new Vector3(0.035f, 0.035f, Vector3.Distance(a, b) + 0.02f), iron, 0.3f, 0f, 0f, "LightRope");
                seg.transform.localRotation = Quaternion.LookRotation(b - a);
            }
            Color[] bulbs = { Oc2Palette.Hex("#FFE6A8"), Oc2Palette.Hex("#FFB65C"), Oc2Palette.Hex("#FF8C5A") };
            for (int i = 1; i < Segments; i++)
                MgVisuals.Prim(PrimitiveType.Sphere, _root, Rope(i / (float)Segments) + new Vector3(0f, -0.1f, 0f), new Vector3(0.17f, 0.2f, 0.17f), bulbs[i % bulbs.Length], 0.5f, 0f, 1.6f, "LightBulb");
            for (int i = 1; i <= 3; i++)
                Glow(Rope(i * 0.25f) + new Vector3(0f, -0.25f, 0f), warm, 3.4f, 1.4f);

            // Left side: lemonade stall facing the yard, a fruit cart with spilled fruit, crates, a planter by the street.
            Stall("CitrusPier", -10.1f, 0f, 2.0f, 1.1f, 90f);
            Glow(new Vector3(-9.4f, 1.6f, 2.0f), Oc2Palette.Hex("#FFD27A"), 4f, 1.8f, 0.08f);
            P("OrchardCart", -8.5f, 0f, -1.2f, 1.05f, 75f);
            Color[] fruit = { Oc2Palette.Hex("#D8432F"), Oc2Palette.Hex("#F39A2B"), Oc2Palette.Hex("#F2D04B"), Oc2Palette.Hex("#8CC63F") };
            for (int i = 0; i < 5; i++)
            {
                float r = Jitter(8120 + i, 0.15f, 0.19f);
                var at = new Vector3(-7.45f + Jitter(8100 + i, -0.3f, 0.25f), r * 0.45f, -1.2f + Jitter(8110 + i, -0.8f, 0.8f));
                MgVisuals.Prim(PrimitiveType.Sphere, _root, at, Vector3.one * r, fruit[i % fruit.Length], 0.55f, 0f, 0f, "SpilledFruit");
            }
            float stackL = Crate(true, -8.7f, 0f, -3.4f, 1f, 15f);
            Crate(true, -8.0f, 0f, -3.95f, 0.9f, -10f);
            Crate(false, -8.7f, stackL, -3.4f, 1f, 70f);
            P("StoneKitchenUrn", -7.7f, 0f, 5.3f, 0.85f, 0f);

            // Right side: grill stall, a dining table for customers, a shop counter with a display window, soup pot and lantern.
            Stall("EmberPier", 10.1f, 0f, 1.3f, 1.1f, -90f);
            Glow(new Vector3(9.4f, 1.4f, 1.3f), Oc2Palette.Hex("#FF8A3D"), 4.5f, 2.6f, 0.25f);
            P("TerraceDiningSet", 8.2f, 0f, -1.7f, 1f, 8f);
            const float Counter = 0.742f;   // GalleyBench top
            P("GalleyBench", 8.9f, 0f, 4.3f, 1f, -90f);
            P("MarketDisplayWindow", 8.9f, Counter, 4.3f, 1f, -90f);
            P("GalleyBench", 8.9f, 0f, 3.32f, 1f, -90f);
            P("ArcadeLantern", 8.95f, Counter, 3.05f, 0.85f, -110f);
            P("CopperStockpot", 8.8f, Counter, 3.6f, 1f, 30f);
            Glow(new Vector3(8.85f, 1.25f, 3.05f), warm, 3f, 1.5f, 0.15f);
            float stackR = Crate(false, 8.3f, 0f, -3.7f, 1.05f, 20f);
            Crate(false, 8.85f, 0f, -3.95f, 1.05f, -5f);
            Crate(false, 8.55f, stackR, -3.8f, 1.05f, 85f);
            Crate(true, 9.45f, 0f, -3.3f, 0.9f, 30f);
            P("StoneKitchenUrn", 7.7f, 0f, 5.3f, 0.85f, 0f);

            // Camera side, low only (under 0.5 m) and outside the bay lines: crates and grain sacks at the corners.
            Crate(false, -7.6f, 0f, -5.1f, 1.05f, 30f);
            Crate(false, -7.05f, 0f, -5.35f, 1.05f, -12f);
            Color burlap = Oc2Palette.Hex("#C9A36B"), tie = Oc2Palette.Hex("#8E6A3E");
            void Sack(float x, float z, float s, float yaw)
            {
                var sack = MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, 0.17f * s, z), new Vector3(0.55f, 0.4f, 0.45f) * s, burlap, 0.15f, 0f, 0f, "GrainSack");
                sack.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, 0.39f * s, z), new Vector3(0.17f, 0.12f, 0.17f) * s, tie, 0.15f, 0f, 0f, "SackTie");
            }
            Sack(7.3f, -5.15f, 1f, 20f);
            Sack(7.85f, -4.95f, 0.9f, -30f);
        }

        private static void CreateCrane(Transform t, MgEntityView e)
        {
            string art = e.kind == MarketCraneGame.KindGolden ? "MgCrateGold" : e.kind == MarketCraneGame.KindHeavy ? "MgCrateHeavy" : "MgProduceCrate";
            float size = e.kind == MarketCraneGame.KindGolden ? 1f : 0.95f;
            if (Child(art, t, Vector3.zero, size, (e.id * 47) % 4 * 90f) == null)
            {
                Color cc = e.kind == MarketCraneGame.KindGolden ? MgVisuals.Gold : e.kind == MarketCraneGame.KindHeavy ? Oc2Palette.Hex("#6E7681") : Oc2Palette.Hex("#B07A45");
                float sz = e.kind == MarketCraneGame.KindHeavy ? 0.62f : 0.5f;
                MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * sz, cc, 0.3f, e.kind == MarketCraneGame.KindHeavy ? 0.6f : 0f, e.kind == MarketCraneGame.KindGolden ? 1f : 0f);
            }
        }

        private static void UpdateCrane(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            if ((e.flags & 1) != 0) t.position += new Vector3(Mathf.Sin(Time.time * 40f) * 0.03f, 0f, 0f);   // slipping
        }
    }
}
