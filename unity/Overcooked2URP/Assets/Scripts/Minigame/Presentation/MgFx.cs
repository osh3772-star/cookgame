using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Real particle effects for the arena: soft debris and glowing sparks for
    /// event bursts, a flat shockwave ring, theme ambience (snowfall, embers,
    /// petals, magic motes, wind streaks) and soft trails on projectiles.
    /// All of it is presentation only and identical on host and guest.
    /// Materials come from the URP Particles/Unlit shader that the world map's
    /// Resources material already keeps in builds.
    /// </summary>
    public sealed class MgFx
    {
        private readonly ParticleSystem _debris, _sparks, _rings;
        private readonly bool _sideView;

        /// <param name="sideView">The camera looks horizontally (sky dive): rings face the camera instead of lying flat.</param>
        public MgFx(Transform root, bool sideView = false)
        {
            _sideView = sideView;
            _debris = MakeBurstSystem("FxDebris", root, SoftMat(false, Dot), 1.1f);
            _sparks = MakeBurstSystem("FxSparks", root, SoftMat(true, Star), 0.55f);
            _rings = MakeBurstSystem("FxRings", root, SoftMat(true, Ring), 0f);
            var r = _rings.GetComponent<ParticleSystemRenderer>();
            r.renderMode = sideView ? ParticleSystemRenderMode.Billboard : ParticleSystemRenderMode.HorizontalBillboard;
            var sol = _rings.sizeOverLifetime;
            sol.enabled = true;
            sol.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.EaseInOut(0f, 0.25f, 1f, 1f));
        }

        /// <summary>Event burst: debris that falls under gravity, glowing sparks when glow > 0, and a ring for bigger hits.</summary>
        public void Burst(Vector3 at, Color color, int count, float speed, float size, float life, float glow)
        {
            var sys = glow > 0f ? _sparks : _debris;
            var p = new ParticleSystem.EmitParams { applyShapeToPosition = false };
            for (int i = 0; i < count; i++)
            {
                float a = (i + 0.37f * (i % 3)) / count * Mathf.PI * 2f;
                float up = 0.35f + 0.65f * ((i * 7) % 5) / 4f;
                var dir = new Vector3(Mathf.Cos(a), up, Mathf.Sin(a)).normalized;
                p.position = at;
                p.velocity = dir * speed * (0.6f + 0.4f * ((i * 3) % 4) / 3f);
                p.startColor = Color.Lerp(color, Color.white, (i % 4) * 0.12f);
                p.startSize = size * 2.4f * (0.75f + 0.5f * ((i * 5) % 3) / 2f);
                p.startLifetime = life * (0.8f + 0.4f * ((i * 11) % 5) / 4f);
                p.rotation = i * 47f;
                sys.Emit(p, 1);
            }
            if (count >= 10)
            {
                var ring = new ParticleSystem.EmitParams
                {
                    applyShapeToPosition = false,
                    position = _sideView ? at : new Vector3(at.x, Mathf.Max(0.05f, at.y - 0.4f), at.z),
                    velocity = Vector3.zero,
                    startColor = new Color(color.r, color.g, color.b, 0.5f),
                    startSize = 2.2f + speed * 0.35f,
                    startLifetime = 0.42f,
                };
                _rings.Emit(ring, 1);
            }
        }

        private static ParticleSystem MakeBurstSystem(string name, Transform root, Material mat, float gravity)
        {
            var go = new GameObject(name);
            go.transform.SetParent(root, false);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = true;
            main.duration = 1f;
            main.maxParticles = 1500;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.gravityModifier = gravity;
            main.startSpeed = 0f;
            var em = ps.emission;
            em.enabled = false;
            var shape = ps.shape;
            shape.enabled = false;
            var sol = ps.sizeOverLifetime;
            sol.enabled = true;
            sol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(new Keyframe(0f, 0.6f), new Keyframe(0.15f, 1f), new Keyframe(1f, 0f)));
            var col = ps.colorOverLifetime;
            col.enabled = true;
            col.color = Fade(0f, 0.65f);
            var rol = ps.rotationOverLifetime;
            rol.enabled = true;
            rol.z = new ParticleSystem.MinMaxCurve(-3f, 3f);
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            r.sortingFudge = -2f;
            ps.Play();
            return ps;
        }

        private static Gradient Fade(float fadeIn, float holdUntil)
        {
            var g = new Gradient();
            g.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                fadeIn > 0f
                    ? new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, fadeIn), new GradientAlphaKey(1f, holdUntil), new GradientAlphaKey(0f, 1f) }
                    : new[] { new GradientAlphaKey(1f, 0f), new GradientAlphaKey(1f, holdUntil), new GradientAlphaKey(0f, 1f) });
            return g;
        }

        // ------------------------------------------------------------------
        // Theme ambience
        // ------------------------------------------------------------------

        /// <summary>Looping ambient particles that make each arena feel alive (null when the theme needs none).</summary>
        public static ParticleSystem Ambient(MinigameFamily family, Transform root, MgArenaLayout L)
        {
            Vector3 c = L.cameraLookAt;
            switch (family)
            {
                case MinigameFamily.Snowball:
                    return MakeAmbient("AmbSnow", root, new Vector3(c.x, 9f, c.z + 2f), new Vector3(34f, 0.5f, 28f), SoftMat(false, Dot),
                        new Color(1f, 1f, 1f, 0.9f), new Color(0.85f, 0.92f, 1f, 0.75f), 0.07f, 0.16f, 10f, 70f,
                        new Vector2(-0.3f, 0.3f), new Vector2(-1.3f, -0.7f), 0.45f);
                case MinigameFamily.CastleShove:
                case MinigameFamily.MeteorCatch:
                    return MakeAmbient("AmbEmbers", root, new Vector3(c.x, -0.5f, c.z), new Vector3(26f, 1f, 20f), SoftMat(true, Dot),
                        new Color(1f, 0.62f, 0.25f, 1f), new Color(1f, 0.85f, 0.4f, 1f), 0.05f, 0.11f, 5f, 18f,
                        new Vector2(-0.2f, 0.2f), new Vector2(0.5f, 1.3f), 0.6f, fadeIn: 0.2f);
                case MinigameFamily.RuneFloor:
                    return MakeAmbient("AmbMotes", root, new Vector3(c.x, -0.5f, c.z), new Vector3(20f, 1f, 16f), SoftMat(true, Dot),
                        new Color(0.45f, 1f, 0.9f, 1f), new Color(0.75f, 0.5f, 1f, 1f), 0.05f, 0.12f, 6f, 20f,
                        new Vector2(-0.15f, 0.15f), new Vector2(0.35f, 0.9f), 0.5f, fadeIn: 0.25f);
                case MinigameFamily.MineCartRace:
                    return MakeAmbient("AmbDust", root, new Vector3(c.x, 2f, c.z), new Vector3(40f, 4f, 28f), SoftMat(false, Dot),
                        new Color(1f, 0.88f, 0.7f, 0.35f), new Color(1f, 0.95f, 0.85f, 0.25f), 0.08f, 0.18f, 9f, 16f,
                        new Vector2(-0.25f, 0.25f), new Vector2(-0.08f, 0.12f), 0.3f, fadeIn: 0.3f);
                case MinigameFamily.RaftKeepAway:
                    return MakeAmbient("AmbPollen", root, new Vector3(c.x - 6f, 2.5f, c.z), new Vector3(24f, 3f, 20f), SoftMat(false, Dot),
                        new Color(1f, 1f, 0.94f, 0.85f), new Color(1f, 0.95f, 0.7f, 0.7f), 0.05f, 0.1f, 10f, 9f,
                        new Vector2(0.4f, 0.9f), new Vector2(-0.1f, 0.15f), 0.4f, fadeIn: 0.2f);
                case MinigameFamily.SushiMemory:
                    var petals = MakeAmbient("AmbPetals", root, new Vector3(c.x, 7f, c.z + 1f), new Vector3(24f, 0.5f, 18f), SoftMat(false, Petal),
                        new Color(1f, 0.72f, 0.82f, 0.95f), new Color(1f, 0.86f, 0.9f, 0.9f), 0.12f, 0.2f, 12f, 12f,
                        new Vector2(-0.2f, 0.4f), new Vector2(-0.8f, -0.45f), 0.5f);
                    var rol = petals.rotationOverLifetime;
                    rol.enabled = true;
                    rol.z = new ParticleSystem.MinMaxCurve(-2.5f, 2.5f);
                    return petals;
                case MinigameFamily.ChopTiming:
                case MinigameFamily.MarketCrane:
                    return MakeAmbient("AmbMotes", root, new Vector3(c.x, 2f, c.z), new Vector3(20f, 3f, 14f), SoftMat(false, Dot),
                        new Color(1f, 0.97f, 0.88f, 0.4f), new Color(1f, 1f, 1f, 0.3f), 0.05f, 0.1f, 8f, 8f,
                        new Vector2(-0.12f, 0.12f), new Vector2(-0.05f, 0.1f), 0.25f, fadeIn: 0.3f);
                case MinigameFamily.SkyDive:
                    var wind = MakeAmbient("AmbWind", root, new Vector3(c.x, c.y - 11f, 3f), new Vector3(22f, 0.5f, 8f), SoftMat(false, Dot),
                        new Color(1f, 1f, 1f, 0.55f), new Color(0.9f, 0.96f, 1f, 0.4f), 0.06f, 0.11f, 1.6f, 26f,
                        new Vector2(0f, 0f), new Vector2(12f, 18f), 0f, fadeIn: 0.15f);
                    var wr = wind.GetComponent<ParticleSystemRenderer>();
                    wr.renderMode = ParticleSystemRenderMode.Stretch;
                    wr.velocityScale = 0.09f;
                    wr.lengthScale = 2f;
                    return wind;
                default:
                    return null;
            }
        }

        private static ParticleSystem MakeAmbient(string name, Transform root, Vector3 center, Vector3 box, Material mat,
            Color colA, Color colB, float sizeMin, float sizeMax, float life, float rate,
            Vector2 velX, Vector2 velY, float noise, float fadeIn = 0.12f)
        {
            var go = new GameObject(name);
            go.transform.SetParent(root, false);
            go.transform.position = center;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = true;
            main.prewarm = true;
            main.duration = life;
            main.startLifetime = new ParticleSystem.MinMaxCurve(life * 0.75f, life);
            main.startSpeed = 0f;
            main.startSize = new ParticleSystem.MinMaxCurve(sizeMin, sizeMax);
            main.startColor = new ParticleSystem.MinMaxGradient(colA, colB);
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 800;
            var em = ps.emission;
            em.rateOverTime = rate;
            var shape = ps.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = box;
            var vel = ps.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(velX.x, velX.y);
            vel.y = new ParticleSystem.MinMaxCurve(velY.x, velY.y);
            vel.z = new ParticleSystem.MinMaxCurve(-0.1f, 0.1f);
            if (noise > 0f)
            {
                var nz = ps.noise;
                nz.enabled = true;
                nz.strength = noise;
                nz.frequency = 0.35f;
                nz.scrollSpeed = 0.2f;
                nz.quality = ParticleSystemNoiseQuality.Medium;
            }
            var col = ps.colorOverLifetime;
            col.enabled = true;
            col.color = Fade(fadeIn, 0.8f);
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            ps.Play();
            return ps;
        }

        // ------------------------------------------------------------------
        // Trails
        // ------------------------------------------------------------------

        /// <summary>A soft fading trail behind a projectile; cleared by the arena when the entity teleports.</summary>
        public static TrailRenderer Trail(Transform t, Color color, float width, float time, bool glow = false)
        {
            var tr = t.gameObject.AddComponent<TrailRenderer>();
            tr.sharedMaterial = SoftMat(glow, Beam);
            tr.time = time;
            tr.minVertexDistance = 0.04f;
            tr.widthCurve = new AnimationCurve(new Keyframe(0f, width), new Keyframe(1f, 0f));
            var g = new Gradient();
            g.SetKeys(new[] { new GradientColorKey(color, 0f), new GradientColorKey(color, 1f) },
                new[] { new GradientAlphaKey(glow ? 0.9f : 0.55f, 0f), new GradientAlphaKey(0f, 1f) });
            tr.colorGradient = g;
            tr.textureMode = LineTextureMode.Stretch;
            tr.alignment = LineAlignment.View;
            tr.numCapVertices = 2;
            tr.shadowCastingMode = ShadowCastingMode.Off;
            tr.receiveShadows = false;
            return tr;
        }

        // ------------------------------------------------------------------
        // Materials and procedural sprites
        // ------------------------------------------------------------------

        private static readonly Dictionary<(bool, Texture2D), Material> Mats = new Dictionary<(bool, Texture2D), Material>();
        private static Texture2D _dot, _star, _ring, _petal, _beam;

        private static Texture2D Dot => _dot != null ? _dot : _dot = Sprite32((x, y) => { float d = Mathf.Sqrt(x * x + y * y); float a = Mathf.Clamp01(1f - d); return a * a; });
        private static Texture2D Star => _star != null ? _star : _star = Sprite32((x, y) =>
        {
            float d = Mathf.Sqrt(x * x + y * y);
            float core = Mathf.Clamp01(1f - d * 2.2f);
            float cross = Mathf.Clamp01(1f - Mathf.Abs(x) * 9f) * Mathf.Clamp01(1f - Mathf.Abs(y)) + Mathf.Clamp01(1f - Mathf.Abs(y) * 9f) * Mathf.Clamp01(1f - Mathf.Abs(x));
            return Mathf.Clamp01(core * core + cross * 0.8f);
        });
        private static Texture2D Ring => _ring != null ? _ring : _ring = Sprite32((x, y) => { float d = Mathf.Sqrt(x * x + y * y); float a = Mathf.Clamp01(1f - Mathf.Abs(d - 0.78f) * 7f); return a * a; });
        private static Texture2D Petal => _petal != null ? _petal : _petal = Sprite32((x, y) => { float d = Mathf.Sqrt(x * x * 2.6f + y * y); return Mathf.Clamp01((1f - d) * 5f); });
        // Soft across the trail's width (V), solid along its length (U).
        private static Texture2D Beam => _beam != null ? _beam : _beam = Sprite32((x, y) => { float a = Mathf.Clamp01((1f - Mathf.Abs(y)) * 1.6f); return a * a; });

        private static Texture2D Sprite32(System.Func<float, float, float> alpha)
        {
            const int S = 32;
            var tex = new Texture2D(S, S, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color[S * S];
            for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++)
                px[y * S + x] = new Color(1f, 1f, 1f, alpha((x + 0.5f) / (S * 0.5f) - 1f, (y + 0.5f) / (S * 0.5f) - 1f));
            tex.SetPixels(px);
            tex.Apply(true, true);
            return tex;
        }

        private static Material SoftMat(bool additive, Texture2D tex)
        {
            if (Mats.TryGetValue((additive, tex), out var m) && m != null) return m;
            var template = Resources.Load<Material>("WorldMapRemaster/Materials/WrmSoftParticle");
            Shader sh = template != null ? template.shader : Shader.Find("Universal Render Pipeline/Particles/Unlit");
            m = template != null ? new Material(template) : new Material(sh);
            m.name = additive ? "MgFxAdd" : "MgFxAlpha";
            m.SetTexture("_BaseMap", tex);
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_ZWrite", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            if (additive)
            {
                m.SetFloat("_Blend", 2f);
                m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                m.SetFloat("_DstBlend", (float)BlendMode.One);
                m.SetColor("_BaseColor", new Color(2.2f, 2.2f, 2.2f, 1f));   // HDR so sparks catch bloom
            }
            else
            {
                m.SetFloat("_Blend", 0f);
                m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                m.SetColor("_BaseColor", Color.white);
            }
            m.renderQueue = (int)RenderQueue.Transparent + 20;
            Mats[(additive, tex)] = m;
            return m;
        }
    }
}
