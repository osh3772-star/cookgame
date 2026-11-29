using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    internal sealed class World5PhaseScenery : MonoBehaviour
    {
        private readonly Dictionary<string, Material> _materials = new Dictionary<string, Material>();
        private Transform _phase;
        private Transform _orbit;
        private Light _keyLight;
        private Light _fillLight;

        public void Initialize(Light keyLight, Light fillLight)
        {
            _keyLight = keyLight;
            _fillLight = fillLight;
        }

        public void ShowPhase(int phase, Rect[] floors)
        {
            if (_phase != null)
            {
                _phase.gameObject.SetActive(false);
                Destroy(_phase.gameObject);
            }
            _orbit = null;
            _phase = new GameObject($"World5ExpeditionPhase_{phase + 1}").transform;
            _phase.SetParent(transform, false);

            string dark = phase == 0 ? "#274649" : phase == 1 ? "#191B38" : "#123940";
            string ambient = phase == 0 ? "#EDD3B1" : phase == 1 ? "#CCC3FA" : "#C2E6DE";
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = Oc2Palette.Hex(dark);
            RenderSettings.fogStartDistance = 22f;
            RenderSettings.fogEndDistance = 57f;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex(ambient);
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#8993A4");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex(dark);
            if (_keyLight != null)
            {
                _keyLight.color = Oc2Palette.Hex(ambient);
                _keyLight.intensity = 1.5f;
                _keyLight.transform.rotation = Quaternion.Euler(53f, -34f, 0f);
            }
            if (_fillLight != null)
            {
                _fillLight.color = Oc2Palette.Hex(phase == 1 ? "#787BFF" : "#A5DECE");
                _fillLight.intensity = 0.52f;
            }

            Part(_phase, "Backdrop", PrimitiveType.Cube, new Vector3(0f, -1.18f, 0f), new Vector3(52f, 0.16f, 44f), dark,
                key: "slate");
            for (int i = 0; i < floors.Length; i++) BuildFloor(floors[i], phase, i);
            switch (phase)
            {
                case 0: BuildPlanet(); break;
                case 1: BuildVortex(); break;
                case 2: BuildCastle(); break;
            }
        }

        private void BuildFloor(Rect rect, int phase, int index)
        {
            string slab = phase == 0 ? "#713E43" : phase == 1 ? "#3D315D" : "#42565D";
            string trim = phase == 0 ? "#E19663" : phase == 1 ? "#5AAABD" : "#6BA89E";
            string first = phase == 0 ? "#B26D5D" : phase == 1 ? "#5A648D" : "#95AAAB";
            string second = phase == 0 ? "#A66051" : phase == 1 ? "#454D73" : "#839B9D";
            // All phases take slate: the cobble bake's large round stones
            // read as polka dots at flagstone scale (checked on captures),
            // while slate's fine grain reads as worn stone in every tint.
            string floorKey = "slate";
            Vector3 center = new Vector3(rect.center.x, -0.23f, rect.center.y);
            Part(_phase, $"Deck_{index}", PrimitiveType.Cube, center, new Vector3(rect.width, 0.42f, rect.height), slab,
                key: floorKey);
            Part(_phase, $"Rim_{index}", PrimitiveType.Cube, center + Vector3.up * 0.177f,
                new Vector3(rect.width + 0.045f, 0.06f, rect.height + 0.045f), trim);
            int cols = Mathf.CeilToInt(rect.width / (index < 2 ? 0.96f : 0.64f));
            int rows = Mathf.CeilToInt(rect.height / 0.97f);
            float cw = rect.width / cols;
            float ch = rect.height / rows;
            for (int x = 0; x < cols; x++)
            for (int z = 0; z < rows; z++)
            {
                int h = ((x * 73856093) ^ (z * 19349663) ^ (index * 83492791)) & 0x7FFFFFFF;
                Part(_phase, "DeckFlagstone", PrimitiveType.Cube,
                    new Vector3(rect.xMin + (x + 0.5f) * cw, -0.017f, rect.yMin + (z + 0.5f) * ch),
                    new Vector3(cw - 0.027f, 0.034f, ch - 0.027f), (x + z) % 2 == 0 ? first : second,
                    key: floorKey,
                    texOffset: new Vector2((h >> 5) % 8 * 0.125f, (h >> 9) % 8 * 0.125f));
            }
        }

        private void BuildPlanet()
        {
            var random = new System.Random(56);
            for (int i = 0; i < 34; i++)
            {
                float x = Mathf.Lerp(-11f, 11f, (float)random.NextDouble());
                float z = i < 22 ? Mathf.Lerp(4.2f, 7.7f, (float)random.NextDouble()) : Mathf.Lerp(-7.7f, -3.95f, (float)random.NextDouble());
                float size = Mathf.Lerp(0.29f, 1.55f, (float)random.NextDouble());
                Part(_phase, "Basalt", PrimitiveType.Sphere, new Vector3(x, -0.83f, z),
                    new Vector3(size * 1.25f, size * 0.68f, size), i % 3 == 0 ? "#974D55" : "#523C4B", key: "slate");
                if (i % 3 == 0)
                {
                    var shard = Part(_phase, "Verdigris Crystal", PrimitiveType.Cube, new Vector3(x, -0.34f, z),
                        new Vector3(0.15f, 0.85f, 0.19f), "#62B494", true);
                    shard.localRotation = Quaternion.Euler(-16f, i * 23f, 25f);
                }
            }

            // Detached beacon nacelle with asymmetrical broken wing panel.
            var beacon = new GameObject("Stranded Survey Beacon").transform;
            beacon.SetParent(_phase, false);
            beacon.localPosition = new Vector3(5.5f, -0.35f, 4.65f);
            beacon.localRotation = Quaternion.Euler(0f, -30f, 12f);
            Part(beacon, "CapsuleHousing", PrimitiveType.Capsule, Vector3.zero, new Vector3(0.80f, 0.76f, 0.83f), "#D4BA8B")
                .localRotation = Quaternion.Euler(90f, 0f, 0f);
            Part(beacon, "ObservationGlass", PrimitiveType.Sphere, new Vector3(0f, 0.26f, -0.18f),
                new Vector3(0.51f, 0.41f, 0.71f), "#487987");
            Part(beacon, "WingRemnant", PrimitiveType.Cube, new Vector3(-0.74f, -0.10f, -0.10f),
                new Vector3(1.05f, 0.08f, 0.5f), "#A79C92").localRotation = Quaternion.Euler(12f, -24f, 5f);
            for (int i = 0; i < 8; i++)
            {
                float x = -8.4f + 2.4f * i;
                Part(_phase, "Geothermal Pool", PrimitiveType.Cylinder, new Vector3(x, -1.045f, -4.82f - (i % 2) * 0.7f),
                    new Vector3(1.32f, 0.026f, 0.84f), "#4A9273", true);
            }
        }

        private void BuildVortex()
        {
            _orbit = new GameObject("Orbital Current").transform;
            _orbit.SetParent(_phase, false);
            _orbit.localPosition = new Vector3(0f, -0.98f, 0.55f);
            string[] colors = { "#514794", "#689DC1", "#8067B9", "#47447F" };
            for (int spiral = 0; spiral < 4; spiral++)
            {
                var ribbon = new GameObject($"Current_{spiral}").AddComponent<LineRenderer>();
                ribbon.transform.SetParent(_orbit, false);
                ribbon.useWorldSpace = false;
                ribbon.sharedMaterial = Surface(colors[spiral], true);
                ribbon.startWidth = 0.045f;
                ribbon.endWidth = 0.21f;
                ribbon.positionCount = 92;
                ribbon.shadowCastingMode = ShadowCastingMode.Off;
                for (int i = 0; i < ribbon.positionCount; i++)
                {
                    float t = i / (ribbon.positionCount - 1f);
                    float a = t * 10.9f + spiral * Mathf.PI * 0.5f;
                    float r = Mathf.Lerp(0.42f, 16.5f, t);
                    ribbon.SetPosition(i, new Vector3(Mathf.Cos(a) * r, 0.03f + spiral * 0.013f, Mathf.Sin(a) * r));
                }
            }

            var random = new System.Random(396);
            for (int i = 0; i < 46; i++)
            {
                float x = Mathf.Lerp(-17f, 17f, (float)random.NextDouble());
                float z = Mathf.Lerp(-11f, 12f, (float)random.NextDouble());
                float scale = Mathf.Lerp(0.025f, 0.11f, (float)random.NextDouble());
                Part(_orbit, "Luminous Dust", PrimitiveType.Sphere, new Vector3(x, 0.08f, z),
                    Vector3.one * scale, i % 3 == 0 ? "#B3DEFF" : "#C3A5ED", true);
            }
        }

        private void BuildCastle()
        {
            for (int wing = 0; wing < 2; wing++)
            {
                float x = wing == 0 ? -3.14f : 3.14f;
                float z = wing == 0 ? 2.85f : 3.25f;
                Part(_phase, "Aqueduct Keep", PrimitiveType.Cube, new Vector3(x, 0.77f, z),
                    new Vector3(5.09f, 1.56f, 0.30f), "#586976", key: "slate", vertical: true);
                Part(_phase, "Stone Coping", PrimitiveType.Cube, new Vector3(x, 1.57f, z),
                    new Vector3(5.25f, 0.17f, 0.51f), "#B8BEA8");
                for (int i = 0; i < 5; i++)
                {
                    float px = x - 2.26f + 1.13f * i;
                    Part(_phase, "Buttress", PrimitiveType.Cube, new Vector3(px, 0.80f, z - 0.13f),
                        new Vector3(0.23f, 1.61f, 0.44f), "#8F9B93", key: "slate", vertical: true);
                    Part(_phase, "Crenellation", PrimitiveType.Cube, new Vector3(px, 1.88f, z),
                        new Vector3(0.49f, 0.49f, 0.37f), "#7E9294", key: "slate", vertical: true);
                    if (i % 2 == 1)
                    {
                        Part(_phase, "Keep Lantern", PrimitiveType.Cube, new Vector3(px, 1.13f, z - 0.41f),
                            new Vector3(0.19f, 0.34f, 0.17f), "#F5BC68", true);
                        Part(_phase, "Brocade Pennant", PrimitiveType.Cube, new Vector3(px + 0.47f, 1.15f, z - 0.17f),
                            new Vector3(0.48f, 0.68f, 0.057f), wing == 0 ? "#795282" : "#328D86");
                    }
                }
            }
            for (int i = 0; i < 20; i++)
            {
                float z = -7.0f + i * 0.74f;
                Part(_phase, "Canal Glint", PrimitiveType.Cube, new Vector3((i % 3 - 1) * 0.36f, -1.078f, z),
                    new Vector3(0.29f, 0.015f, 0.052f), "#5DA09D", true);
            }
            foreach (var portal in World5PhaseRig.CastlePortals)
            {
                Part(_phase, "Castle mirror pad", PrimitiveType.Cylinder, portal + new Vector3(0f, 0.03f, 0f), new Vector3(1.05f, 0.05f, 1.05f), "#6BA89E", true);
                Part(_phase, "Castle mirror", PrimitiveType.Sphere, portal + new Vector3(0f, 0.85f, -0.45f), new Vector3(0.78f, 1.45f, 0.16f), "#BFE8DF", true);
            }
        }

        private Transform Part(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 scale, string hex,
            bool glow = false, string key = null, bool vertical = false, Vector2 texOffset = default)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            DestroyImmediate(go.GetComponent<Collider>());
            Transform t = go.transform;
            t.SetParent(parent, false);
            t.localPosition = position;
            t.localScale = scale;
            var renderer = go.GetComponent<Renderer>();
            renderer.sharedMaterial = Surface(hex, glow);
            // B6-3: large flat surfaces take a shared textured material via
            // the keyed route; the flat material above stays as fallback
            // when the key/material is unavailable.
            if (key != null && !glow)
                Oc2SurfaceMats.TryApplyKey(renderer, key, scale, Oc2Palette.Hex(hex), vertical, texOffset);
            return t;
        }

        private Material Surface(string hex, bool glow)
        {
            var cacheKey = glow ? hex + "_glow" : hex;
            if (_materials.TryGetValue(cacheKey, out var material)) return material;
            var color = Oc2Palette.Hex(hex);
            material = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = "Expedition " + cacheKey };
            material.SetColor("_BaseColor", color);
            material.SetFloat("_Smoothness", 0.21f);
            if (glow)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * 0.45f);
            }
            _materials.Add(cacheKey, material);
            return material;
        }

        private void Update()
        {
            if (_orbit != null) _orbit.Rotate(0f, 6f * Time.deltaTime, 0f);
        }

        private void OnDestroy()
        {
            foreach (var material in _materials.Values) Destroy(material);
        }
    }
}
