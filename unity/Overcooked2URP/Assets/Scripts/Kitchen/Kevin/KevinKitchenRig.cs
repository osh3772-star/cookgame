using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>Walk surfaces, handoff boundaries, and equipment motion for the bonus kitchens.</summary>
    public sealed class KevinKitchenRig : MonoBehaviour, IKitchenDynamicRig, IWorld5Elevation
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

        public float LiftHeight { get; private set; }
        public bool HearthFlamesActive { get; private set; }
        public int BeltMoveCount => _conveyor?.MoveCount ?? 0;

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
            if (_stage is not ("kevin-3" or "kevin-4" or "kevin-8")) return;

            _scenery = new KevinGimmickScenery(transform, _course);
            switch (_stage)
            {
                case "kevin-3":
                    _lift = _scenery.BuildLoft();
                    break;
                case "kevin-4":
                    (_hearthFlames, _hearthWarning) = _scenery.BuildKiln();
                    break;
                case "kevin-8":
                    _scenery.BuildWorkshop();
                    _conveyor = new KevinIngredientConveyor(match.Stations, _scenery, catalog);
                    break;
            }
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
            _conveyor?.Step(dt);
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

        private void StepHearth(IList<ChefController> chefs)
        {
            float phase = Mathf.Repeat(_elapsed, HearthPeriodSeconds);
            bool warning = phase >= HearthWarningAt && phase < HearthIgnitesAt;
            bool burning = phase >= HearthIgnitesAt && phase < HearthCoolsAt;
            if (warning && !_hearthWarning.activeSelf)
            {
                _match.hudView?.ShowBanner("가운데 화로가 곧 점화됩니다", Oc2Palette.StatusAmber, 1.8f);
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
        }

        public bool IsWalkable(Vector3 p)
        {
            if (Mathf.Abs(p.x) > _course.halfX || Mathf.Abs(p.z) > _course.halfZ) return false;
            return _stage switch
            {
                "kevin-1" => Mathf.Abs(p.x) >= DividerHalfWidth,
                "kevin-3" => Mathf.Abs(p.z) >= DeckSeam || InsideStairs(p) || InsideLift(p),
                "kevin-4" => !InHearthBarrier(p),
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
            return _stage switch
            {
                "kevin-1" => from.x * to.x >= 0f,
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
