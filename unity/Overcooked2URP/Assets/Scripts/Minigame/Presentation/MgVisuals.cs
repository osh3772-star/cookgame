using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Builds a roster chef model under a pivot, the same way the kitchen does
    /// (FK roster FBX normalised to 1.24 m on the ground, Tripo slot with its
    /// own animator, generic animated chef as fallback). Kept separate from
    /// ChefController so the minigame never touches the kitchen chef class;
    /// ChefController.RebuildChefVisual can adopt it later to drop the copy.
    /// </summary>
    public static class ChefRosterVisual
    {
        public const float ChefHeight = 1.24f;

        public static GameObject Build(Transform pivot, int rosterIdx, Oc2AssetCatalog catalog, out Animator animator)
        {
            animator = null;
            if (catalog == null) return Fallback(pivot);
            bool tripo = rosterIdx == Oc2GameSession.TripoChefRosterIndex;
            GameObject prefab = null;
            RuntimeAnimatorController controller = null;
            bool fk = false;
            if (!tripo && catalog.fkChefRosterFbxs != null && rosterIdx >= 0 && rosterIdx < catalog.fkChefRosterFbxs.Length
                && catalog.fkChefRosterFbxs[rosterIdx] != null)
            {
                prefab = catalog.fkChefRosterFbxs[rosterIdx];
                fk = true;
            }
            else if (tripo && catalog.tripoChefFbx != null)
            {
                prefab = catalog.tripoChefFbx;
                controller = catalog.tripoChefAnimatorController != null ? catalog.tripoChefAnimatorController : catalog.chefAnimatorController;
            }
            else
            {
                prefab = catalog.chefAnimatedFbx;
                controller = catalog.chefAnimatorController;
            }
            if (prefab == null) return Fallback(pivot);

            var inst = Object.Instantiate(prefab, pivot);
            inst.name = fk ? $"ChefFkRig_{rosterIdx}" : "ChefRigRoot";
            foreach (var c in inst.GetComponentsInChildren<Collider>(true)) Object.Destroy(c);
            foreach (var t in inst.GetComponentsInChildren<Transform>(true))
                if (t.name.Contains("forward_arrow_gizmo") || t.name == "KnifeSocket_R") t.gameObject.SetActive(false);
            EnsureUrp(inst);
            if (TryBounds(inst, out var b) && b.size.y > 0.1f)
            {
                float scale = ChefHeight / b.size.y;
                float localMinY = pivot.InverseTransformPoint(b.min).y;
                inst.transform.localScale = Vector3.one * scale;
                inst.transform.localPosition = new Vector3(0f, -localMinY * scale, 0f);
            }
            if (!fk)
            {
                animator = inst.GetComponentInChildren<Animator>(true);
                if (animator != null && controller != null)
                {
                    animator.runtimeAnimatorController = controller;
                    animator.applyRootMotion = false;
                }
            }
            return inst;
        }

        private static GameObject Fallback(Transform pivot)
        {
            var body = MgVisuals.Prim(PrimitiveType.Capsule, pivot, new Vector3(0f, 0.62f, 0f), new Vector3(0.7f, 0.62f, 0.7f), Oc2Palette.HudParchment);
            MgVisuals.Prim(PrimitiveType.Sphere, body.transform, new Vector3(0f, 1.05f, 0f), new Vector3(0.9f, 0.45f, 0.9f), Color.white);
            return body;
        }

        private static void EnsureUrp(GameObject root)
        {
            Shader urpLit = MgVisuals.LitShader;
            if (urpLit == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m != null && m.shader != null && !m.shader.name.Contains("Universal Render Pipeline"))
                    {
                        Color prev = m.HasProperty("_Color") ? m.GetColor("_Color") : Oc2Palette.HudParchment;
                        mats[i] = MgVisuals.Mat(prev);
                        changed = true;
                    }
                }
                if (changed) r.sharedMaterials = mats;
            }
        }

        private static bool TryBounds(GameObject root, out Bounds bounds)
        {
            bounds = default;
            bool has = false;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                if (!has) { bounds = r.bounds; has = true; }
                else bounds.Encapsulate(r.bounds);
            }
            return has;
        }
    }

    /// <summary>Procedural primitives and a colour-keyed URP material cache for arenas and props.</summary>
    public static class MgVisuals
    {
        private static readonly Dictionary<long, Material> Cache = new Dictionary<long, Material>();
        private static Shader _lit;

        public static Shader LitShader
        {
            get
            {
                if (_lit == null) _lit = Shader.Find("Universal Render Pipeline/Lit");
                return _lit;
            }
        }

        public static readonly Color[] SlotColors =
        {
            Oc2Palette.Chef1Blue, Oc2Palette.Chef2Coral, Oc2Palette.Hex("#3DBE5A"), Oc2Palette.Hex("#9B5DE5"),
        };

        public static readonly Color Gold = Oc2Palette.Hex("#F6C343");

        public static Material Mat(Color c, float smooth = 0.35f, float metal = 0f, float emission = 0f)
        {
            Color32 k = c;
            long key = ((long)k.r << 24) | ((long)k.g << 16) | ((long)k.b << 8) | k.a;
            key = key * 131 + Mathf.RoundToInt(smooth * 20f) * 7 + Mathf.RoundToInt(metal * 20f) * 3 + Mathf.RoundToInt(emission * 10f);
            if (Cache.TryGetValue(key, out var m) && m != null) return m;
            m = LitShader != null ? new Material(LitShader) : new Material(Shader.Find("Standard"));
            m.name = $"Mg_{ColorUtility.ToHtmlStringRGB(c)}";
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c);
            m.color = c;
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metal);
            if (emission > 0f && m.HasProperty("_EmissionColor"))
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", c * emission);
            }
            if (c.a < 0.99f && m.HasProperty("_Surface"))
            {
                m.SetFloat("_Surface", 1f);
                m.SetFloat("_Blend", 0f);
                m.SetOverrideTag("RenderType", "Transparent");
                m.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
                m.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
                m.SetInt("_ZWrite", 0);
                m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                m.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;
            }
            Cache[key] = m;
            return m;
        }

        public static GameObject Prim(PrimitiveType type, Transform parent, Vector3 localPos, Vector3 scale, Color color,
            float smooth = 0.35f, float metal = 0f, float emission = 0f, string name = null)
        {
            var go = GameObject.CreatePrimitive(type);
            if (name != null) go.name = name;
            var col = go.GetComponent<Collider>();
            if (col != null) Object.Destroy(col);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = Mat(color, smooth, metal, emission);
            return go;
        }

        public static void Tint(GameObject go, Color color, float emission = 0f)
        {
            if (go == null) return;
            foreach (var r in go.GetComponentsInChildren<Renderer>(true)) r.sharedMaterial = Mat(color, 0.35f, 0f, emission);
        }

        /// <summary>Spawns a StageCraft prop from Resources if it exists (null otherwise).</summary>
        public static GameObject Prop(string name, Transform parent, Vector3 pos, float scale, float yaw = 0f)
        {
            var model = StageWorkshop.Load(name);
            return model != null ? StageWorkshop.Spawn(model, parent, pos, Vector3.one * scale, yaw) : null;
        }

        public static void ReleaseCache()
        {
            foreach (var m in Cache.Values) if (m != null) Object.Destroy(m);
            Cache.Clear();
        }
    }
}
