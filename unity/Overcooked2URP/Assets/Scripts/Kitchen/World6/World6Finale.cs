using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace Overcooked
{
    public interface IWorld6FinaleRig
    {
        int WaveIndex { get; }
        bool IsFogActive { get; }
        int DesignatedOrdersCompleted { get; }
        int DesignatedOrdersTotal { get; }
    }

    internal sealed class World6Finale : MonoBehaviour, IKitchenDynamicRig, IWorld6FinaleRig
    {
        private static readonly int[] WaveScores = { 0, 500, 1000 };
        private static readonly float[] WaveTimes = { 0f, 180f, 360f };
        private static readonly string[] WaveNamesKo = { "튀김", "부리또", "케이크" };
        private static string[] _waveNamesCache;
        private static int _waveNamesCacheVersion = -1;
        private static string[] WaveNames
        {
            get
            {
                if (_waveNamesCache == null || _waveNamesCacheVersion != Oc2Loc.Version)
                {
                    var names = new string[WaveNamesKo.Length];
                    for (int i = 0; i < names.Length; i++) names[i] = Oc2Loc.T(WaveNamesKo[i]);
                    _waveNamesCache = names;
                    _waveNamesCacheVersion = Oc2Loc.Version;
                }
                return _waveNamesCache;
            }
        }
        private static readonly Color ClearColor = Oc2Palette.Hex("#203D50");
        private static readonly Color FogColor = Oc2Palette.Hex("#68AD90");

        private KitchenMatchDirector _match;
        private World3WaterArt _art;
        private ParticleSystem _fog;
        private readonly List<Light> _lanterns = new List<Light>();
        private readonly FinaleDesignatedOrders _designated = FinaleDesignatedOrders.CreateFinaleSet();
        private float _elapsed;
        private float _waveStartedAt;
        private float _visibility;

        public int WaveIndex { get; private set; }
        public bool IsFogActive { get; private set; }

        // The pass condition, kept separate from the score: every designated
        // order served inside the time limit. Stars still come from the
        // score alone when the round ends (see FinaleDesignatedOrders).
        public int DesignatedOrdersCompleted => _designated.Completed;
        public int DesignatedOrdersTotal => _designated.Total;

        public static KitchenCourseSpec Build() => new KitchenCourseSpec
        {
            stageId = "story-6-6", courseId = "world6-6", titleKo = Oc2Loc.T("안개 성의 연회"), theme = KitchenTheme.World6,
            roundDurationSeconds = 1500f, halfX = 6.26f, halfZ = 3.54f, gridStep = 0.92f,
            star1Threshold = 500, star2Threshold = 1000, star3Threshold = 1500, star4Threshold = 1900,
            // Solo star set evidenced by captured screens (moved here from
            // Oc2CourseData.ApplyPlayerCountStarOverrides when the native
            // World 6 specs landed).
            starThresholdsByPlayerCount = new[]
            {
                new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 500, star2Threshold = 1000, star3Threshold = 1500, star4Threshold = 1900 }
            },
            chef1Spawn = new Vector3(-3.10f, 0f, 0.84f), chef2Spawn = new Vector3(3.40f, 0f, -0.04f),
            recipes = new[]
            {
                Recipe("finale_fry_potato", Oc2Loc.T("바삭 감자튀김"), 84, 100f, "potato:cooked"),
                Recipe("finale_fry_chicken", Oc2Loc.T("허브 닭튀김"), 89, 105f, "chicken:cooked"),
                Recipe("finale_fry_combo", Oc2Loc.T("모둠 튀김"), 110, 115f, "potato:cooked", "chicken:cooked"),
                Recipe("finale_wrap_chicken", Oc2Loc.T("닭고기 부리또"), 120, 115f, "tortilla:prepared", "rice:cooked", "chicken:cooked"),
                Recipe("finale_wrap_beef", Oc2Loc.T("소고기 부리또"), 129, 125f, "tortilla:prepared", "rice:cooked", "beef:cooked"),
                Recipe("finale_cake_plain", Oc2Loc.T("연회 케이크"), 123, 112f, "flour:cooked", "egg:prepared"),
                Recipe("finale_cake_cocoa", Oc2Loc.T("진한 초콜릿 케이크"), 142, 124f, "flour:cooked", "egg:prepared", "chocolate:chopped"),
            },
            stations = new[]
            {
                Crate("potato", -5.46f, 2.55f), Crate("chicken", -5.46f, 1.43f), Crate("beef", -5.46f, 0.30f),
                Crate("rice", -5.46f, -0.83f), Crate("tortilla", -5.46f, -1.96f),
                Crate("flour", 1.05f, 2.77f), Crate("egg", 2.19f, 2.77f), Crate("chocolate", 3.33f, 2.77f),
                Station("finale_prep_w", StationKind.ChoppingBoard, -4.20f, 2.77f),
                Station("finale_prep_n", StationKind.ChoppingBoard, -3.03f, 2.77f),
                Station("finale_prep_e", StationKind.ChoppingBoard, 4.45f, 2.77f),
                Station("finale_fryer_w", StationKind.Fryer, -4.40f, -2.75f),
                Station("finale_fryer_e", StationKind.Fryer, -3.23f, -2.75f),
                Station("finale_pot_w", StationKind.StovePot, -2.06f, -2.75f),
                Station("finale_pot_e", StationKind.StovePot, -0.88f, -2.75f),
                Station("finale_pan_w", StationKind.StovePan, 0.36f, -2.75f),
                Station("finale_pan_e", StationKind.StovePan, 1.54f, -2.75f),
                Station("finale_oven_w", StationKind.PizzaOven, 5.46f, 1.70f),
                Station("finale_oven_e", StationKind.PizzaOven, 5.46f, 0.53f),
                Station("finale_ext_w", StationKind.Counter, -1.85f, 2.77f, extinguisher: true),
                Station("finale_ext_e", StationKind.Counter, 5.46f, -0.64f, extinguisher: true),
                Station("finale_plate_w", StationKind.Counter, -1.49f, 0.36f, plate: true),
                Station("finale_plate_e", StationKind.Counter, -0.29f, 0.36f, plate: true),
                Station("finale_plating", StationKind.Counter, 0.91f, 0.36f),
                Station("finale_pass", StationKind.ServingPass, 5.46f, -2.15f),
                Station("finale_return", StationKind.PlateReturn, 3.96f, -2.75f),
                Station("finale_sink", StationKind.Sink, 2.72f, -2.75f),
                Station("finale_bin", StationKind.TrashBin, -0.60f, 2.77f),
            }
        };

        public static World6Finale Attach(KitchenMatchDirector match, Transform root, Light keyLight, Light fillLight)
        {
            var rig = root.gameObject.AddComponent<World6Finale>();
            rig._match = match;
            rig._art = new World3WaterArt();
            rig.BuildHall(keyLight, fillLight);
            rig.SetWaveMenu(0);
            match.RecipeEngine.OrderServed += rig.OnOrderServed;
            match.RecipeEngine.SeedInitialOrders();
            return rig;
        }

        private void OnOrderServed(CourseRecipeSpec recipe) => _designated.RecordServe(recipe?.recipeId);

        private static CourseRecipeSpec Recipe(string id, string name, int points, float orderDuration, params string[] tokens) =>
            new CourseRecipeSpec
            {
                recipeId = id, titleKo = name, basePoints = points, orderDuration = orderDuration,
                requiredTokens = tokens,
                iconIds = tokens.Select(token => token switch
                {
                    "rice:cooked" => "cooked_rice",
                    "beef:cooked" => "cooked_beef",
                    _ => token.Substring(0, token.IndexOf(':'))
                }).ToArray()
            };

        private static CourseStationSpec Crate(string ingredient, float x, float z)
        {
            var spec = Station("finale_crate_" + ingredient, StationKind.Crate, x, z);
            spec.crateIngredient = ingredient;
            spec.labelKo = Oc2CourseData.IngredientLabelsKo[ingredient];
            return spec;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z,
            bool plate = false, bool extinguisher = false)
            => new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z),
                yawDeg = x > 5.2f ? -90f : z > 2.5f ? 180f : 0f,
                startsWithPlate = plate, startsWithExtinguisher = extinguisher,
                startsWithPan = kind == StationKind.StovePan, startsWithPot = kind == StationKind.StovePot,
                startsWithFryBasket = kind == StationKind.Fryer,
                labelKo = kind switch
                {
                    StationKind.PizzaOven => Oc2Loc.T("화덕"),
                    StationKind.Fryer => Oc2Loc.T("튀김기"),
                    StationKind.StovePot => Oc2Loc.T("냄비"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.ServingPass => Oc2Loc.T("연회 배식"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반환"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                }
            };

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            int next = WaveIndex + 1;
            if (next < WaveScores.Length && (_match.RecipeEngine.Score >= WaveScores[next] || _elapsed >= WaveTimes[next]))
            {
                // The menu rotates with the wave; any designated count the
                // departing wave still owes rolls into the new wave so the
                // fixed total stays reachable (see FinaleDesignatedOrders).
                _designated.RollForwardInto(next);
                WaveIndex = next;
                _waveStartedAt = _elapsed;
                SetWaveMenu(next);
                _match.hudView?.ShowBanner(Oc2Loc.T("{0}차 주문 · {1} (지정 주문 {2}/{3})", next + 1, WaveNames[next], _designated.Completed, _designated.Total), Oc2Palette.HudPanelNavy, 2.7f);
                Oc2AudioDirector.Instance.PlaySfx("round_go_01", 0.78f);
            }

            float pulse = Mathf.Repeat(_elapsed - _waveStartedAt, 30f);
            bool fogging = WaveIndex == 1 && pulse >= 8f && pulse < 20f ||
                           WaveIndex == 2 && pulse >= 14f && pulse < 22f;
            UpdateFog(fogging, dt);

            // Clear judgment, separated from the score: the finale ends in
            // success the moment every designated order has been served,
            // and reaching any score - including the old 1900-point line -
            // never ends it. If the clock runs out first, the round fails
            // on the unserved designated orders even with a high score;
            // the director's generic expiry would otherwise award a
            // score-based win, so the rig settles the round here, one step
            // before the clock reaches zero.
            if (_designated.IsComplete)
            {
                _match.ForceFinishRound(true);
                return;
            }
            if (_match.RemainingSeconds <= dt)
            {
                _match.ForceFinishRound(false);
                return;
            }
        }

        private void SetWaveMenu(int wave)
        {
            string prefix = wave switch { 0 => "finale_fry_", 1 => "finale_wrap_", _ => "finale_cake_" };
            _match.RecipeEngine.SelectOrderMenu(_match.Course.recipes.Where(r => r.recipeId.StartsWith(prefix,
                System.StringComparison.Ordinal)).ToArray());
            foreach (var lantern in _lanterns)
                lantern.color = wave == 0 ? Oc2Palette.Hex("#FFBA6F") : wave == 1 ? FogColor : Oc2Palette.Hex("#CBA0FB");
            ApplyWaveLayout(wave);
        }

        private static readonly string[] CookStationIds =
            { "finale_fryer_w", "finale_fryer_e", "finale_pot_w", "finale_pot_e", "finale_pan_w", "finale_pan_e" };

        private KitchenStation[] _cookStations;
        private Vector3[] _cookSlots;

        // Phase layout change: each wave rotates the south cooking row by one pair of
        // slots (fryers -> pots -> pans -> fryers). Station objects and their order in
        // the match station list never change; only their positions move.
        private void ApplyWaveLayout(int wave)
        {
            if (_cookStations == null)
            {
                var found = new KitchenStation[CookStationIds.Length];
                var slots = new Vector3[CookStationIds.Length];
                for (int i = 0; i < CookStationIds.Length; i++)
                {
                    found[i] = _match.Stations.Find(s => s.Spec.stationId == CookStationIds[i]);
                    if (found[i] == null) return;
                    slots[i] = found[i].transform.position;
                }
                _cookStations = found;
                _cookSlots = slots;
            }

            int shift = (wave * 2) % _cookSlots.Length;
            for (int i = 0; i < _cookStations.Length; i++)
                _cookStations[i].transform.position = _cookSlots[(i + shift) % _cookSlots.Length];
        }

        private void UpdateFog(bool active, float dt)
        {
            if (IsFogActive != active)
            {
                IsFogActive = active;
                if (_fog != null)
                {
                    var emission = _fog.emission;
                    emission.enabled = active;
                    if (active)
                    {
                        _fog.Simulate(2.4f, true, true, false);
                        _fog.Play();
                    }
                }
            }

            _visibility = Mathf.MoveTowards(_visibility, active ? 1f : 0f, dt * 0.6f);
            RenderSettings.fogColor = Color.Lerp(ClearColor, FogColor, _visibility);
            // Sight-blocking fog: at full strength only the nearest ~1.5m stays clear and
            // everything past ~9m is fully fogged out.
            RenderSettings.fogStartDistance = Mathf.Lerp(24f, 1.5f, _visibility);
            RenderSettings.fogEndDistance = Mathf.Lerp(62f, 9f, _visibility);
        }

        public bool IsWalkable(Vector3 p) => Mathf.Abs(p.x) <= _match.Course.halfX && Mathf.Abs(p.z) <= _match.Course.halfZ;
        public Transform GetSurfaceParent(Vector3 p) => IsWalkable(p) ? transform : null;

        public Vector3 ClampPosition(Vector3 prev, Vector3 next, float radius) => new Vector3(
            Mathf.Clamp(next.x, -_match.Course.halfX + radius, _match.Course.halfX - radius), 0f,
            Mathf.Clamp(next.z, -_match.Course.halfZ + radius, _match.Course.halfZ - radius));

        private void BuildHall(Light keyLight, Light fillLight)
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = ClearColor;
            RenderSettings.fogStartDistance = 24f;
            RenderSettings.fogEndDistance = 62f;
            if (keyLight != null)
            {
                keyLight.intensity = 1.18f;
                keyLight.color = Oc2Palette.Hex("#CFDBFC");
                keyLight.transform.rotation = Quaternion.Euler(53f, -38f, 0f);
            }
            if (fillLight != null)
            {
                fillLight.intensity = 0.62f;
                fillLight.color = Oc2Palette.Hex("#E5AAD4");
            }

            var wall = _art.Paint("#384253");
            var dark = _art.Paint("#252D40");
            var trim = _art.Paint("#677884");
            var brass = _art.Paint("#B2865C");
            var glass = _art.Paint("#5C5C92", 0.28f);
            _art.Shape(transform, "Deep grounds", PrimitiveType.Cube, new Vector3(0f, -0.92f, 0f), new Vector3(44f, 0.28f, 42f), dark);
            var terraceSize = new Vector3(12.92f, 0.55f, 7.42f);
            var terrace = _art.Shape(transform, "Banquet terrace", PrimitiveType.Cube, new Vector3(0f, -0.29f, 0f), terraceSize, wall);
            ApplySlate(terrace, terraceSize, "#384253");

            for (int x = 0; x < 13; x++)
            for (int z = 0; z < 8; z++)
            {
                Vector3 point = new Vector3((x - 6) * 0.962f, -0.018f, (z - 3.5f) * 0.883f);
                bool run = x == 5 || x == 6 || x == 7;
                string hex = run ? ((x + z) % 2 == 0 ? "#835B79" : "#765369") : ((x + z) % 2 == 0 ? "#67677D" : "#55566C");
                var material = _art.Paint(hex);
                var tileSize = new Vector3(0.945f, 0.036f, 0.866f);
                var tile = _art.Shape(transform, "Slate flagstone", PrimitiveType.Cube, point, tileSize, material);
                ApplySlate(tile, tileSize, hex, false, TileOffset(x, z));
            }

            var northWallSize = new Vector3(12.91f, 1.83f, 0.36f);
            var northWall = _art.Shape(transform, "North wall", PrimitiveType.Cube, new Vector3(0f, 0.89f, 3.65f), northWallSize, wall);
            ApplySlate(northWall, northWallSize, "#384253", true);
            _art.Shape(transform, "Stone coping", PrimitiveType.Cube, new Vector3(0f, 1.89f, 3.66f), new Vector3(13.08f, 0.20f, 0.59f), trim);
            for (int i = 0; i < 6; i++)
            {
                float x = -5.65f + i * 2.25f;
                _art.Shape(transform, "Stone pier", PrimitiveType.Cube, new Vector3(x, 0.93f, 3.44f), new Vector3(0.30f, 1.94f, 0.50f), trim);
                _art.Shape(transform, "Lancet glass", PrimitiveType.Cube, new Vector3(x + 0.7f, 1.00f, 3.455f), new Vector3(0.38f, 1.12f, 0.06f), glass);
            }
            for (int sign = -1; sign <= 1; sign += 2)
            {
                float x = sign * 6.38f;
                _art.Shape(transform, "Side parapet", PrimitiveType.Cube, new Vector3(x, 0.36f, 0f), new Vector3(0.22f, 0.72f, 7.2f), trim);
                for (int i = 0; i < 3; i++)
                {
                    Vector3 pos = new Vector3(x, 1.05f, -2.8f + i * 2.78f);
                    _art.Shape(transform, "Bronze torch", PrimitiveType.Cylinder, pos - Vector3.up * 0.23f, new Vector3(0.17f, 0.23f, 0.17f), brass);
                    _art.Shape(transform, "Lantern core", PrimitiveType.Sphere, pos, new Vector3(0.22f, 0.37f, 0.22f), _art.Paint("#FFC48A", 0.7f));
                    var flame = new GameObject("Lantern light").AddComponent<Light>();
                    flame.transform.SetParent(transform, false);
                    flame.transform.localPosition = pos;
                    flame.type = LightType.Point;
                    flame.range = 3.2f;
                    flame.intensity = 1.1f;
                    _lanterns.Add(flame);
                }
            }

            var vfx = Oc2VfxDirector.Instance;
            if (vfx != null)
            {
                var fogTint = Oc2Palette.Hex("#75DB9E");
                fogTint.a = 0.55f;
                _fog = vfx.AttachLoopEffect(transform, new Vector3(0f, 0.68f, 0f), fogTint, 6.0f, 30f, false);
                _fog.name = "Banquet drifting fog";
                var main = _fog.main;
                main.maxParticles = 150;
                var emitter = _fog.emission;
                emitter.enabled = false;
                _fog.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            }
        }

        // B6-4: the hall's large flat surfaces (flagstone floor, terrace,
        // north wall) take the shared slate material through the keyed
        // route (the B6-1..B6-3 pattern); the flat paint stays as the
        // fallback when the key/material is unavailable. Visual only —
        // wave, fog and designated-order logic are untouched.
        private static void ApplySlate(GameObject go, Vector3 size, string hex,
            bool vertical = false, Vector2 offset = default)
        {
            var renderer = go != null ? go.GetComponent<Renderer>() : null;
            if (renderer != null)
                Oc2SurfaceMats.TryApplyKey(renderer, "slate", size, Oc2Palette.Hex(hex), vertical, offset);
        }

        private static Vector2 TileOffset(int ix, int iz) => new Vector2(
            Mathf.Repeat(ix * 0.618034f + iz * 0.754878f, 1f),
            Mathf.Repeat(ix * 0.318310f + iz * 0.569840f, 1f));

        private void OnDestroy()
        {
            if (_match != null && _match.RecipeEngine != null)
                _match.RecipeEngine.OrderServed -= OnOrderServed;
            _art?.Dispose();
        }
    }
}
