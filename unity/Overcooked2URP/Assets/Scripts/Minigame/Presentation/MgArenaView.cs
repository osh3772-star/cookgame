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
        private MgFx _fx;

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

        /// <summary>Textured prop from the kitchen StageCraft library (see 미니게임-에셋 prop sheet), or null.</summary>
        private GameObject Prop(string name, Vector3 pos, float scale = 1f, float yaw = 0f) => MgVisuals.Prop(name, _root, pos, scale, yaw);

        /// <summary>Point light (torch, lantern, crystal, cauldron); flicker 0.15-0.35 for flames.</summary>
        private Light Glow(Vector3 pos, Color color, float range = 4f, float intensity = 2f, float flicker = 0f)
            => MgEnvironment.Glow(_root, pos, color, range, intensity, flicker);

        /// <summary>
        /// Deterministic set dressing on a band around the arena: count props picked
        /// from names, at radius rMin..rMax from (0,0), skipping the camera-side arc
        /// (|angle from -z| below skipNearDeg) so nothing tall sits between the camera
        /// and the play area. Same layout on host and guest.
        /// </summary>
        private void Scatter(string[] names, int count, float rMin, float rMax, float scaleMin, float scaleMax, int seed, float skipNearDeg = 50f)
        {
            int placed = 0;
            for (int i = 0; placed < count && i < count * 4; i++)
            {
                int k = seed * 101 + i;
                float ang = Jitter(k, 0f, 360f);
                float fromCamera = Mathf.Abs(Mathf.DeltaAngle(ang, 270f));   // 270 deg = -z, the camera side
                if (fromCamera < skipNearDeg) continue;
                float r = Jitter(k + 7, rMin, rMax);
                float rad = ang * Mathf.Deg2Rad;
                var pos = new Vector3(Mathf.Cos(rad) * r, 0f, Mathf.Sin(rad) * r);
                string name = names[(int)Jitter(k + 13, 0f, names.Length - 0.001f)];
                var go = Art(name, pos, Jitter(k + 17, scaleMin, scaleMax), Jitter(k + 19, 0f, 360f));
                if (go == null) go = Prop(name, pos, Jitter(k + 17, scaleMin, scaleMax), Jitter(k + 19, 0f, 360f));
                if (go != null) placed++;
            }
        }

        // ------------------------------------------------------------------
        // Static arena
        // ------------------------------------------------------------------

        public void Build(string stageId)
        {
            var L = _game.Layout;
            _fx = new MgFx(_root, sideView: _family == MinigameFamily.SkyDive);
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

        /// <summary>
        /// Textured ground that reaches past the camera's view so the fog, not a
        /// hard edge, ends it. farZ (when given) keeps the far edge at that z, e.g.
        /// where the beach meets the sea.
        /// </summary>
        private void Floor(Color c, float size, float y, float farZ = float.NaN)
        {
            const float Reach = 160f;
            size = Mathf.Max(size, Reach);
            float z = float.IsNaN(farZ) ? 0f : farZ - size * 0.5f;
            var go = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, y - 0.06f, z), new Vector3(size, 0.1f, size), c, 0.2f, 0f, 0f, "Ground");
            if (MgVisuals.LitShader != null) go.GetComponent<Renderer>().sharedMaterial = MgEnvironment.FloorMaterial(_family, size);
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
            if (anim.trail != null)
            {
                // A respawned projectile jumps; don't streak across the arena. A slot
                // reused by the other player can be a short hop, so an owner change clears too.
                if (anim.trailHas && ((target - anim.trailLast).sqrMagnitude > 9f || anim.trailOwner != e.owner)) anim.trail.Clear();
                anim.trailOwner = e.owner;
                anim.trailLast = target;
                anim.trailHas = true;
            }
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

        /// <summary>Burst of soft debris (snow, splashes) or glowing sparks (glow > 0) at a world point, with a ring for big ones.</summary>
        public void Burst(Vector3 at, Color color, int count = 10, float speed = 3.2f, float size = 0.12f, float life = 0.6f, float glow = 0f)
            => _fx?.Burst(at, color, count, speed, size, life, glow);

        /// <summary>Win confetti shower from a point above the winner.</summary>
        public void Confetti(Vector3 at, Color main) => _fx?.Confetti(at, main);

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
            _entities.Clear();
            _shadows.Clear();
        }
    }
}
