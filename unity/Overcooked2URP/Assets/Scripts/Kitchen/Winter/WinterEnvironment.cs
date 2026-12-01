using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Builds cohesive stylized Christmas Market (xmas-01..05) and Winter Wonderland
    /// (xmas-06, 08, 10) environments using the bespoke Blender 5.3 Winter FBX kit,
    /// translucent glossy ice blocks (Decision 2), warm lantern light pools, festive
    /// fairy-light garlands, hanging icicles, snowbanks, and soft circular falling snow (§7-8).
    /// </summary>
    public static class WinterEnvironment
    {
        private static readonly Dictionary<string, Material> MatCache = new Dictionary<string, Material>();
        private static Oc2AssetCatalog _activeCatalog;
        private static Material _translucentIceMat;
        private static Material _icicleGlassMat;
        private static Material _arcticWaterMat;
        private static Texture2D _snowflakeTex;

        public static Oc2AssetCatalog ActiveCatalog => _activeCatalog;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            MatCache.Clear();
            _activeCatalog = null;
            _translucentIceMat = null;
            _icicleGlassMat = null;
            _arcticWaterMat = null;
            _snowflakeTex = null;
        }

        /// <summary>
        /// Destroys runtime-instantiated Winter URP materials (which reference the 16 Winter PBR
        /// Texture2D assets) and releases _activeCatalog so Winter assets can unload cleanly.
        /// </summary>
        public static void ReleaseCachedAssets()
        {
            foreach (var kv in MatCache)
            {
                DestroyRuntimeObj(kv.Value);
            }
            MatCache.Clear();
            DestroyRuntimeObj(_translucentIceMat);
            DestroyRuntimeObj(_icicleGlassMat);
            DestroyRuntimeObj(_arcticWaterMat);
            DestroyRuntimeObj(_snowflakeTex);
            _translucentIceMat = null;
            _icicleGlassMat = null;
            _arcticWaterMat = null;
            _snowflakeTex = null;
            _activeCatalog = null;
        }

        private static void DestroyRuntimeObj(Object obj)
        {
            if (obj == null) return;
            if (Application.isPlaying) Object.Destroy(obj);
            else Object.DestroyImmediate(obj);
        }

        public static void BindCatalog(Oc2AssetCatalog catalog)
        {
            if (catalog == null) return;
            bool texturesUpgraded = _activeCatalog == null
                || _activeCatalog != catalog
                || (_arcticWaterMat != null && catalog.winterArcticWaterAlbedo != null && _arcticWaterMat.GetTexture("_BaseMap") == null)
                || (_translucentIceMat != null && catalog.winterIceCrystalAlbedo != null && _translucentIceMat.GetTexture("_BaseMap") == null);
            _activeCatalog = catalog;
            if (texturesUpgraded)
            {
                MatCache.Clear();
                _translucentIceMat = null;
                _icicleGlassMat = null;
                _arcticWaterMat = null;
            }
        }

        public static Material GetTranslucentIceMaterial()
        {
            if (_translucentIceMat != null) return _translucentIceMat;
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) return null;
            var m = new Material(lit) { name = "M_Winter_IceBlock_URP" };
            bool hasTex = _activeCatalog != null && _activeCatalog.winterIceCrystalAlbedo != null;
            ConfigureUrpTransparent(m,
                hasTex ? new Color(0.84f, 0.95f, 1.00f, 0.70f) : new Color(0.45f, 0.80f, 1.00f, 0.62f),
                smoothness: 0.90f, metallic: 0.06f);
            if (_activeCatalog != null)
            {
                if (_activeCatalog.winterIceCrystalAlbedo != null)
                {
                    m.SetTexture("_BaseMap", _activeCatalog.winterIceCrystalAlbedo);
                    m.SetTextureScale("_BaseMap", new Vector2(1.45f, 1.45f));
                }
                if (_activeCatalog.winterIceCrystalNormal != null)
                {
                    m.SetTexture("_BumpMap", _activeCatalog.winterIceCrystalNormal);
                    m.SetTextureScale("_BumpMap", new Vector2(1.45f, 1.45f));
                    m.SetFloat("_BumpScale", 0.85f);
                    m.EnableKeyword("_NORMALMAP");
                }
            }
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", new Color(0.08f, 0.22f, 0.34f));
            _translucentIceMat = m;
            return m;
        }

        internal static Material GetIcicleMaterial()
        {
            if (_icicleGlassMat != null) return _icicleGlassMat;
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) return null;
            var m = new Material(lit) { name = "M_Winter_Icicle_URP" };
            ConfigureUrpTransparent(m, new Color(0.76f, 0.93f, 1.00f, 0.76f), smoothness: 0.94f, metallic: 0.04f);
            if (_activeCatalog != null && _activeCatalog.winterIceCrystalNormal != null)
            {
                m.SetTexture("_BumpMap", _activeCatalog.winterIceCrystalNormal);
                m.SetTextureScale("_BumpMap", new Vector2(1.2f, 1.2f));
                m.SetFloat("_BumpScale", 0.55f);
                m.EnableKeyword("_NORMALMAP");
            }
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", new Color(0.10f, 0.24f, 0.36f));
            _icicleGlassMat = m;
            return m;
        }

        public static Material GetArcticWaterMaterial()
        {
            if (_arcticWaterMat != null) return _arcticWaterMat;
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) return null;
            var m = new Material(lit) { name = "M_Winter_ArcticWater_URP" };
            bool hasTex = _activeCatalog != null && _activeCatalog.winterArcticWaterAlbedo != null;
            // Controlled smoothness (0.46) reveals tactile caustic ripples without harsh directional white glare blobs
            m.SetColor("_BaseColor", hasTex ? new Color(0.92f, 0.97f, 1.00f, 1f) : Oc2Palette.Hex("#185480"));
            m.SetFloat("_Smoothness", hasTex ? 0.46f : 0.40f);
            m.SetFloat("_Metallic", 0.06f);
            if (_activeCatalog != null)
            {
                if (_activeCatalog.winterArcticWaterAlbedo != null)
                {
                    m.SetTexture("_BaseMap", _activeCatalog.winterArcticWaterAlbedo);
                    m.SetTextureScale("_BaseMap", new Vector2(8.0f, 6.5f));
                }
                if (_activeCatalog.winterArcticWaterNormal != null)
                {
                    m.SetTexture("_BumpMap", _activeCatalog.winterArcticWaterNormal);
                    m.SetTextureScale("_BumpMap", new Vector2(8.0f, 6.5f));
                    m.SetFloat("_BumpScale", 0.78f);
                    m.EnableKeyword("_NORMALMAP");
                }
            }
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", Oc2Palette.Hex("#0A2B45"));
            _arcticWaterMat = m;
            return m;
        }

        internal static Material TexturedMat(
            string keyPrefix, Texture2D albedo, Texture2D normal, Color tint,
            float tileX, float tileY, float smoothness = 0.30f, float metallic = 0f, float bumpScale = 0.78f)
        {
            string key = $"TEX|{keyPrefix}|{ColorUtility.ToHtmlStringRGBA(tint)}|{tileX:F2}x{tileY:F2}|{smoothness:F2}|{metallic:F2}|{bumpScale:F2}";
            if (MatCache.TryGetValue(key, out var cached) && cached != null) return cached;
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) return null;
            var m = new Material(lit) { name = $"M_Winter_{keyPrefix}" };
            m.SetColor("_BaseColor", tint);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
            if (albedo != null)
            {
                m.SetTexture("_BaseMap", albedo);
                m.SetTextureScale("_BaseMap", new Vector2(tileX, tileY));
            }
            if (normal != null)
            {
                m.SetTexture("_BumpMap", normal);
                m.SetTextureScale("_BumpMap", new Vector2(tileX, tileY));
                m.SetFloat("_BumpScale", bumpScale);
                m.EnableKeyword("_NORMALMAP");
            }
            MatCache[key] = m;
            return m;
        }

        internal static Material CobbleMat(string fallbackHex, float tileX, float tileY, float smoothness = 0.30f, float bumpScale = 0.92f)
        {
            var alb = _activeCatalog != null ? _activeCatalog.winterCobbleAlbedo : null;
            var nrm = _activeCatalog != null ? _activeCatalog.winterCobbleNormal : null;
            Color tint = alb != null ? new Color(0.96f, 0.93f, 0.90f, 1f) : Oc2Palette.Hex(fallbackHex);
            return TexturedMat("Cobble", alb, nrm, tint, tileX, tileY, smoothness, 0f, bumpScale);
        }

        internal static Material TimberPlankMat(string fallbackHex, float tileX, float tileY, float smoothness = 0.32f, float bumpScale = 0.88f)
        {
            var alb = _activeCatalog != null ? _activeCatalog.winterTimberPlankAlbedo : null;
            var nrm = _activeCatalog != null ? _activeCatalog.winterTimberPlankNormal : null;
            Color tint = alb != null ? new Color(0.98f, 0.95f, 0.92f, 1f) : Oc2Palette.Hex(fallbackHex);
            return TexturedMat("TimberPlank", alb, nrm, tint, tileX, tileY, smoothness, 0f, bumpScale);
        }

        internal static Material SnowMat(string tintHex, float tileX, float tileY, float smoothness = 0.40f, float bumpScale = 0.58f)
        {
            var alb = _activeCatalog != null ? _activeCatalog.winterSnowAlbedo : null;
            var nrm = _activeCatalog != null ? _activeCatalog.winterSnowNormal : null;
            // Full-color snow albedo is already soft pastel blue-white (#BBD4EC..#EAF4FF); keep tint crisp & bright without blowout
            Color tint = alb != null ? Color.Lerp(Color.white, Oc2Palette.Hex(tintHex), 0.35f) : Oc2Palette.Hex(tintHex);
            return TexturedMat("Snow", alb, nrm, tint, tileX, tileY, smoothness, 0f, bumpScale);
        }

        internal static Material GlacierCliffMat(string fallbackHex, float tileX, float tileY)
        {
            var alb = _activeCatalog != null ? _activeCatalog.winterIceCrystalAlbedo : null;
            var nrm = _activeCatalog != null ? _activeCatalog.winterIceCrystalNormal : null;
            Color tint = alb != null ? Oc2Palette.Hex("#9CC4E8") : Oc2Palette.Hex(fallbackHex);
            return TexturedMat("GlacierCliff", alb, nrm, tint, tileX, tileY, 0.42f, 0.04f, 0.75f);
        }

        internal static Texture2D GetSoftSnowflakeTexture()
        {
            if (_snowflakeTex != null) return _snowflakeTex;
            const int size = 32;
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, mipChain: false)
            {
                name = "WinterSoftSnowflakeTex",
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear
            };
            float half = (size - 1) * 0.5f;
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float dx = (x - half) / half;
                float dy = (y - half) / half;
                float r = Mathf.Sqrt(dx * dx + dy * dy);
                float a = Mathf.Clamp01(1f - Mathf.SmoothStep(0.35f, 0.95f, r));
                tex.SetPixel(x, y, new Color(1f, 1f, 1f, a));
            }
            tex.Apply(updateMipmaps: false, makeNoLongerReadable: true);
            _snowflakeTex = tex;
            return _snowflakeTex;
        }

        internal static Material SolidMat(string hex, float smoothness = 0.28f, float metallic = 0f, string emissionHex = null, float emissionMul = 1f)
        {
            string key = $"{hex}|{smoothness:F2}|{metallic:F2}|{emissionHex}|{emissionMul:F2}";
            if (MatCache.TryGetValue(key, out var cached) && cached != null) return cached;
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) return null;
            var m = new Material(lit) { name = $"M_Winter_{hex}" };
            m.SetColor("_BaseColor", Oc2Palette.Hex(hex));
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
            if (!string.IsNullOrEmpty(emissionHex))
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", Oc2Palette.Hex(emissionHex) * emissionMul);
            }
            MatCache[key] = m;
            return m;
        }

        private static void ConfigureUrpTransparent(Material m, Color color, float smoothness, float metallic)
        {
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f);
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.DisableKeyword("_ALPHAPREMULTIPLY_ON");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.SetColor("_BaseColor", color);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
        }

        internal static void Build(Transform root, KitchenCourseSpec course, Light keyLight, Light fillLight, Oc2AssetCatalog catalog)
        {
            BindCatalog(catalog);
            bool wonderland = course.theme == KitchenTheme.WinterWonderland;
            ConfigureLighting(wonderland, keyLight, fillLight);

            // Broad winter terrain backdrop so camera edges never reveal an empty void
            BuildSnowSurroundings(root, course, wonderland);

            switch (course.stageId)
            {
                case "xmas-01": BuildXmas01(root, course, catalog); break;
                case "xmas-02": BuildXmas02(root, course, catalog); break;
                case "xmas-03": BuildXmas03(root, course, catalog); break;
                case "xmas-04": BuildXmas04(root, course, catalog); break;
                case "xmas-05": BuildXmas05(root, course, catalog); break;
                case "xmas-06": BuildXmas06(root, course, catalog); break;
                case "xmas-08": BuildXmas08(root, course, catalog); break;
                case "xmas-10": BuildXmas10(root, course, catalog); break;
                default: BuildXmas01(root, course, catalog); break;
            }

            // Festive overhead fairy-light garlands with catenary wire framing the north border
            BuildFestiveGarlands(root, course, wonderland);

            // Gentle atmospheric falling snow (§7-8: crisp circular flakes, never obscuring tickets)
            BuildFallingSnow(root, course, wonderland);

            // Living winter ambient VFX: scrolling arctic water ripples, twinkling garland lights,
            // bobbing river/canal ice floes, and cozy rising cabin chimney smoke wisps!
            var amb = root.gameObject.GetComponent<WinterAmbientAnimator>() ?? root.gameObject.AddComponent<WinterAmbientAnimator>();
            amb.Bind(root);
        }

        private static void ConfigureLighting(bool wonderland, Light keyLight, Light fillLight)
        {
            // Calibrated BEFORE KitchenMatchDirector.ApplyGlobalBrightnessLift() (1.30x ambient, 1.18x key)
            // so snow surfaces stay crisp with cool blue-lavender shadow depth and zero white blowout (§7-8).
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;

            if (wonderland)
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#6A96D4");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#6B82A8");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#30456B");
                RenderSettings.fogColor = Oc2Palette.Hex("#1E3656");
                RenderSettings.fogStartDistance = 26f;
                RenderSettings.fogEndDistance = 68f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFEDD4");
                    keyLight.intensity = 1.14f;
                    keyLight.transform.rotation = Quaternion.Euler(47f, -26f, 0f);
                    keyLight.shadows = LightShadows.Soft;
                    keyLight.shadowStrength = 0.60f;
                }
                if (fillLight != null)
                {
                    fillLight.color = Oc2Palette.Hex("#78C4FF");
                    fillLight.intensity = 0.42f;
                    fillLight.transform.rotation = Quaternion.Euler(34f, 148f, 0f);
                }
            }
            else
            {
                RenderSettings.ambientSkyColor = Oc2Palette.Hex("#708EC2");
                RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#887A72");
                RenderSettings.ambientGroundColor = Oc2Palette.Hex("#384768");
                RenderSettings.fogColor = Oc2Palette.Hex("#263D5E");
                RenderSettings.fogStartDistance = 24f;
                RenderSettings.fogEndDistance = 64f;
                if (keyLight != null)
                {
                    keyLight.color = Oc2Palette.Hex("#FFE0B4");
                    keyLight.intensity = 1.12f;
                    keyLight.transform.rotation = Quaternion.Euler(46f, -32f, 0f);
                    keyLight.shadows = LightShadows.Soft;
                    keyLight.shadowStrength = 0.60f;
                }
                if (fillLight != null)
                {
                    fillLight.color = Oc2Palette.Hex("#80B4F0");
                    fillLight.intensity = 0.40f;
                    fillLight.transform.rotation = Quaternion.Euler(34f, 145f, 0f);
                }
            }
        }

        private static void BuildSnowSurroundings(Transform root, KitchenCourseSpec course, bool wonderland)
        {
            SlabMat(root, "WinterValleySnow", new Vector3(0f, -0.82f, 0f), new Vector3(72f, 0.30f, 56f),
                SnowMat(wonderland ? "#C6DCF2" : "#CEE0F3", 16f, 12f, 0.36f, 0.58f));

            float hx = course.halfX, hz = course.halfZ;
            Vector3[] mounds =
            {
                new Vector3(-hx - 5.2f, -0.45f, hz + 3.2f),
                new Vector3(hx + 5.2f, -0.45f, hz + 3.2f),
                new Vector3(-hx - 6.0f, -0.52f, -2.2f),
                new Vector3(hx + 6.0f, -0.52f, -2.2f),
                new Vector3(0f, -0.42f, hz + 5.8f),
                new Vector3(-4.5f, -0.46f, hz + 5.2f),
                new Vector3(4.5f, -0.46f, hz + 5.2f)
            };
            var driftMat = SnowMat(wonderland ? "#D2E5F8" : "#D6E6F6", 2.2f, 1.8f, 0.38f, 0.48f);
            for (int i = 0; i < mounds.Length; i++)
            {
                var d = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                d.name = $"SnowDrift_{i}";
                Object.DestroyImmediate(d.GetComponent<Collider>());
                d.transform.SetParent(root, false);
                d.transform.localPosition = mounds[i];
                d.transform.localScale = new Vector3(5.8f + (i % 3) * 1.4f, 1.55f + (i % 2) * 0.45f, 4.4f);
                d.GetComponent<Renderer>().sharedMaterial = driftMat;
            }
        }

        /// <summary>
        /// Grounds outer decorative props (snowmen, gifts, trees, cabins, lamps) on crisp
        /// elevated snowbanks along the West, East, and North perimeter of water stages so
        /// zero props stand on open water!
        /// </summary>
        private static void BuildOuterSnowBanks(Transform root, float hx, float hz, bool includeNorthBank = true)
        {
            var cliffMat = GlacierCliffMat("#5D86B0", 2.6f, 4.5f);
            var snowBankMat = SnowMat("#D8E8F8", 2.6f, 5.2f, 0.38f, 0.56f);
            // West & East sculpted snow riverbanks framing the outer shore
            SlabMat(root, "OuterSnowBank_W_Cliff", new Vector3(-hx - 4.4f, -0.30f, 0.5f), new Vector3(7.6f, 0.34f, hz * 2f + 12f), cliffMat);
            SlabMat(root, "OuterSnowBank_W_Top", new Vector3(-hx - 4.4f, -0.10f, 0.5f), new Vector3(7.4f, 0.14f, hz * 2f + 11.6f), snowBankMat);
            SlabMat(root, "OuterSnowBank_E_Cliff", new Vector3(hx + 4.4f, -0.30f, 0.5f), new Vector3(7.6f, 0.34f, hz * 2f + 12f), cliffMat);
            SlabMat(root, "OuterSnowBank_E_Top", new Vector3(hx + 4.4f, -0.10f, 0.5f), new Vector3(7.4f, 0.14f, hz * 2f + 11.6f), snowBankMat);

            if (includeNorthBank)
            {
                var northSnow = SnowMat("#D8E8F8", 3.2f, 1.8f, 0.38f, 0.56f);
                // North outer headland behind stalls/cabins (leaving central river channel open when false)
                SlabMat(root, "OuterSnowBank_NW", new Vector3(-hx * 0.62f - 1.2f, -0.12f, hz + 3.2f), new Vector3(hx + 3.0f, 0.24f, 5.2f), northSnow);
                SlabMat(root, "OuterSnowBank_NE", new Vector3(hx * 0.62f + 1.2f, -0.12f, hz + 3.2f), new Vector3(hx + 3.0f, 0.24f, 5.2f), northSnow);
            }
        }

        // ------------------------------------------------------------------
        // xmas-01: Christmas Market Plaza (Split L/R + Ice Axis + Conveyor)
        // ------------------------------------------------------------------
        private static void BuildXmas01(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildMarketIsland(root, "MarketIsland_L", -3.55f, 0f, 4.7f, hz * 2f + 0.3f);
            BuildMarketIsland(root, "MarketIsland_R", 3.55f, 0f, 4.7f, hz * 2f + 0.3f);

            // Central sunken frost bed with translucent Ice Blocks & Conveyor loop housing
            Slab(root, "CentralFrostChannel", new Vector3(0f, -0.14f, 0f), new Vector3(2.4f, 0.16f, hz * 2f + 0.4f), "#87B6DC", 0.45f);
            for (float z = -2.4f; z <= 2.45f; z += 1.2f)
            {
                SpawnIceBlock(root, cat, $"CenterIce_{z:F1}", new Vector3(0f, -0.04f, z), new Vector3(0.68f, 0.82f, 1.05f));
            }
            Slab(root, "BeltRail_W", new Vector3(-0.82f, 0.02f, 0f), new Vector3(0.84f, 0.06f, 4.9f), "#2E4056", 0.35f);
            Slab(root, "BeltRail_E", new Vector3(0.82f, 0.02f, 0f), new Vector3(0.84f, 0.06f, 4.9f), "#2E4056", 0.35f);
            Slab(root, "BeltBridge_N", new Vector3(0f, 0.02f, 2.0f), new Vector3(2.3f, 0.06f, 0.84f), "#2E4056", 0.35f);
            Slab(root, "BeltBridge_S", new Vector3(0f, 0.02f, -2.0f), new Vector3(2.3f, 0.06f, 0.84f), "#2E4056", 0.35f);

            // Market Stalls rotated 180 deg so festive red-and-white striped awnings & counters face South toward camera!
            SpawnProp(root, cat?.winterMarketStallFbx, "MarketStall_NW", new Vector3(-3.6f, -0.10f, hz + 1.55f), 180f, 0.96f);
            SpawnProp(root, cat?.winterMarketStallFbx, "MarketStall_NE", new Vector3(3.6f, -0.10f, hz + 1.55f), 180f, 0.96f);
            SpawnWarmLight(root, "StallWarmGlow_L", new Vector3(-3.6f, 1.45f, hz + 1.15f), 1.8f, 5.5f);
            SpawnWarmLight(root, "StallWarmGlow_R", new Vector3(3.6f, 1.45f, hz + 1.15f), 1.8f, 5.5f);
            SpawnIcicleRow(root, cat, new Vector3(-3.6f, 2.25f, hz + 0.60f), 3, 0.82f);
            SpawnIcicleRow(root, cat, new Vector3(3.6f, 2.25f, hz + 0.60f), 3, 0.82f);
            SpawnProp(root, cat?.winterWreathAndSockFbx, "WallWreath_N", new Vector3(0f, 1.35f, hz + 1.35f), 180f, 1.0f);

            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-hx - 1.5f, -0.12f, hz + 0.9f), 15f, 1.08f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(hx + 1.5f, -0.12f, hz + 0.9f), -25f, 1.08f);
            SpawnProp(root, cat?.winterSantaNpcFbx, "SantaNpc_N", new Vector3(0.0f, -0.12f, hz + 1.45f), 0f, 1.05f);
            SpawnProp(root, cat?.winterSantaToySackFbx, "ToySack_NW", new Vector3(-1.35f, -0.12f, hz + 1.15f), 20f, 1.05f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_NE", new Vector3(1.35f, -0.12f, hz + 1.15f), -18f, 1.05f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_W", new Vector3(-hx - 1.55f, -0.14f, -1.6f), 42f, 0.95f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_E", new Vector3(hx + 1.55f, -0.14f, -1.6f), -42f, 0.95f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_W", new Vector3(-hx - 1.25f, -0.12f, 0.5f), 22f, 1.15f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_E", new Vector3(hx + 1.25f, -0.12f, 0.5f), -22f, 1.15f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-hx - 0.95f, -0.05f, hz - 0.2f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(hx + 0.95f, -0.05f, hz - 0.2f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 0.95f, -0.05f, -hz + 0.4f), 1.9f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 0.95f, -0.05f, -hz + 0.4f), 1.9f);

            SpawnForestRing(root, cat, hx, hz, false);
        }

        // ------------------------------------------------------------------
        // xmas-02: Sinking Snow Bridges over Frozen Arctic Canal
        // ------------------------------------------------------------------
        private static void BuildXmas02(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildArcticWaterPlane(root, new Vector3(0f, -0.34f, 0f), new Vector3(46f, 0.14f, 38f));
            BuildOuterSnowBanks(root, hx, hz, includeNorthBank: true);

            BuildMarketIsland(root, "BridgeIsland_L", -3.82f, 0f, 4.55f, hz * 2f + 0.3f);
            BuildMarketIsland(root, "BridgeIsland_R", 3.82f, 0f, 4.55f, hz * 2f + 0.3f);

            // Floating icy floes in the open central canal
            SpawnIceBlock(root, cat, "CanalIce_N", new Vector3(0f, -0.40f, hz + 1.1f), new Vector3(1.5f, 0.36f, 1.3f));
            SpawnIceBlock(root, cat, "CanalIce_Mid", new Vector3(0f, -0.42f, 0f), new Vector3(1.1f, 0.26f, 0.95f));
            SpawnIceBlock(root, cat, "CanalIce_S", new Vector3(0.2f, -0.40f, -hz - 1.2f), new Vector3(1.4f, 0.34f, 1.1f));

            // Stalls facing forward (180 deg) grounded on north snowbanks!
            SpawnProp(root, cat?.winterMarketStallFbx, "MarketStall_L", new Vector3(-3.9f, -0.02f, hz + 1.65f), 180f, 0.96f);
            SpawnProp(root, cat?.winterMarketStallFbx, "MarketStall_R", new Vector3(3.9f, -0.02f, hz + 1.65f), 180f, 0.96f);
            SpawnWarmLight(root, "StallGlow_L", new Vector3(-3.9f, 1.50f, hz + 1.25f), 1.8f, 5.5f);
            SpawnWarmLight(root, "StallGlow_R", new Vector3(3.9f, 1.50f, hz + 1.25f), 1.8f, 5.5f);
            SpawnIcicleRow(root, cat, new Vector3(-3.9f, 2.30f, hz + 0.72f), 3, 0.80f);
            SpawnIcicleRow(root, cat, new Vector3(3.9f, 2.30f, hz + 0.72f), 3, 0.80f);

            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-hx - 1.7f, -0.03f, hz + 0.9f), 10f, 1.12f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(hx + 1.7f, -0.03f, hz + 0.9f), -18f, 1.12f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_W", new Vector3(-hx - 1.55f, -0.03f, -0.6f), 55f, 0.96f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_E", new Vector3(hx + 1.50f, -0.03f, -1.2f), -35f, 1.08f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_N", new Vector3(-1.8f, -0.02f, hz + 0.8f), 15f, 1.1f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_N2", new Vector3(1.8f, -0.02f, hz + 0.8f), -15f, 1.1f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-1.75f, 0f, hz + 0.1f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(1.75f, 0f, hz + 0.1f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-1.75f, 0f, -hz - 0.1f), 1.9f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(1.75f, 0f, -hz - 0.1f), 1.9f);

            SpawnForestRing(root, cat, hx, hz, false);
        }

        // ------------------------------------------------------------------
        // xmas-03: Moving Pot Table + 2 Water Puddles Courtyard
        // ------------------------------------------------------------------
        private static void BuildXmas03(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildMarketIsland(root, "MarketCourtyard", 0f, 0f, hx * 2f + 0.4f, hz * 2f + 0.4f);

            // Recessed timber railway ties + gleaming brass sled tracks showing exact moving-pot-table range
            BuildBrassSledTracks(root, "PotTrack", 0f, -0.15f, 3.4f, 1.35f, -1.65f);

            // 2 Organic Recessed Icy Water Puddles (matching WinterRig puddle coordinates (-2.35, 0.35) & (2.35, -0.35))
            BuildWaterPuddleVisual(root, "WaterPuddle_W", new Vector3(-2.35f, 0.012f, 0.35f), 0.66f);
            BuildWaterPuddleVisual(root, "WaterPuddle_E", new Vector3(2.35f, 0.012f, -0.35f), 0.66f);

            // Market stall facing South toward camera!
            SpawnProp(root, cat?.winterMarketStallFbx, "MarketStall_C", new Vector3(0f, -0.10f, hz + 1.65f), 180f, 1.05f);
            SpawnWarmLight(root, "StallGlow_C", new Vector3(0f, 1.55f, hz + 1.20f), 2.0f, 6.0f);
            SpawnIcicleRow(root, cat, new Vector3(0f, 2.38f, hz + 0.68f), 4, 0.82f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-hx - 1.35f, -0.12f, hz + 0.7f), 20f, 1.1f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(hx + 1.35f, -0.12f, hz + 0.7f), -20f, 1.1f);
            SpawnProp(root, cat?.winterSantaToySackFbx, "ToySack_W", new Vector3(-hx - 1.25f, -0.12f, -1.8f), 30f, 1.05f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_N", new Vector3(-2.8f, -0.10f, hz + 1.25f), 12f, 1.08f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_N2", new Vector3(2.8f, -0.10f, hz + 1.25f), -18f, 1.05f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_E", new Vector3(hx + 1.45f, -0.14f, 0.4f), -50f, 0.96f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_W", new Vector3(-hx - 1.15f, -0.12f, 1.6f), 18f, 1.1f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-hx - 0.85f, -0.05f, hz - 0.2f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(hx + 0.85f, -0.05f, hz - 0.2f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 0.85f, -0.05f, -hz + 0.2f), 1.9f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 0.85f, -0.05f, -hz + 0.2f), 1.9f);

            SpawnForestRing(root, cat, hx, hz, false);
        }

        // ------------------------------------------------------------------
        // xmas-04: Large Market Kitchen + Moving Vertical Divider Wall
        // ------------------------------------------------------------------
        private static void BuildXmas04(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildMarketIsland(root, "GrandMarketFloor", 0f, 0f, hx * 2f + 0.4f, hz * 2f + 0.4f);

            // Recessed timber & brass tracks showing exact R -> Center -> L divider stops
            BuildBrassSledTracks(root, "DividerTrack", 0f, 0f, 4.4f, 1.05f, -1.05f);
            for (int stop = -1; stop <= 1; stop++)
            {
                Slab(root, $"DividerMarker_{stop}", new Vector3(stop * 1.9f, 0.012f, 1.55f), new Vector3(0.45f, 0.02f, 0.16f), "#D4A33A", 0.55f, 0.45f);
                Slab(root, $"DividerMarkerS_{stop}", new Vector3(stop * 1.9f, 0.012f, -1.55f), new Vector3(0.45f, 0.02f, 0.16f), "#D4A33A", 0.55f, 0.45f);
            }

            // Grand North Christmas Market Pavilion (3 striped-awning stalls facing South!)
            SpawnProp(root, cat?.winterMarketStallFbx, "PavilionStall_W", new Vector3(-3.8f, -0.10f, hz + 1.65f), 180f, 0.96f);
            SpawnProp(root, cat?.winterMarketStallFbx, "PavilionStall_C", new Vector3(0.0f, -0.10f, hz + 1.75f), 180f, 1.02f);
            SpawnProp(root, cat?.winterMarketStallFbx, "PavilionStall_E", new Vector3(3.8f, -0.10f, hz + 1.65f), 180f, 0.96f);
            SpawnWarmLight(root, "PavilionGlow_W", new Vector3(-3.8f, 1.50f, hz + 1.25f), 1.6f, 5.5f);
            SpawnWarmLight(root, "PavilionGlow_C", new Vector3(0.0f, 1.55f, hz + 1.30f), 1.8f, 5.5f);
            SpawnWarmLight(root, "PavilionGlow_E", new Vector3(3.8f, 1.50f, hz + 1.25f), 1.6f, 5.5f);
            SpawnIcicleRow(root, cat, new Vector3(-3.8f, 2.30f, hz + 0.72f), 3, 0.80f);
            SpawnIcicleRow(root, cat, new Vector3(0.0f, 2.36f, hz + 0.78f), 3, 0.82f);
            SpawnIcicleRow(root, cat, new Vector3(3.8f, 2.30f, hz + 0.72f), 3, 0.80f);

            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-hx - 1.5f, -0.12f, hz + 0.7f), 12f, 1.15f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(hx + 1.5f, -0.12f, hz + 0.7f), -12f, 1.15f);
            SpawnProp(root, cat?.winterSantaNpcFbx, "Santa_W", new Vector3(-hx - 1.45f, -0.12f, -1.2f), 65f, 1.05f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_E", new Vector3(hx + 1.45f, -0.12f, -1.2f), -65f, 1.0f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_W", new Vector3(-hx - 1.3f, -0.12f, 1.0f), 25f, 1.05f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_E", new Vector3(hx + 1.3f, -0.12f, 1.0f), -25f, 1.12f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-hx - 0.85f, -0.04f, hz - 0.3f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(hx + 0.85f, -0.04f, hz - 0.3f), 2.3f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 0.85f, -0.04f, -hz + 0.3f), 2.0f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 0.85f, -0.04f, -hz + 0.3f), 2.0f);

            SpawnForestRing(root, cat, hx, hz, false);
        }

        // ------------------------------------------------------------------
        // xmas-05: Symmetrical Twin Banks + Wind Bridge over Frozen River
        // ------------------------------------------------------------------
        private static void BuildXmas05(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildArcticWaterPlane(root, new Vector3(0f, -0.34f, 0f), new Vector3(48f, 0.14f, 40f));
            BuildOuterSnowBanks(root, hx, hz, includeNorthBank: true);

            // Islands widened 4.85 -> 5.08: bank floor edges at |x| = 1.36, trimming the
            // river gap 3.00m -> 2.72m so cross-river throws land with margin (8-2 precedent).
            BuildMarketIsland(root, "SymBank_L", -3.90f, 0f, 5.08f, hz * 2f + 0.3f);
            BuildMarketIsland(root, "SymBank_R", 3.90f, 0f, 5.08f, hz * 2f + 0.3f);

            // Central Timber + Snow Bridge (x in [-1.55, 1.55], z in [-0.92, 0.92])
            SlabMat(root, "WindBridgeDeck", new Vector3(0f, -0.06f, 0f), new Vector3(3.30f, 0.12f, 1.92f),
                TimberPlankMat("#8E5E3A", 1.8f, 1.2f, 0.30f, 0.85f));
            for (int i = -4; i <= 4; i++)
                SlabMat(root, $"BridgePlank_{i}", new Vector3(i * 0.35f, 0.006f, 0f), new Vector3(0.28f, 0.015f, 1.84f),
                    TimberPlankMat(i % 2 == 0 ? "#A06D46" : "#875938", 0.45f, 1.1f, 0.28f, 0.72f));
            foreach (float bx in new[] { -1.52f, 1.52f })
            foreach (float bz in new[] { -0.96f, 0.96f })
            {
                Slab(root, "BridgePost", new Vector3(bx, 0.24f, bz), new Vector3(0.22f, 0.48f, 0.22f), "#6C4226", 0.30f);
                SlabMat(root, "BridgePostSnow", new Vector3(bx, 0.50f, bz), new Vector3(0.25f, 0.08f, 0.25f), SnowMat("#E2EEF9", 0.6f, 0.6f, 0.44f));
            }

            SpawnIceBlock(root, cat, "RiverIce_N1", new Vector3(-0.35f, -0.38f, 2.55f), new Vector3(1.15f, 0.32f, 1.05f));
            SpawnIceBlock(root, cat, "RiverIce_N2", new Vector3(0.45f, -0.38f, 3.85f), new Vector3(0.95f, 0.28f, 0.85f));
            SpawnIceBlock(root, cat, "RiverIce_S1", new Vector3(0.25f, -0.38f, -2.65f), new Vector3(1.25f, 0.32f, 0.95f));

            // Stalls facing forward (180 deg) on north snowbanks!
            SpawnProp(root, cat?.winterMarketStallFbx, "SymStall_L", new Vector3(-3.9f, -0.02f, hz + 1.65f), 180f, 0.96f);
            SpawnProp(root, cat?.winterMarketStallFbx, "SymStall_R", new Vector3(3.9f, -0.02f, hz + 1.65f), 180f, 0.96f);
            SpawnWarmLight(root, "SymGlow_L", new Vector3(-3.9f, 1.50f, hz + 1.25f), 1.8f, 5.5f);
            SpawnWarmLight(root, "SymGlow_R", new Vector3(3.9f, 1.50f, hz + 1.25f), 1.8f, 5.5f);
            SpawnIcicleRow(root, cat, new Vector3(-3.9f, 2.30f, hz + 0.72f), 3, 0.80f);
            SpawnIcicleRow(root, cat, new Vector3(3.9f, 2.30f, hz + 0.72f), 3, 0.80f);

            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-hx - 1.7f, -0.03f, hz + 0.8f), 15f, 1.12f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(hx + 1.7f, -0.03f, hz + 0.8f), -15f, 1.12f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_W", new Vector3(-hx - 1.55f, -0.03f, -0.8f), 45f, 0.96f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_E", new Vector3(hx + 1.55f, -0.03f, -0.8f), -45f, 0.96f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_L", new Vector3(-2.15f, -0.02f, hz + 1.1f), 10f, 1.0f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_R", new Vector3(2.15f, -0.02f, hz + 1.1f), -10f, 1.0f);

            SpawnStreetLampWithLight(root, cat, "Lamp_Bridge_NW", new Vector3(-1.68f, 0f, 1.35f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_Bridge_NE", new Vector3(1.68f, 0f, 1.35f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 1.05f, -0.03f, -hz + 0.3f), 1.9f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 1.05f, -0.03f, -hz + 0.3f), 1.9f);

            SpawnForestRing(root, cat, hx, hz, false);
        }

        // ------------------------------------------------------------------
        // xmas-06: Wonderland 1 — Button-Swap Glacial Kitchen + Wide Arched Bunkers
        // ------------------------------------------------------------------
        private static void BuildXmas06(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildArcticWaterPlane(root, new Vector3(0f, -0.52f, 0f), new Vector3(54f, 0.14f, 44f));
            BuildOuterSnowBanks(root, hx + 0.3f, hz, includeNorthBank: true);
            // Center north snow shelf supporting the wide snow bunker cleanly
            SlabMat(root, "BunkerPad_N", new Vector3(0f, -0.10f, hz + 1.75f), new Vector3(6.2f, 0.24f, 3.6f), SnowMat("#D8E8F8", 2.4f, 1.5f, 0.38f));

            BuildWonderlandFloor(root, "GlacialDeck", 0f, 0f, hx * 2f + 0.4f, hz * 2f + 0.4f);

            // Upgraded wide 3.8m arched Snow Bunkers housing the 3 swappable reserve stations completely inside!
            SpawnProp(root, cat?.winterSnowBunkerFbx, "SnowBunker_N", new Vector3(0f, -0.02f, hz + 1.55f), 0f, 1.0f);
            SpawnIcicleRow(root, cat, new Vector3(0f, 1.56f, hz + 0.56f), 4, 0.84f);
            SpawnProp(root, cat?.winterSnowBunkerFbx, "SnowBunker_S", new Vector3(0f, -0.02f, -hz - 1.55f), 180f, 1.0f);

            // Translucent glacial ice blocks framing the arena corners (Decision ②)
            SpawnIceBlock(root, cat, "Glacier_NW1", new Vector3(-hx - 1.2f, -0.04f, hz + 0.7f), new Vector3(1.55f, 1.45f, 1.45f));
            SpawnIceBlock(root, cat, "Glacier_NW2", new Vector3(-hx - 2.3f, -0.04f, hz - 0.6f), new Vector3(1.25f, 1.05f, 1.20f));
            SpawnIceBlock(root, cat, "Glacier_NE1", new Vector3(hx + 1.2f, -0.04f, hz + 0.7f), new Vector3(1.55f, 1.45f, 1.45f));
            SpawnIceBlock(root, cat, "Glacier_NE2", new Vector3(hx + 2.3f, -0.04f, hz - 0.6f), new Vector3(1.25f, 1.05f, 1.20f));
            SpawnIceBlock(root, cat, "Glacier_SW", new Vector3(-hx - 1.3f, -0.04f, -hz - 0.2f), new Vector3(1.30f, 0.95f, 1.25f));
            SpawnIceBlock(root, cat, "Glacier_SE", new Vector3(hx + 1.3f, -0.04f, -hz - 0.2f), new Vector3(1.30f, 0.95f, 1.25f));

            // Cozy Wonderland cabins rotated 180 deg so glowing golden windows & doors face camera!
            SpawnProp(root, cat?.winterCabinSmallFbx, "Cabin_NW", new Vector3(-hx - 3.3f, -0.03f, hz + 2.1f), 205f, 1.05f);
            SpawnProp(root, cat?.winterCabinSmallFbx, "Cabin_NE", new Vector3(hx + 3.3f, -0.03f, hz + 2.1f), 155f, 1.05f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_W", new Vector3(-hx - 1.95f, -0.03f, 0.8f), 15f, 1.15f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_E", new Vector3(hx + 1.95f, -0.03f, 0.8f), -15f, 1.15f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_NW", new Vector3(-3.3f, -0.02f, hz + 1.15f), 22f, 0.96f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_NE", new Vector3(3.3f, -0.02f, hz + 1.15f), -22f, 0.96f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_N", new Vector3(-2.3f, -0.02f, hz + 0.90f), 10f, 1.1f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "Candy_N2", new Vector3(2.3f, -0.02f, hz + 0.90f), -10f, 1.1f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-hx - 0.9f, -0.02f, 2.8f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(hx + 0.9f, -0.02f, 2.8f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 0.9f, -0.02f, -2.8f), 2.1f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 0.9f, -0.02f, -2.8f), 2.1f);

            SpawnForestRing(root, cat, hx, hz, true);
        }

        // ------------------------------------------------------------------
        // xmas-08: Wonderland 2 — 2-Tier Snow Chalet + 2 Stairs + Edge Pits
        // ------------------------------------------------------------------
        private static void BuildXmas08(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildArcticWaterPlane(root, new Vector3(0f, -1.65f, 0f), new Vector3(58f, 0.14f, 48f));

            // Lower Tier Deck (y = 0, z in [-4.3, -0.55], x in [-6.2, 6.2])
            BuildWonderlandFloor(root, "ChaletLowerDeck", 0f, -2.42f, hx * 2f + 0.4f, 3.95f);

            // Upper Tier Balcony (y = 1.15m, z in [0.95, 4.3], x in [-3.45, 3.45])
            SlabMat(root, "ChaletUpperSupport", new Vector3(0f, 0.54f, 2.62f), new Vector3(7.15f, 1.12f, 3.45f),
                TexturedMat("ChaletSupport", _activeCatalog?.winterMarketWoodAlbedo, _activeCatalog?.winterMarketWoodNormal, Oc2Palette.Hex("#6C5244"), 3.2f, 1.2f, 0.28f, 0f, 0.80f));
            SlabMat(root, "ChaletUpperFloor", new Vector3(0f, 1.10f, 2.62f), new Vector3(7.20f, 0.12f, 3.55f),
                TimberPlankMat("#9A6942", 3.1f, 1.65f, 0.32f, 0.88f));
            SlabMat(root, "ChaletUpperSnowEdge", new Vector3(0f, 1.12f, 0.90f), new Vector3(7.24f, 0.12f, 0.16f),
                SnowMat("#E2EFFA", 3.2f, 0.4f, 0.44f));
            SpawnIcicleRow(root, cat, new Vector3(-2.1f, 1.08f, 0.86f), 3, 0.72f);
            SpawnIcicleRow(root, cat, new Vector3(2.1f, 1.08f, 0.86f), 3, 0.72f);
            SpawnProp(root, cat?.winterWreathAndSockFbx, "BalconyWreath", new Vector3(0f, 0.35f, 0.82f), 0f, 0.95f);

            // Twin Snowy Wooden Staircases connecting Lower <-> Upper
            BuildStaircase(root, "Stairs_W", -3.95f, -0.55f, 1.35f, 1.25f, 1.15f);
            BuildStaircase(root, "Stairs_E", 3.95f, -0.55f, 1.35f, 1.25f, 1.15f);
            Slab(root, "Landing_W", new Vector3(-3.95f, 0.56f, 1.85f), new Vector3(1.25f, 1.16f, 1.08f), "#7A5236", 0.30f);
            Slab(root, "Landing_E", new Vector3(3.95f, 0.56f, 1.85f), new Vector3(1.25f, 1.16f, 1.08f), "#7A5236", 0.30f);

            // Distinct deep glacial corner pit chasms (NW & NE) so fall hazards read at a glance!
            Slab(root, "PitChasm_NW", new Vector3(-5.85f, -0.62f, 2.25f), new Vector3(2.45f, 0.12f, 3.35f), "#132948", 0.45f);
            Slab(root, "PitChasm_NE", new Vector3(5.85f, -0.62f, 2.25f), new Vector3(2.45f, 0.12f, 3.35f), "#132948", 0.45f);
            SpawnIceBlock(root, cat, "PitRim_NW", new Vector3(-5.65f, -0.45f, 3.95f), new Vector3(2.1f, 1.1f, 0.85f));
            SpawnIceBlock(root, cat, "PitRim_NE", new Vector3(5.65f, -0.45f, 3.95f), new Vector3(2.1f, 1.1f, 0.85f));

            // Cozy mountain lodge rotated 180 deg so glowing golden windows & chalet door face camera!
            SpawnProp(root, cat?.winterCabinSmallFbx, "ChaletLodge_N", new Vector3(0f, 1.05f, hz + 1.95f), 180f, 1.18f);
            SpawnWarmLight(root, "ChaletLodgeGlow", new Vector3(0f, 2.45f, hz + 1.15f), 2.2f, 7.0f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NW", new Vector3(-4.2f, 1.05f, hz + 1.25f), 20f, 1.12f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "HeroTree_NE", new Vector3(4.2f, 1.05f, hz + 1.25f), -20f, 1.12f);
            SpawnProp(root, cat?.winterSnowmanFbx, "Snowman_W", new Vector3(-hx - 1.5f, -0.15f, -2.5f), 45f, 1.0f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "Gifts_E", new Vector3(hx + 1.4f, -0.15f, -2.5f), -35f, 1.05f);

            SpawnStreetLampWithLight(root, cat, "Lamp_Upper_W", new Vector3(-3.6f, 1.15f, hz + 0.2f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_Upper_E", new Vector3(3.6f, 1.15f, hz + 0.2f), 2.4f);
            SpawnStreetLampWithLight(root, cat, "Lamp_Lower_W", new Vector3(-hx - 0.85f, -0.05f, -1.0f), 2.1f);
            SpawnStreetLampWithLight(root, cat, "Lamp_Lower_E", new Vector3(hx + 0.85f, -0.05f, -1.0f), 2.1f);

            SpawnForestRing(root, cat, hx, hz, true);
        }

        // ------------------------------------------------------------------
        // xmas-10: Wonderland Finale — Frozen River + Cannon + Ice Floe + Portal + Toy Train
        // ------------------------------------------------------------------
        private static void BuildXmas10(Transform root, KitchenCourseSpec course, Oc2AssetCatalog cat)
        {
            float hx = course.halfX, hz = course.halfZ;
            BuildArcticWaterPlane(root, new Vector3(0f, -0.34f, 0f), new Vector3(58f, 0.14f, 46f));
            BuildOuterSnowBanks(root, hx, hz, includeNorthBank: true);

            BuildWonderlandFloor(root, "FinaleBank_L", -4.22f, 0f, 4.60f, hz * 2f + 0.4f);
            BuildWonderlandFloor(root, "FinaleBank_R", 4.22f, 0f, 4.60f, hz * 2f + 0.4f);

            // Translucent glacial ice cliffs framing the river banks
            SpawnIceBlock(root, cat, "FinaleGlacier_N1", new Vector3(-1.35f, -0.15f, hz + 1.3f), new Vector3(1.5f, 1.35f, 1.3f));
            SpawnIceBlock(root, cat, "FinaleGlacier_N2", new Vector3(1.35f, -0.15f, hz + 1.3f), new Vector3(1.5f, 1.35f, 1.3f));
            SpawnIceBlock(root, cat, "FinaleGlacier_S1", new Vector3(-1.25f, -0.26f, -hz - 1.3f), new Vector3(1.4f, 0.85f, 1.2f));
            SpawnIceBlock(root, cat, "FinaleGlacier_S2", new Vector3(1.25f, -0.26f, -hz - 1.3f), new Vector3(1.4f, 0.85f, 1.2f));

            // Cozy cabins rotated 180 deg so warm glowing windows & festive doors face camera!
            SpawnProp(root, cat?.winterCabinSmallFbx, "FinaleCabin_NW", new Vector3(-4.5f, -0.02f, hz + 1.95f), 192f, 1.08f);
            SpawnProp(root, cat?.winterCabinSmallFbx, "FinaleCabin_NE", new Vector3(4.5f, -0.02f, hz + 1.95f), 168f, 1.08f);
            SpawnWarmLight(root, "FinaleCabinGlow_L", new Vector3(-4.5f, 1.55f, hz + 1.15f), 2.0f, 6.0f);
            SpawnWarmLight(root, "FinaleCabinGlow_R", new Vector3(4.5f, 1.55f, hz + 1.15f), 2.0f, 6.0f);
            SpawnIcicleRow(root, cat, new Vector3(-4.5f, 2.28f, hz + 1.02f), 3, 0.82f);
            SpawnIcicleRow(root, cat, new Vector3(4.5f, 2.28f, hz + 1.02f), 3, 0.82f);

            // Central north snowbridge platform for Santa & Reindeer!
            SlabMat(root, "SantaStageSnow", new Vector3(0.3f, -0.10f, hz + 2.55f), new Vector3(5.6f, 0.24f, 2.2f), SnowMat("#D8E8F8", 2.2f, 1.1f, 0.38f));
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "FinaleHeroTree_NW", new Vector3(-hx - 1.75f, -0.03f, hz + 0.7f), 10f, 1.24f);
            SpawnProp(root, cat?.winterDecoratedTreeFbx, "FinaleHeroTree_NE", new Vector3(hx + 1.75f, -0.03f, hz + 0.7f), -10f, 1.24f);
            SpawnProp(root, cat?.winterSantaNpcFbx, "FinaleSanta", new Vector3(-0.7f, 0.02f, hz + 2.35f), 8f, 1.12f);
            SpawnProp(root, cat?.winterReindeerFbx, "FinaleReindeer_1", new Vector3(0.75f, 0.02f, hz + 2.25f), -25f, 1.08f);
            SpawnProp(root, cat?.winterReindeerFbx, "FinaleReindeer_2", new Vector3(1.90f, 0.02f, hz + 2.50f), -18f, 1.02f);
            SpawnProp(root, cat?.winterSantaToySackFbx, "FinaleToySack", new Vector3(-1.85f, 0.02f, hz + 2.15f), 22f, 1.12f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "FinaleGifts_W", new Vector3(-hx - 1.55f, -0.03f, -1.6f), 25f, 1.12f);
            SpawnProp(root, cat?.winterGiftBoxSetFbx, "FinaleGifts_E", new Vector3(hx + 1.55f, -0.03f, -1.6f), -25f, 1.12f);
            SpawnProp(root, cat?.winterSnowmanFbx, "FinaleSnowman_W", new Vector3(-hx - 1.65f, -0.03f, 0.8f), 55f, 1.02f);
            SpawnProp(root, cat?.winterSnowmanFbx, "FinaleSnowman_E", new Vector3(hx + 1.65f, -0.03f, 0.8f), -55f, 1.02f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "FinaleCandy_W", new Vector3(-2.3f, -0.02f, hz + 0.85f), 15f, 1.15f);
            SpawnProp(root, cat?.winterCandyCaneFbx, "FinaleCandy_E", new Vector3(2.3f, -0.02f, hz + 0.85f), -15f, 1.15f);

            Slab(root, "TrainTrack_N", new Vector3(0f, -0.10f, hz + 3.75f), new Vector3(hx * 2f + 6.4f, 0.05f, 0.45f), "#5E422C", 0.35f);

            SpawnStreetLampWithLight(root, cat, "Lamp_NW", new Vector3(-2.15f, 0f, hz + 0.1f), 2.5f);
            SpawnStreetLampWithLight(root, cat, "Lamp_NE", new Vector3(2.15f, 0f, hz + 0.1f), 2.5f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SW", new Vector3(-hx - 0.95f, -0.03f, -hz + 0.2f), 2.1f);
            SpawnStreetLampWithLight(root, cat, "Lamp_SE", new Vector3(hx + 0.95f, -0.03f, -hz + 0.2f), 2.1f);

            SpawnForestRing(root, cat, hx, hz, true);
        }

        // ------------------------------------------------------------------
        // Shared Architectural Builders
        // ------------------------------------------------------------------

        private static void BuildBrassSledTracks(Transform root, string prefix, float cx, float cz, float spanX, float zNorth, float zSouth)
        {
            // Recessed timber sleepers + twin gleaming brass guide rails
            int ties = Mathf.Max(5, Mathf.RoundToInt(spanX / 0.48f));
            for (int i = 0; i < ties; i++)
            {
                float tx = cx - spanX * 0.5f + (i + 0.5f) * (spanX / ties);
                Slab(root, $"{prefix}_Tie_{i}", new Vector3(tx, 0.008f, cz),
                    new Vector3(0.14f, 0.016f, Mathf.Abs(zNorth - zSouth) + 0.65f), "#5C3D26", 0.28f);
            }
            Slab(root, $"{prefix}_RailN", new Vector3(cx, 0.020f, zNorth), new Vector3(spanX + 0.25f, 0.034f, 0.12f), "#C99A3B", 0.65f, 0.65f);
            Slab(root, $"{prefix}_RailS", new Vector3(cx, 0.020f, zSouth), new Vector3(spanX + 0.25f, 0.034f, 0.12f), "#C99A3B", 0.65f, 0.65f);
        }

        private static void BuildMarketIsland(Transform root, string name, float cx, float cz, float w, float d)
        {
            var baseMat = TexturedMat("MarketBase", _activeCatalog?.winterMarketWoodAlbedo, _activeCatalog?.winterMarketWoodNormal,
                Oc2Palette.Hex("#6C5649"), Mathf.Max(1.5f, w * 0.35f), 0.7f, 0.26f, 0f, 0.80f);
            SlabMat(root, name + "_Base", new Vector3(cx, -0.22f, cz), new Vector3(w + 0.26f, 0.34f, d + 0.26f), baseMat);

            float tileX = Mathf.Max(1.6f, w * 0.45f);
            float tileZ = Mathf.Max(1.6f, d * 0.45f);
            var cobbleMat = CobbleMat("#9B7352", tileX, tileZ, 0.32f, 0.92f);
            SlabMat(root, name + "_Floor", new Vector3(cx, -0.04f, cz), new Vector3(w, 0.08f, d), cobbleMat);

            // Only build fallback checkerboard cubes when cobblestone PBR texture is absent
            if (_activeCatalog == null || _activeCatalog.winterCobbleAlbedo == null)
            {
                int cols = Mathf.Max(2, Mathf.RoundToInt(w / 1.15f));
                int rows = Mathf.Max(2, Mathf.RoundToInt(d / 1.15f));
                float tw = w / cols, td = d / rows;
                for (int ix = 0; ix < cols; ix++)
                for (int iz = 0; iz < rows; iz++)
                {
                    if ((ix + iz) % 2 != 0) continue;
                    float px = cx - w * 0.5f + (ix + 0.5f) * tw;
                    float pz = cz - d * 0.5f + (iz + 0.5f) * td;
                    Slab(root, $"{name}_Tile_{ix}_{iz}", new Vector3(px, 0.004f, pz),
                        new Vector3(tw * 0.94f, 0.008f, td * 0.94f), "#886245", 0.28f);
                }
            }

            var snowRimH = SnowMat("#DCEBF8", Mathf.Max(1.5f, w * 0.4f), 0.4f, 0.44f, 0.55f);
            var snowRimV = SnowMat("#DCEBF8", 0.4f, Mathf.Max(1.5f, d * 0.4f), 0.44f, 0.55f);
            SlabMat(root, name + "_SnowN", new Vector3(cx, 0.015f, cz + d * 0.5f + 0.06f), new Vector3(w + 0.28f, 0.09f, 0.18f), snowRimH);
            SlabMat(root, name + "_SnowS", new Vector3(cx, 0.015f, cz - d * 0.5f - 0.06f), new Vector3(w + 0.28f, 0.09f, 0.18f), snowRimH);
            SlabMat(root, name + "_SnowW", new Vector3(cx - w * 0.5f - 0.06f, 0.015f, cz), new Vector3(0.18f, 0.09f, d + 0.28f), snowRimV);
            SlabMat(root, name + "_SnowE", new Vector3(cx + w * 0.5f + 0.06f, 0.015f, cz), new Vector3(0.18f, 0.09f, d + 0.28f), snowRimV);
        }

        private static void BuildWonderlandFloor(Transform root, string name, float cx, float cz, float w, float d)
        {
            SlabMat(root, name + "_IceBase", new Vector3(cx, -0.24f, cz), new Vector3(w + 0.28f, 0.38f, d + 0.28f),
                GlacierCliffMat("#5680AA", Mathf.Max(1.5f, w * 0.32f), 0.9f));

            float tileX = Mathf.Max(1.6f, w * 0.42f);
            float tileZ = Mathf.Max(1.6f, d * 0.42f);
            SlabMat(root, name + "_Deck", new Vector3(cx, -0.04f, cz), new Vector3(w, 0.08f, d),
                TimberPlankMat("#8C6344", tileX, tileZ, 0.34f, 0.90f));

            if (_activeCatalog == null || _activeCatalog.winterTimberPlankAlbedo == null)
            {
                int stripes = Mathf.Max(3, Mathf.RoundToInt(d / 0.85f));
                float step = d / stripes;
                for (int i = 0; i < stripes; i++)
                {
                    if (i % 2 != 0) continue;
                    float pz = cz - d * 0.5f + (i + 0.5f) * step;
                    Slab(root, $"{name}_Plank_{i}", new Vector3(cx, 0.004f, pz), new Vector3(w - 0.08f, 0.008f, step * 0.88f), "#7B5336", 0.26f);
                }
            }

            var frostRimH = SnowMat("#DCECF9", Mathf.Max(1.5f, w * 0.4f), 0.4f, 0.46f, 0.56f);
            var frostRimV = SnowMat("#DCECF9", 0.4f, Mathf.Max(1.5f, d * 0.4f), 0.46f, 0.56f);
            SlabMat(root, name + "_FrostN", new Vector3(cx, 0.018f, cz + d * 0.5f + 0.07f), new Vector3(w + 0.30f, 0.10f, 0.20f), frostRimH);
            SlabMat(root, name + "_FrostS", new Vector3(cx, 0.018f, cz - d * 0.5f - 0.07f), new Vector3(w + 0.30f, 0.10f, 0.20f), frostRimH);
            SlabMat(root, name + "_FrostW", new Vector3(cx - w * 0.5f - 0.07f, 0.018f, cz), new Vector3(0.20f, 0.10f, d + 0.30f), frostRimV);
            SlabMat(root, name + "_FrostE", new Vector3(cx + w * 0.5f + 0.07f, 0.018f, cz), new Vector3(0.20f, 0.10f, d + 0.30f), frostRimV);
        }

        private static void BuildStaircase(Transform root, string name, float cx, float zStart, float zEnd, float width, float height)
        {
            const int steps = 7;
            float dz = (zEnd - zStart) / steps;
            float dy = height / steps;
            var stepWoodA = TimberPlankMat("#956540", 0.85f, 0.35f, 0.32f, 0.80f);
            var stepWoodB = TimberPlankMat("#865836", 0.85f, 0.35f, 0.30f, 0.80f);
            var stepFrost = SnowMat("#E2EFFA", 0.9f, 0.25f, 0.45f, 0.50f);
            for (int i = 0; i < steps; i++)
            {
                float z = zStart + (i + 0.5f) * dz;
                float h = (i + 1) * dy;
                SlabMat(root, $"{name}_Step_{i}", new Vector3(cx, h * 0.5f, z), new Vector3(width, h, dz + 0.03f),
                    i % 2 == 0 ? stepWoodA : stepWoodB);
                SlabMat(root, $"{name}_Frost_{i}", new Vector3(cx, h + 0.008f, z - dz * 0.38f),
                    new Vector3(width * 0.96f, 0.016f, 0.055f), stepFrost);
            }
            float midZ = (zStart + zEnd) * 0.5f;
            float len = Mathf.Sqrt((zEnd - zStart) * (zEnd - zStart) + height * height);
            float pitch = -Mathf.Atan2(height, zEnd - zStart) * Mathf.Rad2Deg;
            foreach (float side in new[] { -width * 0.52f, width * 0.52f })
            {
                var rail = Slab(root, $"{name}_Rail", new Vector3(cx + side, height * 0.5f + 0.44f, midZ),
                    new Vector3(0.08f, 0.08f, len), "#5C3820", 0.30f);
                rail.transform.localRotation = Quaternion.Euler(pitch, 0f, 0f);
            }
        }

        private static void BuildWaterPuddleVisual(Transform root, string name, Vector3 pos, float radius)
        {
            // Organic frost-stone ringed arctic pond using flattened spheres (smooth shading, ZERO wagon-wheel cylinder facets!)
            var snowRing = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            snowRing.name = name + "_SnowEdge";
            Object.DestroyImmediate(snowRing.GetComponent<Collider>());
            snowRing.transform.SetParent(root, false);
            snowRing.transform.localPosition = pos + new Vector3(0f, 0.004f, 0f);
            snowRing.transform.localScale = new Vector3(radius * 2.22f, 0.035f, radius * 2.12f);
            snowRing.GetComponent<Renderer>().sharedMaterial = SnowMat("#DCECFB", 1.6f, 1.6f, 0.48f, 0.52f);

            var deepWater = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            deepWater.name = name + "_DeepWater";
            Object.DestroyImmediate(deepWater.GetComponent<Collider>());
            deepWater.transform.SetParent(root, false);
            deepWater.transform.localPosition = pos + new Vector3(0f, 0.014f, 0f);
            deepWater.transform.localScale = new Vector3(radius * 1.92f, 0.025f, radius * 1.84f);
            deepWater.GetComponent<Renderer>().sharedMaterial = TexturedMat("PuddleWater",
                _activeCatalog?.winterArcticWaterAlbedo, _activeCatalog?.winterArcticWaterNormal,
                _activeCatalog?.winterArcticWaterAlbedo != null ? new Color(0.85f, 0.94f, 1f, 1f) : Oc2Palette.Hex("#12446B"),
                1.4f, 1.4f, 0.52f, 0.06f, 0.65f);

            var sheen = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            sheen.name = name + "_IceSheen";
            Object.DestroyImmediate(sheen.GetComponent<Collider>());
            sheen.transform.SetParent(root, false);
            sheen.transform.localPosition = pos + new Vector3(-0.08f, 0.024f, 0.06f);
            sheen.transform.localScale = new Vector3(radius * 1.10f, 0.014f, radius * 0.95f);
            sheen.GetComponent<Renderer>().sharedMaterial = SolidMat("#3595D0", 0.55f, 0.05f, "#185985", 0.6f);

            // Tiny frosty snow/ice pebbles dotting the rim for natural stylized silhouette
            for (int i = 0; i < 8; i++)
            {
                float a = (i / 8f) * Mathf.PI * 2f + 0.25f;
                var stone = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                stone.name = $"{name}_RimStone_{i}";
                Object.DestroyImmediate(stone.GetComponent<Collider>());
                stone.transform.SetParent(root, false);
                stone.transform.localPosition = pos + new Vector3(Mathf.Cos(a) * radius * 0.98f, 0.03f, Mathf.Sin(a) * radius * 0.94f);
                float sc = 0.14f + (i % 3) * 0.04f;
                stone.transform.localScale = new Vector3(sc * 1.3f, sc * 0.65f, sc);
                stone.GetComponent<Renderer>().sharedMaterial = i % 2 == 0
                    ? SnowMat("#E2EFFA", 0.8f, 0.8f, 0.48f)
                    : GlacierCliffMat("#9EC8E8", 0.8f, 0.8f);
            }
        }

        private static void BuildArcticWaterPlane(Transform root, Vector3 pos, Vector3 scale)
        {
            var water = GameObject.CreatePrimitive(PrimitiveType.Cube);
            water.name = "ArcticWaterSurface";
            Object.DestroyImmediate(water.GetComponent<Collider>());
            water.transform.SetParent(root, false);
            water.transform.localPosition = pos;
            water.transform.localScale = scale;
            water.GetComponent<Renderer>().sharedMaterial = GetArcticWaterMaterial();
        }

        private static void SpawnForestRing(Transform root, Oc2AssetCatalog cat, float hx, float hz, bool dense)
        {
            if (cat == null || cat.winterPineTreeSnowFbx == null) return;
            Vector3[] spots =
            {
                new Vector3(-hx - 3.6f, -0.05f, hz + 3.4f),
                new Vector3(-hx - 5.2f, -0.05f, 1.2f),
                new Vector3(-hx - 4.4f, -0.05f, -3.4f),
                new Vector3(hx + 3.6f, -0.05f, hz + 3.4f),
                new Vector3(hx + 5.2f, -0.05f, 1.2f),
                new Vector3(hx + 4.4f, -0.05f, -3.4f),
                new Vector3(-2.6f, -0.05f, hz + 4.4f),
                new Vector3(2.6f, -0.05f, hz + 4.4f),
                new Vector3(-6.8f, -0.05f, hz + 1.8f),
                new Vector3(6.8f, -0.05f, hz + 1.8f),
            };
            int count = dense ? spots.Length : 8;
            for (int i = 0; i < count; i++)
            {
                float sc = 0.95f + (i % 3) * 0.22f;
                SpawnProp(root, cat.winterPineTreeSnowFbx, $"SnowPine_{i}", spots[i], i * 47f, sc);
            }
        }

        private static void BuildFestiveGarlands(Transform root, KitchenCourseSpec course, bool wonderland)
        {
            float hx = course.halfX + 0.9f;
            float hz = course.halfZ + 0.65f;
            string[] bulbColors = { "#FF3B3B", "#FFD24A", "#3AE374", "#45D4FF" };
            int bulbCount = 15;
            Vector3 prevPos = Vector3.zero;
            for (int i = 0; i < bulbCount; i++)
            {
                float t = (float)i / (bulbCount - 1);
                float x = Mathf.Lerp(-hx, hx, t);
                float sag = -Mathf.Sin(t * Mathf.PI) * 0.42f;
                float y = (wonderland ? 2.85f : 2.65f) + sag;
                Vector3 pos = new Vector3(x, y, hz);

                var bulb = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                bulb.name = $"GarlandBulb_{i}";
                Object.DestroyImmediate(bulb.GetComponent<Collider>());
                bulb.transform.SetParent(root, false);
                bulb.transform.localPosition = pos;
                bulb.transform.localScale = Vector3.one * 0.13f;
                string col = bulbColors[i % bulbColors.Length];
                bulb.GetComponent<Renderer>().sharedMaterial = SolidMat(col, 0.2f, 0f, col, 2.2f);

                if (i > 0)
                {
                    Vector3 mid = (prevPos + pos) * 0.5f + Vector3.up * 0.06f;
                    Vector3 diff = pos - prevPos;
                    var wire = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    wire.name = $"GarlandWire_{i}";
                    Object.DestroyImmediate(wire.GetComponent<Collider>());
                    wire.transform.SetParent(root, false);
                    wire.transform.localPosition = mid;
                    wire.transform.localRotation = Quaternion.LookRotation(diff.normalized);
                    wire.transform.localScale = new Vector3(0.025f, 0.025f, diff.magnitude);
                    wire.GetComponent<Renderer>().sharedMaterial = SolidMat("#262D38", 0.3f);
                }
                prevPos = pos;
            }
        }

        private static void BuildFallingSnow(Transform root, KitchenCourseSpec course, bool wonderland)
        {
            var go = new GameObject("WinterSnowfall");
            go.transform.SetParent(root, false);
            go.transform.localPosition = new Vector3(0f, 6.8f, 0.5f);

            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.loop = true;
            main.prewarm = true;
            main.startLifetime = new ParticleSystem.MinMaxCurve(8.5f, 11.5f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.04f, 0.12f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.055f, 0.105f);
            main.startColor = new Color(0.95f, 0.98f, 1.0f, 0.80f);
            main.maxParticles = wonderland ? 520 : 340;
            main.simulationSpace = ParticleSystemSimulationSpace.World;

            var emission = ps.emission;
            emission.rateOverTime = wonderland ? 58f : 36f;

            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(course.halfX * 2f + 9f, 0.5f, course.halfZ * 2f + 9f);

            var vel = ps.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(0.18f, 0.42f);
            vel.y = new ParticleSystem.MinMaxCurve(-0.78f, -0.45f);
            vel.z = new ParticleSystem.MinMaxCurve(-0.18f, 0.12f);

            var ren = go.GetComponent<ParticleSystemRenderer>();
            Shader pShader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Particles/Standard Unlit");
            if (pShader != null)
            {
                var pMat = new Material(pShader) { name = "M_WinterSnowParticle" };
                pMat.SetFloat("_Surface", 1f);
                pMat.SetFloat("_Blend", 0f);
                pMat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                pMat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                pMat.SetFloat("_ZWrite", 0f);
                pMat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                pMat.renderQueue = (int)RenderQueue.Transparent + 10;
                pMat.SetColor("_BaseColor", new Color(0.96f, 0.98f, 1f, 0.88f));
                pMat.SetTexture("_BaseMap", GetSoftSnowflakeTexture());
                ren.sharedMaterial = pMat;
            }
            ren.shadowCastingMode = ShadowCastingMode.Off;
            ren.receiveShadows = false;
        }

        // ------------------------------------------------------------------
        // Prop Spawners
        // ------------------------------------------------------------------

        internal static GameObject SpawnIceBlock(Transform parent, Oc2AssetCatalog cat, string name, Vector3 pos, Vector3 scale)
        {
            GameObject go;
            if (cat != null && cat.winterIceBlockFbx != null)
            {
                go = Object.Instantiate(cat.winterIceBlockFbx, parent);
                go.name = name;
                foreach (var c in go.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                go.transform.localPosition = pos;
                go.transform.localScale = scale;
            }
            else
            {
                go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                go.name = name;
                Object.DestroyImmediate(go.GetComponent<Collider>());
                go.transform.SetParent(parent, false);
                go.transform.localPosition = pos + Vector3.up * (scale.y * 0.5f);
                go.transform.localScale = scale;
            }
            var iceMat = GetTranslucentIceMaterial();
            if (iceMat != null)
            {
                foreach (var r in go.GetComponentsInChildren<Renderer>(true))
                    r.sharedMaterial = iceMat;
            }
            return go;
        }

        private static void SpawnIcicleRow(Transform parent, Oc2AssetCatalog cat, Vector3 centerPos, int count, float spacing)
        {
            if (cat == null || cat.winterIcicleClusterFbx == null) return;
            var mat = GetIcicleMaterial();
            float startX = centerPos.x - (count - 1) * spacing * 0.5f;
            for (int i = 0; i < count; i++)
            {
                var ic = Object.Instantiate(cat.winterIcicleClusterFbx, parent);
                ic.name = $"Icicle_{i}";
                foreach (var c in ic.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
                ic.transform.localPosition = new Vector3(startX + i * spacing, centerPos.y, centerPos.z);
                float lenScale = (i % 3) switch { 0 => 0.45f, 1 => 0.65f, _ => 0.35f };
                ic.transform.localScale = new Vector3(0.85f, lenScale, 0.85f);
                if (mat != null)
                {
                    foreach (var r in ic.GetComponentsInChildren<Renderer>(true))
                        r.sharedMaterial = mat;
                }
            }
        }

        private static void SpawnWarmLight(Transform parent, string name, Vector3 pos, float intensity, float range)
        {
            var lgo = new GameObject(name);
            lgo.transform.SetParent(parent, false);
            lgo.transform.localPosition = pos;
            var light = lgo.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = Oc2Palette.Hex("#FFC670");
            light.intensity = intensity;
            light.range = range;
            light.shadows = LightShadows.None;
        }

        private static void SpawnStreetLampWithLight(Transform parent, Oc2AssetCatalog cat, string name, Vector3 pos, float intensity)
        {
            SpawnProp(parent, cat?.winterStreetLampFbx, name, pos, 0f, 1.0f);
            SpawnWarmLight(parent, name + "_PointLight", pos + new Vector3(0f, 2.15f, 0f), intensity, 8.0f);
        }

        internal static GameObject SpawnProp(Transform parent, GameObject prefab, string name, Vector3 pos, float yawDeg, float scale)
        {
            if (prefab == null) return null;
            var go = Object.Instantiate(prefab, parent);
            go.name = name;
            foreach (var c in go.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
            EnsureUrpLitPreservingMaterials(go);
            go.transform.localPosition = pos;
            go.transform.localRotation = Quaternion.Euler(0f, yawDeg, 0f);
            go.transform.localScale = Vector3.one * scale;
            if (go.GetComponentInChildren<Animator>(true) != null && _activeCatalog != null)
            {
                var ctrl = _activeCatalog.santaNpcAnimatorController != null
                    ? _activeCatalog.santaNpcAnimatorController
                    : _activeCatalog.dinerAnimatorController;
                Oc2DinerLifeController.Attach(go, ctrl);
            }
            return go;
        }

        internal static void EnsureUrpLitPreservingMaterials(GameObject root, Oc2AssetCatalog catalog = null)
        {
            if (catalog != null) BindCatalog(catalog);
            Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
            if (urpLit == null || root == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null) continue;
                    string mn = m.name ?? "";
                    if (mn.Contains("IceTranslucent"))
                    {
                        mats[i] = GetTranslucentIceMaterial();
                        changed = true;
                        continue;
                    }
                    if (mn.Contains("IcicleGlass"))
                    {
                        mats[i] = GetIcicleMaterial();
                        changed = true;
                        continue;
                    }

                    bool needsUpgrade = m.shader == null || !m.shader.name.Contains("Universal Render Pipeline");
                    bool wantsPbrDetail = _activeCatalog != null && (mn.StartsWith("M_Winter_") || mn.StartsWith("M_WM_"));
                    if (!needsUpgrade && !wantsPbrDetail) continue;

                    Color baseCol = m.HasProperty("_BaseColor") ? m.GetColor("_BaseColor")
                        : (m.HasProperty("_Color") ? m.GetColor("_Color") : Color.white);
                    float smooth = m.HasProperty("_Smoothness") ? m.GetFloat("_Smoothness") : 0.35f;
                    float metal = m.HasProperty("_Metallic") ? m.GetFloat("_Metallic") : 0f;

                    string cacheKey = $"FBX|{mn}|{ColorUtility.ToHtmlStringRGBA(baseCol)}|{_activeCatalog != null}";
                    if (MatCache.TryGetValue(cacheKey, out var cached) && cached != null)
                    {
                        mats[i] = cached;
                        changed = true;
                        continue;
                    }

                    var nm = new Material(urpLit) { name = mn + "_URP_PBR" };
                    nm.SetColor("_BaseColor", baseCol);
                    nm.SetFloat("_Smoothness", smooth);
                    nm.SetFloat("_Metallic", metal);

                    // Bind domain-matched procedural PBR albedo + tangent-space normal maps onto Blender Winter FBXs
                    if (_activeCatalog != null)
                    {
                        ApplyWinterPbrTexturesToMaterial(nm, mn, baseCol);
                    }

                    bool isEmissive = mn.Contains("Glow") || mn.Contains("Bulb") || mn.Contains("Portal")
                        || mn.Contains("Star") || mn.Contains("Fire") || mn.Contains("BtnRed") || mn.Contains("Window");
                    if (isEmissive)
                    {
                        nm.EnableKeyword("_EMISSION");
                        Color emCol = m.HasProperty("_EmissionColor") && m.GetColor("_EmissionColor").maxColorComponent > 0.05f
                            ? m.GetColor("_EmissionColor")
                            : baseCol * 1.45f;
                        nm.SetColor("_EmissionColor", emCol);
                    }

                    MatCache[cacheKey] = nm;
                    mats[i] = nm;
                    changed = true;
                }
                if (changed) r.sharedMaterials = mats;
            }
        }

        private static void ApplyWinterPbrTexturesToMaterial(Material nm, string mn, Color baseCol)
        {
            Texture2D alb = null, nrm = null;
            float tile = 2.0f;
            float bump = 0.72f;
            bool replaceWithFullColorAlbedo = false;

            if (mn.Contains("WM_WinterSnow") || mn.Contains("WM_WinterRidgeSnow") || mn.Contains("Snow"))
            {
                alb = _activeCatalog.winterSnowAlbedo;
                nrm = _activeCatalog.winterSnowNormal;
                tile = mn.StartsWith("M_WM_") ? 3.2f : 2.0f;
                bump = 0.56f;
                replaceWithFullColorAlbedo = true;
            }
            else if (mn.Contains("GlacierCliff") || mn.Contains("IceShoreFoam"))
            {
                alb = _activeCatalog.winterIceCrystalAlbedo;
                nrm = _activeCatalog.winterIceCrystalNormal;
                tile = 3.0f;
                bump = 0.78f;
                replaceWithFullColorAlbedo = true;
            }
            else if (mn.Contains("Timber") || mn.Contains("Wood") || mn.Contains("Bark") || mn.Contains("Pier"))
            {
                alb = _activeCatalog.winterMarketWoodAlbedo;
                nrm = _activeCatalog.winterMarketWoodNormal;
                tile = mn.StartsWith("M_WM_") ? 2.4f : 1.9f;
                bump = 0.82f;
            }
            else if (mn.Contains("Pine") || mn.Contains("Wreath"))
            {
                alb = _activeCatalog.winterPineNeedlesAlbedo;
                nrm = _activeCatalog.winterPineNeedlesNormal;
                tile = 2.6f;
                bump = 0.85f;
            }
            else if (mn.Contains("SantaRed") || mn.Contains("SantaFur") || mn.Contains("Sack") || mn.Contains("HolidayRed")
                || mn.Contains("Awning") || mn.Contains("Sock") || mn.Contains("Scarf") || mn.Contains("Backpack") || mn.Contains("Canvas"))
            {
                alb = _activeCatalog.winterFabricFeltAlbedo;
                nrm = _activeCatalog.winterFabricFeltNormal;
                tile = 3.2f;
                bump = 0.68f;
            }
            else if (mn.Contains("Brick"))
            {
                nrm = _activeCatalog.winterCobbleNormal;
                tile = 2.2f;
                bump = 0.85f;
            }

            if (alb != null)
            {
                nm.SetTexture("_BaseMap", alb);
                nm.SetTextureScale("_BaseMap", new Vector2(tile, tile));
                if (replaceWithFullColorAlbedo)
                {
                    // Avoid double-darkening full-color snow/ice albedos while preserving subtle authored hue
                    nm.SetColor("_BaseColor", Color.Lerp(Color.white, baseCol, 0.42f));
                }
            }
            if (nrm != null)
            {
                nm.SetTexture("_BumpMap", nrm);
                nm.SetTextureScale("_BumpMap", new Vector2(tile, tile));
                nm.SetFloat("_BumpScale", bump);
                nm.EnableKeyword("_NORMALMAP");
            }
        }

        private static GameObject SlabMat(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            if (mat != null) go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }

        private static GameObject Slab(Transform parent, string name, Vector3 pos, Vector3 scale, string hex, float smoothness = 0.28f, float metallic = 0f)
        {
            return SlabMat(parent, name, pos, scale, SolidMat(hex, smoothness, metallic));
        }
    }

    /// <summary>
    /// Living winter ambient animation controller:
    /// - Smoothly scrolls Arctic Water albedo + normal ripples
    /// - Gently twinkles overhead fairy-light garland bulbs (zero GC/material allocations via MPB)
    /// - Gently bobs canal & river ice floes
    /// - Emits cozy rising chimney smoke wisps above Wonderland cabins
    /// </summary>
    public sealed class WinterAmbientAnimator : MonoBehaviour
    {
        private readonly List<(Renderer ren, Color baseColor, float phase)> _bulbs = new List<(Renderer, Color, float)>();
        private readonly List<(Transform tr, Vector3 basePos, float phase)> _floes = new List<(Transform, Vector3, float)>();
        private MaterialPropertyBlock _mpb;
        private Vector2 _waterOffset;
        private float _time;

        internal void Bind(Transform envRoot)
        {
            _bulbs.Clear();
            _floes.Clear();
            if (envRoot == null) return;
            _mpb = new MaterialPropertyBlock();

            int bulbIdx = 0;
            int floeIdx = 0;
            foreach (Transform t in envRoot.GetComponentsInChildren<Transform>(true))
            {
                if (t.name.StartsWith("GarlandBulb_"))
                {
                    var r = t.GetComponent<Renderer>();
                    if (r != null && r.sharedMaterial != null)
                    {
                        Color col = r.sharedMaterial.HasProperty("_BaseColor")
                            ? r.sharedMaterial.GetColor("_BaseColor")
                            : Color.white;
                        _bulbs.Add((r, col, bulbIdx * 1.17f));
                        bulbIdx++;
                    }
                }
                else if (t.name.StartsWith("CanalIce_") || t.name.StartsWith("RiverIce_"))
                {
                    _floes.Add((t, t.localPosition, floeIdx * 1.45f));
                    floeIdx++;
                }
                else if (t.name.Contains("Cabin") || t.name.Contains("ChaletLodge"))
                {
                    if (t.Find("ChimneySmokeVfx") == null)
                        SpawnChimneySmoke(t);
                }
            }
        }

        private static void SpawnChimneySmoke(Transform cabin)
        {
            var go = new GameObject("ChimneySmokeVfx");
            go.transform.SetParent(cabin, false);
            // Chimney sits above rear-right roof ridge of WinterCabinSmall.fbx
            go.transform.localPosition = new Vector3(0.55f, 2.35f, -0.35f);
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.loop = true;
            main.prewarm = true;
            main.startLifetime = new ParticleSystem.MinMaxCurve(2.8f, 3.8f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(0.32f, 0.48f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.24f, 0.36f);
            main.startColor = new Color(0.88f, 0.92f, 0.98f, 0.34f);
            main.maxParticles = 24;
            main.simulationSpace = ParticleSystemSimulationSpace.World;

            var em = ps.emission;
            em.rateOverTime = 4.5f;

            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Circle;
            shape.radius = 0.14f;
            shape.rotation = new Vector3(-90f, 0f, 0f);

            var vel = ps.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(0.18f, 0.35f);
            vel.y = new ParticleSystem.MinMaxCurve(0.45f, 0.65f);
            vel.z = new ParticleSystem.MinMaxCurve(-0.08f, 0.08f);

            var sol = ps.sizeOverLifetime;
            sol.enabled = true;
            sol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(new Keyframe(0f, 0.55f), new Keyframe(1f, 1.85f)));

            var col = ps.colorOverLifetime;
            col.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(
                new[] { new GradientColorKey(new Color(0.92f, 0.95f, 1f), 0f), new GradientColorKey(new Color(0.82f, 0.88f, 0.96f), 1f) },
                new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(0.36f, 0.2f), new GradientAlphaKey(0f, 1f) });
            col.color = grad;

            var ren = go.GetComponent<ParticleSystemRenderer>();
            Shader pShader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Particles/Standard Unlit");
            if (pShader != null)
            {
                var pMat = new Material(pShader) { name = "M_WinterChimneySmoke" };
                pMat.SetFloat("_Surface", 1f);
                pMat.SetFloat("_Blend", 0f);
                pMat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                pMat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                pMat.SetFloat("_ZWrite", 0f);
                pMat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                pMat.renderQueue = (int)RenderQueue.Transparent + 8;
                pMat.SetColor("_BaseColor", Color.white);
                pMat.SetTexture("_BaseMap", WinterEnvironment.GetSoftSnowflakeTexture());
                ren.sharedMaterial = pMat;
            }
            ren.shadowCastingMode = ShadowCastingMode.Off;
            ren.receiveShadows = false;
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            _time += dt;

            // 1. Scroll arctic water ripples smoothly
            var waterMat = WinterEnvironment.GetArcticWaterMaterial();
            if (waterMat != null && waterMat.HasProperty("_BaseMap"))
            {
                _waterOffset.x = (_waterOffset.x + dt * 0.018f) % 1f;
                _waterOffset.y = (_waterOffset.y - dt * 0.024f) % 1f;
                waterMat.SetTextureOffset("_BaseMap", _waterOffset);
                if (waterMat.HasProperty("_BumpMap"))
                    waterMat.SetTextureOffset("_BumpMap", _waterOffset * 1.15f);
            }

            // 2. Twinkle festive garland lights
            if (_mpb != null)
            {
                for (int i = 0; i < _bulbs.Count; i++)
                {
                    var b = _bulbs[i];
                    if (b.ren == null) continue;
                    float glow = 1.65f + 0.85f * (0.5f + 0.5f * Mathf.Sin(_time * 2.9f + b.phase));
                    b.ren.GetPropertyBlock(_mpb);
                    _mpb.SetColor("_EmissionColor", b.baseColor * glow);
                    b.ren.SetPropertyBlock(_mpb);
                }
            }

            // 3. Gently bob floating canal & river ice floes
            for (int i = 0; i < _floes.Count; i++)
            {
                var f = _floes[i];
                if (f.tr == null) continue;
                float bob = Mathf.Sin(_time * 1.45f + f.phase) * 0.026f;
                f.tr.localPosition = new Vector3(f.basePos.x, f.basePos.y + bob, f.basePos.z);
            }
        }
    }
}
