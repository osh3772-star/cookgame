using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private static readonly Color[] DishColors =
        {
            Oc2Palette.Hex("#F28B5B"), Oc2Palette.Hex("#F5A3A3"), Oc2Palette.Hex("#C0392B"), Oc2Palette.Hex("#3FA34D"), Oc2Palette.Hex("#F6D04D"),
        };

        // Lid hinge: the lid swings open about the plate's far rim (away from
        // the camera, which always looks from -Z), so an open lid never sits
        // between the camera and the dish.
        private const float LidHingeZ = 0.36f, LidOpenDeg = 105f;

        private Transform _orderSign;
        private Transform _orderDish;
        private int _orderKey = -1;

        private void BuildSushi(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#F2E6D0");
            Floor(Oc2Palette.Hex("#E8DCC8"), 40f, 0f);
            for (int i = 0; i < 64; i++)
            {
                Vector2 p = SushiMemoryGame.BeltPoint(i / 64f);
                Vector2 t = SushiMemoryGame.BeltPoint((i + 1) / 64f) - p;
                var seg = Art("MgBeltSegment", new Vector3(p.x, 0f, p.y));
                if (seg == null)
                    seg = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(p.x, 0.25f, p.y), new Vector3(0.95f, 0.5f, 0.55f), Oc2Palette.Hex("#3A3A40"), 0.6f, 0.4f);
                seg.transform.rotation = Quaternion.LookRotation(new Vector3(t.x, 0f, t.y)) * Quaternion.Euler(0f, 90f, 0f);
            }
            var mat = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, 0.02f, 0f), new Vector3(SushiMemoryGame.BeltA * 1.55f, 0.02f, SushiMemoryGame.BeltB * 1.5f), Oc2Palette.Hex("#D9B48A"), 0.3f);
            MgEnvironment.Surface(mat, MgGround.Tatami, "#B9AC7E", "#DCD0A2", Vector2.one, 0.2f);   // one tatami mat inside the belt

            // Floating order sign above the far side of the floor: shows the
            // ordered dish once the order is called (hidden while memorising).
            _orderSign = new GameObject("OrderSign").transform;
            _orderSign.SetParent(_root, false);
            _orderSign.localPosition = new Vector3(0f, 2.6f, 1.2f);
            var board = MgVisuals.Prim(PrimitiveType.Cylinder, _orderSign, Vector3.zero, new Vector3(1.5f, 0.04f, 1.5f), Color.white, 0.5f, 0f, 0f, "Board");
            board.transform.localRotation = Quaternion.Euler(-55f, 0f, 0f);
            var rim = MgVisuals.Prim(PrimitiveType.Cylinder, _orderSign, Vector3.zero, new Vector3(1.62f, 0.03f, 1.62f), MgVisuals.Gold, 0.6f, 0.6f, 0.6f, "Rim");
            rim.transform.localRotation = Quaternion.Euler(-55f, 0f, 0f);
            rim.transform.localPosition = new Vector3(0f, -0.01f, 0.012f);
            _orderSign.gameObject.SetActive(false);

            BuildSushiBar();
        }

        // ------------------------------------------------------------------
        // Set dressing: a cosy sushi bar around the belt
        // ------------------------------------------------------------------

        private Transform[] _sushiSway;   // noren panels (0-4) and red chochin (5-6), swayed in DressSushi

        /// <summary>
        /// Presentation-only set around the belt: a wooden dining floor, the itamae's
        /// counter under a noren gate with red chochin on the far side, a steamer stall,
        /// a grill stall and a cherry tree in the far corners, tatami dining nooks with
        /// lanterns, urns, planters and bamboo fences on the sides, and low gravel
        /// gardens with stone lanterns in the camera-side corners.
        /// Camera (0, 12, -8.5) looking at (0, 0, 0.3), fov 42: the ground view spans
        /// z -5.2 (bottom) to 10 (top), x +-7.9 at the bottom to +-14 at the top. The
        /// belt, plates and open lids stay inside |x| &lt; 5.7, z -3.9..4.1, so tall things
        /// stand at z &gt;= 4.4 (far side) or |x| &gt;= 6.3 (sides); below z = -3 only
        /// things under 0.6 m. The order sign (0, 2.6, 1.2) is in front of all of it.
        /// StageCraft props face local +z (yaw 180 faces the camera).
        /// Fixed positions and Jitter only: identical on host and guest.
        /// </summary>
        private void BuildSushiBar()
        {
            const float D = 0.01f;    // top of the wooden dining floor
            const float G = -0.01f;   // top of the tiled kitchen floor beyond its far sill
            Color darkWood = Oc2Palette.Hex("#4A2E22");
            Color stone = Oc2Palette.Hex("#A8A296");
            Color bambooA = Oc2Palette.Hex("#A3B766"), bambooB = Oc2Palette.Hex("#BFC97C"), bambooTie = Oc2Palette.Hex("#6E7D42");
            Color lampWarm = Oc2Palette.Hex("#FFC46B");

            GameObject SProp(string name, float x, float y, float z, float s, float yaw) => Prop(name, new Vector3(x, y, z), s, yaw);
            GameObject SBox(Vector3 pos, Vector3 size, Color c, string name, float smooth = 0.3f, float glow = 0f)
                => MgVisuals.Prim(PrimitiveType.Cube, _root, pos, size, c, smooth, 0f, glow, name);
            GameObject SCyl(Vector3 pos, Vector3 size, Color c, string name, float smooth = 0.3f, float glow = 0f)
                => MgVisuals.Prim(PrimitiveType.Cylinder, _root, pos, size, c, smooth, 0f, glow, name);
            GameObject SBall(Vector3 pos, Vector3 size, Color c, string name, float smooth = 0.3f, float glow = 0f)
                => MgVisuals.Prim(PrimitiveType.Sphere, _root, pos, size, c, smooth, 0f, glow, name);

            // Bamboo fence: posts (thicker dark end posts) tied to two rails; a, b on the floor.
            void Fence(Vector3 a, Vector3 b, float h, int seed)
            {
                Vector3 d = b - a;
                float len = d.magnitude;
                int n = Mathf.Max(2, Mathf.RoundToInt(len / 0.38f) + 1);
                for (int k = 0; k < n; k++)
                {
                    Vector3 p = Vector3.Lerp(a, b, k / (n - 1f));
                    bool end = k == 0 || k == n - 1;
                    float ph = end ? h * 1.08f : h * Jitter(seed + k, 0.84f, 1.02f);
                    float w = end ? 0.11f : 0.065f;
                    SCyl(new Vector3(p.x, D + ph * 0.5f, p.z), new Vector3(w, ph * 0.5f, w), end ? darkWood : (k % 2 == 0 ? bambooA : bambooB), "BambooPost", 0.45f);
                }
                var along = Quaternion.LookRotation(d / len) * Quaternion.Euler(90f, 0f, 0f);   // cylinder axis along the fence
                for (int r = 0; r < 2; r++)
                    SCyl((a + b) * 0.5f + new Vector3(0f, D + h * (r == 0 ? 0.32f : 0.74f), 0f), new Vector3(0.05f, len * 0.5f, 0.05f), bambooTie, "BambooRail", 0.4f)
                        .transform.localRotation = along;
            }

            // Stone lantern (toro), 0.55 m: low enough for the camera-side corners.
            void StoneLantern(float x, float z)
            {
                SCyl(new Vector3(x, D + 0.03f, z), new Vector3(0.36f, 0.03f, 0.36f), stone, "ToroBase", 0.2f);
                SCyl(new Vector3(x, D + 0.16f, z), new Vector3(0.13f, 0.1f, 0.13f), stone, "ToroPost", 0.2f);
                SBox(new Vector3(x, D + 0.34f, z), new Vector3(0.24f, 0.16f, 0.24f), Oc2Palette.Hex("#FFD9A0"), "ToroLight", 0.3f, 1.1f);
                SBox(new Vector3(x, D + 0.45f, z), new Vector3(0.4f, 0.06f, 0.4f), stone, "ToroCap", 0.2f).transform.localRotation = Quaternion.Euler(0f, 45f, 0f);
                SBall(new Vector3(x, D + 0.5f, z), new Vector3(0.1f, 0.08f, 0.1f), stone, "ToroKnob", 0.2f);
            }

            // Sake barrel (taru), 0.49 m tall, base at y.
            void Barrel(float x, float y, float z)
            {
                SCyl(new Vector3(x, y + 0.24f, z), new Vector3(0.5f, 0.24f, 0.5f), Oc2Palette.Hex("#D8B98A"), "SakeBarrel", 0.25f);
                SCyl(new Vector3(x, y + 0.34f, z), new Vector3(0.53f, 0.03f, 0.53f), Oc2Palette.Hex("#B0843F"), "BarrelRope", 0.2f);
                SCyl(new Vector3(x, y + 0.483f, z), new Vector3(0.42f, 0.005f, 0.42f), Oc2Palette.Hex("#9C6B42"), "BarrelLid", 0.2f);
            }

            // Raised tatami platform (zashiki) with a dining set.
            void Nook(float x, float z, float yaw)
            {
                SBox(new Vector3(x, 0.04f, z), new Vector3(3.16f, 0.08f, 2.16f), darkWood, "ZashikiBase");
                var tatami = SBox(new Vector3(x, 0.08f, z), new Vector3(3f, 0.04f, 2f), Oc2Palette.Hex("#D2C595"), "Zashiki", 0.2f);
                MgEnvironment.Surface(tatami, MgGround.Tatami, "#B5A878", "#DDD2A4", new Vector2(3.3f, 1f), 0.2f);
                SProp("TerraceDiningSet", x, 0.1f, z, 1f, yaw);
            }

            // --- Floor: wooden dining floor under the belt and the side nooks, a dark sill
            // where it meets the tiled kitchen floor of the far side.
            var deck = SBox(new Vector3(0f, -0.02f, -0.8f), new Vector3(21.6f, 0.06f, 11.6f), Oc2Palette.Hex("#B07E4C"), "SushiFloor");
            MgEnvironment.Surface(deck, MgGround.Planks, "#8C5D37", "#C59660", new Vector2(6f, 5.2f), 0.3f);
            SBox(new Vector3(0f, 0.01f, 5f), new Vector3(21.84f, 0.08f, 0.24f), darkWood, "FloorSill");
            for (int sd = -1; sd <= 1; sd += 2)
                SBox(new Vector3(sd * 10.8f, 0.01f, -0.8f), new Vector3(0.24f, 0.08f, 11.6f), darkWood, "FloorSill");

            // --- Far side landmark: the itamae's counter (service hatch between galley benches)
            // with a rice tub, a cutting board and cookware on top.
            const float cz = 5.75f, cs = 1.15f, top = G + 0.74f * cs;
            SProp("ServiceHatch", 0f, G, cz, cs, 180f);
            SProp("GalleyBench", -2.265f, G, cz, cs, 180f);
            SProp("GalleyBench", -1.135f, G, cz, cs, 180f);
            SProp("GalleyBench", 1.135f, G, cz, cs, 180f);
            SProp("GalleyBench", 2.265f, G, cz, cs, 180f);
            SProp("CopperStockpot", -2.265f, top, 5.7f, 1.4f, 20f);
            SProp("WireFryBasket", 2.265f, top, 5.68f, 1.5f, -30f);
            SCyl(new Vector3(-1.135f, top + 0.06f, 5.66f), new Vector3(0.62f, 0.06f, 0.62f), Oc2Palette.Hex("#C9955B"), "RiceTub");
            SCyl(new Vector3(-1.135f, top + 0.118f, 5.66f), new Vector3(0.54f, 0.004f, 0.54f), Oc2Palette.Hex("#F7F2E6"), "Rice", 0.2f);
            SBox(new Vector3(1.135f, top + 0.02f, 5.62f), new Vector3(0.7f, 0.04f, 0.4f), Oc2Palette.Hex("#E2C597"), "CuttingBoard");

            // Noren gate over the counter: two posts, a beam, a slate roof sloping toward the camera.
            for (int sd = -1; sd <= 1; sd += 2)
                SBox(new Vector3(sd * 3.05f, G + 1.255f, cz), new Vector3(0.18f, 2.51f, 0.18f), darkWood, "GatePost");
            SBox(new Vector3(0f, 2.35f, cz), new Vector3(7.2f, 0.18f, 0.22f), darkWood, "GateBeam");
            SBox(new Vector3(0f, 2.58f, 6f), new Vector3(7.7f, 0.1f, 1.2f), Oc2Palette.Hex("#435066"), "GateRoof", 0.45f).transform.localRotation = Quaternion.Euler(-12f, 0f, 0f);

            // Indigo noren panels hang from pivots under the beam (swayed in DressSushi), a white crest in the middle.
            _sushiSway = new Transform[7];
            Color indigo = Oc2Palette.Hex("#2D3F6E");
            for (int k = 0; k < 5; k++)
            {
                var pivot = new GameObject("NorenPivot").transform;
                pivot.SetParent(_root, false);
                pivot.localPosition = new Vector3((k - 2) * 1.18f, 2.26f, cz - 0.135f);
                MgVisuals.Prim(PrimitiveType.Cube, pivot, new Vector3(0f, -0.31f, 0f), new Vector3(1.1f, 0.62f, 0.025f), indigo, 0.2f, 0f, 0f, "Noren");
                _sushiSway[k] = pivot;
            }
            MgVisuals.Prim(PrimitiveType.Cylinder, _sushiSway[2], new Vector3(0f, -0.3f, -0.016f), new Vector3(0.36f, 0.004f, 0.36f), Oc2Palette.Hex("#F4EEE2"), 0.3f, 0f, 0f, "NorenCrest")
                .transform.localRotation = Quaternion.Euler(90f, 0f, 0f);

            // Red paper chochin hanging from the beam just outside the posts (emissive; the counter light below does the lighting).
            Color chochin = Oc2Palette.Hex("#E0483A"), capColor = Oc2Palette.Hex("#2A2220");
            for (int sd = -1, n = 5; sd <= 1; sd += 2, n++)
            {
                var pivot = new GameObject("ChochinPivot").transform;
                pivot.SetParent(_root, false);
                pivot.localPosition = new Vector3(sd * 3.4f, 2.26f, cz - 0.13f);
                MgVisuals.Prim(PrimitiveType.Cylinder, pivot, new Vector3(0f, -0.04f, 0f), new Vector3(0.025f, 0.04f, 0.025f), capColor, 0.3f, 0f, 0f, "ChochinCord");
                MgVisuals.Prim(PrimitiveType.Cylinder, pivot, new Vector3(0f, -0.1f, 0f), new Vector3(0.22f, 0.025f, 0.22f), capColor, 0.3f, 0f, 0f, "ChochinCap");
                MgVisuals.Prim(PrimitiveType.Sphere, pivot, new Vector3(0f, -0.38f, 0f), new Vector3(0.42f, 0.54f, 0.42f), chochin, 0.35f, 0f, 0.9f, "Chochin");
                MgVisuals.Prim(PrimitiveType.Cylinder, pivot, new Vector3(0f, -0.66f, 0f), new Vector3(0.22f, 0.025f, 0.22f), capColor, 0.3f, 0f, 0f, "ChochinCap");
                _sushiSway[n] = pivot;
            }
            Glow(new Vector3(0f, 1.5f, 4.7f), Oc2Palette.Hex("#FFCB8E"), 5f, 1.8f);   // light 1: the counter and noren

            // Paper lanterns along the far edge of the floor, stone urns between the gate and the stalls.
            for (int sd = -1; sd <= 1; sd += 2)
            {
                SProp("ArcadeLantern", sd * 4.9f, D, 4.35f, 1.6f, 180f + sd * 15f);   // front turned a little toward the middle
                Glow(new Vector3(sd * 4.9f, 0.95f, 4.2f), lampWarm, 4.5f, 2.6f, 0.2f);   // lights 2-3
                SProp("StoneKitchenUrn", sd * 4f, G, 5.95f, 0.95f, Jitter(3301 + sd, 0f, 360f));
            }

            // Far corners: a bamboo-steamer stall (left) and a grill stall (right), turned slightly toward the belt.
            SProp("BambooSteamPier", -6.6f, G, 6.7f, 1.12f, 165f);
            SProp("EmberPier", 6.6f, G, 6.7f, 1.12f, 195f);
            Glow(new Vector3(6.5f, 1.1f, 6.1f), Oc2Palette.Hex("#FF7A3D"), 3.5f, 2.2f, 0.3f);   // light 4: grill embers
            SProp("StoneKitchenUrn", -9.3f, G, 5.75f, 1.1f, 40f);

            // Right far corner: a cherry tree (where the arena's falling petals come from), petals drifted on the floor.
            SCyl(new Vector3(9.6f, G + 1f, 5.6f), new Vector3(0.3f, 1f, 0.3f), Oc2Palette.Hex("#6B4436"), "SakuraTrunk", 0.2f)
                .transform.localRotation = Quaternion.Euler(0f, 0f, 7f);
            SBall(new Vector3(9.45f, 2.5f, 5.6f), new Vector3(2.3f, 1.45f, 2.1f), Oc2Palette.Hex("#F5B2C5"), "SakuraBloom");
            SBall(new Vector3(8.6f, 2.25f, 5.35f), new Vector3(1.4f, 1f, 1.3f), Oc2Palette.Hex("#F09AB3"), "SakuraBloom");
            SBall(new Vector3(10.3f, 2.3f, 5.9f), new Vector3(1.5f, 1.05f, 1.4f), Oc2Palette.Hex("#F9CAD7"), "SakuraBloom");
            SBall(new Vector3(9.25f, 2.95f, 5.85f), new Vector3(1.35f, 0.9f, 1.25f), Oc2Palette.Hex("#FBD8E1"), "SakuraBloom");
            Color petal = Oc2Palette.Hex("#F7C2D0");
            for (int k = 0; k < 3; k++)
                SBall(new Vector3(8.3f + k * 0.75f, D + 0.008f, 4.4f + Jitter(3311 + k, -0.2f, 0.2f)),
                        new Vector3(Jitter(3314 + k, 0.5f, 0.8f), 0.016f, Jitter(3317 + k, 0.3f, 0.45f)), petal, "PetalDrift")
                    .transform.localRotation = Quaternion.Euler(0f, Jitter(3320 + k, 0f, 180f), 0f);

            // --- Sides: tatami dining nooks, each with a lantern; bamboo fences along the outer edge.
            Nook(-8.4f, 1.9f, 80f);
            Nook(8.4f, 1.7f, 260f);
            SProp("ArcadeLantern", -6.8f, D, 0.2f, 1.6f, 135f);
            Glow(new Vector3(-6.8f, 0.9f, 0.05f), lampWarm, 4.5f, 2.3f, 0.18f);   // light 5
            SProp("ArcadeLantern", 6.9f, D, 3.5f, 1.6f, 225f);
            Glow(new Vector3(6.9f, 0.9f, 3.35f), lampWarm, 4.5f, 2.3f, 0.18f);    // light 6
            Fence(new Vector3(-10.1f, 0f, 1.2f), new Vector3(-10.1f, 0f, 4.8f), 0.8f, 3400);
            Fence(new Vector3(10.1f, 0f, 0.5f), new Vector3(10.1f, 0f, 3.2f), 0.8f, 3440);

            // Left: herb planter by the lantern, two sake barrels lower down.
            SProp("HerbWindowBox", -8.9f, D, -0.4f, 0.85f, 80f);
            Barrel(-7.5f, D, -1.75f);
            Barrel(-8.12f, D, -2.25f);
            // Right: urn and herb planter, a stack of sake barrels behind the nook.
            SProp("StoneKitchenUrn", 7.2f, D, -0.4f, 0.9f, 15f);
            SProp("HerbWindowBox", 8.5f, D, -1.2f, 0.85f, -80f);
            Barrel(9.55f, D, 3.75f);
            Barrel(10.15f, D, 3.95f);
            Barrel(9.85f, D + 0.488f, 3.85f);

            // --- Camera-side corners, low only (< 0.6 m): gravel gardens with rocks, moss,
            // a stone lantern and a ring of short bamboo stakes on the outer rim.
            for (int sd = -1; sd <= 1; sd += 2)
            {
                float gx = sd * 7f, gz = -4.2f;
                var gravel = SCyl(new Vector3(gx, 0.02f, gz), new Vector3(2.8f, 0.01f, 1.9f), Oc2Palette.Hex("#CFC8B8"), "ZenGravel", 0.15f);
                MgEnvironment.Surface(gravel, MgGround.Sand, "#B3AC9C", "#E3DDCF", new Vector2(2.2f, 1.5f), 0.12f);
                SProp("TidalOutcrop", gx + sd * 0.65f, D, gz + 0.1f, 0.36f, Jitter(3500 + sd, 0f, 360f));
                SProp("TidalOutcrop", gx - sd * 0.45f, D, gz - 0.55f, 0.22f, Jitter(3503 + sd, 0f, 360f));
                SBall(new Vector3(gx + sd * 0.1f, D + 0.02f, gz + 0.6f), new Vector3(0.75f, 0.2f, 0.5f), Oc2Palette.Hex("#6F9A4C"), "Moss", 0.2f);
                StoneLantern(sd * 5.85f, -3.75f);
                Glow(new Vector3(sd * 5.85f, 0.45f, -3.75f), Oc2Palette.Hex("#FFC98A"), 3f, 1.6f, 0.25f);   // lights 7-8
                for (int k = 0; k < 5; k++)
                {
                    float a = (sd < 0 ? 175f + k * 24f : 5f - k * 24f) * Mathf.Deg2Rad;
                    float sh = Jitter(3510 + k + sd * 10, 0.28f, 0.38f);
                    SCyl(new Vector3(gx + Mathf.Cos(a) * 1.48f, D + sh * 0.5f, gz + Mathf.Sin(a) * 1.02f), new Vector3(0.055f, sh * 0.5f, 0.055f), k % 2 == 0 ? bambooA : bambooB, "BambooStake", 0.45f);
                }
            }
        }

        /// <summary>Gentle sway of the noren panels and chochin (presentation only, no allocations).</summary>
        private void SwaySushiCloth()
        {
            if (_sushiSway == null) return;
            float t = Time.time;
            for (int i = 0; i < _sushiSway.Length; i++)
            {
                var s = _sushiSway[i];
                if (s == null) continue;
                bool lantern = i >= 5;
                float a = Mathf.Sin(t * 1.3f + i * 0.85f) * (lantern ? 4f : 3f) + Mathf.Sin(t * 2.2f + i * 1.7f) * 1.1f;
                s.localRotation = Quaternion.Euler(a, 0f, lantern ? Mathf.Sin(t * 1.1f + i) * 3f : 0f);
            }
        }

        private void DressSushi(MgFrame f, float dt)
        {
            if (_orderSign == null) return;
            SwaySushiCloth();
            int state = f.header[0];
            bool show = state == SushiMemoryGame.StateOrder || state == SushiMemoryGame.StateResolve;
            _orderSign.gameObject.SetActive(show);
            if (!show) return;
            int dish = f.header[1] % DishColors.Length;
            if (_orderKey != dish || _orderDish == null)
            {
                if (_orderDish != null) Object.Destroy(_orderDish.gameObject);
                _orderKey = dish;
                var holder = new GameObject("OrderDish").transform;
                holder.SetParent(_orderSign, false);
                holder.localRotation = Quaternion.Euler(-55f, 0f, 0f);
                holder.localPosition = new Vector3(0f, 0.03f, -0.02f);
                var d = Child($"MgSushi{dish}", holder, Vector3.zero, 3.2f, 180f);
                if (d == null) MgVisuals.Prim(PrimitiveType.Sphere, holder, new Vector3(0f, 0.15f, 0f), new Vector3(0.9f, 0.4f, 0.6f), DishColors[dish], 0.4f);
                _orderDish = holder;
            }
            _orderSign.localPosition = new Vector3(0f, 2.6f + Mathf.Sin(Time.time * 2f) * 0.08f, 1.2f);
        }

        private void CreateSushi(Transform t, MgEntityView e)
        {
            var plate = Child("MgSushiPlate", t, Vector3.zero);
            if (plate != null)
            {
                var lid = plate.transform.Find("Lid");
                if (lid != null)
                {
                    var ls = lid.gameObject.AddComponent<MgAnimState>();
                    ls.basePos = lid.localPosition;
                    ls.baseRot = lid.localRotation;
                }
            }
            else
            {
                MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.75f, 0.03f, 0.75f), Color.white, 0.7f).name = "Plate";
                MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.05f, 0f), new Vector3(0.72f, 0.55f, 0.72f), Oc2Palette.Hex("#C9CED6"), 0.9f, 0.9f).name = "Lid";
            }
            var glowRing = MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.01f, 0f), new Vector3(0.95f, 0.005f, 0.95f), MgVisuals.Gold, 0.4f, 0f, 1.4f, "MatchGlow");
            glowRing.SetActive(false);
        }

        private static void UpdateSushi(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            bool open = (e.flags & SushiMemoryGame.FlagOpen) != 0;
            bool matched = (e.flags & SushiMemoryGame.FlagMatched) != 0;
            bool known = e.aux != 0xFF;
            var plate = t.Find("MgSushiPlate");
            Transform lid = plate != null ? plate.Find("Lid") : t.Find("Lid");
            if (lid != null)
            {
                var ls = lid.GetComponent<MgAnimState>();
                if (ls != null)
                {
                    ls.t = Mathf.MoveTowards(ls.t, open ? 1f : 0f, dt * 5f);
                    float k = Mathf.SmoothStep(0f, 1f, ls.t);
                    // Rotate the lid about the far rim; +X rotation tips its top away from the camera.
                    var q = Quaternion.Euler(LidOpenDeg * k, 0f, 0f);
                    Vector3 hinge = ls.basePos + new Vector3(0f, 0f, LidHingeZ);
                    lid.localPosition = hinge + q * new Vector3(0f, 0f, -LidHingeZ);
                    lid.localRotation = q * ls.baseRot;
                }
                else lid.gameObject.SetActive(!open);
            }
            var glow = t.Find("MatchGlow");
            if (glow != null) glow.gameObject.SetActive(matched);

            // Dish: spawn the matching sushi model (or the tinted fallback) once its identity is visible.
            int want = open && known ? e.aux % DishColors.Length : -1;
            if (anim == null || anim.key == want) return;
            anim.key = want;
            var old = t.Find("Dish");
            if (old != null) Object.Destroy(old.gameObject);
            if (want < 0) return;
            var dish = MgArt.Spawn($"MgSushi{want}", t, new Vector3(0f, 0.04f, 0f), 1.5f, 180f);
            if (dish == null)
                dish = MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.1f, 0f), new Vector3(0.42f, 0.2f, 0.3f), DishColors[want], 0.4f);
            dish.name = "Dish";
        }
    }
}
