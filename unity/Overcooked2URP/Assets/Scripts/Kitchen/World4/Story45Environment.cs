using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-5 "스시 레스토랑" static scenery (the moving cross deck and its buttons are built by Story45Rig).
    /// Follows Story45Geometry: wooden floor ring with the NE/SW bulges, a sunken centre made of two tiled water
    /// tanks plus the dark gutter the cross slides in, braziers / bamboo planters in the four corner squares,
    /// low perimeter walls (the south wall stays low for the camera) and a seated dining area beyond the north wall.
    /// Everything is project primitives + existing catalog FBX (BistroStool, seated diner); no reference imagery.
    /// </summary>
    public sealed class Story45Environment : World4EnvironmentBase
    {
        private const string FloorA = "#C9925A";
        private const string FloorB = "#B98250";
        private const string Grout = "#6E4A30";
        private const string WallWood = "#7A3B2A";
        private const string WallTrim = "#D9A066";
        private const string TankTile = "#CFE9F2";
        private const string TankGrid = "#8FC3D6";
        private const string TankRim = "#3E6E9E";
        private const string Gutter = "#1F2A33";

        protected override void BuildStage()
        {
            SetLighting("#FFE3C4", "#B98A6A", "#4A2E24", "#2A1C1A", 24f, 62f,
                "#FFE7C8", 1.32f, new Vector3(50f, -30f, 0f), "#FFC9A0", 0.5f);

            BuildFloor();
            BuildPit();
            BuildWalls();
            BuildCorners();
            BuildDiningRoom();
            BuildLanterns();
        }

        // ------------------------------------------------------------------ floor ring

        private void BuildFloor()
        {
            float hx = Story45Geometry.HalfX;
            float hz = Story45Geometry.HalfZ;
            float px = Story45Geometry.PitHalfX;
            float pz = Story45Geometry.PitHalfZ;
            float b = Story45Geometry.BulgeCorner;

            // Foundation stays below the pit basin (top at y = -0.6) so the sunken tanks and gutter stay visible.
            Box("Foundation", 0f, -0.9f, 0f, hx * 2f + 0.6f, 0.6f, hz * 2f + 0.6f, "#3B2A22");
            Planks("FloorNorth", -hx, pz, hx, hz);
            Planks("FloorSouth", -hx, -hz, hx, -pz);
            Planks("FloorWest", -hx, -pz, -px, pz);
            Planks("FloorEast", px, -pz, hx, pz);
            Planks("BulgeNE", b, b, px, pz);
            Planks("BulgeSW", -px, -pz, -b, -b);
        }

        /// <summary>Plank floor patch over [x0,x1]×[z0,z1] (top at y = 0), planks run east-west 0.4 m wide.</summary>
        private void Planks(string name, float x0, float z0, float x1, float z1)
        {
            var g = Group(name, Vector3.zero);
            float w = x1 - x0;
            Box("Bed", (x0 + x1) * 0.5f, -0.06f, (z0 + z1) * 0.5f, w, 0.1f, z1 - z0, Grout, g);
            int rows = Mathf.Max(1, Mathf.RoundToInt((z1 - z0) / 0.4f));
            float rowD = (z1 - z0) / rows;
            for (int r = 0; r < rows; r++)
            {
                float z = z0 + (r + 0.5f) * rowD;
                // Plank-rotation unit: the rows run east-west (along x),
                // against the deck pattern's grain axis on cube tops
                // (U maps to world Z, measured), so the rotated plank
                // bake is applied (was flat).
                BoxTex("Plank", (x0 + x1) * 0.5f, -0.012f, z, w - 0.02f, 0.025f, rowD - 0.03f, r % 2 == 0 ? FloorA : FloorB, "painted", g,
                    texOffset: new Vector2((r * 0.37f) % 1f, (r * 0.61f) % 1f), rotate90: true);
            }
        }

        // ------------------------------------------------------------------ sunken centre

        private void BuildPit()
        {
            float px = Story45Geometry.PitHalfX;
            float pz = Story45Geometry.PitHalfZ;

            // Dark gutter under the whole sunken centre (the cross deck slides above it).
            Box("PitBasin", 0f, -0.55f, 0f, px * 2f, 0.1f, pz * 2f, Gutter);
            Water("GutterWater", 0f, -0.42f, 0f, px * 2f - 0.05f, pz * 2f - 0.05f, "#244B5C");
            // Inner pit walls so the drop reads clearly from the camera.
            Box("PitWallN", 0f, -0.27f, pz - 0.02f, px * 2f, 0.5f, 0.04f, "#4B3427");
            Box("PitWallS", 0f, -0.27f, -pz + 0.02f, px * 2f, 0.5f, 0.04f, "#4B3427");
            Box("PitWallW", -px + 0.02f, -0.27f, 0f, 0.04f, 0.5f, pz * 2f, "#4B3427");
            Box("PitWallE", px - 0.02f, -0.27f, 0f, 0.04f, 0.5f, pz * 2f, "#4B3427");

            Tank("TankNW", Story45Geometry.TankNorthWest, 0f);
            Tank("TankSE", Story45Geometry.TankSouthEast, 1.7f);
        }

        /// <summary>Decorative tiled water tank over rect (minX, minZ, maxX, maxZ) with a lit tile floor and rim.</summary>
        private void Tank(string name, Vector4 r, float phase)
        {
            float cx = (r.x + r.z) * 0.5f;
            float cz = (r.y + r.w) * 0.5f;
            float w = r.z - r.x;
            float d = r.w - r.y;
            var g = Group(name, Vector3.zero);

            Box("TileBed", cx, -0.36f, cz, w, 0.06f, d, TankTile, g);
            for (float x = r.x + 0.3f; x < r.z - 0.05f; x += 0.3f)
                Box("GridX", x, -0.325f, cz, 0.02f, 0.01f, d, TankGrid, g);
            for (float z = r.y + 0.3f; z < r.w - 0.05f; z += 0.3f)
                Box("GridZ", cx, -0.325f, z, w, 0.01f, 0.02f, TankGrid, g);

            var water = Water("TankWater", cx, -0.1f, cz, w - 0.04f, d - 0.04f, "#7FD3EE", g);
            float baseY = water.localPosition.y;
            AddTicker(_ =>
            {
                var p = water.localPosition;
                p.y = baseY + Mathf.Sin(Time.time * 1.3f + phase) * 0.012f;
                water.localPosition = p;
            });

            // Blue tiled rim, flush with the floor so it never trips the walk ring.
            const float rim = 0.06f;
            Box("RimN", cx, -0.02f, r.w - rim * 0.5f, w, 0.04f, rim, TankRim, g);
            Box("RimS", cx, -0.02f, r.y + rim * 0.5f, w, 0.04f, rim, TankRim, g);
            Box("RimW", r.x + rim * 0.5f, -0.02f, cz, rim, 0.04f, d, TankRim, g);
            Box("RimE", r.z - rim * 0.5f, -0.02f, cz, rim, 0.04f, d, TankRim, g);

            // A few koi-coloured fish drifting in the tank.
            for (int i = 0; i < 3; i++)
            {
                var fish = Ball("Koi", cx, -0.2f, cz, 0.18f, 0.06f, 0.08f, i == 1 ? "#F4F1EA" : "#F08A3C", g);
                float speed = 0.35f + i * 0.12f;
                float ax = w * 0.32f;
                float az = d * 0.28f;
                float off = i * 2.1f + phase;
                AddTicker(_ =>
                {
                    float t = Time.time * speed + off;
                    fish.localPosition = new Vector3(cx + Mathf.Cos(t) * ax, -0.2f, cz + Mathf.Sin(t * 1.3f) * az);
                    fish.localRotation = Quaternion.Euler(0f, -Mathf.Atan2(Mathf.Cos(t * 1.3f) * az * 1.3f, -Mathf.Sin(t) * ax) * Mathf.Rad2Deg, 0f);
                });
            }
        }

        // ------------------------------------------------------------------ walls

        private void BuildWalls()
        {
            float hx = Story45Geometry.HalfX;
            float hz = Story45Geometry.HalfZ;
            float t = 0.16f;

            // North wall (behind the north counters) is the tallest; it carries a lit shop sign with no text.
            Box("WallN", 0f, 0.5f, hz + t * 0.5f, hx * 2f + t * 2f, 1.0f, t, WallWood);
            Box("WallN_Trim", 0f, 1.03f, hz + t * 0.5f, hx * 2f + t * 2f, 0.06f, t + 0.06f, WallTrim);
            Box("SignBoard", 0f, 1.32f, hz + 0.12f, 2.6f, 0.42f, 0.08f, "#2A1B2E");
            var glow = Box("SignGlow", 0f, 1.32f, hz + 0.07f, 2.3f, 0.2f, 0.02f, "#5EE7FF");
            var glowMat = Mat("#5EE7FF", 0.6f);
            glowMat.EnableKeyword("_EMISSION");
            glowMat.SetColor("_EmissionColor", Oc2Palette.Hex("#5EE7FF") * 1.6f);
            glow.GetComponent<Renderer>().sharedMaterial = glowMat;
            AddTicker(_ => glow.localScale = new Vector3(2.3f * (0.97f + 0.03f * Mathf.Sin(Time.time * 4f)), 0.2f, 0.02f));

            // Side walls step down towards the camera; the south wall is a knee-high rail.
            Box("WallW", -hx - t * 0.5f, 0.35f, 0f, t, 0.7f, hz * 2f, WallWood);
            Box("WallE", hx + t * 0.5f, 0.35f, 0f, t, 0.7f, hz * 2f, WallWood);
            Box("WallW_Trim", -hx - t * 0.5f, 0.72f, 0f, t + 0.06f, 0.05f, hz * 2f, WallTrim);
            Box("WallE_Trim", hx + t * 0.5f, 0.72f, 0f, t + 0.06f, 0.05f, hz * 2f, WallTrim);
            Box("WallS", 0f, 0.14f, -hz - t * 0.5f, hx * 2f + t * 2f, 0.28f, t, WallWood);
            Box("WallS_Trim", 0f, 0.3f, -hz - t * 0.5f, hx * 2f + t * 2f, 0.04f, t + 0.06f, WallTrim);
        }

        // ------------------------------------------------------------------ corner squares (not floor)

        private void BuildCorners()
        {
            float cx = (Story45Geometry.CornerX + Story45Geometry.HalfX) * 0.5f;
            float cz = (Story45Geometry.CornerZ + Story45Geometry.HalfZ) * 0.5f;
            Brazier(-cx, cz, 0f);
            Brazier(cx, -cz, 1.3f);
            Bamboo(cx, cz);
            Bamboo(-cx, -cz);
        }

        private void Brazier(float x, float z, float phase)
        {
            var g = Group("Brazier", new Vector3(x, 0f, z));
            Box("Pit", 0f, 0.14f, 0f, 0.72f, 0.28f, 0.72f, "#E2763A", g);
            Box("Coals", 0f, 0.29f, 0f, 0.56f, 0.03f, 0.56f, "#3A1E14", g);
            var flameMat = Mat("#FFB347", 0.2f);
            flameMat.EnableKeyword("_EMISSION");
            flameMat.SetColor("_EmissionColor", Oc2Palette.Hex("#FF8A2A") * 2.2f);
            var f1 = Shape(PrimitiveType.Sphere, "Flame", new Vector3(0f, 0.42f, 0f), new Vector3(0.28f, 0.3f, 0.28f), flameMat, g);
            var f2 = Shape(PrimitiveType.Sphere, "Flame", new Vector3(0.08f, 0.5f, -0.05f), new Vector3(0.16f, 0.22f, 0.16f), flameMat, g);
            var light = PointLight("BrazierLight", new Vector3(0f, 0.8f, 0f), Oc2Palette.Hex("#FFA857"), 1.6f, 4.5f, g);
            AddTicker(_ =>
            {
                float s = 1f + 0.12f * Mathf.Sin(Time.time * 9f + phase) + 0.06f * Mathf.Sin(Time.time * 23f + phase);
                f1.localScale = new Vector3(0.28f, 0.3f * s, 0.28f);
                f2.localScale = new Vector3(0.16f, 0.22f * (2f - s), 0.16f);
                light.intensity = 1.6f * s;
            });
        }

        private void Bamboo(float x, float z)
        {
            var g = Group("BambooPlanter", new Vector3(x, 0f, z));
            Box("Planter", 0f, 0.16f, 0f, 0.7f, 0.32f, 0.7f, "#5A3A28", g);
            Box("Soil", 0f, 0.33f, 0f, 0.6f, 0.02f, 0.6f, "#3B2A1C", g);
            Vector2[] stalks = { new Vector2(-0.18f, -0.15f), new Vector2(0.12f, -0.2f), new Vector2(0.05f, 0.14f), new Vector2(-0.16f, 0.17f), new Vector2(0.2f, 0.05f) };
            for (int i = 0; i < stalks.Length; i++)
            {
                float h = 0.9f + 0.18f * (i % 3);
                Cyl("Stalk", stalks[i].x, 0.33f + h * 0.5f, stalks[i].y, 0.06f, h, i % 2 == 0 ? "#7FA34A" : "#93B85A", g);
                Ball("Leaves", stalks[i].x, 0.33f + h, stalks[i].y, 0.26f, 0.1f, 0.18f, "#5E8F3A", g);
            }
        }

        // ------------------------------------------------------------------ outside: dining room + lights

        private void BuildDiningRoom()
        {
            float hz = Story45Geometry.HalfZ;
            // Raised dining floor beyond the north wall; tables with seated guests on BistroStools.
            Box("DiningFloor", 0f, -0.04f, hz + 1.6f, 13.4f, 0.08f, 2.9f, "#8C5A3C");
            Color[] cushions = { Oc2Palette.RoyalRunnerRed, Oc2Palette.AccentGold, Oc2Palette.CounterSageBody, Oc2Palette.Chef1Blue };
            float[] tableXs = { -4.2f, -1.4f, 1.4f, 4.2f };
            for (int i = 0; i < tableXs.Length; i++)
            {
                float tx = tableXs[i];
                float tz = hz + 1.75f;
                Box("TableTop", tx, 0.72f, tz, 0.9f, 0.06f, 0.6f, "#2B1E1A");
                Cyl("TableLeg", tx, 0.36f, tz, 0.12f, 0.7f, "#2B1E1A");
                Box("TableRunner", tx, 0.755f, tz, 0.9f, 0.01f, 0.18f, "#C63D2F");
                SeatedDiner(new Vector3(tx - 0.7f, 0f, tz), 90f, cushions[i % cushions.Length]);
                if (i % 2 == 0) SeatedDiner(new Vector3(tx + 0.7f, 0f, tz), -90f, cushions[(i + 1) % cushions.Length]);
            }
            Box("DiningBackWall", 0f, 1.1f, hz + 3.2f, 13.4f, 2.2f, 0.2f, "#5A2A22");
            Box("DiningBackTrim", 0f, 2.25f, hz + 3.15f, 13.4f, 0.1f, 0.26f, WallTrim);
        }

        private void BuildLanterns()
        {
            float hz = Story45Geometry.HalfZ;
            float[] xs = { -4.8f, -2.4f, 0f, 2.4f, 4.8f };
            for (int i = 0; i < xs.Length; i++)
            {
                var g = Group("PaperLantern", new Vector3(xs[i], 2.25f, hz + 0.45f));
                Cyl("Cord", 0f, 0.35f, 0f, 0.02f, 0.7f, "#2A1B14", g);
                var body = Ball("Paper", 0f, 0f, 0f, 0.34f, 0.42f, 0.34f, i % 2 == 0 ? "#F25C45" : "#FFD27A", g);
                var mat = Mat(i % 2 == 0 ? "#F25C45" : "#FFD27A", 0.2f);
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", Oc2Palette.Hex(i % 2 == 0 ? "#F25C45" : "#FFD27A") * 0.9f);
                body.GetComponent<Renderer>().sharedMaterial = mat;
                if (i % 2 == 0) PointLight("LanternLight", Vector3.zero, Oc2Palette.Hex("#FFC48A"), 1.1f, 5f, g);
                float phase = i * 0.9f;
                AddTicker(_ => g.localRotation = Quaternion.Euler(0f, 0f, Mathf.Sin(Time.time * 1.1f + phase) * 3f));
            }
        }
    }
}
