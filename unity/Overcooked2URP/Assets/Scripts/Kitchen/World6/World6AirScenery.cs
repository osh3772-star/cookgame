using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    internal sealed class World6AirScenery : MonoBehaviour
    {
        private World3WaterArt _art;
        private readonly List<(Transform node, float x)> _clouds = new();
        private readonly List<Transform> _flags = new();
        private readonly List<Transform> _fans = new();
        private readonly GameObject[] _warningLights = new GameObject[2];

        internal void Build(Rect[] floors, bool airship, Oc2AssetCatalog catalog, Light key, Light fill)
        {
            _art = new World3WaterArt();
            LightScene(key, fill, airship);
            BuildSky(airship);
            if (airship)
                BuildAirship(floors);
            else
                BuildDiner(floors, catalog);
        }

        private void BuildSky(bool airship)
        {
            Color ground = Oc2Palette.Hex(airship ? "#728DBE" : "#6BA5CB");
            Box(transform, "Distant atmosphere", new Vector3(0, -4.6f, 2.8f),
                new Vector3(110f, 0.12f, 83f), Resources.Load<Material>("HighClouds") ?? _art.Paint(airship ? "#728DBE" : "#6BA5CB", 0.13f))
                .GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;

            var mist = _art.Paint(airship ? "#F2DCCA" : "#DAEDF6", 0.16f);
            var mistShade = _art.Paint(airship ? "#BEC6E5" : "#B8D8EB", 0.12f);
            var random = new System.Random(airship ? 61 : 64);
            for (int i = 0; i < 11; i++)
            {
                float x = -22f + i * 4.2f;
                var bank = Pivot(transform, "Cloud bank", new Vector3(x, -3.38f, i % 2 == 0 ? 5.0f : -1.9f));
                _clouds.Add((bank, x));
                for (int lobe = 0; lobe < 4; lobe++)
                {
                    var cloud = _art.Shape(bank, "Cloud lobe", PrimitiveType.Sphere,
                        new Vector3(lobe * 0.73f, (float)random.NextDouble() * 0.18f, (float)random.NextDouble() * 0.67f),
                        new Vector3(1.9f + (float)random.NextDouble() * 1.02f, 0.55f + lobe * 0.067f, 1.8f + (float)random.NextDouble()),
                        lobe == 0 ? mistShade : mist);
                    cloud.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
                }
            }
            RenderSettings.ambientGroundColor = ground * 0.53f;
        }

        private void BuildAirship(Rect[] floors)
        {
            if (floors == null || floors.Length < 3) return;
            var walnut = _art.Paint("#623D47");
            var copper = _art.Paint("#B86155", smoothness: 0.32f);
            var binding = _art.Paint("#F1AD70", smoothness: 0.28f);
            Material[] planks = { _art.Paint("#BB856C"), _art.Paint("#C89477"), _art.Paint("#D5A480") };
            var bridge = floors[0];
            TimberDeck(bridge, walnut, copper, planks);
            TimberDeck(Rect.MinMaxRect(floors[1].xMin, floors[1].yMin, floors[1].xMax, bridge.yMin),
                walnut, binding, planks);
            TimberDeck(Rect.MinMaxRect(floors[2].xMin, bridge.yMax, floors[2].xMax, floors[2].yMax),
                walnut, binding, planks);

            if (floors.Length > 4)
            {
                // West oven annex deck plus the conveyor strip that joins it to the bridge.
                var annex = floors[3];
                TimberDeck(annex, walnut, copper, planks);
                RailedLine(new Vector3(annex.xMin, 0.03f, annex.yMin), new Vector3(annex.xMin, 0.03f, annex.yMax), walnut, binding, 5);
                RailedLine(new Vector3(annex.xMin, 0.03f, annex.yMax), new Vector3(annex.xMax, 0.03f, annex.yMax), walnut, binding, 4);
                RailedLine(new Vector3(annex.xMin, 0.03f, annex.yMin), new Vector3(annex.xMax, 0.03f, annex.yMin), walnut, binding, 4);
                BuildConveyorStrip(floors[4]);
            }

            StageWorkshop.Spawn(StageWorkshop.Load("RivetedGondola"), transform,
                new Vector3(-0.32f, -0.22f, 0.04f), new Vector3(13.30f, 1.36f, 5.05f));

            RailedLine(new Vector3(bridge.xMin, 0.03f, bridge.yMin), new Vector3(bridge.xMin, 0.03f, bridge.yMax), walnut, binding, 6);
            RailedLine(new Vector3(bridge.xMax, 0.03f, bridge.yMin), new Vector3(bridge.xMax, 0.03f, bridge.yMax), walnut, binding, 6);
            RailedLine(new Vector3(bridge.xMin, 0.03f, bridge.yMax), new Vector3(-2.04f, 0.03f, bridge.yMax), walnut, binding, 5);
            RailedLine(new Vector3(2.78f, 0.03f, bridge.yMax), new Vector3(bridge.xMax, 0.03f, bridge.yMax), walnut, binding, 5);
            RailedLine(new Vector3(floors[1].xMin, 0.03f, floors[1].yMin), new Vector3(floors[1].xMax, 0.03f, floors[1].yMin), walnut, binding, 7);
            RailedLine(new Vector3(floors[2].xMin, 0.03f, floors[2].yMax), new Vector3(floors[2].xMax, 0.03f, floors[2].yMax), walnut, binding, 7);

            for (int side = -1; side <= 1; side += 2)
            {
                var mount = new Vector3(side * 6.04f, -0.52f, 0.29f);
                Box(transform, "Screw mount", mount - new Vector3(side * 0.17f, 0, 0),
                    new Vector3(0.84f, 0.45f, 0.58f), walnut);
                WindScrew(mount, copper, binding, side);
                Flag(new Vector3(side * 5.34f, 0.12f, -2.08f), walnut, _art.Paint(side < 0 ? "#7A517C" : "#D77C69"), side);
            }

            Balloon(new Vector3(-4.58f, 2.26f, 4.36f), new Vector3(5.1f, 2.61f, 2.76f),
                _art.Paint("#915479"), binding, new Vector3(-4.23f, 0.31f, 2.59f));
            Balloon(new Vector3(4.76f, 2.53f, 4.64f), new Vector3(4.4f, 2.89f, 2.92f),
                _art.Paint("#586DB1"), binding, new Vector3(3.96f, 0.29f, 2.59f));
        }

        private void BuildConveyorStrip(Rect strip)
        {
            var rubber = _art.Paint("#2D2D42", 0f, 0.38f);
            var border = _art.Paint("#537780");
            var brass = _art.Paint("#F2BC7B", 0.44f);
            Box(transform, "Conveyor frame", new Vector3(strip.center.x, 0.010f, strip.center.y),
                new Vector3(strip.width + 0.10f, 0.027f, strip.height + 0.10f), border);
            Box(transform, "Conveyor rubber", new Vector3(strip.center.x, 0.028f, strip.center.y),
                new Vector3(strip.width - 0.08f, 0.013f, strip.height), rubber);
            int markers = Mathf.Max(2, Mathf.RoundToInt(strip.height / 0.62f));
            for (int i = 0; i < markers; i++)
            {
                float z = Mathf.Lerp(strip.yMin + 0.28f, strip.yMax - 0.28f, i / (float)(markers - 1));
                Box(transform, "Conveyor direction stripe", new Vector3(strip.center.x, 0.045f, z),
                    new Vector3(strip.width - 0.30f, 0.015f, 0.10f), brass);
            }
        }

        private void BuildDiner(Rect[] floors, Oc2AssetCatalog catalog)
        {
            if (floors == null || floors.Length < 3) return;
            var deep = _art.Paint("#37596B");
            var lapis = _art.Paint("#437C8B", smoothness: 0.36f);
            var gold = _art.Paint("#E4AE69", smoothness: 0.36f);
            Material[] boards = { _art.Paint("#D5A46B"), _art.Paint("#EAC183"), _art.Paint("#C99767") };
            var main = floors[0];
            var annex = floors[1];
            TimberDeck(main, deep, lapis, boards);
            TimberDeck(annex, deep, lapis, boards);
            TimberDeck(Rect.MinMaxRect(main.xMax, floors[2].yMin, annex.xMin, floors[2].yMax), deep, gold, boards);

            RailedLine(new Vector3(main.xMin, 0.03f, main.yMin), new Vector3(main.xMin, 0.03f, main.yMax), deep, gold, 7);
            RailedLine(new Vector3(main.xMin, 0.03f, main.yMax), new Vector3(main.xMax, 0.03f, main.yMax), deep, gold, 11);
            RailedLine(new Vector3(main.xMin, 0.03f, main.yMin), new Vector3(main.xMax, 0.03f, main.yMin), deep, gold, 10);
            RailedLine(new Vector3(main.xMax, 0.03f, -0.06f), new Vector3(main.xMax, 0.03f, main.yMax), deep, gold, 5);
            RailedLine(new Vector3(annex.xMax, 0.03f, annex.yMin), new Vector3(annex.xMax, 0.03f, annex.yMax), deep, gold, 5);
            RailedLine(new Vector3(annex.xMin, 0.03f, annex.yMin), new Vector3(annex.xMax, 0.03f, annex.yMin), deep, gold, 4);

            var dinerA = new Vector3(-4.93f, -0.57f, 4.63f);
            var dinerB = new Vector3(-1.29f, -0.81f, 4.95f);
            var dinerC = new Vector3(4.68f, -0.59f, 3.91f);
            Basket(dinerA, deep, gold, _art.Paint("#B96F5F"), catalog);
            Basket(dinerB, lapis, gold, _art.Paint("#786B99"), catalog);
            Basket(dinerC, deep, gold, _art.Paint("#628F75"), catalog);
            Balloon(dinerA + new Vector3(-0.29f, 2.04f, 0.83f), new Vector3(2.91f, 2.33f, 2.0f),
                _art.Paint("#D17F69"), gold, dinerA + Vector3.up * 0.48f);
            Balloon(dinerB + new Vector3(0, 2.46f, 1.10f), new Vector3(2.96f, 2.46f, 2.08f),
                _art.Paint("#6FA9AC"), gold, dinerB + Vector3.up * 0.48f);
            Balloon(dinerC + new Vector3(0.29f, 2.19f, 0.82f), new Vector3(3.18f, 2.43f, 2.21f),
                _art.Paint("#7594BF"), gold, dinerC + Vector3.up * 0.48f);

            for (int i = 0; i < 4; i++)
            {
                float x = -4.38f + i * 2.02f;
                Flag(new Vector3(x, 0.04f, 2.97f), deep, _art.Paint(i % 2 == 0 ? "#B36759" : "#557E93"), 1);
            }
        }

        private void TimberDeck(Rect r, Material hull, Material border, Material[] boards)
        {
            var center = new Vector3(r.center.x, -0.24f, r.center.y);
            Box(transform, "Hull shell", center, new Vector3(r.width, 0.38f, r.height), hull);
            Box(transform, "Riveted hull rim", center + Vector3.up * 0.21f,
                new Vector3(r.width + 0.06f, 0.053f, r.height + 0.06f), border);
            int across = Mathf.Max(1, Mathf.CeilToInt(r.width / 0.34f));
            int acrossLength = Mathf.Max(1, Mathf.CeilToInt(r.height / 1.33f));
            float width = r.width / across;
            float depth = r.height / acrossLength;
            for (int i = 0; i < across; i++)
            for (int j = 0; j < acrossLength; j++)
            {
                var boardMat = boards[(i * 5 + j * 7) % boards.Length];
                var plankSize = new Vector3(width - 0.018f, 0.031f, depth - 0.016f);
                var plankGo = Box(transform, "Sealed deck plank", new Vector3(r.xMin + (i + 0.5f) * width, -0.013f, r.yMin + (j + 0.5f) * depth),
                    plankSize, boardMat);
                // Plank-rotation unit: cube tops map texture U to world
                // Z (measured), so the plank grain (along U) runs along
                // the boards' long axis unrotated. The neutral "painted"
                // bake is used rather than the BeachDeck color texture:
                // the color texture's bright faces clip to white under
                // the sky stages' light with these light board tints
                // (measured in before/after captures).
                var plankRenderer = plankGo.GetComponent<Renderer>();
                if (plankRenderer != null)
                    Oc2SurfaceMats.TryApplyKey(plankRenderer, "plank", plankSize, boardMat.GetColor("_BaseColor"), false,
                        new Vector2((i * 0.37f + j * 0.13f) % 1f, (j * 0.61f + i * 0.07f) % 1f));
            }
        }

        private void RailedLine(Vector3 from, Vector3 to, Material posts, Material cord, int count)
        {
            _art.Rod(transform, "Guard rope", from + Vector3.up * 0.29f, to + Vector3.up * 0.29f, 0.040f, cord);
            for (int i = 0; i < count; i++)
            {
                Vector3 p = Vector3.Lerp(from, to, i / (float)(count - 1));
                Box(transform, "Rail post", p + Vector3.up * 0.15f, new Vector3(0.13f, 0.30f, 0.13f), posts);
            }
        }

        private void WindScrew(Vector3 center, Material copper, Material brass, int side)
        {
            var fan = Pivot(transform, "Wind screw", center);
            _fans.Add(fan);
            var hub = _art.Shape(fan, "Screw hub", PrimitiveType.Cylinder, Vector3.zero,
                new Vector3(0.39f, 0.20f, 0.39f), brass);
            hub.transform.localRotation = Quaternion.Euler(0, 0, 90f);
            for (int blade = 0; blade < 3; blade++)
            {
                var arm = Pivot(fan, "Blade arm", Vector3.zero);
                arm.localRotation = Quaternion.Euler(blade * 120f, 0f, 0f);
                Box(arm, "Tapered copper vane", new Vector3(0.06f * side, 0.45f, 0.06f),
                    new Vector3(0.11f, 0.66f, 0.31f), copper).transform.localRotation = Quaternion.Euler(19f, 0f, 0f);
            }
        }

        private void Flag(Vector3 position, Material pole, Material textile, int side)
        {
            _art.Rod(transform, "Pennant mast", position, position + Vector3.up * 0.84f, 0.040f, pole);
            var cloth = Pivot(transform, "Pennant", position + Vector3.up * 0.79f);
            Box(cloth, "Dart sail", new Vector3(0.20f * side, -0.10f, 0f),
                new Vector3(0.40f, 0.26f, 0.037f), textile);
            Box(cloth, "Pennant taper", new Vector3(0.43f * side, -0.04f, 0f),
                new Vector3(0.24f, 0.14f, 0.036f), textile).transform.localRotation = Quaternion.Euler(0f, 0f, 15f * side);
            _flags.Add(cloth);
        }

        private void Balloon(Vector3 p, Vector3 size, Material shell, Material band, Vector3 mooring)
        {
            Color fabric = shell.GetColor("_BaseColor");
            var model = StageWorkshop.Load(fabric.b > fabric.r ? "IndigoEnvelope" : "CrimsonEnvelope");
            var aerostat = StageWorkshop.Spawn(model, transform, p, size)
                ?? _art.Shape(transform, "Gas envelope", PrimitiveType.Sphere, p, size, shell);
            aerostat.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            _art.Shape(transform, "Belly hoop", PrimitiveType.Cylinder, p + Vector3.down * size.y * 0.22f,
                new Vector3(size.x * 0.902f, 0.036f, size.z * 0.902f), band)
                .GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            for (int i = 0; i < 4; i++)
            {
                Vector3 anchor = p + new Vector3((i < 2 ? -1 : 1) * size.x * 0.28f, -size.y * 0.39f,
                    (i % 2 == 0 ? -1 : 1) * size.z * 0.18f);
                Vector3 dock = mooring + new Vector3(i < 2 ? -0.59f : 0.59f, 0, i % 2 == 0 ? -0.51f : 0.51f);
                _art.Rod(transform, "Balloon suspension cable", anchor, dock, 0.025f, band);
            }
        }

        private int _balloonSeatCounter;

        private void Basket(Vector3 origin, Material wood, Material gold, Material drape, Oc2AssetCatalog catalog)
        {
            var basket = Pivot(transform, "Suspended dining basket", origin);
            Box(basket, "Basket hull", new Vector3(0, -0.24f, 0), new Vector3(2.52f, 0.45f, 1.55f), wood);
            Box(basket, "Basket floor", new Vector3(0, 0.002f, 0), new Vector3(2.45f, 0.07f, 1.48f), gold);
            for (int i = 0; i < 2; i++)
            {
                float z = i == 0 ? -0.76f : 0.76f;
                Box(basket, "Basket lip", new Vector3(0, 0.19f, z), new Vector3(2.55f, 0.30f, 0.10f), wood);
                for (int p = 0; p < 8; p++)
                {
                    Box(basket, "Basket stitch", new Vector3(-1.12f + p * 0.32f, 0.21f, z * 1.02f),
                        new Vector3(0.047f, 0.28f, 0.099f), gold);
                }
            }
            Box(basket, "Table leg", new Vector3(0, 0.22f, 0), new Vector3(0.12f, 0.40f, 0.12f), wood);
            Box(basket, "Table cloth", new Vector3(0, 0.43f, 0), new Vector3(0.77f, 0.09f, 0.57f), drape);
            _art.Shape(basket, "Dining plate", PrimitiveType.Cylinder, new Vector3(0.12f, 0.485f, 0),
                new Vector3(0.23f, 0.014f, 0.23f), _art.Paint("#FFF1D6"));
            for (int side = -1; side <= 1; side += 2)
            {
                var at = new Vector3(side * 0.68f, 0.041f, 0.03f);
                if (catalog != null && catalog.bistroStoolFbx != null)
                {
                    var stool = Instantiate(catalog.bistroStoolFbx, basket);
                    stool.name = "Bistro stool";
                    stool.transform.localPosition = at;
                    stool.transform.localScale = Vector3.one * 0.85f;
                    Oc2RigMath.StripCollidersAndEnsureUrp(stool, catalog.counterTimberMat);
                }
                else
                {
                    _art.Shape(basket, "Basket seat", PrimitiveType.Cylinder, at + Vector3.up * 0.15f,
                        new Vector3(0.31f, 0.16f, 0.31f), wood);
                }

                int seatIdx = _balloonSeatCounter++;
                GameObject guestPrefab = null;
                Material variantMat = null;
                if (catalog != null)
                {
                    switch (seatIdx % 5)
                    {
                        case 0: guestPrefab = catalog.bistroGrannyDinerFbx ?? catalog.seatedCaramelVisitorFbx; break;
                        case 1: guestPrefab = catalog.seatedCaramelVisitorFbx; break;
                        case 2: guestPrefab = catalog.skyAviatorDinerFbx ?? catalog.seatedCaramelVisitorFbx; break;
                        case 3: guestPrefab = catalog.seatedCaramelVisitorFbx; variantMat = catalog.dinerBistroBlueMat; break;
                        default: guestPrefab = catalog.seatedCaramelVisitorFbx; variantMat = catalog.dinerBistroSageMat; break;
                    }
                }

                if (guestPrefab != null)
                {
                    var guest = Instantiate(guestPrefab, basket);
                    guest.name = side < 0 ? "SkyBalloonDiner_L" : "SkyBalloonDiner_R";
                    guest.transform.SetLocalPositionAndRotation(at + new Vector3(0f, 0.01f, 0f), Quaternion.Euler(0f, side < 0 ? 90f : -90f, 0f));
                    guest.transform.localScale = Vector3.one * 0.94f;
                    Oc2RigMath.StripCollidersAndEnsureUrp(guest, catalog.crispPlateMat);
                    if (variantMat != null) Oc2DinerLifeController.ApplyBodyMaterialVariant(guest, variantMat);
                    Oc2DinerLifeController.Attach(guest, catalog.dinerAnimatorController, seatIdx * 0.21f);
                    continue;
                }

                var face = side < 0 ? _art.Paint("#D89B76") : _art.Paint("#945F65");
                _art.Shape(basket, "Guest jacket", PrimitiveType.Capsule, at + Vector3.up * 0.39f,
                    new Vector3(0.35f, 0.22f, 0.30f), side < 0 ? _art.Paint("#B96965") : _art.Paint("#597E99"));
                _art.Shape(basket, "Guest face", PrimitiveType.Sphere, at + Vector3.up * 0.71f,
                    new Vector3(0.34f, 0.32f, 0.33f), face);
                _art.Shape(basket, "Guest beret", PrimitiveType.Sphere, at + Vector3.up * 0.81f,
                    new Vector3(0.366f, 0.14f, 0.35f), drape);
                _art.Shape(basket, "Guest nose", PrimitiveType.Sphere, at + new Vector3(-0.16f * side, 0.70f, -0.01f),
                    new Vector3(0.087f, 0.078f, 0.078f), face);
            }
        }

        internal void BuildWarningLights(Vector3 one, Vector3 two)
        {
            Vector3[] positions = { one, two };
            for (int i = 0; i < positions.Length; i++)
            {
                Vector3 p = positions[i] + new Vector3(0.35f, 1.05f, 0.38f);
                Box(transform, "Burner warning casing", p, new Vector3(0.16f, 0.34f, 0.14f), _art.Paint("#784D51"));
                _warningLights[i] = _art.Shape(transform, "Burner warning beacon", PrimitiveType.Sphere, p + Vector3.up * 0.16f,
                    new Vector3(0.14f, 0.13f, 0.14f), _art.Paint("#FFA869", 1.2f));
                _warningLights[i].SetActive(false);
            }
        }

        /// <summary>
        /// Final QA step 4: the diner's ingredient crates ride a sliding deck
        /// (the cannon is gone). Draws the deck slab and planks under the deck
        /// pivot plus the static guide rails along its travel path.
        /// </summary>
        internal void BuildCrateDeck(Transform pivot, Vector2 half, Vector2 travelX, float centerZ)
        {
            var hull = _art.Paint("#604839");
            var trim = _art.Paint("#C58D56");
            var plank = _art.Paint("#BF966A");
            var rail = _art.Paint("#304A5E");
            Box(pivot, "Crate deck slab", new Vector3(0f, -0.16f, 0f),
                new Vector3(half.x * 2f, 0.24f, half.y * 2f), hull);
            int planks = Mathf.Max(3, Mathf.RoundToInt(half.x * 2f / 0.3f));
            for (int i = 0; i < planks; i++)
            {
                float x = -half.x + (i + 0.5f) * (half.x * 2f / planks);
                var crateSize = new Vector3(half.x * 2f / planks - 0.02f, 0.05f, half.y * 2f - 0.04f);
                var crateGo = Box(pivot, "Crate deck plank", new Vector3(x, -0.02f, 0f), crateSize, plank);
                var crateRenderer = crateGo.GetComponent<Renderer>();
                if (crateRenderer != null)
                    Oc2SurfaceMats.TryApplyKey(crateRenderer, "painted", crateSize, plank.GetColor("_BaseColor"), false,
                        new Vector2((i * 0.41f) % 1f, (i * 0.67f) % 1f));
            }
            foreach (float side in new[] { -1f, 1f })
                Box(pivot, "Crate deck rail", new Vector3(0f, 0.05f, side * (half.y - 0.05f)),
                    new Vector3(half.x * 2f, 0.12f, 0.09f), trim);
            float pathCenter = (travelX.x + travelX.y) * 0.5f;
            float pathLength = (travelX.y - travelX.x) + half.x * 2f;
            foreach (float side in new[] { -1f, 1f })
                Box(transform, "Deck guide rail", new Vector3(pathCenter, -0.06f, centerZ + side * (half.y + 0.10f)),
                    new Vector3(pathLength, 0.07f, 0.12f), rail);
        }

        internal void SetWarning(int index, bool visible)
        {
            if (_warningLights == null || index < 0 || index >= _warningLights.Length) return;
            var light = _warningLights[index];
            if (light == null) return;
            light.SetActive(visible);
        }

        internal void Animate(float elapsed)
        {
            for (int i = 0; i < _clouds.Count; i++)
            {
                (Transform cloud, float x) = _clouds[i];
                Vector3 p = cloud.localPosition;
                p.x = -25f + Mathf.Repeat(25f + x + elapsed * (0.15f + i * 0.018f), 52f);
                cloud.localPosition = p;
            }
            for (int i = 0; i < _flags.Count; i++)
                _flags[i].localRotation = Quaternion.Euler(5f, Mathf.Sin(elapsed * 2.2f + i) * 17f, 0f);
            for (int i = 0; i < _fans.Count; i++)
                _fans[i].localRotation = Quaternion.Euler((i % 2 == 0 ? 1f : -1f) * elapsed * 135f, 0f, 0f);
        }

        private static void LightScene(Light key, Light fill, bool airship)
        {
            var sky = Oc2Palette.Hex(airship ? "#E6CDE9" : "#BFDCEF");
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = sky;
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex(airship ? "#E3B3A0" : "#CEDCD9");
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = Oc2Palette.Hex(airship ? "#A197C6" : "#A7CDE5");
            RenderSettings.fogStartDistance = 25f;
            RenderSettings.fogEndDistance = 77f;
            if (key != null)
            {
                key.color = Oc2Palette.Hex(airship ? "#FFDFB3" : "#FFF0D1");
                key.intensity = 1.33f;
                key.transform.rotation = Quaternion.Euler(48f, -24f, 0f);
            }
            if (fill != null)
            {
                fill.color = sky;
                fill.intensity = 0.54f;
                fill.transform.rotation = Quaternion.Euler(37f, 156f, 0f);
            }
        }

        private GameObject Box(Transform parent, string name, Vector3 p, Vector3 scale, Material material) =>
            _art.Shape(parent, name, PrimitiveType.Cube, p, scale, material);

        private static Transform Pivot(Transform parent, string name, Vector3 position)
        {
            var pivot = new GameObject(name).transform;
            pivot.SetParent(parent, false);
            pivot.localPosition = position;
            return pivot;
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
