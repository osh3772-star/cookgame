using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Overcooked
{
    internal sealed class World6AlienArt : IDisposable
    {
        private readonly Transform _root;
        private readonly Oc2AssetCatalog _catalog;
        private readonly int _stage;
        private readonly World3WaterArt _art = new World3WaterArt();
        private readonly List<Transform> _beltArrows = new List<Transform>();
        private readonly List<Transform> _beltArrowsWest = new List<Transform>();
        private Material _lagoon;
        private float _lastTime;

        public World6AlienArt(Transform root, Oc2AssetCatalog catalog, int stage)
        {
            _root = root;
            _catalog = catalog;
            _stage = stage;
        }

        public void Build(Rect[] floors, Light key, Light fill, IList<KitchenStation> stations)
        {
            ConfigureLights(key, fill);
            _lagoon = _art.MakeWater(false);
            _lagoon.name = "World 6 phosphor lagoon";
            _lagoon.SetColor("_BaseColor", ColorFor(_stage == 2 ? "#80AE84" : "#497B95"));
            Shape(_root, "Phosphor Lagoon", PrimitiveType.Plane, new Vector3(0f, -0.77f, 0f),
                new Vector3(4.1f, 1f, 3.8f), _lagoon).GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;

            foreach (var floor in floors) BuildFloor(floor);
            BuildBasinBorder();

            if (_stage == 2) BuildTidalLabs();
            else if (_stage == 3) BuildRingLab(stations);
            else BuildFreightLab(stations);
        }

        public Transform[] BuildCauseways(Rect[] areas)
        {
            var decks = new Transform[areas.Length];
            var trim = _art.Paint("#594C67");
            var plate = _art.Paint("#A389A9", smoothness: 0.31f);
            var tracer = _art.Paint("#F0B171", 0.42f);
            for (int index = 0; index < areas.Length; index++)
            {
                Rect floor = areas[index];
                var go = new GameObject($"Tidal causeway {index + 1}");
                go.transform.SetParent(_root, false);
                decks[index] = go.transform;
                bool longX = floor.width > floor.height;
                float span = longX ? floor.width : floor.height;
                int pieces = Mathf.CeilToInt(span / 0.61f);
                for (int i = 0; i < pieces; i++)
                {
                    float lead = (i + 0.5f) * span / pieces;
                    float x = longX ? floor.xMin + lead : floor.center.x;
                    float z = longX ? floor.center.y : floor.yMin + lead;
                    var baseSize = longX ? new Vector3(span / pieces - 0.025f, 0.33f, floor.height)
                        : new Vector3(floor.width, 0.33f, span / pieces - 0.025f);
                    var platform = Shape(decks[index], "Tidal platform", PrimitiveType.Cube,
                        new Vector3(x, -0.17f, z), baseSize, i % 2 == 0 ? trim : plate);
                    ApplySlate(platform, baseSize, i % 2 == 0 ? "#594C67" : "#A389A9",
                        false, TileOffset(i, index));
                    Vector3 stripe = longX ? new Vector3(0.24f, 0.02f, 0.08f) : new Vector3(0.08f, 0.02f, 0.24f);
                    Box(decks[index], "Path marker", new Vector3(x, 0.011f, z), stripe, tracer);
                }
            }
            return decks;
        }

        private void BuildFloor(Rect floor)
        {
            string baseHex = _stage == 3 ? "#483A55" : "#56435E";
            var baseMat = _art.Paint(baseHex);
            var band = _art.Paint(_stage == 5 ? "#D99A7C" : "#B17E8F", 0f, 0.36f);
            string[] tileTints = _stage switch
            {
                2 => new[] { "#796E90", "#8C7A9F", "#967E9C", "#746583" },
                3 => new[] { "#405456", "#4A5F64", "#52686F", "#435763" },
                _ => new[] { "#655F85", "#756B8B", "#74688D", "#6A6384" }
            };
            var tiles = Array.ConvertAll(tileTints, t => _art.Paint(t));
            var foundationSize = new Vector3(floor.width + 0.05f, 0.67f, floor.height + 0.05f);
            var foundation = Shape(_root, "Basalt foundation", PrimitiveType.Cube,
                new Vector3(floor.center.x, -0.38f, floor.center.y), foundationSize, baseMat);
            ApplySlate(foundation, foundationSize, baseHex);
            Box(_root, "Ceramic island seam", new Vector3(floor.center.x, -0.11f, floor.center.y),
                new Vector3(floor.width + 0.07f, 0.15f, floor.height + 0.07f), band);
            // Bonded corbels sit on the exposed face below the ceramic floor.
            var corbel = StageWorkshop.Load("LagoonCorbel");
            int bays = Mathf.Max(1, Mathf.FloorToInt(floor.width / 1.9f));
            for (int bay = 0; bay < bays; bay++)
            {
                float x = floor.xMin + (bay + 0.5f) * floor.width / bays;
                StageWorkshop.Spawn(corbel, _root, new Vector3(x, -0.69f, floor.yMin - 0.07f), Vector3.one);
            }
            int cols = Mathf.CeilToInt(floor.width / 0.92f);
            int rows = Mathf.CeilToInt(floor.height / 0.88f);
            for (int ix = 0; ix < cols; ix++)
            {
                for (int iz = 0; iz < rows; iz++)
                {
                    float width = floor.width / cols;
                    float height = floor.height / rows;
                    var center = new Vector3(floor.xMin + (ix + 0.5f) * width, -0.028f,
                        floor.yMin + (iz + 0.5f) * height);
                    int tintIndex = (ix * 11 + iz * 7 + ix * iz) % tiles.Length;
                    var tileSize = new Vector3(width - 0.014f, 0.058f, height - 0.014f);
                    var tile = Shape(_root, "Inlaid Hex Ceramic", PrimitiveType.Cube, center,
                        tileSize, tiles[tintIndex]);
                    ApplySlate(tile, tileSize, tileTints[tintIndex], false, TileOffset(ix, iz));
                }
            }
        }

        // B6-4: large flat World 6 surfaces take the shared slate material
        // through the keyed route (the B6-1..B6-3 pattern); the flat paint
        // stays as the fallback when the key/material is unavailable.
        private static void ApplySlate(GameObject go, Vector3 size, string hex,
            bool vertical = false, Vector2 offset = default)
        {
            var renderer = go != null ? go.GetComponent<Renderer>() : null;
            if (renderer != null)
                Oc2SurfaceMats.TryApplyKey(renderer, "slate", size, Oc2Palette.Hex(hex), vertical, offset);
        }

        private static Vector2 TileOffset(int ix, int iz) => new Vector2(
            Mathf.Repeat(ix * 0.618034f + iz * 0.754878f, 1f),
            Mathf.Repeat(ix * 0.318310f + iz * 0.569840f, 1f));

        private void BuildBasinBorder()
        {
            var basalt = _art.Paint("#53475E");
            var pale = _art.Paint("#675E87");
            var bulb = _art.Paint("#BF7D9E");
            var antenna = _art.Paint("#BAEBD0", 0.22f);
            var reef = StageWorkshop.Load("AmethystReef");
            var random = new System.Random(7620 + _stage);
            for (int i = 0; i < 19; i++)
            {
                float x = i < 13 ? -10.1f + i * 1.67f : Mathf.Sign(i % 2 - 0.5f) * (6.93f + (float)random.NextDouble());
                float z = i < 13 ? 4.98f + (float)random.NextDouble() * 2.05f : -2.7f + (i - 13) * 1.22f;
                float height = 0.48f + (float)random.NextDouble() * 0.91f;
                var center = new Vector3(x, -0.60f, z);
                if (StageWorkshop.Spawn(reef, _root, center, new Vector3(1.14f, height, 1.16f), i * 37f) == null)
                    Shape(_root, "Amethyst outcrop", PrimitiveType.Sphere, center,
                        new Vector3(1.52f, height, 1.31f), i % 3 == 0 ? pale : basalt, i * 37f);
                if (i % 3 == 0)
                {
                    for (int stalk = 0; stalk < 3; stalk++)
                    {
                        Vector3 from = center + new Vector3(stalk * 0.13f, height * 0.28f, 0f);
                        Vector3 end = from + new Vector3((stalk - 1) * 0.22f, 0.58f + stalk * 0.15f, 0.16f);
                        _art.Rod(_root, "Lagoon antenna", from, end, 0.052f, bulb);
                        Shape(_root, "Luminous pollen bulb", PrimitiveType.Sphere, end,
                            new Vector3(0.22f, 0.20f, 0.22f), antenna);
                    }
                }
            }
        }

        private void BuildTidalLabs()
        {
            var frame = _art.Paint("#503952");
            var amber = _art.Paint("#F5BB76", 0.45f);
            var glass = _art.Paint("#BA9CCB", 0.20f, 0.65f);
            for (int lab = 0; lab < 3; lab++)
            {
                float x = lab == 0 ? -4.65f : lab == 1 ? 4.26f : 0f;
                float z = lab == 0 ? 2.78f : lab == 1 ? 3.72f : 3.84f;
                Box(_root, "Antenna bench", new Vector3(x, 0.09f, z),
                    new Vector3(lab == 2 ? 2.72f : 2.21f, 0.25f, 0.39f), frame);
                for (int node = 0; node < 2; node++)
                {
                    float bx = x + (node - 0.5f) * 1.59f;
                    var bottom = new Vector3(bx, -0.05f, z);
                    var top = new Vector3(bx + (node - 0.5f) * 0.4f, 1.03f + lab * 0.14f, z);
                    _art.Rod(_root, "Weather sensor strut", bottom, top, 0.12f, frame);
                    Shape(_root, "Sensor lens", PrimitiveType.Sphere, top,
                        new Vector3(0.47f, 0.26f, 0.44f), amber, node * 15f);
                    Shape(_root, "Weather node lamp", PrimitiveType.Sphere, top + Vector3.up * 0.19f,
                        new Vector3(0.20f, 0.16f, 0.20f), glass);
                }
            }
        }

        private void BuildRingLab(IList<KitchenStation> stations)
        {
            var shell = _art.Paint("#667C88");
            var bright = _art.Paint("#85DCCC", 0.31f);
            var seal = _art.Paint("#53626F");
            for (int i = 0; i < 7; i++)
            {
                float x = -5.18f + i * 1.72f;
                var panelSize = new Vector3(1.64f, 1.67f + (i % 2) * 0.16f, 0.31f);
                var panel = Shape(_root, "Ring lab back panel", PrimitiveType.Cube,
                    new Vector3(x, 0.64f, 3.77f), panelSize, i % 2 == 0 ? shell : seal);
                ApplySlate(panel, panelSize, i % 2 == 0 ? "#667C88" : "#53626F",
                    true, TileOffset(i, 3));
                Box(_root, "Ring lab visor", new Vector3(x, 0.91f, 3.585f),
                    new Vector3(0.74f, 0.22f, 0.06f), bright);
            }

            // Step 4: the central ring belt loop is restored — four segments
            // form the rectangle the cargo travels around. Arrows are static
            // here (the shared arrow animation only drives the freight belt).
            float rx = World6Alien.RingX, rz = World6Alien.RingZ;
            BuildBelt(new Vector2(-rx, rz), new Vector2(rx, rz), animate: false);
            BuildBelt(new Vector2(rx, rz), new Vector2(rx, -rz), animate: false);
            BuildBelt(new Vector2(rx, -rz), new Vector2(-rx, -rz), animate: false);
            BuildBelt(new Vector2(-rx, -rz), new Vector2(-rx, rz), animate: false);
        }

        private void BuildFreightLab(IList<KitchenStation> stations)
        {
            // Step 4: two lanes — north carries east (animated), south returns west.
            BuildBelt(new Vector2(World6Alien.FreightStart, World6Alien.FreightLaneZ),
                new Vector2(World6Alien.FreightEnd, World6Alien.FreightLaneZ));
            BuildBelt(new Vector2(World6Alien.FreightEnd, -World6Alien.FreightLaneZ),
                new Vector2(World6Alien.FreightStart, -World6Alien.FreightLaneZ), animate: true, westbound: true);
            TintStation(stations, World6Alien.FreightLoad, _art.Paint("#FFCA76", 0.35f));
            TintStation(stations, World6Alien.FreightUnload, _art.Paint("#7AE8D1", 0.35f));
            var wall = _art.Paint("#523F61");
            var rail = _art.Paint("#B58292");
            var bulb = _art.Paint("#F4BE8F", 0.4f);
            var terraceSize = new Vector3(5.34f, 0.33f, 1.11f);
            var terrace = Shape(_root, "Freight Dining Terrace", PrimitiveType.Cube,
                new Vector3(-0.45f, -0.19f, 4.12f), terraceSize, wall);
            ApplySlate(terrace, terraceSize, "#523F61");
            for (int i = 0; i < 3; i++)
            {
                float x = -2.42f + i * 1.97f;
                Box(_root, "Dining shell", new Vector3(x, 0.19f, 4.63f), new Vector3(1.67f, 0.71f, 0.16f), rail);
                Shape(_root, "Heading lantern", PrimitiveType.Sphere, new Vector3(x - 0.67f, 0.69f, 4.52f),
                    new Vector3(0.27f, 0.38f, 0.31f), bulb);
                AddPatron(x, i);
            }
        }

        private void BuildBelt(Vector2 from, Vector2 to, bool animate = true, bool westbound = false)
        {
            Vector2 path = to - from;
            float distance = path.magnitude;
            Vector2 axis = path / distance;
            var center = (from + to) * 0.5f;
            float yaw = -Mathf.Atan2(axis.y, axis.x) * Mathf.Rad2Deg;
            var rubber = _art.Paint("#2D2D42", 0f, 0.38f);
            var border = _art.Paint("#537780");
            var brass = _art.Paint("#F2BC7B", 0.44f);
            var stripe = _art.Paint("#7AADAE", 0.15f);
            Box(_root, "Conveyor frame", new Vector3(center.x, 0.010f, center.y),
                new Vector3(distance + 0.24f, 0.027f, 0.83f), border, yaw: yaw);
            Box(_root, "Conveyor rubber", new Vector3(center.x, 0.028f, center.y),
                new Vector3(distance + 0.11f, 0.013f, 0.66f), rubber, yaw: yaw);
            int markers = Mathf.Max(2, Mathf.RoundToInt(distance / 0.62f));
            for (int i = 0; i < markers; i++)
            {
                Vector2 point = Vector2.Lerp(from, to, i / (float)markers);
                var mark = new GameObject("Conveyor Direction Marker").transform;
                mark.SetParent(_root, false);
                mark.localPosition = new Vector3(point.x, 0.053f, point.y);
                mark.localRotation = Quaternion.LookRotation(new Vector3(axis.x, 0f, axis.y));
                if (animate) (westbound ? _beltArrowsWest : _beltArrows).Add(mark);
                Box(mark, "Directional stripe", new Vector3(-0.075f, 0f, 0.03f),
                    new Vector3(0.053f, 0.015f, 0.20f), i % 3 == 0 ? brass : stripe, yaw: 43f);
                Box(mark, "Directional stripe", new Vector3(0.075f, 0f, 0.03f),
                    new Vector3(0.053f, 0.015f, 0.20f), i % 3 == 0 ? brass : stripe, yaw: -43f);
            }
        }

        private void TintStation(IList<KitchenStation> stations, string stationName, Material material)
        {
            var station = World4RigUtil.Find(stations, stationName);
            if (station == null) return;
            Transform mark = station.transform;
            Box(mark, "Cargo indicator", new Vector3(0f, 0.41f, -0.36f),
                new Vector3(0.27f, 0.072f, 0.037f), material);
        }

        private void AddPatron(float x, int variant)
        {
            var p = new Vector3(x, 0.0f, 4.21f);
            if (_catalog?.bistroStoolFbx != null)
            {
                var stool = Object.Instantiate(_catalog.bistroStoolFbx, _root);
                stool.name = "BistroStool";
                stool.transform.localPosition = p;
                stool.transform.localScale = Vector3.one * 0.88f;
                Oc2RigMath.StripCollidersAndEnsureUrp(stool, _catalog.counterTimberMat);
            }

            GameObject alienPrefab = _catalog != null
                ? (variant == 1
                    ? (_catalog.alienDinerGreenFbx != null ? _catalog.alienDinerGreenFbx : _catalog.alienDinerPurpleFbx)
                    : (_catalog.alienDinerPurpleFbx != null ? _catalog.alienDinerPurpleFbx : _catalog.alienDinerGreenFbx))
                : null;
            if (alienPrefab != null)
            {
                var diner = Object.Instantiate(alienPrefab, _root);
                diner.name = variant == 1 ? "AlienDinerGreen" : "AlienDinerPurple";
                diner.transform.SetLocalPositionAndRotation(p + new Vector3(0f, 0.01f, 0f), Quaternion.Euler(0f, 180f, 0f));
                diner.transform.localScale = Vector3.one * 1.08f;
                Oc2RigMath.StripCollidersAndEnsureUrp(diner, _catalog.crispPlateMat);
                var ctrl = _catalog.alienDinerAnimatorController != null
                    ? _catalog.alienDinerAnimatorController
                    : _catalog.dinerAnimatorController;
                Oc2DinerLifeController.Attach(diner, ctrl, variant * 0.31f + 0.07f);
                return;
            }

            var coat = _art.Paint(variant == 1 ? "#537A9A" : "#A16B94");
            var body = _art.Paint(variant == 1 ? "#B3E5BA" : "#D0A7DE");
            var eye = _art.Paint("#F5E7C4", 0.12f);
            var pupil = _art.Paint("#333247");
            Shape(_root, "Diner cardigan", PrimitiveType.Capsule, p + Vector3.up * 0.35f,
                new Vector3(0.48f, 0.30f, 0.47f), coat);
            Shape(_root, "Diner crest", PrimitiveType.Sphere, p + new Vector3(0f, 0.71f, -0.07f),
                new Vector3(0.59f, 0.46f, 0.48f), body);
            for (int i = 0; i < 2; i++)
            {
                float side = i == 0 ? -1f : 1f;
                var iris = p + new Vector3(side * 0.12f, 0.72f, -0.281f);
                Shape(_root, "Diner pearly eye", PrimitiveType.Sphere, iris, new Vector3(0.17f, 0.16f, 0.086f), eye);
                Shape(_root, "Diner pupil", PrimitiveType.Sphere, iris + Vector3.back * 0.041f,
                    new Vector3(0.077f, 0.086f, 0.034f), pupil);
            }
            var stalkRoot = p + new Vector3(0.13f, 0.88f, 0.035f);
            var stalkEnd = p + new Vector3(0.28f, 1.10f, 0.015f);
            _art.Rod(_root, "Diner antenna", stalkRoot, stalkEnd, 0.044f, coat);
            Shape(_root, "Diner antenna tip", PrimitiveType.Sphere, stalkEnd, Vector3.one * 0.14f, body);
        }

        private void ConfigureLights(Light key, Light fill)
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = ColorFor(_stage == 2 ? "#B1D4E9" : "#C0CBEF");
            RenderSettings.ambientEquatorColor = ColorFor("#789DAD");
            RenderSettings.ambientGroundColor = ColorFor("#5E406B");
            RenderSettings.fog = false;
            if (key != null)
            {
                key.color = ColorFor(_stage == 2 ? "#F4D3AE" : "#FFF0DB");
                key.intensity = 1.39f;
                key.transform.rotation = Quaternion.Euler(49f, -26f, 0f);
            }
            if (fill != null)
            {
                fill.color = ColorFor(_stage == 3 ? "#8AEADD" : "#C1B5F1");
                fill.intensity = 0.57f;
                fill.transform.rotation = Quaternion.Euler(53f, 132f, 0f);
            }
        }

        public void Step(float time)
        {
            _lagoon.SetTextureOffset("_BaseMap", new Vector2(-time * 0.014f, time * 0.019f));
            float dt = time - _lastTime;
            _lastTime = time;
            float span = World6Alien.FreightEnd - World6Alien.FreightStart;
            foreach (var mark in _beltArrows)
            {
                var p = mark.localPosition;
                p.x = World6Alien.FreightStart + Mathf.Repeat(p.x - World6Alien.FreightStart + dt * World6Alien.FreightVelocity, span);
                mark.localPosition = p;
            }
            foreach (var mark in _beltArrowsWest)
            {
                var p = mark.localPosition;
                p.x = World6Alien.FreightStart + Mathf.Repeat(p.x - World6Alien.FreightStart - dt * World6Alien.FreightVelocity, span);
                mark.localPosition = p;
            }
        }

        private static Color ColorFor(string hex) => Oc2Palette.Hex(hex);

        private GameObject Shape(Transform parent, string name, PrimitiveType kind,
            Vector3 position, Vector3 size, Material material, float yaw = 0f)
            => _art.Shape(parent, name, kind, position, size, material, yaw);

        private void Box(Transform parent, string name, Vector3 position, Vector3 size, Material material, float yaw = 0f)
            => Shape(parent, name, PrimitiveType.Cube, position, size, material, yaw);

        public void Dispose() => _art.Dispose();
    }
}
