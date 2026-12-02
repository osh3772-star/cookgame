using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Story 4-4 "늪 강" wind-gust gimmick. Runs the 12 s gust cycle of <see cref="Story44Geometry"/>:
    /// CALM → WARNING (1.5 s, wind streaks start, HUD banner) → GUST (3 s, smooth ramp in / hold / ramp out),
    /// alternating east / west every cycle.
    /// <para>During a gust every chef drifts downwind (≤ 1.9 m/s, so players can still walk against it
    /// at 4.5 m/s) but never into the river: off the bridges the drift pins them at the bank line, on a
    /// bridge it carries them along the deck, and station blocks stop them like walls.
    /// Loose floor ingredients (director.FloorItems) slide faster (≤ 2.4 m/s); one that leaves the stone into open
    /// water is lost with a splash, the low bank walls between the bridges stop them. Items on stations or in hands are
    /// untouched.</para>
    /// <para>Final QA step 3: the gust is per-bridge — the north and south bridges always blow
    /// opposite ways (<see cref="Story44Geometry.WindDirectionAt"/>), and the two free chopping
    /// boards slide slowly north-south as moving workstations (chefs working at one are carried
    /// with it; the floor itself never changes, so <see cref="IsWalkable"/> always equals
    /// <see cref="Story44Geometry.IsWalkableAtRest"/> and <see cref="GetSurfaceParent"/> is always null).
    /// Owns every gust-driven visual: white wind streaks, tumbling leaves and the tattered flags on the
    /// bridge rail posts, all driven from the same pure clock.
    /// Works with director / catalog / stations all null (EditMode tests).</para>
    /// </summary>
    public sealed class Story44Rig : MonoBehaviour, IKitchenDynamicRig
    {
        /// <summary>Largest time step used for pushing (a long hitch must not teleport chefs or items).</summary>
        public const float MaxPushStep = 0.1f;

        private const int FlagCount = 4;
        private const int FlagSegments = 3;
        private const string StageKey = "story-4-4";

        public float Elapsed { get; private set; }
        public Story44GustPhase Phase { get; private set; } = Story44GustPhase.Calm;
        /// <summary>Current gust strength 0..1 (0 while calm or warning).</summary>
        public float Strength { get; private set; }
        /// <summary>Wind direction of the current cycle along X: +1 east, −1 west.</summary>
        public int Direction { get; private set; } = 1;
        public int WarningCount { get; private set; }
        public int GustCount { get; private set; }
        /// <summary>Loose ingredients blown into the river so far.</summary>
        public int ItemsLost { get; private set; }
        /// <summary>Total X distance chefs have been carried by the wind (telemetry / tests).</summary>
        public float ChefDriftDistance { get; private set; }
        /// <summary>Times a chef was found off the floor and put back on the nearest walkable spot.</summary>
        public int ChefRescueCount { get; private set; }
        public float StreakVisibility { get; private set; }
        public int VisibleStreakCount { get; private set; }
        public int VisibleLeafCount { get; private set; }
        /// <summary>Number of station footprints the wind treats as walls.</summary>
        public int StationFootprintCount => _stationCount;
        /// <summary>Current Z offset of the west moving workstation (east board is opposite).</summary>
        public float BoardSlideOffsetZ { get; private set; }

        private const float SlidePeriodSeconds = 24f;
        private const float SlideAmplitude = 0.8f;
        private KitchenStation _slideBoardWest;
        private KitchenStation _slideBoardEast;
        private int _slideBoardWestIdx = -1;
        private int _slideBoardEastIdx = -1;

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Shader _litShader;
        private Shader _unlitShader;
        private bool _transparentStreaks;

        private Vector2[] _stationCentres = Array.Empty<Vector2>();
        private int _stationCount;
        private float _stationHalf = Story44Geometry.GridStep * 0.44f;

        private readonly Func<float, float, bool> _walkable = Story44Geometry.IsWalkableAtRest;

        private readonly Transform[] _streaks = new Transform[Story44Geometry.StreakCount];
        private readonly Renderer[] _streakRenderers = new Renderer[Story44Geometry.StreakCount * 2];
        private readonly Transform[] _leaves = new Transform[Story44Geometry.LeafCount];
        private readonly Transform[] _flagPivots = new Transform[FlagCount];
        private readonly Transform[] _flagSegments = new Transform[FlagCount * FlagSegments];
        private readonly List<Material> _ownedMaterials = new List<Material>();
        private MaterialPropertyBlock _mpb;
        private Color _streakColor = new Color(0.96f, 0.99f, 1f, 0.8f);

        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");
        private static readonly int ColorId = Shader.PropertyToID("_Color");

        // ------------------------------------------------------------------ setup

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _litShader = Shader.Find("Universal Render Pipeline/Lit");
            if (_litShader == null) _litShader = Shader.Find("Standard");
            _unlitShader = Shader.Find("Universal Render Pipeline/Unlit");
            _mpb = new MaterialPropertyBlock();

            CacheStationFootprints(director, stations);
            BuildStreaks();
            BuildLeaves();
            BuildFlags();

            Elapsed = 0f;
            Phase = Story44Geometry.PhaseAt(0f);
            Strength = 0f;
            Direction = Story44Geometry.DirectionAt(0f);
            WarningCount = 0;
            GustCount = 0;
            ItemsLost = 0;
            ChefDriftDistance = 0f;
            ChefRescueCount = 0;
            UpdateVisuals(0f);
        }

        /// <summary>
        /// Station blocks act as walls for the wind. Uses the live stations when given, otherwise the 4-4 course layout
        /// (stations never move in this stage, so the cache stays valid for the whole round).
        /// </summary>
        private void CacheStationFootprints(KitchenMatchDirector director, IList<KitchenStation> stations)
        {
            float grid = director != null && director.Course != null ? director.Course.gridStep : Story44Geometry.GridStep;
            _stationHalf = grid * 0.44f;
            _stationCount = 0;

            int live = 0;
            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++) if (stations[i] != null) live++;
            }
            if (live > 0)
            {
                _stationCentres = new Vector2[live];
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null) continue;
                    Vector3 p = st.transform.position;
                    _stationCentres[_stationCount++] = new Vector2(p.x, p.z);
                    if (st.Spec != null && st.Spec.stationId == "s44_board_w")
                    {
                        _slideBoardWest = st;
                        _slideBoardWestIdx = _stationCount - 1;
                    }
                    else if (st.Spec != null && st.Spec.stationId == "s44_board_e")
                    {
                        _slideBoardEast = st;
                        _slideBoardEastIdx = _stationCount - 1;
                    }
                }
                return;
            }

            KitchenCourseSpec course = null;
            try { course = SwampWorldCourses.Build(StageKey); }
            catch (ArgumentOutOfRangeException) { course = null; }
            if (course?.stations == null) return;
            _stationCentres = new Vector2[course.stations.Length];
            for (int i = 0; i < course.stations.Length; i++)
            {
                if (course.stations[i] == null) continue;
                Vector3 p = course.stations[i].position;
                _stationCentres[_stationCount++] = new Vector2(p.x, p.z);
            }
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (dt > 0f) Elapsed += dt;
            float t = Elapsed;

            var phase = Story44Geometry.PhaseAt(t);
            Direction = Story44Geometry.DirectionAt(t);
            if (phase != Phase)
            {
                var previous = Phase;
                Phase = phase;
                OnPhaseChanged(previous, phase);
            }
            Strength = Story44Geometry.StrengthAt(t);

            float pushDt = Mathf.Clamp(dt, 0f, MaxPushStep);
            if (Strength > 0f && pushDt > 0f)
            {
                PushChefs(chefs, t, pushDt);
                PushFloorItems(t, pushDt);
            }
            SlideBoards(chefs);
            RescueStrandedChefs(chefs);
            UpdateVisuals(t);
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (Story44Geometry.IsWalkableAtRest(prevPos.x, prevPos.z)) return Story44Geometry.ClampChef(prevPos, nextPos);
            // Only reachable if something teleported the chef off the floor: put them back on the nearest stone.
            if (Story44Geometry.IsWalkableAtRest(nextPos.x, nextPos.z)) return nextPos;
            return World4RigUtil.NearestWalkable(nextPos, _walkable);
        }

        public bool IsWalkable(Vector3 worldPos) => Story44Geometry.IsWalkableAtRest(worldPos.x, worldPos.z);

        public Transform GetSurfaceParent(Vector3 worldPos) => null;

        // ------------------------------------------------------------------ gimmick

        private void OnPhaseChanged(Story44GustPhase from, Story44GustPhase to)
        {
            if (to == Story44GustPhase.Warning) WarningCount++;
            else if (to == Story44GustPhase.Gust) GustCount++;
            if (_director == null) return;

            switch (to)
            {
                case Story44GustPhase.Warning:
                    Oc2AudioDirector.Instance.PlaySfx("cook_warning_01", 0.5f, 0f);
                    if (_director.hudView != null)
                    {
                        bool northEast = Story44Geometry.WindDirectionAt(Elapsed, Story44Geometry.BridgeNorthZ) > 0;
                        _director.hudView.ShowBanner(northEast
                                ? Oc2Loc.T("돌풍 주의! 북쪽 다리는 동쪽으로, 남쪽 다리는 서쪽으로")
                                : Oc2Loc.T("돌풍 주의! 북쪽 다리는 서쪽으로, 남쪽 다리는 동쪽으로"),
                            Oc2Palette.StatusAmber, 1.1f);
                    }
                    break;
                case Story44GustPhase.Gust:
                    Oc2AudioDirector.Instance.PlaySfx("player_dash_01", 0.8f, 0.1f);
                    var chefs = _director.Chefs;
                    for (int i = 0; i < chefs.Count; i++)
                    {
                        if (chefs[i] == null) continue;
                        int dir = Story44Geometry.WindDirectionAt(Elapsed, chefs[i].transform.position.z);
                        Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust,
                            chefs[i].transform.position + new Vector3(-0.3f * dir, 0.12f, 0f), Oc2Palette.CloudPuffWhite);
                    }
                    break;
            }
        }

        private void PushChefs(IList<ChefController> chefs, float t, float dt)
        {
            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null || chef.ExternalControl) continue;
                Vector3 p = chef.transform.position;
                if (!Story44Geometry.IsWalkableAtRest(p.x, p.z)) continue; // handled by RescueStrandedChefs
                float vx = Story44Geometry.ChefDriftVelocityX(t, p.z);
                Vector3 n = Story44Geometry.DriftChef(p, vx, dt);
                if (Mathf.Abs(n.x - p.x) < 1e-6f) continue;
                if (!Story44Geometry.WindMoveClearOfStations(p, n, Story44Geometry.ChefRadius, _stationCentres, _stationCount, _stationHalf))
                    continue;
                chef.transform.position = n;
                ChefDriftDistance += Mathf.Abs(n.x - p.x);
            }
        }

        /// <summary>
        /// Moving workstations (Final QA step 3): the two free chopping boards glide
        /// north-south on a slow sine, in opposite phase. A chef standing at a board
        /// is carried with it; the wind's station-wall cache follows the board.
        /// </summary>
        private void SlideBoards(IList<ChefController> chefs)
        {
            float offset = SlideAmplitude * Mathf.Sin(Mathf.PI * 2f * Elapsed / SlidePeriodSeconds);
            BoardSlideOffsetZ = offset;
            ApplyBoardSlide(_slideBoardWest, _slideBoardWestIdx, offset, chefs);
            ApplyBoardSlide(_slideBoardEast, _slideBoardEastIdx, -offset, chefs);
        }

        private void ApplyBoardSlide(KitchenStation board, int footprintIdx, float offsetZ, IList<ChefController> chefs)
        {
            if (board == null || board.Spec == null) return;
            Vector3 home = board.Spec.position;
            Vector3 target = new Vector3(home.x, home.y, home.z + offsetZ);
            Vector3 delta = target - board.transform.position;
            if (delta.sqrMagnitude < 1e-10f) return;
            board.transform.position = target;
            if (footprintIdx >= 0 && footprintIdx < _stationCount)
                _stationCentres[footprintIdx] = new Vector2(target.x, target.z);
            if (chefs == null) return;

            float reach = _stationHalf + 0.30f;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                Vector3 d = p - target;
                if (Mathf.Abs(d.x) > reach || Mathf.Abs(d.z) > reach) continue;
                Vector3 carried = p + delta;
                if (Story44Geometry.IsWalkableAtRest(carried.x, carried.z))
                    chef.transform.position = carried;
            }
        }

        private void RescueStrandedChefs(IList<ChefController> chefs)
        {
            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                if (Story44Geometry.IsWalkableAtRest(p.x, p.z)) continue;
                chef.transform.position = World4RigUtil.NearestWalkable(p, _walkable);
                ChefRescueCount++;
            }
        }

        private void PushFloorItems(float t, float dt)
        {
            if (_director == null) return;
            var items = _director.FloorItems;
            for (int i = items.Count - 1; i >= 0; i--)
            {
                var fi = items[i];
                if (fi == null) continue;
                Vector3 p = fi.transform.position;
                float vx = Story44Geometry.ItemDriftVelocityX(t, p.z);
                Vector3 n = Story44Geometry.StepItem(p, vx, dt, out bool lost);
                if (lost)
                {
                    LoseItem(i, fi, n);
                    continue;
                }
                if (Mathf.Abs(n.x - p.x) < 1e-6f) continue;
                if (!Story44Geometry.WindMoveClearOfStations(p, n, Story44Geometry.ItemRadius, _stationCentres, _stationCount, _stationHalf))
                    continue;
                fi.transform.position = new Vector3(n.x, p.y, p.z);
            }
        }

        private void LoseItem(int index, KitchenFloorItem item, Vector3 splashPoint)
        {
            ItemsLost++;
            if (_director != null)
            {
                if (index < _director.FloorItems.Count && _director.FloorItems[index] == item) _director.FloorItems.RemoveAt(index);
                else _director.FloorItems.Remove(item);
                Vector3 splash = new Vector3(splashPoint.x, -0.06f, splashPoint.z);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.WashBubbles, splash, Oc2Palette.Hex("#8BE04E"));
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, splash + Vector3.up * 0.1f, Oc2Palette.CloudPuffWhite);
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.45f);
            }
            if (Application.isPlaying) Destroy(item.gameObject); else DestroyImmediate(item.gameObject);
        }

        // ------------------------------------------------------------------ per-frame visuals (no allocations)

        private void UpdateVisuals(float t)
        {
            UpdateStreaks(t);
            UpdateLeaves(t);
            UpdateFlags(t);
        }

        private void UpdateStreaks(float t)
        {
            float vis = Story44Geometry.StreakVisibilityAt(t);
            StreakVisibility = vis;
            bool show = vis > 0.01f;
            float halfSpan = Story44Geometry.HalfX + 1.5f;
            int visible = 0;

            for (int i = 0; i < _streaks.Length; i++)
            {
                var s = _streaks[i];
                if (s == null) continue;
                if (s.gameObject.activeSelf != show) s.gameObject.SetActive(show);
                if (!show) continue;

                int dir = Story44Geometry.WindDirectionAt(t, Story44Geometry.StreakZ(i));
                float x = Story44Geometry.StreakX(i, t);
                float edge = Mathf.Clamp01((halfSpan - Mathf.Abs(x)) / 1.4f);
                float a = vis * edge;
                float len = Story44Geometry.StreakLength(i) * (0.35f + 0.65f * vis) * Mathf.Max(0.05f, edge);
                float y = Story44Geometry.StreakHeight(i) + 0.07f * Mathf.Sin(t * 5.3f + i * 1.7f);
                s.localPosition = new Vector3(x, y, Story44Geometry.StreakZ(i));
                s.localRotation = Quaternion.Euler(0f, dir > 0 ? 0f : 180f, 0f) * Quaternion.Euler(0f, 7f * Mathf.Sin(t * 3.1f + i), 5f * Mathf.Sin(t * 4.4f + i * 0.9f));
                s.localScale = new Vector3(len, 1f, 1f);
                if (a > 0.02f) visible++;

                if (_mpb == null) continue;
                for (int k = 0; k < 2; k++)
                {
                    var r = _streakRenderers[i * 2 + k];
                    if (r == null) continue;
                    Color c = _streakColor;
                    c.a = (_transparentStreaks ? (k == 0 ? 0.85f : 0.55f) : 1f) * a;
                    _mpb.SetColor(BaseColorId, c);
                    _mpb.SetColor(ColorId, c);
                    r.SetPropertyBlock(_mpb);
                }
            }
            VisibleStreakCount = show ? visible : 0;
        }

        private void UpdateLeaves(float t)
        {
            float s = Story44Geometry.StrengthAt(t);
            bool show = s > 0.02f;
            int visible = 0;
            float scale = Mathf.Min(1f, s * 2.5f);
            for (int i = 0; i < _leaves.Length; i++)
            {
                var leaf = _leaves[i];
                if (leaf == null) continue;
                if (leaf.gameObject.activeSelf != show) leaf.gameObject.SetActive(show);
                if (!show) continue;
                leaf.localPosition = Story44Geometry.LeafPosition(i, t);
                leaf.localRotation = Quaternion.Euler(t * 410f + i * 37f, t * 250f + i * 71f, t * 190f + i * 23f);
                leaf.localScale = new Vector3(0.16f, 0.018f, 0.1f) * scale;
                visible++;
            }
            VisibleLeafCount = visible;
        }

        private void UpdateFlags(float t)
        {
            float lift = Story44Geometry.FlagLiftAt(t);
            for (int f = 0; f < FlagCount; f++)
            {
                var pivot = _flagPivots[f];
                if (pivot == null) continue;
                int dir = Story44Geometry.WindDirectionAt(t,
                    f < 2 ? Story44Geometry.BridgeNorthZ : Story44Geometry.BridgeSouthZ);
                float flutter = Mathf.Sin(t * (9f + 3f * lift) + f * 1.3f) * (3f + 14f * lift);
                // local +X of the cloth hangs straight down at lift 0 and streams downwind at lift 1.
                float droop = Mathf.Lerp(-86f, -6f, lift) + (lift > 0f ? flutter : 2.5f * Mathf.Sin(t * 1.1f + f));
                pivot.localRotation = Quaternion.Euler(0f, dir > 0 ? 0f : 180f, droop);
                for (int k = 1; k < FlagSegments; k++)
                {
                    var seg = _flagSegments[f * FlagSegments + k];
                    if (seg == null) continue;
                    float wave = Mathf.Sin(t * (11f + 4f * lift) - k * 1.4f + f) * (4f + 18f * lift) * (lift > 0f ? 1f : 0.2f);
                    seg.localRotation = Quaternion.Euler(0f, 0f, wave);
                }
            }
        }

        // ------------------------------------------------------------------ construction

        private void BuildStreaks()
        {
            Material mat = null;
            if (_unlitShader != null)
            {
                mat = Transparent(_unlitShader, _streakColor);
                _transparentStreaks = mat != null;
            }
            if (mat == null) mat = Emissive(new Color(0.92f, 0.97f, 1f), 0.6f);

            var root = new GameObject("WindStreaks").transform;
            root.SetParent(transform, false);
            for (int i = 0; i < _streaks.Length; i++)
            {
                var s = new GameObject($"Streak_{i}").transform;
                s.SetParent(root, false);
                // a long hair line plus a shorter, slightly raised trailing line (reads as a swirl at 49° pitch)
                var main = Prim(PrimitiveType.Cube, "Line", s, new Vector3(0f, 0f, 0f), new Vector3(1f, 0.022f, 0.045f), mat);
                var trail = Prim(PrimitiveType.Cube, "Trail", s, new Vector3(-0.3f, 0.075f, 0.05f), new Vector3(0.5f, 0.016f, 0.032f), mat);
                _streakRenderers[i * 2] = main.GetComponent<Renderer>();
                _streakRenderers[i * 2 + 1] = trail.GetComponent<Renderer>();
                s.gameObject.SetActive(false);
                _streaks[i] = s;
            }
        }

        private void BuildLeaves()
        {
            var root = new GameObject("GustLeaves").transform;
            root.SetParent(transform, false);
            var mats = new[]
            {
                Plain(Oc2Palette.Hex("#6FA83A")),
                Plain(Oc2Palette.Hex("#93C24A")),
                Plain(Oc2Palette.Hex("#B98B3E"))
            };
            for (int i = 0; i < _leaves.Length; i++)
            {
                var leaf = Prim(PrimitiveType.Cube, $"Leaf_{i}", root, Vector3.zero, new Vector3(0.16f, 0.018f, 0.1f), mats[i % mats.Length]);
                leaf.gameObject.SetActive(false);
                _leaves[i] = leaf;
            }
        }

        /// <summary>Tattered cloth flags on the north rail posts at both ends of both bridges (posts built by the environment).</summary>
        private void BuildFlags()
        {
            var root = new GameObject("BridgeWindFlags").transform;
            root.SetParent(transform, false);
            var cloths = new[] { Plain(Oc2Palette.Hex("#C9542F")), Plain(Oc2Palette.Hex("#D9A441")) };
            var knot = _catalog != null && _catalog.counterTimberMat != null ? _catalog.counterTimberMat : Plain(Oc2Palette.Hex("#6B4A2A"));
            const float segLen = 0.15f;
            for (int f = 0; f < FlagCount; f++)
            {
                float bridgeZ = f < 2 ? Story44Geometry.BridgeNorthZ : Story44Geometry.BridgeSouthZ;
                float x = (f % 2 == 0 ? -1f : 1f) * Story44Geometry.RailPostX;
                var pivot = new GameObject($"Flag_{f}").transform;
                pivot.SetParent(root, false);
                pivot.localPosition = new Vector3(x, Story44Geometry.RailPostHeight + 0.02f, bridgeZ + Story44Geometry.RailOffsetZ);
                _flagPivots[f] = pivot;
                Prim(PrimitiveType.Sphere, "Knot", pivot, Vector3.zero, new Vector3(0.07f, 0.07f, 0.07f), knot);

                Transform parent = pivot;
                for (int k = 0; k < FlagSegments; k++)
                {
                    var seg = new GameObject($"Seg_{k}").transform;
                    seg.SetParent(parent, false);
                    seg.localPosition = new Vector3(k == 0 ? 0.02f : segLen, 0f, 0f);
                    float h = 0.13f - k * 0.025f;
                    Prim(PrimitiveType.Cube, "Cloth", seg, new Vector3(segLen * 0.5f, 0f, 0f), new Vector3(segLen, h, 0.012f), cloths[(f + k) % 2]);
                    _flagSegments[f * FlagSegments + k] = seg;
                    parent = seg;
                }
            }
        }

        private Transform Prim(PrimitiveType type, string name, Transform parent, Vector3 localPos, Vector3 localScale, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            var col = go.GetComponent<Collider>();
            if (col != null)
            {
                col.enabled = false;
                if (Application.isPlaying) Destroy(col); else DestroyImmediate(col);
            }
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            var r = go.GetComponent<Renderer>();
            if (r != null)
            {
                r.shadowCastingMode = ShadowCastingMode.Off;
                r.receiveShadows = false;
                if (mat != null) r.sharedMaterial = mat;
            }
            return go.transform;
        }

        private Material Plain(Color c, float smoothness = 0.25f)
        {
            if (_litShader == null) return null;
            var m = new Material(_litShader) { name = "S44Rig_Plain" };
            m.SetColor(BaseColorId, c);
            m.SetColor(ColorId, c);
            m.SetFloat("_Smoothness", smoothness);
            _ownedMaterials.Add(m);
            return m;
        }

        private Material Emissive(Color c, float intensity)
        {
            if (_litShader == null) return null;
            var m = new Material(_litShader) { name = "S44Rig_Glow" };
            m.SetColor(BaseColorId, c);
            m.SetColor(ColorId, c);
            m.SetFloat("_Smoothness", 0.4f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownedMaterials.Add(m);
            return m;
        }

        /// <summary>URP Unlit set up for alpha blending (alpha driven per renderer through a property block).</summary>
        private Material Transparent(Shader shader, Color c)
        {
            if (shader == null) return null;
            var m = new Material(shader) { name = "S44Rig_Wind" };
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f);
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.SetOverrideTag("RenderType", "Transparent");
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.SetColor(BaseColorId, c);
            m.SetColor(ColorId, c);
            _ownedMaterials.Add(m);
            return m;
        }

        private void OnDestroy()
        {
            for (int i = 0; i < _ownedMaterials.Count; i++)
            {
                var m = _ownedMaterials[i];
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _ownedMaterials.Clear();
        }
    }
}
