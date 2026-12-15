using UnityEngine;

namespace Overcooked.Reviewed
{
    /// <summary>Original runtime scenery for the pond, airship and ore trolley kitchens.</summary>
    internal sealed class World5DeckArt
    {
        private readonly Transform _root;
        private readonly Oc2AssetCatalog _catalog;
        private readonly World3WaterArt _art = new World3WaterArt();
        private Material _water;
        private Transform[] _clouds;
        private Transform _windsock;

        public World5DeckArt(Transform root, Oc2AssetCatalog catalog)
        {
            _root = root;
            _catalog = catalog;
        }

        public void BuildPond(Rect[] banks, Transform raft, Vector2 half, Light key, Light fill)
        {
            if (banks == null || banks.Length < 3) return;
            Lighting(key, fill, "#FFE5AE", "#B1D7CC", "#47766F", "#5F8F86", 1.42f);
            var clay = _art.Paint("#6D493B");
            var lacquer = _art.Paint("#995F4D");
            var moss = _art.Paint("#637A53");
            var reeds = _art.Paint("#43644A");
            var oak = _art.Paint("#AC7651");
            var gold = _art.Paint("#E1AB64");
            _water = _art.MakeWater(false);
            BoxTex(_root, "Outer terrace", new Vector3(0f, -0.79f, 0f), new Vector3(38f, 0.18f, 27f), moss, "ocher");
            Box(_root, "Courtyard pond", new Vector3(0f, -0.33f, 0.08f), new Vector3(12.6f, 0.15f, 7.12f), _water);

            var westTiles = new[] { _art.Paint("#D3BC95"), _art.Paint("#D5C3A5"), _art.Paint("#BDA681"), _art.Paint("#E1C9A1") };
            var eastTiles = new[] { _art.Paint("#CCC2A0"), _art.Paint("#8BA17E"), _art.Paint("#A5B290"), _art.Paint("#B6B79B") };
            Tiles(_root, banks[0], clay, westTiles, 0.91f);
            Tiles(_root, banks[1], clay, eastTiles, 0.91f);
            Rect bridge = Rect.MinMaxRect(banks[0].xMax, banks[2].yMin, banks[1].xMin, banks[2].yMax);
            Planks(_root, bridge, oak, gold, false, "painted", true);
            foreach (float z in new[] { bridge.yMin - 0.055f, bridge.yMax + 0.02f })
            {
                Box(_root, "Footbridge rim", new Vector3(0f, 0.04f, z), new Vector3(bridge.width + 0.34f, 0.16f, 0.13f), lacquer);
                foreach (float x in new[] { -1.38f, 0f, 1.38f })
                    Box(_root, "Footbridge post", new Vector3(x, 0.16f, z), new Vector3(0.14f, 0.48f, 0.14f), clay);
            }

            foreach (float x in new[] { -1.65f, 1.65f })
            {
                Box(_root, "Stone pond edge", new Vector3(x, -0.07f, -0.6f), new Vector3(0.09f, 0.25f, 5.25f), gold);
                foreach (float z in new[] { -1.82f, 0.42f })
                    Box(_root, "Raft dock marker", new Vector3(x * 1.032f, 0.012f, z),
                        new Vector3(0.24f, 0.027f, 0.16f), lacquer);
            }

            DeckRaft(raft, half, oak, clay, gold, false);
            for (int i = 0; i < 10; i++)
            {
                float x = (i % 5 - 2) * 0.57f;
                float z = i < 5 ? -2.62f + 0.25f * Mathf.Sin(i * 1.9f) : 1.61f + 0.15f * Mathf.Cos(i * 2f);
                float size = 0.30f + 0.12f * Mathf.Sin(i * 3.4f);
                Cylinder(_root, "Water lily", new Vector3(x, -0.235f, z), new Vector3(size, 0.016f, size * 0.83f), reeds);
                if (i % 3 == 0)
                    Ball(_root, "Lily blossom", new Vector3(x + 0.05f, -0.20f, z), new Vector3(0.14f, 0.10f, 0.13f), _art.Paint("#E4A1AA"));
            }
            for (int side = -1; side <= 1; side += 2)
            {
                Box(_root, "Terra-cotta garden wall", new Vector3(5.97f * side, 0.22f, 0f), new Vector3(0.18f, 0.54f, 6.46f), clay);
                for (int i = 0; i < 4; i++)
                    Lantern(new Vector3(6.05f * side, 0f, -2.58f + i * 1.72f), lacquer, gold);
                GardenTree(new Vector3(6.61f * side, -0.32f, 3.15f), clay, reeds);
            }
            BistroSeating(new Vector3(6.61f, -0.45f, -0.71f), lacquer, gold);
        }

        public void BuildBalloon(Rect[] slabs, Light key, Light fill)
        {
            if (slabs == null || slabs.Length < 3) return;
            Lighting(key, fill, "#FFECC3", "#C8E8FF", "#6A7D9B", "#8FB9DF", 1.55f);
            Material cobalt = _art.Paint("#46637D");
            Material sand = _art.Paint("#D7AB78");
            Material spruce = _art.Paint("#7D5347");
            Material ochre = _art.Paint("#F0C288");
            Material copper = _art.Paint("#9D523E");
            Material navy = _art.Paint("#3B5069");
            Material brass = _art.Paint("#C99151");
            Material sail = _art.Paint("#CA674E");
            Material cloud = _art.Paint("#C6DCEB");
            Box(_root, "Open sky", new Vector3(0f, -5.0f, 0f), new Vector3(90f, 0.10f, 80f), _art.Paint("#7CA9D1", 0.12f));

            Planks(_root, slabs[0], spruce, sand, true, "plank");
            Planks(_root, slabs[1], copper, ochre, true, "plank");
            Planks(_root, slabs[2], navy, sand, false, "painted", true);
            foreach (Rect deck in new[] { slabs[0], slabs[1] })
            {
                Vector2 c = deck.center;
                StageWorkshop.Spawn(StageWorkshop.Load("RivetedGondola"), _root, new Vector3(c.x, -0.13f, c.y),
                    new Vector3(deck.width * 1.04f, 0.87f, deck.height * 1.07f));
                Rim(deck, spruce, ochre);
                for (float x = deck.xMin + 0.35f; x <= deck.xMax - 0.20f; x += 0.92f)
                {
                    Cylinder(_root, "Brass air port", new Vector3(x, -0.27f, deck.yMin - 0.024f), new Vector3(0.22f, 0.034f, 0.22f), brass)
                        .transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                }
            }

            for (int i = 0; i < 4; i++)
            {
                float x = i % 2 == 0 ? slabs[0].xMin - 0.14f : slabs[0].xMax + 0.14f;
                float z = i < 2 ? slabs[0].yMin + 0.27f : slabs[0].yMax - 0.21f;
                var anchor = new Vector3(x, 0f, z);
                Cylinder(_root, "Flight mooring", anchor + Vector3.up * 0.22f, new Vector3(0.16f, 0.25f, 0.16f), cobalt);
                _art.Rod(_root, "Flight rope", anchor + Vector3.up * 0.44f,
                    new Vector3(x * 0.92f, 1.8f, Mathf.Lerp(z, 3.64f, 0.17f)), 0.022f, spruce);
            }
            _art.Rod(_root, "Signal mast", new Vector3(5.78f, 0f, 3.04f), new Vector3(5.78f, 2.4f, 3.04f), 0.085f, spruce);
            _windsock = new GameObject("Windsock hinge").transform;
            _windsock.SetParent(_root, false);
            _windsock.localPosition = new Vector3(5.78f, 2.36f, 3.04f);
            Box(_windsock, "Red signal panel", new Vector3(0.44f, -0.13f, 0f), new Vector3(0.84f, 0.30f, 0.04f), sail);
            Box(_windsock, "Cream signal panel", new Vector3(0.42f, -0.25f, 0f), new Vector3(0.8f, 0.04f, 0.042f), ochre);
            _clouds = new Transform[7];
            for (int i = 0; i < _clouds.Length; i++)
            {
                Transform puff = new GameObject("Distant cloud bank").transform;
                puff.SetParent(_root, false);
                puff.localPosition = new Vector3(-13f + i * 4.3f, -2.06f + 0.32f * Mathf.Sin(i), 4.15f + Mathf.Cos(i * 2.1f) * 1.45f);
                for (int j = 0; j < 3; j++)
                    Ball(puff, "Cloud lobe", new Vector3(j * 0.73f - 0.72f, j % 2 * 0.31f, 0f),
                        new Vector3(2.42f - j * 0.16f, 0.96f + 0.21f * j, 1.54f), cloud);
                _clouds[i] = puff;
            }
            BistroSeating(new Vector3(-6.33f, 0f, 1.01f), spruce, ochre);
        }

        public void BuildMine(Rect[] platforms, Transform trolley, Vector2 half, Light key, Light fill)
        {
            if (platforms == null || platforms.Length < 3) return;
            Lighting(key, fill, "#FFD799", "#A9AEC7", "#643F3A", "#47323E", 1.33f);
            Material ore = _art.Paint("#3C3345");
            Material graphite = _art.Paint("#292B3B");
            Material wood = _art.Paint("#84594B");
            Material copper = _art.Paint("#BD845C");
            Material iron = _art.Paint("#737B86", 0f, 0.45f);
            Material honey = _art.Paint("#FFCC7D", 0.38f);
            Material crystal = _art.Paint("#7CA8AC", 0.25f, 0.55f);
            BoxTex(_root, "Quarry bedrock", new Vector3(0f, -1.65f, 0f), new Vector3(34f, 0.25f, 23f), graphite, "slate");
            var quarry = new[] { _art.Paint("#6E6174"), _art.Paint("#89757E"), _art.Paint("#5D576A"), _art.Paint("#77667A") };
            Tiles(_root, platforms[0], ore, quarry, 0.89f);
            Tiles(_root, platforms[1], ore, quarry, 0.89f);
            Rect bridge = Rect.MinMaxRect(platforms[0].xMax, platforms[2].yMin, platforms[1].xMin, platforms[2].yMax);
            Planks(_root, bridge, wood, copper, false, "painted", true);
            Box(_root, "Catwalk back beam", new Vector3(0f, 0.12f, bridge.yMax), new Vector3(bridge.width, 0.25f, 0.10f), wood);

            // Use the same steel rail and sleeper primitives as the existing crystal-mine carts.
            // Rail spacing follows the enlarged platform deck's wheel offset (MineCartHalf.y * 0.70).
            float trackZ = World5DeckCourses.MineCartWest.y;
            foreach (float z in new[] { trackZ - 0.94f, trackZ + 0.94f })
                Oc2RigMath.CreateSlab(_root, "Ore rail", new Vector3(0.03f, -0.33f, z), new Vector3(5.28f, 0.06f, 0.11f), iron);
            for (float x = -2.57f; x <= 2.60f; x += 0.42f)
                Oc2RigMath.CreateSlab(_root, "Ore rail sleeper", new Vector3(x, -0.395f, trackZ), new Vector3(0.17f, 0.11f, 2.15f), wood);
            DeckRaft(trolley, half, copper, iron, honey, true);

            var escarpment = StageWorkshop.Load("QuarryEscarpment");
            for (int i = 0; i < 12; i++)
            {
                float x = -6.5f + i * 1.17f;
                float height = 1.34f + 0.56f * Mathf.Cos(i * 1.9f);
                var basePoint = new Vector3(x, -0.67f, 4.03f + 0.16f * Mathf.Cos(i));
                StageWorkshop.Spawn(escarpment, _root, basePoint, new Vector3(1.41f, height * 1.2f, 1.47f),
                    (i % 2 == 0 ? 158f : -12f) + i % 3 * 12f,
                    i % 2 == 0 ? Oc2Palette.Hex("#A69AAC") : Oc2Palette.Hex("#B6A6AB"));
                if (i % 2 == 0)
                {
                    var obelisk = Cylinder(_root, "Veined ore shard", new Vector3(x, 0.16f, 3.66f),
                        new Vector3(0.20f, 0.44f + 0.07f * (i % 5), 0.20f), crystal);
                    obelisk.transform.localRotation = Quaternion.Euler(12f, 0f, 19f);
                    Lantern(new Vector3(x + 0.36f, 0.03f, 3.53f), graphite, honey);
                }
            }
            for (int side = -1; side <= 1; side += 2)
            {
                Box(_root, "Timber cliff brace", new Vector3(5.93f * side, 0.48f, 2.82f),
                    new Vector3(0.28f, 0.95f, 0.32f), wood);
                Box(_root, "Timber tied beam", new Vector3(5.93f * side, 0.83f, 2.50f),
                    new Vector3(0.31f, 0.22f, 1.27f), copper);
            }
            BistroSeating(new Vector3(6.63f, -0.05f, 0.77f), wood, honey);
            BistroSeating(new Vector3(6.63f, -0.05f, -1.85f), wood, honey);
            BistroSeating(new Vector3(6.63f, -0.05f, 3.00f), wood, honey);
        }

        public void Animate(float time)
        {
            if (_water != null) _water.SetTextureOffset("_BaseMap", new Vector2(time * 0.021f, time * 0.012f));
            if (_windsock != null)
                _windsock.localRotation = Quaternion.Euler(0f, 26f + 18f * Mathf.Sin(time * 1.2f), -10f);
            if (_clouds == null) return;
            for (int i = 0; i < _clouds.Length; i++)
            {
                Vector3 p = _clouds[i].localPosition;
                p.x = -15.3f + Mathf.Repeat(2.3f + i * 4.3f + time * (0.14f + (i % 3) * 0.039f), 31f);
                _clouds[i].localPosition = p;
            }
        }

        private int _deckDinerIndex;

        private void BistroSeating(Vector3 p, Material wood, Material trim)
        {
            Box(_root, "Dining nook plinth", p + new Vector3(0f, -0.11f, 0f), new Vector3(1.45f, 0.22f, 1.95f), wood);
            Cylinder(_root, "Table pedestal", p + new Vector3(0f, 0.28f, -0.28f), new Vector3(0.24f, 0.28f, 0.24f), wood);
            Cylinder(_root, "Table top", p + new Vector3(0f, 0.57f, -0.28f), new Vector3(0.86f, 0.048f, 0.86f), trim);
            if (_catalog == null || _catalog.bistroStoolFbx == null) return;
            Vector3 seatPos = p + new Vector3(0f, 0f, 0.44f);
            var stool = Object.Instantiate(_catalog.bistroStoolFbx, _root);
            stool.name = "BistroStool";
            stool.transform.SetLocalPositionAndRotation(seatPos, Quaternion.Euler(0f, 180f, 0f));
            stool.transform.localScale = Vector3.one * 0.88f;
            Oc2RigMath.StripCollidersAndEnsureUrp(stool, _catalog.counterTimberMat);

            int idx = _deckDinerIndex++;
            GameObject guestPrefab = (idx % 3) switch
            {
                0 => _catalog.seatedCaramelVisitorFbx,
                1 => _catalog.bistroGrannyDinerFbx ?? _catalog.seatedCaramelVisitorFbx,
                _ => _catalog.skyAviatorDinerFbx ?? _catalog.seatedCaramelVisitorFbx,
            };
            if (guestPrefab != null)
            {
                var diner = Object.Instantiate(guestPrefab, _root);
                diner.name = $"DeckSeatedDiner_{idx}";
                diner.transform.SetLocalPositionAndRotation(seatPos + new Vector3(0f, 0.01f, 0f), Quaternion.Euler(0f, 180f, 0f));
                diner.transform.localScale = Vector3.one * 0.90f;
                Oc2RigMath.StripCollidersAndEnsureUrp(diner, _catalog.crispPlateMat);
                Oc2DinerLifeController.Attach(diner, _catalog.dinerAnimatorController, idx * 0.31f);
            }
        }

        private void GardenTree(Vector3 p, Material bark, Material leaves)
        {
            if (StageWorkshop.Spawn(StageWorkshop.Load("OrchardTree"), _root, p,
                Vector3.one * 1.08f, p.x < 0f ? 24f : -43f) != null) return;
            Cylinder(_root, "Garden tree trunk", p + Vector3.up * 0.58f, new Vector3(0.22f, 0.64f, 0.22f), bark);
            Ball(_root, "Garden tree crown", p + Vector3.up * 1.45f, new Vector3(1.44f, 1.21f, 1.38f), leaves);
            Ball(_root, "Garden tree blossom", p + new Vector3(0.29f, 1.6f, -0.22f), new Vector3(0.86f, 0.77f, 0.93f), _art.Paint("#B78C9E"));
        }

        private void Lantern(Vector3 p, Material frame, Material glow)
        {
            Box(_root, "Lantern post", p + Vector3.up * 0.30f, new Vector3(0.12f, 0.6f, 0.12f), frame);
            Box(_root, "Lantern glass", p + Vector3.up * 0.66f, new Vector3(0.23f, 0.21f, 0.23f), glow);
            Box(_root, "Lantern cap", p + Vector3.up * 0.80f, new Vector3(0.31f, 0.08f, 0.31f), frame);
        }

        private void Rim(Rect deck, Material frame, Material edges)
        {
            foreach (float z in new[] { deck.yMin, deck.yMax })
            {
                Box(_root, "Gunwale", new Vector3(deck.center.x, 0.02f, z), new Vector3(deck.width, 0.18f, 0.13f), frame);
                Box(_root, "Gunwale trim", new Vector3(deck.center.x, 0.13f, z), new Vector3(deck.width, 0.05f, 0.11f), edges);
            }
        }

        private void DeckRaft(Transform root, Vector2 half, Material board, Material bed, Material metal, bool rails)
        {
            Rect area = Rect.MinMaxRect(-half.x, -half.y, half.x, half.y);
            Planks(root, area, bed, board, true, "plank");
            foreach (int side in new[] { -1, 1 })
            {
                foreach (float z in new[] { -half.y * 0.70f, half.y * 0.70f })
                {
                    var wheel = Cylinder(root, rails ? "Steel trolley wheel" : "Copper raft float cap",
                        new Vector3(half.x * 0.91f * side, -0.19f, z), new Vector3(0.29f, 0.11f, 0.29f), metal);
                    wheel.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                }
                if (!rails)
                    _art.Rod(root, "Round raft float", new Vector3(half.x * 0.84f * side, -0.22f, -half.y),
                        new Vector3(half.x * 0.84f * side, -0.22f, half.y), 0.30f, bed);
            }
            foreach (float z in new[] { -half.y + 0.055f, half.y - 0.055f })
                Box(root, "Shuttle deck cap", new Vector3(0f, 0.02f, z), new Vector3(half.x * 2f, 0.05f, 0.11f), metal);
        }

        private void Tiles(Transform parent, Rect section, Material bed, Material[] tile, float size)
        {
            Box(parent, "Stone footing", new Vector3(section.center.x, -0.20f, section.center.y),
                new Vector3(section.width, 0.31f, section.height), bed);
            int columns = Mathf.CeilToInt(section.width / size);
            int rows = Mathf.CeilToInt(section.height / size);
            float wx = section.width / columns;
            float wz = section.height / rows;
            for (int x = 0; x < columns; x++)
            for (int z = 0; z < rows; z++)
                BoxTex(parent, "Paving tile", new Vector3(section.xMin + (x + 0.5f) * wx, -0.019f, section.yMin + (z + 0.5f) * wz),
                    new Vector3(wx - 0.023f, 0.038f, wz - 0.023f), tile[(x * 7 + z * 5 + x * z) % tile.Length], "slate",
                    texOffset: new Vector2(((x * 7 + z * 13) % 5) * 0.19f, ((x * 11 + z * 3) % 5) * 0.23f));
        }

        private void Planks(Transform parent, Rect section, Material baseMaterial, Material plank, bool alongZ,
            string plankKey = null, bool plankRotate90 = false)
        {
            Box(parent, "Deck substrate", new Vector3(section.center.x, -0.11f, section.center.y),
                new Vector3(section.width, 0.22f, section.height), baseMaterial);
            int count = Mathf.CeilToInt((alongZ ? section.width : section.height) / 0.25f);
            float w = (alongZ ? section.width : section.height) / count;
            for (int i = 0; i < count; i++)
            {
                float x = alongZ ? section.xMin + (i + 0.5f) * w : section.center.x;
                float z = alongZ ? section.center.y : section.yMin + (i + 0.5f) * w;
                var size = new Vector3(alongZ ? w - 0.018f : section.width, 0.033f, alongZ ? section.height : w - 0.018f);
                if (plankKey != null)
                    BoxTex(parent, "Wood plank", new Vector3(x, 0.002f, z), size, plank, plankKey, plankRotate90);
                else
                    Box(parent, "Wood plank", new Vector3(x, 0.002f, z), size, plank);
            }
        }

        private void Box(Transform parent, string name, Vector3 p, Vector3 scale, Material material) =>
            _art.Shape(parent, name, PrimitiveType.Cube, p, scale, material);

        // Residual cleanup 2: textured variant of Box — builds the part
        // with its flat material first, then routes large flat deck
        // surfaces through the shared keyed textures (the flat material
        // stays as fallback when the key is unavailable). Only this deck
        // art is routed; the shared World3WaterArt base also used by the
        // World 3 water stages and their rigs keeps its flat path, so
        // World 3 is untouched by construction.
        private void BoxTex(Transform parent, string name, Vector3 p, Vector3 scale, Material material,
            string key, bool rotate90 = false, Vector2 texOffset = default)
        {
            var go = _art.Shape(parent, name, PrimitiveType.Cube, p, scale, material);
            if (go == null) return;
            var renderer = go.GetComponent<Renderer>();
            if (renderer != null)
                Oc2SurfaceMats.TryApplyKey(renderer, key, scale, material.GetColor("_BaseColor"),
                    false, texOffset, rotate90);
        }

        private GameObject Cylinder(Transform parent, string name, Vector3 p, Vector3 scale, Material material) =>
            _art.Shape(parent, name, PrimitiveType.Cylinder, p, scale, material);

        private void Ball(Transform parent, string name, Vector3 p, Vector3 scale, Material material) =>
            _art.Shape(parent, name, PrimitiveType.Sphere, p, scale, material);

        private static void Lighting(Light key, Light fill, string sun, string sky, string bounce, string haze, float intensity)
        {
            RenderSettings.ambientSkyColor = Oc2Palette.Hex(sky);
            RenderSettings.ambientEquatorColor = Color.Lerp(Oc2Palette.Hex(sky), Oc2Palette.Hex(bounce), 0.32f);
            RenderSettings.ambientGroundColor = Oc2Palette.Hex(bounce);
            RenderSettings.fogColor = Oc2Palette.Hex(haze);
            RenderSettings.fogStartDistance = 18f;
            RenderSettings.fogEndDistance = 48f;
            if (key != null)
            {
                key.color = Oc2Palette.Hex(sun);
                key.intensity = intensity;
                key.transform.rotation = Quaternion.Euler(50f, -34f, 0f);
            }
            if (fill != null)
            {
                fill.color = Oc2Palette.Hex(sky);
                fill.intensity = 0.62f;
                fill.transform.rotation = Quaternion.Euler(43f, 150f, 0f);
            }
        }

        public void Dispose() => _art.Dispose();
    }
}
