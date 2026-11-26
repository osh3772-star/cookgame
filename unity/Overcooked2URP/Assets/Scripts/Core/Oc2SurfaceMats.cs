using UnityEngine;

namespace Overcooked
{
    // Shared textured surface materials for map environments (map-quality
    // pass, 2026-11-26). The beach environment builders create every surface
    // as a tinted primitive; this helper swaps the large flat panels (sand,
    // sea, deck wood) for shared textured materials while keeping the
    // caller's hex as the surface's average color: the per-renderer tint is
    // divided by the texture's measured linear-space mean, and the texture
    // is tiled in world units via MaterialPropertyBlock so one material
    // serves every stage size. Non-matching names keep the flat look.
    internal static class Oc2SurfaceMats
    {
        private static Material _sand, _deck, _sea;
        private static bool _loaded;
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int BaseMapStId = Shader.PropertyToID("_BaseMap_ST");
        private static readonly int BumpMapStId = Shader.PropertyToID("_BumpMap_ST");

        // Linear-space average albedo of each shared texture (measured).
        private static readonly Color SandAvg = new Color(0.7529f, 0.5928f, 0.3688f);
        private static readonly Color DeckAvg = new Color(0.4913f, 0.3192f, 0.1648f);
        private static readonly Color SeaAvg = new Color(0.0260f, 0.3270f, 0.4670f);

        private static void Load()
        {
            if (_loaded) return;
            _loaded = true;
            _sand = Resources.Load<Material>("Materials/BeachSand");
            _deck = Resources.Load<Material>("Materials/BeachDeck");
            _sea = Resources.Load<Material>("Materials/BeachSea");
        }

        // Routes a primitive by name: returns true when a textured material
        // was applied (caller then skips its flat material path).
        internal static bool TryApply(Renderer renderer, string name, Vector3 scale, string hex)
        {
            Load();
            Material mat;
            Color avg;
            float tile;
            if (name.Contains("sand") || name.Contains("Sand") || name.Contains("berm"))
            {
                mat = _sand; avg = SandAvg; tile = 3f;
            }
            else if (name.Contains("Sea") || name.Contains("sea") || name.Contains("water") || name.Contains("Pool lane"))
            {
                mat = _sea; avg = SeaAvg; tile = 5f;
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
            var st = new Vector4(Mathf.Abs(scale.x) / tile, Mathf.Abs(scale.z) / tile, 0f, 0f);
            mpb.SetVector(BaseMapStId, st);
            mpb.SetVector(BumpMapStId, st);
            renderer.SetPropertyBlock(mpb);
            return true;
        }
    }
}
