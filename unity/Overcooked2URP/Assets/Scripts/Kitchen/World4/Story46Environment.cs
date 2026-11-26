using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-6 "광산 식당" static scenery (layout from refs/hires/story-4-6, built from primitives + project assets):
    /// two ochre mine ledges over a dark rock mass split by the central chasm (abyss, rock chunks, glowing crystals,
    /// ropes, hanging lantern), the stone footbridge near the south edge, gravel rail beds for the cart rail and the
    /// west supply rail, timber supports / beams / tunnel mouths on the north wall, a rock cliff with crystals on the
    /// west, and the east diner strip (plank floor, brick wall with torches, cloth-dressed tables, miners seated on
    /// BistroStools facing their tables). Everything that moves (cart, wagons, rails, signals) lives in Story46Rig.
    /// </summary>
    public sealed class Story46Environment : World4EnvironmentBase
    {
        private readonly List<Light> _flicker = new List<Light>();
        private readonly List<float> _flickerBase = new List<float>();
        private readonly List<Light> _pulse = new List<Light>();
        private readonly List<float> _pulseBase = new List<float>();
        private readonly List<Material> _ownedMaterials = new List<Material>();
        private Transform _hangingLantern;
        private float _time;

        private Material _ochre, _rock, _timber, _darkTimber, _steel, _brass, _gravel, _rope, _black;
        private Material _blueGlow, _greenGlow, _flame, _lanternGlass;

        private static readonly Color LanternLight = new Color(1f, 0.70f, 0.36f);
        private static readonly Color TorchLight = new Color(1f, 0.58f, 0.24f);
        private static readonly Color BlueCrystalLight = new Color(0.38f, 0.70f, 1f);
        private static readonly Color GreenCrystalLight = new Color(0.42f, 1f, 0.55f);

        protected override void BuildStage()
        {
            SetLighting("#8C6748", "#5C3E28", "#22160E", "#170F0A", 17f, 42f, "#FFD6A4", 1.15f, new Vector3(57f, -28f, 0f), "#86AEDB", 0.34f);
            ResolveMaterials();

            float hx = Course.halfX;
            float hz = Course.halfZ;
            BuildBedrockAndLedges(hx, hz);
            BuildFloorDetail(hx, hz);
            BuildRailBeds(hx, hz);
            BuildBridge();
            BuildChasmDecor(hz);
            BuildNorthWall(hx, hz);
            BuildWestCliff(hx, hz);
            BuildDinerSide(hx, hz);
            BuildSouthCurb(hx, hz);
            AddTicker(Tick);
        }

        // ------------------------------------------------------------------ materials

        private void ResolveMaterials()
        {
            _ochre = Pick(Catalog != null ? Catalog.mineOcherFloorMat : null, "#C68B45");
            _rock = Pick(Catalog != null ? Catalog.mineDarkRockMat : null, "#3B2B22");
            _timber = Pick(Catalog != null ? Catalog.counterTimberMat : null, "#7A4E2A");
            _steel = Pick(Catalog != null ? Catalog.brushedSteelMat : null, "#8E939B");
            _brass = Pick(Catalog != null ? Catalog.brassGoldMat : null, "#C9A13B");
            _darkTimber = Mat("#4E321D", 0.2f);
            _gravel = Mat("#4A3B30", 0.08f);
            _rope = Mat("#C29A62", 0.1f);
            _black = Mat("#070504", 0f);
            _blueGlow = Catalog != null && Catalog.crystalBlueGlowMat != null ? Catalog.crystalBlueGlowMat : Glow("#62B8FF", 2.2f);
            _greenGlow = Catalog != null && Catalog.crystalGreenGlowMat != null ? Catalog.crystalGreenGlowMat : Glow("#68F08A", 2.0f);
            _flame = Glow("#FFB347", 3.2f);
            _lanternGlass = Glow("#FFC872", 2.4f);
        }

        private Material Pick(Material preferred, string fallbackHex) => preferred != null ? preferred : Mat(fallbackHex);

        private Material Glow(string hex, float intensity)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) return Mat(hex, 0.6f);
            var c = Oc2Palette.Hex(hex);
            var m = new Material(shader) { name = "S46Env_Glow" };
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0.7f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownedMaterials.Add(m);
            return m;
        }

        // ------------------------------------------------------------------ floor + chasm

        private void BuildBedrockAndLedges(float hx, float hz)
        {
            float rim = Story46Geometry.ChasmHalfWidth;
            // Deep floor of the abyss and the dark rock mass under both ledges (its inner faces are the chasm walls).
            B("AbyssFloor", 0f, -3.55f, 0f, hx * 2f + 16f, 0.3f, hz * 2f + 14f, _rock);
            B("AbyssShadow", 0f, -2.3f, 0f, rim * 2f, 0.04f, hz * 2f + 1.2f, _black);
            for (int s = -1; s <= 1; s += 2)
            {
                string side = s < 0 ? "W" : "E";
                float width = hx - rim;
                B($"LedgeRock_{side}", s * (rim + width * 0.5f), -1.72f, 0f, width, 3.36f, hz * 2f + 0.6f, _rock);

                float floorOuter = s < 0 ? -Story46Geometry.SupplyStripMaxX : Story46Geometry.DiningStripMinX;
                float fw = floorOuter - rim;
                B($"LedgeFloor_{side}", s * (rim + fw * 0.5f), -0.03f, 0f, fw, 0.06f, hz * 2f, _ochre);
                // Darker worn band along the rim so the drop reads clearly.
                B($"RimBand_{side}", s * (rim + 0.05f), 0.002f, 0f, 0.1f, 0.006f, hz * 2f, Mat("#8E5E2E", 0.15f));
            }
        }

        private void BuildFloorDetail(float hx, float hz)
        {
            // Scattered grey flagstones set flush into the ochre floor (flat decals, not obstacles).
            Material[] stones = { Mat("#9A948A", 0.18f), Mat("#8A857C", 0.18f), Mat("#A9A398", 0.18f) };
            var root = Group("Flagstones", Vector3.zero);
            float rim = Story46Geometry.ChasmHalfWidth + 0.18f;
            int n = 0;
            for (int gx = -7; gx <= 7; gx++)
            {
                for (int gz = -6; gz <= 6; gz++)
                {
                    float h = Hash(gx, gz);
                    if (h > 0.24f) continue;
                    float x = gx * 0.55f + (Hash(gx + 31, gz) - 0.5f) * 0.3f;
                    float z = gz * 0.55f + (Hash(gx, gz + 57) - 0.5f) * 0.3f;
                    float ax = Mathf.Abs(x);
                    if (ax < rim || x < Story46Geometry.SupplyStripMaxX + 0.15f || x > Story46Geometry.DiningStripMinX - 0.15f) continue;
                    if (Mathf.Abs(z) > hz - 0.2f) continue;
                    if (ax < Story46Geometry.CartRailStripHalfX + 0.1f && z > Story46Geometry.CartRailStripMinZ - 0.1f) continue;
                    var tile = Box("Flagstone", new Vector3(x, 0.004f, z),
                        new Vector3(0.2f + 0.14f * Hash(gx + 5, gz + 3), 0.012f, 0.18f + 0.12f * Hash(gx + 9, gz + 1)), stones[n % stones.Length], root);
                    tile.localRotation = Quaternion.Euler(0f, (Hash(gx + 2, gz + 8) - 0.5f) * 50f, 0f);
                    n++;
                }
            }

            // A few rim stones where no station stands on the edge (north of the pots, south of the bridge).
            float[] rimZ = { 1.55f, 1.95f, -3.15f, -3.4f };
            for (int s = -1; s <= 1; s += 2)
            {
                for (int i = 0; i < rimZ.Length; i++)
                {
                    var st = Box("RimStone", new Vector3(s * (Story46Geometry.ChasmHalfWidth + 0.05f), 0.015f, rimZ[i] + s * 0.05f),
                        new Vector3(0.14f, 0.05f, 0.2f), stones[(i + 1) % stones.Length]);
                    st.localRotation = Quaternion.Euler(0f, 20f * s + i * 13f, 0f);
                }
            }
        }

        private void BuildRailBeds(float hx, float hz)
        {
            // West supply rail bed (rails, ties and wagons are built by Story46Rig).
            float bedW = hx + Story46Geometry.SupplyStripMaxX;
            BTex("SupplyRailBed", -hx + bedW * 0.5f, -0.03f, 0f, bedW, 0.06f, hz * 2f, "#4A3B30", "gravel");
            B("SupplyRailKerb", Story46Geometry.SupplyStripMaxX - 0.03f, 0.02f, 0f, 0.06f, 0.04f, hz * 2f, _darkTimber);

            // Cart rail bed on both ledges (north edge, from the chasm rim to the docks).
            float rim = Story46Geometry.ChasmHalfWidth;
            float sx = Story46Geometry.CartRailStripHalfX;
            float z0 = Story46Geometry.CartRailStripMinZ;
            float depth = hz - z0;
            for (int s = -1; s <= 1; s += 2)
            {
                BTex("CartRailBed", s * (rim + (sx - rim) * 0.5f), -0.026f, z0 + depth * 0.5f, sx - rim, 0.06f, depth, "#4A3B30", "gravel");
                B("CartRailKerbS", s * (rim + (sx - rim) * 0.5f), 0.02f, z0 - 0.03f, sx - rim, 0.04f, 0.06f, _darkTimber);
                B("CartRailKerbSide", s * (sx + 0.03f), 0.02f, z0 + depth * 0.5f, 0.06f, 0.04f, depth, _darkTimber);
            }

            // Ore pile at the north end of the supply rail, behind the buffer stop.
            var pile = Group("OrePile", new Vector3(Story46Geometry.SupplyRailX, 0f, hz - 0.2f));
            Shape(PrimitiveType.Sphere, "Ore", new Vector3(-0.2f, 0.06f, 0f), new Vector3(0.34f, 0.18f, 0.24f), _rock, pile);
            Shape(PrimitiveType.Sphere, "Ore", new Vector3(0.15f, 0.05f, 0.02f), new Vector3(0.28f, 0.15f, 0.2f), _rock, pile);
            Shape(PrimitiveType.Sphere, "Nugget", new Vector3(0.02f, 0.1f, -0.03f), new Vector3(0.08f, 0.06f, 0.07f), _brass, pile);
            Shape(PrimitiveType.Sphere, "Nugget", new Vector3(-0.28f, 0.09f, 0.04f), new Vector3(0.06f, 0.05f, 0.06f), _brass, pile);
        }

        private void BuildBridge()
        {
            float cz = Story46Geometry.BridgeCenterZ;
            float half = Story46Geometry.BridgeHalfLength;
            float depth = Story46Geometry.BridgeHalfDepth * 2f;
            var root = Group("StoneBridge", new Vector3(0f, 0f, cz));
            string[] slabHex = { "#8E9097", "#7F828A", "#979AA1" };
            const int count = 5;
            float pitch = half * 2f / count;
            for (int i = 0; i < count; i++)
            {
                float x = -half + pitch * (i + 0.5f);
                BTex("DeckSlab", x, -0.058f, 0f, pitch - 0.02f, 0.14f, depth, slabHex[i % slabHex.Length], "slate", root);
            }
            for (int s = -1; s <= 1; s += 2)
            {
                BTex("DeckBeam", 0f, -0.25f, s * (depth * 0.5f - 0.12f), half * 2f - 0.1f, 0.22f, 0.18f, "#5E6067", "slate", root);
                BTex("Pier", s * 0.5f, -1.45f, 0f, 0.3f, 2.4f, depth - 0.3f, "#5E6067", "slate", root, vertical: true);
            }
            BTex("Keystone", 0f, -0.34f, 0f, 0.62f, 0.2f, depth - 0.2f, "#5E6067", "slate", root);
        }

        private void BuildChasmDecor(float hz)
        {
            float rim = Story46Geometry.ChasmHalfWidth;

            // Jagged rock chunks clinging to both chasm walls.
            var chunks = Group("ChasmWallRocks", Vector3.zero);
            for (int s = -1; s <= 1; s += 2)
            {
                for (int i = 0; i < 13; i++)
                {
                    float z = -hz + 0.25f + i * 0.55f;
                    float h = Hash(i * 3 + s, 11);
                    var rock = Box("WallRock", new Vector3(s * (rim - 0.05f), -0.35f - h * 1.4f, z),
                        new Vector3(0.16f, 0.5f + 0.5f * Hash(i, s + 4), 0.3f + 0.25f * h), _rock, chunks);
                    rock.localRotation = Quaternion.Euler(h * 25f - 12f, 0f, s * (8f + 14f * Hash(s, i + 2)));
                }
            }

            // Glowing crystal clusters inside the chasm (blue / green like the refs) with soft coloured lights.
            CrystalCluster("ChasmCrystal_NE", new Vector3(rim - 0.12f, -0.35f, 2.05f), 0.9f, _blueGlow, 3, new Vector3(-1f, 1.2f, 0f), BlueCrystalLight);
            CrystalCluster("ChasmCrystal_W", new Vector3(-rim + 0.12f, -0.5f, 0.1f), 1.0f, _blueGlow, 7, new Vector3(1f, 1.1f, 0f), BlueCrystalLight);
            CrystalCluster("ChasmCrystal_E", new Vector3(rim - 0.12f, -0.6f, -0.6f), 1.0f, _greenGlow, 11, new Vector3(-1f, 1.1f, 0f), GreenCrystalLight);
            CrystalCluster("ChasmCrystal_S", new Vector3(0.1f, -0.75f, -hz + 0.25f), 0.85f, _blueGlow, 17, new Vector3(0f, 1f, 0.6f), null);

            // Ropes slung across the chasm between rim stakes (beside the edge stations).
            float[,] ropes = { { 0.62f, 0.38f }, { 0.12f, -0.18f }, { -1.0f, -1.22f } };
            for (int i = 0; i < ropes.GetLength(0); i++)
            {
                float za = ropes[i, 0], zb = ropes[i, 1];
                float sx = rim - 0.02f;
                var p0 = new Vector3(-sx, 0.12f, za);
                var p1 = new Vector3(-sx * 0.35f, -0.07f, Mathf.Lerp(za, zb, 0.33f));
                var p2 = new Vector3(sx * 0.35f, -0.07f, Mathf.Lerp(za, zb, 0.66f));
                var p3 = new Vector3(sx, 0.12f, zb);
                Segment("Rope", p0, p1, 0.035f, _rope);
                Segment("Rope", p1, p2, 0.035f, _rope);
                Segment("Rope", p2, p3, 0.035f, _rope);
                C("RopeStake", -sx, 0.08f, za, 0.055f, 0.26f, _darkTimber);
                C("RopeStake", sx, 0.08f, zb, 0.055f, 0.26f, _darkTimber);
            }

            // Lantern hanging over the north end of the chasm (sways gently).
            _hangingLantern = Group("HangingLantern", new Vector3(0f, 2.45f, hz - 0.2f));
            Segment("LanternRope", Vector3.zero, new Vector3(0f, -0.62f, 0f), 0.025f, _rope, _hangingLantern);
            Lantern(_hangingLantern, new Vector3(0f, -0.78f, 0f), 1.0f, true, 1.7f, 4.2f);
        }

        // ------------------------------------------------------------------ walls

        private void BuildNorthWall(float hx, float hz)
        {
            float rim = Story46Geometry.ChasmHalfWidth;
            float wallZ = hz + 0.08f;
            for (int s = -1; s <= 1; s += 2)
            {
                string side = s < 0 ? "W" : "E";
                float outer = hx + 1.2f;
                B($"NorthRock_{side}", s * (rim + (outer - rim) * 0.5f), 1.5f, hz + 0.75f, outer - rim, 3.6f, 1.3f, _rock);
                float pw = hx - rim;
                BTex($"NorthPlanks_{side}", s * (rim + pw * 0.5f), 0.95f, wallZ, pw, 1.9f, 0.06f, "#4E321D", "painted", vertical: true);
                var seam = Mat("#36210F", 0.1f);
                for (int k = 1; k <= 5; k++)
                {
                    B("PlankSeam", s * (rim + pw * 0.5f), k * 0.32f, wallZ - 0.035f, pw, 0.02f, 0.01f, seam);
                }
            }
            // Rock above the chasm tunnel and the dark tunnel itself.
            B("ChasmLintelRock", 0f, 2.55f, hz + 0.75f, rim * 2f + 0.1f, 1.5f, 1.3f, _rock);
            B("ChasmTunnelVoid", 0f, -0.6f, hz + 1.1f, rim * 2f, 4.4f, 0.2f, _black);
            B("ChasmLintelBeam", 0f, 1.72f, hz + 0.05f, rim * 2f + 0.5f, 0.2f, 0.22f, _timber);

            // Timber supports, top beam and braces.
            float[] posts = { -3.4f, -1.0f, 1.0f, 4.25f };
            for (int i = 0; i < posts.Length; i++)
            {
                float x = posts[i];
                B("Post", x, 1.25f, hz - 0.03f, 0.2f, 2.5f, 0.2f, _timber);
                for (int s = -1; s <= 1; s += 2)
                {
                    var brace = B("Brace", x + s * 0.24f, 2.1f, hz - 0.03f, 0.1f, 0.62f, 0.1f, _timber);
                    brace.localRotation = Quaternion.Euler(0f, 0f, -s * 42f);
                }
            }
            B("NorthBeam", 0f, 2.45f, hz - 0.03f, hx * 2f + 0.4f, 0.22f, 0.24f, _timber);
            for (int i = 0; i < 9; i++)
            {
                float x = -hx + 0.6f + i * ((hx * 2f - 1.2f) / 8f);
                B("BeamBolt", x, 2.45f, hz - 0.16f, 0.06f, 0.06f, 0.02f, _brass);
            }

            // Mine tunnel mouths: the supply rail comes out of the west one, dirty plates out of the east one.
            TunnelMouth("Tunnel_W", Story46Geometry.SupplyRailX, hz, 1.1f, 1.3f);
            TunnelMouth("Tunnel_E", 2.85f, hz, 0.95f, 1.15f);

            // Rope coils, crossed pickaxes and wall lanterns.
            RopeCoil(new Vector3(-3.4f, 1.45f, hz - 0.15f));
            RopeCoil(new Vector3(4.25f, 1.45f, hz - 0.15f));
            CrossedPickaxes(new Vector3(-2.1f, 1.85f, hz + 0.02f));
            CrossedPickaxes(new Vector3(3.6f, 1.85f, hz + 0.02f));
            Lantern(transform, new Vector3(-1.75f, 1.65f, hz - 0.06f), 1.0f, true, 1.5f, 3.8f, bracket: true);
            Lantern(transform, new Vector3(1.75f, 1.65f, hz - 0.06f), 1.0f, true, 1.5f, 3.8f, bracket: true);
            Lantern(transform, new Vector3(-4.0f, 1.65f, hz - 0.06f), 0.9f, false, 0f, 0f, bracket: true);
        }

        private void BuildWestCliff(float hx, float hz)
        {
            B("WestCliff", -(hx + 0.75f), 1.1f, 0.2f, 1.5f, 2.6f, hz * 2f + 1.6f, _rock);
            float[] boulders = { -2.9f, -1.0f, 1.1f, 2.95f };
            for (int i = 0; i < boulders.Length; i++)
            {
                Shape(PrimitiveType.Sphere, "Boulder", new Vector3(-hx - 0.12f, 0.22f, boulders[i]),
                    new Vector3(0.5f, 0.42f + 0.1f * Hash(i, 3), 0.6f), _rock);
            }
            float[] posts = { -2.2f, 0.3f, 2.3f };
            for (int i = 0; i < posts.Length; i++)
            {
                B("CliffPost", -hx - 0.05f, 1.1f, posts[i], 0.18f, 2.2f, 0.18f, _timber);
            }
            B("CliffBeam", -hx - 0.05f, 2.25f, 0.05f, 0.22f, 0.2f, 4.9f, _timber);
            Lantern(transform, new Vector3(-hx + 0.08f, 1.55f, 0.3f), 0.95f, true, 1.3f, 3.6f, bracket: true, bracketYaw: 90f);

            // Big crystal clusters set into the cliff (project crystal FBX when available, primitives otherwise).
            BigCrystal("CliffCrystal_Blue", Catalog != null ? Catalog.story25CrystalBlueFbx : null, new Vector3(-hx - 0.4f, 0.15f, -1.5f), 1.25f, 35f, _blueGlow, 23, BlueCrystalLight);
            BigCrystal("CliffCrystal_Green", Catalog != null ? Catalog.story25CrystalGreenFbx : null, new Vector3(-hx - 0.4f, 0.25f, 1.7f), 1.1f, 160f, _greenGlow, 29, GreenCrystalLight);
        }

        private void BuildDinerSide(float hx, float hz)
        {
            float x0 = Story46Geometry.DiningStripMinX;
            // Plank floor of the dining strip + brass edge trim marking the customers' side.
            // Plank-rotation unit: the strips run along z; cube tops map
            // texture U to world Z (measured), so the painted grain
            // (along U) follows the strips unrotated (was flat).
            string[] plankHex = { "#7B5232", "#6A4529" };
            int count = Mathf.Max(1, Mathf.RoundToInt((hx - x0) / 0.24f));
            float pw = (hx - x0) / count;
            for (int i = 0; i < count; i++)
            {
                BTex("DinerPlank", x0 + pw * (i + 0.5f), -0.015f, 0f, pw - 0.01f, 0.05f, hz * 2f, plankHex[i % 2], "painted",
                    texOffset: new Vector2((i * 0.37f) % 1f, (i * 0.61f) % 1f));
            }
            B("DinerTrim", x0 + 0.015f, 0.015f, 0f, 0.03f, 0.03f, hz * 2f, _brass);

            // Brick diner wall with wainscot, pilasters, torches and a menu board.
            float wx = hx + 0.45f;
            BTex("DinerWall", wx, 1.2f, 0.1f, 0.5f, 2.4f, hz * 2f + 1.4f, "#7A3E27", "plaster", vertical: true);
            var mortar = Mat("#5A2C1B", 0.1f);
            for (int k = 1; k <= 9; k++)
            {
                B("BrickCourse", hx + 0.19f, k * 0.24f, 0.1f, 0.02f, 0.025f, hz * 2f + 1.4f, mortar);
            }
            B("Wainscot", hx + 0.18f, 0.36f, 0.1f, 0.04f, 0.72f, hz * 2f + 1.4f, _timber);
            float[] pilasters = { 2.4f, 0.8f, -0.8f, -2.4f };
            for (int i = 0; i < pilasters.Length; i++)
            {
                B("Pilaster", hx + 0.14f, 1.2f, pilasters[i], 0.14f, 2.4f, 0.18f, _darkTimber);
            }
            Torch(new Vector3(hx + 0.06f, 1.5f, 2.4f));
            Torch(new Vector3(hx + 0.06f, 1.5f, 0.8f));
            Torch(new Vector3(hx + 0.06f, 1.5f, -0.8f));
            B("MenuBoardFrame", hx + 0.17f, 1.65f, -2.4f + 0.75f, 0.04f, 0.62f, 0.8f, _darkTimber);
            B("MenuBoard", hx + 0.15f, 1.65f, -2.4f + 0.75f, 0.02f, 0.52f, 0.7f, Mat("#EADBB8", 0.1f));

            // Diner tables: cloth drapes around each ServingPass table and a miner seated on a BistroStool behind it.
            var cloth = Mat("#B23A2E", 0.15f);
            var hem = Mat("#F2E6C8", 0.15f);
            Color[] cushions = { Oc2Palette.Hex("#8B2635"), Oc2Palette.Hex("#1D4E89"), Oc2Palette.Hex("#2A6F4E") };
            // MinerVisitor.fbx was re-exported by Gemini (2026-11-26, Guest_Seated_4 spec, GUID kept), so the
            // tables seat the miner again; the caramel visitor was only a stand-in while the asset was broken.
            var minerPrefab = Catalog != null ? Catalog.minerVisitorFbx : null;
            float tx = Story46Geometry.TableX;
            for (int i = 0; i < Story46Geometry.TableZ.Length; i++)
            {
                float z = Story46Geometry.TableZ[i];
                var t = Group($"DinerTable_{i + 1}", new Vector3(tx, 0f, z));
                const float e = 0.405f;
                B("ClothN", 0f, 0.68f, e, 0.83f, 0.3f, 0.02f, cloth, t);
                B("ClothS", 0f, 0.68f, -e, 0.83f, 0.3f, 0.02f, cloth, t);
                B("ClothE", e, 0.68f, 0f, 0.02f, 0.3f, 0.83f, cloth, t);
                B("ClothW", -e, 0.68f, 0f, 0.02f, 0.3f, 0.83f, cloth, t);
                B("HemN", 0f, 0.54f, e + 0.004f, 0.84f, 0.035f, 0.02f, hem, t);
                B("HemS", 0f, 0.54f, -e - 0.004f, 0.84f, 0.035f, 0.02f, hem, t);
                B("HemE", e + 0.004f, 0.54f, 0f, 0.02f, 0.035f, 0.84f, hem, t);
                B("HemW", -e - 0.004f, 0.54f, 0f, 0.02f, 0.035f, 0.84f, hem, t);

                var seat = new Vector3(Story46Geometry.DinerSeatX, 0f, z);
                if (Catalog != null && Catalog.bistroStoolFbx != null)
                {
                    SeatedDiner(seat, -90f, cushions[i % cushions.Length], minerPrefab);
                }
                else
                {
                    // Primitive stool fallback (no catalog): keeps the diner corner readable.
                    C("StoolLeg", seat.x, 0.25f, seat.z, 0.07f, 0.5f, _darkTimber);
                    Shape(PrimitiveType.Cylinder, "StoolSeat", seat + new Vector3(0f, 0.52f, 0f), new Vector3(0.34f, 0.03f, 0.34f), Mat(cushions[i % cushions.Length]));
                }
            }
            // Little table lanterns on posts between the tables (emissive only).
            for (int i = 0; i < Story46Geometry.TableZ.Length - 1; i++)
            {
                float z = (Story46Geometry.TableZ[i] + Story46Geometry.TableZ[i + 1]) * 0.5f;
                C("LanternPost", hx - 0.16f, 0.6f, z, 0.06f, 1.2f, _darkTimber);
                Lantern(transform, new Vector3(hx - 0.16f, 1.32f, z), 0.8f, false, 0f, 0f);
            }

            // Corner props on the dining strip (outside the walkable floor): barrel + crate north, low crate + pickaxe south.
            Barrel(new Vector3(5.05f, 0f, hz - 0.55f));
            B("SupplyCrate", 5.38f, 0.2f, 2.45f, 0.38f, 0.4f, 0.38f, _timber);
            B("SupplyCrateBand", 5.38f, 0.2f, 2.45f, 0.4f, 0.06f, 0.4f, _darkTimber);
            B("LowCrate", 4.8f, 0.2f, -hz + 0.75f, 0.48f, 0.4f, 0.42f, _timber);
            B("LowCrateBand", 4.8f, 0.2f, -hz + 0.75f, 0.5f, 0.05f, 0.44f, _darkTimber);
            var pick = Group("LyingPickaxe", new Vector3(4.8f, 0.42f, -hz + 0.75f));
            pick.localRotation = Quaternion.Euler(0f, 30f, 0f);
            B("Handle", 0f, 0f, 0f, 0.04f, 0.04f, 0.56f, _timber, pick);
            B("Head", 0f, 0.01f, 0.26f, 0.32f, 0.05f, 0.05f, _steel, pick);
            CrystalCluster("DinerCrystal", new Vector3(5.3f, 0f, -hz + 0.3f), 0.75f, _greenGlow, 41, new Vector3(-0.3f, 1f, 0.2f), null);
        }

        private void BuildSouthCurb(float hx, float hz)
        {
            float rim = Story46Geometry.ChasmHalfWidth;
            for (int s = -1; s <= 1; s += 2)
            {
                float w = hx - rim;
                float cx = s * (rim + w * 0.5f);
                BTex("SouthCurb", cx, 0.15f, -hz - 0.19f, w, 0.3f, 0.34f, "#7D6E62", "slate");
                BTex("SouthCurbCap", cx, 0.32f, -hz - 0.19f, w + 0.04f, 0.05f, 0.38f, "#9A8B7D", "slate");
                int blocks = Mathf.RoundToInt(w / 0.5f);
                for (int k = 1; k < blocks; k++)
                {
                    B("CurbJoint", s * rim + s * k * (w / blocks), 0.15f, -hz - 0.365f, 0.02f, 0.28f, 0.01f, Mat("#5E534A", 0.1f));
                }
            }
        }

        // ------------------------------------------------------------------ prop builders

        private void TunnelMouth(string name, float x, float hz, float width, float height)
        {
            var root = Group(name, new Vector3(x, 0f, hz));
            B("Void", 0f, height * 0.5f, 0.13f, width, height, 0.04f, _black, root);
            for (int s = -1; s <= 1; s += 2)
            {
                B("FramePost", s * (width * 0.5f + 0.08f), (height + 0.15f) * 0.5f, 0.02f, 0.16f, height + 0.15f, 0.18f, _timber, root);
            }
            B("FrameLintel", 0f, height + 0.12f, 0.02f, width + 0.42f, 0.18f, 0.2f, _timber, root);
        }

        private void RopeCoil(Vector3 pos)
        {
            var root = Group("RopeCoil", pos);
            var outer = Shape(PrimitiveType.Cylinder, "Coil", Vector3.zero, new Vector3(0.36f, 0.03f, 0.36f), _rope, root);
            outer.localRotation = Quaternion.Euler(90f, 0f, 0f);
            var inner = Shape(PrimitiveType.Cylinder, "CoilHole", new Vector3(0f, 0f, -0.005f), new Vector3(0.16f, 0.035f, 0.16f), _darkTimber, root);
            inner.localRotation = Quaternion.Euler(90f, 0f, 0f);
            B("CoilPeg", 0f, 0.19f, 0.04f, 0.05f, 0.05f, 0.1f, _darkTimber, root);
        }

        private void CrossedPickaxes(Vector3 pos)
        {
            var root = Group("CrossedPickaxes", pos);
            for (int s = -1; s <= 1; s += 2)
            {
                var axe = Group("Pickaxe", Vector3.zero, root);
                axe.localRotation = Quaternion.Euler(0f, 0f, s * 38f);
                B("Handle", 0f, 0f, -0.02f, 0.045f, 0.72f, 0.035f, _timber, axe);
                var head = B("Head", 0f, 0.34f, -0.03f, 0.42f, 0.06f, 0.04f, _steel, axe);
                head.localRotation = Quaternion.Euler(0f, 0f, s * 8f);
            }
        }

        private void Barrel(Vector3 pos)
        {
            var root = Group("Barrel", pos);
            C("Stave", 0f, 0.32f, 0f, 0.46f, 0.64f, _timber, root);
            C("BandLow", 0f, 0.12f, 0f, 0.475f, 0.035f, _steel, root);
            C("BandHigh", 0f, 0.52f, 0f, 0.475f, 0.035f, _steel, root);
            C("Lid", 0f, 0.645f, 0f, 0.4f, 0.015f, _darkTimber, root);
        }

        private void Torch(Vector3 pos)
        {
            var root = Group("WallTorch", pos);
            B("Bracket", 0.08f, -0.12f, 0f, 0.16f, 0.05f, 0.06f, _steel, root);
            var handle = Shape(PrimitiveType.Cylinder, "Handle", new Vector3(-0.02f, 0f, 0f), new Vector3(0.06f, 0.18f, 0.06f), _darkTimber, root);
            handle.localRotation = Quaternion.Euler(0f, 0f, 18f);
            Shape(PrimitiveType.Sphere, "Flame", new Vector3(-0.08f, 0.22f, 0f), new Vector3(0.12f, 0.2f, 0.12f), _flame, root);
            AddFlicker(PointLight("TorchLight", new Vector3(-0.35f, 0.25f, 0f), TorchLight, 1.5f, 3.4f, root));
        }

        private void Lantern(Transform parent, Vector3 localPos, float scale, bool withLight, float intensity, float range,
            bool bracket = false, float bracketYaw = 0f)
        {
            var root = Group("Lantern", localPos, parent);
            root.localRotation = Quaternion.Euler(0f, bracketYaw, 0f);
            root.localScale = Vector3.one * scale;
            if (bracket) B("Bracket", 0f, 0.16f, 0.07f, 0.04f, 0.04f, 0.16f, _darkTimber, root);
            B("Cap", 0f, 0.11f, 0f, 0.16f, 0.04f, 0.16f, _brass, root);
            B("Base", 0f, -0.11f, 0f, 0.15f, 0.03f, 0.15f, _brass, root);
            Shape(PrimitiveType.Sphere, "Glass", Vector3.zero, new Vector3(0.12f, 0.18f, 0.12f), _lanternGlass, root);
            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    B("Bar", sx * 0.065f, 0f, sz * 0.065f, 0.015f, 0.2f, 0.015f, _brass, root);
                }
            }
            if (withLight) AddFlicker(PointLight("LanternLight", new Vector3(0f, -0.05f, -0.25f), LanternLight, intensity, range, root));
        }

        private void CrystalCluster(string name, Vector3 pos, float scale, Material glow, int seed, Vector3 outward, Color? lightColor)
        {
            var root = Group(name, pos);
            root.localRotation = Quaternion.FromToRotation(Vector3.up, outward.normalized);
            Shape(PrimitiveType.Sphere, "Base", Vector3.zero, new Vector3(0.36f, 0.14f, 0.32f) * scale, _rock, root);
            for (int i = 0; i < 5; i++)
            {
                float h = Hash(seed, i);
                float h2 = Hash(seed + 7, i);
                float len = (0.3f + 0.4f * h) * scale * (i == 0 ? 1.35f : 1f);
                float w = (0.07f + 0.05f * h2) * scale;
                var rot = Quaternion.Euler(0f, i * 72f + h * 30f, 0f) * Quaternion.Euler(i == 0 ? 4f : 14f + 26f * h2, 45f, 0f);
                var prism = Shape(PrimitiveType.Cube, "Crystal", rot * new Vector3(0f, len * 0.5f, 0f), new Vector3(w, len, w), glow, root);
                prism.localRotation = rot;
            }
            if (lightColor.HasValue)
            {
                AddPulse(PointLight("CrystalGlow", new Vector3(0f, 0.45f * scale, 0f), lightColor.Value, 1.3f, 2.6f, root));
            }
        }

        private void BigCrystal(string name, GameObject prefab, Vector3 pos, float scale, float yaw, Material glow, int seed, Color lightColor)
        {
            var go = Prop(prefab, name, pos, yaw, scale, glow);
            if (go != null)
            {
                go.transform.localRotation = Quaternion.Euler(0f, yaw, 0f) * Quaternion.Euler(-90f, 0f, 0f);
                if (glow != null)
                {
                    foreach (var r in go.GetComponentsInChildren<Renderer>(true))
                    {
                        var mats = r.sharedMaterials;
                        for (int m = 0; m < mats.Length; m++) mats[m] = glow;
                        r.sharedMaterials = mats;
                    }
                }
                AddPulse(PointLight(name + "_Glow", pos + new Vector3(0.6f, 0.7f, 0f), lightColor, 1.6f, 3.6f));
            }
            else
            {
                CrystalCluster(name, pos, scale * 1.2f, glow, seed, new Vector3(0.45f, 1f, 0f), lightColor);
            }
        }

        // ------------------------------------------------------------------ ambient animation

        private void Tick(float dt)
        {
            _time += dt;
            for (int i = 0; i < _flicker.Count; i++)
            {
                var l = _flicker[i];
                if (l == null) continue;
                l.intensity = _flickerBase[i] * (0.86f + 0.09f * Mathf.Sin(_time * 7.3f + i * 1.7f) + 0.05f * Mathf.Sin(_time * 13.1f + i * 0.9f));
            }
            for (int i = 0; i < _pulse.Count; i++)
            {
                var l = _pulse[i];
                if (l == null) continue;
                l.intensity = _pulseBase[i] * (0.78f + 0.22f * Mathf.Sin(_time * 1.3f + i * 2.1f));
            }
            if (_hangingLantern != null)
            {
                _hangingLantern.localRotation = Quaternion.Euler(2.5f * Mathf.Sin(_time * 0.8f), 0f, 4f * Mathf.Sin(_time * 1.1f));
            }
        }

        private void AddFlicker(Light l)
        {
            if (l == null) return;
            _flicker.Add(l);
            _flickerBase.Add(l.intensity);
        }

        private void AddPulse(Light l)
        {
            if (l == null) return;
            _pulse.Add(l);
            _pulseBase.Add(l.intensity);
        }

        // ------------------------------------------------------------------ small helpers

        private Transform B(string n, float x, float y, float z, float w, float h, float d, Material m, Transform parent = null) =>
            Box(n, new Vector3(x, y, z), new Vector3(w, h, d), m, parent);

        /// <summary>
        /// B6-2 textured variant of <see cref="B"/>: builds the box with the flat material for the
        /// hex first, then routes it through <see cref="Oc2SurfaceMats.TryApplyKey"/> (the hex stays
        /// the surface's average color). Stays flat when the key/material is unavailable.
        /// </summary>
        private Transform BTex(string n, float x, float y, float z, float w, float h, float d, string hex, string texKey, Transform parent = null, bool vertical = false, Vector2 texOffset = default, bool rotate90 = false)
        {
            var t = B(n, x, y, z, w, h, d, Mat(hex), parent);
            var r = t.GetComponent<Renderer>();
            if (r != null) Oc2SurfaceMats.TryApplyKey(r, texKey, new Vector3(w, h, d), Oc2Palette.Hex(hex), vertical, texOffset, rotate90);
            return t;
        }

        private Transform C(string n, float x, float y, float z, float diameter, float height, Material m, Transform parent = null) =>
            Shape(PrimitiveType.Cylinder, n, new Vector3(x, y, z), new Vector3(diameter, height * 0.5f, diameter), m, parent);

        private Transform Segment(string n, Vector3 a, Vector3 b, float diameter, Material m, Transform parent = null)
        {
            Vector3 d = b - a;
            var t = Shape(PrimitiveType.Cylinder, n, (a + b) * 0.5f, new Vector3(diameter, d.magnitude * 0.5f, diameter), m, parent);
            if (d.sqrMagnitude > 1e-8f) t.localRotation = Quaternion.FromToRotation(Vector3.up, d.normalized);
            return t;
        }

        private static float Hash(int a, int b)
        {
            unchecked
            {
                uint h = (uint)(a * 73856093) ^ (uint)(b * 19349663) ^ 0x9E3779B9u;
                h ^= h >> 13;
                h *= 0x5BD1E995u;
                h ^= h >> 15;
                return (h & 0xFFFFu) / 65535f;
            }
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
