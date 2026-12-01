using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Lightweight, zero-GC-per-frame animation and serving-reaction driver attached to
    /// every upgraded customer/visitor across all stages.
    /// - Desynchronizes idle animations across cloned/grouped diners via hashed phase offsets
    ///   and subtle speed variation so crowds feel organically alive.
    /// - Reacts globally when any dish is successfully served (via <see cref="CelebrateAll"/>),
    ///   triggering skeletal CheerDiner clips and a lively Pixar squash-and-stretch celebration bounce.
    /// </summary>
    public sealed class Oc2DinerLifeController : MonoBehaviour
    {
        private static readonly List<Oc2DinerLifeController> s_active = new List<Oc2DinerLifeController>(32);
        private static readonly Dictionary<string, RuntimeAnimatorController> s_overrideCache = new Dictionary<string, RuntimeAnimatorController>(16);
        private static readonly int HashIsCheering = Animator.StringToHash("IsCheering");
        private static readonly int HashIdleState = Animator.StringToHash("IdleDiner");
        private static readonly int HashCheerState = Animator.StringToHash("CheerDiner");

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            s_active.Clear();
            s_overrideCache.Clear();
        }

        private static string ResolveOverrideKey(GameObject root)
        {
            if (root == null) return null;
            bool hasMinerRig = false;
            bool hasMineBench = false;
            bool hasBistroGourmet = false;
            var transforms = root.GetComponentsInChildren<Transform>(true);
            for (int i = 0; i < transforms.Length; i++)
            {
                string n = transforms[i].name;
                if (n.IndexOf("KidVisitor", System.StringComparison.OrdinalIgnoreCase) >= 0) return null;
                if (n.IndexOf("east_table_mustard", System.StringComparison.OrdinalIgnoreCase) >= 0) return "DinerTableVisitors";
                if (n.IndexOf("LeftGondola", System.StringComparison.OrdinalIgnoreCase) >= 0 ||
                    n.IndexOf("RightGondola", System.StringComparison.OrdinalIgnoreCase) >= 0) return "GondolaSeats";
                if (n.IndexOf("CastleBearGuest", System.StringComparison.OrdinalIgnoreCase) >= 0) return "CastleBearGuest";
                if (n.IndexOf("CastleFoxGuest", System.StringComparison.OrdinalIgnoreCase) >= 0) return "CastleFoxGuest";
                if (n.IndexOf("AlienDinerGreen", System.StringComparison.OrdinalIgnoreCase) >= 0) return "AlienDinerGreen";
                if (n.IndexOf("AlienDinerPurple", System.StringComparison.OrdinalIgnoreCase) >= 0) return "AlienDinerPurple";
                if (n.IndexOf("FlotationSwimmer", System.StringComparison.OrdinalIgnoreCase) >= 0 ||
                    n.IndexOf("FlotationTube", System.StringComparison.OrdinalIgnoreCase) >= 0) return "FlotationTubeVisitor";
                if (n.IndexOf("BistroGrannyDiner", System.StringComparison.OrdinalIgnoreCase) >= 0) return "BistroGrannyDiner";
                if (n.IndexOf("SkyAviatorDiner", System.StringComparison.OrdinalIgnoreCase) >= 0) return "SkyAviatorDiner";
                if (n.IndexOf("WinterSantaNpc", System.StringComparison.OrdinalIgnoreCase) >= 0) return "WinterSantaNpc";
                if (n.IndexOf("MineBench", System.StringComparison.OrdinalIgnoreCase) >= 0) hasMineBench = true;
                if (n.IndexOf("Miner_Seated_Rig", System.StringComparison.OrdinalIgnoreCase) >= 0 ||
                    n.IndexOf("QuarryMiner", System.StringComparison.OrdinalIgnoreCase) >= 0) hasMinerRig = true;
                if (n.IndexOf("Guest_Seated_4_Rig", System.StringComparison.OrdinalIgnoreCase) >= 0 ||
                    n.IndexOf("BistroGourmet", System.StringComparison.OrdinalIgnoreCase) >= 0) hasBistroGourmet = true;
            }
            if (hasMineBench) return "MinerWoodBench";
            if (hasMinerRig) return "MinerVisitor";
            if (hasBistroGourmet) return "SeatedCaramelVisitor";
            return null;
        }

        private static RuntimeAnimatorController LoadOverrideController(GameObject root)
        {
            string key = ResolveOverrideKey(root);
            if (string.IsNullOrEmpty(key)) return null;
            if (s_overrideCache.TryGetValue(key, out var cached)) return cached;
            var loaded = Resources.Load<RuntimeAnimatorController>("DinerOverrides/" + key);
            s_overrideCache[key] = loaded;
            return loaded;
        }

        private Animator[] _animators;
        private bool[] _hasCheerParam;
        private Vector3 _baseScale = Vector3.one;
        private float _cheerStartTime = -10f;
        private float _cheerEndTime = -10f;
        private float _phaseSeed;
        private bool _wasCheering;
        private bool _initialized;

        /// <summary>Attach or retrieve a life controller on a spawned customer root and bind its AnimatorController.</summary>
        public static Oc2DinerLifeController Attach(GameObject target, RuntimeAnimatorController controller = null, float phaseOffset = -1f)
        {
            if (target == null) return null;
            var life = target.GetComponent<Oc2DinerLifeController>();
            if (life == null) life = target.AddComponent<Oc2DinerLifeController>();
            life.Configure(controller, phaseOffset);
            return life;
        }

        /// <summary>
        /// Triggers a joyful celebration across all active customers in the current stage
        /// when a chef delivers a matching dish.
        /// </summary>
        public static void CelebrateAll(Vector3 serveWorldPos, float duration = 2.6f)
        {
            float now = Time.time;
            for (int i = s_active.Count - 1; i >= 0; i--)
            {
                var c = s_active[i];
                if (c == null)
                {
                    s_active.RemoveAt(i);
                    continue;
                }
                float dist = Vector3.Distance(c.transform.position, serveWorldPos);
                float stagger = Mathf.Clamp(dist * 0.025f, 0f, 0.24f);
                c.TriggerCheer(now + stagger, duration);
            }
        }

        /// <summary>Applies an optional palette variant material to the primary customer body mesh.</summary>
        public static void ApplyBodyMaterialVariant(GameObject target, Material variantMat)
        {
            if (target == null || variantMat == null) return;
            var renderers = target.GetComponentsInChildren<Renderer>(true);
            for (int i = 0; i < renderers.Length; i++)
            {
                var r = renderers[i];
                if (r == null) continue;
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int m = 0; m < mats.Length; m++)
                {
                    if (mats[m] == null) continue;
                    string mn = mats[m].name;
                    if (mn.Contains("BistroGourmet") || mn.Contains("QuarryMiner") || mn.Contains("Seated"))
                    {
                        mats[m] = variantMat;
                        changed = true;
                    }
                }
                if (changed) r.sharedMaterials = mats;
            }
        }

        private void Awake()
        {
            _baseScale = transform.localScale;
            CacheAnimators();
        }

        private void OnEnable()
        {
            if (!s_active.Contains(this)) s_active.Add(this);
        }

        private void OnDisable()
        {
            s_active.Remove(this);
        }

        private void Start()
        {
            if (!_initialized) Configure(null, -1f);
        }

        private void CacheAnimators()
        {
            _animators = GetComponentsInChildren<Animator>(true);
            _hasCheerParam = new bool[_animators.Length];
            RefreshParamFlags();
        }

        private void RefreshParamFlags()
        {
            if (_animators == null) return;
            for (int i = 0; i < _animators.Length; i++)
            {
                var a = _animators[i];
                bool found = false;
                if (a != null && a.runtimeAnimatorController != null)
                {
                    var ps = a.parameters;
                    for (int p = 0; p < ps.Length; p++)
                    {
                        if (ps[p].nameHash == HashIsCheering)
                        {
                            found = true;
                            break;
                        }
                    }
                }
                _hasCheerParam[i] = found;
            }
        }

        public void Configure(RuntimeAnimatorController controller, float phaseOffset)
        {
            _baseScale = transform.localScale;
            if (_animators == null || _animators.Length == 0) CacheAnimators();

            if (phaseOffset < 0f)
            {
                Vector3 wp = transform.position;
                float h = Mathf.Abs(Mathf.Sin(wp.x * 12.9898f + wp.z * 78.233f) * 43758.5453f);
                _phaseSeed = h - Mathf.Floor(h);
            }
            else
            {
                _phaseSeed = Mathf.Repeat(phaseOffset, 1f);
            }

            var exactOverride = LoadOverrideController(gameObject);
            for (int i = 0; i < _animators.Length; i++)
            {
                var a = _animators[i];
                if (a == null) continue;
                if (exactOverride != null)
                {
                    a.runtimeAnimatorController = exactOverride;
                }
                else if (controller != null && a.runtimeAnimatorController == null)
                {
                    a.runtimeAnimatorController = controller;
                }
                a.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                a.applyRootMotion = false;
                float childPhase = Mathf.Repeat(_phaseSeed + i * 0.31f, 1f);
                a.speed = 0.90f + 0.22f * Mathf.Repeat(_phaseSeed * 1.73f + i * 0.29f, 1f);
                if (a.runtimeAnimatorController != null && a.isActiveAndEnabled && a.HasState(0, HashIdleState))
                {
                    a.Play(HashIdleState, 0, childPhase);
                }
            }
            RefreshParamFlags();
            _initialized = true;
        }

        public void TriggerCheer(float startTime, float duration)
        {
            _cheerStartTime = startTime;
            _cheerEndTime = Mathf.Max(_cheerEndTime, startTime + duration);
        }

        private void Update()
        {
            float now = Time.time;
            bool cheering = now >= _cheerStartTime && now <= _cheerEndTime;

            if (cheering != _wasCheering)
            {
                _wasCheering = cheering;
                if (_animators != null)
                {
                    for (int i = 0; i < _animators.Length; i++)
                    {
                        var a = _animators[i];
                        if (a == null || !a.isActiveAndEnabled || a.runtimeAnimatorController == null) continue;
                        if (_hasCheerParam[i])
                        {
                            a.SetBool(HashIsCheering, cheering);
                        }
                        else if (cheering && a.HasState(0, HashCheerState))
                        {
                            a.CrossFade(HashCheerState, 0.12f, 0);
                        }
                        else if (!cheering && a.HasState(0, HashIdleState))
                        {
                            a.CrossFade(HashIdleState, 0.20f, 0);
                        }
                    }
                }
                if (!cheering)
                {
                    transform.localScale = _baseScale;
                }
            }

            if (cheering)
            {
                float elapsed = now - _cheerStartTime;
                float fade = Mathf.Clamp01((_cheerEndTime - now) * 2.5f);
                float bounce = Mathf.Abs(Mathf.Sin(elapsed * 8.5f + _phaseSeed * 6.283f)) * 0.065f * fade;
                transform.localScale = new Vector3(
                    _baseScale.x * (1f - bounce * 0.35f),
                    _baseScale.y * (1f + bounce),
                    _baseScale.z * (1f - bounce * 0.35f)
                );
            }
        }
    }
}
