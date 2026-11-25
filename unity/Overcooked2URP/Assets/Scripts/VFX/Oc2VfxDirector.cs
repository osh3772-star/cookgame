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
        public int CreatedPoolInstances { get; private set; }

        private void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }
            _instance = this;
            _catalog = Oc2AssetCatalog.LoadDefault();
            InitPool();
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
                new Keyframe(0f, 1f),
                new Keyframe(1f, 0f)
            ));

            var ren = ps.GetComponent<ParticleSystemRenderer>();
            ren.material = _catalog != null && _catalog.particleAlphaMat != null
                ? _catalog.particleAlphaMat
                : new Material(Shader.Find("Sprites/Default"));
            return ps;
        }

        public ParticleSystem SpawnBurst(Oc2VfxKind kind, Vector3 worldPos, Color? overrideColor = null)
        {
            if (_burstPool == null) InitPool();
            var ps = _burstPool.Get();
            ps.transform.position = worldPos;
            var main = ps.main;
            var shape = ps.shape;
            var ren = ps.GetComponent<ParticleSystemRenderer>();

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
                    ren.material = _catalog != null && _catalog.particleAlphaMat != null ? _catalog.particleAlphaMat : ren.material;
                    count = 5;
                    break;

                case Oc2VfxKind.ChopSlice:
                    main.startLifetime = 0.38f;
                    main.startSpeed = 2.6f;
                    main.startSize = 0.14f;
                    main.gravityModifier = 0.9f;
                    main.startColor = overrideColor ?? Oc2Palette.StatusEmerald;
                    shape.shapeType = ParticleSystemShapeType.Sphere;
                    shape.radius = 0.12f;
                    ren.material = _catalog != null && _catalog.particleAlphaMat != null ? _catalog.particleAlphaMat : ren.material;
                    count = 10;
                    break;

                case Oc2VfxKind.DeliveryBurst:
                    main.startLifetime = 0.78f;
                    main.startSpeed = 4.2f;
                    main.startSize = 0.24f;
                    main.gravityModifier = 0.65f;
                    main.startColor = new ParticleSystem.MinMaxGradient(Oc2Palette.AccentGold, Oc2Palette.StatusEmerald);
                    shape.shapeType = ParticleSystemShapeType.Cone;
                    shape.angle = 32f;
                    shape.radius = 0.25f;
                    ren.material = _catalog != null && _catalog.particleAdditiveMat != null ? _catalog.particleAdditiveMat : ren.material;
                    count = 32;
                    break;

                case Oc2VfxKind.WashBubbles:
                    main.startLifetime = 0.55f;
                    main.startSpeed = 1.6f;
                    main.startSize = 0.18f;
                    main.gravityModifier = -0.22f;
                    main.startColor = Oc2Palette.Chef1RingCyan;
                    shape.shapeType = ParticleSystemShapeType.Sphere;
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
                    count = 12;
                    break;

                case Oc2VfxKind.CookReadySpark:
                    main.startLifetime = 0.5f;
                    main.startSpeed = 2.5f;
                    main.startSize = 0.20f;
                    main.gravityModifier = 0.2f;
                    main.startColor = Oc2Palette.AccentGold;
                    shape.shapeType = ParticleSystemShapeType.Sphere;
                    shape.radius = 0.2f;
                    count = 14;
                    break;
            }

            ps.Clear(true);
            ps.Emit(count);
            StartCoroutine(ReleaseAfter(ps, main.startLifetime.constantMax + 0.12f));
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

        private System.Collections.IEnumerator ReleaseAfter(ParticleSystem ps, float delay)
        {
            yield return new WaitForSeconds(delay);
            if (_burstPool != null && ps != null && ps.gameObject.activeSelf)
            {
                _burstPool.Release(ps);
            }
        }
    }
}
