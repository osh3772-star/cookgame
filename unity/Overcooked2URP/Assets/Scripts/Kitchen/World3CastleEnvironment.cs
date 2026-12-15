using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>Runtime-built castle scenery. Its floor edges follow the course walkable areas.</summary>
    internal sealed class World3CastleEnvironment : MonoBehaviour
    {
        private static readonly float[] DiningRows = { -1.32f, 1.32f };
        private readonly List<Material> _materials = new List<Material>();
        private readonly List<Transform> _portalRunes = new List<Transform>();
        private readonly List<(Transform root, float y, float phase)> _ripples =
            new List<(Transform, float, float)>();
        private readonly List<(Transform patron, int table, float yaw)> _patrons = new List<(Transform, int, float)>();
        private readonly GameObject[] _servedPizzas = new GameObject[2];
        private readonly float[] _serveUntil = new float[2];

        private Oc2AssetCatalog _catalog;
        private Shader _shader;
        private Material _wall;
        private Material _stone;
        private Material _edge;
        private Material _floorLight;
        private Material _floorDark;
        private Material _metal;
        private Material _cloth;
        private Material _brass;
        private Material _wood;
        private Material _glass;
        private Material _lantern;
        private Material _water;
        private Material _foam;

        public void Build(KitchenCourseSpec course, Oc2AssetCatalog catalog, Light keyLight, Light fillLight)
        {
            _catalog = catalog;
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            if (_shader == null && catalog != null && catalog.slateTopMat != null)
                _shader = catalog.slateTopMat.shader;
            if (_shader == null) _shader = Shader.Find("Standard");

            MakePalette(course.courseId);
            ConfigureLighting(keyLight, fillLight);
            BuildMoat();
            switch (course.courseId)
            {
                case "world3_castle_dining":
                    BuildDiningRoom(course);
                    break;
                case "world3_castle_islands":
                    BuildIslands(course);
                    break;
                case "world3_castle_slide":
                    BuildSlideHall(course);
                    break;
                case "world3_castle_hatch":
                    BuildHatchCourt(course);
                    break;
            }
        }

        public void CelebrateDiners(Vector3 stationPosition)
        {
            int table = stationPosition.z < 0f ? 0 : 1;
            if (_servedPizzas[table] == null) return;
            _servedPizzas[table].SetActive(true);
            _serveUntil[table] = Time.time + 3.2f;
        }

        private void Update()
        {
            float t = Time.time;
            foreach (Transform runes in _portalRunes)
                runes.localRotation = Quaternion.Euler(0f, t * 21f, 0f);

            foreach (var ripple in _ripples)
            {
                var p = ripple.root.localPosition;
                p.y = ripple.y + Mathf.Sin(t * 1.15f + ripple.phase) * 0.018f;
                ripple.root.localPosition = p;
            }

            for (int i = 0; i < _servedPizzas.Length; i++)
            {
                if (_servedPizzas[i] != null && _servedPizzas[i].activeSelf && t >= _serveUntil[i])
                    _servedPizzas[i].SetActive(false);
            }

            foreach (var visitor in _patrons)
            {
                float sway = _serveUntil[visitor.table] > t ? Mathf.Sin(t * 13f) * 11f : Mathf.Sin(t * 2f) * 2f;
                visitor.patron.localRotation = Quaternion.Euler(sway, visitor.yaw, 0f);
            }
        }

        private void OnDestroy()
        {
            foreach (Material material in _materials)
                Destroy(material);
        }

        private void MakePalette(string courseId)
        {
            bool dining = courseId == "world3_castle_dining";
            bool islands = courseId == "world3_castle_islands";
            bool slide = courseId == "world3_castle_slide";
            _wall = Surface("Mortar", dining ? "#453036" : "#34454C");
            _stone = Surface("Masonry", dining ? "#85665B" : "#687B81");
            _edge = Surface("Cut Stone", dining ? "#B28D72" : "#9DB2AD");
            _floorLight = Surface("Pavers Light", dining ? "#937C68" : "#6D868C");
            _floorDark = Surface("Pavers Dark", dining ? "#7D675D" : "#60757C");
            _metal = Surface("Forged Iron", "#28343A", 0.42f);
            _cloth = Surface("Dyed Cloth", dining ? "#783446" : islands ? "#2E7267" : slide ? "#A65E31" : "#365980");
            _brass = Surface("Hammered Brass", "#DBA55F", 0.52f);
            _wood = Surface("Oiled Oak", "#744630", 0.08f);
            _glass = Surface("Moon Glass", "#41889A", 0.22f, 0.23f);
            _lantern = Surface("Lantern Glass", "#FFC576", 0.12f, 0.6f);
            _water = Surface("Moat Water", slide ? "#1A404C" : "#216573", 0.38f);
            _foam = Surface("Water Glints", "#73ACAE", 0.24f);
        }

        private void ConfigureLighting(Light key, Light fill)
        {
            RenderSettings.ambientSkyColor = Oc2Palette.Hex("#CDDCD8");
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#829796");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex("#536065");
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = Oc2Palette.Hex("#1D3C45");
            RenderSettings.fogStartDistance = 26f;
            RenderSettings.fogEndDistance = 66f;
            if (key != null)
            {
                key.color = Oc2Palette.Hex("#FFF0DB");
                key.intensity = 1.26f;
                key.transform.rotation = Quaternion.Euler(52f, -32f, 0f);
            }
            if (fill != null)
            {
                fill.color = Oc2Palette.Hex("#A4DCE2");
                fill.intensity = 0.49f;
                fill.transform.rotation = Quaternion.Euler(38f, 152f, 0f);
            }
        }

        private void BuildMoat()
        {
            var moat = Box(transform, "Castle moat", new Vector3(0f, -0.99f, 0f), new Vector3(90f, 0.14f, 82f), _water);
            Oc2SurfaceMats.TryApplySea(moat.GetComponent<Renderer>(), new Vector3(90f, 0.14f, 82f), _water.color, tile: 7.5f);
            for (int i = 0; i < 42; i++)
            {
                float x = ((i * 19) % 43 - 21) * 0.56f;
                float z = ((i * 73) % 53 - 26) * 0.39f;
                float length = 0.3f + (i % 7) * 0.21f;
                var r = Box(transform, "Moat glint", new Vector3(x, -0.902f, z),
                    new Vector3(length, 0.012f, 0.045f), _foam);
                r.localRotation = Quaternion.Euler(0f, (i % 7 - 3) * 8f, 0f);
                _ripples.Add((r, -0.902f, i * 0.23f));
            }
        }

        private void BuildDiningRoom(KitchenCourseSpec course)
        {
            float right = course.halfX;
            float depth = course.halfZ;
            Deck("Galley stone", Rect.MinMaxRect(-right, -depth, 1.5f, depth), pavers: true);
            Rect dining = Rect.MinMaxRect(1.5f, -depth, right, depth);
            Deck("Dining deck", dining, pavers: false);
            for (float x = dining.xMin + 0.19f; x < dining.xMax - 0.16f; x += 0.39f)
                Box(transform, "Oak plank", new Vector3(x, -0.02f, 0f),
                    new Vector3(0.372f, 0.04f, dining.height - 0.06f), (int)(x * 10f) % 3 == 0 ? _wood : _catalog?.bistroOakFloorMat ?? _wood);

            Rug("Dining aisle", new Vector2(1.75f, 0f), new Vector2(0.90f, 5.7f));
            for (int i = 0; i < DiningRows.Length; i++)
                BuildDiningTable(i, DiningRows[i]);

            BackWall("Great hall", 0f, 3.6f, 12.64f, new[] { -4.45f, -1.4f, 1.65f, 4.7f });
            SideCurb(-right, 0.16f, -depth, depth);
            SideCurb(right, 0.16f, -depth, depth);
            Trim(transform, "Dining threshold", new Vector2(0f, -depth), new Vector2(12.6f, 0.26f));
        }

        private void BuildIslands(KitchenCourseSpec course)
        {
            var floors = course?.world3Castle?.walkableAreas;
            if (floors == null || floors.Length < 4) return;
            Deck("Herb wing", floors[0], pavers: true);
            Deck("Cook island", floors[1], pavers: true);
            Deck("Service wing", floors[2], pavers: true);
            Rect connector = Rect.MinMaxRect(floors[1].xMax, floors[3].yMin, floors[2].xMin, floors[3].yMax);
            // Named groups: World3CastleRig toggles them with the 3-2 stair switching.
            BuildFootbridge(connector, "SwitchBridgeEast");
            if (floors.Length > 4) BuildFootbridge(floors[4], "SwitchBridgeWest");

            BackWall("West store", floors[0].center.x, floors[0].yMax + 0.17f, floors[0].width,
                new[] { floors[0].center.x });
            BackWall("Service lodge", floors[2].center.x, floors[2].yMax + 0.17f, floors[2].width,
                new[] { floors[2].center.x });
            BuildIslandDining(course);

            Material portalStone = Surface("Portal enamel", "#377E7F", 0.21f);
            Material portalGlow = Surface("Portal glow", "#78F2DC", 0.08f, 0.69f);
            foreach (Vector3 pos in course.world3Castle.portals)
                BuildPortal(pos, portalStone, portalGlow);
        }

        private void BuildSlideHall(KitchenCourseSpec course)
        {
            Deck("Winch hall", new Rect(-course.halfX, -course.halfZ, 2f * course.halfX, 2f * course.halfZ),
                pavers: true);
            BackWall("Winch hall", 0f, course.halfZ + 0.17f, 12.6f, new[] { -4.6f, 0f, 4.6f });
            SideCurb(-course.halfX, 0.18f, -course.halfZ, course.halfZ);
            SideCurb(course.halfX, 0.18f, -course.halfZ, course.halfZ);
            Trim(transform, "Winch threshold", new Vector2(0f, -course.halfZ), new Vector2(12.6f, 0.22f));

            Box(transform, "Sliding counter bed", new Vector3(0.3f, 0.008f, 0.1f),
                new Vector3(7.9f, 0.014f, 3.15f), _metal);
            foreach (float z in new[] { -1.38f, 1.58f })
                Box(transform, "Brass sliding rail", new Vector3(0.3f, 0.028f, z),
                    new Vector3(8.07f, 0.034f, 0.094f), _brass);

            for (int i = -5; i <= 5; i++)
            {
                Vector3 left = new Vector3(i * 0.59f - 0.19f, 0.028f, -0.14f);
                Vector3 tip = new Vector3(i * 0.59f + 0.15f, 0.028f, 0.1f);
                Vector3 right = new Vector3(i * 0.59f - 0.19f, 0.028f, 0.34f);
                Beam(transform, "Inlaid direction marker", left, tip, 0.035f, 0.03f, _edge);
                Beam(transform, "Inlaid direction marker", right, tip, 0.035f, 0.03f, _edge);
            }
        }

        private void BuildHatchCourt(KitchenCourseSpec course)
        {
            var areas = course?.world3Castle?.walkableAreas;
            if (areas == null || areas.Length < 3) return;
            // Step 3: banks deck only their own rooms; areas[2] is just the hatch
            // pocket, so the canal strip between the banks stays open water.
            Deck("Cook bank", Rect.MinMaxRect(areas[0].xMin, areas[0].yMin, areas[0].xMax, areas[0].yMax),
                pavers: true);
            Deck("Supply bank", Rect.MinMaxRect(areas[1].xMin, areas[1].yMin, areas[1].xMax, areas[1].yMax),
                pavers: true);
            Deck("Rear gallery", areas[2], pavers: true);
            BackWall("Hatch gallery", 0f, course.halfZ + 0.17f, 12.65f, new[] { -4.49f, -1.72f, 1.72f, 4.49f });
            SideCurb(areas[0].xMin, 0.13f, areas[0].yMin, course.halfZ);
            SideCurb(areas[1].xMax, 0.13f, areas[1].yMin, course.halfZ);

            Material enamel = Surface("Courier portal enamel", "#486CA3", 0.21f);
            Material glow = Surface("Courier portal glow", "#ADDBFF", 0.12f, 0.72f);
            bool mirrorPortals = course.world3Castle.portals.Length > 2;
            foreach (var pos in course.world3Castle.portals)
            {
                if (mirrorPortals) BuildMirrorPortal(pos, enamel, glow);
                else BuildPortal(pos, enamel, glow);
            }

            Vector3 hatchCenter = new Vector3(0.17f, 0f, 1.18f);
            if (course.world3Castle.hatchStations != null)
            {
                foreach (var station in course.stations)
                {
                    if (Array.IndexOf(course.world3Castle.hatchStations, station.stationId) < 0) continue;
                    hatchCenter = station.position;
                    break;
                }
            }
            BuildHatchFrame(hatchCenter);
            for (int i = 0; i < 4; i++)
            {
                float z = -0.66f - i * 0.81f;
                Trim(transform, "Canal lip", new Vector2(areas[0].xMax - 0.10f, z), new Vector2(0.16f, 0.66f));
                Trim(transform, "Canal lip", new Vector2(areas[1].xMin + 0.10f, z), new Vector2(0.16f, 0.66f));
            }
        }

        private void Deck(string name, Rect area, bool pavers)
        {
            Vector3 center = new Vector3(area.center.x, -0.29f, area.center.y);
            Box(transform, name + " foundation", center, new Vector3(area.width, 0.54f, area.height), _wall);
            Box(transform, name + " cap", new Vector3(center.x, -0.08f, center.z),
                new Vector3(area.width, 0.12f, area.height), _stone);
            if (!pavers) return;

            int columns = Mathf.CeilToInt(area.width / 0.96f);
            int rows = Mathf.CeilToInt(area.height / 0.95f);
            float stepX = area.width / columns;
            float stepZ = area.height / rows;
            for (int row = 0; row < rows; row++)
            {
                for (int col = 0; col < columns; col++)
                {
                    float x = area.xMin + (col + 0.5f) * stepX;
                    float z = area.yMin + (row + 0.5f) * stepZ;
                    var mat = (col + row * 3) % 7 < 3 ? _floorDark : _floorLight;
                    Box(transform, "Paver", new Vector3(x, -0.024f, z),
                        new Vector3(stepX - 0.027f, 0.048f, stepZ - 0.027f), mat);
                }
            }
        }

        private void BuildFootbridge(Rect bridge, string groupName = null)
        {
            Transform parent = groupName != null ? Node(transform, groupName, Vector3.zero) : transform;
            Box(parent, "Bridge steel bed", new Vector3(bridge.center.x, -0.16f, bridge.center.y),
                new Vector3(bridge.width + 0.14f, 0.28f, bridge.height), _metal);
            for (int i = 0; i < 4; i++)
            {
                float x = bridge.xMin + bridge.width * (i + 0.5f) * 0.25f;
                Box(parent, "Bridge tread", new Vector3(x, -0.035f, bridge.center.y),
                    new Vector3(bridge.width * 0.24f, 0.07f, bridge.height), _wood);
            }
            foreach (float z in new[] { bridge.yMin, bridge.yMax })
                Box(parent, "Bridge brass edge", new Vector3(bridge.center.x, 0.018f, z),
                    new Vector3(bridge.width + 0.25f, 0.042f, 0.082f), _brass);
        }

        private void BuildPortal(Vector3 center, Material body, Material glow)
        {
            var root = Node(transform, "Linked portal", center);
            Shape(root, PrimitiveType.Cylinder, "Portal disc underfoot",
                new Vector3(0f, 0.018f, 0f), new Vector3(1.34f, 0.018f, 1.34f), _metal);
            Shape(root, PrimitiveType.Cylinder, "Portal field",
                new Vector3(0f, 0.037f, 0f), new Vector3(1.03f, 0.012f, 1.03f), glow);
            Transform runes = Node(root, "Orbiting glyphs", new Vector3(0f, 0.052f, 0f));
            for (int i = 0; i < 8; i++)
            {
                float angle = i * Mathf.PI * 0.25f;
                var glyph = Box(runes, "Brass glyph", new Vector3(Mathf.Sin(angle) * 0.58f, 0f, Mathf.Cos(angle) * 0.58f),
                    new Vector3(0.095f, 0.022f, 0.069f), _brass);
                glyph.localRotation = Quaternion.Euler(0f, i * 45f, 0f);
            }
            _portalRunes.Add(runes);
            Arch(root, "Portal arch", new Vector3(0f, 0f, 0.33f), 0.52f, 0.63f, 0.18f, 0.20f, body);
            Arch(root, "Light inside portal frame", new Vector3(0f, 0.04f, 0.213f), 0.43f, 0.59f, 0.06f, 0.05f, glow);
        }

        private void BuildIslandDining(KitchenCourseSpec course)
        {
            // Raised dining gallery behind the cook island: the seated guests face the kitchen.
            Deck("Dining platform", Rect.MinMaxRect(-2.55f, 2.38f, 2.35f, course.halfZ), pavers: false);

            var table = Node(transform, "Island dining table", new Vector3(-0.1f, 0f, 2.80f));
            Box(table, "Long tabletop", new Vector3(0f, 0.73f, 0f), new Vector3(3.9f, 0.135f, 0.76f), _wood);
            Box(table, "Table linen", new Vector3(0f, 0.804f, 0f), new Vector3(3.7f, 0.017f, 0.36f), _cloth);
            foreach (float x in new[] { -1.75f, 1.75f })
            {
                Box(table, "Trestle leg", new Vector3(x, 0.31f, 0f), new Vector3(0.14f, 0.67f, 0.56f), _wood);
                Box(table, "Trestle foot", new Vector3(x, 0.065f, 0f), new Vector3(0.26f, 0.13f, 0.74f), _metal);
            }
            Shape(table, PrimitiveType.Cylinder, "Candle foot", new Vector3(0.5f, 0.824f, 0f),
                new Vector3(0.16f, 0.016f, 0.16f), _brass);
            Shape(table, PrimitiveType.Cylinder, "Table candle", new Vector3(0.5f, 0.89f, 0f),
                new Vector3(0.07f, 0.064f, 0.07f), _edge);
            Shape(table, PrimitiveType.Sphere, "Candle flame", new Vector3(0.5f, 0.979f, 0f),
                new Vector3(0.07f, 0.088f, 0.07f), _lantern);

            float[] seats = { -1.40f, -0.20f, 1.00f };
            for (int i = 0; i < seats.Length; i++)
            {
                Shape(table, PrimitiveType.Cylinder, "Porcelain place setting",
                    new Vector3(seats[i] + 0.1f, 0.82f, 0.16f), new Vector3(0.43f, 0.017f, 0.43f),
                    _catalog?.crispPlateMat ?? _edge);
                Vector3 seat = new Vector3(seats[i], -0.055f, 3.30f);
                SpawnStool(seat, i % 2);
                BuildSeatedGuest(seat + Vector3.up * 0.32f, i % 2, 180f);
            }
        }

        private void BuildMirrorPortal(Vector3 center, Material body, Material glow)
        {
            // Wall-mounted mirror portal: the frame stands on the wall line and the
            // glowing pane faces into the room (local -z), with a step-in field at its feet.
            var root = Node(transform, "Wall mirror portal", center);
            bool northWall = Mathf.Abs(center.z) > Mathf.Abs(center.x);
            float yaw = northWall ? 0f : (center.x < 0f ? -90f : 90f);
            root.localRotation = Quaternion.Euler(0f, yaw, 0f);
            Box(root, "Mirror frame", new Vector3(0f, 0.95f, 0f), new Vector3(1.06f, 1.90f, 0.10f), body);
            Box(root, "Mirror field", new Vector3(0f, 0.95f, -0.06f), new Vector3(0.86f, 1.70f, 0.04f), glow);
            Box(root, "Mirror crest", new Vector3(0f, 1.98f, 0f), new Vector3(0.34f, 0.16f, 0.12f), _brass);
            foreach (float x in new[] { -0.42f, 0.42f })
                Box(root, "Mirror foot", new Vector3(x, 0.05f, -0.10f), new Vector3(0.16f, 0.10f, 0.34f), _metal);
            Shape(root, PrimitiveType.Cylinder, "Portal field underfoot",
                new Vector3(0f, 0.03f, -0.42f), new Vector3(0.92f, 0.012f, 0.92f), glow);
        }

        private void BuildHatchFrame(Vector3 center)
        {
            var root = Node(transform, "Hatch shaft", center);
            Box(root, "Lift well", new Vector3(0f, 0.012f, 0f), new Vector3(1.25f, 0.024f, 1.17f), _metal);
            foreach (float x in new[] { -0.56f, 0.56f })
            {
                Box(root, "Lift guide", new Vector3(x, 0.64f, 0.36f),
                    new Vector3(0.12f, 1.27f, 0.15f), _brass);
                Shape(root, PrimitiveType.Cylinder, "Counterweight",
                    new Vector3(x, 0.95f, 0.43f), new Vector3(0.22f, 0.13f, 0.22f), _metal);
            }
            Box(root, "Winch beam", new Vector3(0f, 1.33f, 0.36f),
                new Vector3(1.27f, 0.16f, 0.17f), _metal);
            Box(root, "Lit lift marker", new Vector3(0f, 1.39f, 0.254f),
                new Vector3(0.29f, 0.09f, 0.05f), _lantern);
        }

        private void BackWall(string name, float x, float z, float width, float[] windowXs)
        {
            var root = Node(transform, name + " façade", new Vector3(x, 0f, z));
            Box(root, "Stone backing", new Vector3(0f, 0.99f, 0f), new Vector3(width, 1.98f, 0.36f), _wall);
            for (int row = 0; row < 4; row++)
            {
                int columns = Mathf.CeilToInt(width / 1.19f);
                float tile = width / columns;
                for (int col = 0; col < columns; col++)
                {
                    float u = col + 0.5f;
                    float endInset = col == 0 || col == columns - 1 ? 0.04f : 0.09f;
                    float lx = -width * 0.5f + u * tile + ((row & 1) == 0 ? 0.028f : -0.028f);
                    Box(root, "Dressed stone block", new Vector3(lx, row * 0.48f + 0.24f, -0.17f),
                        new Vector3(tile - endInset, 0.432f, 0.17f), _stone);
                }
            }
            Box(root, "Parapet cap", new Vector3(0f, 1.98f, -0.044f),
                new Vector3(width + 0.12f, 0.16f, 0.58f), _edge);
            foreach (float windowX in windowXs)
            {
                float lx = windowX - x;
                Window(root, lx, -0.278f);
                BuildLantern(root, new Vector3(lx + 0.86f, 1.12f, -0.31f));
            }

            float left = -width * 0.5f + 0.19f;
            float right = width * 0.5f - 0.19f;
            foreach (float buttress in new[] { left, right })
            {
                Box(root, "Wall pilaster", new Vector3(buttress, 1.06f, -0.19f),
                    new Vector3(0.28f, 2.12f, 0.47f), _edge);
                Box(root, "Pilaster cap", new Vector3(buttress, 2.15f, -0.19f),
                    new Vector3(0.37f, 0.12f, 0.53f), _stone);
            }
        }

        private void Window(Transform wall, float x, float z)
        {
            var root = Node(wall, "Crown window", new Vector3(x, 0.53f, z));
            Box(root, "Moonlit pane", new Vector3(0f, 0.42f, 0f),
                new Vector3(0.69f, 0.86f, 0.085f), _glass);
            var crest = Box(root, "Faceted upper pane", new Vector3(0f, 0.81f, 0.016f),
                new Vector3(0.48f, 0.48f, 0.07f), _glass);
            crest.localRotation = Quaternion.Euler(0f, 0f, 45f);
            Arch(root, "Cut window arch", new Vector3(0f, 0f, -0.052f), 0.4f, 0.69f, 0.12f, 0.128f, _edge);
            Box(root, "Window mullion", new Vector3(0f, 0.52f, -0.128f),
                new Vector3(0.071f, 1.05f, 0.042f), _metal);
            Box(root, "Window transom", new Vector3(0f, 0.52f, -0.12f),
                new Vector3(0.76f, 0.067f, 0.047f), _metal);
            Box(root, "Window sill", new Vector3(0f, -0.033f, -0.106f),
                new Vector3(1.06f, 0.12f, 0.22f), _edge);
        }

        private void Arch(Transform parent, string name, Vector3 origin, float radius, float spring, float band,
            float depth, Material material)
        {
            var root = Node(parent, name, origin);
            foreach (float x in new[] { -radius, radius })
                Box(root, "Arch jamb", new Vector3(x, spring * 0.5f, 0f), new Vector3(band, spring, depth), material);

            const int segments = 9;
            for (int i = 0; i < segments; i++)
            {
                float a = Mathf.PI * i / segments;
                float b = Mathf.PI * (i + 1) / segments;
                var p = new Vector3(Mathf.Cos(a) * radius, spring + Mathf.Sin(a) * radius, 0f);
                var q = new Vector3(Mathf.Cos(b) * radius, spring + Mathf.Sin(b) * radius, 0f);
                Beam(root, "Arch voussoir", p, q, band, depth, material);
            }
        }

        private void BuildLantern(Transform root, Vector3 pos)
        {
            var node = Node(root, "Wall lantern", pos);
            Box(node, "Wall anchor", new Vector3(0f, 0f, -0.071f), new Vector3(0.12f, 0.47f, 0.22f), _metal);
            Box(node, "Lantern core", new Vector3(0f, 0f, -0.16f), new Vector3(0.21f, 0.27f, 0.2f), _lantern);
            foreach (float y in new[] { -0.16f, 0.16f })
                Box(node, "Lantern cap", new Vector3(0f, y, -0.16f), new Vector3(0.3f, 0.072f, 0.3f), _metal);
            foreach (float x in new[] { -0.11f, 0.11f })
                Box(node, "Lantern frame", new Vector3(x, 0f, -0.245f), new Vector3(0.026f, 0.32f, 0.04f), _metal);
        }

        private void BuildDiningTable(int index, float z)
        {
            var table = Node(transform, index == 0 ? "South dining table" : "North dining table",
                new Vector3(3.76f, 0f, z));
            Box(table, "Trestle tabletop", new Vector3(0f, 0.73f, 0f), new Vector3(1.3f, 0.135f, 1.12f), _wood);
            Box(table, "Table linen", new Vector3(0f, 0.804f, 0f),
                new Vector3(1.19f, 0.017f, 0.44f), _cloth);
            foreach (float x in new[] { -0.48f, 0.48f })
            {
                Box(table, "Trestle leg", new Vector3(x, 0.31f, 0f), new Vector3(0.14f, 0.67f, 0.68f), _wood);
                Box(table, "Trestle foot", new Vector3(x, 0.065f, 0f), new Vector3(0.26f, 0.13f, 0.88f), _metal);
            }
            Shape(table, PrimitiveType.Cylinder, "Porcelain place setting", new Vector3(0.24f, 0.82f, 0f),
                new Vector3(0.43f, 0.017f, 0.43f), _catalog?.crispPlateMat ?? _edge);
            Shape(table, PrimitiveType.Cylinder, "Candle foot", new Vector3(-0.11f, 0.824f, 0.30f),
                new Vector3(0.16f, 0.016f, 0.16f), _brass);
            Shape(table, PrimitiveType.Cylinder, "Table candle", new Vector3(-0.11f, 0.89f, 0.30f),
                new Vector3(0.07f, 0.064f, 0.07f), _edge);
            Shape(table, PrimitiveType.Sphere, "Candle flame", new Vector3(-0.11f, 0.979f, 0.30f),
                new Vector3(0.07f, 0.088f, 0.07f), _lantern);

            Vector3 seat = new Vector3(4.77f, -0.055f, z);
            SpawnStool(seat, index);
            BuildSeatedGuest(seat + Vector3.up * 0.32f, index);

            Material crust = Surface("Dinner pizza crust", "#D9984D");
            Material sauce = Surface("Dinner pizza sauce", "#B94330");
            Material cheese = Surface("Dinner pizza cheese", "#F4C86C");
            var pizza = Node(table, "Delivered pizza", new Vector3(0.24f, 0.851f, 0f));
            Shape(pizza, PrimitiveType.Cylinder, "Baked crust", Vector3.zero, new Vector3(0.36f, 0.028f, 0.36f), crust);
            Shape(pizza, PrimitiveType.Cylinder, "Tomato sauce", new Vector3(0f, 0.029f, 0f),
                new Vector3(0.314f, 0.008f, 0.314f), sauce);
            for (int i = 0; i < 5; i++)
            {
                float angle = i * 2f * Mathf.PI / 5f;
                Shape(pizza, PrimitiveType.Cylinder, "Melted cheese",
                    new Vector3(Mathf.Cos(angle) * 0.085f, 0.037f, Mathf.Sin(angle) * 0.085f),
                    new Vector3(0.075f, 0.006f, 0.075f), cheese);
            }
            _servedPizzas[index] = pizza.gameObject;
            pizza.gameObject.SetActive(false);
        }

        private void SpawnStool(Vector3 seat, int index)
        {
            if (_catalog == null || _catalog.bistroStoolFbx == null) return;
            GameObject stool = Instantiate(_catalog.bistroStoolFbx, transform);
            stool.name = $"BistroStool_{index}";
            stool.transform.localPosition = seat;
            stool.transform.localScale = Vector3.one * 1.25f;
            foreach (var collider in stool.GetComponentsInChildren<Collider>(true))
                collider.enabled = false;

            var block = new MaterialPropertyBlock();
            foreach (var renderer in stool.GetComponentsInChildren<Renderer>(true))
            {
                var materials = renderer.sharedMaterials;
                for (int i = 0; i < materials.Length; i++)
                {
                    if (materials[i] == null || !materials[i].name.Contains("Cushion")) continue;
                    renderer.GetPropertyBlock(block, i);
                    block.SetColor("_BaseColor", index == 0 ? Oc2Palette.RoyalRunnerRed : Oc2Palette.AccentGold);
                    renderer.SetPropertyBlock(block, i);
                }
            }
        }

        private void BuildSeatedGuest(Vector3 seat, int index, float yaw = -90f)
        {
            Transform root = Node(transform, "Seated castle guest", seat);
            root.localRotation = Quaternion.Euler(0f, yaw, 0f);

            GameObject prefab = _catalog != null
                ? ((index % 2 == 0)
                    ? (_catalog.castleBearGuestFbx != null ? _catalog.castleBearGuestFbx : _catalog.seatedCaramelVisitorFbx)
                    : (_catalog.castleFoxGuestFbx != null ? _catalog.castleFoxGuestFbx : _catalog.castleBearGuestFbx))
                : null;

            if (prefab != null)
            {
                // Hero Pixar royal banquet bear / fox diner grounded cleanly over the BistroStool
                // (seat was passed at stoolBase + 0.32m; seated FBX has feet at y=0, pelvis at y=0.28m)
                root.localPosition = new Vector3(seat.x, seat.y - 0.31f, seat.z);
                var guest = Instantiate(prefab, root);
                guest.name = index % 2 == 0 ? "RoyalBanquetBear" : "RoyalBanquetFox";
                guest.transform.localPosition = Vector3.zero;
                guest.transform.localRotation = Quaternion.identity;
                guest.transform.localScale = Vector3.one * 1.04f;
                Oc2RigMath.StripCollidersAndEnsureUrp(guest, _catalog.crispPlateMat);
                Oc2DinerLifeController.Attach(guest, _catalog.dinerAnimatorController, 0.17f + index * 0.37f);
                _patrons.Add((root, index, yaw));
                return;
            }

            Material fur = Surface("Guest fur", index == 0 ? "#B96F43" : "#8F684E");
            Material snout = Surface("Guest muzzle", "#ECD6B1");
            Material coat = Surface("Guest coat", index == 0 ? "#458076" : "#546D92");
            Shape(root, PrimitiveType.Sphere, "Seated body", new Vector3(0f, 0.225f, 0f),
                new Vector3(0.40f, 0.51f, 0.39f), coat);
            Shape(root, PrimitiveType.Sphere, "Rounded head", new Vector3(0f, 0.555f, 0.035f),
                new Vector3(0.47f, 0.4f, 0.42f), fur);
            Shape(root, PrimitiveType.Sphere, "Muzzle", new Vector3(0f, 0.512f, 0.207f),
                new Vector3(0.29f, 0.168f, 0.16f), snout);
            Shape(root, PrimitiveType.Sphere, "Nose", new Vector3(0f, 0.544f, 0.28f),
                new Vector3(0.085f, 0.054f, 0.05f), _metal);
            foreach (float side in new[] { -1f, 1f })
            {
                Shape(root, PrimitiveType.Sphere, "Ear", new Vector3(side * 0.17f, 0.731f, 0.006f),
                    new Vector3(0.134f, 0.143f, 0.112f), fur);
                Shape(root, PrimitiveType.Sphere, "Eye", new Vector3(side * 0.105f, 0.587f, 0.211f),
                    new Vector3(0.045f, 0.053f, 0.043f), _metal);
                Shape(root, PrimitiveType.Sphere, "Hand", new Vector3(side * 0.165f, 0.305f, 0.204f),
                    new Vector3(0.122f, 0.135f, 0.119f), fur);
                Shape(root, PrimitiveType.Sphere, "Seated knee", new Vector3(side * 0.115f, 0.038f, 0.167f),
                    new Vector3(0.181f, 0.16f, 0.29f), coat);
                Shape(root, PrimitiveType.Sphere, "Boot", new Vector3(side * 0.112f, -0.15f, 0.269f),
                    new Vector3(0.162f, 0.19f, 0.252f), _metal);
            }
            Box(root, "Coat clasp", new Vector3(0f, 0.36f, 0.171f), new Vector3(0.09f, 0.11f, 0.066f), _brass);
            _patrons.Add((root, index, yaw));
        }

        private void Rug(string name, Vector2 center, Vector2 size)
        {
            var root = Node(transform, name, new Vector3(center.x, 0.013f, center.y));
            Box(root, "Rug textile", Vector3.zero, new Vector3(size.x, 0.018f, size.y), _cloth);
            foreach (float side in new[] { -1f, 1f })
                Box(root, "Rug woven border", new Vector3(side * (size.x * 0.5f - 0.065f), 0.012f, 0f),
                    new Vector3(0.042f, 0.015f, size.y - 0.15f), _brass);
            for (float z = -2.2f; z < 2.3f; z += 0.73f)
            {
                var emblem = Box(root, "Woven diamond", new Vector3(0f, 0.014f, z),
                    new Vector3(0.15f, 0.013f, 0.15f), _brass);
                emblem.localRotation = Quaternion.Euler(0f, 45f, 0f);
            }
        }

        private void SideCurb(float x, float y, float from, float to) =>
            Box(transform, "Low side parapet", new Vector3(x, y, (from + to) * 0.5f),
                new Vector3(0.27f, y * 2f, to - from + 0.26f), _edge);

        private void Trim(Transform parent, string name, Vector2 pos, Vector2 size) =>
            Box(parent, name, new Vector3(pos.x, 0.04f, pos.y), new Vector3(size.x, 0.16f, size.y), _edge);

        private Material Surface(string name, string hex, float smoothness = 0.12f, float emission = 0f)
        {
            Color color = Oc2Palette.Hex(hex);
            var material = new Material(_shader) { name = name, color = color };
            material.SetFloat("_Smoothness", smoothness);
            if (emission > 0f)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", color * emission);
            }
            _materials.Add(material);
            return material;
        }

        private static Transform Node(Transform parent, string name, Vector3 localPosition)
        {
            var root = new GameObject(name).transform;
            root.SetParent(parent, false);
            root.localPosition = localPosition;
            return root;
        }

        private static Transform Box(Transform parent, string name, Vector3 pos, Vector3 size, Material material) =>
            Shape(parent, PrimitiveType.Cube, name, pos, size, material);

        private static Transform Shape(Transform parent, PrimitiveType type, string name, Vector3 pos,
            Vector3 size, Material material)
        {
            GameObject obj = GameObject.CreatePrimitive(type);
            obj.name = name;
            obj.GetComponent<Collider>().enabled = false;
            var ren = obj.GetComponent<Renderer>();
            ren.sharedMaterial = material;
            obj.transform.SetParent(parent, false);
            obj.transform.localPosition = pos;
            obj.transform.localScale = size;

            // Upgrade large castle masonry, pavers & oak timber primitives with shared seamless PBR maps
            if (type == PrimitiveType.Cube && material != null)
            {
                string matName = material.name ?? string.Empty;
                Color target = material.HasProperty("_BaseColor") ? material.GetColor("_BaseColor") : material.color;
                if (name == "Paver")
                {
                    int h = ((Mathf.RoundToInt(pos.x * 10f) * 73856093) ^ (Mathf.RoundToInt(pos.z * 10f) * 19349663)) & 0x7FFFFFFF;
                    Oc2SurfaceMats.TryApplyKey(ren, "slate", size, target, false,
                        new Vector2((h >> 4) % 8 * 0.125f, (h >> 8) % 8 * 0.125f));
                }
                else if (matName == "Masonry" || matName == "Mortar" || matName == "Cut Stone")
                {
                    bool vert = size.y > Mathf.Min(size.x, size.z) * 0.85f;
                    Oc2SurfaceMats.TryApplyKey(ren, "slate", size, target, vert);
                }
                else if (matName == "Oiled Oak")
                {
                    Oc2SurfaceMats.TryApplyKey(ren, "oak", size, target, size.y > Mathf.Min(size.x, size.z) * 1.2f);
                }
            }
            return obj.transform;
        }

        private static void Beam(Transform parent, string name, Vector3 from, Vector3 to, float width, float depth,
            Material material)
        {
            var direction = to - from;
            var beam = Box(parent, name, (from + to) * 0.5f, new Vector3(width, direction.magnitude * 1.09f, depth), material);
            beam.localRotation = Quaternion.FromToRotation(Vector3.up, direction);
        }
    }
}
