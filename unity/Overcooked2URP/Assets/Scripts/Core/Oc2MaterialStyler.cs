using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Binds stylized miniature PBR shaders (WrmStylizedTerrain, WrmStylizedDiorama, WrmStylizedWater)
    /// and seamless normal/albedo maps onto World Map, Food Truck, and Pontoon FBX material slots,
    /// while preserving legacy fallback tinting for any unmatched FBX material.
    /// Runs deterministically in runtime scenes and builds without mutating source FBX assets.
    /// </summary>
    public static class Oc2MaterialStyler
    {
        private static Material _dioramaBase;
        private static Material _terrainMain;
        private static Material _terrainBeach;
        private static Material _terrainWinter;
        private static Material _stylizedWater;
        private static Material _pondWater;
        private static bool _templatesLoaded;
        private static readonly Dictionary<string, Texture2D> _texCache = new Dictionary<string, Texture2D>();
        private static readonly Dictionary<string, Material> _matCache = new Dictionary<string, Material>();

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            _dioramaBase = null;
            _terrainMain = null;
            _terrainBeach = null;
            _terrainWinter = null;
            _stylizedWater = null;
            _pondWater = null;
            _templatesLoaded = false;
            _texCache.Clear();
            _matCache.Clear();
        }

        /// <summary>
        /// Releases WorldMap-only WRM template/texture references and destroys runtime-cloned
        /// diorama materials when leaving WorldMapScene so UnloadUnusedAssets can reclaim them.
        /// </summary>
        public static void ReleaseWorldMapCache()
        {
            foreach (var kv in _matCache)
            {
                var m = kv.Value;
                if (m == null) continue;
                if (m == _dioramaBase || m == _terrainMain || m == _terrainBeach || m == _terrainWinter || m == _stylizedWater || m == _pondWater)
                    continue;
                if (Application.isPlaying) Object.Destroy(m);
                else Object.DestroyImmediate(m);
            }
            _matCache.Clear();
            _texCache.Clear();
            _dioramaBase = null;
            _terrainMain = null;
            _terrainBeach = null;
            _terrainWinter = null;
            _stylizedWater = null;
            _pondWater = null;
            _templatesLoaded = false;
        }

        private static void EnsureTemplatesLoaded()
        {
            if (_templatesLoaded && _dioramaBase != null) return;
            _templatesLoaded = true;
            _dioramaBase = Resources.Load<Material>("WorldMapRemaster/Materials/WrmDioramaBase");
            _terrainMain = Resources.Load<Material>("WorldMapRemaster/Materials/WrmTerrainMain");
            _terrainBeach = Resources.Load<Material>("WorldMapRemaster/Materials/WrmTerrainBeachSand");
            _terrainWinter = Resources.Load<Material>("WorldMapRemaster/Materials/WrmTerrainWinterSnow");
            _stylizedWater = Resources.Load<Material>("WorldMapRemaster/Materials/WrmStylizedWater");
            _pondWater = Resources.Load<Material>("WorldMapRemaster/Materials/WrmPondWater");
        }

        private static Texture2D LoadTex(string name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            if (_texCache.TryGetValue(name, out var cached) && cached != null) return cached;
            var t = Resources.Load<Texture2D>($"WorldMapRemaster/Textures/{name}");
            if (t != null) _texCache[name] = t;
            return t;
        }

        public static Material GetRemasterWaterMaterial()
        {
            EnsureTemplatesLoaded();
            return _stylizedWater;
        }

        public static Material GetRemasterCloudMaterial()
        {
            EnsureTemplatesLoaded();
            if (_dioramaBase == null) return null;
            if (_matCache.TryGetValue("__WRM_SkyCloud", out var cached) && cached != null)
                return cached;
            var mat = new Material(_dioramaBase) { name = "WRM_SkyCloud" };
            mat.SetColor("_BaseColor", new Color(0.95f, 0.97f, 1.0f, 1f));
            mat.SetFloat("_Smoothness", 0.06f);
            mat.SetFloat("_Metallic", 0f);
            mat.SetFloat("_VertexColorStrength", 0f);
            mat.SetFloat("_RimStrength", 0.14f);
            mat.SetColor("_ShadowTint", new Color(0.64f, 0.78f, 0.96f, 1f));
            _matCache["__WRM_SkyCloud"] = mat;
            return mat;
        }

        public static void StyleWorldMapMaterials(GameObject worldRoot)
        {
            if (worldRoot == null) return;
            EnsureTemplatesLoaded();

            // Clear stale destroyed Unity materials from static cache across scene reloads
            if (_matCache.Count > 0)
            {
                var dead = new List<string>();
                foreach (var kv in _matCache)
                    if (kv.Value == null) dead.Add(kv.Key);
                for (int i = 0; i < dead.Count; i++) _matCache.Remove(dead[i]);
            }

            foreach (var r in worldRoot.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                if (mats == null || mats.Length == 0) continue;
                bool changed = false;

                for (int i = 0; i < mats.Length; i++)
                {
                    var src = mats[i];
                    if (src == null) continue;

                    string rawName = src.name;
                    string cleanName = rawName.Replace(" (Instance)", "").Trim();
                    string nl = cleanName.ToLowerInvariant();

                    // Route Remastered MAT_WM_*, MAT_Truck_*, MAT_Pontoon_* slots to our custom URP shaders!
                    if (_dioramaBase != null && (cleanName.StartsWith("MAT_WM_") || cleanName.StartsWith("MAT_Truck_") || cleanName.StartsWith("MAT_Pontoon_")))
                    {
                        var styled = GetOrBuildStyledMaterial(cleanName, nl, src);
                        if (styled != null)
                        {
                            mats[i] = styled;
                            changed = true;
                            continue;
                        }
                    }

                    // Legacy fallback for untouched FBX materials (never leaves default white)
                    ApplyLegacyTintFallback(src, nl);
                }

                if (changed) r.sharedMaterials = mats;
            }
        }

        private static Material GetOrBuildStyledMaterial(string cleanName, string nl, Material src)
        {
            if (_matCache.TryGetValue(cleanName, out var cached) && cached != null)
                return cached;

            if (nl.Contains("terrain_wintersnow") && _terrainWinter != null)
            {
                _matCache[cleanName] = _terrainWinter;
                return _terrainWinter;
            }
            if (nl.Contains("terrain_beachsand") && _terrainBeach != null)
            {
                _matCache[cleanName] = _terrainBeach;
                return _terrainBeach;
            }
            if (nl.Contains("terrain_main") && _terrainMain != null)
            {
                _matCache[cleanName] = _terrainMain;
                return _terrainMain;
            }
            if (nl.Contains("water_pond"))
            {
                var pm = _pondWater != null ? _pondWater : _stylizedWater;
                if (pm != null)
                {
                    _matCache[cleanName] = pm;
                    return pm;
                }
            }

            var mat = new Material(_dioramaBase) { name = cleanName + "_WRM" };

            Color baseCol = src.HasProperty("_BaseColor") ? src.GetColor("_BaseColor") : Color.white;
            float metallic = src.HasProperty("_Metallic") ? src.GetFloat("_Metallic") : 0f;
            float smoothness = src.HasProperty("_Smoothness") ? src.GetFloat("_Smoothness") : 0.28f;

            // Choose semantic seamless PBR texture pair + compensate neutral texture mean (~0.78) so colors stay bright & lush
            string texPrefix = null;
            float bumpScale = 0.55f;
            float vcolStrength = 0.85f;
            float rimStrength = 0.16f;
            float windStrength = 0f;
            float windSpeed = 1.65f;
            float colorGain = 1.0f;
            Color emission = Color.black;

            if (nl.Contains("winter_snowcap"))
            {
                texPrefix = "T_WM_WinterSnow";
                bumpScale = 0.55f;
                smoothness = 0.22f;
                rimStrength = 0.24f;
                colorGain = 0.96f;
                mat.SetColor("_ShadowTint", new Color(0.46f, 0.62f, 0.88f, 1f));
            }
            else if (nl.Contains("winter_glacier") || nl.Contains("winter_ice"))
            {
                texPrefix = "T_WM_WinterIceCliff";
                bumpScale = 0.72f;
                smoothness = 0.84f;
                metallic = 0.08f;
                rimStrength = 0.36f;
                colorGain = 1.18f;
                mat.SetColor("_ShadowTint", new Color(0.32f, 0.56f, 0.86f, 1f));
            }
            else if (nl.Contains("winter_cobble"))
            {
                texPrefix = "T_WM_CobbleRoad";
                bumpScale = 0.82f;
                smoothness = 0.24f;
                baseCol = new Color(0.88f, 0.90f, 0.96f, 1f);
                colorGain = 1.06f;
            }
            else if (nl.Contains("winter_curb") || nl.Contains("winter_plinth"))
            {
                texPrefix = "T_WM_StoneBrick";
                bumpScale = 0.76f;
                smoothness = 0.26f;
                colorGain = nl.Contains("plinthrim") ? 1.15f : 1.04f;
            }
            else if (nl.Contains("winter_walkwaywood"))
            {
                texPrefix = "T_WM_WoodPlank";
                bumpScale = 0.72f;
                smoothness = 0.28f;
                colorGain = 1.18f;
            }
            else if (nl.Contains("winter_iron"))
            {
                metallic = 0.62f;
                smoothness = 0.52f;
                rimStrength = 0.22f;
            }
            else if (nl.Contains("roof_thatch"))
            {
                texPrefix = "T_WM_Thatch";
                bumpScale = 0.95f;
                smoothness = 0.16f;
                colorGain = 1.15f;
            }
            else if (nl.Contains("roof_"))
            {
                texPrefix = "T_WM_RoofTiles";
                bumpScale = 0.92f;
                smoothness = 0.34f;
                colorGain = 1.24f;
            }
            else if (nl.Contains("road_cosmos"))
            {
                texPrefix = "T_WM_StoneBrick";
                bumpScale = 0.72f;
                smoothness = 0.36f;
                metallic = 0.16f;
                baseCol = new Color(0.84f, 0.82f, 1.00f, 1f); // Luminous silver-lavender path popping cleanly over deep twilight cosmos deck!
                colorGain = 1.12f;
            }
            else if (nl.Contains("cosmos_stone") || nl.Contains("star_deck"))
            {
                texPrefix = "T_WM_StarStone";
                bumpScale = 0.78f;
                smoothness = 0.32f;
                metallic = 0.14f;
                baseCol = new Color(0.76f, 0.75f, 0.90f, 1f);
                colorGain = 1.04f;
            }
            else if (nl.Contains("road_skystone"))
            {
                texPrefix = "T_WM_StoneBrick";
                bumpScale = 0.62f;
                smoothness = 0.28f;
                baseCol = new Color(0.95f, 0.96f, 0.99f, 1f);
                colorGain = 1.08f;
            }
            else if (nl.Contains("road_slatedark") || nl.Contains("mossy_stone"))
            {
                texPrefix = "T_WM_MossyStone";
                bumpScale = 0.84f;
                smoothness = 0.24f;
                baseCol = nl.Contains("road_slatedark") ? new Color(0.76f, 0.80f, 0.86f, 1f) : Color.white;
                colorGain = 1.10f;
            }
            else if (nl.Contains("wall_") || nl.Contains("lh_") || nl.Contains("castle_trim"))
            {
                texPrefix = "T_WM_Plaster";
                bumpScale = 0.38f;
                smoothness = 0.22f;
                colorGain = 1.14f;
            }
            else if (nl.Contains("bamboo_stalk"))
            {
                texPrefix = "T_WM_WoodPlank";
                bumpScale = 0.55f;
                smoothness = 0.28f;
                colorGain = 1.18f;
                windStrength = 0.032f;
                windSpeed = 1.7f;
            }
            else if (nl.Contains("timber") || nl.Contains("bark") || nl.Contains("bridge_wood") || nl.Contains("pier_wood") || nl.Contains("truck_wood") || nl.Contains("palm_trunk"))
            {
                texPrefix = "T_WM_WoodPlank";
                bumpScale = 0.68f;
                smoothness = 0.26f;
                colorGain = 1.24f;
            }
            else if (nl.Contains("stone") || nl.Contains("castle_stone") || nl.Contains("road_curb") || nl.Contains("ramp_arcane"))
            {
                texPrefix = "T_WM_StoneBrick";
                bumpScale = 0.72f;
                smoothness = 0.24f;
                colorGain = 1.20f;
            }
            else if (nl.Contains("rock") || nl.Contains("mine_rock"))
            {
                texPrefix = "T_WM_CliffRock";
                bumpScale = 0.84f;
                smoothness = 0.20f;
                colorGain = 1.22f;
            }
            else if (nl.Contains("road_cobble"))
            {
                texPrefix = "T_WM_CobbleRoad";
                bumpScale = 0.80f;
                smoothness = 0.22f;
                baseCol = Color.white; // Cobble albedo already has crisp warm European cobble tones
                colorGain = 1.06f;
            }
            else if (nl.Contains("road_dirt"))
            {
                // Warm sunny golden-cream village cobblestone paving for Home Valley 1-1 country roads!
                texPrefix = "T_WM_CobbleRoad";
                bumpScale = 0.72f;
                smoothness = 0.22f;
                baseCol = new Color(1.00f, 0.89f, 0.66f, 1f);
                colorGain = 1.08f;
            }
            else if (nl.Contains("road_foresttrail") || nl.Contains("beach_sand"))
            {
                texPrefix = "T_WM_SandBeach";
                bumpScale = 0.52f;
                smoothness = 0.16f;
                baseCol = nl.Contains("road_foresttrail") ? new Color(0.84f, 0.68f, 0.50f, 1f) : Color.white;
            }
            else if (nl.Contains("cactus"))
            {
                texPrefix = "T_WM_Foliage";
                bumpScale = 0.55f;
                smoothness = 0.22f;
                colorGain = 1.15f;
                rimStrength = 0.20f;
            }
            else if (nl.Contains("planet_"))
            {
                smoothness = 0.48f;
                metallic = 0.08f;
                rimStrength = 0.32f;
            }
            else if (nl.Contains("leaf") || nl.Contains("pine") || nl.Contains("bush") || nl.Contains("palm_frond") || nl.Contains("flower"))
            {
                texPrefix = "T_WM_Foliage";
                bumpScale = 0.48f;
                smoothness = 0.20f;
                colorGain = 1.22f;
                rimStrength = 0.22f;
                windStrength = nl.Contains("flowerbox") ? 0.0f : 0.040f;
                windSpeed = 1.55f;
            }
            else if (nl.Contains("banner") || nl.Contains("awning"))
            {
                smoothness = 0.18f;
                windStrength = nl.Contains("banner") ? 0.032f : 0f;
                windSpeed = 2.4f;
            }
            else if (nl.Contains("cloud"))
            {
                smoothness = 0.08f;
                vcolStrength = 0.95f;
                rimStrength = 0.18f;
                colorGain = 0.94f;
                mat.SetColor("_ShadowTint", new Color(0.64f, 0.76f, 0.94f, 1f));
            }
            else if (nl.Contains("brass") || nl.Contains("gold") || nl.Contains("copper"))
            {
                metallic = 0.82f;
                smoothness = 0.72f;
                rimStrength = 0.28f;
            }
            else if (nl.Contains("chrome") || nl.Contains("rim"))
            {
                metallic = 0.88f;
                smoothness = 0.84f;
                rimStrength = 0.30f;
            }
            else if (nl.Contains("glass"))
            {
                metallic = 0.15f;
                smoothness = 0.92f;
                rimStrength = 0.38f;
            }
            else if (nl.Contains("truck_") || nl.Contains("pontoon_") || nl.Contains("boat_"))
            {
                smoothness = nl.Contains("tire") || nl.Contains("chassis") ? 0.18f : 0.62f;
                metallic = nl.Contains("tire") || nl.Contains("chassis") ? 0.0f : 0.08f;
                rimStrength = 0.24f;
                vcolStrength = 0.42f;
            }

            // Emissive warm accents (windows, lanterns, lighthouse, crystals, headlights, mushroom gills)
            if (nl.Contains("window_warm"))
                emission = new Color(1.0f, 0.82f, 0.45f) * 0.58f;
            else if (nl.Contains("lantern_glow") || nl.Contains("lh_glow") || nl.Contains("truck_headlight"))
                emission = new Color(1.0f, 0.88f, 0.52f) * 1.48f;
            else if (nl.Contains("truck_taillight"))
                emission = new Color(0.95f, 0.18f, 0.12f) * 0.95f;
            else if (nl.Contains("crystal_cyan") || nl.Contains("cosmos_glow"))
                emission = new Color(0.24f, 0.88f, 1.0f) * 1.15f;
            else if (nl.Contains("crystal_emerald"))
                emission = new Color(0.22f, 0.92f, 0.50f) * 1.10f;
            else if (nl.Contains("crystal_amethyst"))
                emission = new Color(0.72f, 0.36f, 1.0f) * 1.15f;
            else if (nl.Contains("mush_glow"))
                emission = new Color(0.45f, 0.95f, 0.80f) * 0.90f;
            else if (nl.Contains("winter_stargold"))
            {
                metallic = 0.78f;
                smoothness = 0.76f;
                emission = new Color(1.0f, 0.80f, 0.28f) * 1.15f;
            }
            else if (nl.Contains("winter_portalcyan"))
                emission = new Color(0.24f, 0.94f, 1.0f) * 1.45f;
            else if (nl.Contains("winter_bulbred"))
                emission = new Color(1.0f, 0.22f, 0.26f) * 1.05f;
            else if (nl.Contains("winter_bulbcyan"))
                emission = new Color(0.26f, 0.90f, 1.0f) * 1.10f;
            else if (nl.Contains("winter_bulbpink"))
                emission = new Color(1.0f, 0.42f, 0.66f) * 0.95f;
            else if (nl.Contains("winter_icecrystal"))
                emission = new Color(0.32f, 0.78f, 1.0f) * 0.22f;
            else if (nl.Contains("mush_gill"))
                emission = new Color(0.96f, 0.80f, 0.52f) * 0.35f;

            if (texPrefix != null)
            {
                var bcTex = LoadTex($"{texPrefix}_BaseColor");
                var nTex = LoadTex($"{texPrefix}_Normal");
                if (bcTex != null) mat.SetTexture("_BaseMap", bcTex);
                if (nTex != null) mat.SetTexture("_BumpMap", nTex);
            }

            Color tinted = new Color(
                Mathf.Clamp(baseCol.r * colorGain, 0f, 1.45f),
                Mathf.Clamp(baseCol.g * colorGain, 0f, 1.45f),
                Mathf.Clamp(baseCol.b * colorGain, 0f, 1.45f),
                1f);
            mat.SetColor("_BaseColor", tinted);
            mat.SetFloat("_BumpScale", bumpScale);
            mat.SetFloat("_Metallic", metallic);
            mat.SetFloat("_Smoothness", smoothness);
            mat.SetColor("_EmissionColor", emission);
            mat.SetFloat("_VertexColorStrength", vcolStrength);
            mat.SetFloat("_RimStrength", rimStrength);
            mat.SetFloat("_WindStrength", windStrength);
            mat.SetFloat("_WindSpeed", windSpeed);

            _matCache[cleanName] = mat;
            return mat;
        }

        private static void ApplyLegacyTintFallback(Material m, string n)
        {
            if (m == null || n == null) return;
            if (!m.HasProperty("_BaseColor")) return;
            var c = m.GetColor("_BaseColor");
            var tex = m.HasProperty("_BaseMap") ? m.GetTexture("_BaseMap") : null;
            if (tex != null) return;
            bool isNearlyWhite = c.r > 0.92f && c.g > 0.92f && c.b > 0.92f;
            if (!isNearlyWhite && !n.Contains("grass") && !n.Contains("plateau") && !n.Contains("marsh"))
                return;

            if (n.Contains("dash") || n.Contains("stripe")) SetLit(m, Oc2Palette.Hex("#EFE4C6"), 0f, 0.22f);
            else if (n.Contains("road") || n.Contains("tarmac") || n.Contains("asphalt") || n.Contains("perimeter")) SetLit(m, Oc2Palette.Hex("#65727A"), 0.05f, 0.26f);
            else if (n.Contains("brass") || n.Contains("gold")) SetLit(m, Oc2Palette.RoyalGoldTrim, 0.72f, 0.68f);
            else if (n.Contains("violet") || n.Contains("arrow")) SetLit(m, Oc2Palette.AccentGold, 0.1f, 0.45f);
            else if (n.Contains("steel") || n.Contains("frame") || n.Contains("iron")) SetLit(m, Oc2Palette.BrushedSteel, 0.55f, 0.55f);
            else if (n.Contains("metal roof") || n.Contains("blue-green")) SetLit(m, Oc2Palette.Hex("#3A848E"), 0.35f, 0.55f);
            else if (n.Contains("battlement") || n.Contains("sandstone") || n.Contains("recess") || n.Contains("wall")) SetLit(m, n.Contains("recess") ? Oc2Palette.Hex("#5B6778") : Oc2Palette.Hex("#CDD6E0"), 0f, 0.28f);
            else if (n.Contains("shoreline") || n.Contains("ochre") || n.Contains("cliff") || n.Contains("dirt") || n.Contains("sand")) SetLit(m, Oc2Palette.Hex("#B68C60"), 0f, 0.22f);
            else if (n.Contains("water") || n.Contains("ocean") || n.Contains("lake") || n.Contains("sea") || n.Contains("pond")) SetLit(m, Oc2Palette.StylizedWaterShallow, 0.08f, 0.80f);
            else if (n.Contains("cloud")) SetLit(m, Oc2Palette.Hex("#F6FAFD"), 0f, 0.12f);
            else if (n.Contains("vermilion") || n.Contains("buoy") || n.Contains("flotation")) SetLit(m, Oc2Palette.Hex("#EA4E35"), 0.08f, 0.50f);
            else SetLit(m, Oc2Palette.Hex("#83B95E"), 0f, 0.22f);
        }

        public static void StyleBalloonMaterials(GameObject balloonRoot, Oc2AssetCatalog catalog)
        {
            if (balloonRoot == null) return;
            foreach (var r in balloonRoot.GetComponentsInChildren<Renderer>(true))
            {
                string n = r.name.ToLowerInvariant();
                if (n.Contains("hardware") && catalog != null && catalog.brassGoldMat != null)
                {
                    r.sharedMaterial = catalog.brassGoldMat;
                }
                else if (n.Contains("paint") && catalog != null && catalog.counterTimberMat != null)
                {
                    r.sharedMaterial = catalog.counterTimberMat;
                }
            }
        }

        private static void SetLit(Material m, Color col, float metallic, float smoothness)
        {
            m.SetColor("_BaseColor", col);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metallic);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smoothness);
        }
    }
}
