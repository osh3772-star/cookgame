using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Lightweight zero-GC ambient animator for World Map Remaster hero landmarks and living props
    /// (Section 14): spinning windmill sails, river waterwheel, lighthouse beacon, arcane crystal
    /// ring, cosmic observatory orrery, gently bobbing moored boats, buoys, and hot-air balloons.
    /// </summary>
    public sealed class WorldMapAmbientAnimator : MonoBehaviour
    {
        private readonly List<Transform> _windmillBlades = new List<Transform>();
        private readonly List<Transform> _waterwheels = new List<Transform>();
        private readonly List<Transform> _lighthouseBeacons = new List<Transform>();
        private readonly List<Transform> _arcaneRings = new List<Transform>();
        private readonly List<Transform> _orreries = new List<Transform>();
        private readonly List<Transform> _winterStars = new List<Transform>();
        private readonly List<Transform> _winterCarousels = new List<Transform>();
        private readonly List<(Transform t, Vector3 basePos, Quaternion baseRot, float phase)> _bobbers =
            new List<(Transform, Vector3, Quaternion, float)>();
        private readonly List<(Transform t, Vector3 basePos, Quaternion baseRot, float phase)> _iceFloes =
            new List<(Transform, Vector3, Quaternion, float)>();
        private readonly List<(Transform t, Vector3 basePos, float phase)> _balloons =
            new List<(Transform, Vector3, float)>();

        public void BindWorldMap(GameObject mapRoot)
        {
            _windmillBlades.Clear();
            _waterwheels.Clear();
            _lighthouseBeacons.Clear();
            _arcaneRings.Clear();
            _orreries.Clear();
            _winterStars.Clear();
            _winterCarousels.Clear();
            _bobbers.Clear();
            _iceFloes.Clear();
            _balloons.Clear();

            if (mapRoot == null) return;

            int idx = 0;
            foreach (var t in mapRoot.GetComponentsInChildren<Transform>(true))
            {
                string n = t.name;
                if (!n.StartsWith("WM_Anim_", System.StringComparison.Ordinal)) continue;
                float phase = idx++ * 1.37f;

                if (n.StartsWith("WM_Anim_WindmillBlades_", System.StringComparison.Ordinal))
                    _windmillBlades.Add(t);
                else if (n.StartsWith("WM_Anim_Waterwheel_", System.StringComparison.Ordinal))
                    _waterwheels.Add(t);
                else if (n.StartsWith("WM_Anim_LighthouseBeacon_", System.StringComparison.Ordinal))
                    _lighthouseBeacons.Add(t);
                else if (n.StartsWith("WM_Anim_ArcaneRing_", System.StringComparison.Ordinal))
                    _arcaneRings.Add(t);
                else if (n.StartsWith("WM_Anim_Orrery_", System.StringComparison.Ordinal))
                    _orreries.Add(t);
                else if (n.StartsWith("WM_Anim_WinterStar_", System.StringComparison.Ordinal))
                    _winterStars.Add(t);
                else if (n.StartsWith("WM_Anim_WinterCarousel_", System.StringComparison.Ordinal))
                    _winterCarousels.Add(t);
                else if (n.StartsWith("WM_Anim_IceFloe_", System.StringComparison.Ordinal))
                    _iceFloes.Add((t, t.localPosition, t.localRotation, phase));
                else if (n.StartsWith("WM_Anim_Boat_", System.StringComparison.Ordinal) ||
                         n.StartsWith("WM_Anim_Buoy_", System.StringComparison.Ordinal))
                    _bobbers.Add((t, t.localPosition, t.localRotation, phase));
                else if (n.StartsWith("WM_Anim_Balloon_", System.StringComparison.Ordinal))
                    _balloons.Add((t, t.localPosition, phase));
            }
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            float time = Time.time;

            // Blender local Y (sail hub axis) maps to Unity local Z (or Y depending on bake);
            // rotating around local Y/Z matched to hub orientation:
            for (int i = 0; i < _windmillBlades.Count; i++)
                if (_windmillBlades[i] != null)
                    _windmillBlades[i].Rotate(0f, 0f, 34f * dt, Space.Self);

            for (int i = 0; i < _waterwheels.Count; i++)
                if (_waterwheels[i] != null)
                    _waterwheels[i].Rotate(46f * dt, 0f, 0f, Space.Self);

            for (int i = 0; i < _lighthouseBeacons.Count; i++)
                if (_lighthouseBeacons[i] != null)
                    _lighthouseBeacons[i].Rotate(0f, 52f * dt, 0f, Space.World);

            for (int i = 0; i < _arcaneRings.Count; i++)
                if (_arcaneRings[i] != null)
                    _arcaneRings[i].Rotate(0f, 28f * dt, 0f, Space.World);

            for (int i = 0; i < _orreries.Count; i++)
                if (_orreries[i] != null)
                    _orreries[i].Rotate(0f, -24f * dt, 0f, Space.World);

            for (int i = 0; i < _winterStars.Count; i++)
                if (_winterStars[i] != null)
                    _winterStars[i].Rotate(0f, 38f * dt, 0f, Space.World);

            for (int i = 0; i < _winterCarousels.Count; i++)
                if (_winterCarousels[i] != null)
                    _winterCarousels[i].Rotate(0f, 22f * dt, 0f, Space.World);

            for (int i = 0; i < _iceFloes.Count; i++)
            {
                var f = _iceFloes[i];
                if (f.t == null) continue;
                float s = Mathf.Sin(time * 1.35f + f.phase);
                float c = Mathf.Cos(time * 1.05f + f.phase);
                f.t.localPosition = f.basePos + new Vector3(0f, s * 0.036f, 0f);
                f.t.localRotation = f.baseRot * Quaternion.Euler(c * 1.8f, 0f, s * 2.2f);
            }

            for (int i = 0; i < _bobbers.Count; i++)
            {
                var b = _bobbers[i];
                if (b.t == null) continue;
                float s = Mathf.Sin(time * 2.1f + b.phase);
                float c = Mathf.Cos(time * 1.5f + b.phase);
                b.t.localPosition = b.basePos + new Vector3(0f, s * 0.055f, 0f);
                b.t.localRotation = b.baseRot * Quaternion.Euler(c * 3.8f, 0f, s * 4.5f);
            }

            for (int i = 0; i < _balloons.Count; i++)
            {
                var b = _balloons[i];
                if (b.t == null) continue;
                float s = Mathf.Sin(time * 1.25f + b.phase);
                b.t.localPosition = b.basePos + new Vector3(0f, s * 0.22f, 0f);
            }
        }

        private GameObject _vfxRoot;

        public void SpawnAtmosphericVfx(Transform parent)
        {
            if (_vfxRoot != null) Destroy(_vfxRoot);
            _vfxRoot = new GameObject("WrmAtmosphericVfx");
            _vfxRoot.transform.SetParent(parent, false);

            var mat = CreateSoftParticleMaterial();
            if (mat == null) return;

            // 1. Drifting cherry blossom petals lazily fluttering over Home Valley & Onion Castle
            SpawnZoneParticles(
                "Vfx_CherryPetals",
                new Vector3(-2.0f, 3.8f, 0.5f),
                new Vector3(18f, 2.2f, 12f),
                new Color(1.0f, 0.72f, 0.84f, 0.88f),
                size: 0.14f,
                rate: 7f,
                lifetime: 6.5f,
                vel: new Vector3(0.42f, -0.35f, -0.16f),
                mat: mat);

            // 2. Cozy warm chimney smoke wisps rising from Home Valley Bakery & Bistro
            SpawnZoneParticles(
                "Vfx_ChimneySmoke_Bakery",
                new Vector3(-1.45f, 1.38f, -1.35f),
                new Vector3(0.14f, 0.08f, 0.14f),
                new Color(0.96f, 0.94f, 0.92f, 0.42f),
                size: 0.22f,
                rate: 2.5f,
                lifetime: 3.2f,
                vel: new Vector3(0.14f, 0.52f, 0.06f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_ChimneySmoke_Bistro",
                new Vector3(2.50f, 1.44f, -1.40f),
                new Vector3(0.14f, 0.08f, 0.14f),
                new Color(0.96f, 0.94f, 0.92f, 0.42f),
                size: 0.22f,
                rate: 2.2f,
                lifetime: 3.2f,
                vel: new Vector3(0.12f, 0.48f, 0.05f),
                mat: mat);

            // 3. Magical warm golden fireflies around World 4 Twilight Marsh & Sushi City
            SpawnZoneParticles(
                "Vfx_MarshFireflies",
                new Vector3(-37.0f, 1.4f, -24.0f),
                new Vector3(18f, 1.8f, 16f),
                new Color(1.0f, 0.92f, 0.45f, 0.92f),
                size: 0.16f,
                rate: 6f,
                lifetime: 5.0f,
                vel: new Vector3(0.08f, 0.14f, -0.06f),
                mat: mat);

            // 4. Arcane amethyst & cosmic starlight motes over World 5 Wizard Spire & World 6 Observatory
            SpawnZoneParticles(
                "Vfx_ArcaneMotes",
                new Vector3(-7.0f, 2.8f, 24.0f),
                new Vector3(14f, 2.5f, 14f),
                new Color(0.78f, 0.52f, 1.0f, 0.85f),
                size: 0.18f,
                rate: 5f,
                lifetime: 4.5f,
                vel: new Vector3(0.05f, 0.22f, 0.05f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_CosmicStarlight",
                new Vector3(-48.0f, 3.2f, 55.0f),
                new Vector3(16f, 3.0f, 16f),
                new Color(0.45f, 0.92f, 1.0f, 0.90f),
                size: 0.20f,
                rate: 6f,
                lifetime: 5.0f,
                vel: new Vector3(0.04f, 0.18f, 0.04f),
                mat: mat);

            // 5. Winter Seasonal Island living atmosphere: soft falling snowflakes, warm chalet chimney smoke & frosty starlight!
            SpawnZoneParticles(
                "Vfx_WinterSnowfall",
                new Vector3(32.5f, 5.2f, -9.8f),
                new Vector3(26f, 2.6f, 13.5f),
                new Color(0.95f, 0.98f, 1.00f, 0.88f),
                size: 0.15f,
                rate: 16f,
                lifetime: 5.5f,
                vel: new Vector3(0.24f, -0.78f, -0.14f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_WinterChimneySmoke_Lodge",
                new Vector3(33.85f, 4.10f, -4.35f),
                new Vector3(0.18f, 0.10f, 0.18f),
                new Color(0.94f, 0.96f, 1.00f, 0.44f),
                size: 0.26f,
                rate: 2.8f,
                lifetime: 3.4f,
                vel: new Vector3(0.16f, 0.56f, 0.06f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_WinterChimneySmoke_WestChalet",
                new Vector3(23.25f, 3.10f, -5.55f),
                new Vector3(0.15f, 0.08f, 0.15f),
                new Color(0.94f, 0.96f, 1.00f, 0.40f),
                size: 0.22f,
                rate: 2.2f,
                lifetime: 3.1f,
                vel: new Vector3(0.14f, 0.50f, 0.05f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_WinterChimneySmoke_EastChalet",
                new Vector3(42.65f, 3.15f, -5.45f),
                new Vector3(0.15f, 0.08f, 0.15f),
                new Color(0.94f, 0.96f, 1.00f, 0.40f),
                size: 0.22f,
                rate: 2.2f,
                lifetime: 3.1f,
                vel: new Vector3(0.14f, 0.50f, 0.05f),
                mat: mat);
            SpawnZoneParticles(
                "Vfx_WinterAuroraSparkles",
                new Vector3(31.5f, 3.6f, -5.8f),
                new Vector3(13f, 2.2f, 5.5f),
                new Color(0.55f, 0.92f, 1.00f, 0.82f),
                size: 0.17f,
                rate: 5f,
                lifetime: 4.2f,
                vel: new Vector3(0.05f, 0.22f, 0.04f),
                mat: mat);
        }

        private void SpawnZoneParticles(string name, Vector3 pos, Vector3 boxSize, Color col, float size, float rate, float lifetime, Vector3 vel, Material mat)
        {
            var go = new GameObject(name);
            go.transform.SetParent(_vfxRoot.transform, false);
            go.transform.position = pos;

            var ps = go.AddComponent<ParticleSystem>();
            var main = ps.main;
            main.loop = true;
            main.prewarm = true;
            main.startLifetime = lifetime;
            main.startSpeed = 0f;
            main.startSize = new ParticleSystem.MinMaxCurve(size * 0.7f, size * 1.25f);
            main.startColor = col;
            main.maxParticles = 32;
            main.simulationSpace = ParticleSystemSimulationSpace.World;

            var emission = ps.emission;
            emission.rateOverTime = rate;

            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = boxSize;

            var vol = ps.velocityOverLifetime;
            vol.enabled = true;
            vol.x = new ParticleSystem.MinMaxCurve(vel.x - 0.15f, vel.x + 0.15f);
            vol.y = new ParticleSystem.MinMaxCurve(vel.y - 0.08f, vel.y + 0.08f);
            vol.z = new ParticleSystem.MinMaxCurve(vel.z - 0.15f, vel.z + 0.15f);

            var colLife = ps.colorOverLifetime;
            colLife.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(
                new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, 0.2f), new GradientAlphaKey(1f, 0.78f), new GradientAlphaKey(0f, 1f) });
            colLife.color = grad;

            var r = ps.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = mat;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
        }

        private static Material CreateSoftParticleMaterial()
        {
            var template = Resources.Load<Material>("WorldMapRemaster/Materials/WrmSoftParticle");
            var sh = template != null ? template.shader : Shader.Find("Universal Render Pipeline/Particles/Unlit");
            if (sh == null) return null;
            var tex = new Texture2D(32, 32, TextureFormat.RGBA32, false);
            var px = new Color[32 * 32];
            for (int y = 0; y < 32; y++)
            for (int x = 0; x < 32; x++)
            {
                float dx = (x + 0.5f) / 16f - 1f;
                float dy = (y + 0.5f) / 16f - 1f;
                float a = Mathf.Clamp01(1f - Mathf.Sqrt(dx * dx + dy * dy));
                px[y * 32 + x] = new Color(1f, 1f, 1f, a * a);
            }
            tex.SetPixels(px);
            tex.Apply(false, true);

            var m = template != null ? new Material(template) : new Material(sh);
            m.name = "WrmSoftParticleMat";
            m.SetTexture("_BaseMap", tex);
            return m;
        }
    }
}
