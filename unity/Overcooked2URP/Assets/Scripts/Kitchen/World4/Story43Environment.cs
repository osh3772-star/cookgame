using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-3 "늪지 캠프" scenery: a stone-and-plank camp platform standing in a murky dusk swamp. Flagstone floor in
    /// the west camp, a plank deck in the east camp, a mossy stone spine in the north middle, a dark stone footing and
    /// steel guard rail under / outside the conveyor loop, mossy kerbs, a rope-and-post fence with torches along the
    /// north, a campfire with seated campers (BistroStool + seated visitor FBX) on the west bank, a fishing rack and a
    /// belt-driving waterwheel on the east bank, swamp trees, roots, reeds and lily pads, and fireflies.
    /// Only project primitives and existing catalog assets are used. Moving belt parts live in <see cref="Story43Rig"/>;
    /// torches, campfire, waterwheel and fireflies animate here through <see cref="World4EnvironmentBase.AddTicker"/>.
    /// Nothing taller than ~0.8 m stands along the south (camera) side, and nothing is placed on walkable floor or
    /// station cells.
    /// </summary>
    public sealed class Story43Environment : World4EnvironmentBase
    {
        private float _time;

        protected override void BuildStage()
        {
            SetLighting("#7F9C8E", "#4D6553", "#262E24", "#2C3B31", 17f, 40f,
                "#FFC38A", 1.12f, new Vector3(46f, -34f, 0f), "#86A8C2", 0.46f);
            AddTicker(dt => _time += dt);

            BuildSwamp();
            BuildPlatform();
            BuildFloor();
            BuildBeltFrame();
            BuildSpine();
            BuildNorthFence();
            BuildBackdrop();
            BuildWestCamp();
            BuildEastBank();
            BuildFireflies();
        }

        // ------------------------------------------------------------------ water, roots, reeds

        private void BuildSwamp()
        {
            Water("SwampWater", 0f, -0.56f, 1.5f, 46f, 36f, "#3B5A3F");
            Box("SwampBed", 0f, -1.1f, 1.5f, 46f, 0.2f, 36f, "#1E2A1F");

            // Lily pads (flat discs) scattered on the water, mostly south and on the flanks.
            float[,] pads =
            {
                { -4.6f, -4.3f }, { -2.2f, -4.8f }, { 0.6f, -4.4f }, { 3.1f, -4.9f }, { 5.2f, -4.2f },
                { -6.6f, -2.9f }, { 6.9f, -3.2f }, { -1.0f, -5.6f }, { 2.0f, -5.9f }, { -7.6f, -4.6f },
                { 7.8f, 0.9f }, { -8.4f, -3.4f }
            };
            for (int i = 0; i < pads.GetLength(0); i++)
            {
                float d = 0.38f + 0.07f * (i % 3);
                var pad = Cyl("LilyPad", pads[i, 0], -0.53f, pads[i, 1], d, 0.02f, i % 2 == 0 ? "#4F7B3B" : "#5E8A44");
                pad.localRotation = Quaternion.Euler(0f, i * 37f, 0f);
                if (i % 4 == 0) Ball("LilyFlower", pads[i, 0] + 0.06f, -0.48f, pads[i, 1], 0.11f, 0.07f, 0.11f, "#E9A9C4");
            }

            // Reed clusters along the south bank (low, so they never hide the kitchen).
            float[] reedX = { -5.4f, -3.0f, -0.4f, 2.6f, 5.0f };
            for (int r = 0; r < reedX.Length; r++)
            {
                for (int k = 0; k < 5; k++)
                {
                    float h = 0.75f + 0.1f * ((r + k) % 4);
                    var reed = Box("Reed", reedX[r] + (k - 2) * 0.09f, -0.55f + h * 0.5f, -4.05f - (k % 2) * 0.12f, 0.035f, h, 0.035f, k % 2 == 0 ? "#6F8A45" : "#86A055");
                    reed.localRotation = Quaternion.Euler((k - 2) * 5f, 0f, (k - 2) * 6f);
                }
                Ball("Cattail", reedX[r], -0.55f + 0.98f, -4.05f, 0.05f, 0.14f, 0.05f, "#5A3A22");
            }

            // Gnarled roots arching out of the water around the platform corners.
            Root(-6.3f, -3.6f, 30f, 1.6f);
            Root(6.4f, -3.4f, -35f, 1.5f);
            Root(-6.8f, 3.4f, 120f, 1.8f);
            Root(6.9f, 3.1f, -125f, 1.7f);
            Root(-1.8f, -4.7f, 80f, 1.2f);

            // Floating logs.
            var log = Cyl("FloatingLog", 3.9f, -0.5f, -5.3f, 0.26f, 1.6f, "#5A4129");
            log.localRotation = Quaternion.Euler(0f, 20f, 90f);
            var log2 = Cyl("FloatingLog", -7.2f, -0.5f, -2.2f, 0.22f, 1.2f, "#4E3923");
            log2.localRotation = Quaternion.Euler(0f, -40f, 90f);
        }

        private void Root(float x, float z, float yaw, float length)
        {
            var g = Group("SwampRoot", new Vector3(x, -0.55f, z));
            g.localRotation = Quaternion.Euler(0f, yaw, 0f);
            var a = Cyl("RootRise", 0f, 0.22f, -length * 0.25f, 0.16f, length * 0.6f, "#4A3524", g);
            a.localRotation = Quaternion.Euler(55f, 0f, 0f);
            var b = Cyl("RootFall", 0f, 0.22f, length * 0.25f, 0.13f, length * 0.6f, "#4A3524", g);
            b.localRotation = Quaternion.Euler(-55f, 0f, 0f);
            Ball("RootKnot", 0f, 0.42f, 0f, 0.2f, 0.16f, 0.22f, "#553D29", g);
        }

        // ------------------------------------------------------------------ platform, floor, belt frame

        private void BuildPlatform()
        {
            float hx = Course.halfX, hz = Course.halfZ;
            BoxTex("PlatformFoundation", 0f, -0.33f, 0f, hx * 2f + 0.6f, 0.58f, hz * 2f + 0.6f, "#454A3C", "slate", vertical: true);
            // Timber pilings under the platform edge (below floor level).
            for (int i = 0; i <= 8; i++)
            {
                float x = -hx + i * (hx * 2f / 8f);
                Cyl("Piling", x, -0.62f, -hz - 0.22f, 0.24f, 0.7f, "#5B4430");
                Cyl("Piling", x, -0.62f, hz + 0.22f, 0.24f, 0.7f, "#5B4430");
            }
            for (int i = 1; i < 4; i++)
            {
                float z = -hz + i * (hz * 2f / 4f);
                Cyl("Piling", -hx - 0.22f, -0.62f, z, 0.24f, 0.7f, "#5B4430");
                Cyl("Piling", hx + 0.22f, -0.62f, z, 0.24f, 0.7f, "#5B4430");
            }
        }

        private void BuildFloor()
        {
            float fx = Story43Geometry.FloorHalfX, fz = Story43Geometry.FloorHalfZ;
            BoxTex("FloorGrout", 0f, -0.04f, 0f, fx * 2f, 0.04f, fz * 2f, "#55594A", "slate");

            string[] stone = { "#A3A383", "#97977A", "#ABA98B", "#8F9174" };
            float step = Course.gridStep;
            // West camp: flagstones.
            for (int ix = 0; ix < 5; ix++)
            {
                for (int iz = 0; iz < 6; iz++)
                {
                    float x = -fx + step * 0.5f + ix * step;
                    float z = -fz + step * 0.5f + iz * step;
                    int h = ((ix * 73856093) ^ (iz * 19349663)) & 0x7FFFFFFF;
                    float jitter = 0.02f * ((h >> 3) % 3);
                    BoxTex("Flagstone", x + jitter - 0.02f, -0.025f, z, step - 0.05f, 0.05f, step - 0.05f, stone[h % stone.Length], "slate",
                        texOffset: new Vector2((h >> 5) % 8 * 0.125f, (h >> 9) % 8 * 0.125f));
                }
            }
            // Passage + spine column (x = 0) in darker, worn stone.
            for (int iz = 0; iz < 6; iz++)
            {
                float z = -fz + step * 0.5f + iz * step;
                BoxTex("SpineFlag", 0f, -0.024f, z, step - 0.05f, 0.05f, step - 0.05f, iz % 2 == 0 ? "#8A8B70" : "#828468", "slate",
                    texOffset: new Vector2(iz * 0.37f % 1f, iz * 0.61f % 1f));
            }
            // East camp: plank deck running north-south with two cross battens.
            // Plank-rotation unit: the strips run along z; cube tops map
            // texture U to world Z (measured), so the painted grain (along
            // U) follows the strips unrotated (was flat).
            string[] planks = { "#8E6B44", "#83613D", "#9A764C" };
            float east0 = 0.4f;
            int count = Mathf.RoundToInt((fx - east0) / 0.2f);
            for (int i = 0; i < count; i++)
            {
                float x = east0 + 0.1f + i * 0.2f;
                BoxTex("DeckPlank", x, -0.022f, 0f, 0.185f, 0.045f, fz * 2f - 0.04f, planks[i % planks.Length], "painted",
                    texOffset: new Vector2((i * 0.37f) % 1f, (i * 0.61f) % 1f));
            }
            Box("DeckBatten", (east0 + fx) * 0.5f, -0.012f, fz - 0.06f, fx - east0, 0.03f, 0.08f, "#6B4F31");
            Box("DeckBatten", (east0 + fx) * 0.5f, -0.012f, -fz + 0.06f, fx - east0, 0.03f, 0.08f, "#6B4F31");
        }

        private void BuildBeltFrame()
        {
            float bx = Story43Geometry.BeltX, bz = Story43Geometry.BeltZ;
            float half = Course.gridStep * 0.5f;
            float outerX = bx + half, outerZ = bz + half;
            float innerX = bx - half, innerZ = bz - half;

            // Dark stone footing under the loop.
            Box("BeltFooting_N", 0f, -0.03f, bz, outerX * 2f, 0.06f, Course.gridStep, "#3C4136");
            Box("BeltFooting_S", 0f, -0.03f, -bz, outerX * 2f, 0.06f, Course.gridStep, "#3C4136");
            Box("BeltFooting_W", -bx, -0.03f, 0f, Course.gridStep, 0.06f, innerZ * 2f, "#3C4136");
            Box("BeltFooting_E", bx, -0.03f, 0f, Course.gridStep, 0.06f, innerZ * 2f, "#3C4136");

            // Mossy stone kerb around the outside (lower along the south / camera side).
            float hx = Course.halfX, hz = Course.halfZ;
            float kerbW = hx + 0.3f - outerX;
            Kerb("Kerb_W", -(outerX + kerbW * 0.5f), 0f, kerbW, 0.42f, hz * 2f + 0.6f);
            Kerb("Kerb_E", outerX + kerbW * 0.5f, 0f, kerbW, 0.42f, hz * 2f + 0.6f);
            float kerbD = hz + 0.3f - outerZ;
            Kerb("Kerb_N", 0f, outerZ + kerbD * 0.5f, outerX * 2f, 0.42f, kerbD);
            Kerb("Kerb_S", 0f, -(outerZ + kerbD * 0.5f), outerX * 2f, 0.24f, kerbD);

            // Steel guard rail on the outer lip of the belt, with short posts.
            Material steel = Catalog != null && Catalog.brushedSteelMat != null ? Catalog.brushedSteelMat : Mat("#8A9196", 0.6f);
            float railY = 0.86f;
            float rx = outerX + 0.035f, rz = outerZ + 0.035f;
            Box("GuardRail_N", new Vector3(0f, railY, rz), new Vector3(rx * 2f + 0.06f, 0.05f, 0.05f), steel);
            Box("GuardRail_S", new Vector3(0f, railY - 0.02f, -rz), new Vector3(rx * 2f + 0.06f, 0.035f, 0.035f), steel);
            Box("GuardRail_W", new Vector3(-rx, railY, 0f), new Vector3(0.05f, 0.05f, rz * 2f), steel);
            Box("GuardRail_E", new Vector3(rx, railY, 0f), new Vector3(0.05f, 0.05f, rz * 2f), steel);
            for (int i = 0; i <= 6; i++)
            {
                float x = -rx + i * (rx * 2f / 6f);
                Box("RailPost", new Vector3(x, 0.64f, rz), new Vector3(0.05f, 0.44f, 0.05f), steel);
            }
            for (int i = 0; i <= 3; i++)
            {
                float z = -rz + i * (rz * 2f / 3f);
                Box("RailPost", new Vector3(-rx, 0.64f, z), new Vector3(0.05f, 0.44f, 0.05f), steel);
                Box("RailPost", new Vector3(rx, 0.64f, z), new Vector3(0.05f, 0.44f, 0.05f), steel);
            }

            // Belt drive housings at the two east corners (where the waterwheel shaft comes in).
            Box("DriveHousing_NE", outerX + 0.22f, 0.55f, outerZ - 0.3f, 0.3f, 0.5f, 0.5f, "#4C5A52");
            Box("DriveHousing_SE", outerX + 0.22f, 0.45f, -outerZ + 0.3f, 0.3f, 0.36f, 0.5f, "#4C5A52");
            Cyl("DriveGearHub", outerX + 0.4f, 0.55f, outerZ - 0.3f, 0.16f, 0.06f, "#B8923C").localRotation = Quaternion.Euler(0f, 0f, 90f);
        }

        private void Kerb(string name, float x, float z, float w, float h, float d)
        {
            BoxTex(name, x, h * 0.5f - 0.02f, z, w, h, d, "#5D6354", "slate");
            Box(name + "_Moss", x, h - 0.005f, z, w + 0.02f, 0.05f, d + 0.02f, "#55703A");
        }

        // ------------------------------------------------------------------ spine wall (north middle)

        private void BuildSpine()
        {
            float w = Story43Geometry.SpineHalfWidth * 2f;
            float z0 = Story43Geometry.SpineSouthZ, z1 = Story43Geometry.SpineNorthZ;
            float zc = (z0 + z1) * 0.5f, d = z1 - z0;
            BoxTex("SpineWall", Story43Geometry.SpineX, 0.44f, zc, w, 0.88f, d, "#686E5C", "slate", vertical: true);
            // Stone courses.
            for (int row = 0; row < 3; row++)
            {
                float y = 0.14f + row * 0.29f;
                Box("SpineCourse", Story43Geometry.SpineX, y, zc, w + 0.02f, 0.03f, d + 0.02f, "#565B4B");
                float off = row % 2 == 0 ? -0.12f : 0.12f;
                Box("SpineJoint", Story43Geometry.SpineX - w * 0.5f - 0.006f, y + 0.14f, zc + off, 0.012f, 0.24f, 0.03f, "#565B4B");
                Box("SpineJoint", Story43Geometry.SpineX + w * 0.5f + 0.006f, y + 0.14f, zc - off, 0.012f, 0.24f, 0.03f, "#565B4B");
            }
            Box("SpineMoss", Story43Geometry.SpineX, 0.9f, zc, w + 0.06f, 0.06f, d + 0.04f, "#58773A");
            Ball("SpineMossTuft", Story43Geometry.SpineX - 0.12f, 0.95f, zc + 0.1f, 0.3f, 0.12f, 0.26f, "#4F6E33");
            Ball("SpineFern", Story43Geometry.SpineX + 0.14f, 0.97f, zc - 0.12f, 0.22f, 0.16f, 0.22f, "#5F8A3E");
            // A short rope-lashed log on top (kept under ~1 m so the pans stay visible).
            var logT = Cyl("SpineLog", Story43Geometry.SpineX, 0.99f, zc, 0.12f, d * 0.8f, "#6A4C30");
            logT.localRotation = Quaternion.Euler(90f, 0f, 0f);
            Cyl("SpineRope", Story43Geometry.SpineX, 0.99f, zc + 0.12f, 0.15f, 0.05f, "#C9A86A").localRotation = Quaternion.Euler(90f, 0f, 0f);
        }

        // ------------------------------------------------------------------ north rope fence + torches

        private void BuildNorthFence()
        {
            float z = Course.halfZ + 0.45f;
            float[] posts = { -5.4f, -2.7f, 0f, 2.7f, 5.4f };
            for (int i = 0; i < posts.Length; i++)
            {
                float h = 1.9f + 0.25f * (i % 2);
                Cyl("FencePost", posts[i], (h - 0.6f) * 0.5f, z, 0.24f, h + 0.6f, "#7A5A3A");
                Cyl("FencePostCap", posts[i], h - 0.08f, z, 0.27f, 0.06f, "#8D6B47");
                Cyl("RopeCoil", posts[i], h - 0.35f, z, 0.29f, 0.12f, "#C9A86A");
                Cyl("RopeCoil", posts[i], h - 0.55f, z, 0.28f, 0.08f, "#B9985A");
                if (i == posts.Length - 1) continue;
                // Sagging rope: two angled segments per span.
                float x0 = posts[i], x1 = posts[i + 1];
                float y0 = h - 0.45f, sag = 0.35f;
                float mx = (x0 + x1) * 0.5f;
                Rope(new Vector3(x0, y0, z), new Vector3(mx, y0 - sag, z));
                Rope(new Vector3(mx, y0 - sag, z), new Vector3(x1, y0, z));
            }

            Torch(new Vector3(-Course.halfX - 0.35f, 0f, Course.halfZ + 0.2f), 1.75f, 0f);
            Torch(new Vector3(Course.halfX + 0.35f, 0f, Course.halfZ + 0.2f), 1.75f, 1.3f);
            Torch(new Vector3(-Course.halfX - 0.4f, 0f, -0.4f), 1.35f, 2.1f);
            Torch(new Vector3(Course.halfX + 0.4f, 0f, 0.9f), 1.35f, 3.4f);
        }

        private void Rope(Vector3 a, Vector3 b)
        {
            Vector3 mid = (a + b) * 0.5f;
            Vector3 dir = b - a;
            var seg = Cyl("Rope", mid.x, mid.y, mid.z, 0.045f, dir.magnitude, "#C2A066");
            seg.localRotation = Quaternion.FromToRotation(Vector3.up, dir.normalized);
        }

        private void Torch(Vector3 basePos, float height, float phase)
        {
            var g = Group("Torch", basePos);
            Cyl("TorchPole", 0f, (height - 0.6f) * 0.5f, 0f, 0.12f, height + 0.6f, "#5E4329", g);
            Cyl("TorchBowl", 0f, height + 0.05f, 0f, 0.26f, 0.14f, "#3C3A36", g);
            var flameMat = Mat("#FFB347", 0.1f);
            flameMat.EnableKeyword("_EMISSION");
            flameMat.SetColor("_EmissionColor", new Color(1.6f, 0.75f, 0.2f));
            var flame = Shape(PrimitiveType.Sphere, "TorchFlame", new Vector3(0f, height + 0.22f, 0f), new Vector3(0.2f, 0.34f, 0.2f), flameMat, g);
            var core = Shape(PrimitiveType.Sphere, "TorchCore", new Vector3(0f, height + 0.17f, 0f), new Vector3(0.12f, 0.18f, 0.12f), Mat("#FFE59A", 0.1f), g);
            var light = PointLight("TorchLight", new Vector3(0f, height + 0.35f, 0f), Oc2Palette.Hex("#FFAE5C"), 1.5f, 4.6f, g);
            AddTicker(_ =>
            {
                float t = _time * 7.3f + phase * 5f;
                float f = 0.86f + 0.09f * Mathf.Sin(t) + 0.05f * Mathf.Sin(t * 2.37f + 1.1f);
                if (light != null) light.intensity = 1.5f * f;
                if (flame != null) flame.localScale = new Vector3(0.2f, 0.34f * f, 0.2f);
                if (core != null) core.localScale = new Vector3(0.12f, 0.18f * (2f - f), 0.12f);
            });
        }

        // ------------------------------------------------------------------ backdrop (north)

        private void BuildBackdrop()
        {
            Material rock = Catalog != null && Catalog.mineDarkRockMat != null ? Catalog.mineDarkRockMat : Mat("#3E4637");
            // Mossy cliff behind the fence.
            float[,] cliffs =
            {
                { -8.5f, 6.6f, 3.8f, 3.2f }, { -4.6f, 7.0f, 4.2f, 2.6f }, { -0.4f, 7.3f, 4.6f, 3.0f },
                { 3.8f, 7.0f, 4.0f, 2.4f }, { 8.2f, 6.5f, 4.4f, 3.4f }
            };
            for (int i = 0; i < cliffs.GetLength(0); i++)
            {
                var c = Box("Cliff", new Vector3(cliffs[i, 0], cliffs[i, 3] * 0.5f - 0.6f, cliffs[i, 1]), new Vector3(cliffs[i, 2], cliffs[i, 3], 2.2f), rock);
                c.localRotation = Quaternion.Euler(0f, (i - 2) * 6f, 0f);
                Box("CliffMoss", cliffs[i, 0], cliffs[i, 3] - 0.58f, cliffs[i, 1] - 0.1f, cliffs[i, 2] + 0.1f, 0.12f, 2.1f, i % 2 == 0 ? "#4A6634" : "#56743A");
            }
            // Bank between the fence and the cliff.
            BoxTex("NorthBank", 0f, -0.2f, Course.halfZ + 1.6f, 24f, 0.5f, 2.6f, "#3F4F33", "ocher");
            for (int i = 0; i < 9; i++)
            {
                float x = -8f + i * 2f + (i % 2) * 0.4f;
                Ball("Fern", x, 0.18f, Course.halfZ + 1.5f + (i % 3) * 0.35f, 0.7f, 0.42f, 0.6f, i % 2 == 0 ? "#4C7234" : "#5D853C");
            }

            SwampTree(-6.9f, 4.9f, 1.0f, 0f);
            SwampTree(6.6f, 5.2f, 1.1f, 40f);
            SwampTree(1.4f, 6.0f, 0.85f, 75f);

            // Canvas tent tucked behind the north-west fence.
            var tent = Group("Tent", new Vector3(-3.6f, 0.05f, Course.halfZ + 2.1f));
            var l = Box("TentFlapL", -0.42f, 0.55f, 0f, 0.06f, 1.25f, 1.6f, "#B59B6A", tent);
            l.localRotation = Quaternion.Euler(0f, 0f, -33f);
            var r = Box("TentFlapR", 0.42f, 0.55f, 0f, 0.06f, 1.25f, 1.6f, "#A88E5E", tent);
            r.localRotation = Quaternion.Euler(0f, 0f, 33f);
            var ridge = Cyl("TentRidge", 0f, 1.08f, 0f, 0.07f, 1.8f, "#6A4C30", tent);
            ridge.localRotation = Quaternion.Euler(90f, 0f, 0f);
        }

        private void SwampTree(float x, float z, float scale, float yaw)
        {
            var g = Group("SwampTree", new Vector3(x, 0f, z));
            g.localRotation = Quaternion.Euler(0f, yaw, 0f);
            g.localScale = Vector3.one * scale;
            Cyl("Trunk", 0f, 1.7f, 0f, 0.75f, 3.8f, "#4B3826", g);
            for (int i = 0; i < 4; i++)
            {
                float a = i * 90f + 20f;
                var root = Cyl("TrunkRoot", Mathf.Sin(a * Mathf.Deg2Rad) * 0.45f, 0.15f, Mathf.Cos(a * Mathf.Deg2Rad) * 0.45f, 0.24f, 1.1f, "#45331F", g);
                root.localRotation = Quaternion.Euler(Mathf.Cos(a * Mathf.Deg2Rad) * 50f, 0f, -Mathf.Sin(a * Mathf.Deg2Rad) * 50f);
            }
            var branch = Cyl("Branch", 0.6f, 3.3f, 0f, 0.3f, 1.6f, "#4B3826", g);
            branch.localRotation = Quaternion.Euler(0f, 0f, -55f);
            Ball("Canopy", 0f, 4.2f, 0f, 3.0f, 1.6f, 2.6f, "#2F4A28", g);
            Ball("Canopy", 1.2f, 3.8f, 0.4f, 2.0f, 1.2f, 1.9f, "#3A5A2E", g);
            Ball("Canopy", -1.0f, 3.9f, -0.3f, 1.8f, 1.1f, 1.8f, "#365329", g);
            // Hanging moss strands.
            for (int i = 0; i < 4; i++)
            {
                Box("HangingMoss", -0.9f + i * 0.6f, 3.0f, 0.9f - (i % 2) * 1.6f, 0.06f, 0.9f, 0.06f, "#6E8C4A", g);
            }
        }

        // ------------------------------------------------------------------ west bank: campfire + campers

        private void BuildWestCamp()
        {
            float bankX = -Course.halfX - 2.4f;
            BoxTex("WestBank", bankX, -0.18f, 0.6f, 3.8f, 0.46f, 6.4f, "#46553A", "ocher");
            Box("WestBankMoss", bankX, 0.05f, 0.6f, 3.6f, 0.04f, 6.2f, "#4E6B35");

            // Ruined mossy wall on the north half of the bank.
            Box("RuinWall", -Course.halfX - 0.85f, 0.55f, 3.0f, 0.4f, 1.1f, 1.4f, "#5F6553");
            Box("RuinWallMoss", -Course.halfX - 0.85f, 1.12f, 3.0f, 0.46f, 0.08f, 1.44f, "#55703A");
            Box("RuinBlock", -Course.halfX - 0.9f, 0.22f, 0.3f, 0.5f, 0.44f, 0.5f, "#5F6553").localRotation = Quaternion.Euler(0f, 18f, 0f);

            // Campfire.
            Vector3 fire = new Vector3(-7.4f, 0.07f, 1.2f);
            var g = Group("Campfire", fire);
            for (int i = 0; i < 8; i++)
            {
                float a = i * Mathf.PI / 4f;
                Ball("FireStone", Mathf.Cos(a) * 0.42f, 0.05f, Mathf.Sin(a) * 0.42f, 0.2f, 0.14f, 0.18f, i % 2 == 0 ? "#6B6E62" : "#5A5D52", g);
            }
            for (int i = 0; i < 3; i++)
            {
                var logT = Cyl("FireLog", 0f, 0.12f, 0f, 0.1f, 0.7f, "#5A3E26", g);
                logT.localRotation = Quaternion.Euler(70f, i * 60f, 0f);
            }
            var fireMat = Mat("#FF9A3C", 0.1f);
            fireMat.EnableKeyword("_EMISSION");
            fireMat.SetColor("_EmissionColor", new Color(1.8f, 0.7f, 0.15f));
            var flame = Shape(PrimitiveType.Sphere, "CampFlame", new Vector3(0f, 0.36f, 0f), new Vector3(0.36f, 0.55f, 0.36f), fireMat, g);
            var light = PointLight("CampfireLight", new Vector3(0f, 0.9f, 0f), Oc2Palette.Hex("#FF9F50"), 2.1f, 5.5f, g);
            AddTicker(_ =>
            {
                float t = _time * 5.1f;
                float f = 0.84f + 0.1f * Mathf.Sin(t) + 0.06f * Mathf.Sin(t * 2.9f + 0.7f);
                if (light != null) light.intensity = 2.1f * f;
                if (flame != null) flame.localScale = new Vector3(0.36f * (1.1f - f * 0.1f), 0.55f * f, 0.36f);
            });

            // Campers around the fire on project BistroStools (seated visitor FBX), facing the flames.
            CamperAt(fire, new Vector3(-0.95f, 0f, 0.55f), Oc2Palette.Hex("#C0563E"));
            CamperAt(fire, new Vector3(0.95f, 0f, 0.6f), Oc2Palette.Hex("#3E7BA8"));
            CamperAt(fire, new Vector3(-0.2f, 0f, 1.15f), Oc2Palette.Hex("#D9A23B"));

            // Supplies: barrels and crates near the west belt (all under 1 m).
            Barrel(-6.5f, -1.5f);
            Barrel(-6.95f, -1.95f);
            Box("SupplyCrate", -7.6f, 0.27f, -1.6f, 0.5f, 0.5f, 0.5f, "#8A6A42").localRotation = Quaternion.Euler(0f, 12f, 0f);
            Box("SupplyCrate", -7.55f, 0.72f, -1.6f, 0.4f, 0.4f, 0.4f, "#977450").localRotation = Quaternion.Euler(0f, -9f, 0f);
            // Bundle of firewood.
            for (int i = 0; i < 4; i++)
            {
                var wood = Cyl("Firewood", -8.3f, 0.12f + (i / 2) * 0.12f, 0.1f + (i % 2) * 0.13f, 0.11f, 0.8f, "#6A4C30");
                wood.localRotation = Quaternion.Euler(0f, 0f, 90f);
            }
        }

        private void CamperAt(Vector3 fire, Vector3 offset, Color cushion)
        {
            Vector3 p = fire + offset;
            p.y = 0.05f;
            Vector3 toFire = fire - p;
            float yaw = Mathf.Atan2(toFire.x, toFire.z) * Mathf.Rad2Deg;
            SeatedDiner(p, yaw, cushion);
        }

        private void Barrel(float x, float z)
        {
            Cyl("Barrel", x, 0.38f, z, 0.46f, 0.66f, "#6E4E30");
            Cyl("BarrelBand", x, 0.2f, z, 0.48f, 0.04f, "#3A3530");
            Cyl("BarrelBand", x, 0.56f, z, 0.48f, 0.04f, "#3A3530");
            Cyl("BarrelLid", x, 0.72f, z, 0.42f, 0.02f, "#7E5C3A");
        }

        // ------------------------------------------------------------------ east bank: waterwheel + fishing rack

        private void BuildEastBank()
        {
            float bankX = Course.halfX + 1.6f;
            BoxTex("EastBank", bankX, -0.2f, 3.0f, 2.6f, 0.42f, 3.0f, "#46553A", "ocher");
            Box("EastBankMoss", bankX, 0.02f, 3.0f, 2.4f, 0.04f, 2.8f, "#4E6B35");

            // Fishing rack on the bank.
            var rack = Group("FishingRack", new Vector3(Course.halfX + 1.5f, 0f, 2.6f));
            Cyl("RackPost", -0.6f, 0.75f, 0f, 0.1f, 1.5f, "#6A4C30", rack);
            Cyl("RackPost", 0.6f, 0.75f, 0f, 0.1f, 1.5f, "#6A4C30", rack);
            Cyl("RackBar", 0f, 1.45f, 0f, 0.07f, 1.4f, "#6A4C30", rack).localRotation = Quaternion.Euler(0f, 0f, 90f);
            for (int i = 0; i < 4; i++)
            {
                float x = -0.42f + i * 0.28f;
                Box("RackString", x, 1.3f, 0f, 0.015f, 0.26f, 0.015f, "#C9A86A", rack);
                Ball("DriedFish", x, 1.08f, 0f, 0.1f, 0.28f, 0.06f, i % 2 == 0 ? "#9DB0B8" : "#B4A27A", rack);
            }

            // Waterwheel in the swamp driving the belt (its shaft runs into a bearing in the east kerb).
            float wheelX = Course.halfX + 1.25f;
            float wheelZ = -0.9f;
            var wheel = Group("Waterwheel", new Vector3(wheelX, 0.3f, wheelZ));
            for (int i = 0; i < 8; i++)
            {
                float a = i * 45f;
                var spoke = Box("WheelSpoke", 0f, 0f, 0f, 0.07f, 1.7f, 0.08f, "#6A4C30", wheel);
                spoke.localRotation = Quaternion.Euler(a, 0f, 0f);
                var paddle = Box("WheelPaddle", 0f, 0.82f, 0f, 0.42f, 0.06f, 0.3f, "#7E5C3A", wheel);
                paddle.localPosition = Quaternion.Euler(a, 0f, 0f) * new Vector3(0f, 0.82f, 0f);
                paddle.localRotation = Quaternion.Euler(a, 0f, 0f);
            }
            Cyl("WheelHub", 0f, 0f, 0f, 0.26f, 0.5f, "#4B3826", wheel).localRotation = Quaternion.Euler(0f, 0f, 90f);
            var shaft = Cyl("WheelShaft", (Course.halfX + 0.1f + wheelX) * 0.5f, 0.3f, wheelZ, 0.1f, wheelX - Course.halfX + 0.2f, "#3F4448");
            shaft.localRotation = Quaternion.Euler(0f, 0f, 90f);
            Box("WheelBearing", Course.halfX + 0.05f, 0.3f, wheelZ, 0.22f, 0.3f, 0.3f, "#4C5A52");
            AddTicker(dt => wheel.localRotation = Quaternion.Euler(_time * 38f, 0f, 0f));

            // Low supplies on a small south-east landing.
            Box("EastLanding", Course.halfX + 1.0f, -0.12f, -2.4f, 1.4f, 0.3f, 1.2f, "#6B5236");
            Barrel(6.3f, -2.6f);
            Box("SupplyCrate", 6.85f, 0.25f, -2.2f, 0.46f, 0.46f, 0.46f, "#8A6A42").localRotation = Quaternion.Euler(0f, 24f, 0f);
        }

        // ------------------------------------------------------------------ fireflies

        private void BuildFireflies()
        {
            var mat = Mat("#EEF58A", 0.1f);
            mat.EnableKeyword("_EMISSION");
            mat.SetColor("_EmissionColor", new Color(1.2f, 1.35f, 0.45f));
            float[,] spots =
            {
                { -6.8f, 1.6f, 3.0f }, { -7.6f, 1.2f, -0.6f }, { 6.9f, 1.4f, 1.6f }, { 7.4f, 1.8f, -2.0f },
                { -3.2f, 1.9f, 4.6f }, { 0.8f, 2.2f, 4.9f }, { 4.4f, 1.7f, 4.4f }, { -5.4f, 0.9f, -4.6f },
                { 2.2f, 0.8f, -4.9f }, { -1.4f, 0.7f, -5.2f }, { 8.2f, 1.2f, 0.4f }, { -8.6f, 1.5f, 2.2f }
            };
            for (int i = 0; i < spots.GetLength(0); i++)
            {
                Vector3 home = new Vector3(spots[i, 0], spots[i, 1], spots[i, 2]);
                var fly = Shape(PrimitiveType.Sphere, "Firefly", home, Vector3.one * 0.06f, mat);
                float ph = i * 1.7f;
                float sp = 0.6f + 0.13f * (i % 4);
                AddTicker(_ =>
                {
                    if (fly == null) return;
                    float t = _time * sp + ph;
                    fly.localPosition = home + new Vector3(Mathf.Sin(t) * 0.35f, Mathf.Sin(t * 1.7f) * 0.18f, Mathf.Cos(t * 0.8f) * 0.3f);
                    float glow = 0.5f + 0.5f * Mathf.Sin(t * 3.1f);
                    fly.localScale = Vector3.one * (0.035f + 0.035f * glow);
                });
            }
        }
    }
}
