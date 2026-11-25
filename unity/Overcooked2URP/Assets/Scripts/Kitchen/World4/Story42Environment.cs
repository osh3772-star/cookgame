using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-2 "늪지 뗏목" static scenery: murky green swamp water around and under the two rafts (the rafts
    /// themselves move and are built by <see cref="Story42Rig"/>), drifting algae and lily pads, a muddy north bank
    /// with cypress trunks, spilling roots, ferns and an old pole fence, water cypresses and stumps on the sides,
    /// lantern posts with warm flickering lights, cattails, a floating log and fireflies, under a light green fog.
    /// Everything stays outside the raft footprint (|x| &lt; 5.0, |z| &lt; 4.3 at any separation) and nothing taller
    /// than the raft posts sits near the south edge.
    /// </summary>
    public sealed class Story42Environment : World4EnvironmentBase
    {
        private const string WaterTint = "#6A962F";
        private float _time;

        protected override void BuildStage()
        {
            SetLighting("#6F8F68", "#46663F", "#24311E", "#55734A", 15f, 42f,
                "#F4EACB", 1.0f, new Vector3(54f, -32f, 0f), "#9FD1B0", 0.46f);

            // Swamp water around and under the rafts (rafts float with their log bottoms just below it).
            Water("SwampWater", 0f, -0.24f, 3f, 48f, 36f, WaterTint);

            BuildAlgae();
            BuildLilyPads();
            BuildNorthBank();
            BuildWaterCypresses();
            BuildStumpsAndLog();
            BuildCattails();
            BuildLanterns();
            BuildFireflies();

            AddTicker(dt => _time += dt);
        }

        // ------------------------------------------------------------------ water surface details

        private void BuildAlgae()
        {
            // (x, z, diameter, light?) — flat scum patches on the water, slowly turning.
            float[,] patches =
            {
                { -6.6f, -2.9f, 2.2f, 1f }, { 6.3f, -3.3f, 1.8f, 1f }, { -7.7f, 1.9f, 2.4f, 0f }, { 7.9f, 1.2f, 2.1f, 1f },
                { -3.1f, 5.2f, 1.5f, 1f }, { 2.7f, 5.3f, 1.9f, 0f }, { 9.6f, -1.2f, 2.6f, 0f }, { -9.7f, -0.6f, 2.6f, 1f },
                { 0.4f, 5.4f, 1.2f, 1f }, { -5.6f, 4.9f, 1.4f, 0f }, { 5.9f, 4.6f, 1.6f, 1f }
            };
            var algae = new List<Transform>();
            for (int i = 0; i < patches.GetLength(0); i++)
            {
                var t = Cyl($"Algae_{i}", patches[i, 0], -0.214f, patches[i, 1], patches[i, 2], 0.008f,
                    patches[i, 3] > 0.5f ? "#93B83F" : "#4D7226");
                t.localScale = new Vector3(patches[i, 2], 0.004f, patches[i, 2] * 0.72f);
                t.localRotation = Quaternion.Euler(0f, i * 37f, 0f);
                algae.Add(t);
            }
            var arr = algae.ToArray();
            AddTicker(dt =>
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    if (arr[i] == null) continue;
                    arr[i].localRotation = Quaternion.Euler(0f, i * 37f + Mathf.Sin(_time * 0.07f + i) * 12f, 0f);
                }
            });
        }

        private void BuildLilyPads()
        {
            // (x, z, diameter, flower?) — all outside the raft footprint and the opening gap between the rafts.
            float[,] pads =
            {
                { -5.5f, -2.2f, 0.62f, 1f }, { -5.9f, -1.5f, 0.42f, 0f }, { -6.3f, 0.7f, 0.7f, 0f }, { -5.4f, 1.5f, 0.46f, 1f },
                { 5.7f, -0.9f, 0.66f, 0f }, { 6.2f, -0.2f, 0.44f, 1f }, { 6.4f, 2.0f, 0.72f, 1f }, { 5.6f, 3.1f, 0.5f, 0f },
                { -5.2f, 4.7f, 0.6f, 0f }, { -4.4f, 5.2f, 0.42f, 1f }, { 4.9f, 5.0f, 0.64f, 0f }, { 3.9f, 5.5f, 0.4f, 0f },
                { -2.0f, 5.0f, 0.5f, 0f }, { 1.4f, 4.9f, 0.56f, 1f }, { -7.2f, -3.9f, 0.6f, 0f }, { 7.0f, -3.7f, 0.68f, 1f },
                { -8.6f, 3.4f, 0.7f, 0f }, { 8.8f, -2.6f, 0.62f, 0f }
            };
            var roots = new List<Transform>();
            for (int i = 0; i < pads.GetLength(0); i++)
            {
                float d = pads[i, 2];
                var root = Group($"LilyPad_{i}", new Vector3(pads[i, 0], -0.205f, pads[i, 1]));
                root.localRotation = Quaternion.Euler(0f, i * 53f, 0f);
                Cyl("Pad", 0f, 0f, 0f, d, 0.02f, i % 3 == 0 ? "#4F8F30" : "#5FA236", root);
                // notch: a water-coloured wedge cut into the rim
                var notch = Box("Notch", d * 0.3f, 0.004f, 0f, d * 0.42f, 0.02f, d * 0.08f, "#4E7A2A", root);
                notch.localRotation = Quaternion.Euler(0f, 8f, 0f);
                Cyl("Vein", 0f, 0.012f, 0f, d * 0.18f, 0.006f, "#7DBA4A", root);
                if (pads[i, 3] > 0.5f)
                {
                    Ball("FlowerOuter", -d * 0.12f, 0.06f, -d * 0.08f, 0.17f, 0.09f, 0.17f, "#F3A9C6", root);
                    Ball("FlowerInner", -d * 0.12f, 0.1f, -d * 0.08f, 0.09f, 0.07f, 0.09f, "#FBE7EF", root);
                    Ball("FlowerHeart", -d * 0.12f, 0.13f, -d * 0.08f, 0.04f, 0.03f, 0.04f, "#F6D24A", root);
                }
                roots.Add(root);
            }
            var arr = roots.ToArray();
            AddTicker(dt =>
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    if (arr[i] == null) continue;
                    Vector3 p = arr[i].localPosition;
                    p.y = -0.205f + Mathf.Sin(_time * 0.9f + i * 1.3f) * 0.008f;
                    arr[i].localPosition = p;
                    arr[i].localRotation = Quaternion.Euler(0f, i * 53f + Mathf.Sin(_time * 0.21f + i) * 9f, 0f);
                }
            });
        }

        // ------------------------------------------------------------------ north bank (top of the screen)

        private void BuildNorthBank()
        {
            const float front = 6.1f;
            Box("BankBody", 0f, -0.2f, front + 5.6f, 52f, 0.9f, 11.2f, "#2C3A24");
            Box("BankBackdrop", 0f, 1.2f, front + 9.5f, 56f, 3.2f, 1.2f, "#1D281B");

            // irregular muddy lip along the water
            for (int i = -7; i <= 7; i++)
            {
                float x = i * 3.4f + ((i * 13) % 5 - 2) * 0.25f;
                float z = front - 0.15f + ((i * 7) % 3 - 1) * 0.22f;
                var lip = Box($"BankLip_{i}", x, -0.12f, z, 3.8f, 0.62f, 1.3f, (i & 1) == 0 ? "#3A3722" : "#33402A");
                lip.localRotation = Quaternion.Euler(0f, ((i * 11) % 7 - 3) * 3f, ((i * 5) % 3 - 1) * 2f);
            }

            // dark rocks on the lip (project rock material when available)
            var rock = Catalog != null && Catalog.mineDarkRockMat != null ? Catalog.mineDarkRockMat : Mat("#4A5048", 0.15f);
            float[,] rocks =
            {
                { -10.4f, 6.0f, 0.9f }, { -6.9f, 6.3f, 0.6f }, { -1.6f, 6.0f, 0.75f }, { 2.1f, 6.4f, 0.55f },
                { 5.6f, 6.1f, 0.85f }, { 9.8f, 6.2f, 0.7f }, { -4.1f, 6.9f, 0.5f }, { 7.6f, 7.1f, 0.6f }
            };
            for (int i = 0; i < rocks.GetLength(0); i++)
            {
                float s = rocks[i, 2];
                var r = Shape(PrimitiveType.Sphere, $"BankRock_{i}", new Vector3(rocks[i, 0], 0.12f, rocks[i, 1]),
                    new Vector3(s * 1.3f, s * 0.7f, s), rock);
                r.localRotation = Quaternion.Euler(0f, i * 41f, 0f);
            }

            // old pole fence with a sagging rope along the bank
            for (int i = -6; i <= 6; i++)
            {
                float x = i * 2.3f + ((i * 3) % 2) * 0.2f;
                float h = 1.0f + ((i * 7) % 3) * 0.18f;
                var pole = Cyl($"FencePole_{i}", x, 0.25f + h * 0.5f, 7.0f, 0.15f, h, "#4A3A28");
                pole.localRotation = Quaternion.Euler(((i * 5) % 3 - 1) * 4f, 0f, ((i * 3) % 3 - 1) * 5f);
                if (i < 6)
                {
                    var rope = Box($"FenceRope_{i}", x + 1.15f, 0.95f, 7.0f, 2.3f, 0.03f, 0.03f, "#BFAF84");
                    rope.localRotation = Quaternion.Euler(0f, 0f, ((i & 1) == 0 ? 2f : -2f));
                }
            }

            // ferns on the bank
            float[,] ferns = { { -9.0f, 6.7f }, { -5.3f, 7.4f }, { -2.6f, 6.6f }, { 0.9f, 7.3f }, { 3.6f, 6.7f }, { 6.6f, 7.5f }, { 11.0f, 6.8f } };
            for (int i = 0; i < ferns.GetLength(0); i++) Fern(ferns[i, 0], ferns[i, 1], i);

            // cypress trunks rising out of the top of the frame
            float[,] trees =
            {
                { -12.0f, 8.0f, 1.05f }, { -8.4f, 9.2f, 0.85f }, { -4.8f, 7.8f, 1.0f }, { -1.2f, 9.4f, 0.8f },
                { 2.6f, 8.2f, 0.95f }, { 6.2f, 9.0f, 0.9f }, { 10.4f, 7.9f, 1.1f }
            };
            for (int i = 0; i < trees.GetLength(0); i++) Cypress($"BankCypress_{i}", trees[i, 0], 0.25f, trees[i, 1], trees[i, 2], 6.5f, i, true);
        }

        private void Fern(float x, float z, int seed)
        {
            var root = Group($"Fern_{seed}", new Vector3(x, 0.25f, z));
            for (int k = 0; k < 7; k++)
            {
                var pivot = Group("Frond", Vector3.zero, root);
                pivot.localRotation = Quaternion.Euler(-38f - (k % 3) * 8f, k * (360f / 7f) + seed * 11f, 0f);
                Box("Leaf", 0f, 0f, 0.34f, 0.16f, 0.02f, 0.7f, (k & 1) == 0 ? "#3C6B32" : "#2F5A2A", pivot);
            }
        }

        /// <summary>Cypress-like trunk: flared buttress, tapering trunk, radiating roots, knees and hanging moss.</summary>
        private void Cypress(string name, float x, float baseY, float z, float scale, float height, int seed, bool onBank)
        {
            var root = Group(name, new Vector3(x, baseY, z));
            root.localScale = Vector3.one * scale;
            const string bark = "#3E3426";
            Cyl("Buttress", 0f, 0.35f, 0f, 1.35f, 0.7f, "#3A3024", root);
            Cyl("TrunkLow", 0f, 1.2f, 0f, 0.92f, 1.2f, bark, root);
            Cyl("Trunk", 0f, 1.8f + height * 0.5f, 0f, 0.66f, height, bark, root);
            for (int k = 0; k < 6; k++)
            {
                var arm = Group("Root", new Vector3(0f, 0.3f, 0f), root);
                arm.localRotation = Quaternion.Euler(0f, k * 60f + seed * 17f, 0f);
                var r = Box("RootLimb", 0f, -0.08f, 0.85f, 0.2f, 0.18f, 1.25f, "#43382A", arm);
                r.localRotation = Quaternion.Euler(18f + (k % 2) * 8f, 0f, 0f);
            }
            if (!onBank)
            {
                for (int k = 0; k < 4; k++)
                {
                    float a = (k * 90f + seed * 23f) * Mathf.Deg2Rad;
                    Cyl("Knee", Mathf.Cos(a) * 1.15f, 0.05f, Mathf.Sin(a) * 1.15f, 0.16f, 0.36f + (k % 2) * 0.14f, "#4A3E2D", root);
                }
            }
            for (int k = 0; k < 3; k++)
            {
                float a = (k * 120f + seed * 31f) * Mathf.Deg2Rad;
                Box("Moss", Mathf.Cos(a) * 0.36f, 3.0f + k * 0.5f, Mathf.Sin(a) * 0.36f, 0.08f, 0.9f, 0.05f, "#6F8A55", root);
            }
            Ball("CanopyLow", 0.4f, 1.8f + height + 0.2f, 0.1f, 3.2f, 1.2f, 2.6f, "#24402A", root);
            Ball("CanopyHigh", -0.3f, 1.8f + height + 0.9f, -0.2f, 2.4f, 1.0f, 2.2f, "#2C4A2F", root);
        }

        // ------------------------------------------------------------------ side scenery

        private void BuildWaterCypresses()
        {
            // only north of the middle so tall trunks never cover the southern raft
            Cypress("WaterCypress_W", -7.6f, -0.3f, 3.3f, 0.8f, 4.2f, 3, false);
            Cypress("WaterCypress_E", 7.9f, -0.3f, 2.6f, 0.75f, 4.0f, 5, false);
        }

        private Transform _floatingLog;

        private void BuildStumpsAndLog()
        {
            float[,] stumps = { { -6.1f, -1.4f, 0.55f, 0.5f }, { 6.9f, 0.3f, 0.6f, 0.55f }, { -5.6f, 2.7f, 0.4f, 0.32f }, { 5.7f, -3.2f, 0.42f, 0.3f } };
            for (int i = 0; i < stumps.GetLength(0); i++)
            {
                float d = stumps[i, 2], h = stumps[i, 3];
                Cyl($"Stump_{i}", stumps[i, 0], -0.24f + h * 0.5f, stumps[i, 1], d, h, "#463A2A");
                Cyl($"StumpTop_{i}", stumps[i, 0], -0.24f + h + 0.006f, stumps[i, 1], d * 0.88f, 0.012f, "#8E7A55");
                Cyl($"StumpMoss_{i}", stumps[i, 0] + d * 0.1f, -0.24f + h + 0.014f, stumps[i, 1], d * 0.5f, 0.012f, "#5E8A3A");
            }

            var log = Group("FloatingLog", new Vector3(-6.7f, -0.2f, -3.4f));
            var body = Cyl("LogBody", 0f, 0f, 0f, 0.34f, 2.2f, "#4C402C", log);
            body.localRotation = Quaternion.Euler(0f, 0f, 90f);
            var end = Cyl("LogEnd", 1.1f, 0f, 0f, 0.28f, 0.012f, "#8B7651", log);
            end.localRotation = Quaternion.Euler(0f, 0f, 90f);
            Cyl("LogMoss", -0.3f, 0.16f, 0f, 0.5f, 0.02f, "#5C8A38", log);
            _floatingLog = log;
            AddTicker(dt =>
            {
                if (_floatingLog == null) return;
                _floatingLog.localPosition = new Vector3(-6.7f + Mathf.Sin(_time * 0.11f) * 0.25f, -0.2f + Mathf.Sin(_time * 0.8f) * 0.015f, -3.4f);
                _floatingLog.localRotation = Quaternion.Euler(0f, 28f + Mathf.Sin(_time * 0.13f) * 10f, Mathf.Sin(_time * 0.9f) * 1.5f);
            });
        }

        private void BuildCattails()
        {
            float[,] clusters = { { -6.8f, 4.6f }, { 6.3f, 5.1f }, { -9.1f, 1.5f }, { 9.1f, 0.6f }, { -4.6f, 5.7f }, { 8.4f, 3.9f } };
            var stalks = new List<Transform>();
            for (int c = 0; c < clusters.GetLength(0); c++)
            {
                var root = Group($"Cattails_{c}", new Vector3(clusters[c, 0], -0.24f, clusters[c, 1]));
                for (int k = 0; k < 6; k++)
                {
                    float a = (k * 67f + c * 29f) * Mathf.Deg2Rad;
                    float r = 0.12f + (k % 3) * 0.1f;
                    float h = 0.95f + ((k + c) % 3) * 0.16f;
                    var stalk = Group("Stalk", new Vector3(Mathf.Cos(a) * r, 0f, Mathf.Sin(a) * r), root);
                    Cyl("Stem", 0f, h * 0.5f, 0f, 0.03f, h, "#5E7F38", stalk);
                    if ((k & 1) == 0) Ball("Head", 0f, h - 0.1f, 0f, 0.07f, 0.24f, 0.07f, "#5B3A22", stalk);
                    var blade = Box("Blade", 0.04f, h * 0.35f, 0f, 0.05f, h * 0.7f, 0.012f, "#6E9440", stalk);
                    blade.localRotation = Quaternion.Euler(0f, k * 40f, 10f);
                    stalks.Add(stalk);
                }
            }
            var arr = stalks.ToArray();
            AddTicker(dt =>
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    if (arr[i] == null) continue;
                    arr[i].localRotation = Quaternion.Euler(Mathf.Sin(_time * 1.1f + i * 0.7f) * 3f, 0f, Mathf.Sin(_time * 0.8f + i) * 4f);
                }
            });
        }

        // ------------------------------------------------------------------ lights

        private void BuildLanterns()
        {
            var glass = Glow("#FFC46B", 2.3f);
            // (x, baseY, z, postHeight) — on stumps / the bank, never on the south edge
            float[,] posts = { { -6.1f, 0.26f, -1.4f, 1.35f }, { 6.9f, 0.31f, 0.3f, 1.35f }, { -5.8f, 0.25f, 6.8f, 1.7f }, { 4.6f, 0.25f, 6.9f, 1.7f } };
            var lights = new List<Light>();
            var swings = new List<Transform>();
            for (int i = 0; i < posts.GetLength(0); i++)
            {
                float x = posts[i, 0], y = posts[i, 1], z = posts[i, 2], h = posts[i, 3];
                float armDir = x < 0f ? 1f : -1f; // arm leans toward the kitchen side
                var root = Group($"LanternPost_{i}", new Vector3(x, y, z));
                Cyl("Post", 0f, h * 0.5f, 0f, 0.13f, h, "#4B3A26", root);
                Box("Arm", armDir * 0.28f, h - 0.04f, 0f, 0.62f, 0.08f, 0.08f, "#4B3A26", root);
                var brace = Box("Brace", armDir * 0.14f, h - 0.24f, 0f, 0.36f, 0.06f, 0.06f, "#4B3A26", root);
                brace.localRotation = Quaternion.Euler(0f, 0f, armDir * 45f);
                var swing = Group("Swing", new Vector3(armDir * 0.52f, h - 0.08f, 0f), root);
                Cyl("Rope", 0f, -0.12f, 0f, 0.02f, 0.24f, "#BFAF84", swing);
                Box("Cap", 0f, -0.27f, 0f, 0.2f, 0.05f, 0.2f, "#2C2C2A", swing);
                Box("Glass", new Vector3(0f, -0.41f, 0f), new Vector3(0.15f, 0.22f, 0.15f), glass, swing);
                Box("Base", 0f, -0.54f, 0f, 0.19f, 0.04f, 0.19f, "#2C2C2A", swing);
                lights.Add(PointLight($"LanternLight_{i}", new Vector3(0f, -0.42f, 0f), new Color(1f, 0.7f, 0.36f), 1.5f, 5f, swing));
                swings.Add(swing);
            }
            var la = lights.ToArray();
            var sa = swings.ToArray();
            AddTicker(dt =>
            {
                for (int i = 0; i < la.Length; i++)
                {
                    if (la[i] != null) la[i].intensity = 1.45f + 0.14f * Mathf.Sin(_time * 6.7f + i * 2.3f) + 0.07f * Mathf.Sin(_time * 12.9f + i);
                    if (sa[i] != null) sa[i].localRotation = Quaternion.Euler(Mathf.Sin(_time * 1.1f + i) * 4f, 0f, Mathf.Sin(_time * 0.85f + i * 1.7f) * 6f);
                }
            });
        }

        private void BuildFireflies()
        {
            var glow = Glow("#E6FF8A", 3.2f);
            // home points around the edges and over the bank (kept off the kitchen)
            float[,] homes =
            {
                { -7.2f, 1.4f, 0.0f }, { -6.4f, 1.9f, 3.9f }, { -8.6f, 1.2f, -1.8f }, { 7.0f, 1.5f, -1.2f }, { 6.6f, 2.0f, 3.2f },
                { 8.4f, 1.3f, 1.1f }, { -3.6f, 1.8f, 5.6f }, { 0.2f, 2.2f, 5.9f }, { 3.4f, 1.6f, 5.5f }, { -9.8f, 1.9f, 4.6f },
                { 9.6f, 1.7f, 4.8f }, { -5.4f, 1.1f, -3.0f }, { 5.6f, 1.2f, -4.0f }, { 1.8f, 2.6f, 6.6f }
            };
            int n = homes.GetLength(0);
            var flies = new Transform[n];
            var basePos = new Vector3[n];
            for (int i = 0; i < n; i++)
            {
                basePos[i] = new Vector3(homes[i, 0], homes[i, 1], homes[i, 2]);
                flies[i] = Box($"Firefly_{i}", basePos[i], new Vector3(0.06f, 0.06f, 0.06f), glow);
            }
            AddTicker(dt =>
            {
                for (int i = 0; i < flies.Length; i++)
                {
                    if (flies[i] == null) continue;
                    float t = _time * (0.35f + (i % 4) * 0.07f) + i * 1.9f;
                    flies[i].localPosition = basePos[i] + new Vector3(Mathf.Sin(t) * 0.6f, Mathf.Sin(t * 1.7f + i) * 0.25f, Mathf.Cos(t * 0.8f) * 0.5f);
                    float blink = 0.5f + 0.5f * Mathf.Sin(_time * 2.6f + i * 2.1f);
                    float s = 0.03f + 0.04f * blink;
                    flies[i].localScale = new Vector3(s, s, s);
                }
            });
        }

        /// <summary>Emissive variant of the cached base material for <paramref name="hex"/> (only used for glowing parts).</summary>
        private Material Glow(string hex, float intensity)
        {
            var m = Mat(hex, 0.5f);
            if (m == null) return null;
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", Oc2Palette.Hex(hex) * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            return m;
        }
    }
}
