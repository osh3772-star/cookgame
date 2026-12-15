using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>Walk surfaces, handoff boundaries, and equipment motion for the bonus kitchens.</summary>
    public sealed class KevinKitchenRig : MonoBehaviour, IKitchenDynamicRig, IWorld5Elevation, IHazardExtinguishRig
    {
        public const float RoadHalfWidth = 1.6f;
        public const float CrosswalkZ = -0.65f;
        public const float CrosswalkHalfDepth = 0.85f;
        public const float LiftDockSeconds = 4f;
        public const float LiftTravelSeconds = 2f;
        public const float HearthPeriodSeconds = 16f;
        public const float HearthWarningAt = 8f;
        public const float HearthIgnitesAt = 10f;
        public const float HearthCoolsAt = 14f;
        public const float BeltTickSeconds = 0.75f;
        public const float IslandRotationPeriodSeconds = 30f;
        public const float StationGlideSeconds = 2.5f;
        public const float EquipmentSwapPeriodSeconds = 60f;
        public const float CarSpeed = 5.5f;
        public const float WindPeriodSeconds = 12f;
        public const float WindWarningAt = 7.5f;
        public const float WindGustAt = 9f;
        public const float WindSpeed = 1.7f;

        private const float SpreadSecondRingDelay = 1.2f;
        private const float SpreadExtinguishSeconds = 0.8f;
        private const float SpreadCellHalf = 0.44f;

        // Floor patches the kevin-4 hearth fire spreads to, east/west of the
        // hearth column: inner ring (|z| <= 0.85) first, outer ring second.
        private static readonly Vector3[] SpreadCellPositions =
        {
            new Vector3(-1.05f, 0f, -0.85f), new Vector3(1.05f, 0f, -0.85f),
            new Vector3(-1.05f, 0f, 0f), new Vector3(1.05f, 0f, 0f),
            new Vector3(-1.05f, 0f, 0.85f), new Vector3(1.05f, 0f, 0.85f),
            new Vector3(-1.05f, 0f, -1.7f), new Vector3(1.05f, 0f, -1.7f),
            new Vector3(-1.05f, 0f, 1.7f), new Vector3(1.05f, 0f, 1.7f)
        };
        private static readonly float[] CarPhases = { 0f, 0.5f, 0.25f, 0.75f };

        internal const float UpperDeckHeight = 1.30f;
        internal const float DeckSeam = 0.85f;
        internal const float StairX = -3.80f;
        internal const float StairHalfWidth = 0.87f;
        internal const int StairStepCount = 6;
        internal const float LiftX = 0.60f;
        internal const float LiftHalfWidth = 0.99f;
        internal const float HearthHalfWidth = 0.47f;
        internal const float HearthHalfLength = 2.28f;
        internal const float HearthGateHalfDepth = 0.82f;

        private const float DividerHalfWidth = 0.34f;
        private const float MaxStepHeight = 0.24f;

        private KitchenMatchDirector _match;
        private KitchenCourseSpec _course;
        private string _stage;
        private KevinGimmickScenery _scenery;
        private KevinIngredientConveyor _conveyor;
        private Rect _westMazeArm;
        private Rect _eastMazeArm;
        private Transform _lift;
        private Transform _hearthFlames;
        private GameObject _hearthWarning;
        private float _elapsed;

        private readonly List<StationGlide> _glides = new List<StationGlide>();
        private List<KitchenStation>[] _islands;
        private Vector3[] _islandAnchors;
        private int[] _islandAt;
        private float _nextIslandRotation = IslandRotationPeriodSeconds;
        private KitchenStation[] _swapStations;
        private Vector3[] _swapHomes;
        private Vector3[] _swapTargets;
        private float _nextEquipmentSwap = EquipmentSwapPeriodSeconds;
        private bool _equipmentSwapped;
        private Transform[] _cars;
        private readonly float[] _carHitCooldown = new float[2];
        private Transform[] _spreadFlames;
        private int[] _spreadState;
        private float[] _spreadProgress;
        private bool _spreadIgnited;
        private bool _spreadOuterIgnited;
        private int _windWarnedCycle = -1;
        private int _windGustCycle = -1;

        public float LiftHeight { get; private set; }
        public bool HearthFlamesActive { get; private set; }
        public int BeltMoveCount => _conveyor?.MoveCount ?? 0;
        public int BeltSupplyCount => _conveyor?.SupplyCount ?? 0;
        public int BeltDisposedCount => _conveyor?.DisposedCount ?? 0;
        public int IslandRotationCount { get; private set; }
        public int EquipmentSwapCount { get; private set; }
        public int CarHitCount { get; private set; }
        public int GustCount { get; private set; }
        public int SpreadCellsBurning { get; private set; }
        public int SpreadCellsExtinguished { get; private set; }

        internal static KevinKitchenRig Attach(KitchenMatchDirector match, Transform environment,
            Oc2AssetCatalog catalog, Light keyLight, Light fillLight)
        {
            var rig = environment.gameObject.AddComponent<KevinKitchenRig>();
            rig.Initialize(match, catalog);
            return rig;
        }

        private void Initialize(KitchenMatchDirector match, Oc2AssetCatalog catalog)
        {
            _match = match;
            _course = match.Course;
            _stage = _course.stageId;
            if (_stage == "kevin-6")
            {
                _westMazeArm = MazeArmBounds("maze_west_");
                _eastMazeArm = MazeArmBounds("maze_east_");
            }
            if (_stage == "kevin-2") BuildIslands();
            if (_stage == "kevin-7") BuildEquipmentSwap();
            if (_stage is not ("kevin-3" or "kevin-4" or "kevin-5" or "kevin-8")) return;

            _scenery = new KevinGimmickScenery(transform, _course);
            switch (_stage)
            {
                case "kevin-3":
                    _lift = _scenery.BuildLoft();
                    break;
                case "kevin-4":
                    (_hearthFlames, _hearthWarning) = _scenery.BuildKiln();
                    _spreadFlames = _scenery.BuildHearthSpread(SpreadCellPositions);
                    _spreadState = new int[SpreadCellPositions.Length];
                    _spreadProgress = new float[SpreadCellPositions.Length];
                    AttachHearthFireEffects();
                    break;
                case "kevin-5":
                    _cars = _scenery.BuildCrossingTraffic();
                    for (int i = 0; i < _cars.Length; i++)
                        _cars[i].localRotation = Quaternion.Euler(0f, i / 2 == 0 ? 0f : 180f, 0f);
                    break;
                case "kevin-8":
                    _scenery.BuildWorkshop();
                    _conveyor = new KevinIngredientConveyor(match.Stations, _scenery, catalog);
                    break;
            }
        }

        private KitchenStation FindStation(string stationId)
        {
            foreach (var station in _match.Stations)
                if (station.Spec.stationId == stationId) return station;
            return null;
        }

        // Kevin 2: the four market islands trade places clockwise (NW -> NE ->
        // SE -> SW). Each island glides to the next island's anchor as one
        // cluster, so its internal layout - and anything cooking on it - rides
        // along unchanged. The plaza plinths stay behind as the market floor.
        private void BuildIslands()
        {
            string[] prefixes = { "northwest_", "northeast_", "southeast_", "southwest_" };
            _islands = new List<KitchenStation>[prefixes.Length];
            _islandAnchors = new Vector3[prefixes.Length];
            _islandAt = new int[prefixes.Length];
            for (int i = 0; i < prefixes.Length; i++)
            {
                _islands[i] = new List<KitchenStation>();
                Vector3 sum = Vector3.zero;
                foreach (var station in _match.Stations)
                {
                    if (!station.Spec.stationId.StartsWith(prefixes[i], StringComparison.Ordinal)) continue;
                    _islands[i].Add(station);
                    sum += station.transform.position;
                }
                _islandAnchors[i] = _islands[i].Count > 0 ? sum / _islands[i].Count : Vector3.zero;
                _islandAt[i] = i;
            }
        }

        private void StepIslands()
        {
            if (_elapsed < _nextIslandRotation) return;
            _nextIslandRotation += IslandRotationPeriodSeconds;
            IslandRotationCount++;
            for (int i = 0; i < _islands.Length; i++)
            {
                int from = _islandAt[i];
                int to = (from + 1) % _islands.Length;
                Vector3 delta = _islandAnchors[to] - _islandAnchors[from];
                delta.y = 0f;
                foreach (var station in _islands[i])
                {
                    if (station == null) continue;
                    AddGlide(station, station.transform.position + delta, StationGlideSeconds);
                }
                _islandAt[i] = to;
            }
        }

        // Kevin 7: mid-round the west mixer pair and the east steamer pair swap
        // rooms across the pass wall (captures show the mixers starting in the
        // south room and later working in the north room, steamers mirrored).
        // Targets keep one grid step clear of the wall stations in this layout.
        private void BuildEquipmentSwap()
        {
            _swapStations = new[]
            {
                FindStation("south_mix_high"), FindStation("south_mix_low"),
                FindStation("north_steam_high"), FindStation("north_steam_low")
            };
            _swapHomes = new Vector3[_swapStations.Length];
            for (int i = 0; i < _swapStations.Length; i++)
                if (_swapStations[i] != null)
                    _swapHomes[i] = _swapStations[i].transform.position;
            _swapTargets = new[]
            {
                new Vector3(-4.63f, 0f, 2.63f), new Vector3(-4.63f, 0f, 0.45f),
                new Vector3(4.63f, 0f, -1.95f), new Vector3(4.63f, 0f, -0.45f)
            };
        }

        private void StepEquipmentSwap()
        {
            if (_elapsed < _nextEquipmentSwap) return;
            _nextEquipmentSwap += EquipmentSwapPeriodSeconds;
            _equipmentSwapped = !_equipmentSwapped;
            EquipmentSwapCount++;
            for (int i = 0; i < _swapStations.Length; i++)
                AddGlide(_swapStations[i], _equipmentSwapped ? _swapTargets[i] : _swapHomes[i],
                    StationGlideSeconds + 0.5f);
        }

        private void AddGlide(KitchenStation station, Vector3 to, float duration)
        {
            if (station == null) return;
            _glides.RemoveAll(glide => glide.Station == station);
            _glides.Add(new StationGlide
            {
                Station = station,
                From = station.transform.position,
                To = to,
                Start = _elapsed,
                Duration = duration
            });
        }

        private void StepGlides()
        {
            for (int i = _glides.Count - 1; i >= 0; i--)
            {
                var glide = _glides[i];
                if (glide.Station == null)
                {
                    _glides.RemoveAt(i);
                    continue;
                }
                float t = Mathf.Clamp01((_elapsed - glide.Start) / glide.Duration);
                float eased = t * t * (3f - 2f * t);
                glide.Station.transform.position = Vector3.Lerp(glide.From, glide.To, eased);
                if (t >= 1f) _glides.RemoveAt(i);
            }
        }

        private struct StationGlide
        {
            public KitchenStation Station;
            public Vector3 From;
            public Vector3 To;
            public float Start;
            public float Duration;
        }

        private Rect MazeArmBounds(string stationIdPrefix)
        {
            // Join the cabinet footprints along this arm so movement cannot cross their seams.
            Vector2 min = Vector2.positiveInfinity;
            Vector2 max = Vector2.negativeInfinity;
            foreach (var station in _course.stations)
            {
                if (!station.stationId.StartsWith(stationIdPrefix, StringComparison.Ordinal)) continue;

                Vector2 center = new Vector2(station.position.x, station.position.z);
                min = Vector2.Min(min, center);
                max = Vector2.Max(max, center);
            }
            if (float.IsPositiveInfinity(min.x)) return default;

            float halfWidth = _course.gridStep * 0.47f;
            return Rect.MinMaxRect(min.x - halfWidth, min.y - halfWidth, max.x + halfWidth, max.y + halfWidth);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += Mathf.Max(0f, dt);
            if (_lift != null) StepLift(chefs);
            if (_hearthFlames != null) StepHearth(chefs);
            if (_islands != null) StepIslands();
            if (_swapStations != null) StepEquipmentSwap();
            if (_cars != null) StepTraffic(chefs, dt);
            if (_stage == "kevin-5") StepWind(chefs, dt);
            StepGlides();
            _conveyor?.Step(dt);
        }

        // Kevin 5: two traffic lanes cross the avenue (west lane northbound,
        // east lane southbound). A chef caught on the road is knocked to the
        // nearest curb; the crossing itself stays the safe way over.
        private void StepTraffic(IList<ChefController> chefs, float dt)
        {
            for (int i = 0; i < _carHitCooldown.Length; i++)
                if (_carHitCooldown[i] > 0f) _carHitCooldown[i] -= dt;

            float edge = _course.halfZ + 2f;
            float cycle = edge * 2f;
            for (int i = 0; i < _cars.Length; i++)
            {
                int lane = i / 2;
                float x = lane == 0 ? -RoadHalfWidth * 0.5f : RoadHalfWidth * 0.5f;
                float travel = Mathf.Repeat(_elapsed * CarSpeed + CarPhases[i] * cycle, cycle);
                float z = lane == 0 ? -edge + travel : edge - travel;
                _cars[i].localPosition = new Vector3(x, 0f, z);
                if (chefs == null) continue;

                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    Vector3 p = chef.transform.position;
                    if (Mathf.Abs(p.x) >= RoadHalfWidth) continue;
                    if (Mathf.Abs(p.x - x) > 0.62f || Mathf.Abs(p.z - z) > 0.98f) continue;
                    if (chef.ChefIndex < _carHitCooldown.Length && _carHitCooldown[chef.ChefIndex] > 0f) continue;
                    if (chef.ChefIndex < _carHitCooldown.Length) _carHitCooldown[chef.ChefIndex] = 0.8f;
                    CarHitCount++;
                    p.x = (p.x < 0f ? -1f : 1f) * (RoadHalfWidth + 0.35f);
                    chef.transform.position = p;
                    Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust,
                        p + Vector3.up * 0.1f, Oc2Palette.CloudPuffWhite);
                }
            }
        }

        // Kevin 5: gusts sweep the avenue along z, alternating direction each
        // cycle, with a banner warning before each gust (story 4-4 pattern).
        private void StepWind(IList<ChefController> chefs, float dt)
        {
            float phase = Mathf.Repeat(_elapsed, WindPeriodSeconds);
            int cycle = Mathf.FloorToInt(_elapsed / WindPeriodSeconds);
            if (phase >= WindWarningAt && phase < WindGustAt && _windWarnedCycle != cycle)
            {
                _windWarnedCycle = cycle;
                _match.hudView?.ShowBanner(Oc2Loc.T("돌풍이 다가옵니다"), Oc2Palette.StatusAmber, 1.6f);
            }
            if (phase < WindGustAt || chefs == null) return;
            if (_windGustCycle != cycle)
            {
                _windGustCycle = cycle;
                GustCount++;
            }
            float dir = cycle % 2 == 0 ? 1f : -1f;
            float strength = Mathf.Sin(Mathf.PI * (phase - WindGustAt) / (WindPeriodSeconds - WindGustAt));
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                Vector3 next = p + new Vector3(0f, 0f, dir * WindSpeed * strength * dt);
                chef.transform.position = ClampPosition(p, next, 0.3f);
            }
        }

        private void StepLift(IList<ChefController> chefs)
        {
            float nextHeight = Oc2RigMath.SampleSteppedCycle(
                Mathf.Max(0f, _elapsed - LiftDockSeconds), 0f, UpperDeckHeight, LiftTravelSeconds, LiftDockSeconds);
            float delta = nextHeight - LiftHeight;
            if (Mathf.Abs(delta) < 0.00001f) return;

            if (chefs != null)
            {
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    Vector3 p = chef.transform.position;
                    if (InsideLift(p) && Mathf.Abs(p.y - LiftHeight) < MaxStepHeight)
                        chef.transform.position = p + Vector3.up * delta;
                }
            }

            LiftHeight = nextHeight;
            _lift.localPosition = new Vector3(LiftX, LiftHeight, 0f);
        }

        // Case-5 fix (2026-11-29 playtest): real particle fire for the
        // kevin-4 hearth, parented under the same groups the burn cycle
        // toggles with SetActive - five emitters along the hearth (the
        // gate emitter sits on the drain, the rest on the coal beds)
        // and one per spread patch. Uses the shared station fire
        // (Oc2VfxDirector.AttachFireEffect) so the hearth burns with
        // the same flames + smoke as a burning pan.
        private void AttachHearthFireEffects()
        {
            var vfx = Oc2VfxDirector.Instance;
            if (vfx == null) return;
            if (_hearthFlames != null)
            {
                foreach (float z in new[] { -1.90f, -1.20f, 0f, 1.20f, 1.90f })
                {
                    float baseY = Mathf.Abs(z) < HearthGateHalfDepth ? 0.05f : 0.60f;
                    vfx.AttachFireEffect(_hearthFlames, new Vector3(0f, baseY, z), 0.34f);
                }
            }
            if (_spreadFlames != null)
            {
                for (int i = 0; i < _spreadFlames.Length; i++)
                    vfx.AttachFireEffect(_spreadFlames[i], new Vector3(0f, 0.05f, 0f), 0.30f);
            }
        }

        private void StepHearth(IList<ChefController> chefs)
        {
            float phase = Mathf.Repeat(_elapsed, HearthPeriodSeconds);
            bool warning = phase >= HearthWarningAt && phase < HearthIgnitesAt;
            bool burning = phase >= HearthIgnitesAt && phase < HearthCoolsAt;
            if (warning && !_hearthWarning.activeSelf)
            {
                _match.hudView?.ShowBanner(Oc2Loc.T("가운데 화로가 곧 점화됩니다"), Oc2Palette.StatusAmber, 1.8f);
                Oc2AudioDirector.Instance?.PlaySfx("cook_warning_01");
            }
            _hearthWarning.SetActive(warning);
            _hearthFlames.gameObject.SetActive(burning);
            if (burning)
            {
                float flare = 0.88f + 0.14f * Mathf.Sin(phase * 21f) + 0.07f * Mathf.Sin(phase * 43f);
                _hearthFlames.localScale = new Vector3(1f, flare, 1f);
                if (!HearthFlamesActive && chefs != null)
                {
                    foreach (var chef in chefs)
                    {
                        if (chef == null) continue;
                        Vector3 p = chef.transform.position;
                        if (Mathf.Abs(p.x) < HearthHalfWidth + 0.28f && Mathf.Abs(p.z) < HearthGateHalfDepth)
                        {
                            p.x = (p.x < 0f ? -1f : 1f) * (HearthHalfWidth + 0.29f);
                            chef.transform.position = p;
                        }
                    }
                }
            }
            HearthFlamesActive = burning;
            if (_spreadFlames != null) StepHearthSpread(phase, burning, chefs);
        }

        // The hearth fire spreads sideways across the floor while it burns:
        // the inner ring ignites with the gate, the outer ring shortly after,
        // and every patch subsides when the hearth cools. A patch a player
        // douses with an extinguisher stays out for the rest of that burn.
        private void StepHearthSpread(float phase, bool burning, IList<ChefController> chefs)
        {
            if (burning && !_spreadIgnited)
            {
                _spreadIgnited = true;
                IgniteSpreadRing(0, chefs);
            }
            if (burning && _spreadIgnited && !_spreadOuterIgnited && phase >= HearthIgnitesAt + SpreadSecondRingDelay)
            {
                _spreadOuterIgnited = true;
                IgniteSpreadRing(1, chefs);
            }
            if (!burning && _spreadIgnited)
            {
                _spreadIgnited = false;
                _spreadOuterIgnited = false;
                int count = _spreadState != null ? _spreadState.Length : 0;
                if (_spreadProgress != null) count = Mathf.Min(count, _spreadProgress.Length);
                if (_spreadFlames != null) count = Mathf.Min(count, _spreadFlames.Length);
                for (int i = 0; i < count; i++)
                {
                    _spreadState[i] = 0;
                    _spreadProgress[i] = 0f;
                    if (_spreadFlames[i] != null) _spreadFlames[i].gameObject.SetActive(false);
                }
                SpreadCellsBurning = 0;
            }
        }

        private void IgniteSpreadRing(int ring, IList<ChefController> chefs)
        {
            int count = SpreadCellPositions.Length;
            if (_spreadState != null) count = Mathf.Min(count, _spreadState.Length);
            if (_spreadFlames != null) count = Mathf.Min(count, _spreadFlames.Length);
            for (int i = 0; i < count; i++)
            {
                bool outer = i >= 6;
                if (outer != (ring == 1) || _spreadState[i] != 0) continue;
                _spreadState[i] = 1;
                if (_spreadFlames[i] != null) _spreadFlames[i].gameObject.SetActive(true);
                SpreadCellsBurning++;
                if (chefs == null) continue;
                Vector3 cell = SpreadCellPositions[i];
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    Vector3 p = chef.transform.position;
                    if (Mathf.Abs(p.x - cell.x) < SpreadCellHalf + 0.28f && Mathf.Abs(p.z - cell.z) < SpreadCellHalf + 0.28f)
                    {
                        p.x = cell.x + (cell.x < 0f ? -1f : 1f) * 0.85f;
                        chef.transform.position = p;
                    }
                }
            }
        }

        private bool InBurningSpreadCell(Vector3 p)
        {
            if (_spreadState == null) return false;
            for (int i = 0; i < SpreadCellPositions.Length && i < _spreadState.Length; i++)
            {
                if (_spreadState[i] != 1) continue;
                Vector3 cell = SpreadCellPositions[i];
                if (Mathf.Abs(p.x - cell.x) < SpreadCellHalf && Mathf.Abs(p.z - cell.z) < SpreadCellHalf)
                    return true;
            }
            return false;
        }

        public bool TryExtinguishHazard(Vector3 chefPosition, Vector3 facing, float dt)
        {
            if (_spreadFlames == null || _spreadState == null || _spreadProgress == null) return false;
            Vector3 aim = chefPosition + facing * 0.55f;
            int best = -1;
            float bestDistance = 1.35f;
            int count = Mathf.Min(SpreadCellPositions.Length, _spreadState.Length, _spreadProgress.Length);
            for (int i = 0; i < count; i++)
            {
                if (_spreadState[i] != 1) continue;
                float distance = Vector3.Distance(aim, SpreadCellPositions[i]);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = i;
                }
            }
            if (best < 0) return false;

            _spreadProgress[best] += dt;
            if (_spreadProgress[best] >= SpreadExtinguishSeconds)
            {
                _spreadState[best] = 2;
                _spreadProgress[best] = 0f;
                if (best < _spreadFlames.Length && _spreadFlames[best] != null)
                    _spreadFlames[best].gameObject.SetActive(false);
                SpreadCellsBurning--;
                SpreadCellsExtinguished++;
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.WashBubbles,
                    SpreadCellPositions[best] + Vector3.up * 0.4f);
            }
            return true;
        }

        public bool IsWalkable(Vector3 p)
        {
            if (_course == null) return false;
            if (Mathf.Abs(p.x) > _course.halfX || Mathf.Abs(p.z) > _course.halfZ) return false;
            return _stage switch
            {
                "kevin-1" => Mathf.Abs(p.x) >= DividerHalfWidth,
                "kevin-3" => Mathf.Abs(p.z) >= DeckSeam || InsideStairs(p) || InsideLift(p),
                "kevin-4" => !InHearthBarrier(p) && !InBurningSpreadCell(p),
                "kevin-5" => Mathf.Abs(p.x) >= RoadHalfWidth || InCrosswalk(p.z),
                "kevin-6" => OutsideMazeArms(new Vector2(p.x, p.z)),
                "kevin-7" => Mathf.Abs(p.z) >= DividerHalfWidth,
                "kevin-8" => _conveyor == null || !_conveyor.ContainsHousing(p),
                _ => true
            };
        }

        public float HeightAt(Vector3 p)
        {
            if (_lift == null) return 0f;
            if (p.z >= DeckSeam) return UpperDeckHeight;
            if (p.z <= -DeckSeam) return 0f;
            if (InsideLift(p)) return LiftHeight;
            if (!InsideStairs(p)) return 0f;

            float rise = Mathf.InverseLerp(-DeckSeam, DeckSeam, p.z);
            return Mathf.Min(StairStepCount, Mathf.FloorToInt(rise * StairStepCount) + 1)
                * (UpperDeckHeight / StairStepCount);
        }

        public Transform GetSurfaceParent(Vector3 p) => InsideLift(p) ? _lift : null;

        public Vector3 ClampPosition(Vector3 prev, Vector3 next, float chefRadius)
        {
            if (CanMoveBetween(prev, next, chefRadius)) return AtSurface(next);
            var alongX = new Vector3(next.x, prev.y, prev.z);
            if (CanMoveBetween(prev, alongX, chefRadius)) return AtSurface(alongX);
            var alongZ = new Vector3(prev.x, prev.y, next.z);
            return CanMoveBetween(prev, alongZ, chefRadius) ? AtSurface(alongZ) : AtSurface(prev);
        }

        private bool CanMoveBetween(Vector3 from, Vector3 to, float radius)
        {
            float dx = to.x - from.x;
            float dz = to.z - from.z;
            float interval = Mathf.Max(0.07f, radius * 0.45f);
            int steps = Mathf.Max(1, Mathf.CeilToInt(Mathf.Sqrt(dx * dx + dz * dz) / interval));
            float previousHeight = HeightAt(from);
            for (int i = 1; i <= steps; i++)
            {
                Vector3 p = Vector3.Lerp(from, to, (float)i / steps);
                if (!Fits(p, radius)) return false;
                float height = HeightAt(p);
                if (Mathf.Abs(height - previousHeight) > MaxStepHeight) return false;
                previousHeight = height;
            }
            return true;
        }

        private bool Fits(Vector3 p, float radius) =>
            IsWalkable(p) &&
            IsWalkable(p + Vector3.right * radius) && IsWalkable(p - Vector3.right * radius) &&
            IsWalkable(p + Vector3.forward * radius) && IsWalkable(p - Vector3.forward * radius);

        private Vector3 AtSurface(Vector3 p)
        {
            p.y = HeightAt(p);
            return p;
        }

        public bool CanReachStation(Vector3 from, KitchenStation station)
        {
            if (station == null) return false;
            if ((_stage is "kevin-1" or "kevin-7") && station.Spec.stationId.StartsWith("pass_", StringComparison.Ordinal))
                return true;
            return CanThrowAcross(from, station.transform.position);
        }

        public bool CanThrowAcross(Vector3 from, Vector3 to)
        {
            // kevin-1 intentionally has no center-line throw block: the
            // 2026-11-29 playtest verdict is that partners must be able to
            // throw ingredients across the divider (the pass counter stays
            // available as the other handoff route). The divider still
            // blocks walking via IsWalkable.
            return _stage switch
            {
                "kevin-4" => ClearHearthThrow(from, to),
                "kevin-5" => ClearRoadThrow(from, to),
                "kevin-7" => from.z * to.z >= 0f,
                _ => true
            };
        }

        private bool ClearHearthThrow(Vector3 from, Vector3 to)
        {
            if (from.x * to.x > 0f || Mathf.Approximately(from.x, to.x)) return true;
            float z = Mathf.Lerp(from.z, to.z, Mathf.InverseLerp(from.x, to.x, 0f));
            return !InHearthBarrier(new Vector3(0f, 0f, z));
        }

        private bool ClearRoadThrow(Vector3 from, Vector3 to)
        {
            if (from.x >= RoadHalfWidth && to.x >= RoadHalfWidth) return true;
            if (from.x <= -RoadHalfWidth && to.x <= -RoadHalfWidth) return true;
            if (Mathf.Approximately(from.x, to.x)) return InCrosswalk(from.z) && InCrosswalk(to.z);
            float dzAtLeft = Mathf.Lerp(from.z, to.z, Mathf.InverseLerp(from.x, to.x, -RoadHalfWidth));
            float dzAtRight = Mathf.Lerp(from.z, to.z, Mathf.InverseLerp(from.x, to.x, RoadHalfWidth));
            return InCrosswalk(dzAtLeft) && InCrosswalk(dzAtRight);
        }

        private static bool InsideStairs(Vector3 p) => Mathf.Abs(p.x - StairX) <= StairHalfWidth;

        private static bool InsideLift(Vector3 p) =>
            Mathf.Abs(p.z) < DeckSeam && Mathf.Abs(p.x - LiftX) <= LiftHalfWidth;

        private bool OutsideMazeArms(Vector2 point) => !_westMazeArm.Contains(point) && !_eastMazeArm.Contains(point);

        private bool InHearthBarrier(Vector3 p)
        {
            float distance = Mathf.Abs(p.z);
            return Mathf.Abs(p.x) < HearthHalfWidth && distance < HearthHalfLength &&
                (HearthFlamesActive || distance >= HearthGateHalfDepth);
        }

        private static bool InCrosswalk(float z) => Mathf.Abs(z - CrosswalkZ) <= CrosswalkHalfDepth;

        private void OnDestroy() => _scenery?.Dispose();
    }
}
