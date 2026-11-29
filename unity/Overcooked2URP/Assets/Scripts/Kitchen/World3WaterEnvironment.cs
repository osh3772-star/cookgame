using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Overcooked
{
    internal sealed class World3WaterEnvironment : MonoBehaviour
    {
        private World3WaterArt _art;
        private Material _water;
        private float _time;

        public static void Build(Transform root, KitchenCourseSpec course, Light keyLight, Light fillLight)
        {
            var environment = root.gameObject.AddComponent<World3WaterEnvironment>();
            bool ship = course.courseId == World3WaterCourses.ShipCourseId;
            environment.BuildScenery(ship);

            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex(ship ? "#B8C3E9" : "#A8DEEA");
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex(ship ? "#748CAA" : "#72ACA7");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex(ship ? "#483A47" : "#457478");
            RenderSettings.fog = false;
            if (keyLight != null)
            {
                keyLight.color = Oc2Palette.Hex(ship ? "#FFE1B3" : "#FFF1D6");
                keyLight.intensity = ship ? 1.30f : 1.55f;
                keyLight.transform.rotation = Quaternion.Euler(52f, -33f, 0f);
            }
            if (fillLight != null)
            {
                fillLight.color = Oc2Palette.Hex(ship ? "#AEC5FF" : "#8BDBF0");
                fillLight.intensity = 0.63f;
                fillLight.transform.rotation = Quaternion.Euler(37f, 152f, 0f);
            }
        }

        private void BuildScenery(bool ship)
        {
            _art = new World3WaterArt();
            _water = _art.MakeWater(ship);
            _art.Shape(transform, "Water", PrimitiveType.Plane, new Vector3(0f, -0.47f, 0f),
                new Vector3(4f, 1f, 3.2f), _water).GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;

            var darkRock = _art.Paint(ship ? "#394C63" : "#486E69");
            var lightRock = _art.Paint(ship ? "#56748A" : "#73927D");
            var sand = _art.Paint(ship ? "#667B87" : "#B7AA75");
            var grass = _art.Paint("#568D5E");
            var green = _art.Paint("#85B36F");
            var stalk = _art.Paint("#727D47");
            var shoreline = new System.Random(ship ? 306 : 305);
            for (int i = 0; i < 14; i++)
            {
                float x = -12.5f + i * 1.94f;
                float z = (ship ? 7.05f : 5.40f) + Mathf.Sin(i * 1.15f) * 0.73f;
                float height = 0.57f + (float)shoreline.NextDouble() * 0.52f;
                _art.Shape(transform, "Shoreline shoal", PrimitiveType.Sphere, new Vector3(x, -0.50f, z - 0.35f),
                    new Vector3(2.56f, 0.25f, 1.80f), sand, i * 41f);
                _art.Shape(transform, "Shoreline boulder", PrimitiveType.Sphere, new Vector3(x, -0.34f, z),
                    new Vector3(2.47f, height, 1.80f), i % 3 == 0 ? darkRock : lightRock, i * 41f);

                if (ship || i % 4 == 0) continue;
                _art.Shape(transform, "River grass bed", PrimitiveType.Sphere, new Vector3(x - 0.55f, -0.01f, z + 0.22f),
                    new Vector3(1.18f, 0.30f, 0.77f), i % 2 == 0 ? grass : green);
                for (int reed = 0; reed < 6; reed++)
                {
                    Vector3 p = new Vector3(x - 0.85f + reed * 0.13f, 0.06f, z + 0.26f);
                    Vector3 tip = p + new Vector3(-0.20f + reed * 0.09f, 0.35f + (reed % 3) * 0.11f, 0.12f);
                    _art.Rod(transform, "Reed", p, tip, 0.05f, stalk);
                }
            }

            if (ship)
            {
                BuildBeacon(new Vector3(-8.3f, 0f, 6.35f), "#AFD6ED");
                BuildBeacon(new Vector3(8.1f, 0f, 5.9f), "#FFD085");
            }
            else
            {
                BuildBuoy(new Vector3(-5.85f, -0.20f, -2.15f), "#D68B41");
                BuildBuoy(new Vector3(5.9f, -0.20f, 2.6f), "#C95E4F");
                BuildBuoy(new Vector3(6.25f, -0.20f, -3.9f), "#D68B41");
            }
        }

        private void BuildBeacon(Vector3 p, string lightColor)
        {
            var stone = _art.Paint("#465568");
            _art.Shape(transform, "Harbor beacon stand", PrimitiveType.Cube, p + Vector3.up * 0.66f,
                new Vector3(0.70f, 1.35f, 0.70f), stone, 45f);
            _art.Shape(transform, "Beacon window", PrimitiveType.Cube, p + Vector3.up * 1.48f,
                new Vector3(0.46f, 0.35f, 0.46f), _art.Paint(lightColor, 0.60f), 45f);
            _art.Shape(transform, "Beacon cap", PrimitiveType.Cube, p + Vector3.up * 1.72f,
                new Vector3(0.73f, 0.16f, 0.73f), stone, 45f);
        }

        private void BuildBuoy(Vector3 p, string color)
        {
            _art.Shape(transform, "Floating buoy", PrimitiveType.Sphere, p,
                new Vector3(0.55f, 0.36f, 0.55f), _art.Paint(color, smoothness: 0.32f));
            _art.Shape(transform, "Buoy stripe", PrimitiveType.Cylinder, p + Vector3.up * 0.07f,
                new Vector3(0.50f, 0.024f, 0.50f), _art.Paint("#E9D6A4"));
            _art.Rod(transform, "Buoy flagstaff", p, p + Vector3.up * 0.39f, 0.07f, _art.Paint("#5B5847"));
        }

        private void Update()
        {
            _time += Time.deltaTime;
            if (_water != null)
            {
                _water.SetTextureOffset("_BaseMap", new Vector2(-_time * 0.045f, _time * 0.028f));
                if (_water.HasProperty("_BumpMap"))
                    _water.SetTextureOffset("_BumpMap", new Vector2(-_time * 0.056f, _time * 0.019f));
            }
        }

        private void OnDestroy() => _art?.Dispose();
    }

    internal sealed class World3WaterArt : IDisposable
    {
        private readonly Dictionary<(string, float, float), Material> _palette = new();
        private readonly List<Object> _owned = new();
        private readonly Shader _lit = Shader.Find("Universal Render Pipeline/Lit");

        public Material Paint(string hex, float emission = 0f, float smoothness = 0.16f)
        {
            var key = (hex, emission, smoothness);
            if (_palette.TryGetValue(key, out var material)) return material;

            Color color = Oc2Palette.Hex(hex);
            material = new Material(_lit) { name = $"World 3 Water {hex}" };
            material.SetColor("_BaseColor", color);
            material.SetFloat("_Smoothness", smoothness);
            if (emission > 0f)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * emission);
            }
            _palette.Add(key, material);
            _owned.Add(material);
            return material;
        }

        public Material MakeWater(bool ship)
        {
            const int size = 128;
            var waterMap = new Texture2D(size, size, TextureFormat.RGBA32, true)
            {
                name = "World 3 procedural currents",
                wrapMode = TextureWrapMode.Repeat,
                filterMode = FilterMode.Trilinear
            };
            _owned.Add(waterMap);
            var deep = Oc2Palette.Hex(ship ? "#173F64" : "#198791");
            var shallow = Oc2Palette.Hex(ship ? "#1D6C82" : "#3EBDAE");
            var foam = Oc2Palette.Hex(ship ? "#70B1BD" : "#9DDACB");
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float u = x * 2f * Mathf.PI / size;
                float v = y * 2f * Mathf.PI / size;
                float ripple = Mathf.Sin(2f * u + 3f * v + 1.1f * Mathf.Cos(u - 2f * v));
                float interference = Mathf.Sin(u - 4f * v + 1.6f * Mathf.Sin(2f * u + v));
                float mix = 0.48f + 0.20f * ripple + 0.19f * interference;
                float edge = Mathf.Pow(Mathf.Clamp01((ripple * interference + 0.35f) * 0.74f), 11f) * 0.36f;
                pixels[y * size + x] = Color.Lerp(Color.Lerp(deep, shallow, mix), foam, edge);
            }
            waterMap.SetPixels32(pixels);
            waterMap.Apply(true, true);
            Material material = Paint("#FFFFFF", 0f, 0.44f);
            material.SetTexture("_BaseMap", waterMap);
            material.SetTextureScale("_BaseMap", new Vector2(6f, 6f));
            var waterNormal = Oc2SurfaceMats.GetWaterNormalTexture();
            if (waterNormal != null)
            {
                material.SetTexture("_BumpMap", waterNormal);
                material.SetTextureScale("_BumpMap", new Vector2(6f, 6f));
                material.SetFloat("_BumpScale", 0.78f);
                material.EnableKeyword("_NORMALMAP");
            }
            return material;
        }

        public GameObject Shape(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 scale,
            Material material, float yaw = 0f)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            var collider = shape.GetComponent<Collider>();
            collider.enabled = false;
            Object.Destroy(collider);
            shape.transform.SetParent(parent, false);
            shape.transform.SetLocalPositionAndRotation(position, Quaternion.Euler(0f, yaw, 0f));
            shape.transform.localScale = scale;
            var ren = shape.GetComponent<Renderer>();
            ren.sharedMaterial = material;

            // Enrich shoreline rocks/shoals, harbor stone, and raft/ship timber planks with shared PBR relief
            if (material != null)
            {
                Color c = material.HasProperty("_BaseColor") ? material.GetColor("_BaseColor") : Color.white;
                if (name == "Timber plank")
                {
                    int h = Mathf.RoundToInt(position.x * 100f) & 0x7FFFFFFF;
                    Oc2SurfaceMats.TryApplyKey(ren, "oak", scale, c, false, new Vector2((h % 7) * 0.14f, 0f));
                }
                else if (name == "Deck slab" || name == "Hull band" || name == "Painted river side beam")
                {
                    Oc2SurfaceMats.TryApplyKey(ren, "painted", scale, c, vertical: scale.y > Mathf.Min(scale.x, scale.z));
                }
                else if (name == "Shoreline shoal")
                {
                    Oc2SurfaceMats.TryApplyKey(ren, "ocher", scale, c);
                }
                else if (name == "Shoreline boulder" || name == "Harbor beacon stand" || name == "Beacon cap")
                {
                    Oc2SurfaceMats.TryApplyKey(ren, "slate", scale, c, vertical: name == "Harbor beacon stand");
                }
            }
            return shape;
        }

        public void Rod(Transform parent, string name, Vector3 from, Vector3 to, float width, Material material)
        {
            Vector3 axis = to - from;
            var rod = Shape(parent, name, PrimitiveType.Cylinder, (from + to) * 0.5f,
                new Vector3(width, axis.magnitude * 0.5f, width), material);
            rod.transform.localRotation = Quaternion.FromToRotation(Vector3.up, axis);
        }

        public void Prism(Transform parent, string name, Vector2[] footprint, float top, float bottom, Material material)
        {
            var vertices = new Vector3[footprint.Length * 2];
            int n = footprint.Length;
            for (int i = 0; i < n; i++)
            {
                vertices[i] = new Vector3(footprint[i].x, top, footprint[i].y);
                vertices[i + n] = new Vector3(footprint[i].x, bottom, footprint[i].y);
            }

            var triangles = new List<int>(12 * n - 12);
            for (int i = 1; i < n - 1; i++)
            {
                triangles.AddRange(new[] { 0, i + 1, i, n, n + i, n + i + 1 });
            }
            for (int i = 0; i < n; i++)
            {
                int next = (i + 1) % n;
                triangles.AddRange(new[] { i, next, i + n, next, next + n, i + n });
            }

            var mesh = new Mesh { name = name };
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            _owned.Add(mesh);

            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            go.AddComponent<MeshRenderer>().sharedMaterial = material;
        }

        public void Dispose()
        {
            foreach (var asset in _owned) Object.Destroy(asset);
            _owned.Clear();
            _palette.Clear();
        }
    }
}
