using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Story 4-1 "도심 스시 거리" static scenery (dusk city block): asphalt road with lane dashes, edge lines,
    /// zebra crosswalk, stop lines and a manhole running north-south through the middle; paved sidewalks with
    /// grout lines on both sides; a checker-tiled kitchen floor on the left; a service mat on the right; shop
    /// facades with glowing windows, awnings, paper lanterns and abstract neon (no lettering) along the north,
    /// west and east edges; cherry trees, a hydrant, bamboo and an outdoor dining corner (BistroStool + seated
    /// diners) north of the floor; low planters, cones and a cross street south of it.
    /// Everything stands outside the walkable floor or on station cells only as flat markings; the traffic
    /// lights, status bollards, curb glow and cars are built by <see cref="Story41Rig"/>.
    /// </summary>
    public sealed class Story41Environment : World4EnvironmentBase
    {
        private const string Asphalt = "#4A4B53";
        private const string AsphaltDark = "#42434A";
        private const string Paving = "#8B8992";
        private const string Grout = "#6E6C76";
        private const string CurbStone = "#B9B7BF";
        private const string PaintWhite = "#ECEAE2";
        private const string PaintYellow = "#E8B630";
        private const string BrickRed = "#6E2F2C";
        private const string NavyShop = "#2F3A5A";
        private const string Trim = "#2A2430";
        private const string DoorDark = "#221D29";

        private static readonly int EmissionId = Shader.PropertyToID("_EmissionColor");

        private readonly List<Material> _ownedMaterials = new List<Material>();
        private readonly List<Transform> _lanterns = new List<Transform>();
        private readonly List<Transform> _petals = new List<Transform>();
        private readonly List<Vector3> _petalHome = new List<Vector3>(); // x = home x, z = fall speed
        private readonly List<float> _petalZ = new List<float>();
        private Material _neonPink, _neonCyan, _windowGlow, _lanternGlow, _bulbGlow;
        private Color _pinkBase, _cyanBase;
        private float _clock;

        protected override void BuildStage()
        {
            SetLighting("#B3B8DD", "#C8A8AE", "#4A4453", "#5D5176", 30f, 78f,
                "#FFE0C0", 1.2f, new Vector3(54f, -30f, 0f), "#A9BDFF", 0.5f);

            float hx = Course != null ? Course.halfX : Story41Geometry.HalfX;
            float hz = Course != null ? Course.halfZ : Story41Geometry.HalfZ;

            CreateGlowMaterials();
            BuildGround(hz);
            BuildRoadMarkings(hz);
            BuildSidewalkPattern(hx, hz);
            BuildKitchenFloor();
            BuildNorthWestShop(hz);
            BuildNorthEastShop(hz);
            BuildEastShop(hx, hz);
            BuildWestShop(hx, hz);
            BuildSouthStreet(hz);
            BuildCherryTree("CherryTree_N1", new Vector3(-2.55f, 0f, hz + 0.95f), 1f);
            BuildCherryTree("CherryTree_N2", new Vector3(-2.35f, 0f, hz + 2.45f), 0.88f);
            BuildCherryTree("CherryTree_NE", new Vector3(8.3f, 0f, hz + 1.45f), 0.92f);
            BuildHydrant(new Vector3(-1.95f, 0f, hz + 1.0f));
            BuildBamboo(new Vector3(6.75f, 0f, hz + 1.45f));
            BuildDiningCorner(hz);
            BuildCones(hz);
            BuildPetals(hz);
            AddTicker(Tick);
        }

        // ------------------------------------------------------------------ ground

        private void BuildGround(float hz)
        {
            BoxTex("CityBase", 0f, -0.33f, 2f, 46f, 0.5f, 42f, "#34333A", "asphalt");
            // Main road (north-south) — runs well past both floor edges so the cars arrive/leave on asphalt.
            BoxTex("Road", 0f, -0.035f, 2f, Story41Geometry.RoadHalfWidth * 2f, 0.06f, 30f, Asphalt, "asphalt");
            // Cross street south of the floor.
            float southCurb = -hz - 0.85f;
            BoxTex("CrossStreet", 0f, -0.045f, southCurb - 2.4f, 34f, 0.06f, 4.8f, AsphaltDark, "asphalt");
            // Sidewalks (top at y = 0) from the south curb to the north backdrop.
            float sMin = southCurb, sMax = 11f;
            float sDepth = sMax - sMin, sCenter = (sMax + sMin) * 0.5f;
            float rh = Story41Geometry.RoadHalfWidth;
            BoxTex("SidewalkW", -(rh + 11f) * 0.5f, -0.03f, sCenter, 11f - rh, 0.06f, sDepth, Paving, "cobble");
            BoxTex("SidewalkE", (rh + 11f) * 0.5f, -0.03f, sCenter, 11f - rh, 0.06f, sDepth, Paving, "cobble");
            // Curb stones along the road and along the south cross street.
            Box("CurbW", -rh - 0.04f, 0.006f, sCenter, 0.08f, 0.024f, sDepth, CurbStone);
            Box("CurbE", rh + 0.04f, 0.006f, sCenter, 0.08f, 0.024f, sDepth, CurbStone);
            Box("CurbSouthW", -(rh + 11f) * 0.5f, 0.006f, southCurb, 11f - rh, 0.024f, 0.08f, CurbStone);
            Box("CurbSouthE", (rh + 11f) * 0.5f, 0.006f, southCurb, 11f - rh, 0.024f, 0.08f, CurbStone);
        }

        private void BuildRoadMarkings(float hz)
        {
            float rh = Story41Geometry.RoadHalfWidth;
            float cwMin = Story41Geometry.CrosswalkMinZ, cwMax = Story41Geometry.CrosswalkMaxZ;
            float southCurb = -hz - 0.85f;

            // Yellow edge lines along both curbs (from the cross street to the far north).
            float lineMin = southCurb, lineMax = 17f;
            Decal("EdgeLineW", -rh + 0.16f, (lineMin + lineMax) * 0.5f, 0.06f, lineMax - lineMin, PaintYellow);
            Decal("EdgeLineE", rh - 0.16f, (lineMin + lineMax) * 0.5f, 0.06f, lineMax - lineMin, PaintYellow);

            // White centre dashes, skipped around the crosswalk.
            for (float z = -12.6f; z < 16.5f; z += 1.8f)
            {
                if (z + 0.4f > cwMin - 0.6f && z - 0.4f < cwMax + 0.6f) continue;
                Decal("LaneDash", 0f, z, 0.09f, 0.8f, PaintWhite);
            }

            // Zebra crosswalk: bars parallel to the traffic, spread across the road.
            for (int i = 0; i < 6; i++)
                Decal("Zebra", -1.0f + 0.4f * i, (cwMin + cwMax) * 0.5f, 0.24f, cwMax - cwMin, PaintWhite);
            // Stop lines in front of the crosswalk (southbound lane west, northbound lane east).
            Decal("StopLineSouthbound", -0.62f, cwMax + 0.35f, 1.16f, 0.09f, PaintWhite);
            Decal("StopLineNorthbound", 0.62f, cwMin - 0.35f, 1.16f, 0.09f, PaintWhite);
            // Transverse line near the south edge (reference bottom line).
            Decal("TransverseLine", 0f, -hz + 0.45f, rh * 2f - 0.3f, 0.09f, PaintWhite);

            // Manhole cover.
            var manhole = Cyl("Manhole", -0.3f, 0.0f, -0.9f, 0.62f, 0.012f, "#5C5247");
            NoShadow(manhole);
            var inner = Cyl("ManholeInner", -0.3f, 0.003f, -0.9f, 0.48f, 0.012f, "#6E6455");
            NoShadow(inner);
            for (int i = 0; i < 3; i++)
                Decal("ManholeRib", -0.3f, -1.05f + 0.15f * i, 0.36f, 0.03f, "#4E463C", 0.01f);
        }

        private void BuildSidewalkPattern(float hx, float hz)
        {
            float rh = Story41Geometry.RoadHalfWidth;
            float g = Story41Geometry.GridStep;
            float zMin = -hz - 0.8f, zMaxW = hz + 1.25f, zMaxE = hz + 2.25f;

            // West sidewalk grout (cell edges line up with the station grid: -6.2 + 0.8 k).
            for (int i = 1; i <= 5; i++)
            {
                float x = -hx + g * i;
                Decal("GroutW", x, (zMin + zMaxW) * 0.5f, 0.035f, zMaxW - zMin, Grout);
            }
            for (float z = -hz - 0.8f + 0.0001f; z <= zMaxW; z += g)
                Decal("GroutW", -(hx + rh) * 0.5f, z, hx - rh - 0.1f, 0.035f, Grout);

            // East sidewalk grout.
            for (int i = 1; i <= 5; i++)
            {
                float x = rh + g * i;
                Decal("GroutE", x, (zMin + zMaxE) * 0.5f, 0.035f, zMaxE - zMin, Grout);
            }
            for (float z = -hz - 0.8f + 0.0001f; z <= zMaxE; z += g)
                Decal("GroutE", (hx + rh) * 0.5f, z, hx - rh - 0.1f, 0.035f, Grout);

            // Rubber service mat in front of the serving hatch (flat marking, walkable).
            Decal("ServiceMat", 4.2f, 1.4f, 1.5f, 1.5f, "#7A3B3B", 0.004f);
            Decal("ServiceMatTrim", 4.2f, 1.4f, 1.6f, 1.6f, "#4E2A2A", 0.002f);
        }

        private void BuildKitchenFloor()
        {
            // Checker tiles inside the left kitchen (interior 3 x 4 cells + the south-west doorway).
            float[] xs = { -5.0f, -4.2f, -3.4f };
            float[] zs = { -0.6f, 0.2f, 1.0f, 1.8f };
            for (int i = 0; i < xs.Length; i++)
            for (int j = 0; j < zs.Length; j++)
                Decal("KitchenTile", xs[i], zs[j], 0.78f, 0.78f, (i + j) % 2 == 0 ? "#A3A2AD" : "#62626F", 0.004f);
            Decal("DoorTile", -5.0f, -1.4f, 0.78f, 0.78f, "#62626F", 0.004f);
            Decal("DoorTile", -5.8f, -1.4f, 0.78f, 0.78f, "#A3A2AD", 0.004f);
            Decal("DoorStrip", -5.4f, -1.84f, 1.56f, 0.07f, PaintYellow, 0.005f);

            // Floor drain grate (flat).
            Decal("DrainGrate", -4.6f, -0.55f, 0.52f, 0.36f, "#383943", 0.008f);
            for (int s = 0; s < 4; s++)
                Decal("DrainSlat", -4.6f, -0.67f + 0.08f * s, 0.44f, 0.025f, "#7B7C86", 0.011f);
        }

        // ------------------------------------------------------------------ north backdrop

        private void BuildNorthWestShop(float hz)
        {
            float front = hz + 1.3f; // 4.7
            BoxTex("ShopNW_Body", -6.3f, 1.5f, front + 0.8f, 6.0f, 3.0f, 1.6f, BrickRed, "plaster", vertical: true);
            Box("ShopNW_Plinth", -6.3f, 0.15f, front - 0.03f, 6.04f, 0.3f, 0.08f, "#4A2422");
            Box("ShopNW_Roof", -6.3f, 3.06f, front + 0.75f, 6.3f, 0.14f, 1.9f, Trim);

            for (int i = 0; i < 3; i++)
            {
                float x = -8.2f + 1.45f * i;
                Box("ShopNW_WindowFrame", x, 1.2f, front - 0.015f, 1.36f, 1.2f, 0.03f, Trim);
                Box("ShopNW_Window", new Vector3(x, 1.2f, front - 0.035f), new Vector3(1.22f, 1.06f, 0.02f), _windowGlow);
                Box("ShopNW_Mullion", x, 1.2f, front - 0.05f, 0.05f, 1.06f, 0.02f, Trim);
                Box("ShopNW_Sill", x, 0.62f, front - 0.07f, 1.42f, 0.06f, 0.12f, CurbStone);
            }

            // Door with a three-panel noren curtain (plain crest, no lettering).
            Box("ShopNW_Door", -4.0f, 0.95f, front - 0.02f, 0.9f, 1.9f, 0.05f, DoorDark);
            for (int k = 0; k < 3; k++)
                Box("ShopNW_Noren", -4.28f + 0.28f * k, 1.62f, front - 0.06f, 0.26f, 0.5f, 0.02f, "#2D3F70");
            Ball("ShopNW_NorenCrest", -4.0f, 1.62f, front - 0.075f, 0.16f, 0.16f, 0.01f, "#F1EDE4");

            // Striped awning over the windows (slopes down towards the street).
            for (int s = 0; s < 10; s++)
            {
                var stripe = Box("ShopNW_Awning", -9.0f + 0.46f * s + 0.23f, 2.08f, front - 0.32f, 0.46f, 0.05f, 0.72f,
                    s % 2 == 0 ? "#C9483D" : "#F1E4CF");
                stripe.localRotation = Quaternion.Euler(-20f, 0f, 0f);
            }

            // Abstract fish neon above the awning.
            Box("ShopNW_SignBoard", -6.3f, 2.62f, front + 0.01f, 1.8f, 0.62f, 0.04f, Trim);
            Shape(PrimitiveType.Sphere, "ShopNW_NeonFish", new Vector3(-6.45f, 2.62f, front - 0.03f), new Vector3(1.0f, 0.34f, 0.05f), _neonCyan);
            var tail = Shape(PrimitiveType.Cube, "ShopNW_NeonFishTail", new Vector3(-5.84f, 2.62f, front - 0.03f), new Vector3(0.25f, 0.25f, 0.05f), _neonCyan);
            tail.localRotation = Quaternion.Euler(0f, 0f, 45f);
            Ball("ShopNW_NeonFishEye", -6.78f, 2.66f, front - 0.06f, 0.07f, 0.07f, 0.02f, Trim);

            // Vertical pink neon bar at the street corner.
            Box("ShopNW_NeonFrame", -3.45f, 1.95f, front - 0.06f, 0.26f, 1.62f, 0.06f, Trim);
            Box("ShopNW_NeonBar", new Vector3(-3.45f, 1.95f, front - 0.1f), new Vector3(0.12f, 1.46f, 0.05f), _neonPink);

            // Paper lanterns under the awning edge (sway in the ticker).
            float[] lx = { -8.0f, -6.6f, -5.2f };
            for (int i = 0; i < lx.Length; i++)
            {
                var pivot = Group("ShopNW_Lantern", new Vector3(lx[i], 1.78f, front - 0.6f));
                Box("Cord", 0f, -0.08f, 0f, 0.015f, 0.16f, 0.015f, Trim, pivot);
                Cyl("CapTop", 0f, -0.17f, 0f, 0.16f, 0.04f, Trim, pivot);
                Shape(PrimitiveType.Sphere, "Paper", new Vector3(0f, -0.36f, 0f), new Vector3(0.28f, 0.36f, 0.28f), _lanternGlow, pivot);
                Cyl("CapBottom", 0f, -0.55f, 0f, 0.14f, 0.04f, Trim, pivot);
                _lanterns.Add(pivot);
            }
            PointLight("ShopNW_Glow", new Vector3(-6.3f, 1.5f, front - 1.0f), Oc2Palette.Hex("#FFB874"), 1.2f, 5.0f);

            // Far skyline block behind.
            Box("FarBlockW", -6.0f, 2.4f, hz + 5.8f, 8.0f, 4.8f, 2.0f, "#3B3550");
            for (int i = 0; i < 6; i++)
                Box("FarBlockW_Window", new Vector3(-9.0f + 1.2f * i, 3.4f + (i % 2) * 0.7f, hz + 4.78f), new Vector3(0.5f, 0.45f, 0.03f), _windowGlow);
        }

        private void BuildNorthEastShop(float hz)
        {
            float front = hz + 2.3f; // 5.7
            BoxTex("ShopNE_Body", 5.9f, 1.6f, front + 0.85f, 7.4f, 3.2f, 1.7f, NavyShop, "plaster", vertical: true);
            Box("ShopNE_Roof", 5.9f, 3.26f, front + 0.8f, 7.7f, 0.14f, 2.0f, Trim);
            Box("ShopNE_Plinth", 5.9f, 0.15f, front - 0.03f, 7.44f, 0.3f, 0.08f, "#232B45");
            float[] wx = { 3.3f, 4.7f, 6.1f, 7.5f };
            for (int i = 0; i < wx.Length; i++)
            {
                Box("ShopNE_WindowFrame", wx[i], 1.35f, front - 0.015f, 1.2f, 1.3f, 0.03f, Trim);
                Box("ShopNE_Window", new Vector3(wx[i], 1.35f, front - 0.035f), new Vector3(1.06f, 1.16f, 0.02f), _windowGlow);
            }
            for (int s = 0; s < 14; s++)
            {
                var stripe = Box("ShopNE_Awning", 2.55f + 0.46f * s + 0.23f, 2.2f, front - 0.32f, 0.46f, 0.05f, 0.72f,
                    s % 2 == 0 ? "#2C8C8A" : "#F1E4CF");
                stripe.localRotation = Quaternion.Euler(-20f, 0f, 0f);
            }
            Box("ShopNE_NeonStrip", new Vector3(5.9f, 2.78f, front - 0.04f), new Vector3(6.8f, 0.07f, 0.04f), _neonPink);
            Box("ShopNE_NeonFrame", 2.45f, 1.9f, front - 0.06f, 0.26f, 1.7f, 0.06f, Trim);
            Box("ShopNE_NeonBar", new Vector3(2.45f, 1.9f, front - 0.1f), new Vector3(0.12f, 1.54f, 0.05f), _neonCyan);

            Box("FarBlockE", 6.2f, 2.2f, hz + 6.2f, 8.0f, 4.4f, 2.0f, "#2E3350");
            for (int i = 0; i < 5; i++)
                Box("FarBlockE_Window", new Vector3(3.2f + 1.4f * i, 3.1f + ((i + 1) % 2) * 0.7f, hz + 5.18f), new Vector3(0.5f, 0.45f, 0.03f), _windowGlow);
        }

        private void BuildDiningCorner(float hz)
        {
            // Outdoor dining between the floor edge and the north-east shop (off the floor).
            float z = hz + 1.15f;
            float[] tables = { 3.35f, 5.15f };
            Color[] cushions = { Oc2Palette.Hex("#E0742A"), Oc2Palette.Hex("#3B8FD9"), Oc2Palette.Hex("#C9483D"), Oc2Palette.Hex("#F2C230") };
            for (int t = 0; t < tables.Length; t++)
            {
                float x = tables[t];
                Box("DiningTable_Base", x, 0.33f, z, 0.42f, 0.66f, 0.42f, Trim);
                Box("DiningTable_Band", x, 0.52f, z, 0.46f, 0.1f, 0.46f, "#E0742A");
                Box("DiningTable_Top", x, 0.71f, z, 0.8f, 0.06f, 0.64f, Trim);
                Cyl("DiningTable_Bowl", x + 0.14f, 0.77f, z + 0.05f, 0.18f, 0.06f, "#F1EDE4");
                Cyl("DiningTable_Cup", x - 0.16f, 0.78f, z - 0.08f, 0.09f, 0.09f, "#7FB8A4");
                SeatedDiner(new Vector3(x - 0.64f, 0f, z), 90f, cushions[(t * 2) % cushions.Length]);
                SeatedDiner(new Vector3(x + 0.64f, 0f, z), -90f, cushions[(t * 2 + 1) % cushions.Length]);
            }

            // String lights between two posts above the dining corner.
            float postZ = hz + 1.95f;
            Cyl("StringPost", 2.05f, 1.2f, postZ, 0.08f, 2.4f, Trim);
            Cyl("StringPost", 6.25f, 1.2f, postZ, 0.08f, 2.4f, Trim);
            const int bulbs = 11;
            for (int i = 0; i < bulbs; i++)
            {
                float u = i / (float)(bulbs - 1);
                float x = Mathf.Lerp(2.05f, 6.25f, u);
                float y = 2.32f - 0.28f * Mathf.Sin(u * Mathf.PI);
                Shape(PrimitiveType.Sphere, "StringBulb", new Vector3(x, y, postZ), Vector3.one * 0.09f, _bulbGlow);
            }
            PointLight("DiningGlow", new Vector3(4.2f, 2.0f, z), Oc2Palette.Hex("#FFC98A"), 1.0f, 4.2f);
        }

        // ------------------------------------------------------------------ side shops

        private void BuildEastShop(float hx, float hz)
        {
            float face = hx + 0.05f;
            float zS = -hz - 0.85f, zN = hz + 0.6f;
            BoxTex("ShopE_Body", face + 1.2f, 1.25f, (zS + zN) * 0.5f, 2.4f, 2.5f, zN - zS, NavyShop, "plaster", vertical: true);
            Box("ShopE_Roof", face + 1.15f, 2.56f, (zS + zN) * 0.5f, 2.6f, 0.12f, zN - zS + 0.2f, Trim);
            StageWorkshop.Spawn(StageWorkshop.Load("RooftopCondenser"), transform,
                new Vector3(face + 1.20f, 2.62f, 1.9f), new Vector3(1.4f, 1f, 1.12f), 90f);
            Box("ShopE_Plinth", face - 0.03f, 0.15f, (zS + zN) * 0.5f, 0.08f, 0.3f, zN - zS, "#232B45");

            // Service hatch behind the serving pass, slot behind the plate return.
            Box("ShopE_HatchFrame", face - 0.02f, 1.38f, 1.8f, 0.05f, 0.98f, 1.0f, Trim);
            Box("ShopE_HatchGlow", new Vector3(face - 0.045f, 1.38f, 1.8f), new Vector3(0.02f, 0.8f, 0.84f), _windowGlow);
            for (int s = 0; s < 5; s++)
            {
                var stripe = Box("ShopE_HatchAwning", face - 0.24f, 1.98f, 1.8f + (s - 2) * 0.2f, 0.52f, 0.04f, 0.2f,
                    s % 2 == 0 ? "#C9483D" : "#F1E4CF");
                stripe.localRotation = Quaternion.Euler(0f, 0f, 18f);
            }
            Box("ShopE_ReturnSlot", face - 0.02f, 1.12f, 1.0f, 0.05f, 0.42f, 0.66f, DoorDark);
            Box("ShopE_ReturnLip", face - 0.04f, 0.9f, 1.0f, 0.06f, 0.05f, 0.7f, CurbStone);

            // Windows above the spare counters and a cyan neon bar near the south end.
            float[] wz = { -0.2f, -1.9f };
            for (int i = 0; i < wz.Length; i++)
            {
                StageWorkshop.Spawn(StageWorkshop.Load("MarketDisplayWindow"), transform,
                    new Vector3(face - 0.042f, 1.27f, wz[i]), new Vector3(1.04f, .81f, 1f), -90f);
            }
            Box("ShopE_NeonFrame", face - 0.01f, 1.45f, -3.1f, 0.04f, 1.6f, 0.26f, Trim);
            Box("ShopE_NeonBar", new Vector3(face - 0.035f, 1.45f, -3.1f), new Vector3(0.03f, 1.44f, 0.12f), _neonCyan);
            PointLight("ShopE_HatchLight", new Vector3(face - 0.5f, 1.9f, 1.8f), Oc2Palette.Hex("#FFC98A"), 0.9f, 3.2f);
        }

        private void BuildWestShop(float hx, float hz)
        {
            float face = -hx - 0.05f;
            float zS = -hz - 0.85f, zN = hz + 1.3f;
            BoxTex("ShopW_Body", face - 1.2f, 1.15f, (zS + zN) * 0.5f, 2.4f, 2.3f, zN - zS, BrickRed, "plaster", vertical: true);
            Box("ShopW_Roof", face - 1.15f, 2.36f, (zS + zN) * 0.5f, 2.6f, 0.12f, zN - zS + 0.2f, Trim);
            Box("ShopW_Plinth", face + 0.03f, 0.15f, (zS + zN) * 0.5f, 0.08f, 0.3f, zN - zS, "#4A2422");
            float[] wz = { 1.4f, -0.2f };
            for (int i = 0; i < wz.Length; i++)
            {
                StageWorkshop.Spawn(StageWorkshop.Load("MarketDisplayWindow"), transform,
                    new Vector3(face + 0.042f, 1.21f, wz[i]), new Vector3(1.12f, .81f, 1f), 90f);
            }
            // Back door to the south-west sidewalk with a wall lamp.
            Box("ShopW_BackDoor", face + 0.02f, 0.95f, -2.7f, 0.05f, 1.9f, 0.9f, DoorDark);
            Box("ShopW_DoorStep", face + 0.06f, 0.03f, -2.7f, 0.12f, 0.06f, 1.0f, CurbStone);
            Shape(PrimitiveType.Sphere, "ShopW_WallLamp", new Vector3(face + 0.08f, 2.05f, -2.7f), new Vector3(0.16f, 0.2f, 0.16f), _lanternGlow);
            PointLight("ShopW_DoorLight", new Vector3(face + 0.6f, 1.8f, -2.7f), Oc2Palette.Hex("#FFB874"), 0.7f, 2.6f);
            // Roof-top AC units (kept on the roof, away from the floor).
            var condenser = StageWorkshop.Load("RooftopCondenser");
            StageWorkshop.Spawn(condenser, transform, new Vector3(face - 1.0f, 2.423f, 0.6f), Vector3.one, 90f);
            StageWorkshop.Spawn(condenser, transform, new Vector3(face - 1.0f, 2.423f, -1.6f), Vector3.one, 90f);
        }

        // ------------------------------------------------------------------ south edge

        private void BuildSouthStreet(float hz)
        {
            float rh = Story41Geometry.RoadHalfWidth;
            float southCurb = -hz - 0.85f;
            float crossMid = southCurb - 2.4f;

            Decal("CrossYellowW", -(rh + 11f) * 0.5f - 0.05f, southCurb - 0.18f, 11f - rh - 0.1f, 0.06f, PaintYellow, -0.01f);
            Decal("CrossYellowE", (rh + 11f) * 0.5f + 0.05f, southCurb - 0.18f, 11f - rh - 0.1f, 0.06f, PaintYellow, -0.01f);
            for (float x = -10.8f; x <= 10.8f; x += 1.8f)
            {
                if (Mathf.Abs(x) < rh + 0.5f) continue;
                Decal("CrossDash", x, crossMid, 0.8f, 0.09f, PaintWhite, -0.01f);
            }

            // Low planters just beyond the south edge mark the end of the floor (kept under 0.35 m: camera side).
            float pz = -hz - 0.46f;
            for (int side = -1; side <= 1; side += 2)
            {
                float cx = side * 4.15f;
                Box("SouthPlanter", cx, 0.13f, pz, 3.7f, 0.26f, 0.34f, "#5E5866");
                Box("SouthHedge", cx, 0.3f, pz, 3.6f, 0.12f, 0.28f, "#4F8A48");
                for (int f = 0; f < 6; f++)
                {
                    float fx = cx - 1.5f + 0.6f * f;
                    Ball("SouthFlower", fx, 0.39f, pz + ((f % 2) == 0 ? 0.06f : -0.06f), 0.12f, 0.08f, 0.12f, f % 3 == 0 ? "#F6C6DE" : f % 3 == 1 ? "#F2C230" : "#F4F1EA");
                }
            }
        }

        private void BuildCones(float hz)
        {
            // On the road just beyond both floor edges, outside the car lanes (|x| 0.33 .. 1.07).
            float[] xs = { -1.25f, 0f, 1.25f };
            for (int i = 0; i < xs.Length; i++)
            {
                BuildCone(new Vector3(xs[i], 0f, hz + 0.45f));
                BuildCone(new Vector3(xs[i], 0f, -hz - 0.45f));
            }
        }

        private void BuildCone(Vector3 pos)
        {
            var root = Group("TrafficCone", pos);
            Box("ConeBase", 0f, 0.02f, 0f, 0.3f, 0.04f, 0.3f, "#2A2A30", root);
            Cyl("ConeLow", 0f, 0.11f, 0f, 0.24f, 0.14f, "#F06A2A", root);
            Cyl("ConeBand", 0f, 0.23f, 0f, 0.18f, 0.1f, "#F4F1EA", root);
            Cyl("ConeHigh", 0f, 0.34f, 0f, 0.12f, 0.12f, "#F06A2A", root);
            Ball("ConeTip", 0f, 0.41f, 0f, 0.08f, 0.06f, 0.08f, "#F06A2A", root);
        }

        // ------------------------------------------------------------------ props

        private void BuildCherryTree(string name, Vector3 pos, float s)
        {
            var root = Group(name, pos);
            Cyl("TreePlanter", 0f, 0.09f, 0f, 0.86f * s, 0.18f, "#5E5866", root);
            Cyl("TreeSoil", 0f, 0.185f, 0f, 0.74f * s, 0.02f, "#3E3028", root);
            Cyl("TreeTrunk", 0f, 0.8f * s, 0f, 0.16f * s, 1.6f * s, "#5A3A2E", root);
            var branch = Box("TreeBranch", -0.16f * s, 1.45f * s, 0.05f, 0.07f * s, 0.6f * s, 0.07f * s, "#5A3A2E", root);
            branch.localRotation = Quaternion.Euler(0f, 0f, 32f);
            branch = Box("TreeBranch", 0.17f * s, 1.5f * s, -0.04f, 0.07f * s, 0.55f * s, 0.07f * s, "#5A3A2E", root);
            branch.localRotation = Quaternion.Euler(0f, 0f, -35f);

            var blossom = Catalog != null && Catalog.cherryBlossomMat != null ? Catalog.cherryBlossomMat : Mat("#F07BC0", 0.2f);
            Vector3[] offsets =
            {
                new Vector3(0f, 1.95f, 0f), new Vector3(-0.36f, 1.78f, 0.16f), new Vector3(0.38f, 1.82f, -0.1f),
                new Vector3(0.06f, 2.3f, 0.08f), new Vector3(-0.08f, 1.72f, -0.32f)
            };
            float[] sizes = { 1.05f, 0.78f, 0.82f, 0.76f, 0.7f };
            for (int i = 0; i < offsets.Length; i++)
                Shape(PrimitiveType.Sphere, "Blossom", offsets[i] * s, Vector3.one * (sizes[i] * s), blossom, root);
        }

        private void BuildHydrant(Vector3 pos)
        {
            var root = Group("FireHydrant", pos);
            Cyl("HydrantBase", 0f, 0.03f, 0f, 0.26f, 0.06f, "#9C2A24", root);
            Cyl("HydrantBody", 0f, 0.26f, 0f, 0.2f, 0.42f, "#C8362E", root);
            Ball("HydrantCap", 0f, 0.5f, 0f, 0.22f, 0.14f, 0.22f, "#C8362E", root);
            var nozzle = Cyl("HydrantNozzle", 0f, 0.32f, 0f, 0.08f, 0.34f, "#E0B040", root);
            nozzle.localRotation = Quaternion.Euler(0f, 0f, 90f);
        }

        private void BuildBamboo(Vector3 pos)
        {
            var root = Group("BambooPlanter", pos);
            Box("BambooPot", 0f, 0.22f, 0f, 0.56f, 0.44f, 0.56f, Trim, root);
            Box("BambooPotRim", 0f, 0.45f, 0f, 0.6f, 0.04f, 0.6f, "#E0742A", root);
            float[] h = { 1.9f, 2.25f, 1.6f, 2.05f, 1.75f };
            for (int i = 0; i < h.Length; i++)
            {
                float a = i * 1.26f;
                float ox = Mathf.Cos(a) * 0.14f, oz = Mathf.Sin(a) * 0.14f;
                Cyl("BambooCane", ox, 0.44f + h[i] * 0.5f, oz, 0.05f, h[i], "#5E9E4A", root);
                Ball("BambooLeaves", ox * 1.8f, 0.44f + h[i] - 0.05f, oz * 1.8f, 0.34f, 0.16f, 0.22f, "#4F8A48", root);
            }
        }

        private void BuildPetals(float hz)
        {
            var petalMat = Catalog != null && Catalog.cherryBlossomMat != null ? Catalog.cherryBlossomMat : Mat("#F7A6D2", 0.2f);
            // Homes around the two north-west trees and the north-east tree; all off the floor (z > halfZ).
            Vector3[] trees = { new Vector3(-2.55f, 0f, hz + 0.95f), new Vector3(-2.35f, 0f, hz + 2.45f), new Vector3(8.3f, 0f, hz + 1.45f) };
            for (int i = 0; i < 12; i++)
            {
                var tree = trees[i % trees.Length];
                float a = i * 2.4f;
                float r = 0.25f + 0.1f * (i % 4);
                float x = tree.x + Mathf.Cos(a) * r;
                float z = Mathf.Max(hz + 0.35f, tree.z + Mathf.Sin(a) * r);
                float speed = 0.28f + 0.06f * (i % 3);
                var petal = Shape(PrimitiveType.Cube, "Petal", new Vector3(x, 0.4f + (i * 0.37f) % 1.9f, z), new Vector3(0.07f, 0.012f, 0.05f), petalMat);
                NoShadow(petal);
                _petals.Add(petal);
                _petalHome.Add(new Vector3(x, 0f, speed));
                _petalZ.Add(z);
            }
        }

        // ------------------------------------------------------------------ animation

        private void Tick(float dt)
        {
            if (dt <= 0f) return;
            _clock += dt;

            // Neon: slow breathing plus a short flicker every few seconds.
            float flick = Mathf.Repeat(_clock, 6.7f) < 0.09f || Mathf.Repeat(_clock + 0.31f, 6.7f) < 0.05f ? 0.3f : 1f;
            if (_neonPink != null) _neonPink.SetColor(EmissionId, _pinkBase * ((1.55f + 0.35f * Mathf.Sin(_clock * 2.6f)) * flick));
            if (_neonCyan != null) _neonCyan.SetColor(EmissionId, _cyanBase * (1.5f + 0.3f * Mathf.Sin(_clock * 1.9f + 1.3f)));

            for (int i = 0; i < _lanterns.Count; i++)
            {
                var l = _lanterns[i];
                if (l != null) l.localRotation = Quaternion.Euler(Mathf.Sin(_clock * 1.1f + i) * 2f, 0f, Mathf.Sin(_clock * 1.4f + i * 0.9f) * 5f);
            }

            for (int i = 0; i < _petals.Count; i++)
            {
                var p = _petals[i];
                if (p == null) continue;
                var home = _petalHome[i];
                // home = (x, -, fall speed): drift down with a little sway, respawn under the canopy.
                Vector3 pos = p.localPosition;
                pos.y -= home.z * dt;
                if (pos.y < 0.03f) pos.y = 2.35f;
                pos.x = home.x + Mathf.Sin(_clock * 1.7f + i) * 0.18f;
                pos.z = _petalZ[i] + Mathf.Cos(_clock * 1.3f + i * 0.7f) * 0.1f;
                p.localPosition = pos;
                p.localRotation = Quaternion.Euler(_clock * 95f + i * 40f, _clock * 60f + i * 17f, 0f);
            }
        }

        // ------------------------------------------------------------------ helpers

        private void CreateGlowMaterials()
        {
            _pinkBase = Oc2Palette.Hex("#FF4FA3");
            _cyanBase = Oc2Palette.Hex("#3AD2FF");
            _neonPink = Glow(_pinkBase, 1.6f);
            _neonCyan = Glow(_cyanBase, 1.5f);
            _windowGlow = Glow(Oc2Palette.Hex("#FFD49A"), 0.85f);
            _lanternGlow = Glow(Oc2Palette.Hex("#E8503E"), 1.1f);
            _bulbGlow = Glow(Oc2Palette.Hex("#FFE6A8"), 1.8f);
        }

        private Material Glow(Color c, float intensity)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) return Mat(c, 0.5f);
            var m = new Material(shader) { name = "S41Env_Glow" };
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0.5f);
            m.EnableKeyword("_EMISSION");
            m.SetColor(EmissionId, c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownedMaterials.Add(m);
            return m;
        }

        /// <summary>Flat floor marking (6 mm slab centred just above <paramref name="y"/>), no shadow.</summary>
        private Transform Decal(string label, float x, float z, float w, float d, string hex, float y = 0f)
        {
            var t = Box(label, x, y - 0.001f, z, w, 0.006f, d, hex);
            NoShadow(t);
            return t;
        }

        private static void NoShadow(Transform t)
        {
            if (t == null) return;
            var r = t.GetComponent<Renderer>();
            if (r != null) r.shadowCastingMode = ShadowCastingMode.Off;
        }

        protected override void OnDestroy()
        {
            for (int i = 0; i < _ownedMaterials.Count; i++)
            {
                var m = _ownedMaterials[i];
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _ownedMaterials.Clear();
            base.OnDestroy();
        }
    }
}
