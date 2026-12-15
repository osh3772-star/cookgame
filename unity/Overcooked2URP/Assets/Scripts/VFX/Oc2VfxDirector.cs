using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Pool;

namespace Overcooked
{
    public enum Oc2VfxKind
    {
        StepDust = 0,
        ChopSlice = 1,
        DeliveryBurst = 2,
        WashBubbles = 3,
        ExtinguishFoam = 4,
        CookReadySpark = 5
    }

    /// <summary>
    /// Pooled ParticleSystem manager using Oc2AssetCatalog transparent/additive URP materials
    /// and strict Oc2Palette tints. Never instantiates or leaves untinted default particles.
    /// </summary>
    public sealed class Oc2VfxDirector : MonoBehaviour
    {
        private static Oc2VfxDirector _instance;
        public static Oc2VfxDirector Instance
        {
            get
            {
                if (_instance == null)
                {
                    _instance = FindAnyObjectByType<Oc2VfxDirector>();
                    if (_instance == null)
                    {
                        var go = new GameObject("Oc2VfxDirector");
                        _instance = go.AddComponent<Oc2VfxDirector>();
                    }
                }
                return _instance;
            }
        }

        private Oc2AssetCatalog _catalog;
        private ObjectPool<ParticleSystem> _burstPool;
        private Material _burstMaterial;
        private MaterialPropertyBlock _burstProperties;
        private static readonly int ShapeId = Shader.PropertyToID("_Shape");
        public int CreatedPoolInstances { get; private set; }

        private void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }
            _instance = this;
            _burstProperties = new MaterialPropertyBlock();
            _catalog = Oc2AssetCatalog.LoadDefault();
            _burstMaterial = Resources.Load<Material>("ServiceBurst");
            InitPool();
        }

        private void OnDestroy()
        {
            if (_instance == this) _instance = null;
            _catalog = null;
        }

        private void InitPool()
        {
            _burstPool = new ObjectPool<ParticleSystem>(
                createFunc: CreatePooledParticle,
                actionOnGet: ps =>
                {
                    if (ps != null) ps.gameObject.SetActive(true);
                },
                actionOnRelease: ps =>
                {
                    if (ps != null)
                    {
                        ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
                        ps.gameObject.SetActive(false);
                    }
                },
                actionOnDestroy: ps =>
                {
                    if (ps != null) Destroy(ps.gameObject);
                },
                collectionCheck: false,
                defaultCapacity: 12,
                maxSize: 32);
        }

        private ParticleSystem CreatePooledParticle()
        {
            CreatedPoolInstances++;
            var go = new GameObject($"PooledVfx_{CreatedPoolInstances}");
            go.transform.SetParent(transform, false);
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = false;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startColor = Oc2Palette.AccentGold;

            var em = ps.emission;
            em.enabled = false;

            var sol = ps.sizeOverLifetime;
            sol.enabled = true;
            sol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, 0.72f), new Keyframe(0.16f, 1f),
                new Keyframe(0.65f, 0.86f), new Keyframe(1f, 0.16f)));
            var fade = new Gradient();
            fade.SetKeys(
                new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(.94f, .6f), new GradientAlphaKey(0f, 1f) });
            var overLife = ps.colorOverLifetime;
            overLife.enabled = true;
            overLife.color = fade;
            var spin = ps.rotationOverLifetime;
            spin.z = new ParticleSystem.MinMaxCurve(-4.5f, 5.5f);

            var ren = ps.GetComponent<ParticleSystemRenderer>();
            ren.sharedMaterial = _burstMaterial != null ? _burstMaterial : _catalog?.particleAlphaMat;
            return ps;
        }

        private void SelectShape(ParticleSystemRenderer renderer, Oc2VfxKind kind)
        {
            if (_burstProperties == null) _burstProperties = new MaterialPropertyBlock();
            _burstProperties.SetFloat(ShapeId, (int)kind);
            renderer.SetPropertyBlock(_burstProperties);
        }

        public ParticleSystem SpawnBurst(Oc2VfxKind kind, Vector3 worldPos, Color? overrideColor = null)
        {
            if (_burstPool == null) InitPool();
            var ps = _burstPool.Get();
            ps.transform.position = worldPos;
            ps.transform.rotation = Quaternion.identity;
            var main = ps.main;
            var shape = ps.shape;
            var ren = ps.GetComponent<ParticleSystemRenderer>();

            var spin = ps.rotationOverLifetime;
            spin.enabled = kind == Oc2VfxKind.ChopSlice || kind == Oc2VfxKind.DeliveryBurst;
            SelectShape(ren, kind);
            // Cone and circle normals point along local Z. Aim station bursts up from the worktop.
            shape.rotation = new Vector3(-90f, 0f, 0f);
            main.startRotation = new ParticleSystem.MinMaxCurve(-0.6f, 0.6f);
            int count = 10;
            switch (kind)
            {
                case Oc2VfxKind.StepDust:
                    main.startLifetime = 0.32f;
                    main.startSpeed = 1.4f;
                    main.startSize = 0.22f;
                    main.gravityModifier = 0.05f;
                    main.startColor = overrideColor ?? Oc2Palette.CloudPuffWhite;
                    shape.shapeType = ParticleSystemShapeType.Circle;
                    shape.radius = 0.14f;
                    count = 5;
                    break;

                case Oc2VfxKind.ChopSlice:
                    main.startLifetime = new ParticleSystem.MinMaxCurve(.13f, .23f);
                    main.startSpeed = new ParticleSystem.MinMaxCurve(.55f, 1.1f);
                    main.startSize = new ParticleSystem.MinMaxCurve(.035f, .075f);
                    main.gravityModifier = .72f;
                    main.startColor = overrideColor ?? Oc2Palette.StatusEmerald;
                    shape.shapeType = ParticleSystemShapeType.Cone;
                    shape.angle = 49f;
                    shape.radius = .034f;
                    count = 5;
                    break;

                case Oc2VfxKind.DeliveryBurst:
                    main.startLifetime = 0.78f;
                    main.startSpeed = new ParticleSystem.MinMaxCurve(1.4f, 3.1f);
                    main.startSize = 0.24f;
                    main.gravityModifier = 0.65f;
                    main.startColor = new ParticleSystem.MinMaxGradient(overrideColor ?? Oc2Palette.AccentGold, overrideColor ?? Oc2Palette.StatusEmerald);
                    shape.shapeType = ParticleSystemShapeType.Cone;
                    shape.angle = 53f;
                    shape.radius = 0.25f;
                    count = 23;
                    break;

                case Oc2VfxKind.WashBubbles:
                    main.startLifetime = new ParticleSystem.MinMaxCurve(0.52f, 0.82f);
                    main.startSpeed = new ParticleSystem.MinMaxCurve(0.55f, 1.3f);
                    main.startSize = new ParticleSystem.MinMaxCurve(0.19f, 0.35f);
                    main.gravityModifier = -0.22f;
                    main.startColor = new ParticleSystem.MinMaxGradient(new Color32(95, 217, 239, 255), Color.white);
                    shape.shapeType = ParticleSystemShapeType.Cone;
                    shape.angle = 34f;
                    shape.radius = 0.18f;
                    count = 9;
                    break;

                case Oc2VfxKind.ExtinguishFoam:
                    main.startLifetime = 0.45f;
                    main.startSpeed = 3.2f;
                    main.startSize = 0.28f;
                    main.gravityModifier = 0.12f;
                    main.startColor = Oc2Palette.CloudPuffWhite;
                    shape.shapeType = ParticleSystemShapeType.Cone;
                    shape.angle = 22f;
                    shape.radius = 0.12f;
                    count = 12;
                    break;

                case Oc2VfxKind.CookReadySpark:
                    main.startLifetime = 0.5f;
                    main.startSpeed = 2.5f;
                    main.startSize = new ParticleSystem.MinMaxCurve(0.17f, 0.34f);
                    main.gravityModifier = 0.2f;
                    main.startColor = Oc2Palette.AccentGold;
                    shape.shapeType = ParticleSystemShapeType.Sphere;
                    shape.radius = 0.2f;
                    count = 9;
                    break;
            }

            ps.Clear(true);
            ps.Play(true);
            ps.Emit(count);
            ScheduleRelease(ps, main.startLifetime.constantMax + 0.12f);
            return ps;
        }

        /// <summary>
        /// Dedicated two-layer fire: an additive orange/yellow flame cone
        /// with a rising grey smoke wisp above it. Replaces the generic
        /// steam loop tinted StatusDanger that station and floor fires used
        /// before - a single flat red puff read as smoke, not fire.
        /// Returns the effect root; destroy it to put the fire out.
        /// </summary>
        public GameObject AttachFireEffect(Transform parent, Vector3 localPos, float baseRadius = 0.3f)
        {
            // Scale calibration (2026-11-29, measured against the reference
            // captures): at the 0.30 m reference radius the emitter read
            // about 45% too small - the reference floor fires and the
            // Kevin-4 hearth flames span roughly a full tile (~1 m) wide
            // and tall with dense particles, while this emitter covered
            // ~0.68 m with ~14 flame particles alive. Adding the missing
            // 0.135 m (45% of the reference radius) to every caller's
            // radius before the usual scaling lands the default fire at
            // s = 1.45 (~0.99 m wide, ~70-particle cap, ~20 alive) and
            // keeps larger fire zones proportionally tamer than a flat
            // x1.45 multiplier would.
            float s = Mathf.Max(0.4f, (baseRadius + 0.135f) / 0.3f);
            float rootS = Mathf.Sqrt(s);
            var root = new GameObject("FireEffect");
            root.transform.SetParent(parent, false);
            root.transform.localPosition = localPos;

            var flameGo = new GameObject("Flames");
            flameGo.transform.SetParent(root.transform, false);
            var flame = flameGo.AddComponent<ParticleSystem>();
            var fm = flame.main;
            fm.loop = true;
            fm.playOnAwake = true;
            fm.startLifetime = new ParticleSystem.MinMaxCurve(0.34f, 0.6f);
            fm.startSpeed = new ParticleSystem.MinMaxCurve(0.9f * rootS, 1.6f * rootS);
            fm.startSize = new ParticleSystem.MinMaxCurve(0.20f * s, 0.36f * s);
            fm.gravityModifier = -0.25f;
            fm.startColor = new ParticleSystem.MinMaxGradient(
                Oc2Palette.Hex("#FF7A1A"), Oc2Palette.Hex("#FFC93C"));
            fm.maxParticles = Mathf.RoundToInt(48f * s);
            var fEm = flame.emission;
            fEm.enabled = true;
            fEm.rateOverTime = 30f * s;
            var fShape = flame.shape;
            fShape.shapeType = ParticleSystemShapeType.Cone;
            fShape.angle = 20f;
            fShape.radius = 0.16f * s;
            fShape.rotation = new Vector3(-90f, 0f, 0f);
            var fCol = flame.colorOverLifetime;
            fCol.enabled = true;
            var fGrad = new Gradient();
            fGrad.SetKeys(
                new[] { new GradientColorKey(new Color(1f, 0.85f, 0.45f), 0f), new GradientColorKey(new Color(1f, 0.35f, 0.08f), 1f) },
                new[] { new GradientAlphaKey(0.95f, 0f), new GradientAlphaKey(0.9f, 0.45f), new GradientAlphaKey(0f, 1f) });
            fCol.color = fGrad;
            var fSol = flame.sizeOverLifetime;
            fSol.enabled = true;
            fSol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, 0.65f), new Keyframe(0.4f, 1f), new Keyframe(1f, 0.12f)));
            flame.GetComponent<ParticleSystemRenderer>().material = _catalog != null && _catalog.particleAdditiveMat != null
                ? _catalog.particleAdditiveMat
                : new Material(Shader.Find("Sprites/Default"));

            var smokeGo = new GameObject("Smoke");
            smokeGo.transform.SetParent(root.transform, false);
            smokeGo.transform.localPosition = new Vector3(0f, 0.30f * s, 0f);
            var smoke = smokeGo.AddComponent<ParticleSystem>();
            var sm = smoke.main;
            sm.loop = true;
            sm.playOnAwake = true;
            sm.startLifetime = new ParticleSystem.MinMaxCurve(1.1f, 1.8f);
            sm.startSpeed = new ParticleSystem.MinMaxCurve(0.45f, 0.75f);
            sm.startSize = new ParticleSystem.MinMaxCurve(0.30f * s, 0.48f * s);
            sm.gravityModifier = -0.12f;
            sm.startColor = new Color(0.13f, 0.12f, 0.12f, 0.5f);
            sm.maxParticles = Mathf.RoundToInt(22f * s);
            var sEm = smoke.emission;
            sEm.enabled = true;
            sEm.rateOverTime = 9f * s;
            var sShape = smoke.shape;
            sShape.shapeType = ParticleSystemShapeType.Cone;
            sShape.angle = 14f;
            sShape.radius = 0.13f * s;
            sShape.rotation = new Vector3(-90f, 0f, 0f);
            var sCol = smoke.colorOverLifetime;
            sCol.enabled = true;
            var sGrad = new Gradient();
            sGrad.SetKeys(
                new[] { new GradientColorKey(new Color(0.16f, 0.15f, 0.15f), 0f), new GradientColorKey(new Color(0.35f, 0.34f, 0.34f), 1f) },
                new[] { new GradientAlphaKey(0.55f, 0f), new GradientAlphaKey(0f, 1f) });
            sCol.color = sGrad;
            var sSol = smoke.sizeOverLifetime;
            sSol.enabled = true;
            sSol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, 0.55f), new Keyframe(1f, 1.9f)));
            smoke.GetComponent<ParticleSystemRenderer>().material = _catalog != null && _catalog.particleAlphaMat != null
                ? _catalog.particleAlphaMat
                : new Material(Shader.Find("Sprites/Default"));

            return root;
        }

        /// <summary>
        /// One short cone jet from a hand tool (extinguisher foam / water
        /// gun stream). Spraying used to be invisible from the chef's side -
        /// only the target fizzed - so this jet connects nozzle to target.
        /// Callers re-emit every few frames while the spray is held.
        /// </summary>
        public ParticleSystem SpawnSprayJet(Vector3 origin, Vector3 dir, Color color)
        {
            if (_burstPool == null) InitPool();
            var ps = _burstPool.Get();
            ps.transform.position = origin;
            ps.transform.rotation = dir.sqrMagnitude > 0.001f
                ? Quaternion.LookRotation(dir.normalized)
                : Quaternion.identity;
            var main = ps.main;
            main.startLifetime = 0.30f;
            main.startSpeed = 5.6f;
            main.startSize = 0.17f;
            main.gravityModifier = 0.32f;
            main.startColor = color;
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Cone;
            shape.angle = 11f;
            shape.radius = 0.045f;
            shape.rotation = Vector3.zero;
            main.startRotation = new ParticleSystem.MinMaxCurve(-0.35f, 0.35f);
            var spin = ps.rotationOverLifetime;
            spin.enabled = false;
            SelectShape(ps.GetComponent<ParticleSystemRenderer>(), Oc2VfxKind.WashBubbles);
            ps.Clear(true);
            ps.Play(true);
            ps.Emit(7);
            ScheduleRelease(ps, main.startLifetime.constantMax + 0.12f);
            return ps;
        }

        public ParticleSystem AttachLoopEffect(Transform parent, Vector3 localPos, Color color, float startSize, float ratePerSec, bool isSteamOrFlame)
        {
            var go = new GameObject(isSteamOrFlame ? "LoopSteamOrFlame" : "LoopMotes");
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.loop = true;
            main.playOnAwake = true;
            main.startLifetime = isSteamOrFlame ? 1.15f : 5.5f;
            main.startSpeed = isSteamOrFlame ? 0.85f : 0.18f;
            main.startSize = startSize;
            main.gravityModifier = isSteamOrFlame ? -0.15f : -0.02f;
            main.startColor = color;
            main.maxParticles = isSteamOrFlame ? 24 : 20;

            var em = ps.emission;
            em.enabled = true;
            em.rateOverTime = ratePerSec;

            var shape = ps.shape;
            shape.shapeType = isSteamOrFlame ? ParticleSystemShapeType.Cone : ParticleSystemShapeType.Box;
            if (isSteamOrFlame)
            {
                shape.angle = 16f;
                shape.radius = 0.14f;
                shape.rotation = new Vector3(-90f, 0f, 0f);
            }
            else
            {
                shape.scale = new Vector3(10f, 2.2f, 7f);
            }

            var sol = ps.sizeOverLifetime;
            sol.enabled = true;
            sol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(
                new Keyframe(0f, 0.35f),
                new Keyframe(0.35f, 1f),
                new Keyframe(1f, 0f)
            ));

            var ren = ps.GetComponent<ParticleSystemRenderer>();
            ren.material = _catalog != null && _catalog.particleAlphaMat != null
                ? _catalog.particleAlphaMat
                : new Material(Shader.Find("Sprites/Default"));
            return ps;
        }

        // Bursts are released from one list instead of a coroutine plus a
        // WaitForSeconds per burst (truck dust, chef steps, chops and spray
        // jets spawn many per second). Scaled time, like WaitForSeconds.
        private readonly List<ParticleSystem> _pendingRelease = new List<ParticleSystem>();
        private readonly List<float> _pendingReleaseAt = new List<float>();

        private void ScheduleRelease(ParticleSystem ps, float delay)
        {
            _pendingRelease.Add(ps);
            _pendingReleaseAt.Add(Time.time + delay);
        }

        private void Update()
        {
            int count = _pendingRelease.Count;
            if (count == 0) return;
            float now = Time.time;
            for (int i = count - 1; i >= 0; i--)
            {
                if (_pendingReleaseAt[i] > now) continue;
                var ps = _pendingRelease[i];
                int last = _pendingRelease.Count - 1;
                _pendingRelease[i] = _pendingRelease[last];
                _pendingReleaseAt[i] = _pendingReleaseAt[last];
                _pendingRelease.RemoveAt(last);
                _pendingReleaseAt.RemoveAt(last);
                if (_burstPool != null && ps != null && ps.gameObject.activeSelf)
                    _burstPool.Release(ps);
            }
        }
    }
}
