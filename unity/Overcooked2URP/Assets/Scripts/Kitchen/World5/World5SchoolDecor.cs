using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    internal sealed class World5SchoolDecor : MonoBehaviour
    {
        private readonly Dictionary<string, Material> _surfaces = new Dictionary<string, Material>();
        private readonly List<(Transform ring, float height, float phase)> _mirrorRunes =
            new List<(Transform ring, float height, float phase)>();
        private readonly List<Transform> _portalMarkers = new List<Transform>();
        private readonly List<Renderer> _steppingStoneSlabs = new List<Renderer>();
        private Shader _lit;

        public void Build(bool school, Rect[] floors, Vector3[] portals, Light keyLight, Light fillLight,
            Transform[] platformRoots = null)
        {
            _lit = Shader.Find("Universal Render Pipeline/Lit");
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex("#BBBEEC");
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#779194");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex("#4E4474");
            RenderSettings.fog = false;
            LightColor(keyLight, "#FFE4C3", 1.3f, new Vector3(48f, -30f, 0f));
            LightColor(fillLight, "#C3D4FF", 0.89f, new Vector3(41f, 145f, 0f));

            PartTex(transform, "Aqueduct surrounding the kitchen", PrimitiveType.Cube,
                new Vector3(0f, -0.64f, 0f), new Vector3(43f, 0.18f, 34f),
                school ? "#285962" : "#3B3664", "slate", smoothness: 0.59f);

            for (int i = 0; i < floors.Length; i++)
            {
                float floorHeight = school && i == 1 ? World5SchoolCourses.MezzanineHeight : 0f;
                if (i >= 2 && school) { BuildSteppingStones(floors[i]); continue; }
                if (i >= 2) { BuildFloatingPlatform(floors[i], platformRoots != null ? platformRoots[i - 2] : null); continue; }
                BuildGallery(floors[i], floorHeight, school, school ? i : 0);
            }
            BuildChannelWater(school, floors);
            for (int i = 0; i < portals.Length; i++)
            {
                string marker = i == 0 ? "World5PortalEntry" : i == 1 ? "World5PortalExit" : $"World5UpperMirror{i}";
                string light = i < 2 ? (school ? "#63EDDB" : "#ECA6ED") : "#F7BF70";
                var markerRoot = CreateRoot(marker, transform, portals[i]);
                _portalMarkers.Add(markerRoot);
                BuildMirror(markerRoot, light, school, i);
            }

            BuildWaterDetails(school);
        }

        public void StepMirrors(float elapsed)
        {
            foreach (var (ring, height, phase) in _mirrorRunes)
            {
                ring.localPosition = new Vector3(0f, height + Mathf.Sin(elapsed * 2f + phase) * 0.035f, 0f);
                ring.localRotation = Quaternion.Euler(0f, elapsed * 30f + phase * 70f, 0f);
            }
        }

        /// <summary>Moves a portal marker root (5-4's mezzanine exits drift along X).</summary>
        public void SetPortalMarkerPosition(int index, Vector3 position)
        {
            if (index < 0 || index >= _portalMarkers.Count) return;
            _portalMarkers[index].localPosition = position;
        }

        /// <summary>
        /// Final QA step 4: 5-4's stepping stones periodically sink. Warning
        /// state blinks the slabs before they go under.
        /// </summary>
        public void SetSteppingStones(bool active, bool warning, float elapsed)
        {
            bool visible = active && (!warning || Mathf.Sin(elapsed * 10f) > -0.25f);
            foreach (var slab in _steppingStoneSlabs)
                if (slab != null) slab.enabled = visible;
        }

        private void BuildGallery(Rect floor, float y, bool school, int level)
        {
            float baseDepth = y > 0f ? 1.63f : 0.50f;
            var root = CreateRoot(level == 1 ? "Upper archive mezzanine" : "Kitchen gallery",
                transform, new Vector3(floor.center.x, y, floor.center.y));
            var rock = Surface(school ? "#374753" : "#473E59");
            var trim = Surface(school ? "#879DA2" : "#917A9D");
            var trimWarm = Surface(school ? "#B49365" : "#D1A16A", smoothness: 0.45f);
            PartTex(root, "Load-bearing stone deck", PrimitiveType.Cube, Vector3.down * (baseDepth / 2f + 0.03f),
                new Vector3(floor.width, baseDepth, floor.height), school ? "#374753" : "#473E59", "slate");

            float xEdge = floor.width * 0.5f;
            float zEdge = floor.height * 0.5f;
            int cols = Mathf.CeilToInt(floor.width / 1.17f);
            int rows = Mathf.CeilToInt(floor.height / 0.86f);
            float tileX = floor.width / cols;
            float tileZ = floor.height / rows;
            string tileAHex = school ? "#687D89" : "#646078";
            string tileBHex = school ? "#798C92" : "#767187";
            for (int col = 0; col < cols; col++)
            for (int row = 0; row < rows; row++)
            {
                var center = new Vector3(-xEdge + tileX * (col + 0.5f), -0.018f, -zEdge + tileZ * (row + 0.5f));
                int h = ((col * 73856093) ^ (row * 19349663) ^ (level * 83492791)) & 0x7FFFFFFF;
                PartTex(root, "Fired floor paver", PrimitiveType.Cube, center,
                    new Vector3(tileX - 0.023f, 0.039f, tileZ - 0.023f), (col + row) % 3 == 0 ? tileAHex : tileBHex,
                    "slate", texOffset: new Vector2((h >> 5) % 8 * 0.125f, (h >> 9) % 8 * 0.125f));
            }

            Part(root, "Front stone ledge", PrimitiveType.Cube, new Vector3(0f, 0.058f, -zEdge + 0.08f),
                new Vector3(floor.width + 0.14f, 0.16f, 0.18f), trim);
            foreach (float side in new[] { -1f, 1f })
            {
                Part(root, "Side stone ledge", PrimitiveType.Cube, new Vector3(side * (xEdge - 0.08f), 0.058f, 0f),
                    new Vector3(0.18f, 0.16f, floor.height), trim);
                Part(root, "Corner brass finial", PrimitiveType.Sphere, new Vector3(side * (xEdge - 0.085f), 0.21f, -zEdge + 0.08f),
                    new Vector3(0.23f, 0.25f, 0.23f), trimWarm);
            }

            if (school && level == 0)
            {
                Part(root, "Canal parapet", PrimitiveType.Cube, new Vector3(0f, 0.05f, zEdge - 0.10f),
                    new Vector3(floor.width, 0.14f, 0.20f), trim);
                return;
            }

            BuildBackWall(root, xEdge, zEdge + 0.12f, school, rock, trim, trimWarm);
        }

        private void BuildBackWall(Transform root, float xEdge, float z, bool school, Material stone, Material trim, Material warm)
        {
            PartTex(root, "Rear gallery wall", PrimitiveType.Cube, new Vector3(0f, 0.85f, z),
                new Vector3(xEdge * 2f + 0.16f, 1.70f, 0.33f), school ? "#374753" : "#473E59", "slate",
                vertical: true);
            Part(root, "Cornice", PrimitiveType.Cube, new Vector3(0f, 1.72f, z - 0.014f),
                new Vector3(xEdge * 2f + 0.22f, 0.15f, 0.47f), trim);
            Part(root, "Lower wall rail", PrimitiveType.Cube, new Vector3(0f, 0.23f, z - 0.053f),
                new Vector3(xEdge * 2f + 0.22f, 0.125f, 0.48f), trim);
            var glass = Surface(school ? "#6689C2" : "#AA75BA", glow: true, smoothness: 0.42f);
            var mullion = Surface("#38314A");
            var cloth = Surface(school ? "#4E706F" : "#694968");
            foreach (float side in new[] { -1f, 1f })
            {
                float pillar = (xEdge - 0.09f) * side;
                Part(root, "Pillar", PrimitiveType.Cube, new Vector3(pillar, 0.84f, z - 0.20f),
                    new Vector3(0.24f, 1.68f, 0.29f), trim);
                Part(root, "Banner field", PrimitiveType.Cube, new Vector3(side * xEdge * 0.76f, 1.22f, z - 0.22f),
                    new Vector3(0.40f, 0.71f, 0.08f), cloth);
                Part(root, "Banner clasp", PrimitiveType.Cube, new Vector3(side * xEdge * 0.76f, 1.58f, z - 0.24f),
                    new Vector3(0.50f, 0.075f, 0.09f), warm);

                Vector3 center = new Vector3(side * xEdge * 0.34f, 0.98f, z - 0.183f);
                Part(root, "Tall window surround", PrimitiveType.Sphere, center, new Vector3(0.82f, 1.24f, 0.12f), trim);
                Part(root, "Stained glass", PrimitiveType.Sphere, center + Vector3.back * 0.069f,
                    new Vector3(0.64f, 1.02f, 0.055f), glass);
                Part(root, "Vertical mullion", PrimitiveType.Cube, center + Vector3.back * 0.095f,
                    new Vector3(0.06f, 1.01f, 0.045f), mullion);
                Part(root, "Horizontal mullion", PrimitiveType.Cube, center + Vector3.back * 0.095f,
                    new Vector3(0.62f, 0.061f, 0.045f), mullion);
            }
        }

        private void BuildMirror(Transform mirror, string glowColor, bool bookshelf, int index)
        {
            var darkStone = Surface(bookshelf ? "#404B58" : "#584160");
            var wood = Surface(bookshelf ? "#673E38" : "#55354C");
            var bronze = Surface("#B88D63", smoothness: 0.58f);
            var glow = Surface(glowColor, glow: true, smoothness: 0.48f);
            var darkGlass = Surface(bookshelf ? "#41666F" : "#79547B", glow: true, smoothness: 0.55f);

            Part(mirror, "Portal landing tile", PrimitiveType.Cylinder, new Vector3(0f, 0.021f, 0f),
                new Vector3(1.06f, 0.018f, 1.06f), darkStone);
            Part(mirror, "Glowing landing pad", PrimitiveType.Cylinder, new Vector3(0f, 0.043f, 0f),
                new Vector3(0.89f, 0.012f, 0.89f), glow);
            Part(mirror, "Portal center stone", PrimitiveType.Cylinder, new Vector3(0f, 0.059f, 0f),
                new Vector3(0.79f, 0.012f, 0.79f), darkStone);

            Vector3 arch = new Vector3(0f, 0.0f, 0.55f);
            if (bookshelf)
            {
                Part(mirror, "Bookshelf backing", PrimitiveType.Cube, arch + new Vector3(0f, 0.73f, 0.14f),
                    new Vector3(1.74f, 1.46f, 0.30f), wood);
                var books = new[] { Surface("#903D62"), Surface("#657E70"), Surface("#CC9B69"), Surface("#545575") };
                foreach (float side in new[] { -1f, 1f })
                {
                    for (int row = 0; row < 3; row++)
                    {
                        float shelf = row * 0.389f + 0.14f;
                        Part(mirror, "Shelf", PrimitiveType.Cube, arch + new Vector3(side * 0.64f, shelf, -0.035f),
                            new Vector3(0.44f, 0.073f, 0.41f), bronze);
                        for (int book = 0; book < 3; book++)
                        {
                            float h = 0.21f + (book + row) % 3 * 0.023f;
                            Part(mirror, "Bound volume", PrimitiveType.Cube,
                                arch + new Vector3(side * 0.64f + (book - 1) * 0.118f, shelf + h * 0.5f + 0.048f, -0.045f),
                                new Vector3(0.107f, h, 0.23f), books[(book + row + index) % books.Length]);
                        }
                    }
                }
            }

            Part(mirror, "Mirror outer surround", PrimitiveType.Sphere, arch + new Vector3(0f, 0.83f, -0.12f),
                new Vector3(0.91f, 1.52f, 0.19f), bronze);
            Part(mirror, "Glowing mirror inset", PrimitiveType.Sphere, arch + new Vector3(0f, 0.83f, -0.22f),
                new Vector3(0.73f, 1.33f, 0.105f), glow);
            Part(mirror, "Smoked magic glass", PrimitiveType.Sphere, arch + new Vector3(0f, 0.83f, -0.262f),
                new Vector3(0.63f, 1.22f, 0.063f), darkGlass);

            var runeOrbit = CreateRoot("Orbiting runes", mirror, Vector3.up * 0.10f);
            _mirrorRunes.Add((runeOrbit, 0.10f, index * 1.38f));
            for (int i = 0; i < 8; i++)
            {
                float angle = i * Mathf.PI / 4f;
                var rune = Part(runeOrbit, "Runic crystal", PrimitiveType.Cube,
                    new Vector3(Mathf.Cos(angle) * 0.43f, 0f, Mathf.Sin(angle) * 0.43f),
                    new Vector3(0.082f, 0.082f, 0.082f), glow);
                rune.localRotation = Quaternion.Euler(25f, i * 45f, 45f);
            }
        }

        private void BuildChannelWater(bool school, Rect[] floors)
        {
            var water = Surface("#2E7D84", glow: true, smoothness: 0.6f);
            if (school)
            {
                float zMin = floors[0].yMax;
                float zMax = floors[1].yMin;
                var sz = new Vector3(floors[0].width, 0.03f, zMax - zMin);
                var t = Part(transform, "Canal water surface", PrimitiveType.Cube,
                    new Vector3(floors[0].center.x, -0.055f, (zMin + zMax) * 0.5f), sz, water);
                Oc2SurfaceMats.TryApplySea(t.GetComponent<Renderer>(), sz, Oc2Palette.Hex("#2E7D84"), tile: 3.2f);
            }
            else
            {
                float xMin = floors[0].xMax;
                float xMax = floors[1].xMin;
                var sz = new Vector3(xMax - xMin, 0.03f, floors[0].height);
                var t = Part(transform, "Canal water surface", PrimitiveType.Cube,
                    new Vector3((xMin + xMax) * 0.5f, -0.055f, floors[0].center.y), sz, water);
                Oc2SurfaceMats.TryApplySea(t.GetComponent<Renderer>(), sz, Oc2Palette.Hex("#2E7D84"), tile: 3.2f);
                // Central plank bridge running the length of the canal.
                PartTex(transform, "Canal plank bridge", PrimitiveType.Cube,
                    new Vector3(0f, -0.012f, floors[0].center.y),
                    new Vector3(0.34f, 0.03f, floors[0].height), "#7A5238", "oak", smoothness: 0.4f);
            }
        }

        private void BuildSteppingStones(Rect rect)
        {
            var root = CreateRoot("Canal stepping stones", transform, new Vector3(rect.center.x, 0f, rect.center.y));
            float slabDepth = rect.height / 3f;
            for (int i = 0; i < 3; i++)
            {
                float z = -rect.height * 0.5f + slabDepth * (i + 0.5f);
                float x = (i % 2 == 0 ? -0.05f : 0.05f);
                var slab = PartTex(root, "Stepping stone", PrimitiveType.Cube, new Vector3(x, 0.0f, z),
                    new Vector3(rect.width * 0.94f, 0.08f, slabDepth - 0.07f), i % 2 == 0 ? "#879DA2" : "#687D89",
                    "slate");
                _steppingStoneSlabs.Add(slab.GetComponent<Renderer>());
            }
        }

        private void BuildFloatingPlatform(Rect rect, Transform rootOverride)
        {
            // Step 4: 5-5's platforms are joystick-driven decks — when the rig
            // supplies a deck pivot, the visual is built under it (centered on
            // the pivot) so the slab rides the deck.
            var root = rootOverride ?? CreateRoot("Floating canal platform", transform, new Vector3(rect.center.x, 0f, rect.center.y));
            var rim = Surface("#584160");
            var glow = Surface("#7DE8C3", glow: true, smoothness: 0.5f);
            PartTex(root, "Platform slab", PrimitiveType.Cube, new Vector3(0f, -0.02f, 0f),
                new Vector3(rect.width, 0.12f, rect.height), "#3A3448", "slate");
            Part(root, "Platform rim", PrimitiveType.Cube, new Vector3(0f, 0.045f, 0f),
                new Vector3(rect.width + 0.05f, 0.03f, rect.height + 0.05f), rim);
            foreach (float sx in new[] { -1f, 1f })
            foreach (float sz in new[] { -1f, 1f })
                Part(root, "Platform corner rune", PrimitiveType.Cube,
                    new Vector3(sx * (rect.width * 0.5f - 0.09f), 0.07f, sz * (rect.height * 0.5f - 0.09f)),
                    new Vector3(0.11f, 0.05f, 0.11f), glow);
        }

        private void BuildWaterDetails(bool school)
        {
            var light = Surface(school ? "#477C82" : "#65598E", glow: true);
            for (int i = 0; i < 7; i++)
            {
                float alongChannel = (i - 3) * 1.00f;
                float stagger = i % 2 == 0 ? 0.29f : -0.31f;
                var center = school ? new Vector3(alongChannel, -0.528f, stagger)
                    : new Vector3(stagger, -0.528f, alongChannel);
                Part(transform, "Canal reflection", PrimitiveType.Cube, center,
                    school ? new Vector3(0.58f, 0.014f, 0.023f) : new Vector3(0.023f, 0.014f, 0.58f), light);
            }
        }

        private Material Surface(string color, bool glow = false, float smoothness = 0.22f)
        {
            string key = $"{color}/{glow}/{smoothness}";
            if (_surfaces.TryGetValue(key, out Material known)) return known;
            Color tint = Oc2Palette.Hex(color);
            var material = new Material(_lit) { name = $"World 5 Mirror Hall {color}" };
            material.SetColor("_BaseColor", tint);
            material.SetFloat("_Smoothness", smoothness);
            if (glow)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", tint * 0.51f);
            }
            _surfaces.Add(key, material);
            return material;
        }

        // B6-3: textured variant of Part — builds the part with its flat
        // material first, then routes large flat surfaces through the
        // shared keyed textures (flat stays as fallback on failure).
        private Transform PartTex(Transform parent, string name, PrimitiveType primitive,
            Vector3 center, Vector3 size, string hex, string key, bool vertical = false,
            Vector2 texOffset = default, float smoothness = 0.22f)
        {
            var part = Part(parent, name, primitive, center, size, Surface(hex, smoothness: smoothness));
            var renderer = part.GetComponent<Renderer>();
            if (renderer != null)
                Oc2SurfaceMats.TryApplyKey(renderer, key, size, Oc2Palette.Hex(hex), vertical, texOffset);
            return part;
        }

        private static Transform Part(Transform parent, string name, PrimitiveType primitive,
            Vector3 center, Vector3 size, Material material)
        {
            var go = GameObject.CreatePrimitive(primitive);
            go.name = name;
            DestroyImmediate(go.GetComponent<Collider>());
            var part = go.transform;
            part.SetParent(parent, false);
            part.localPosition = center;
            part.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = material;
            return part;
        }

        private static Transform CreateRoot(string name, Transform parent, Vector3 position)
        {
            Transform root = new GameObject(name).transform;
            root.SetParent(parent, false);
            root.localPosition = position;
            return root;
        }

        private static void LightColor(Light light, string color, float intensity, Vector3 tilt)
        {
            if (light == null) return;
            light.color = Oc2Palette.Hex(color);
            light.intensity = intensity;
            light.transform.rotation = Quaternion.Euler(tilt);
        }

        private void OnDestroy()
        {
            foreach (Material material in _surfaces.Values) Destroy(material);
        }
    }
}
