using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Constructs themed kitchen rooms across all World 1 themes (Castle, Bistro, SkyBalloon,
    /// WatersidePier, NightSushiMarket, ConveyorBistro, SkyGondola), flush North Walls,
    /// QC-fixed Meshy BistroStool seating with per-seat cushion tinting, floor conveyor strips,
    /// animated diners/lanterns/braziers, and Trilight + 3-point URP lighting.
    /// </summary>
    public sealed class KitchenCourseBuilder
    {
        private readonly Oc2AssetCatalog _catalog;
        private readonly List<Transform> _driftingClouds = new List<Transform>();
        private readonly List<(Transform tr, float baseY)> _bobbingProps = new List<(Transform, float)>();
        private readonly List<Transform> _windmillBlades = new List<Transform>();
        private readonly List<(Transform chevron, float minX, float maxX, float velX)> _beltChevrons =
            new List<(Transform, float, float, float)>();

        public KitchenCourseBuilder(Oc2AssetCatalog catalog)
        {
            _catalog = catalog;
        }

        public GameObject BuildEnvironment(KitchenCourseSpec course, Light keyLight, Light fillLight)
        {
            var root = new GameObject($"Environment_{course.theme}");
            _driftingClouds.Clear();
            _bobbingProps.Clear();
            _windmillBlades.Clear();
            _beltChevrons.Clear();

            ConfigureLightingAndAtmosphere(course.theme, keyLight, fillLight);

            switch (course.theme)
            {
                case KitchenTheme.Kevin:
                    KevinKitchenEnvironment.Build(root.transform, course, keyLight, fillLight);
                    break;
                case KitchenTheme.Beach:
                    BeachKitchenEnvironment.Build(root.transform, course, keyLight, fillLight, _catalog);
                    break;
                case KitchenTheme.WinterMarket:
                case KitchenTheme.WinterWonderland:
                    WinterEnvironment.Build(root.transform, course, keyLight, fillLight, _catalog);
                    break;
                case KitchenTheme.World5:
                case KitchenTheme.World6:
                    // These rig builders share their visual platform transforms with gameplay.
                    break;
                case KitchenTheme.Bistro:
                    BuildBistroEnvironment(root.transform, course, waterside: false);
                    break;
                case KitchenTheme.WatersidePier:
                    BuildBistroEnvironment(root.transform, course, waterside: true);
                    break;
                case KitchenTheme.NightSushiMarket:
                    BuildNightSushiEnvironment(root.transform, course);
                    break;
                case KitchenTheme.ConveyorBistro:
                    BuildConveyorBistroEnvironment(root.transform, course);
                    break;
                case KitchenTheme.SkyGondola:
                    BuildSkyGondolaAtmosphere(root.transform, course);
                    break;
                case KitchenTheme.SkyBalloon:
                    BuildSkyBalloonEnvironment(root.transform, course);
                    break;
                case KitchenTheme.RiverRafts:
                    BuildRiverRaftsEnvironment(root.transform, course);
                    break;
                case KitchenTheme.SkyGondola22:
                    BuildSkyGondola22Environment(root.transform, course);
                    break;
                case KitchenTheme.SkyShuttle23:
                    BuildSkyShuttle23Environment(root.transform, course);
                    break;
                case KitchenTheme.MineChasm:
                    BuildMineChasmEnvironment(root.transform, course);
                    break;
                case KitchenTheme.CrystalMine:
                    BuildCrystalMineEnvironment(root.transform, course);
                    break;
                case KitchenTheme.MineTurntable:
                    BuildMineTurntableEnvironment(root.transform, course);
                    break;
                case KitchenTheme.CityMarket:
                    root.AddComponent<CityMarketEnvironment>().Build(course, keyLight, fillLight);
                    break;
                case KitchenTheme.World3Castle:
                    root.AddComponent<World3CastleEnvironment>().Build(course, _catalog, keyLight, fillLight);
                    break;
                case KitchenTheme.World3Water:
                    World3WaterEnvironment.Build(root.transform, course, keyLight, fillLight);
                    break;
                case KitchenTheme.CityRoadSushi:
                case KitchenTheme.SwampRafts:
                case KitchenTheme.SwampCamp:
                case KitchenTheme.SwampRiver:
                case KitchenTheme.SushiCross:
                case KitchenTheme.MineDiner:
                    World4Kit.BuildEnvironment(root, course, keyLight, fillLight, _catalog);
                    break;
                default:
                    BuildCastleEnvironment(root.transform, course);
                    break;
            }

            if (course.theme is KitchenTheme.Kevin or KitchenTheme.SushiCross)
            {
                CreateSlab(root.transform, "Paved forecourt", new Vector3(0f, -0.81f, 0f),
                    new Vector3(34f, 0.26f, 26f), _catalog?.courtyardGroundMat);
            }
            StageWorkshop.Dress(root.transform, course);

            var vfx = Oc2VfxDirector.Instance;
            if (vfx != null)
            {
                vfx.AttachLoopEffect(root.transform, new Vector3(0f, 1.8f, 0f), Oc2Palette.WarmKeySun * 0.7f, 0.08f, 3.0f, false);
            }

            return root;
        }

        public void TickAmbient(float dt)
        {
            for (int i = 0; i < _driftingClouds.Count; i++)
            {
                var c = _driftingClouds[i];
                if (c == null) continue;
                Vector3 p = c.localPosition;
                p.x += (0.55f + (i % 3) * 0.22f) * dt;
                if (p.x > 19f) p.x = -19f;
                p.y += Mathf.Sin(Time.time * 0.7f + i) * 0.12f * dt;
                c.localPosition = p;
            }

            for (int i = 0; i < _beltChevrons.Count; i++)
            {
                var item = _beltChevrons[i];
                if (item.chevron == null) continue;
                Vector3 p = item.chevron.localPosition;
                p.x += item.velX * dt;
                if (item.velX > 0f && p.x > item.maxX) p.x = item.minX;
                else if (item.velX < 0f && p.x < item.minX) p.x = item.maxX;
                item.chevron.localPosition = p;
            }

            for (int i = 0; i < _bobbingProps.Count; i++)
            {
                var item = _bobbingProps[i];
                if (item.tr == null) continue;
                Vector3 p = item.tr.localPosition;
                p.y = item.baseY + Mathf.Sin(Time.time * 2.1f + i * 1.4f) * 0.055f;
                item.tr.localPosition = p;
            }

            for (int i = 0; i < _windmillBlades.Count; i++)
            {
                if (_windmillBlades[i] != null) _windmillBlades[i].Rotate(0f, 0f, 38f * dt, Space.Self);
            }
        }

        private void ConfigureLightingAndAtmosphere(KitchenTheme theme, Light keyLight, Light fillLight)
        {
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            if (_catalog != null && _catalog.skyboxMaterial != null)
            {
                RenderSettings.skybox = _catalog.skyboxMaterial;
            }

            if (theme == KitchenTheme.SkyBalloon || theme == KitchenTheme.SkyGondola || theme == KitchenTheme.SkyGondola22 || theme == KitchenTheme.SkyShuttle23)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.SkyHorizonMid;
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#D4ECFF");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#7DA4C4");
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex("#BEE3FF");
                RenderSettings.fogStartDistance = 26f;
                RenderSettings.fogEndDistance = 72f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.WarmKeySun;
                    keyLight.intensity = 1.45f;
                    keyLight.transform.rotation = Quaternion.Euler(48f, -28f, 0f);
                }
            }
            else if (theme == KitchenTheme.RiverRafts)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#BAE6FD");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#67E8F9");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#0E7490");
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex("#38BDF8");
                RenderSettings.fogStartDistance = 28f;
                RenderSettings.fogEndDistance = 70f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFF2CC");
                    keyLight.intensity = 1.48f;
                    keyLight.transform.rotation = Quaternion.Euler(50f, -24f, 0f);
                }
            }
            else if (theme == KitchenTheme.MineChasm || theme == KitchenTheme.CrystalMine || theme == KitchenTheme.MineTurntable)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#C28A5B");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#6B442A");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#26150E");
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex("#1E120C");
                RenderSettings.fogStartDistance = 20f;
                RenderSettings.fogEndDistance = 52f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFD194");
                    keyLight.intensity = 1.38f;
                    keyLight.transform.rotation = Quaternion.Euler(48f, -30f, 0f);
                }
            }
            else if (theme == KitchenTheme.NightSushiMarket || theme == KitchenTheme.ConveyorBistro)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#AAC2EC");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#887AA8");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#362B38");
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex("#26243A");
                RenderSettings.fogStartDistance = 24f;
                RenderSettings.fogEndDistance = 64f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFE9CC");
                    keyLight.intensity = 1.36f;
                    keyLight.transform.rotation = Quaternion.Euler(46f, -32f, 0f);
                }
            }
            else if (theme == KitchenTheme.Bistro || theme == KitchenTheme.WatersidePier)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#FFD9A8");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#B88B6A");
                RenderSettings.ambientGroundColor = Oc2Palette.WarmGroundBounce;
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = theme == KitchenTheme.WatersidePier ? Oc2Palette.Hex("#264A5A") : Oc2Palette.Hex("#473026");
                RenderSettings.fogStartDistance = 22f;
                RenderSettings.fogEndDistance = 58f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFE4BA");
                    keyLight.intensity = 1.34f;
                    keyLight.transform.rotation = Quaternion.Euler(46f, -35f, 0f);
                }
            }
            else
            {
                RenderSettings.ambientSkyColor = Oc2Palette.CoolSkyFill;
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#8899B4");
                RenderSettings.ambientGroundColor = Oc2Palette.WarmGroundBounce;
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex("#2F4863");
                RenderSettings.fogStartDistance = 24f;
                RenderSettings.fogEndDistance = 62f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.WarmKeySun;
                    keyLight.intensity = 1.38f;
                    keyLight.transform.rotation = Quaternion.Euler(47f, -30f, 0f);
                }
            }

            if (fillLight != null)
            {
                fillLight.color = Oc2Palette.CoolSkyFill;
                fillLight.intensity = 0.56f;
                fillLight.transform.rotation = Quaternion.Euler(35f, 145f, 0f);
            }

            // Shared depth cue for every theme (playtest quality pass): soft shadows
            // from the key light so stations, chefs, and props sit on the floor
            // instead of floating over flat colors.
            if (keyLight != null)
            {
                keyLight.shadows = LightShadows.Soft;
                keyLight.shadowStrength = 0.55f;
                keyLight.shadowBias = 0.04f;
                keyLight.shadowNormalBias = 0.06f;
            }
        }

        private void BuildCastleEnvironment(Transform root, KitchenCourseSpec course)
        {
            float w = course.halfX * 2f + 0.4f;
            float d = course.halfZ * 2f + 0.4f;
            CreateSlab(root, "CastleMainFloor", new Vector3(0f, -0.05f, 0f), new Vector3(w, 0.1f, d), _catalog?.castleTileFloorMat);
            CreateSlab(root, "RoyalRunnerRug", new Vector3(0f, 0.008f, -1.65f), new Vector3(8.4f, 0.015f, 1.12f), _catalog?.royalRunnerMat);
            CreateSlab(root, "WallWestTrim", new Vector3(-course.halfX - 0.16f, 0.48f, 0f), new Vector3(0.28f, 0.96f, d), _catalog?.courtyardGroundMat);
            CreateSlab(root, "WallEastTrim", new Vector3(course.halfX + 0.16f, 0.48f, 0f), new Vector3(0.28f, 0.96f, d), _catalog?.courtyardGroundMat);
            CreateSlab(root, "WallSouthThreshold", new Vector3(0f, 0.14f, -course.halfZ - 0.16f), new Vector3(w + 0.5f, 0.28f, 0.28f), _catalog?.courtyardGroundMat);

            if (_catalog != null && _catalog.castleNorthWallFbx != null)
            {
                var wall = Object.Instantiate(_catalog.castleNorthWallFbx, root);
                wall.name = "CastleNorthWall";
                foreach (var c in wall.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                foreach (var r in wall.GetComponentsInChildren<Renderer>(true))
                {
                    if (r.name.Contains("Banner"))
                    {
                        var mpb = new MaterialPropertyBlock();
                        mpb.SetColor("_BaseColor", Oc2Palette.RoyalRunnerRed);
                        r.SetPropertyBlock(mpb);
                    }
                }
                float scaleX = (w + 1.2f) / 13.8f;
                wall.transform.localPosition = new Vector3(0f, 0.02f, course.halfZ + 0.16f);
                wall.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                wall.transform.localScale = new Vector3(scaleX, 0.92f, 0.92f);
            }

            CreateWarmPointLight(root, "CastleTorchL", new Vector3(-3.4f, 1.75f, course.halfZ - 0.25f), Oc2Palette.CandleTorchLight, 2.2f, 7f);
            CreateWarmPointLight(root, "CastleTorchR", new Vector3(3.4f, 1.75f, course.halfZ - 0.25f), Oc2Palette.CandleTorchLight, 2.2f, 7f);
            CreateSlab(root, "CourtyardApron", new Vector3(0f, -0.34f, 0f), new Vector3(34f, 0.4f, 26f), _catalog?.courtyardGroundMat);
            CreateSlab(root, "CastleMoatWater", new Vector3(0f, -0.58f, 0f), new Vector3(58f, 0.1f, 44f), _catalog?.stylizedWaterMat);
            SpawnDecorativeHedges(root, course.halfX + 2.4f, course.halfZ + 2.2f, Oc2Palette.CourtyardGrass);
        }

        private void BuildBistroEnvironment(Transform root, KitchenCourseSpec course, bool waterside)
        {
            float w = course.halfX * 2f + 0.4f;
            float d = course.halfZ * 2f + 0.4f;
            Material floorMat = waterside ? (_catalog?.castleTileFloorMat ?? _catalog?.bistroOakFloorMat) : _catalog?.bistroOakFloorMat;
            CreateSlab(root, "BistroMainFloor", new Vector3(0f, -0.05f, 0f), new Vector3(w, 0.1f, d), floorMat);
            CreateSlab(root, "BistroWallW", new Vector3(-course.halfX - 0.16f, 0.44f, 0f), new Vector3(0.28f, 0.88f, d), _catalog?.bistroPlasterWallMat);
            CreateSlab(root, "BistroWallE", new Vector3(course.halfX + 0.16f, 0.44f, 0f), new Vector3(0.28f, 0.88f, d), _catalog?.bistroPlasterWallMat);
            CreateSlab(root, "BistroSouthCurb", new Vector3(0f, 0.12f, -course.halfZ - 0.14f), new Vector3(w + 0.4f, 0.24f, 0.26f), _catalog?.counterTimberMat);

            if (_catalog != null && _catalog.bistroNorthWallFbx != null)
            {
                var wall = Object.Instantiate(_catalog.bistroNorthWallFbx, root);
                wall.name = "BistroNorthWall";
                foreach (var c in wall.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                float scaleX = (w + 0.8f) / 14.6f;
                wall.transform.localPosition = new Vector3(0f, 0.02f, course.halfZ + 0.16f);
                wall.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                wall.transform.localScale = new Vector3(scaleX, 0.94f, 0.94f);
            }

            if (_catalog != null && _catalog.restaurantEnvironmentFbx != null)
            {
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_BambooPot", root, new Vector3(-course.halfX - 0.9f, -0.25f, course.halfZ + 0.4f), 0f, 1.0f);
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_BambooPot", root, new Vector3(course.halfX + 0.9f, -0.25f, course.halfZ + 0.4f), 90f, 1.0f);
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_Drain", root, new Vector3(-1.35f, 0.004f, -1.35f), 0f, 0.8f);
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_Drain", root, new Vector3(1.55f, 0.004f, 1.45f), 0f, 0.8f);
                if (!waterside)
                {
                    CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_DiningSet", root, new Vector3(course.halfX + 1.55f, -0.28f, -1.1f), 90f, 1.15f);
                    CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_DiningSet", root, new Vector3(-course.halfX - 1.55f, -0.28f, -0.8f), -90f, 1.15f);
                }
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_LowRail", root, new Vector3(0f, -0.28f, -course.halfZ - 1.9f), 0f, 1.25f);
            }

            if (waterside)
            {
                // Story 1-2 turquoise lagoon, wooden footbridges, lily pads & blossoms, and Story12WatersideLantern.fbx
                CreateSlab(root, "WatersideBridgeW", new Vector3(-course.halfX - 2.25f, -0.18f, 0.2f), new Vector3(4.2f, 0.16f, 2.2f), _catalog?.bistroOakFloorMat);
                CreateSlab(root, "WatersideBridgeE", new Vector3(course.halfX + 2.25f, -0.18f, 0.2f), new Vector3(4.2f, 0.16f, 2.2f), _catalog?.bistroOakFloorMat);
                SpawnLilyPads(root, course.halfX, course.halfZ);

                if (_catalog != null && _catalog.story12WatersideLanternFbx != null)
                {
                    Vector3[] lanternSpots = { new Vector3(3.62f, 1.05f, 2.35f), new Vector3(-3.62f, 1.05f, -2.05f) };
                    for (int i = 0; i < lanternSpots.Length; i++)
                    {
                        var l = Object.Instantiate(_catalog.story12WatersideLanternFbx, root);
                        l.name = $"WatersideLantern_{i}";
                        foreach (var c in l.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                        EnsureUrpLitOnSubmeshes(l, _catalog?.bistroPlasterWallMat);
                        l.transform.localPosition = lanternSpots[i];
                        l.transform.localScale = Vector3.one * 2.2f;
                        CreateWarmPointLight(root, $"LanternGlow_{i}", lanternSpots[i] + Vector3.up * 0.1f, Oc2Palette.BistroLanternAmber, 2.1f, 6.5f);
                    }
                }
                // Exterior pink waterside shrubs cleanly placed outside the kitchen parapet (matches 1-2 waterfront bushes)
                SpawnBlossomCluster(root, "WatersideBush_SW", new Vector3(-3.35f, -0.10f, -course.halfZ - 0.85f), 0.78f);
                SpawnBlossomCluster(root, "WatersideBush_SE", new Vector3(3.35f, -0.10f, -course.halfZ - 0.85f), 0.78f);
                CreateSlab(root, "WatersideLagoonWater", new Vector3(0f, -0.34f, 0f), new Vector3(64f, 0.12f, 48f), _catalog?.stylizedWaterMat);
            }
            else
            {
                CreateSlab(root, "BistroPatio", new Vector3(0f, -0.32f, 0f), new Vector3(32f, 0.4f, 24f), _catalog?.courtyardGroundMat);
                CreateSlab(root, "BistroCanalWater", new Vector3(0f, -0.56f, 0f), new Vector3(58f, 0.1f, 44f), _catalog?.stylizedWaterMat);
            }

            if (_catalog != null && _catalog.dinerTableVisitorsFbx != null)
            {
                var diners = Object.Instantiate(_catalog.dinerTableVisitorsFbx, root);
                diners.name = "BistroDinerVisitors";
                foreach (var c in diners.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                diners.transform.localPosition = new Vector3(course.halfX + 1.85f, waterside ? -0.10f : -0.26f, 0.95f);
                diners.transform.localRotation = Quaternion.Euler(0f, -90f, 0f);
                diners.transform.localScale = Vector3.one * 1.15f;
                foreach (var anim in diners.GetComponentsInChildren<Animator>(true))
                {
                    if (_catalog.dinerAnimatorController != null) anim.runtimeAnimatorController = _catalog.dinerAnimatorController;
                }
                Oc2DinerLifeController.Attach(diners, _catalog.dinerAnimatorController, 0.08f);
            }

            // Kid visitor stands by the bistro diners on the same patio/bridge
            // level as the seated guest group (kid rig idles at Speed 0).
            if (_catalog != null && _catalog.kidVisitorFbx != null)
            {
                var kid = Object.Instantiate(_catalog.kidVisitorFbx, root);
                kid.name = "BistroKidVisitor";
                foreach (var c in kid.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                if (waterside)
                {
                    kid.transform.localPosition = new Vector3(course.halfX + 1.85f, -0.10f, -0.55f);
                    kid.transform.localRotation = Quaternion.Euler(0f, 0f, 0f);
                }
                else
                {
                    kid.transform.localPosition = new Vector3(course.halfX + 1.85f, -0.26f, 2.65f);
                    kid.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                }
                foreach (var anim in kid.GetComponentsInChildren<Animator>(true))
                {
                    if (_catalog.kidVisitorAnimatorController != null) anim.runtimeAnimatorController = _catalog.kidVisitorAnimatorController;
                }
                Oc2DinerLifeController.Attach(kid, _catalog.kidVisitorAnimatorController, 0.42f);
            }

            SpawnStyledBistroStools(root, course, waterside ? -0.09f : -0.10f);
            CreateWarmPointLight(root, "BistroLanternL", new Vector3(-3.0f, 1.85f, course.halfZ - 0.1f), Oc2Palette.BistroLanternAmber, 2.4f, 7.5f);
            CreateWarmPointLight(root, "BistroLanternR", new Vector3(3.0f, 1.85f, course.halfZ - 0.1f), Oc2Palette.BistroLanternAmber, 2.4f, 7.5f);
        }

        private void BuildNightSushiEnvironment(Transform root, KitchenCourseSpec course)
        {
            float w = course.halfX * 2f + 0.4f;
            float d = course.halfZ * 2f + 0.4f;
            CreateSlab(root, "NightSushiFloor", new Vector3(0f, -0.05f, 0f), new Vector3(w, 0.1f, d), _catalog?.nightSushiFloorMat ?? _catalog?.bistroOakFloorMat);
            CreateSlab(root, "SushiWallW", new Vector3(-course.halfX - 0.18f, 0.56f, 0f), new Vector3(0.28f, 1.12f, d), _catalog?.slateTopMat);
            CreateSlab(root, "SushiWallE", new Vector3(course.halfX + 0.18f, 0.56f, 0f), new Vector3(0.28f, 1.12f, d), _catalog?.slateTopMat);
            CreateSlab(root, "SushiSouthCurb", new Vector3(0f, 0.10f, -course.halfZ - 0.14f), new Vector3(w + 0.4f, 0.20f, 0.24f), _catalog?.slateTopMat);

            if (_catalog != null && _catalog.bistroNorthWallFbx != null)
            {
                var wall = Object.Instantiate(_catalog.bistroNorthWallFbx, root);
                wall.name = "SushiNorthWall";
                foreach (var c in wall.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                float scaleX = (w + 0.8f) / 14.6f;
                wall.transform.localPosition = new Vector3(0f, 0.02f, course.halfZ + 0.16f);
                wall.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                wall.transform.localScale = new Vector3(scaleX, 0.94f, 0.94f);
            }

            // Signature cyan neon "NEGI SUSHI" marquee above east hearth
            CreateEmissiveNeonBar(root, "NegiSushiSign", new Vector3(1.9f, 1.66f, course.halfZ + 0.08f), new Vector3(2.45f, 0.42f, 0.14f), Oc2Palette.Chef1RingCyan);
            CreateWarmPointLight(root, "NegiCyanGlow", new Vector3(1.9f, 1.6f, course.halfZ - 0.3f), Oc2Palette.Chef1RingCyan, 2.2f, 6.5f);
            CreateWarmPointLight(root, "MarketCrimsonGlow", new Vector3(-2.6f, 1.6f, course.halfZ - 0.3f), Oc2Palette.Chef2Coral, 1.8f, 6.5f);

            SpawnPlanters(root, course);
            if (_catalog != null && _catalog.restaurantEnvironmentFbx != null)
            {
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_DiningSet", root, new Vector3(-course.halfX - 1.6f, -0.25f, 0.5f), -90f, 1.1f);
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_DiningSet", root, new Vector3(course.halfX + 1.6f, -0.25f, 0.5f), 90f, 1.1f);
            }
            SpawnStyledBistroStools(root, course, -0.09f);
            SpawnCherryBlossoms(root, course.halfX + 2.2f, course.halfZ + 1.8f);
            CreateSlab(root, "NightCitySidewalk", new Vector3(0f, -0.32f, 0f), new Vector3(36f, 0.4f, 28f), _catalog?.courtyardGroundMat);
            CreateSlab(root, "NightCityAsphalt", new Vector3(0f, -0.52f, 0f), new Vector3(64f, 0.1f, 52f), _catalog?.slateTopMat);
        }

        private void BuildConveyorBistroEnvironment(Transform root, KitchenCourseSpec course)
        {
            float w = course.halfX * 2f + 0.4f;
            float d = course.halfZ * 2f + 0.4f;
            CreateSlab(root, "ConveyorSushiFloor", new Vector3(0f, -0.05f, 0f), new Vector3(w, 0.1f, d), _catalog?.nightSushiFloorMat ?? _catalog?.castleTileFloorMat);
            CreateSlab(root, "ConvWallN", new Vector3(0f, 0.62f, course.halfZ + 0.18f), new Vector3(w + 0.4f, 1.24f, 0.32f), _catalog?.royalRunnerMat);
            CreateSlab(root, "ConvWallW", new Vector3(-course.halfX - 0.18f, 0.58f, 0f), new Vector3(0.30f, 1.16f, d), _catalog?.royalRunnerMat);
            CreateSlab(root, "ConvWallE", new Vector3(course.halfX + 0.18f, 0.58f, 0f), new Vector3(0.30f, 1.16f, d), _catalog?.royalRunnerMat);
            CreateSlab(root, "ConvCurbS", new Vector3(0f, 0.12f, -course.halfZ - 0.14f), new Vector3(w + 0.4f, 0.24f, 0.26f), _catalog?.counterTimberMat);

            // Dual glowing fire braziers inside the two 4x4 counter rings
            SpawnBrazier(root, "RingBrazierL", new Vector3(-1.70f, 0.18f, 0f));
            SpawnBrazier(root, "RingBrazierR", new Vector3(1.70f, 0.18f, 0f));
            SpawnPlanters(root, course);

            // Moving floor conveyor belts with animated chevron markers
            if (course.floorBelts != null)
            {
                for (int i = 0; i < course.floorBelts.Length; i++)
                {
                    var b = course.floorBelts[i];
                    CreateSlab(root, b.beltId, new Vector3(b.center.x, 0.012f, b.center.z),
                        new Vector3(b.halfSize.x * 2f, 0.024f, b.halfSize.y * 2f), _catalog?.conveyorBeltMat ?? _catalog?.slateTopMat);

                    float minX = b.center.x - b.halfSize.x + 0.3f;
                    float maxX = b.center.x + b.halfSize.x - 0.3f;
                    int chevCount = 9;
                    for (int k = 0; k < chevCount; k++)
                    {
                        float x = Mathf.Lerp(minX, maxX, k / (float)chevCount);
                        var ch = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        ch.name = $"{b.beltId}_Chev_{k}";
                        Object.DestroyImmediate(ch.GetComponent<Collider>());
                        ch.transform.SetParent(root, false);
                        ch.transform.localPosition = new Vector3(x, 0.030f, b.center.z);
                        ch.transform.localScale = new Vector3(0.22f, 0.012f, b.halfSize.y * 1.1f);
                        ch.transform.localRotation = Quaternion.Euler(0f, b.velocity.x >= 0f ? 22f : -22f, 0f);
                        if (_catalog?.brassGoldMat != null) ch.GetComponent<Renderer>().sharedMaterial = _catalog.brassGoldMat;
                        _beltChevrons.Add((ch.transform, minX, maxX, b.velocity.x));
                    }
                }
            }

            // Surrounding urban crosswalk plaza & pink cherry blossoms matching story-1-4-clean.png
            CreateSlab(root, "CrosswalkRoadS", new Vector3(0f, -0.34f, 0f), new Vector3(44f, 0.4f, 32f), _catalog?.slateTopMat);
            for (int c = -5; c <= 5; c++)
            {
                if (c % 2 == 0) continue;
                CreateSlab(root, $"ZebraN_{c}", new Vector3(c * 1.3f, -0.12f, course.halfZ + 2.2f), new Vector3(0.9f, 0.02f, 1.5f), _catalog?.crispPlateMat);
            }
            SpawnCherryBlossoms(root, course.halfX + 1.45f, course.halfZ + 1.25f);
        }

        private void BuildSkyGondolaAtmosphere(Transform root, KitchenCourseSpec course)
        {
            // Story15GondolaRig builds the actual MainDeck / ServingDeck / PrepBench 3D meshes;
            // here we add the glowing center brazier, warm overhead burner light, clouds, and sky sea!
            SpawnBrazier(root, "GondolaCenterBrazier", new Vector3(-1.06f, 0.15f, 0f));
            CreateWarmPointLight(root, "GondolaBurnerLight", new Vector3(0f, 3.0f, 0f), Oc2Palette.BistroLanternAmber, 2.5f, 11f);
            SpawnCloudSea(root);
        }

        private void BuildRiverRaftsEnvironment(Transform root, KitchenCourseSpec course)
        {
            CreateSlab(root, "RiverWater", new Vector3(0f, -0.34f, 0f), new Vector3(72f, 0.14f, 54f), _catalog?.stylizedWaterMat);
            SpawnLilyPads(root, 3.4f, 2.5f);

            // North jungle/rocky river bank with layered foliage
            CreateSlab(root, "NorthRiverShoreL", new Vector3(-4.2f, -0.10f, 4.7f), new Vector3(5.4f, 0.7f, 2.2f), _catalog?.counterTimberMat);
            CreateSlab(root, "NorthRiverShoreR", new Vector3(4.2f, -0.10f, 4.7f), new Vector3(5.4f, 0.7f, 2.2f), _catalog?.counterTimberMat);
            var outcrop = StageWorkshop.Load("TidalOutcrop");
            for (int side = -1; side <= 1; side += 2)
                for (int segment = -1; segment <= 1; segment++)
                    StageWorkshop.Spawn(outcrop, root, new Vector3(side * 4.2f + segment * 1.70f, -0.44f, 3.69f),
                        new Vector3(1.16f, 0.70f, 0.81f), segment * 19f);
            if (_catalog?.story21RiverBankFbx != null)
            {
                Vector3[] bankPos = { new Vector3(-3.9f, 0.25f, 4.45f), new Vector3(3.9f, 0.25f, 4.45f) };
                for (int i = 0; i < bankPos.Length; i++)
                {
                    var bk = InstantiateFbxProp(_catalog.story21RiverBankFbx, $"RiverBank_{i}", root, bankPos[i], Oc2RigMath.ZUpToYUp180, new Vector3(1.55f, 1.25f, 1.35f), _catalog.counterSageMat);
                    if (bk != null)
                    {
                        var mpb = new MaterialPropertyBlock();
                        foreach (var r in bk.GetComponentsInChildren<Renderer>(true))
                        {
                            if (r.name.StartsWith("BankLeaf"))
                            {
                                mpb.SetColor("_BaseColor", Oc2Palette.CourtyardGrass);
                                r.SetPropertyBlock(mpb);
                            }
                            else if (r.name.StartsWith("Stratum"))
                            {
                                mpb.SetColor("_BaseColor", Oc2Palette.CounterTimberBody);
                                r.SetPropertyBlock(mpb);
                            }
                        }
                    }
                }
            }

            // Floating inner-tube river diners bobbing on left & right sides outside raft bounds
            if (_catalog?.flotationTubeVisitorFbx != null)
            {
                Vector3[] tubeSpots = { new Vector3(-4.8f, -0.20f, 0.5f), new Vector3(4.9f, -0.20f, -0.9f) };
                float[] yaws = { 60f, -65f };
                for (int i = 0; i < tubeSpots.Length; i++)
                {
                    var vis = InstantiateFbxProp(_catalog.flotationTubeVisitorFbx, $"TubeVisitor_{i}", root, tubeSpots[i], Quaternion.Euler(0f, yaws[i], 0f), Vector3.one * 1.15f, _catalog.crispPlateMat);
                    if (vis != null) _bobbingProps.Add((vis.transform, tubeSpots[i].y));
                }
            }
            CreateWarmPointLight(root, "RiverSunBounce", new Vector3(0f, 3.5f, 0f), Oc2Palette.WarmKeySun, 2.2f, 12f);
        }

        private void BuildSkyGondola22Environment(Transform root, KitchenCourseSpec course)
        {
            SpawnBrazier(root, "S22_ServeBrazier", new Vector3(-3.65f, 0.16f, 0.35f));
            SpawnBrazier(root, "S22_CookBrazier", new Vector3(2.45f, 0.16f, 0.35f));

            if (_catalog?.story22RoofVentFbx != null)
            {
                InstantiateFbxProp(_catalog.story22RoofVentFbx, "S22_RoofVent", root, new Vector3(3.15f, -0.10f, 3.10f), Oc2RigMath.ZUpToYUp180, Vector3.one * 1.15f, _catalog.counterTimberMat);
            }
            if (_catalog?.gondolaSeatsFbx != null)
            {
                CreateSlab(root, "S22_LeftTerraceDeck", new Vector3(-6.35f, -0.22f, -0.35f), new Vector3(1.75f, 0.16f, 2.50f), _catalog?.balloonDeckMat);
                CreateSlab(root, "S22_LeftTerraceSkirt", new Vector3(-6.35f, -0.44f, -0.35f), new Vector3(1.62f, 0.32f, 2.38f), _catalog?.counterTimberMat);
                InstantiateFbxProp(_catalog.gondolaSeatsFbx, "S22_LeftTerraceDiners", root, new Vector3(-6.35f, -0.14f, -0.35f), Quaternion.Euler(0f, 90f, 0f), Vector3.one * 1.1f, _catalog.crispPlateMat);
            }

            // Rotating red windmill sail rotor on SE corner of CookDeck
            var hub = new GameObject("S22_WindmillRotor").transform;
            hub.SetParent(root, false);
            hub.localPosition = new Vector3(2.55f, -0.15f, -2.18f);
            for (int b = 0; b < 4; b++)
            {
                var blade = GameObject.CreatePrimitive(PrimitiveType.Cube);
                blade.name = $"Blade_{b}";
                Object.DestroyImmediate(blade.GetComponent<Collider>());
                blade.transform.SetParent(hub, false);
                blade.transform.localRotation = Quaternion.Euler(0f, 0f, b * 90f + 22f);
                blade.transform.localPosition = blade.transform.localRotation * new Vector3(0f, 0.72f, 0f);
                blade.transform.localScale = new Vector3(0.28f, 1.15f, 0.05f);
                if (_catalog?.royalRunnerMat != null) blade.GetComponent<Renderer>().sharedMaterial = _catalog.royalRunnerMat;
            }
            _windmillBlades.Add(hub);

            CreateWarmPointLight(root, "S22_BurnerGlow", new Vector3(0f, 3.4f, 0.2f), Oc2Palette.BistroLanternAmber, 2.5f, 14f);
            SpawnCloudSea(root);
        }

        private void BuildSkyShuttle23Environment(Transform root, KitchenCourseSpec course)
        {
            SpawnBrazier(root, "S23_LeftBrazier", new Vector3(-3.85f, 0.16f, -0.35f));
            SpawnBrazier(root, "S23_RightBrazier", new Vector3(3.15f, 0.16f, 0.70f));
            CreateWarmPointLight(root, "S23_SkyBurnerLight", new Vector3(0f, 3.6f, 0f), Oc2Palette.BistroLanternAmber, 2.5f, 14f);
            SpawnCloudSea(root);
        }

        private void BuildMineChasmEnvironment(Transform root, KitchenCourseSpec course)
        {
            if (_catalog?.story24MineShellFbx != null)
            {
                InstantiateFbxProp(_catalog.story24MineShellFbx, "S24_MineShell", root, Vector3.zero, Oc2RigMath.ZUpToYUp180, Vector3.one, _catalog.mineOcherFloorMat);
            }
            else
            {
                CreateSlab(root, "S24_LeftFallback", new Vector3(-2.8f, -0.08f, 0f), new Vector3(3.5f, 0.16f, 6.3f), _catalog?.mineOcherFloorMat);
                CreateSlab(root, "S24_RightFallback", new Vector3(2.8f, -0.08f, 0f), new Vector3(3.5f, 0.16f, 6.3f), _catalog?.mineOcherFloorMat);
                CreateSlab(root, "S24_BridgeFallback", new Vector3(0f, -0.04f, -2.8f), new Vector3(2.2f, 0.12f, 0.72f), _catalog?.counterTimberMat);
            }
            if (_catalog?.mineTimberNorthWallFbx != null)
            {
                InstantiateFbxProp(_catalog.mineTimberNorthWallFbx, "S24_MineTimberWallN", root, new Vector3(0f, 0.02f, 4.15f), Quaternion.Euler(0f, 180f, 0f), new Vector3(0.86f, 0.90f, 0.90f), _catalog.mineDarkRockMat);
            }
            CreateSlab(root, "S24_EastDinerLedge", new Vector3(5.45f, -0.18f, 0.60f), new Vector3(1.55f, 0.42f, 2.40f), _catalog?.mineDarkRockMat);
            // The east ledge sits behind the mine shell's rock band, so its seated diner was hidden from the
            // game camera anywhere along it; he now sits on the east bank's open south shore instead.
            SpawnMineDinersAndAbyss(root, new Vector3(-5.78f, 0.41f, 0.20f), new Vector3(3.40f, 0.02f, -2.95f), isTurntable: false);
            CreateWarmPointLight(root, "MineTorchL", new Vector3(-3.8f, 2.1f, 2.4f), Oc2Palette.CandleTorchLight, 2.8f, 10f);
            CreateWarmPointLight(root, "MineTorchR", new Vector3(3.8f, 2.1f, 2.4f), Oc2Palette.CandleTorchLight, 2.8f, 10f);
        }

        private void BuildCrystalMineEnvironment(Transform root, KitchenCourseSpec course)
        {
            // Left & Right Crystal Mine Ledges + Central Track Bridge
            CreateSlab(root, "S25_LeftMineFloor", new Vector3(-3.15f, -0.08f, 0f), new Vector3(4.9f, 0.16f, 5.6f), _catalog?.mineOcherFloorMat);
            CreateSlab(root, "S25_RightMineFloor", new Vector3(3.15f, -0.08f, 0f), new Vector3(4.9f, 0.16f, 5.6f), _catalog?.mineOcherFloorMat);
            CreateSlab(root, "S25_LeftRockSkirt", new Vector3(-3.15f, -0.78f, 0f), new Vector3(5.1f, 1.25f, 5.8f), _catalog?.mineDarkRockMat);
            CreateSlab(root, "S25_RightRockSkirt", new Vector3(3.15f, -0.78f, 0f), new Vector3(5.1f, 1.25f, 5.8f), _catalog?.mineDarkRockMat);
            CreateSlab(root, "S25_CenterPlankBridge", new Vector3(0f, -0.04f, 0.28f), new Vector3(2.25f, 0.10f, 1.32f), _catalog?.bistroOakFloorMat);

            if (_catalog?.mineTimberNorthWallFbx != null)
            {
                InstantiateFbxProp(_catalog.mineTimberNorthWallFbx, "S25_MineTimberWallN", root, new Vector3(0f, 0.02f, 2.95f), Quaternion.Euler(0f, 180f, 0f), new Vector3(1.02f, 0.92f, 0.92f), _catalog.mineDarkRockMat);
            }

            // Signature glowing Blue (West) & Green (East) crystal clusters
            if (_catalog?.story25CrystalBlueFbx != null)
            {
                Vector3[] bluePos = { new Vector3(-6.05f, 0.02f, 1.55f), new Vector3(-0.62f, -0.32f, -2.55f), new Vector3(-6.05f, 0.02f, -1.85f) };
                float[] blueScales = { 1.30f, 0.90f, 1.30f };
                for (int i = 0; i < bluePos.Length; i++)
                {
                    var cb = InstantiateFbxProp(_catalog.story25CrystalBlueFbx, $"CrystalBlue_{i}", root, bluePos[i], Quaternion.Euler(0f, i * 55f, 0f) * Quaternion.Euler(-90f, 0f, 0f), Vector3.one * blueScales[i], _catalog.crystalBlueGlowMat);
                    ApplyUniformMaterial(cb, _catalog.crystalBlueGlowMat);
                    CreateWarmPointLight(root, $"CrystalBlueLight_{i}", bluePos[i] + Vector3.up * 0.5f, Oc2Palette.Chef1RingCyan, 2.2f, 5.5f);
                }
            }
            if (_catalog?.story25CrystalGreenFbx != null)
            {
                Vector3[] greenPos = { new Vector3(6.05f, 0.02f, 1.55f), new Vector3(0.62f, -0.32f, -2.55f), new Vector3(6.05f, 0.02f, -1.85f) };
                float[] greenScales = { 1.30f, 0.90f, 1.30f };
                for (int i = 0; i < greenPos.Length; i++)
                {
                    var cg = InstantiateFbxProp(_catalog.story25CrystalGreenFbx, $"CrystalGreen_{i}", root, greenPos[i], Quaternion.Euler(0f, i * 65f, 0f) * Quaternion.Euler(-90f, 0f, 0f), Vector3.one * greenScales[i], _catalog.crystalGreenGlowMat);
                    ApplyUniformMaterial(cg, _catalog.crystalGreenGlowMat);
                    CreateWarmPointLight(root, $"CrystalGreenLight_{i}", greenPos[i] + Vector3.up * 0.5f, Oc2Palette.StatusEmerald, 2.2f, 5.5f);
                }
            }

            // West & East tunnel portals framing rail exits + north rock ledge for diners
            foreach (float sx in new[] { -5.72f, 5.72f })
            {
                string side = sx < 0f ? "W" : "E";
                CreateSlab(root, $"S25_TunnelPillarS_{side}", new Vector3(sx, 0.55f, -0.10f), new Vector3(0.45f, 1.25f, 0.28f), _catalog?.mineDarkRockMat);
                CreateSlab(root, $"S25_TunnelPillarN_{side}", new Vector3(sx, 0.55f, 0.80f), new Vector3(0.45f, 1.25f, 0.28f), _catalog?.mineDarkRockMat);
                CreateSlab(root, $"S25_TunnelLintel_{side}", new Vector3(sx, 1.22f, 0.35f), new Vector3(0.52f, 0.28f, 1.25f), _catalog?.mineDarkRockMat);
            }
            CreateSlab(root, "S25_NorthDinerLedge", new Vector3(0f, -0.14f, 3.65f), new Vector3(7.6f, 0.36f, 1.35f), _catalog?.mineDarkRockMat);

            // The north ledge sits behind the timber wall, so its seated diner was never visible; he now sits
            // on a small east ledge outside the playfield (same pattern as the 2-4 / 2-6 diner ledges).
            CreateSlab(root, "S25_EastDinerLedge", new Vector3(6.30f, -0.20f, -0.80f), new Vector3(1.60f, 0.40f, 1.60f), _catalog?.mineDarkRockMat);
            SpawnMineDinersAndAbyss(root, new Vector3(-2.6f, 0.05f, 3.65f), new Vector3(6.30f, 0.02f, -0.80f), isTurntable: false);
            CreateWarmPointLight(root, "MineLanternL", new Vector3(-3.8f, 2.2f, 0f), Oc2Palette.CandleTorchLight, 2.4f, 10f);
            CreateWarmPointLight(root, "MineLanternR", new Vector3(3.8f, 2.2f, 0f), Oc2Palette.CandleTorchLight, 2.4f, 10f);
        }

        private void BuildMineTurntableEnvironment(Transform root, KitchenCourseSpec course)
        {
            if (_catalog?.story26MineFloorFbx != null)
            {
                InstantiateFbxProp(_catalog.story26MineFloorFbx, "S26_MineFloor", root, Vector3.zero, Oc2RigMath.ZUpToYUp180, Vector3.one, _catalog.mineOcherFloorMat);
            }
            else
            {
                CreateSlab(root, "S26_FallbackFloor", new Vector3(0f, -0.08f, -0.15f), new Vector3(11.2f, 0.16f, 5.9f), _catalog?.mineOcherFloorMat);
            }
            // Sub-surface rock skirt under fixed mine floor + left/right rail extensions
            CreateSlab(root, "S26_RockBaseL", new Vector3(-3.8f, -0.82f, 0.1f), new Vector3(4.2f, 1.35f, 6.2f), _catalog?.mineDarkRockMat);
            CreateSlab(root, "S26_RockBaseR", new Vector3(3.8f, -0.82f, -0.1f), new Vector3(4.2f, 1.35f, 6.5f), _catalog?.mineDarkRockMat);
            CreateSlab(root, "S26_NorthWallApron", new Vector3(0f, -0.06f, 2.90f), new Vector3(11.4f, 0.14f, 0.85f), _catalog?.mineDarkRockMat);
            CreateSlab(root, "S26_EastDinerLedge", new Vector3(6.25f, -0.16f, 0.50f), new Vector3(1.85f, 0.48f, 4.20f), _catalog?.mineDarkRockMat);

            // Fixed east & west mine rail sleepers matching the central turntable alignment
            CreateSlab(root, "S26_RailW_N", new Vector3(-3.9f, 0.01f, 0.20f), new Vector3(3.2f, 0.03f, 0.05f), _catalog?.brushedSteelMat);
            CreateSlab(root, "S26_RailW_S", new Vector3(-3.9f, 0.01f, -0.20f), new Vector3(3.2f, 0.03f, 0.05f), _catalog?.brushedSteelMat);
            CreateSlab(root, "S26_RailE_N", new Vector3(3.9f, 0.01f, 0.20f), new Vector3(3.2f, 0.03f, 0.05f), _catalog?.brushedSteelMat);
            CreateSlab(root, "S26_RailE_S", new Vector3(3.9f, 0.01f, -0.20f), new Vector3(3.2f, 0.03f, 0.05f), _catalog?.brushedSteelMat);

            if (_catalog?.mineTimberNorthWallFbx != null)
            {
                InstantiateFbxProp(_catalog.mineTimberNorthWallFbx, "S26_MineTimberWallN", root, new Vector3(0f, 0.02f, 3.35f), Quaternion.Euler(0f, 180f, 0f), new Vector3(1.04f, 0.94f, 0.92f), _catalog.mineDarkRockMat);
            }

            SpawnMineDinersAndAbyss(root, new Vector3(6.2f, 0.10f, 1.8f), new Vector3(6.2f, 0.10f, -0.8f), isTurntable: true);
            CreateWarmPointLight(root, "S26_MineTorchL", new Vector3(-3.5f, 2.3f, 2.2f), Oc2Palette.CandleTorchLight, 2.8f, 11f);
            CreateWarmPointLight(root, "S26_MineTorchR", new Vector3(3.5f, 2.3f, 2.2f), Oc2Palette.CandleTorchLight, 2.8f, 11f);
        }

        private void SpawnMineDinersAndAbyss(Transform root, Vector3 benchPos, Vector3 dinerPos, bool isTurntable)
        {
            CreateSlab(root, "MineCavernAbyss", new Vector3(0f, -2.1f, 0f), new Vector3(72f, 0.2f, 54f), _catalog?.mineDarkRockMat ?? _catalog?.slateTopMat);
            if (_catalog?.minerWoodBenchFbx != null)
            {
                float yaw = isTurntable ? -90f : (benchPos.x < 0f ? 90f : 0f);
                InstantiateFbxProp(_catalog.minerWoodBenchFbx, "MineBenchDiner", root, benchPos, Quaternion.Euler(0f, yaw, 0f), Vector3.one * 1.15f, _catalog.crispPlateMat);
            }
            if (_catalog?.minerVisitorFbx != null)
            {
                float yaw = isTurntable ? -90f : (dinerPos.x > 0f ? -90f : 0f);
                InstantiateFbxProp(_catalog.minerVisitorFbx, "MineSeatedDiner", root, dinerPos, Quaternion.Euler(0f, yaw, 0f), Vector3.one * 0.76f, _catalog.crispPlateMat);
            }
        }

        private GameObject InstantiateFbxProp(GameObject prefab, string name, Transform parent, Vector3 pos, Quaternion rot, Vector3 scale, Material fallbackMat)
        {
            if (prefab == null) return null;
            var go = Object.Instantiate(prefab, parent);
            go.name = name;
            foreach (var c in go.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
            EnsureUrpLitOnSubmeshes(go, fallbackMat);
            go.transform.localPosition = pos;
            go.transform.localRotation = rot;
            go.transform.localScale = scale;
            foreach (var anim in go.GetComponentsInChildren<Animator>(true))
            {
                if (_catalog?.dinerAnimatorController != null) anim.runtimeAnimatorController = _catalog.dinerAnimatorController;
            }
            if (go.GetComponentInChildren<Animator>(true) != null)
            {
                Oc2DinerLifeController.Attach(go, _catalog?.dinerAnimatorController);
            }
            return go;
        }

        private static void ApplyUniformMaterial(GameObject root, Material mat)
        {
            if (root == null || mat == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true)) r.sharedMaterial = mat;
        }

        private void BuildSkyBalloonEnvironment(Transform root, KitchenCourseSpec course)
        {
            float w = course.halfX * 2f + 0.5f;
            float d = course.halfZ * 2f + 0.5f;

            CreateSlab(root, "BalloonDeckFloor", new Vector3(0f, -0.06f, 0f), new Vector3(w, 0.14f, d), _catalog?.balloonDeckMat);

            float rx = course.halfX + 0.18f;
            float rz = course.halfZ + 0.18f;
            CreateSlab(root, "RailNorth", new Vector3(0f, 0.52f, rz), new Vector3(w + 0.2f, 0.08f, 0.09f), _catalog?.brassGoldMat);
            CreateSlab(root, "RailSouth", new Vector3(0f, 0.36f, -rz), new Vector3(w + 0.2f, 0.08f, 0.09f), _catalog?.brassGoldMat);
            CreateSlab(root, "RailWest", new Vector3(-rx, 0.52f, 0f), new Vector3(0.09f, 0.08f, d + 0.2f), _catalog?.brassGoldMat);
            CreateSlab(root, "RailEast", new Vector3(rx, 0.52f, 0f), new Vector3(0.09f, 0.08f, d + 0.2f), _catalog?.brassGoldMat);

            Vector3[] posts =
            {
                new Vector3(-rx, 0.35f, -rz), new Vector3(rx, 0.35f, -rz),
                new Vector3(-rx, 0.45f, rz), new Vector3(rx, 0.45f, rz),
                new Vector3(-rx, 0.45f, 0f), new Vector3(rx, 0.45f, 0f)
            };
            for (int i = 0; i < posts.Length; i++)
            {
                CreateSlab(root, $"BrassPost_{i}", posts[i], new Vector3(0.14f, 0.9f, 0.14f), _catalog?.brassGoldMat);
            }

            CreateSlab(root, "GondolaWickerSkirt", new Vector3(0f, -0.32f, 0f), new Vector3(w - 0.12f, 0.42f, d - 0.12f), _catalog?.counterTimberMat);
            Vector3[] ropeCorners =
            {
                new Vector3(-rx, 0.85f, -rz), new Vector3(rx, 0.85f, -rz),
                new Vector3(-rx, 0.85f, rz), new Vector3(rx, 0.85f, rz)
            };
            for (int i = 0; i < ropeCorners.Length; i++)
            {
                Vector3 cPos = ropeCorners[i];
                var rope = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                rope.name = $"RiggingRope_{i}";
                Object.DestroyImmediate(rope.GetComponent<Collider>());
                rope.transform.SetParent(root, false);
                rope.transform.localPosition = new Vector3(cPos.x * 0.92f, 2.35f, cPos.z * 0.92f);
                rope.transform.localScale = new Vector3(0.06f, 1.55f, 0.06f);
                rope.transform.localRotation = Quaternion.Euler(cPos.z > 0 ? -8f : 8f, 0f, cPos.x > 0 ? 8f : -8f);
                if (_catalog?.brassGoldMat != null) rope.GetComponent<Renderer>().sharedMaterial = _catalog.brassGoldMat;

                var cap = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                cap.name = $"BrassFinial_{i}";
                Object.DestroyImmediate(cap.GetComponent<Collider>());
                cap.transform.SetParent(root, false);
                cap.transform.localPosition = new Vector3(cPos.x, 0.94f, cPos.z);
                cap.transform.localScale = Vector3.one * 0.22f;
                if (_catalog?.brassGoldMat != null) cap.GetComponent<Renderer>().sharedMaterial = _catalog.brassGoldMat;
            }
            CreateSlab(root, "BalloonNorthAwning", new Vector3(0f, 0.98f, rz + 0.08f), new Vector3(w * 0.65f, 0.16f, 0.42f), _catalog?.royalRunnerMat);
            CreateWarmPointLight(root, "BalloonBurnerLight", new Vector3(0f, 2.8f, 0.2f), Oc2Palette.BistroLanternAmber, 2.6f, 10f);
            SpawnCloudSea(root);
        }

        private void SpawnCloudSea(Transform root)
        {
            Vector3[] cloudCenters =
            {
                new Vector3(-11f, -3.2f, 6f), new Vector3(9f, -2.8f, 8f),
                new Vector3(-6f, -3.8f, -6f), new Vector3(12f, -4.1f, -4f),
                new Vector3(0f, -5.2f, 11f), new Vector3(-15f, -3.6f, -1f)
            };
            for (int i = 0; i < cloudCenters.Length; i++)
            {
                var cloud = new GameObject($"CloudCluster_{i}").transform;
                cloud.SetParent(root, false);
                cloud.localPosition = cloudCenters[i];
                for (int p = 0; p < 3; p++)
                {
                    var puff = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    Object.DestroyImmediate(puff.GetComponent<Collider>());
                    puff.transform.SetParent(cloud, false);
                    puff.transform.localPosition = new Vector3((p - 1) * 1.35f, p == 1 ? 0.35f : 0f, (p % 2) * 0.45f);
                    puff.transform.localScale = new Vector3(2.8f, 1.4f, 2.1f) * (p == 1 ? 1.25f : 0.9f);
                    if (_catalog != null && _catalog.cloudMat != null) puff.GetComponent<Renderer>().sharedMaterial = _catalog.cloudMat;
                }
                _driftingClouds.Add(cloud);
            }
            CreateSlab(root, "DistantSkyOcean", new Vector3(0f, -12f, 0f), new Vector3(120f, 0.2f, 100f), _catalog?.stylizedWaterMat);
        }

        private void SpawnStyledBistroStools(Transform root, KitchenCourseSpec course, float yBase)
        {
            if (_catalog == null || _catalog.bistroStoolFbx == null) return;
            Vector3[] stoolPositions =
            {
                new Vector3(course.halfX + 1.10f, yBase, -2.35f),
                new Vector3(course.halfX + 1.85f, yBase, -2.35f),
                new Vector3(-course.halfX - 1.10f, yBase, -2.10f),
                new Vector3(-course.halfX - 1.85f, yBase, -2.10f)
            };
            Color[] cushionColors = { Oc2Palette.RoyalRunnerRed, Oc2Palette.AccentGold, Oc2Palette.CounterSageBody, Oc2Palette.Chef1Blue };
            for (int i = 0; i < stoolPositions.Length; i++)
            {
                var stool = Object.Instantiate(_catalog.bistroStoolFbx, root);
                stool.name = $"BistroStool_{i}";
                foreach (var c in stool.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                stool.transform.localPosition = stoolPositions[i];
                stool.transform.localScale = Vector3.one * 1.25f;
                foreach (var r in stool.GetComponentsInChildren<Renderer>(true))
                {
                    var mats = r.sharedMaterials;
                    for (int m = 0; m < mats.Length; m++)
                    {
                        if (mats[m] != null && mats[m].name.Contains("Cushion"))
                        {
                            var mpb = new MaterialPropertyBlock();
                            r.GetPropertyBlock(mpb, m);
                            mpb.SetColor("_BaseColor", cushionColors[i % cushionColors.Length]);
                            r.SetPropertyBlock(mpb, m);
                        }
                    }
                }
            }
        }

        private void SpawnPlanters(Transform root, KitchenCourseSpec course)
        {
            if (course.planterPositions == null || _catalog == null || _catalog.restaurantEnvironmentFbx == null) return;
            for (int i = 0; i < course.planterPositions.Length; i++)
            {
                CloneRestaurantProp(_catalog.restaurantEnvironmentFbx, "RST_BambooPot", root, course.planterPositions[i], i * 90f, 0.55f);
            }
        }

        private void SpawnBrazier(Transform root, string name, Vector3 pos)
        {
            var baseBox = GameObject.CreatePrimitive(PrimitiveType.Cube);
            baseBox.name = name;
            Object.DestroyImmediate(baseBox.GetComponent<Collider>());
            baseBox.transform.SetParent(root, false);
            baseBox.transform.localPosition = pos;
            baseBox.transform.localScale = new Vector3(0.55f, 0.48f, 0.55f);
            if (_catalog?.counterTimberMat != null) baseBox.GetComponent<Renderer>().sharedMaterial = _catalog.counterTimberMat;

            var embers = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            embers.name = $"{name}_Embers";
            Object.DestroyImmediate(embers.GetComponent<Collider>());
            embers.transform.SetParent(baseBox.transform, false);
            embers.transform.localPosition = new Vector3(0f, 0.55f, 0f);
            embers.transform.localScale = new Vector3(0.65f, 0.18f, 0.65f);
            if (_catalog?.ringChef2Mat != null) embers.GetComponent<Renderer>().sharedMaterial = _catalog.ringChef2Mat;

            CreateWarmPointLight(root, $"{name}_Light", pos + Vector3.up * 0.65f, Oc2Palette.BistroLanternAmber, 1.9f, 5.5f);
            Oc2VfxDirector.Instance?.AttachLoopEffect(baseBox.transform, new Vector3(0f, 0.65f, 0f), Oc2Palette.StatusDanger, 0.25f, 10f, true);
        }

        private void SpawnLilyPads(Transform root, float hx, float hz)
        {
            Vector3[] pads =
            {
                new Vector3(-hx - 1.6f, -0.25f, hz - 0.8f),
                new Vector3(-hx - 2.6f, -0.25f, -hz + 0.9f),
                new Vector3(hx + 1.8f, -0.25f, hz - 0.9f),
                new Vector3(hx + 2.7f, -0.25f, -hz + 0.7f)
            };
            for (int i = 0; i < pads.Length; i++)
            {
                var pad = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                pad.name = $"LilyPad_{i}";
                Object.DestroyImmediate(pad.GetComponent<Collider>());
                pad.transform.SetParent(root, false);
                pad.transform.localPosition = pads[i];
                pad.transform.localScale = new Vector3(0.95f, 0.03f, 0.95f);
                var ren = pad.GetComponent<Renderer>();
                if (_catalog?.crispPlateMat != null) ren.sharedMaterial = _catalog.crispPlateMat;
                var mpb = new MaterialPropertyBlock();
                mpb.SetColor("_BaseColor", Oc2Palette.CourtyardGrass);
                ren.SetPropertyBlock(mpb);
            }
        }

        private void SpawnBlossomCluster(Transform root, string name, Vector3 pos, float scaleMul)
        {
            var cluster = new GameObject(name).transform;
            cluster.SetParent(root, false);
            cluster.localPosition = pos;

            var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "Trunk";
            Object.DestroyImmediate(trunk.GetComponent<Collider>());
            trunk.transform.SetParent(cluster, false);
            trunk.transform.localPosition = new Vector3(0f, 0.25f * scaleMul, 0f);
            trunk.transform.localScale = new Vector3(0.18f, 0.32f, 0.18f) * scaleMul;
            if (_catalog?.counterTimberMat != null) trunk.GetComponent<Renderer>().sharedMaterial = _catalog.counterTimberMat;

            Vector3[] offsets =
            {
                new Vector3(0f, 0.65f, 0f),
                new Vector3(-0.32f, 0.48f, 0.18f),
                new Vector3(0.32f, 0.50f, -0.14f),
                new Vector3(0.05f, 0.52f, -0.30f)
            };
            float[] radii = { 0.85f, 0.65f, 0.68f, 0.62f };
            for (int p = 0; p < offsets.Length; p++)
            {
                var puff = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                puff.name = $"Canopy_{p}";
                Object.DestroyImmediate(puff.GetComponent<Collider>());
                puff.transform.SetParent(cluster, false);
                puff.transform.localPosition = offsets[p] * scaleMul;
                puff.transform.localScale = Vector3.one * (radii[p] * scaleMul);
                if (_catalog?.cherryBlossomMat != null) puff.GetComponent<Renderer>().sharedMaterial = _catalog.cherryBlossomMat;
            }
        }

        private void SpawnCherryBlossoms(Transform root, float hx, float hz)
        {
            Vector3[] trees =
            {
                new Vector3(-hx - 0.35f, -0.15f, hz + 0.35f), new Vector3(hx + 0.35f, -0.15f, hz + 0.35f),
                new Vector3(-hx - 0.55f, -0.15f, -hz * 0.35f), new Vector3(hx + 0.55f, -0.15f, -hz * 0.35f)
            };
            for (int i = 0; i < trees.Length; i++)
            {
                SpawnBlossomCluster(root, $"CherryBlossom_{i}", trees[i], 0.92f);
            }
        }

        private void CreateEmissiveNeonBar(Transform root, string name, Vector3 pos, Vector3 scale, Color glow)
        {
            var holder = new GameObject(name);
            holder.transform.SetParent(root, false);
            holder.transform.localPosition = pos;

            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.name = "Backing";
            Object.DestroyImmediate(back.GetComponent<Collider>());
            back.transform.SetParent(holder.transform, false);
            back.transform.localScale = scale;
            if (_catalog?.slateTopMat != null) back.GetComponent<Renderer>().sharedMaterial = _catalog.slateTopMat;

            var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
            trim.name = "NeonRim";
            Object.DestroyImmediate(trim.GetComponent<Collider>());
            trim.transform.SetParent(holder.transform, false);
            trim.transform.localPosition = new Vector3(0f, 0f, -scale.z * 0.4f);
            trim.transform.localScale = new Vector3(scale.x + 0.08f, 0.06f, 0.05f);
            if (_catalog?.ringChef1Mat != null) trim.GetComponent<Renderer>().sharedMaterial = _catalog.ringChef1Mat;

            var textGo = new GameObject("SignLabel");
            textGo.transform.SetParent(holder.transform, false);
            textGo.transform.localPosition = new Vector3(0f, 0f, -scale.z * 0.55f);
            var tmp = textGo.AddComponent<TMPro.TextMeshPro>();
            if (_catalog?.malgunFont != null) tmp.font = _catalog.malgunFont;
            tmp.text = "NEGI SUSHI";
            tmp.fontSize = 2.6f;
            tmp.fontStyle = TMPro.FontStyles.Bold;
            tmp.alignment = TMPro.TextAlignmentOptions.Center;
            tmp.color = glow;
            textGo.GetComponent<RectTransform>().sizeDelta = new Vector2(scale.x, scale.y);
        }

        private static void EnsureUrpLitOnSubmeshes(GameObject root, Material fallback)
        {
            Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool chg = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null)
                    {
                        if (fallback != null) { mats[i] = fallback; chg = true; }
                    }
                    else if (m.shader == null || !m.shader.name.Contains("Universal Render Pipeline"))
                    {
                        if (urpLit != null)
                        {
                            var instMat = new Material(urpLit) { name = m.name + "_URP" };
                            if (m.HasProperty("_Color")) instMat.SetColor("_BaseColor", m.GetColor("_Color"));
                            if (m.HasProperty("_MainTex") && m.GetTexture("_MainTex") != null) instMat.SetTexture("_BaseMap", m.GetTexture("_MainTex"));
                            instMat.SetFloat("_Smoothness", 0.35f);
                            mats[i] = instMat;
                            chg = true;
                        }
                        else if (fallback != null)
                        {
                            mats[i] = fallback;
                            chg = true;
                        }
                    }
                }
                if (chg) r.sharedMaterials = mats;
            }
        }

        private void CloneRestaurantProp(GameObject sourceFbx, string nodeName, Transform parent, Vector3 pos, float yawDeg, float scale)
        {
            var src = sourceFbx.transform.Find(nodeName);
            if (src == null) return;
            var inst = Object.Instantiate(src.gameObject, parent);
            inst.name = nodeName;
            foreach (var c in inst.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
            inst.transform.localPosition = pos;
            inst.transform.localRotation = Quaternion.Euler(0f, yawDeg, 0f) * src.localRotation;
            inst.transform.localScale = src.localScale * scale;
        }

        private void SpawnDecorativeHedges(Transform root, float hx, float hz, Color grassColor)
        {
            Vector3[] spots =
            {
                new Vector3(-hx, -0.05f, hz * 0.4f), new Vector3(hx, -0.05f, hz * 0.4f),
                new Vector3(-hx, -0.05f, -hz * 0.4f), new Vector3(hx, -0.05f, -hz * 0.4f),
                new Vector3(-hx * 0.6f, -0.05f, -hz), new Vector3(hx * 0.6f, -0.05f, -hz)
            };
            for (int i = 0; i < spots.Length; i++)
            {
                var bush = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                bush.name = $"CourtyardBush_{i}";
                Object.DestroyImmediate(bush.GetComponent<Collider>());
                bush.transform.SetParent(root, false);
                bush.transform.localPosition = spots[i];
                bush.transform.localScale = new Vector3(1.45f, 0.95f, 1.45f);
                var ren = bush.GetComponent<Renderer>();
                if (_catalog != null && _catalog.crispPlateMat != null) ren.sharedMaterial = _catalog.crispPlateMat;
                var mpb = new MaterialPropertyBlock();
                mpb.SetColor("_BaseColor", grassColor);
                ren.SetPropertyBlock(mpb);
            }
        }

        private void CreateSlab(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            var ren = go.GetComponent<Renderer>();
            if (mat != null) ren.sharedMaterial = mat;

            // Cross-map PBR & living water pass: enrich flat mine rock/asphalt slabs and animate all water surfaces
            if (_catalog != null && mat == _catalog.stylizedWaterMat)
            {
                float tileX = Mathf.Max(2f, Mathf.Abs(scale.x) / 6.5f);
                float tileZ = Mathf.Max(2f, Mathf.Abs(scale.z) / 6.5f);
                Oc2SurfaceMats.AttachWaterRipple(ren, tileX, tileZ, new Vector2(0.018f, -0.022f));
            }
            else if (_catalog != null && mat == _catalog.mineDarkRockMat)
            {
                bool vert = scale.y > Mathf.Min(scale.x, scale.z) * 0.7f;
                Color rockCol = mat.HasProperty("_BaseColor") ? mat.GetColor("_BaseColor") : Oc2Palette.Hex("#363138");
                Oc2SurfaceMats.TryApplyKey(ren, "slate", scale, rockCol, vert);
            }
            else if (name == "CrosswalkRoadS" || name == "NightCityAsphalt")
            {
                // SlateTop counter tint compensates for dark albedo and can exceed white.
                // The road uses its own blue-grey aggregate under both market light rigs.
                Color roadCol = Oc2Palette.Hex("#495560");
                Oc2SurfaceMats.TryApplyKey(ren, "asphalt", scale, roadCol);
            }
        }

        private static void CreateWarmPointLight(Transform parent, string name, Vector3 pos, Color color, float intensity, float range)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = range;
            l.shadows = LightShadows.None;
        }
    }
}
