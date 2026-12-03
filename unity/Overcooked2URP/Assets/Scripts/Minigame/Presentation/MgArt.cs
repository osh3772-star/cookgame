using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Minigame props from Resources/MinigameArt (built by tools/blender/minigame,
    /// partly from Higgsfield text-to-3D). Flat-colour materials are named
    /// "MG_&lt;Role&gt;_&lt;RRGGBB&gt;" and are swapped for the shared URP material cache
    /// at spawn, so colours are exact and roles can be re-tinted:
    /// Slot = player colour, Tint/Shade = per-entity colour (and a darker shade).
    /// Textured meshes keep their own material. Every caller keeps a primitive
    /// fallback, so a missing asset never breaks a match.
    /// </summary>
    public static class MgArt
    {
        public const string Folder = "MinigameArt/";
        private static readonly Dictionary<string, GameObject> Models = new Dictionary<string, GameObject>();
        private static readonly Dictionary<Texture, Material> TexturedCache = new Dictionary<Texture, Material>();

        /// <summary>Every asset the arenas and avatars ask for (checked by EditMode tests).</summary>
        public static readonly string[] AllAssets =
        {
            "MgCastleTable", "MgCastlePedestal", "MgTorch", "MgBumperBall",
            "MgSushiPlate", "MgSushi0", "MgSushi1", "MgSushi2", "MgSushi3", "MgSushi4", "MgBeltSegment",
            "MgParasolOpen", "MgParasolClosed", "MgSkyToken0", "MgSkyToken1", "MgSkyToken2", "MgSkyToken3", "MgSkyToken4", "MgSkyToken5",
            "MgGoldenStar", "MgCloud", "MgSeagull",
            "MgRaft", "MgGoldenFish", "MgLilyPad", "MgPondRock", "MgReeds",
            "MgMineCart", "MgGem", "MgMineLantern", "MgMineArch",
            "MgRuneTile", "MgCauldron", "MgCandles",
            "MgMeteor", "MgMeteorGold", "MgMeteorSpiked",
            "MgProduceCrate", "MgCrateHeavy", "MgCrateGold", "MgCraneClaw", "MgCraneTrolley", "MgBasket",
            "MgKnife", "MgCuttingBoard", "MgChopFood0", "MgChopFood1", "MgChopFood2", "MgChopFood3", "MgChopFood4", "MgChopFood5", "MgChopRotten",
            "MgVolleyball", "MgVolleyNet", "MgPalmTree", "MgBleachers", "MgScoreboard", "MgTrophy",
            "MgSnowball", "MgSnowFort", "MgPineTree", "MgSnowman",
        };

        public static GameObject Model(string name)
        {
            if (Models.TryGetValue(name, out var m)) return m;
            m = Resources.Load<GameObject>(Folder + name);
            Models[name] = m;
            return m;
        }

        public static GameObject Spawn(string name, Transform parent, Vector3 localPos, float scale = 1f, float yaw = 0f,
            Color? slot = null, Color? tint = null, float tintGlow = 0f)
            => Spawn(name, parent, localPos, Vector3.one * scale, yaw, slot, tint, tintGlow);

        public static GameObject Spawn(string name, Transform parent, Vector3 localPos, Vector3 scale, float yaw,
            Color? slot = null, Color? tint = null, float tintGlow = 0f)
        {
            var model = Model(name);
            if (model == null) return null;
            var go = Object.Instantiate(model, parent, false);
            go.name = name;
            go.transform.localPosition = localPos;
            go.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            go.transform.localScale = Vector3.Scale(go.transform.localScale, scale);
            foreach (var c in go.GetComponentsInChildren<Collider>(true)) Object.Destroy(c);
            var inst = go.AddComponent<MgArtInstance>();
            foreach (var r in go.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                {
                    var src = mats[i];
                    if (!TryParse(src != null ? src.name : null, out string role, out Color color))
                    {
                        mats[i] = EnsureUrp(src);
                        continue;
                    }
                    switch (role)
                    {
                        case "Slot":
                            mats[i] = MgVisuals.Mat(slot ?? color, 0.45f);
                            break;
                        case "Tint":
                            inst.Track(r, i, false);
                            mats[i] = MgVisuals.Mat(tint ?? color, 0.5f, 0f, tintGlow);
                            break;
                        case "Shade":
                            inst.Track(r, i, true);
                            mats[i] = MgVisuals.Mat(tint.HasValue ? Shade(tint.Value) : color, 0.35f);
                            break;
                        default:
                            mats[i] = RoleMaterial(role, color);
                            break;
                    }
                }
                r.sharedMaterials = mats;
            }
            return go;
        }

        /// <summary>Re-colours the Tint/Shade slots of a spawned prop.</summary>
        public static void Retint(GameObject go, Color tint, float glow)
        {
            if (go == null) return;
            var inst = go.GetComponent<MgArtInstance>();
            if (inst == null) return;
            inst.Apply(MgVisuals.Mat(tint, 0.5f, 0f, glow), MgVisuals.Mat(Shade(tint), 0.35f));
        }

        public static Color Shade(Color c) => new Color(c.r * 0.42f + 0.05f, c.g * 0.42f + 0.05f, c.b * 0.42f + 0.08f, 1f);

        public static bool TryParse(string materialName, out string role, out Color color)
        {
            role = null;
            color = Color.white;
            if (string.IsNullOrEmpty(materialName) || !materialName.StartsWith("MG_")) return false;
            // Unity may append " (Instance)" or importer suffixes; the hex is the 6 chars after the 2nd '_'.
            int second = materialName.IndexOf('_', 3);
            if (second < 0 || materialName.Length < second + 7) return false;
            role = materialName.Substring(3, second - 3);
            return ColorUtility.TryParseHtmlString("#" + materialName.Substring(second + 1, 6), out color);
        }

        private static Material RoleMaterial(string role, Color c)
        {
            switch (role)
            {
                case "Gloss": return MgVisuals.Mat(c, 0.68f);
                case "Metal": return MgVisuals.Mat(c, 0.62f, 0.75f);
                case "Gold": return MgVisuals.Mat(c, 0.72f, 0.85f, 0.25f);
                case "Glow": return MgVisuals.Mat(c, 0.4f, 0f, 1.1f);
                case "Glass": return MgVisuals.Mat(new Color(c.r, c.g, c.b, 0.32f), 0.9f);
                default: return MgVisuals.Mat(c, 0.22f);
            }
        }

        private static Material EnsureUrp(Material src)
        {
            if (src == null) return MgVisuals.Mat(Color.white);
            if (src.shader != null && src.shader.name.Contains("Universal Render Pipeline")) return src;
            var tex = src.mainTexture;
            if (tex == null) return MgVisuals.Mat(src.HasProperty("_Color") ? src.color : Color.white);
            if (TexturedCache.TryGetValue(tex, out var m) && m != null) return m;
            m = new Material(MgVisuals.LitShader) { name = src.name };
            if (m.HasProperty("_BaseMap")) m.SetTexture("_BaseMap", tex);
            m.mainTexture = tex;
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", 0.25f);
            TexturedCache[tex] = m;
            return m;
        }

        public static void ReleaseCache()
        {
            foreach (var m in TexturedCache.Values) if (m != null) Object.Destroy(m);
            TexturedCache.Clear();
            Models.Clear();
        }
    }

    /// <summary>Remembers which material slots of a spawned prop are re-tintable.</summary>
    public sealed class MgArtInstance : MonoBehaviour
    {
        private readonly List<Renderer> _renderers = new List<Renderer>();
        private readonly List<int> _indices = new List<int>();
        private readonly List<bool> _shade = new List<bool>();
        private Material _lastTint, _lastShade;

        public void Track(Renderer r, int index, bool shade)
        {
            _renderers.Add(r);
            _indices.Add(index);
            _shade.Add(shade);
        }

        public void Apply(Material tint, Material shade)
        {
            if (tint == _lastTint && shade == _lastShade) return;
            _lastTint = tint;
            _lastShade = shade;
            for (int k = 0; k < _renderers.Count; k++)
            {
                var r = _renderers[k];
                if (r == null) continue;
                var mats = r.sharedMaterials;
                mats[_indices[k]] = _shade[k] ? shade : tint;
                r.sharedMaterials = mats;
            }
        }
    }

    /// <summary>Small per-object scratch for presentation-only animation (lids, swaps, headings).</summary>
    public sealed class MgAnimState : MonoBehaviour
    {
        public Vector3 basePos;
        public Quaternion baseRot = Quaternion.identity;
        public Vector3 lastPos;
        public bool hasLast;
        public float t;
        public int key = -1;
        public float yaw;
        public TrailRenderer trail;
        public Vector3 trailLast;
        public bool trailHas;
        public int trailOwner;
    }
}
