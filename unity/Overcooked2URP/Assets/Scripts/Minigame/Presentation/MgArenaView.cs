using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Builds the arena from the game's pure layout and keeps dynamic objects
    /// in sync with frames. Each family lives in its own partial file under
    /// Presentation/Arena (Build*/Create*/Update*/Dress*), so families can be
    /// worked on independently. Props come from Resources/MinigameArt (MgArt)
    /// with procedural-primitive fallbacks. Everything here is driven by
    /// MgFrame data and frame events, identically on host and guest.
    /// </summary>
    public sealed partial class MgArenaView
    {
        private readonly MgGame _game;
        private readonly MinigameFamily _family;
        private readonly Transform _root;
        private readonly Dictionary<int, GameObject> _entities = new Dictionary<int, GameObject>();
        private readonly Dictionary<int, GameObject> _shadows = new Dictionary<int, GameObject>();
        private readonly HashSet<int> _seen = new HashSet<int>();
        private readonly List<int> _stale = new List<int>();
        private readonly List<Particle> _particles = new List<Particle>();

        public Color Background { get; private set; } = new Color(0.55f, 0.7f, 0.85f);

        public MgArenaView(MgGame game, Transform root)
        {
            _game = game;
            _family = game.Family;
            _root = root;
        }

        private GameObject Art(string name, Vector3 pos, float scale = 1f, float yaw = 0f, Color? slot = null, Color? tint = null, float glow = 0f)
            => MgArt.Spawn(name, _root, pos, scale, yaw, slot, tint, glow);

        private static GameObject Child(string name, Transform parent, Vector3 pos, float scale = 1f, float yaw = 0f, Color? tint = null, float glow = 0f)
            => MgArt.Spawn(name, parent, pos, scale, yaw, null, tint, glow);

        private static float Jitter(int i, float min, float max) => min + (MgRandom.Hash("mg-dress-" + i) % 1000) / 1000f * (max - min);

        // ------------------------------------------------------------------
        // Static arena
        // ------------------------------------------------------------------

        public void Build(string stageId)
        {
            var L = _game.Layout;
            switch (_family)
            {
                case MinigameFamily.CastleShove: BuildCastle(L); break;
                case MinigameFamily.SushiMemory: BuildSushi(L); break;
                case MinigameFamily.SkyDive: BuildSky(L); break;
                case MinigameFamily.RaftKeepAway: BuildRaft(L); break;
                case MinigameFamily.MineCartRace: BuildMine(L); break;
                case MinigameFamily.RuneFloor: BuildRune(L); break;
                case MinigameFamily.MeteorCatch: BuildMeteor(L); break;
                case MinigameFamily.MarketCrane: BuildCrane(L); break;
                case MinigameFamily.ChopTiming: BuildChop(L); break;
                case MinigameFamily.BeachVolley: BuildVolley(L); break;
                default: BuildSnowball(L); break;
            }
            // Gentle stage variation inside a family: a deterministic hue nudge per stage.
            float nudge = (MgRandom.Hash(stageId) % 100) / 100f * 0.08f - 0.04f;
            Color.RGBToHSV(Background, out float h, out float sat, out float v);
            Background = Color.HSVToRGB(Mathf.Repeat(h + nudge, 1f), sat, v);
        }

        private void Floor(Color c, float size, float y)
        {
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, y - 0.06f, 0f), new Vector3(size, 0.1f, size), c, 0.2f, 0f, 0f, "Ground");
        }

        private void Line(Vector3 pos, Vector3 scale) => MgVisuals.Prim(PrimitiveType.Cube, _root, pos, scale, Color.white, 0.3f, 0f, 0.3f, "CourtLine");

        // ------------------------------------------------------------------
        // Dynamic sync
        // ------------------------------------------------------------------

        public void Sync(MgFrame f, float renderTick, float dt)
        {
            _seen.Clear();
            for (int i = 0; i < f.entityCount; i++)
            {
                var e = f.entities[i];
                int key = e.id | (e.kind << 8);
                _seen.Add(key);
                if (!_entities.TryGetValue(key, out var go) || go == null)
                {
                    go = CreateEntity(e);
                    _entities[key] = go;
                }
                UpdateEntity(go, e, f, key, dt);
            }
            _stale.Clear();
            foreach (var kv in _entities) if (!_seen.Contains(kv.Key)) _stale.Add(kv.Key);
            foreach (int k in _stale)
            {
                if (_entities[k] != null) Object.Destroy(_entities[k]);
                _entities.Remove(k);
                if (_shadows.TryGetValue(k, out var sh)) { if (sh != null) Object.Destroy(sh); _shadows.Remove(k); }
            }
            UpdateDressing(f, renderTick, dt);
            TickParticles(dt);
        }

        private GameObject CreateEntity(MgEntityView e)
        {
            var go = new GameObject($"Ent_{e.id}_{e.kind}");
            go.transform.SetParent(_root, false);
            var t = go.transform;
            var anim = go.AddComponent<MgAnimState>();
            switch (_family)
            {
                case MinigameFamily.Snowball: CreateSnowball(t, e); break;
                case MinigameFamily.SushiMemory: CreateSushi(t, e); break;
                case MinigameFamily.SkyDive: CreateSky(t, e); break;
                case MinigameFamily.RaftKeepAway: CreateRaft(t, e); break;
                case MinigameFamily.MineCartRace: CreateMine(t, e); break;
                case MinigameFamily.RuneFloor: CreateRune(t, e); break;
                case MinigameFamily.MeteorCatch: CreateMeteor(t, e); break;
                case MinigameFamily.MarketCrane: CreateCrane(t, e); break;
                case MinigameFamily.BeachVolley: CreateVolley(t, e); break;
                default: MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.4f, Color.white); break;
            }
            go.transform.position = _game.EntityToWorld(e.pos);
            anim.lastPos = go.transform.position;
            return go;
        }

        private void UpdateEntity(GameObject go, MgEntityView e, MgFrame f, int key, float dt)
        {
            var t = go.transform;
            var anim = go.GetComponent<MgAnimState>();
            Vector3 target = _game.EntityToWorld(e.pos);
            t.position = target;
            switch (_family)
            {
                case MinigameFamily.Snowball: UpdateSnowball(t, anim, e, dt); break;
                case MinigameFamily.SushiMemory: UpdateSushi(t, anim, e, dt); break;
                case MinigameFamily.SkyDive: UpdateSky(t, anim, e, target, dt); break;
                case MinigameFamily.RaftKeepAway: UpdateRaft(t, anim, e, dt); break;
                case MinigameFamily.MineCartRace: UpdateMine(t, anim, e, dt); break;
                case MinigameFamily.RuneFloor: UpdateRune(t, anim, e, dt); break;
                case MinigameFamily.MeteorCatch: UpdateMeteor(t, anim, e, key, dt); break;
                case MinigameFamily.MarketCrane: UpdateCrane(t, anim, e, dt); break;
                case MinigameFamily.BeachVolley: UpdateVolley(t, anim, e, dt); break;
            }
        }

        private void UpdateDressing(MgFrame f, float renderTick, float dt)
        {
            switch (_family)
            {
                case MinigameFamily.CastleShove: DressCastle(f, dt); break;
                case MinigameFamily.SushiMemory: DressSushi(f, dt); break;
                case MinigameFamily.SkyDive: DressSky(f, dt); break;
                case MinigameFamily.BeachVolley: DressVolley(f, dt); break;
                case MinigameFamily.RuneFloor: DressRune(f, dt); break;
                case MinigameFamily.ChopTiming: DressChop(f, renderTick); break;
            }
        }

        // ------------------------------------------------------------------
        // Event feedback (called by the director for host and guest alike)
        // ------------------------------------------------------------------

        private struct Particle
        {
            public Transform t;
            public Vector3 vel;
            public float life, total, size;
        }

        /// <summary>Small burst of debris (snow, sparks, splashes) at a world point.</summary>
        public void Burst(Vector3 at, Color color, int count = 10, float speed = 3.2f, float size = 0.12f, float life = 0.6f, float glow = 0f)
        {
            for (int i = 0; i < count; i++)
            {
                float a = (i + 0.37f * (i % 3)) / count * Mathf.PI * 2f;
                float up = 0.35f + 0.65f * ((i * 7) % 5) / 4f;
                var dir = new Vector3(Mathf.Cos(a), up, Mathf.Sin(a)).normalized;
                var go = MgVisuals.Prim(PrimitiveType.Sphere, _root, at, Vector3.one * size, color, 0.2f, 0f, glow, "Burst");
                _particles.Add(new Particle { t = go.transform, vel = dir * speed * (0.6f + 0.4f * ((i * 3) % 4) / 3f), life = life, total = life, size = size });
            }
        }

        private void TickParticles(float dt)
        {
            for (int i = _particles.Count - 1; i >= 0; i--)
            {
                var p = _particles[i];
                p.life -= dt;
                if (p.t == null || p.life <= 0f)
                {
                    if (p.t != null) Object.Destroy(p.t.gameObject);
                    _particles.RemoveAt(i);
                    continue;
                }
                p.vel += Vector3.down * 9f * dt;
                p.t.position += p.vel * dt;
                p.t.localScale = Vector3.one * p.size * Mathf.Clamp01(p.life / p.total * 1.4f);
                _particles[i] = p;
            }
        }

        private static Color TokenColor(byte variant) => variant switch
        {
            0 => Oc2Palette.Hex("#E84338"),
            1 => Oc2Palette.Hex("#F59E0B"),
            2 => Oc2Palette.Hex("#37C864"),
            3 => Oc2Palette.Hex("#F472B6"),
            4 => Oc2Palette.Hex("#A16207"),
            _ => Oc2Palette.Hex("#8B5CF6"),
        };

        public void Clear()
        {
            foreach (var go in _entities.Values) if (go != null) Object.Destroy(go);
            foreach (var go in _shadows.Values) if (go != null) Object.Destroy(go);
            foreach (var p in _particles) if (p.t != null) Object.Destroy(p.t.gameObject);
            _entities.Clear();
            _shadows.Clear();
            _particles.Clear();
        }
    }
}
