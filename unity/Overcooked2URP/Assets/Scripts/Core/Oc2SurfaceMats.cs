using UnityEngine;

namespace Overcooked
{
    // Shared textured surface materials for map environments (map-quality
    // pass, 2026-11-26). The beach environment builders create every surface
    // as a tinted primitive; this helper swaps the large flat panels (sand,
    // sea, deck wood) for shared textured materials while keeping the
    // caller's hex as the surface's average color: the per-renderer tint is
    // divided by the texture's measured encoded mean, and the texture
    // is tiled in world units via MaterialPropertyBlock so one material
    // serves every stage size. Non-matching names keep the flat look.
    internal static class Oc2SurfaceMats
    {
        private static Material _sand, _deck, _sea;
        private static Material _cobble, _oak, _octagon, _slate, _plaster;
        private static Material _w4ocher, _w4painted, _w4gravel;
        private static Material _deckrot;
        private static bool _loaded;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        public static void ReleaseCachedMaterials()
        {
            _sand = _deck = _sea = null;
            _cobble = _oak = _octagon = _slate = _plaster = null;
            _w4ocher = _w4painted = _w4gravel = _deckrot = null;
            _loaded = false;
        }
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int BaseMapStId = Shader.PropertyToID("_BaseMap_ST");
        private static readonly int BumpMapStId = Shader.PropertyToID("_BumpMap_ST");

        // Encoded mean albedo. SetColor accepts sRGB tint before Unity converts it for a linear project.
        private static readonly Color SandAvg = new Color(0.8748f, 0.7885f, 0.6395f);
        private static readonly Color DeckAvg = new Color(0.6865f, 0.5555f, 0.4130f);
        private static readonly Color SeaAvg = new Color(0.1882f, 0.6072f, 0.7120f);
        // Kevin environment set (B6-1): Repeat-wrapped copies of the Art
        // texture library, baked to neutral luminance (pattern only, hue
        // comes entirely from the caller's tint) with contrast compressed —
        // the library originals are dark, saturated and high-contrast,
        // which blows out under tint division. The anchors below are the
        // baked copies' raw encoded means, calibrated empirically against
        // the flat Kevin material in a same-light diorama (the encoded
        // mean is what the render path effectively multiplies by; a
        // linear-space mean anchor overbrightens ~1.7x).
        private static readonly Color CobbleAvg = new Color(0.6427f, 0.6427f, 0.6427f);
        private static readonly Color OakAvg = new Color(0.6435f, 0.6435f, 0.6435f);
        private static readonly Color OctagonAvg = new Color(0.6371f, 0.6371f, 0.6371f);
        private static readonly Color SlateAvg = new Color(0.6451f, 0.6451f, 0.6451f);
        private static readonly Color PlasterAvg = new Color(0.6499f, 0.6499f, 0.6499f);
        // World 4 set (B6-2): same neutral-luminance bake recipe as the
        // Kevin set (pattern only). The bake is affine around the source
        // mean, so the baked files' encoded mean is 0.64 by construction
        // (verified on the baked files). "asphalt" and "ocher" share the
        // ocher-dirt material at different tile scales (road mottling vs
        // swamp banks); "gravel" is the cobble bake at a fine tile for
        // rail beds; "painted" is the painted-plank bake for timber walls.
        private static readonly Color W4OcherAvg = new Color(0.6400f, 0.6400f, 0.6400f);
        private static readonly Color W4PaintedAvg = new Color(0.6400f, 0.6400f, 0.6400f);
        private static readonly Color W4GravelAvg = new Color(0.6400f, 0.6400f, 0.6400f);
        // Rotated deck-plank bake (plank-rotation unit): the DeckWood
        // pattern (same source as BeachDeck / World4Painted) baked to
        // neutral luminance with the B6 recipe and rotated 90 degrees in
        // UV space, so the grain runs along V. An MPB _BaseMap_ST cannot
        // express a UV rotation (it is axis-aligned), so the rotation
        // lives in this dedicated material variant instead. Encoded mean
        // of the baked file is 0.6400 by construction (measured).
        private static readonly Color DeckPlankRotAvg = new Color(0.6400f, 0.6400f, 0.6400f);

        private static void Load()
        {
            if (_loaded) return;
            _loaded = true;
            _sand = Resources.Load<Material>("Materials/BeachSand");
            _deck = Resources.Load<Material>("Materials/BeachDeck");
            _sea = Resources.Load<Material>("Materials/BeachSea");
            _cobble = Resources.Load<Material>("Materials/KevinCobble");
            _oak = Resources.Load<Material>("Materials/KevinOak");
            _octagon = Resources.Load<Material>("Materials/KevinOctagon");
            _slate = Resources.Load<Material>("Materials/KevinSlate");
            _plaster = Resources.Load<Material>("Materials/KevinPlaster");
            _w4ocher = Resources.Load<Material>("Materials/World4Ocher");
            _w4painted = Resources.Load<Material>("Materials/World4Painted");
            _w4gravel = Resources.Load<Material>("Materials/World4Gravel");
            _deckrot = Resources.Load<Material>("Materials/DeckPlankRot");
        }

        // Keyed variant for builders that know exactly which surface a
        // primitive is (Kevin shells/scenery, World 4 environments): same
        // tint-division and world-unit tiling as the name-routed path.
        // `vertical` tiles the front face (x/y) instead of the top face
        // (x/z) for wall blocks. `offset` shifts the sampled pattern in
        // UV units — tiled floors pass a per-tile hash offset so identical
        // tiles do not all show the same quarter of the texture.
        // `rotate90` serves plank boxes whose long axis runs along x
        // (east-west). Measured on the built-in cube: the top face maps
        // texture U to world Z and texture V to world X, so the deck
        // pattern's grain (along U) already follows a z-long plank, and
        // an x-long plank needs the pattern turned 90 degrees. Only the
        // plank keys ("deck", "painted") have a rotated variant
        // (DeckPlankRot, a dedicated rotated bake — an axis-aligned
        // _BaseMap_ST cannot rotate UVs); any other key, or a vertical
        // face, with rotate90 returns false. The rotated path also swaps
        // the ST scale components so the pattern's world-unit size stays
        // consistent under the measured axis mapping. With rotate90 off
        // the behaviour is bit-identical to before.
        // Returns false when the key or its material is unavailable, so the
        // caller keeps its flat material path.
        internal static bool TryApplyKey(Renderer renderer, string key, Vector3 scale, Color target, bool vertical = false, Vector2 offset = default, bool rotate90 = false)
        {
            Load();
            Material mat;
            Color avg;
            float tile;
            switch (key)
            {
                case "cobble": mat = _cobble; avg = CobbleAvg; tile = 4f; break;
                case "oak": mat = _oak; avg = OakAvg; tile = 2.4f; break;
                case "octagon": mat = _octagon; avg = OctagonAvg; tile = 2f; break;
                case "slate": mat = _slate; avg = SlateAvg; tile = 3f; break;
                case "plaster": mat = _plaster; avg = PlasterAvg; tile = 3f; break;
                case "asphalt": mat = _w4ocher; avg = W4OcherAvg; tile = 2f; break;
                case "ocher": mat = _w4ocher; avg = W4OcherAvg; tile = 3f; break;
                case "painted": mat = _w4painted; avg = W4PaintedAvg; tile = 2.6f; break;
                case "gravel": mat = _w4gravel; avg = W4GravelAvg; tile = 1.1f; break;
                case "deck": mat = _deck; avg = DeckAvg; tile = 2f; break;
                // Same neutral plank bake as "painted", tiled for single
                // plank boxes (~0.3 x 1.3 m, airship decks): at the
                // "painted" tile the texture's row bands land as wide as
                // the plank itself and read as checkerboard (measured).
                case "plank": mat = _w4painted; avg = W4PaintedAvg; tile = 0.45f; break;
                default: return false;
            }
            if (rotate90)
            {
                if (vertical) return false;
                if (key != "deck" && key != "painted") return false;
                mat = _deckrot; avg = DeckPlankRotAvg; tile = 2f;
            }
            if (mat == null) return false;

            renderer.sharedMaterial = mat;
            var tint = new Color(
                Mathf.Clamp(target.r / Mathf.Max(avg.r, 0.02f), 0f, 3f),
                Mathf.Clamp(target.g / Mathf.Max(avg.g, 0.02f), 0f, 3f),
                Mathf.Clamp(target.b / Mathf.Max(avg.b, 0.02f), 0f, 3f),
                1f);
            var mpb = new MaterialPropertyBlock();
            mpb.SetColor(BaseColorId, tint);
            var st = vertical
                ? new Vector4(Mathf.Abs(scale.x) / tile, Mathf.Abs(scale.y) / tile, offset.x, offset.y)
                : new Vector4(Mathf.Abs(scale.x) / tile, Mathf.Abs(scale.z) / tile, offset.x, offset.y);
            // Rotated bake: its U spans the box's x extent (not z), so the
            // world-unit tiling swaps components (see rotate90 note above).
            if (rotate90) st = new Vector4(st.y, st.x, st.z, st.w);
            mpb.SetVector(BaseMapStId, st);
            mpb.SetVector(BumpMapStId, st);
            renderer.SetPropertyBlock(mpb);
            return true;
        }

        internal static Texture2D GetWaterNormalTexture()
        {
            Load();
            if (_sea != null && _sea.HasProperty("_BumpMap"))
                return _sea.GetTexture("_BumpMap") as Texture2D;
            return null;
        }

        internal static bool TryApplySea(Renderer renderer, Vector3 scale, Color target, float tile = 5f, Vector2? scrollSpeed = null)
        {
            Load();
            if (_sea == null || renderer == null) return false;
            renderer.sharedMaterial = _sea;
            // Preserve deep jewel-toned moat/canal colors without blowing out highlights
            var tint = new Color(
                Mathf.Clamp(target.r * 1.15f, 0.06f, 0.95f),
                Mathf.Clamp(target.g * 1.18f, 0.14f, 0.98f),
                Mathf.Clamp(target.b * 1.18f, 0.18f, 1.00f),
                1f);
            float sx = Mathf.Max(0.5f, Mathf.Abs(scale.x) / tile);
            float sz = Mathf.Max(0.5f, Mathf.Abs(scale.z) / tile);
            var mpb = new MaterialPropertyBlock();
            mpb.SetColor(BaseColorId, tint);
            var st = new Vector4(sx, sz, 0f, 0f);
            mpb.SetVector(BaseMapStId, st);
            mpb.SetVector(BumpMapStId, st);
            renderer.SetPropertyBlock(mpb);
            AttachWaterRipple(renderer, sx, sz, scrollSpeed ?? new Vector2(0.022f, -0.028f), tint);
            return true;
        }

        internal static void AttachWaterRipple(Renderer renderer, float tileX, float tileZ, Vector2 speed, Color? baseTint = null)
        {
            if (renderer == null) return;
            var scroller = renderer.gameObject.GetComponent<Oc2WaterRippleScroller>()
                ?? renderer.gameObject.AddComponent<Oc2WaterRippleScroller>();
            scroller.Configure(renderer, new Vector2(tileX, tileZ), speed, baseTint);
        }

        // Routes a primitive by name: returns true when a textured material
        // was applied (caller then skips its flat material path).
        internal static bool TryApply(Renderer renderer, string name, Vector3 scale, string hex)
        {
            Load();
            Material mat;
            Color avg;
            float tile;
            bool isSea = false;
            if (name.Contains("sand") || name.Contains("Sand") || name.Contains("berm"))
            {
                mat = _sand; avg = SandAvg; tile = 3f;
            }
            else if (name.Contains("Sea") || name.Contains("sea") || name.Contains("water") || name.Contains("Pool lane"))
            {
                mat = _sea; avg = SeaAvg; tile = 5f; isSea = true;
            }
            else if (name.Contains("Deck") || name.Contains("Boardwalk") || name.Contains("walkway"))
            {
                mat = _deck; avg = DeckAvg; tile = 3f;
            }
            else
            {
                return false;
            }
            if (mat == null) return false;

            renderer.sharedMaterial = mat;
            var c = Oc2Palette.Hex(hex);
            var tint = new Color(
                Mathf.Clamp(c.r / Mathf.Max(avg.r, 0.02f), 0f, 3f),
                Mathf.Clamp(c.g / Mathf.Max(avg.g, 0.02f), 0f, 3f),
                Mathf.Clamp(c.b / Mathf.Max(avg.b, 0.02f), 0f, 3f),
                1f);
            var mpb = new MaterialPropertyBlock();
            mpb.SetColor(BaseColorId, tint);
            float sx = Mathf.Abs(scale.x) / tile;
            float sz = Mathf.Abs(scale.z) / tile;
            var st = new Vector4(sx, sz, 0f, 0f);
            mpb.SetVector(BaseMapStId, st);
            mpb.SetVector(BumpMapStId, st);
            renderer.SetPropertyBlock(mpb);
            if (isSea) AttachWaterRipple(renderer, sx, sz, new Vector2(0.020f, -0.026f), tint);
            return true;
        }
    }

    /// <summary>
    /// Zero-allocation MPB UV scroller giving all stylized water planes (World 1-3 moats/lagoons/rivers,
    /// Beach ocean & pools, World 5 canals) living flowing ripples without mutating shared .mat assets.
    /// </summary>
    internal sealed class Oc2WaterRippleScroller : MonoBehaviour
    {
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int BaseMapStId = Shader.PropertyToID("_BaseMap_ST");
        private static readonly int BumpMapStId = Shader.PropertyToID("_BumpMap_ST");

        private Renderer _renderer;
        private Vector2 _tiling = Vector2.one;
        private Vector2 _speed = new Vector2(0.020f, -0.026f);
        private Vector2 _offset;
        private bool _hasTint;
        private Color _tint;
        private MaterialPropertyBlock _mpb;

        internal void Configure(Renderer renderer, Vector2 tiling, Vector2 speed, Color? tint = null)
        {
            _renderer = renderer;
            _tiling = tiling;
            _speed = speed;
            _hasTint = tint.HasValue;
            if (tint.HasValue) _tint = tint.Value;
            _mpb ??= new MaterialPropertyBlock();
        }

        private void Update()
        {
            if (_renderer == null) return;
            float dt = Time.deltaTime;
            _offset.x = (_offset.x + _speed.x * dt) % 1f;
            _offset.y = (_offset.y + _speed.y * dt) % 1f;
            _mpb ??= new MaterialPropertyBlock();
            _renderer.GetPropertyBlock(_mpb);
            if (_hasTint) _mpb.SetColor(BaseColorId, _tint);
            _mpb.SetVector(BaseMapStId, new Vector4(_tiling.x, _tiling.y, _offset.x, _offset.y));
            _mpb.SetVector(BumpMapStId, new Vector4(_tiling.x, _tiling.y, _offset.x * 1.18f, _offset.y * 0.86f));
            _renderer.SetPropertyBlock(_mpb);
        }
    }
}
