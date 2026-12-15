using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    internal sealed class CityMarketEnvironment : MonoBehaviour
    {
        private readonly Dictionary<Color, Material> _materials = new Dictionary<Color, Material>();
        private readonly List<(Renderer ren, Color color, float phase)> _twinkleLamps = new List<(Renderer, Color, float)>();
        private MaterialPropertyBlock _lampMpb;
        private Shader _shader;
        private Color _floor;
        private Color _frame;
        private Color _accent;
        private Color _highlight;
        private string _pavingTexKey = "slate";

        public void Build(KitchenCourseSpec course, Light keyLight, Light fillLight)
        {
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            var colors = course.courseId switch
            {
                "city_market_plaza" => ("#C48464", "#5C483F", "#D77A55", "#F1BE65"),
                "city_market_rooftop" => ("#9AABBA", "#334C66", "#4494A7", "#E7CC8D"),
                "city_market_warehouse" => ("#879496", "#304749", "#268C81", "#F2C865"),
                "city_market_greenhouse" => ("#AEA48B", "#3F5144", "#588D68", "#CCCE83"),
                "city_market_station" => ("#70859B", "#2E405E", "#446E92", "#FFC26E"),
                _ => ("#A58583", "#503851", "#A75B74", "#F8BB75")
            };
            _pavingTexKey = course.courseId switch
            {
                "city_market_plaza" or "city_market_greenhouse" => "octagon",
                _ => "slate"
            };
            _floor = Oc2Palette.Hex(colors.Item1);
            _frame = Oc2Palette.Hex(colors.Item2);
            _accent = Oc2Palette.Hex(colors.Item3);
            _highlight = Oc2Palette.Hex(colors.Item4);
            SetLighting(keyLight, fillLight, course.courseId == "city_market_station");

            float width = course.halfX * 2f;
            float depth = course.halfZ * 2f;
            Box("Street apron", 0, -0.44f, 0.5f, width + 16f, 0.25f, depth + 14f, _frame, "asphalt");
            Box("Foundation", 0, -0.23f, 0, width + 0.5f, 0.4f, depth + 0.5f, _frame, "slate");
            LayFloor(width, depth);
            Box("Front sill", 0, 0.07f, -course.halfZ - 0.07f, width + 0.28f, 0.15f, 0.16f, _accent, "slate");
            foreach (float side in new[] { -1f, 1f })
            {
                float x = side * (course.halfX + 0.09f);
                Box("Side rail", x, 0.20f, 0, 0.16f, 0.43f, depth + 0.14f, _frame, "slate");
                Box("Side cap", x, 0.43f, 0, 0.21f, 0.09f, depth + 0.14f, _accent, "painted");
            }
            DrawBackdrop(course);
            DrawBelts(course.floorBelts);
            DrawShuttleTrack(course);
            DrawPlanters(course.planterPositions);
        }

        private void SetLighting(Light keyLight, Light fillLight, bool night)
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex(night ? "#A5BEE8" : "#FFF1D4");
            RenderSettings.ambientEquatorColor = Color.Lerp(_floor, Color.gray, 0.4f);
            RenderSettings.ambientGroundColor = _frame;
            RenderSettings.fog = false;
            if (keyLight != null)
            {
                keyLight.color = Oc2Palette.Hex(night ? "#E2EDFF" : "#FFF4DB");
                keyLight.intensity = night ? 1.15f : 1.45f;
                keyLight.transform.rotation = Quaternion.Euler(52f, -34f, 0f);
            }
            if (fillLight != null)
            {
                fillLight.color = Oc2Palette.Hex(night ? "#B1CCFF" : "#C8DFEF");
                fillLight.intensity = 0.48f;
            }
        }

        private void LayFloor(float width, float depth)
        {
            const int columns = 12;
            const int rows = 8;
            float cellWidth = width / columns;
            float cellDepth = depth / rows;
            var shade = Color.Lerp(_floor, _frame, 0.10f);
            for (int row = 0; row < rows; row++)
            {
                for (int col = 0; col < columns; col++)
                {
                    var color = (col + row) % 2 == 0 ? _floor : shade;
                    int h = ((col * 73856093) ^ (row * 19349663)) & 0x7FFFFFFF;
                    var offset = new Vector2((h >> 4) % 8 * 0.125f, (h >> 8) % 8 * 0.125f);
                    Box("Paving", -width * 0.5f + (col + 0.5f) * cellWidth, -0.015f,
                        -depth * 0.5f + (row + 0.5f) * cellDepth, cellWidth - 0.024f, 0.03f, cellDepth - 0.024f, color,
                        _pavingTexKey, vertical: false, offset: offset);
                }
            }
        }

        private void DrawBackdrop(KitchenCourseSpec course)
        {
            float z = course.halfZ + 0.38f;
            for (int column = 0; column < 4; column++)
            {
                float x = -4.2f + 2.8f * column;
                Box("Market pier", x - 1.34f, 0.94f, z, 0.13f, 1.88f, 0.46f, _frame, "slate", vertical: true);
                switch (course.courseId)
                {
                    case "city_market_plaza":
                        Box("Stall rear", x, 0.78f, z + 0.31f, 2.62f, 1.73f, 0.16f, _accent, "plaster", vertical: true);
                        for (int stripe = 0; stripe < 6; stripe++)
                        {
                            var awning = Box("Sun shade", x - 1.08f + stripe * 0.44f, 1.78f,
                                z - 0.08f, 0.43f, 0.08f, 1.20f, stripe % 2 == 0 ? _highlight : _accent, "painted");
                            awning.localRotation = Quaternion.Euler(-14f, 0f, 0f);
                        }
                        break;
                    case "city_market_rooftop":
                        Box("Roof screen", x, 0.56f, z, 2.7f, 1.04f, 0.18f, _accent, "slate", vertical: true);
                        DrawTowers(x, z, column);
                        break;
                    case "city_market_warehouse":
                        Box("Loading door", x, 0.9f, z + 0.20f, 2.48f, 1.8f, 0.18f, _accent, "painted", vertical: true);
                        for (int slat = 0; slat < 6; slat++)
                            Box("Door seam", x, 0.22f + 0.27f * slat, z + 0.095f, 2.40f, 0.032f, 0.025f, _frame);
                        Box("Loading bay marker", x, 1.86f, z, 0.58f, 0.21f, 0.12f, _highlight, glow: true);
                        break;
                    case "city_market_greenhouse":
                        Box("Greenhouse panel", x, 0.87f, z + 0.14f, 2.58f, 1.72f, 0.08f, Oc2Palette.Hex("#B0CEB4"), "plaster", vertical: true);
                        Box("Glazing mullion", x, 0.88f, z + 0.04f, 0.065f, 1.72f, 0.08f, _accent);
                        var left = Box("Ridge frame", x - 0.65f, 1.93f, z, 1.46f, 0.09f, 0.22f, _frame);
                        var right = Box("Ridge frame", x + 0.65f, 1.93f, z, 1.46f, 0.09f, 0.22f, _frame);
                        left.localRotation = Quaternion.Euler(0f, 0f, 24f);
                        right.localRotation = Quaternion.Euler(0f, 0f, -24f);
                        break;
                    case "city_market_station":
                        Box("Station enclosure", x, 0.8f, z + 0.14f, 2.67f, 1.68f, 0.18f, _frame, "slate", vertical: true);
                        Box("Train window", x, 1.21f, z + 0.027f, 1.9f, 0.58f, 0.06f, _highlight, glow: true);
                        Box("Platform strip", x, 0.66f, z + 0.02f, 2.61f, 0.10f, 0.08f, _highlight, glow: true);
                        break;
                    default:
                        Box("Festival screen", x, 0.75f, z + 0.17f, 2.64f, 1.5f, 0.1f, _accent, "plaster", vertical: true);
                        for (int bulb = -1; bulb <= 1; bulb++)
                        {
                            var lamp = Shape(PrimitiveType.Sphere, "Festival lamp", x + bulb * 0.72f,
                                1.84f + Mathf.Abs(bulb) * 0.15f, z - 0.20f, 0.33f, 0.38f, 0.33f, _highlight, glow: true);
                            var lr = lamp.GetComponent<Renderer>();
                            if (lr != null) _twinkleLamps.Add((lr, _highlight, column * 1.4f + bulb * 0.9f));
                        }
                        break;
                }
            }
            var lantern = StageWorkshop.Load("ArcadeLantern");
            var shutter = StageWorkshop.Load("ShutterBay");
            for (int side = -1; side <= 1; side += 2)
            {
                StageWorkshop.Spawn(lantern, transform, new Vector3(side * 2.80f, 1.06f, z - 0.35f),
                    Vector3.one * 1.12f);
                StageWorkshop.Spawn(shutter, transform, new Vector3(side * 4.20f, 0.50f, z - 0.38f),
                    new Vector3(1.05f, 1f, 1f));
            }
            Box("Last market pier", 5.54f, 0.94f, z, 0.13f, 1.88f, 0.46f, _frame, "slate", vertical: true);
            Box("Market fascia", 0f, 1.65f, z - 0.24f, 11.2f, 0.15f, 0.17f, _frame, "painted");
        }

        private void DrawTowers(float x, float z, int index)
        {
            float height = 1.85f + (index % 3) * 0.48f;
            var blue = Color.Lerp(_accent, _frame, 0.5f);
            Box("Skyline tower", x, height * 0.5f - 0.3f, z + 2.1f, 1.7f, height, 1.3f, blue, "slate", vertical: true);
            for (int story = 0; story < 3; story++)
                Box("Window band", x, height - 0.49f - story * 0.25f, z + 1.42f, 1.44f, 0.085f, 0.08f, _highlight, glow: true);
        }

        private void DrawBelts(FloorBeltSpec[] belts)
        {
            if (belts == null) return;
            foreach (var belt in belts)
            {
                Box(belt.beltId, belt.center.x, 0.01f, belt.center.z,
                    belt.halfSize.x * 2f, 0.02f, belt.halfSize.y * 2f, _frame);
                for (int i = -2; i <= 2; i++)
                {
                    float x = belt.center.x + i * 0.95f;
                    for (int side = -1; side <= 1; side += 2)
                    {
                        var stripe = Box("Belt chevron", x, 0.026f, belt.center.z + side * 0.145f,
                            0.42f, 0.012f, 0.083f, _highlight);
                        stripe.localRotation = Quaternion.Euler(0f, side * Mathf.Sign(belt.velocity.x) * 44f, 0f);
                    }
                }
            }
        }

        private void DrawShuttleTrack(KitchenCourseSpec course)
        {
            var route = course.cityShuttle;
            if (route == null) return;
            var startStation = course.stations?.FirstOrDefault(s => s.stationId == route.stationId);
            if (startStation == null) return;
            var start = startStation.position;
            float centerX = (start.x + route.destinationX) * 0.5f;
            float span = Mathf.Abs(start.x - route.destinationX) + 0.84f;
            Box("Rail bed", centerX, 0.009f, start.z, span, 0.018f, 0.94f, _frame);
            foreach (float side in new[] { -1f, 1f })
                Box("Rail", centerX, 0.023f, start.z + side * 0.32f, span, 0.02f, 0.066f, _highlight);
            foreach (float dockX in new[] { start.x, route.destinationX })
                Box("Dock", dockX, 0.03f, start.z, 0.75f, 0.038f, 0.86f, _accent);
        }

        private void DrawPlanters(Vector3[] positions)
        {
            if (positions == null) return;
            var leaf = Oc2Palette.Hex("#547D43");
            foreach (var p in positions)
            {
                Box("Planter", p.x, 0.19f, p.z, 0.49f, 0.38f, 0.49f, _accent, "oak", vertical: true);
                Shape(PrimitiveType.Sphere, "Herbs", p.x, 0.41f, p.z, 0.39f, 0.26f, 0.45f, leaf);
            }
        }

        private Transform Box(string label, float x, float y, float z, float w, float h, float d, Color color,
            string surfaceKey = null, bool vertical = false, Vector2 offset = default, bool glow = false)
            => Shape(PrimitiveType.Cube, label, x, y, z, w, h, d, color, surfaceKey, vertical, offset, glow);

        private Transform Shape(PrimitiveType shape, string label, float x, float y, float z,
            float w, float h, float d, Color color, string surfaceKey = null, bool vertical = false,
            Vector2 offset = default, bool glow = false)
        {
            var go = GameObject.CreatePrimitive(shape);
            go.name = label;
            go.transform.SetParent(transform, false);
            go.transform.localPosition = new Vector3(x, y, z);
            var scale = new Vector3(w, h, d);
            go.transform.localScale = scale;
            var collider = go.GetComponent<Collider>();
            collider.enabled = false;
            if (Application.isPlaying) Destroy(collider); else DestroyImmediate(collider);
            var ren = go.GetComponent<Renderer>();
            if (!glow && !string.IsNullOrEmpty(surfaceKey) && Oc2SurfaceMats.TryApplyKey(ren, surfaceKey, scale, color, vertical, offset))
            {
                return go.transform;
            }
            Color keyCol = glow ? new Color(color.r, color.g, color.b, 0.99f) : color;
            if (!_materials.TryGetValue(keyCol, out var material))
            {
                // Shader.Find can return null; fall back to the primitive's
                // default material instead of throwing here.
                if (_shader == null) return go.transform;
                material = new Material(_shader);
                material.SetColor("_BaseColor", color);
                material.SetFloat("_Smoothness", glow ? 0.42f : 0.28f);
                if (glow)
                {
                    material.EnableKeyword("_EMISSION");
                    material.SetColor("_EmissionColor", color * 0.72f);
                }
                _materials.Add(keyCol, material);
            }
            ren.sharedMaterial = material;
            return go.transform;
        }

        private void Update()
        {
            if (_twinkleLamps.Count == 0) return;
            _lampMpb ??= new MaterialPropertyBlock();
            float t = Time.time;
            for (int i = 0; i < _twinkleLamps.Count; i++)
            {
                var l = _twinkleLamps[i];
                if (l.ren == null) continue;
                float glow = 0.65f + 0.55f * (0.5f + 0.5f * Mathf.Sin(t * 2.6f + l.phase));
                l.ren.GetPropertyBlock(_lampMpb);
                _lampMpb.SetColor("_EmissionColor", l.color * glow);
                l.ren.SetPropertyBlock(_lampMpb);
            }
        }

        private void OnDestroy()
        {
            foreach (var material in _materials.Values)
            {
                if (Application.isPlaying) Destroy(material); else DestroyImmediate(material);
            }
        }
    }
}
