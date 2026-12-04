using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private readonly List<Transform> _clouds = new List<Transform>();

        /// <summary>A far set piece that drifts up slowly while the chefs fall (parallax) and wraps out of view.</summary>
        private struct SkyDrift
        {
            public Transform node;
            public float baseY, k, low, span, bob, bobSpeed, phase;
        }

        private readonly List<SkyDrift> _skyDrift = new List<SkyDrift>();
        private static Texture2D _skyHaloTex;
        private static readonly Dictionary<int, Material> SkyHaloMats = new Dictionary<int, Material>();

        private void BuildSky(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#8EC8F0");
            for (int i = 0; i < 14; i++)
            {
                var c = Art("MgCloud", Vector3.zero, Jitter(i, 0.7f, 1.35f), Jitter(i + 40, -15f, 15f));
                if (c == null)
                    c = MgVisuals.Prim(PrimitiveType.Sphere, _root, Vector3.zero, new Vector3(Jitter(i + 50, 1.5f, 3.2f), Jitter(i + 60, 0.7f, 1.2f), 1f), new Color(1f, 1f, 1f, 0.85f), 0.1f, 0f, 0.2f, "Cloud");
                c.transform.position = new Vector3(Jitter(i + 7, -9f, 9f), Jitter(i + 13, -2f, 12f), Jitter(i + 21, 2f, 6f));
                _clouds.Add(c.transform);
            }
            for (int side = -1; side <= 1; side += 2)
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(side * (SkyDiveGame.HalfWidth + 0.15f), SkyDiveGame.WorldLift, 0.6f), new Vector3(0.12f, SkyDiveGame.HalfHeight * 2.6f, 0.12f), new Color(1f, 1f, 1f, 0.35f));
            BuildSkyDepth(L);
        }

        /// <summary>
        /// Depth layers far behind the play plane (z 13-50). Everything sits in the
        /// screen bands outside the two rails (checked against the 16:9 frustum with a
        /// margin), so the play column stays clean sky: a low sun with a soft halo on
        /// the warm rim-light side, two floating sky-harbour islands (one seen from
        /// above with a waterfall, one overhead with a moored balloon), hot-air balloons
        /// whose burners glow (plus two small far ones), a gull flock and cloud banks
        /// in the lower corners.
        /// All but the sun drift up slowly with the dive (DressSky). Deterministic,
        /// presentation only.
        /// </summary>
        private void BuildSkyDepth(MgArenaLayout L)
        {
            _skyDrift.Clear();

            // Sun: far upper left, where the warm rim light comes from. Not parallaxed (infinitely far).
            var sunPos = new Vector3(-35f, 17.5f, 50f);
            SkyHalo(_root, sunPos + new Vector3(0f, 0f, 0.8f), 15f, new Color(1f, 0.88f, 0.64f, 0.42f), 0.7f);
            SkyHalo(_root, sunPos + new Vector3(0f, 0f, 0.4f), 8f, new Color(1f, 0.96f, 0.84f, 0.62f), 1.1f);
            var sun = MgVisuals.Prim(PrimitiveType.Cylinder, _root, sunPos, new Vector3(6f, 0.04f, 6f), Oc2Palette.Hex("#FFE7A8"), 0f, 0f, 3.5f, "SkySun");
            sun.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);   // flat cap faces the camera
            SkyQuiet(sun);

            // Island A (lower left, seen from above): terraced ridge, hanging rocks, a waterfall into mist.
            var islandA = SkyNode(L, "SkyIslandA", new Vector3(-22.4f, -0.5f, 24f), -8.2f, 1.3f, 0.15f, 0.35f);
            var tiltA = SkyTilt(islandA, -14f, 10f);
            SkyPiece("AerialHarbourRidge", tiltA, Vector3.zero, 1.2f, 0f, false);
            SkyPiece("TidalOutcrop", tiltA, new Vector3(-1.7f, -0.42f, 0.1f), 2.1f, 30f, true);
            SkyPiece("QuarryEscarpment", tiltA, new Vector3(1.5f, -0.36f, -0.2f), 1.8f, 150f, true);
            SkyPiece("TidalOutcrop", tiltA, new Vector3(3.3f, -0.26f, 0.3f), 1.3f, 80f, true);
            SkyPiece("QuarryEscarpment", tiltA, new Vector3(-3.7f, -2.6f, 0f), 0.55f, 40f, false);
            SkyPiece("TidalOutcrop", tiltA, new Vector3(4.2f, -1.9f, -0.4f), 0.45f, 200f, false);
            Vector3 lip = islandA.InverseTransformPoint(tiltA.TransformPoint(new Vector3(2.2f, 0.1f, -1.95f)));
            const float Fall = 7f;
            var stream = MgVisuals.Prim(PrimitiveType.Cube, islandA, lip + new Vector3(0f, -Fall * 0.5f, -0.05f), new Vector3(0.55f, Fall, 0.08f),
                Oc2Palette.Hex("#BFE6FA"), 0.8f, 0f, 0.15f, "SkyWaterfall");
            MgEnvironment.Water(stream, "#6FB8E6", "#F2FBFF", new Vector2(1f, 5f), new Vector2(0f, 0.9f));
            SkyQuiet(stream);
            var mist = Child("MgCloud", islandA, lip + new Vector3(0f, -Fall + 0.25f, -0.2f), 1.1f, 180f);
            if (mist != null)
            {
                MgVisuals.Tint(mist, Oc2Palette.Hex("#F4FAFF"), 0.3f);
                SkyQuiet(mist);
            }

            // Island B (upper right, overhead): its underside rocks show; a balloon is moored above on a rope.
            var islandB = SkyNode(L, "SkyIslandB", new Vector3(27f, 9f, 34f), -3f, 6.6f, 0.12f, 0.3f);
            var tiltB = SkyTilt(islandB, -10f, 200f);
            SkyPiece("AerialHarbourRidge", tiltB, Vector3.zero, 1.05f, 0f, false);
            SkyPiece("TidalOutcrop", tiltB, new Vector3(-1.0f, -0.34f, 0.1f), 1.7f, 60f, true);
            SkyPiece("QuarryEscarpment", tiltB, new Vector3(1.8f, -0.27f, -0.2f), 1.35f, 170f, true);
            SkyPiece("TidalOutcrop", tiltB, new Vector3(0.3f, -2.7f, 0.3f), 0.55f, 120f, false);
            SkyBalloon(islandB, new Vector3(2.5f, 3.4f, 0.4f), 1.25f, -20f);
            SkyQuiet(MgVisuals.Prim(PrimitiveType.Cylinder, islandB, new Vector3(2.5f, 1.97f, 0.4f), new Vector3(0.05f, 1.55f, 0.05f),
                Oc2Palette.Hex("#6B4F3A"), 0.2f, 0f, 0f, "SkyMooring"));

            // Free-flying hot-air balloons, one per side at mid depth.
            SkyBalloon(SkyNode(L, "SkyBalloonL", new Vector3(-14.6f, 3f, 13f), 0f, 5.3f, 0.3f, 0.55f), Vector3.zero, 2.1f, 25f);
            SkyBalloon(SkyNode(L, "SkyBalloonR", new Vector3(16f, -3.2f, 16f), 0f, 6f, 0.3f, 0.5f), Vector3.zero, 2.4f, -30f);

            // A small V of gulls gliding on the right, heading into the frame.
            var gulls = SkyNode(L, "SkyGulls", new Vector3(17.3f, 5f, 20.5f), -0.8f, 1.2f, 0.22f, 1.1f);
            for (int i = 0; i < 3; i++)
            {
                var off = i == 0 ? new Vector3(-1.2f, 0.3f, 0f) : i == 1 ? new Vector3(0f, -0.1f, -0.6f) : new Vector3(1.1f, 0.15f, 0.7f);
                SkyQuiet(Child("MgSeagull", gulls, off, Jitter(i + 310, 1.05f, 1.3f), -90f + Jitter(i + 320, -12f, 12f)));
            }

            // Two small balloons far off in the top-right corner: a third depth layer behind island B (no lights).
            SkyFarBalloon(L, "SkyFarBalloon1", new Vector3(31.3f, 21f, 44f), 1.6f, 15f);
            SkyFarBalloon(L, "SkyFarBalloon2", new Vector3(25.5f, 21.2f, 40f), 1.15f, -40f);

            // Cloud banks low in both far corners: the sea of cloud the chefs dive toward.
            SkyCloudBank(L, "SkyCloudsL", new Vector3(-31f, -9.5f, 38f), -1f, 0);
            SkyCloudBank(L, "SkyCloudsR", new Vector3(32f, -7.5f, 40f), 1f, 1);
        }

        /// <summary>
        /// Parallax root at pos; lo/hi are the content's vertical extent relative to it,
        /// so the wrap happens fully outside the view at that depth.
        /// </summary>
        private Transform SkyNode(MgArenaLayout L, string name, Vector3 pos, float lo, float hi, float bob, float bobSpeed)
        {
            var go = new GameObject(name);
            go.transform.SetParent(_root, false);
            go.transform.localPosition = pos;
            // The sky dive camera looks horizontally, so the view is centred on its height.
            float half = (pos.z + 3f - L.cameraPosition.z) * Mathf.Tan(L.cameraFov * 0.5f * Mathf.Deg2Rad);
            float low = L.cameraPosition.y - half - hi - 1f;
            float high = L.cameraPosition.y + half - lo + 1f;
            _skyDrift.Add(new SkyDrift
            {
                node = go.transform,
                baseY = pos.y,
                k = 1f / (1f + Mathf.Max(0f, pos.z - 2f) * 0.35f),   // same depth falloff as the near clouds
                low = low,
                span = Mathf.Max(1f, high - low),
                bob = bob,
                bobSpeed = bobSpeed,
                phase = pos.x * 0.37f,
            });
            return go.transform;
        }

        private static Transform SkyTilt(Transform parent, float pitch, float yaw)
        {
            var go = new GameObject("Tilt");
            go.transform.SetParent(parent, false);
            go.transform.localRotation = Quaternion.Euler(pitch, yaw, 0f);
            return go.transform;
        }

        /// <summary>StageCraft piece under parent; hang flips it upside down (rocks under an island). Primitive fallback.</summary>
        private static GameObject SkyPiece(string name, Transform parent, Vector3 pos, float scale, float yaw, bool hang)
        {
            var go = MgVisuals.Prop(name, parent, pos, scale, yaw);
            if (go == null)
            {
                bool slab = name == "AerialHarbourRidge";
                go = MgVisuals.Prim(slab ? PrimitiveType.Cylinder : PrimitiveType.Sphere, parent,
                    pos + new Vector3(0f, (slab ? 0.25f : hang ? -0.5f : 0.5f) * scale, 0f),
                    (slab ? new Vector3(7.4f, 0.25f, 3.4f) : new Vector3(1.6f, 1.2f, 1.2f)) * scale,
                    Oc2Palette.Hex(slab ? "#7DB55A" : "#9A8F84"), 0.15f, 0f, 0f, "Sky" + name);
            }
            else if (hang) go.transform.localRotation = Quaternion.Euler(180f, yaw, 0f);
            SkyQuiet(go);
            return go;
        }

        /// <summary>Hot-air balloon with a glowing burner: flame bead, warm halo and a flickering light in front of it.</summary>
        private void SkyBalloon(Transform parent, Vector3 pos, float s, float yaw)
        {
            var b = MgVisuals.Prop("CourierBalloon", parent, pos, s, yaw);
            if (b == null)
            {
                b = MgVisuals.Prim(PrimitiveType.Sphere, parent, pos + new Vector3(0f, 1.55f * s, 0f), new Vector3(1.35f, 1.5f, 1.35f) * s, Oc2Palette.Hex("#F07A5A"), 0.3f, 0f, 0f, "SkyBalloon");
                SkyQuiet(MgVisuals.Prim(PrimitiveType.Cube, parent, pos + new Vector3(0f, 0.34f * s, 0f), new Vector3(0.6f, 0.4f, 0.6f) * s, Oc2Palette.Hex("#8A5A3A"), 0.2f));
            }
            SkyQuiet(b);
            Vector3 burner = pos + new Vector3(0f, 0.63f * s, 0f);   // gap between basket and envelope
            SkyQuiet(MgVisuals.Prim(PrimitiveType.Sphere, parent, burner, Vector3.one * (0.16f * s), Oc2Palette.Hex("#FFB347"), 0.3f, 0f, 3f, "SkyBurner"));
            SkyHalo(parent, burner + new Vector3(0f, 0.05f * s, -0.8f * s), 1.3f * s, new Color(1f, 0.7f, 0.36f, 0.38f), 1.2f);
            var l = Glow(parent.TransformPoint(burner + new Vector3(0f, -0.1f * s, -1.1f * s)), Oc2Palette.Hex("#FFB25C"), 2.6f * s, 2f, 0.22f);
            if (l != null) l.transform.SetParent(parent, true);
        }

        /// <summary>A small, unlit-burner balloon far back; drifts with its own slow parallax.</summary>
        private void SkyFarBalloon(MgArenaLayout L, string name, Vector3 pos, float s, float yaw)
        {
            var node = SkyNode(L, name, pos, 0f, 2.3f * s, 0.15f, 0.3f);
            var b = MgVisuals.Prop("CourierBalloon", node, Vector3.zero, s, yaw);
            if (b == null)
                b = MgVisuals.Prim(PrimitiveType.Sphere, node, new Vector3(0f, 1.55f * s, 0f), new Vector3(1.35f, 1.5f, 1.35f) * s, Oc2Palette.Hex("#F2A65A"), 0.3f, 0f, 0f, "SkyFarBalloon");
            SkyQuiet(b);
        }

        /// <summary>Three or four big MgClouds, lightly emissive so they read soft and distant.</summary>
        private void SkyCloudBank(MgArenaLayout L, string name, Vector3 pos, float side, int seed)
        {
            var node = SkyNode(L, name, pos, -6f, 7f, 0f, 0f);
            for (int i = 0; i < 4; i++)
            {
                // outward offset (toward the screen edge), height, depth, scale
                Vector4 o = i == 0 ? new Vector4(-1f, -0.5f, 0f, 5.5f)
                    : i == 1 ? new Vector4(5f, 2.5f, 2f, 6f)
                    : i == 2 ? new Vector4(-3.5f, -3f, -2f, 4.2f)
                    : new Vector4(9f, -2f, 4f, 5f);
                var at = new Vector3(side * o.x, o.y + Jitter(seed * 17 + i + 330, -0.3f, 0.3f), o.z);
                float yaw = (i + seed) % 2 == 0 ? 0f : 180f;   // only flips, so the footprint stays as measured
                var c = Child("MgCloud", node, at, o.w, yaw);
                if (c == null)
                    c = MgVisuals.Prim(PrimitiveType.Sphere, node, at, new Vector3(2.4f, 1f, 0.8f) * o.w, Color.white, 0.2f, 0f, 0.2f, "SkyCloud");
                MgVisuals.Tint(c, Color.Lerp(Oc2Palette.Hex("#F6FAFF"), Oc2Palette.Hex("#E2EEFA"), i * 0.3f), 0.22f);
                SkyQuiet(c);
            }
        }

        /// <summary>Far dressing casts no shadows: there is no floor to catch them and it keeps the shadow pass small.</summary>
        private static void SkyQuiet(GameObject go)
        {
            if (go == null) return;
            foreach (var r in go.GetComponentsInChildren<Renderer>(true)) r.shadowCastingMode = ShadowCastingMode.Off;
        }

        /// <summary>Soft radial glow quad facing the camera (sun halo, burner glow).</summary>
        private static void SkyHalo(Transform parent, Vector3 pos, float size, Color color, float emission)
        {
            var m = SkyHaloMaterial(color, emission);
            if (m == null) return;
            var go = MgVisuals.Prim(PrimitiveType.Quad, parent, pos, new Vector3(size, size, 1f), Color.white, 0f, 0f, 0f, "SkyHalo");
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = m;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
        }

        /// <summary>Transparent Lit with a radial alpha map and emission, so it reads as unlit light (cached per colour).</summary>
        private static Material SkyHaloMaterial(Color c, float emission)
        {
            if (MgVisuals.LitShader == null) return null;
            Color32 c32 = c;
            int key = ((c32.r << 24) | (c32.g << 16) | (c32.b << 8) | c32.a) ^ (Mathf.RoundToInt(emission * 100f) * 7919);
            if (SkyHaloMats.TryGetValue(key, out var cached) && cached != null) return cached;
            if (_skyHaloTex == null)
            {
                const int S = 64;
                _skyHaloTex = new Texture2D(S, S, TextureFormat.RGBA32, true) { name = "MgSkyHalo", wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color[S * S];
                for (int y = 0; y < S; y++)
                for (int x = 0; x < S; x++)
                {
                    float dx = (x + 0.5f) / (S * 0.5f) - 1f, dy = (y + 0.5f) / (S * 0.5f) - 1f;
                    float a = Mathf.Clamp01(1f - Mathf.Sqrt(dx * dx + dy * dy));
                    px[y * S + x] = new Color(1f, 1f, 1f, a * a);
                }
                _skyHaloTex.SetPixels(px);
                _skyHaloTex.Apply(true, true);
            }
            var m = new Material(MgVisuals.LitShader) { name = "MgSkyHalo" };
            m.SetTexture("_BaseMap", _skyHaloTex);
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0f);
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f);
            m.SetOverrideTag("RenderType", "Transparent");
            m.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
            m.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
            m.SetInt("_ZWrite", 0);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", new Color(c.r, c.g, c.b, 1f) * emission);
            SkyHaloMats[key] = m;
            return m;
        }

        private void DressSky(MgFrame f, float dt)
        {
            float scroll = MgHeader.U16(f.header, 0) / 100f;
            for (int i = 0; i < _clouds.Count; i++)
            {
                var c = _clouds[i];
                float depth = 1f / (1f + (c.position.z - 2f) * 0.35f);
                float y = Mathf.Repeat(i * 1.7f + scroll * depth, 16f) - 3f;
                c.position = new Vector3(c.position.x, y, c.position.z);
            }
            // Far layers rise slowly as the chefs fall (deeper = slower) and wrap outside the view.
            float now = Time.time;
            for (int i = 0; i < _skyDrift.Count; i++)
            {
                var d = _skyDrift[i];
                if (d.node == null) continue;
                float y = d.low + Mathf.Repeat(d.baseY - d.low + scroll * d.k, d.span);
                if (d.bob > 0f) y += Mathf.Sin(now * d.bobSpeed + d.phase) * d.bob;
                var p = d.node.localPosition;
                d.node.localPosition = new Vector3(p.x, y, p.z);
            }
        }

        private static void CreateSky(Transform t, MgEntityView e)
        {
            if (e.kind == SkyDiveGame.KindBird)
            {
                if (Child("MgSeagull", t, Vector3.zero) == null)
                {
                    MgVisuals.Prim(PrimitiveType.Capsule, t, Vector3.zero, new Vector3(0.35f, 0.3f, 0.35f), Oc2Palette.Hex("#3A3F4A"), 0.3f).transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                    MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0.12f, 0f), new Vector3(0.9f, 0.04f, 0.25f), Oc2Palette.Hex("#525866")).name = "Wings";
                }
            }
            else if (e.kind == SkyDiveGame.KindGolden)
            {
                if (Child("MgGoldenStar", t, Vector3.zero, 1.1f) == null)
                    MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.6f, MgVisuals.Gold, 0.5f, 0f, 1.4f);
            }
            else if (Child($"MgSkyToken{e.aux % 6}", t, Vector3.zero, 1.05f, e.id * 37f) == null)
                MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.48f, TokenColor(e.aux), 0.5f, 0f, 0.3f);
        }

        private static void UpdateSky(Transform t, MgAnimState anim, MgEntityView e, Vector3 target, float dt)
        {
            if (e.kind == SkyDiveGame.KindBird)
            {
                if (anim != null)
                {
                    float dx = target.x - anim.lastPos.x;
                    if (Mathf.Abs(dx) > 0.0005f) anim.yaw = dx > 0f ? 90f : -90f;
                    anim.lastPos = target;
                    t.rotation = Quaternion.Euler(0f, anim.yaw, Mathf.Sin(Time.time * 9f + e.id) * 14f);
                    t.position += Vector3.up * (Mathf.Sin(Time.time * 9f + e.id) * 0.06f);
                }
                var wings = t.Find("Wings");
                if (wings != null) wings.localScale = new Vector3(0.9f, 0.04f, 0.25f + Mathf.Abs(Mathf.Sin(Time.time * 12f)) * 0.2f);
            }
            else
            {
                t.Rotate(0f, (e.kind == SkyDiveGame.KindGolden ? 140f : 70f) * dt, 0f);
                if (e.kind == SkyDiveGame.KindGolden) t.localScale = Vector3.one * (1f + Mathf.Sin(Time.time * 6f) * 0.08f);
            }
        }
    }
}
