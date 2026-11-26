using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Story 4-4 "늪 강" scenery: two raised flagstone islands of a ruined jungle temple split by a glowing green
    /// swamp river, two lashed log bridges with rope rails, low stone bank walls between the bridges, ruin walls and
    /// pillars along the back, four torches with point lights, giant roots / ferns / rocks on the dark jungle floor,
    /// hanging vines and drifting mist. Everything is built from primitives and catalog materials (null-safe);
    /// nothing sits on the walkable floor except flat flagstones. Ambient tickers animate the river, torches,
    /// fireflies and mist, and vines / flames / mist lean with the current gust of <see cref="Story44Rig"/>.
    /// Layout constants come from <see cref="Story44Geometry"/> so the visuals match the walkable floor exactly.
    /// </summary>
    public sealed class Story44Environment : World4EnvironmentBase
    {
        private const float IslandInnerX = Story44Geometry.RiverHalfWidth;
        private const float IslandOuterX = 5.9f;
        private const float IslandNorthZ = 3.9f;
        private const float IslandSouthZ = -3.68f;
        private const float GroundY = -0.72f;
        private const float WaterY = -0.16f;

        private const string StoneA = "#5F6752";
        private const string StoneB = "#566048";
        private const string StoneC = "#6B725D";
        private const string StoneDark = "#454D3D";
        private const string Moss = "#4E7A36";
        private const string RopeHex = "#C2A060";
        private const string BarkHex = "#3A2C22";

        private readonly List<Material> _ownMaterials = new List<Material>();
        private readonly Dictionary<string, Material> _glowCache = new Dictionary<string, Material>();
        private readonly List<(Transform pivot, float phase, float weight)> _swayers = new List<(Transform, float, float)>();
        private readonly List<(Light light, Transform flame, float baseIntensity)> _torches = new List<(Light, Transform, float)>();
        private readonly List<(Transform tr, float speed)> _foam = new List<(Transform, float)>();
        private readonly List<(Transform tr, Vector3 basePos)> _bubbles = new List<(Transform, Vector3)>();
        private readonly List<(Transform tr, Vector3 basePos)> _pads = new List<(Transform, Vector3)>();
        private readonly List<(Transform tr, Vector3 basePos)> _fireflies = new List<(Transform, Vector3)>();
        private readonly List<(Transform tr, float minX, float maxX, float drift)> _mist = new List<(Transform, float, float, float)>();
        private float _time;

        protected override void BuildStage()
        {
            SetLighting("#6E8F78", "#3F5A47", "#1C261E", "#1E3227", 15f, 36f,
                "#F4F0D8", 1.08f, new Vector3(54f, -24f, 0f), "#86D67C", 0.36f);

            BuildGround();
            BuildIslands();
            BuildRiver();
            BuildBankWalls();
            BuildBridge(Story44Geometry.BridgeNorthZ, 0);
            BuildBridge(Story44Geometry.BridgeSouthZ, 1);
            BuildRuins();
            BuildTorches();
            BuildJungle();
            BuildVines();
            BuildMist();
            AddTicker(Tick);
        }

        // ================================================================ ground & islands

        private void BuildGround()
        {
            BoxTex("JungleFloor", 0f, GroundY - 0.1f, 6f, 46f, 0.2f, 44f, "#16211A", "ocher");
            // dark earth banks along the river beyond the kitchen (north and south)
            foreach (float side in new[] { -1f, 1f })
            {
                BoxTex("RiverBankNorth", side * 4.2f, -0.46f, 11.5f, 6.5f, 0.52f, 15.2f, "#202C1C", "ocher");
                BoxTex("RiverBankSouth", side * 4.2f, -0.46f, -8.4f, 6.5f, 0.52f, 9.4f, "#202C1C", "ocher");
                Box("BankLipNorth", side * (IslandInnerX + 0.06f), -0.2f, 11.5f, 0.14f, 0.06f, 15.2f, StoneDark);
                Box("BankLipSouth", side * (IslandInnerX + 0.06f), -0.2f, -8.4f, 0.14f, 0.06f, 9.4f, StoneDark);
            }
        }

        private void BuildIslands()
        {
            string[] flag = { "#8E8B63", "#86835B", "#979470", "#8A8760", "#928F69" };
            foreach (float side in new[] { -1f, 1f })
            {
                float cx = side * (IslandInnerX + IslandOuterX) * 0.5f;
                float w = IslandOuterX - IslandInnerX;
                BoxTex("IslandPlinth", cx, -0.37f, (IslandNorthZ + IslandSouthZ) * 0.5f, w, 0.74f, IslandNorthZ - IslandSouthZ, "#5B604C", "slate", vertical: true);
                // wet, darker band where the stone meets the river
                Box("WetBank", side * (IslandInnerX + 0.005f), -0.22f, (IslandNorthZ + IslandSouthZ) * 0.5f, 0.02f, 0.14f, IslandNorthZ - IslandSouthZ, "#2F3D29");

                // mossy flagstones (flat, 0.8 m like the station grid)
                for (int ix = 0; ix < 6; ix++)
                {
                    float x = side * (IslandInnerX + 0.08f + 0.4f + ix * 0.8f);
                    for (int iz = 0; iz < 9; iz++)
                    {
                        float z = -3.24f + iz * 0.8f;
                        int h = (ix * 7 + iz * 13 + (side > 0f ? 5 : 0)) % flag.Length;
                        BoxTex("Flagstone", x, -0.006f + (h % 2) * 0.004f, z, 0.76f, 0.03f, 0.76f, flag[h], "slate",
                            texOffset: new Vector2((ix * 0.618f + h * 0.13f) % 1f, (iz * 0.754f + (side > 0f ? 0.31f : 0f)) % 1f));
                    }
                }

                // flat loose cobbles near the bank (floor detail only, 2.5 cm)
                float[] cz = { 2.35f, 2.8f, 3.25f, -2.3f, -2.75f, -3.3f, 0.35f, -0.55f, 0.9f };
                for (int k = 0; k < cz.Length; k++)
                {
                    var c = Box("Cobble", side * (1.12f + 0.13f * (k % 3)), 0.012f, cz[k], 0.2f, 0.025f, 0.15f, k % 2 == 0 ? "#9A9E91" : "#848979");
                    c.localRotation = Quaternion.Euler(0f, k * 23f, 0f);
                }

                // flush bank lip outside the walled stretch and the bridge decks (ingredients can tip over here)
                float lipX = side * (IslandInnerX + 0.05f);
                float deckN = Story44Geometry.BridgeNorthZ + Story44Geometry.BridgeDeckHalfWidth;
                float deckS = Story44Geometry.BridgeSouthZ - Story44Geometry.BridgeDeckHalfWidth;
                Box("BankLip", lipX, 0.012f, (IslandNorthZ + deckN) * 0.5f, 0.12f, 0.04f, IslandNorthZ - deckN, StoneC);
                Box("BankLip", lipX, 0.012f, (IslandSouthZ + deckS) * 0.5f, 0.12f, 0.04f, deckS - IslandSouthZ, StoneC);

                // low side parapet (outside the room, below 0.5 m)
                for (int b = 0; b < 8; b++)
                {
                    float z = IslandSouthZ + 0.48f + b * 0.95f;
                    if (z > IslandNorthZ - 0.3f) break;
                    float hgt = 0.36f + 0.1f * Story44Geometry.Frac(b * 0.618f + (side > 0f ? 0.3f : 0f));
                    BoxTex("SideParapet", side * 5.81f, hgt * 0.5f, z, 0.18f, hgt, 0.9f, b % 2 == 0 ? StoneA : StoneB, "slate", vertical: true);
                }
                // low south ledge
                BoxTex("SouthLedge", cx, 0.03f, IslandSouthZ + 0.08f, w, 0.1f, 0.16f, StoneC, "slate");
            }
        }

        // ================================================================ river

        private void BuildRiver()
        {
            Box("RiverBed", 0f, -0.66f, 2.5f, IslandInnerX * 2f + 0.02f, 0.08f, 42f, "#152B17");
            Water("SwampRiver", 0f, WaterY, 2.5f, IslandInnerX * 2f + 0.02f, 42f, "#6CD444");

            var foamMat = Glow("#C9F7A0", 0.9f);
            for (int i = 0; i < 18; i++)
            {
                float x = -0.78f + Story44Geometry.Frac(i * 0.618034f + 0.1f) * 1.56f;
                float z = -7f + Story44Geometry.Frac(i * 0.4142f + 0.27f) * 19f;
                float len = 0.45f + 0.75f * Story44Geometry.Frac(i * 0.37f + 0.5f);
                float width = 0.035f + 0.035f * Story44Geometry.Frac(i * 0.29f);
                var f = Shape(PrimitiveType.Cube, "RiverFoam", new Vector3(x, WaterY + 0.025f, z), new Vector3(width, 0.008f, len), foamMat);
                NoShadow(f);
                _foam.Add((f, 0.42f + 0.28f * Story44Geometry.Frac(i * 0.531f)));
            }

            var padMat = Mat("#3D7A2C");
            Vector3[] pads =
            {
                new Vector3(-0.52f, 0f, 2.7f), new Vector3(0.46f, 0f, 3.25f), new Vector3(0.55f, 0f, -2.6f),
                new Vector3(-0.42f, 0f, 0.35f), new Vector3(0.38f, 0f, -0.55f), new Vector3(0.2f, 0f, 5.6f), new Vector3(-0.35f, 0f, -4.4f)
            };
            for (int i = 0; i < pads.Length; i++)
            {
                var p = new Vector3(pads[i].x, WaterY + 0.03f, pads[i].z);
                var pad = Shape(PrimitiveType.Cylinder, "LilyPad", p, new Vector3(0.34f - 0.04f * (i % 3), 0.006f, 0.34f - 0.04f * (i % 3)), padMat);
                pad.localRotation = Quaternion.Euler(0f, i * 47f, 0f);
                _pads.Add((pad, p));
                if (i % 3 == 0)
                {
                    Shape(PrimitiveType.Sphere, "LilyBud", new Vector3(0.05f, 2f, 0.03f), new Vector3(0.26f, 9f, 0.26f), Mat("#E6A6C8"), pad);
                }
            }

            var bubbleMat = Glow("#B7F27A", 0.7f);
            Vector3[] bubbles =
            {
                new Vector3(0.22f, 0f, 2.45f), new Vector3(-0.3f, 0f, -2.95f), new Vector3(0.1f, 0f, -0.2f),
                new Vector3(-0.5f, 0f, 4.8f), new Vector3(0.4f, 0f, 6.8f), new Vector3(-0.2f, 0f, -5.0f), new Vector3(0.62f, 0f, 0.75f)
            };
            for (int i = 0; i < bubbles.Length; i++)
            {
                var p = new Vector3(bubbles[i].x, WaterY + 0.02f, bubbles[i].z);
                var b = Shape(PrimitiveType.Sphere, "SwampBubble", p, Vector3.one * 0.1f, bubbleMat);
                NoShadow(b);
                _bubbles.Add((b, p));
            }

            var glow = Oc2Palette.Hex("#8CFF5A");
            PointLight("RiverGlow_N", new Vector3(0f, 0.45f, 2.7f), glow, 1.25f, 2.6f);
            PointLight("RiverGlow_C", new Vector3(0f, 0.45f, 0f), glow, 1.1f, 2.4f);
            PointLight("RiverGlow_S", new Vector3(0f, 0.45f, -2.7f), glow, 1.25f, 2.6f);
        }

        /// <summary>Low stacked-stone walls on both banks between the bridges (they stop blown ingredients).</summary>
        private void BuildBankWalls()
        {
            float inner = Story44Geometry.BankWallInnerX;
            float outer = Story44Geometry.BankWallOuterX;
            float top = Story44Geometry.BankWallHeight;
            float half = Story44Geometry.BankWallHalfZ;
            const int blocks = 5;
            float pitch = half * 2f / blocks;
            foreach (float side in new[] { -1f, 1f })
            {
                float cx = side * (inner + outer) * 0.5f;
                float w = outer - inner;
                for (int b = 0; b < blocks; b++)
                {
                    float z = -half + pitch * (b + 0.5f);
                    BoxTex("BankWall", cx, (top - 0.26f) * 0.5f, z, w, top + 0.26f, pitch - 0.02f, b % 2 == 0 ? StoneA : StoneB, "slate", vertical: true);
                    var cap = BoxTex("BankWallCap", cx, top + 0.03f, z, w + 0.05f, 0.06f, pitch - 0.05f, StoneC, "slate");
                    cap.localRotation = Quaternion.Euler(0f, (b - 2) * 2.2f, 0f);
                    if ((b + (side > 0f ? 1 : 0)) % 2 == 0)
                    {
                        Ball("WallMoss", cx + side * 0.02f, top + 0.07f, z + 0.05f, 0.2f, 0.06f, 0.24f, Moss);
                    }
                }
            }
        }

        // ================================================================ log bridges

        private void BuildBridge(float z0, int index)
        {
            var root = Group(index == 0 ? "LogBridge_N" : "LogBridge_S", new Vector3(0f, 0f, z0));
            float halfLen = Story44Geometry.BridgeHalfLength;
            float deck = Story44Geometry.BridgeDeckHalfWidth * 2f + 0.04f;
            var beamMat = Catalog != null && Catalog.counterTimberMat != null ? Catalog.counterTimberMat : Mat("#4E3420");
            Box("SupportBeam", new Vector3(0f, -0.19f, -0.3f), new Vector3(halfLen * 2f + 0.2f, 0.12f, 0.13f), beamMat, root);
            Box("SupportBeam", new Vector3(0f, -0.19f, 0.3f), new Vector3(halfLen * 2f + 0.2f, 0.12f, 0.13f), beamMat, root);

            string[] logHex = { "#8A5A2E", "#7B4E27", "#946336", "#835529" };
            const int logs = 16;
            float pitch = halfLen * 2f / logs;
            for (int i = 0; i < logs; i++)
            {
                float x = -halfLen + pitch * (i + 0.5f);
                float jz = (Story44Geometry.Frac(i * 0.618f + index * 0.31f) - 0.5f) * 0.06f;
                float jy = (Story44Geometry.Frac(i * 0.414f + index * 0.17f) - 0.5f) * 0.016f;
                var log = Shape(PrimitiveType.Cylinder, "Log", new Vector3(x, -0.058f + jy, jz), new Vector3(pitch + 0.004f, deck * 0.5f, pitch + 0.004f),
                    Mat(logHex[(i + index) % logHex.Length]), root);
                log.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }
            var rope = Mat(RopeHex);
            Box("Lashing", new Vector3(0f, 0.028f, -0.36f), new Vector3(halfLen * 2f - 0.05f, 0.02f, 0.035f), rope, root);
            Box("Lashing", new Vector3(0f, 0.028f, 0.36f), new Vector3(halfLen * 2f - 0.05f, 0.02f, 0.035f), rope, root);

            // rope-rail posts (the rig hangs wind flags on the north posts) and two sagging rope rails per side
            float px = Story44Geometry.RailPostX;
            float pz = Story44Geometry.RailOffsetZ;
            float ph = Story44Geometry.RailPostHeight;
            foreach (float sz in new[] { -1f, 1f })
            {
                foreach (float sx in new[] { -1f, 1f })
                {
                    Cyl("RailPost", sx * px, (ph - 0.3f) * 0.5f, sz * pz, 0.11f, ph + 0.3f, "#5A3D22", root);
                    Cyl("PostWrap", sx * px, ph - 0.1f, sz * pz, 0.13f, 0.07f, RopeHex, root);
                    Ball("PostKnob", sx * px, ph + 0.01f, sz * pz, 0.12f, 0.08f, 0.12f, "#6B4A2A", root);
                }
                Rope(new Vector3(-px, ph - 0.1f, sz * pz), new Vector3(px, ph - 0.1f, sz * pz), 0.13f, 6, 0.028f, root);
                Rope(new Vector3(-px, ph * 0.55f, sz * pz), new Vector3(px, ph * 0.55f, sz * pz), 0.08f, 6, 0.022f, root);
                for (int k = -2; k <= 2; k++)
                {
                    float x = k * px * 0.33f;
                    float sag = 0.13f * (1f - (x / px) * (x / px));
                    float yTop = ph - 0.1f - sag;
                    float yLow = ph * 0.55f - 0.08f * (1f - (x / px) * (x / px));
                    Box("RailTie", new Vector3(x, (yTop + yLow) * 0.5f, sz * pz), new Vector3(0.018f, yTop - yLow, 0.018f), rope, root);
                }
            }
        }

        private void Rope(Vector3 a, Vector3 b, float sag, int segs, float thick, Transform parent)
        {
            var mat = Mat(RopeHex);
            for (int k = 0; k < segs; k++)
            {
                float u0 = (float)k / segs;
                float u1 = (float)(k + 1) / segs;
                Vector3 p0 = Vector3.Lerp(a, b, u0) + Vector3.down * (sag * 4f * u0 * (1f - u0));
                Vector3 p1 = Vector3.Lerp(a, b, u1) + Vector3.down * (sag * 4f * u1 * (1f - u1));
                Vector3 d = p1 - p0;
                var seg = Box("Rope", (p0 + p1) * 0.5f, new Vector3(d.magnitude + 0.012f, thick, thick), mat, parent);
                seg.localRotation = Quaternion.FromToRotation(Vector3.right, d.normalized);
            }
        }

        // ================================================================ ruins & torches

        private void BuildRuins()
        {
            foreach (float side in new[] { -1f, 1f })
            {
                // broken back wall behind the north counters
                float x0 = 1.0f;
                int k = 0;
                while (x0 < IslandOuterX - 0.05f)
                {
                    float w = 0.55f + 0.3f * Story44Geometry.Frac(k * 0.618f + (side > 0f ? 0.2f : 0f));
                    if (x0 + w > IslandOuterX + 0.05f) w = IslandOuterX + 0.05f - x0;
                    float h = 0.7f + 0.6f * Story44Geometry.Frac(k * 0.4142f + (side > 0f ? 0.55f : 0.1f));
                    float z = IslandNorthZ - 0.12f + 0.05f * Story44Geometry.Frac(k * 0.77f);
                    BoxTex("RuinWall", side * (x0 + w * 0.5f), h * 0.5f - 0.02f, z, w - 0.03f, h, 0.36f, k % 3 == 0 ? StoneB : k % 3 == 1 ? StoneA : StoneC, "slate", vertical: true);
                    if (k % 2 == 0) Ball("RuinMoss", side * (x0 + w * 0.5f), h + 0.01f, z, w * 0.8f, 0.08f, 0.3f, Moss);
                    x0 += w;
                    k++;
                }

                Pillar(new Vector3(side * 1.22f, 0f, IslandNorthZ + 0.06f), 2.5f, 0.5f, side > 0f);
                Pillar(new Vector3(side * 3.6f, 0f, IslandNorthZ + 0.14f), 1.9f, 0.44f, true);
                Pillar(new Vector3(side * 6.1f, 0f, IslandNorthZ + 0.06f), 2.9f, 0.56f, false);

                // broken columns and rubble beyond the side parapets
                var col = Cyl("BrokenColumn", side * 6.55f, GroundY + 1.1f, -2.2f, 0.55f, 2.2f, StoneA);
                NoShadow(col);
                Cyl("ColumnBase", side * 6.55f, GroundY + 0.1f, -2.2f, 0.74f, 0.2f, StoneB);
                var drum = Shape(PrimitiveType.Cylinder, "FallenDrum", new Vector3(side * 7.4f, GroundY + 0.3f, 0.6f), new Vector3(0.6f, 0.45f, 0.6f), Mat(StoneB));
                drum.localRotation = Quaternion.Euler(0f, side * 30f, 90f);
                for (int r = 0; r < 6; r++)
                {
                    float rz = -3.4f + r * 1.45f;
                    var rock = Box("Rubble", side * (6.4f + 0.5f * Story44Geometry.Frac(r * 0.618f)), GroundY + 0.12f, rz,
                        0.35f + 0.2f * Story44Geometry.Frac(r * 0.37f), 0.3f, 0.3f, r % 2 == 0 ? StoneDark : StoneB);
                    rock.localRotation = Quaternion.Euler(r * 11f, r * 37f, r * 7f);
                }
            }

            // east: taller ruined shrine blocks framing the right edge (west is framed by trees)
            for (int i = 0; i < 3; i++)
            {
                float z = 2.6f - i * 2.6f;
                float h = 2.6f - i * 0.5f;
                var block = BoxTex("EastRuinBlock", 7.9f + 0.3f * i, h * 0.5f - 0.7f, z, 1.3f, h, 1.5f, i % 2 == 0 ? StoneB : StoneA, "slate", vertical: true);
                NoShadow(block);
                BoxTex("EastRuinCap", 7.9f + 0.3f * i, h - 0.65f, z, 1.45f, 0.14f, 1.65f, StoneC, "slate");
                Ball("EastRuinMoss", 7.75f + 0.3f * i, h - 0.56f, z + 0.2f, 1.0f, 0.16f, 0.9f, Moss);
            }

            // rope across the river between the inner north pillars (vines hang from it)
            Rope(new Vector3(-1.22f, 2.38f, IslandNorthZ + 0.06f), new Vector3(1.22f, 2.38f, IslandNorthZ + 0.06f), 0.32f, 8, 0.035f, transform);
        }

        private void Pillar(Vector3 basePos, float height, float width, bool broken)
        {
            var root = Group("RuinPillar", basePos);
            BoxTex("PillarBase", 0f, 0.12f, 0f, width + 0.14f, 0.24f, width + 0.14f, StoneB, "slate", root, vertical: true);
            BoxTex("PillarShaft", 0f, height * 0.5f, 0f, width, height - 0.2f, width, StoneA, "slate", root, vertical: true);
            for (int b = 1; b < 4; b++)
            {
                Box("PillarCourse", 0f, height * b / 4f, 0f, width + 0.03f, 0.04f, width + 0.03f, StoneDark, root);
            }
            if (broken)
            {
                var chunk = BoxTex("PillarTopBroken", 0.04f, height - 0.02f, 0f, width * 0.8f, 0.3f, width * 0.75f, StoneC, "slate", root, vertical: true);
                chunk.localRotation = Quaternion.Euler(6f, 18f, -9f);
            }
            else
            {
                BoxTex("PillarCapital", 0f, height - 0.05f, 0f, width + 0.16f, 0.22f, width + 0.16f, StoneC, "slate", root, vertical: true);
                Ball("PillarMoss", 0f, height + 0.08f, 0f, width + 0.1f, 0.12f, width + 0.1f, Moss, root);
            }
            NoShadow(root);
        }

        private void BuildTorches()
        {
            // north-west / north-east: mounted on the outer back pillars; south corners: free-standing posts
            Torch(new Vector3(-6.1f, 1.38f, IslandNorthZ - 0.26f), true, 0);
            Torch(new Vector3(6.1f, 1.38f, IslandNorthZ - 0.26f), true, 1);
            Torch(new Vector3(-6.18f, 1.0f, IslandSouthZ - 0.22f), false, 2);
            Torch(new Vector3(6.18f, 1.0f, IslandSouthZ - 0.22f), false, 3);
        }

        private void Torch(Vector3 pos, bool wallMounted, int index)
        {
            var root = Group($"Torch_{index}", pos);
            var iron = Mat("#2B2723");
            if (wallMounted)
            {
                Box("Bracket", new Vector3(0f, -0.16f, 0.12f), new Vector3(0.06f, 0.06f, 0.26f), iron, root);
                Box("BracketStem", new Vector3(0f, -0.09f, 0f), new Vector3(0.05f, 0.16f, 0.05f), iron, root);
            }
            else
            {
                // stone plinth rising from the jungle floor to floor level, wooden post on top
                const float plinthTop = 0.1f;
                BoxTex("TorchPlinth", 0f, (GroundY + plinthTop) * 0.5f - pos.y, 0f, 0.5f, plinthTop - GroundY, 0.5f, StoneB, "slate", root, vertical: true);
                BoxTex("TorchPlinthCap", 0f, plinthTop + 0.03f - pos.y, 0f, 0.58f, 0.06f, 0.58f, StoneC, "slate", root);
                Cyl("TorchPost", 0f, -(pos.y - plinthTop) * 0.5f, 0f, 0.13f, pos.y - plinthTop, "#4A3524", root);
                Cyl("PostWrap", 0f, -0.25f, 0f, 0.16f, 0.12f, RopeHex, root);
            }
            Cyl("TorchBowl", 0f, 0f, 0f, 0.26f, 0.12f, "#2B2723", root);
            Cyl("TorchCoals", 0f, 0.05f, 0f, 0.2f, 0.03f, "#5A2A12", root);

            var flame = Group("Flame", new Vector3(0f, 0.06f, 0f), root);
            var outer = Shape(PrimitiveType.Sphere, "FlameOuter", new Vector3(0f, 0.15f, 0f), new Vector3(0.22f, 0.34f, 0.22f), Glow("#FF8A2A", 2.2f), flame);
            var inner = Shape(PrimitiveType.Sphere, "FlameCore", new Vector3(0f, 0.11f, 0f), new Vector3(0.12f, 0.2f, 0.12f), Glow("#FFE07A", 2.6f), flame);
            NoShadow(outer);
            NoShadow(inner);
            var light = PointLight("TorchLight", new Vector3(0f, 0.38f, wallMounted ? -0.2f : 0.1f), Oc2Palette.Hex("#FFA24A"), 1.8f, 4.6f, root);
            _torches.Add((light, flame, 1.8f));
            NoShadow(root);
        }

        // ================================================================ jungle backdrop

        private void BuildJungle()
        {
            // west edge: big tree trunks with buttress roots (frame the left of the screen)
            Tree(new Vector3(-7.7f, GroundY, 2.9f), 1.35f, 6.5f, 0);
            Tree(new Vector3(-8.6f, GroundY, -2.1f), 1.1f, 6f, 1);
            Tree(new Vector3(-4.2f, GroundY, 8.6f), 1.5f, 6.5f, 2);
            Tree(new Vector3(4.6f, GroundY, 9.2f), 1.4f, 6.5f, 3);
            Tree(new Vector3(9.6f, GroundY, 6.2f), 1.2f, 6f, 4);

            // giant roots crawling over the north jungle floor
            var rootMat = Mat("#33271E");
            Vector3[] roots =
            {
                new Vector3(-3.0f, -0.12f, 5.2f), new Vector3(-5.4f, -0.14f, 6.1f), new Vector3(2.6f, -0.12f, 5.6f),
                new Vector3(5.2f, -0.14f, 6.4f), new Vector3(-1.9f, -0.14f, 7.4f), new Vector3(2.0f, -0.14f, 7.9f)
            };
            for (int i = 0; i < roots.Length; i++)
            {
                var r = Shape(PrimitiveType.Cylinder, "GiantRoot", roots[i], new Vector3(0.36f - 0.04f * (i % 3), 1.5f, 0.36f - 0.04f * (i % 3)), rootMat);
                r.localRotation = Quaternion.Euler(0f, 35f + i * 52f, 84f);
            }

            // ferns and rocks around the kitchen (never on the islands)
            Vector3[] ferns =
            {
                new Vector3(-2.4f, -0.2f, 4.6f), new Vector3(2.9f, -0.2f, 4.5f), new Vector3(-5.0f, -0.2f, 4.9f), new Vector3(5.4f, -0.2f, 5.0f),
                new Vector3(-6.9f, GroundY, 0.6f), new Vector3(7.0f, GroundY, -0.6f), new Vector3(-7.0f, GroundY, -3.6f), new Vector3(7.3f, GroundY, -3.9f),
                new Vector3(-1.8f, -0.2f, 6.6f), new Vector3(1.6f, -0.2f, 6.2f), new Vector3(-3.6f, -0.2f, -4.6f), new Vector3(3.4f, -0.2f, -4.7f)
            };
            for (int i = 0; i < ferns.Length; i++) Fern(ferns[i], 0.75f + 0.25f * Story44Geometry.Frac(i * 0.618f), i);

            var rockMat = Catalog != null && Catalog.mineDarkRockMat != null ? Catalog.mineDarkRockMat : Mat("#3B4038");
            Vector3[] rocks =
            {
                new Vector3(-4.1f, -0.12f, 4.4f), new Vector3(3.9f, -0.12f, 4.3f), new Vector3(-6.6f, -0.12f, 5.5f), new Vector3(6.9f, -0.12f, 4.6f),
                new Vector3(-1.6f, -0.12f, 4.25f), new Vector3(1.7f, -0.12f, 4.4f), new Vector3(-2.2f, -0.14f, -4.3f), new Vector3(2.4f, -0.14f, -4.35f),
                new Vector3(-5.2f, -0.14f, -4.4f), new Vector3(5.0f, -0.14f, -4.45f)
            };
            for (int i = 0; i < rocks.Length; i++)
            {
                float s = 0.32f + 0.3f * Story44Geometry.Frac(i * 0.414f);
                var rock = Box("Rock", rocks[i], new Vector3(s * 1.3f, s * 0.7f, s), rockMat);
                rock.localRotation = Quaternion.Euler(i * 13f, i * 41f, i * 7f);
            }

            // fallen log on the north bank
            var fallen = Shape(PrimitiveType.Cylinder, "FallenLog", new Vector3(-3.4f, 0.02f, 6.9f), new Vector3(0.5f, 1.4f, 0.5f), Mat("#4A3626"));
            fallen.localRotation = Quaternion.Euler(0f, 70f, 90f);
            var logMoss = Ball("LogMoss", -3.4f, 0.27f, 6.9f, 1.6f, 0.1f, 0.42f, Moss);
            logMoss.localRotation = Quaternion.Euler(0f, 70f, 0f);

            // fireflies over the jungle edges
            var fly = Glow("#E9FF8A", 2.4f);
            Vector3[] flies =
            {
                new Vector3(-4.5f, 1.2f, 5.2f), new Vector3(-2.5f, 0.9f, 6.8f), new Vector3(2.6f, 1.1f, 5.6f), new Vector3(4.8f, 1.4f, 6.9f),
                new Vector3(-7.2f, 1.6f, 1.0f), new Vector3(7.0f, 1.3f, 0.2f), new Vector3(-6.9f, 1.0f, -2.6f), new Vector3(7.3f, 0.9f, -3.0f),
                new Vector3(-1.4f, 1.5f, 4.7f), new Vector3(1.9f, 1.3f, 7.6f), new Vector3(-5.9f, 0.8f, 7.9f), new Vector3(6.1f, 1.0f, 8.2f)
            };
            for (int i = 0; i < flies.Length; i++)
            {
                var f = Shape(PrimitiveType.Sphere, "Firefly", flies[i], Vector3.one * 0.05f, fly);
                NoShadow(f);
                _fireflies.Add((f, flies[i]));
            }
        }

        private void Tree(Vector3 basePos, float diameter, float height, int seed)
        {
            var root = Group("JungleTree", basePos);
            var bark = Mat(BarkHex);
            Cyl("Trunk", 0f, height * 0.5f, 0f, diameter, height, BarkHex, root);
            Cyl("TrunkFlare", 0f, 0.25f, 0f, diameter * 1.45f, 0.5f, "#33271E", root);
            for (int k = 0; k < 5; k++)
            {
                float a = (k * 72f + seed * 23f) * Mathf.Deg2Rad;
                var dir = new Vector3(Mathf.Cos(a), -0.42f, Mathf.Sin(a)).normalized;
                var r = Shape(PrimitiveType.Cylinder, "Buttress", new Vector3(Mathf.Cos(a) * diameter * 0.75f, 0.32f, Mathf.Sin(a) * diameter * 0.75f),
                    new Vector3(0.26f, 0.75f, 0.26f), bark, root);
                r.localRotation = Quaternion.FromToRotation(Vector3.up, dir);
            }
            string[] leaf = { "#1E3B22", "#24472A", "#2B5230" };
            for (int c = 0; c < 3; c++)
            {
                float ox = (c - 1) * diameter * 0.9f;
                float oz = (c == 1 ? 0.5f : -0.3f) * diameter;
                Ball("Canopy", ox, height - 0.6f + 0.35f * c, oz, diameter * 3.2f, diameter * 1.7f, diameter * 2.8f, leaf[(c + seed) % 3], root);
            }
            // rope wrapped around the trunk like the reference's lashed trees
            Cyl("TrunkRope", 0f, 1.6f + 0.2f * (seed % 2), 0f, diameter + 0.04f, 0.1f, RopeHex, root);
            NoShadow(root);
        }

        private void Fern(Vector3 centre, float size, int seed)
        {
            var root = Group("Fern", centre);
            string hex = seed % 2 == 0 ? "#2F5E2C" : "#3C7A34";
            for (int b = 0; b < 7; b++)
            {
                var blade = Group("Frond", Vector3.zero, root);
                blade.localRotation = Quaternion.Euler(-28f - 8f * (b % 2), b * 51.4f + seed * 17f, 0f);
                Box("FrondLeaf", 0f, 0f, size * 0.45f, 0.13f * size, 0.02f, size * 0.9f, hex, blade);
            }
            NoShadow(root);
        }

        // ================================================================ vines & mist

        private void BuildVines()
        {
            foreach (float side in new[] { -1f, 1f })
            {
                float[] xs = { 1.7f, 2.75f, 4.35f, 5.35f };
                for (int i = 0; i < xs.Length; i++)
                {
                    // short vines over the (≥ 0.7 m) ruin wall face behind the north counters
                    Vine(new Vector3(side * xs[i], 0.68f, IslandNorthZ - 0.33f), 2 + (i % 2), i + (side > 0f ? 4 : 0), 1f);
                }
                Vine(new Vector3(side * 6.1f, 2.85f, IslandNorthZ - 0.25f), 6, side > 0f ? 11 : 12, 0.8f);
                Vine(new Vector3(side * 1.22f, 2.45f, IslandNorthZ - 0.2f), 5, side > 0f ? 13 : 14, 0.8f);
            }
            // over the river from the rope between the inner pillars
            Vine(new Vector3(-0.62f, 2.15f, IslandNorthZ + 0.06f), 5, 20, 1.2f);
            Vine(new Vector3(0.0f, 2.06f, IslandNorthZ + 0.06f), 6, 21, 1.2f);
            Vine(new Vector3(0.58f, 2.15f, IslandNorthZ + 0.06f), 4, 22, 1.2f);
            // east ruin vines
            Vine(new Vector3(7.3f, 1.8f, 2.0f), 6, 23, 0.9f);
            Vine(new Vector3(7.5f, 1.3f, -0.4f), 5, 24, 0.9f);
            // west tree vines and a hanging lantern
            Vine(new Vector3(-7.1f, 3.0f, 2.4f), 7, 25, 0.9f);
            Vine(new Vector3(-8.0f, 2.6f, -2.0f), 6, 26, 0.9f);
            Box("LanternArm", -6.98f, 2.33f, 3.28f, 0.62f, 0.07f, 0.07f, BarkHex);
            Lantern(new Vector3(-6.75f, 2.3f, 3.3f));
        }

        private void Vine(Vector3 top, int segments, int seed, float weight)
        {
            var pivot = Group("Vine", top);
            for (int k = 0; k < segments; k++)
            {
                Box("VineSeg", 0f, -0.09f - k * 0.17f, 0f, 0.045f, 0.18f, 0.045f, "#3E6B2E", pivot);
                if ((k + seed) % 2 == 0)
                {
                    var leaf = Box("VineLeaf", (k % 4 < 2 ? 1f : -1f) * 0.06f, -0.12f - k * 0.17f, 0f, 0.12f, 0.02f, 0.08f, "#5C9A3A", pivot);
                    leaf.localRotation = Quaternion.Euler(0f, seed * 29f + k * 40f, (k % 4 < 2 ? -1f : 1f) * 25f);
                }
            }
            NoShadow(pivot);
            _swayers.Add((pivot, seed * 0.77f, weight));
        }

        private void Lantern(Vector3 top)
        {
            var pivot = Group("HangingLantern", top);
            Box("LanternCord", 0f, -0.25f, 0f, 0.02f, 0.5f, 0.02f, RopeHex, pivot);
            Box("LanternCap", 0f, -0.52f, 0f, 0.2f, 0.06f, 0.2f, "#2B2723", pivot);
            var glass = Shape(PrimitiveType.Cube, "LanternGlow", new Vector3(0f, -0.66f, 0f), new Vector3(0.16f, 0.22f, 0.16f), Glow("#FFD27A", 1.8f), pivot);
            NoShadow(glass);
            Box("LanternBase", 0f, -0.79f, 0f, 0.2f, 0.05f, 0.2f, "#2B2723", pivot);
            NoShadow(pivot);
            _swayers.Add((pivot, 3.3f, 0.7f));
        }

        private void BuildMist()
        {
            var mat = MistMaterial(new Color(0.80f, 0.94f, 0.82f, 0.13f));
            if (mat == null) return;
            (Vector3 pos, Vector3 size, float minX, float maxX)[] puffs =
            {
                (new Vector3(0f, 0.12f, 5.2f), new Vector3(2.8f, 0.45f, 1.5f), -1.4f, 1.4f),
                (new Vector3(0.4f, 0.2f, 7.6f), new Vector3(3.4f, 0.5f, 1.8f), -1.6f, 1.8f),
                (new Vector3(-0.3f, 0.25f, 10.2f), new Vector3(4.0f, 0.6f, 2.0f), -2f, 2f),
                (new Vector3(0f, 0.02f, -4.7f), new Vector3(2.6f, 0.35f, 1.2f), -1.2f, 1.2f),
                (new Vector3(-8.6f, -0.2f, 4.6f), new Vector3(4.2f, 0.7f, 2.4f), -10.5f, -6.8f),
                (new Vector3(8.8f, -0.2f, 3.6f), new Vector3(4.2f, 0.7f, 2.4f), 6.8f, 10.8f),
                (new Vector3(-9.4f, -0.25f, -1.5f), new Vector3(3.8f, 0.6f, 2.2f), -11f, -7.2f),
                (new Vector3(9.3f, -0.25f, -2.1f), new Vector3(3.8f, 0.6f, 2.2f), 7.2f, 11f),
                (new Vector3(-4.2f, -0.1f, 9.0f), new Vector3(4.6f, 0.7f, 2.2f), -6.5f, -2.2f),
                (new Vector3(4.6f, -0.1f, 8.6f), new Vector3(4.6f, 0.7f, 2.2f), 2.2f, 6.8f)
            };
            for (int i = 0; i < puffs.Length; i++)
            {
                var m = Shape(PrimitiveType.Sphere, "Mist", puffs[i].pos, puffs[i].size, mat);
                NoShadow(m);
                var r = m.GetComponent<Renderer>();
                if (r != null) r.receiveShadows = false;
                _mist.Add((m, puffs[i].minX, puffs[i].maxX, 0.05f + 0.05f * Story44Geometry.Frac(i * 0.618f)));
            }
        }

        // ================================================================ ambient animation

        /// <summary>Signed current gust (−1..1) from the stage rig, 0 outside a match.</summary>
        private static float WindSigned()
        {
            var director = KitchenMatchDirector.Instance;
            if (director == null) return 0f;
            return director.ActiveRig is Story44Rig rig ? rig.Strength * rig.Direction : 0f;
        }

        private void Tick(float dt)
        {
            _time += dt;
            float t = _time;
            float wind = WindSigned();

            for (int i = 0; i < _foam.Count; i++)
            {
                var f = _foam[i];
                if (f.tr == null) continue;
                Vector3 p = f.tr.localPosition;
                p.z -= f.speed * dt;
                p.x += wind * 0.12f * dt;
                if (p.z < -7f) p.z += 19f;
                p.x = Mathf.Clamp(p.x, -0.82f, 0.82f);
                f.tr.localPosition = p;
            }

            for (int i = 0; i < _bubbles.Count; i++)
            {
                var b = _bubbles[i];
                if (b.tr == null) continue;
                float u = Story44Geometry.Frac(t * 0.42f + i * 0.37f);
                float s = u < 0.86f ? 0.04f + 0.15f * (u / 0.86f) : 0f;
                b.tr.localScale = new Vector3(s, s * 0.8f, s);
                b.tr.localPosition = b.basePos + new Vector3(0f, s * 0.25f, 0f);
            }

            for (int i = 0; i < _pads.Count; i++)
            {
                var p = _pads[i];
                if (p.tr == null) continue;
                p.tr.localPosition = p.basePos + new Vector3(wind * 0.04f, 0.006f * Mathf.Sin(t * 1.3f + i), 0f);
                p.tr.localRotation = Quaternion.Euler(0f, i * 47f + 6f * Mathf.Sin(t * 0.4f + i), 0f);
            }

            for (int i = 0; i < _swayers.Count; i++)
            {
                var v = _swayers[i];
                if (v.pivot == null) continue;
                float sway = Mathf.Sin(t * 1.1f + v.phase) * 3f + wind * 22f * v.weight + Mathf.Sin(t * 7f + v.phase) * 2.5f * Mathf.Abs(wind);
                v.pivot.localRotation = Quaternion.Euler(Mathf.Sin(t * 0.8f + v.phase) * 2.5f, 0f, sway);
            }

            for (int i = 0; i < _torches.Count; i++)
            {
                var tc = _torches[i];
                float flicker = 0.86f + 0.1f * Mathf.Sin(t * 13f + i * 2.1f) + 0.05f * Mathf.Sin(t * 29f + i);
                if (tc.light != null) tc.light.intensity = tc.baseIntensity * flicker;
                if (tc.flame != null)
                {
                    tc.flame.localScale = new Vector3(1f, 0.9f + 0.14f * Mathf.Sin(t * 17f + i), 1f);
                    tc.flame.localRotation = Quaternion.Euler(0f, 0f, -wind * 28f + 3f * Mathf.Sin(t * 9f + i));
                }
            }

            for (int i = 0; i < _fireflies.Count; i++)
            {
                var f = _fireflies[i];
                if (f.tr == null) continue;
                f.tr.localPosition = f.basePos + new Vector3(
                    Mathf.Sin(t * 0.7f + i) * 0.35f + wind * 0.4f,
                    Mathf.Sin(t * 1.3f + i * 1.7f) * 0.18f,
                    Mathf.Cos(t * 0.55f + i * 0.9f) * 0.3f);
                float glow = 0.05f * (0.55f + 0.45f * Mathf.Sin(t * 3f + i * 1.3f));
                f.tr.localScale = new Vector3(glow, glow, glow);
            }

            for (int i = 0; i < _mist.Count; i++)
            {
                var m = _mist[i];
                if (m.tr == null) continue;
                Vector3 p = m.tr.localPosition;
                p.x += (m.drift + wind * 0.9f) * dt;
                if (p.x > m.maxX) p.x = m.minX;
                else if (p.x < m.minX) p.x = m.maxX;
                m.tr.localPosition = p;
            }
        }

        // ================================================================ material helpers

        private static void NoShadow(Transform root)
        {
            if (root == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true)) r.shadowCastingMode = ShadowCastingMode.Off;
        }

        private Material Glow(string hex, float intensity)
        {
            string key = hex + "@" + intensity.ToString("0.00");
            if (_glowCache.TryGetValue(key, out var cached)) return cached;
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) return Mat(hex);
            var c = Oc2Palette.Hex(hex);
            var m = new Material(shader) { name = "S44Env_Glow" };
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0.35f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownMaterials.Add(m);
            _glowCache[key] = m;
            return m;
        }

        /// <summary>Soft alpha-blended URP Unlit for mist (null when the shader is unavailable: the mist is then skipped).</summary>
        private Material MistMaterial(Color c)
        {
            var shader = Shader.Find("Universal Render Pipeline/Unlit");
            if (shader == null) return null;
            var m = new Material(shader) { name = "S44Env_Mist" };
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f);
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.SetOverrideTag("RenderType", "Transparent");
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.SetColor("_BaseColor", c);
            _ownMaterials.Add(m);
            return m;
        }

        protected override void OnDestroy()
        {
            for (int i = 0; i < _ownMaterials.Count; i++)
            {
                var m = _ownMaterials[i];
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _ownMaterials.Clear();
            _glowCache.Clear();
            base.OnDestroy();
        }
    }
}
