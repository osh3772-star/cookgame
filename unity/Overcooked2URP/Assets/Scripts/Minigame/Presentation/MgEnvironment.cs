using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Per-theme look for an arena: warm or cool key light plus a coloured rim
    /// light, trilight ambient, distance fog that melts the floor's far edge
    /// into the horizon colour, a colour grade on a per-scene copy of the
    /// volume profile, textured ground and theme ambience. Presentation only.
    /// </summary>
    public static class MgEnvironment
    {
        private struct Theme
        {
            public Color keyColor, rimColor, sky, equator, ground;
            public float keyIntensity, rimIntensity, keyPitch, keyYaw;
            public MgGround floor;
            public Color floorDark, floorLight;
            public float tileMeters, floorSmooth;
            public float saturation, contrast, exposure;
            public Color filter;
        }

        private static Theme For(MinigameFamily family)
        {
            switch (family)
            {
                case MinigameFamily.BeachVolley: return T("#FFF0D2", 1.9f, 48f, -35f, "#A8D8FF", 0.35f, "#BFE3FF", "#F4DFB8", "#B8976A",
                    MgGround.Sand, "#D7B97E", "#F2DFAC", 5.5f, 0.12f, 22f, 12f, 0.05f, "#FFF8EE");
                case MinigameFamily.Snowball: return T("#FFF1E0", 1.3f, 38f, -30f, "#B8D6FF", 0.45f, "#B9CFE6", "#D3E0EE", "#8FA6BE",
                    MgGround.Snow, "#A3B8D2", "#E2EBF5", 7f, 0.4f, 14f, 18f, -0.2f, "#F4F8FF");
                case MinigameFamily.RaftKeepAway: return T("#FFF5DA", 1.8f, 50f, -30f, "#CFF0FF", 0.3f, "#BCE0F0", "#A9CFA0", "#4A6A3A",
                    MgGround.Grass, "#3D6A36", "#6A9A4C", 6f, 0.1f, 20f, 10f, 0.05f, "#FFFFF4");
                case MinigameFamily.CastleShove: return T("#FFD4A0", 1.4f, 55f, -25f, "#7FA8FF", 0.6f, "#5A6E9C", "#434C68", "#2A2430",
                    MgGround.Cobble, "#2C3346", "#4E5874", 5f, 0.25f, 14f, 16f, -0.05f, "#E8E6FF");
                case MinigameFamily.RuneFloor: return T("#E6D8FF", 1.35f, 58f, -20f, "#6FFFE0", 0.6f, "#6B4FA0", "#3A2C5C", "#1A1430",
                    MgGround.Tiles, "#221A34", "#3E3158", 6f, 0.3f, 16f, 16f, 0.12f, "#F0E8FF");
                case MinigameFamily.MeteorCatch: return T("#C9D6FF", 1.3f, 60f, -40f, "#FF9A5C", 0.65f, "#3A4A78", "#283050", "#141824",
                    MgGround.Rock, "#10141E", "#2A3244", 8f, 0.2f, 14f, 18f, 0.15f, "#E8ECFF");
                case MinigameFamily.MineCartRace: return T("#FFC98A", 1.55f, 55f, -35f, "#7FD6FF", 0.4f, "#7A6450", "#544232", "#221A14",
                    MgGround.Dirt, "#4C3A2A", "#735A42", 6f, 0.08f, 14f, 14f, 0.1f, "#FFF2E2");
                case MinigameFamily.ChopTiming: return T("#FFE2B8", 1.7f, 55f, -25f, "#FFC27A", 0.35f, "#F0D2B0", "#9C7A5E", "#4A3428",
                    MgGround.Planks, "#4E3828", "#7C5C42", 5f, 0.3f, 16f, 12f, 0.08f, "#FFF4E6");
                case MinigameFamily.SushiMemory: return T("#FFEED6", 1.6f, 55f, -30f, "#FFD6A0", 0.3f, "#F6E6CF", "#E6D0B0", "#A88E70",
                    MgGround.Tiles, "#B9A88C", "#D6C7AC", 10f, 0.35f, 6f, 12f, -0.08f, "#FFF8EE");
                case MinigameFamily.MarketCrane: return T("#FFF4E0", 1.8f, 50f, -35f, "#BFE0FF", 0.3f, "#CFE6F5", "#E6D6B8", "#8C7A5C",
                    MgGround.Cobble, "#9A8B70", "#CDBFA2", 5f, 0.2f, 18f, 12f, 0.05f, "#FFF8EE");
                default: return T("#FFFFFF", 1.55f, 40f, -30f, "#FFE7B0", 0.35f, "#CFE9FF", "#FFFFFF", "#9CC4E8",   // SkyDive
                    MgGround.Grass, "#5C8A4A", "#86B062", 8f, 0.1f, 16f, 8f, 0.05f, "#FFFFFF");
            }
        }

        private static Theme T(string key, float keyI, float pitch, float yaw, string rim, float rimI, string sky, string eq, string gr,
            MgGround floor, string fd, string fl, float tile, float smooth, float sat, float con, float exp, string filter) => new Theme
        {
            keyColor = Oc2Palette.Hex(key), keyIntensity = keyI, keyPitch = pitch, keyYaw = yaw,
            rimColor = Oc2Palette.Hex(rim), rimIntensity = rimI,
            sky = Oc2Palette.Hex(sky), equator = Oc2Palette.Hex(eq), ground = Oc2Palette.Hex(gr),
            floor = floor, floorDark = Oc2Palette.Hex(fd), floorLight = Oc2Palette.Hex(fl), tileMeters = tile, floorSmooth = smooth,
            saturation = sat, contrast = con, exposure = exp, filter = Oc2Palette.Hex(filter),
        };

        // ------------------------------------------------------------------
        // Ground
        // ------------------------------------------------------------------

        /// <summary>Textured floor material for the family, tiled so one texture repeat covers tileMeters.</summary>
        public static Material FloorMaterial(MinigameFamily family, float size)
        {
            var th = For(family);
            float rep = size / Mathf.Max(0.5f, th.tileMeters);
            return GroundMat(th.floor, th.floorDark, th.floorLight, th.floorSmooth, new Vector2(rep, rep));
        }

        /// <summary>
        /// Textures an arena surface (deck, stage, mat) with a ground style;
        /// repeats is how many texture tiles span the surface in x and z.
        /// </summary>
        public static void Surface(GameObject go, MgGround style, string dark, string light, Vector2 repeats, float smooth = 0.25f)
        {
            if (go == null || MgVisuals.LitShader == null) return;
            var renderer = go.GetComponent<Renderer>();
            if (renderer == null) return;
            renderer.sharedMaterial = GroundMat(style, Oc2Palette.Hex(dark), Oc2Palette.Hex(light), smooth, repeats);
        }

        /// <summary>
        /// Glossy water whose ripple texture drifts (MgUvScroll), so ponds and the sea
        /// shimmer under the key light instead of reading as flat paint.
        /// </summary>
        public static void Water(GameObject go, string deep, string shallow, Vector2 repeats, Vector2 drift)
        {
            if (go == null || MgVisuals.LitShader == null) return;
            var renderer = go.GetComponent<Renderer>();
            if (renderer == null) return;
            var m = GroundMat(MgGround.Water, Oc2Palette.Hex(deep), Oc2Palette.Hex(shallow), 0.9f, repeats);
            m.SetFloat("_BumpScale", 0.7f);
            renderer.sharedMaterial = m;
            var scroll = go.AddComponent<MgUvScroll>();
            scroll.material = m;
            scroll.speed = drift;
        }

        /// <summary>A warm (or magic) point light for torches, lanterns and glowing props; optional flicker.</summary>
        public static Light Glow(Transform parent, Vector3 worldPos, Color color, float range, float intensity, float flicker = 0f)
        {
            var go = new GameObject("MgGlow");
            go.transform.SetParent(parent, false);
            go.transform.position = worldPos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.range = range;
            l.intensity = intensity;
            l.shadows = LightShadows.None;
            l.enabled = !Oc2QualityMode.IsLowSpec;   // low-spec: keep the object (callers animate it) but skip the light
            if (flicker > 0f)
            {
                var f = go.AddComponent<MgFlicker>();
                f.baseIntensity = intensity;
                f.amount = flicker;
            }
            return l;
        }

        /// <summary>Colour of the dust chefs kick up on this theme's ground (null: no dust, e.g. sky).</summary>
        public static Color? DustColor(MinigameFamily family) => family switch
        {
            MinigameFamily.BeachVolley => new Color(0.93f, 0.84f, 0.62f, 0.55f),
            MinigameFamily.Snowball => new Color(0.95f, 0.97f, 1f, 0.75f),
            MinigameFamily.MineCartRace => new Color(0.55f, 0.43f, 0.31f, 0.5f),
            MinigameFamily.MeteorCatch => new Color(0.75f, 0.78f, 0.86f, 0.35f),
            MinigameFamily.RuneFloor => new Color(0.7f, 0.55f, 1f, 0.45f),
            MinigameFamily.CastleShove => new Color(0.95f, 0.88f, 0.72f, 0.4f),
            MinigameFamily.SushiMemory => new Color(0.92f, 0.86f, 0.74f, 0.35f),
            MinigameFamily.RaftKeepAway => new Color(0.9f, 0.97f, 1f, 0.7f),   // wake foam
            _ => null,
        };

        private static Material GroundMat(MgGround style, Color dark, Color light, float smooth, Vector2 repeats)
        {
            var (albedo, normal) = MgGroundTex.Get(style, dark, light);
            var m = new Material(MgVisuals.LitShader) { name = $"MgGround_{style}" };
            m.SetTexture("_BaseMap", albedo);
            m.SetColor("_BaseColor", Color.white);
            m.SetTexture("_BumpMap", normal);
            m.SetFloat("_BumpScale", 1f);
            m.EnableKeyword("_NORMALMAP");
            m.SetFloat("_Smoothness", smooth);
            m.SetFloat("_Metallic", 0f);
            m.SetTextureScale("_BaseMap", repeats);
            return m;
        }

        // ------------------------------------------------------------------
        // Lights, ambient, fog, grade, ambience
        // ------------------------------------------------------------------

        private static VolumeProfile _profileCopy;

        public static void Apply(MinigameFamily family, Camera cam, Color horizon, Transform arenaRoot, MgArenaLayout L)
        {
            var th = For(family);

            // Key light: the scene's directional light (or a new one), warm or cool per theme.
            Light key = null;
            foreach (var l in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                if (l.type == LightType.Directional && l.name != "MgRimLight") { key = l; break; }
            if (key == null)
            {
                key = new GameObject("KeyLight").AddComponent<Light>();
                key.type = LightType.Directional;
            }
            key.color = th.keyColor;
            key.intensity = th.keyIntensity;
            key.shadows = LightShadows.Soft;
            key.shadowStrength = 0.82f;
            key.transform.rotation = Quaternion.Euler(th.keyPitch, th.keyYaw, 0f);
            RenderSettings.sun = key;

            // Rim light from the far side: separates chefs and props from the floor.
            var rim = new GameObject("MgRimLight").AddComponent<Light>();
            rim.transform.SetParent(arenaRoot, false);
            rim.type = LightType.Directional;
            rim.color = th.rimColor;
            rim.intensity = th.rimIntensity;
            rim.shadows = LightShadows.None;
            rim.transform.rotation = Quaternion.Euler(28f, th.keyYaw + 165f, 0f);

            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = th.sky;
            RenderSettings.ambientEquatorColor = th.equator;
            RenderSettings.ambientGroundColor = th.ground;
            RenderSettings.ambientIntensity = 1f;

            // Fog starts just past the play area and blends the far floor into the horizon colour.
            float d = Vector3.Distance(L.cameraPosition, L.cameraLookAt);
            RenderSettings.fog = family != MinigameFamily.SkyDive;   // sky dive looks at open sky, not a floor
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = horizon;
            RenderSettings.fogStartDistance = d * 1.25f;
            RenderSettings.fogEndDistance = d * 3.4f;

            if (cam != null)
            {
                var data = cam.GetUniversalAdditionalCameraData();
                // Low-spec mode (Oc2QualityMode) owns post-processing; only turn it on otherwise.
                if (!Oc2QualityMode.IsLowSpec) data.renderPostProcessing = true;
            }
            Grade(th);

            if (family == MinigameFamily.SkyDive) SkyBackdrop(arenaRoot, L, horizon);
            MgFx.Ambient(family, arenaRoot, L);
        }

        private static void Grade(Theme th)
        {
            var vol = Object.FindFirstObjectByType<Volume>();
            if (vol == null)
            {
                vol = new GameObject("MgVolume").AddComponent<Volume>();
                vol.isGlobal = true;
            }
            // Deep copy (profile and each component, like Volume.profile does) so the
            // overrides below never touch the shared profile asset on disk.
            var src = vol.sharedProfile;
            var copy = ScriptableObject.CreateInstance<VolumeProfile>();
            if (src != null)
            {
                copy.name = src.name + " (minigame)";
                foreach (var c in src.components)
                    if (c != null) copy.components.Add(Object.Instantiate(c));
            }
            DestroyCopy();
            _profileCopy = copy;
            vol.sharedProfile = copy;
            var p = copy;

            if (!p.TryGet(out ColorAdjustments ca)) ca = p.Add<ColorAdjustments>(true);
            ca.active = true;
            ca.saturation.Override(th.saturation);
            ca.contrast.Override(th.contrast);
            ca.postExposure.Override(th.exposure);
            ca.colorFilter.Override(th.filter);

            if (!p.TryGet(out Bloom bloom)) bloom = p.Add<Bloom>(true);
            bloom.active = true;
            bloom.threshold.Override(0.95f);
            bloom.intensity.Override(0.55f);
            bloom.scatter.Override(0.6f);

            if (!p.TryGet(out Vignette vig)) vig = p.Add<Vignette>(true);
            vig.active = true;
            vig.intensity.Override(0.26f);
            vig.smoothness.Override(0.45f);
        }

        /// <summary>Sky dive looks horizontally: a vertical gradient far behind the clouds instead of a flat colour.</summary>
        private static void SkyBackdrop(Transform root, MgArenaLayout L, Color horizon)
        {
            const int H = 64;
            var tex = new Texture2D(4, H, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            Color top = Oc2Palette.Hex("#3F8FDB"), bottom = Color.Lerp(horizon, Color.white, 0.55f);
            for (int y = 0; y < H; y++)
            {
                float t = y / (H - 1f);
                Color c = Color.Lerp(bottom, top, Mathf.SmoothStep(0f, 1f, t));
                for (int x = 0; x < 4; x++) tex.SetPixel(x, y, c);
            }
            tex.Apply(false, true);
            // Lit with black albedo and the gradient as emission: reads as unlit, uses variants the arena already needs.
            var mat = new Material(MgVisuals.LitShader) { name = "MgSkyBackdrop" };
            mat.SetColor("_BaseColor", Color.black);
            mat.SetFloat("_Smoothness", 0f);
            mat.EnableKeyword("_EMISSION");
            mat.SetTexture("_EmissionMap", tex);
            mat.SetColor("_EmissionColor", Color.white);
            var quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            quad.name = "SkyBackdrop";
            Object.Destroy(quad.GetComponent<Collider>());
            quad.transform.SetParent(root, false);
            quad.transform.position = new Vector3(L.cameraLookAt.x, L.cameraLookAt.y, 60f);
            quad.transform.localScale = new Vector3(140f, 80f, 1f);
            var r = quad.GetComponent<Renderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
        }

        public static void Release() => DestroyCopy();

        private static void DestroyCopy()
        {
            if (_profileCopy == null) return;
            foreach (var c in _profileCopy.components) if (c != null) Object.Destroy(c);
            Object.Destroy(_profileCopy);
            _profileCopy = null;
        }
    }

    /// <summary>Drifts a material's texture offset (water ripples). Presentation only.</summary>
    public sealed class MgUvScroll : MonoBehaviour
    {
        public Material material;
        public Vector2 speed;
        private Vector2 _offset;

        private void Update()
        {
            if (material == null) return;
            _offset += speed * Time.deltaTime;
            _offset.x = Mathf.Repeat(_offset.x, 1f);
            _offset.y = Mathf.Repeat(_offset.y, 1f);
            material.SetTextureOffset("_BaseMap", _offset);
        }
    }

    /// <summary>Soft fire flicker for torch and lantern lights (smooth noise, real time).</summary>
    public sealed class MgFlicker : MonoBehaviour
    {
        public float baseIntensity = 1f, amount = 0.25f;
        private Light _light;
        private float _seed;

        private void Awake()
        {
            _light = GetComponent<Light>();
            _seed = (GetInstanceID() & 1023) * 0.37f;
        }

        private void Update()
        {
            if (_light == null) return;
            float t = Time.unscaledTime;
            float n = Mathf.PerlinNoise(_seed, t * 6f) * 0.7f + Mathf.PerlinNoise(_seed + 11f, t * 17f) * 0.3f;
            _light.intensity = baseIntensity * (1f + amount * (n - 0.5f) * 2f);
        }
    }
}
