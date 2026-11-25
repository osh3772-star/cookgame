using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal static class World5Decks
    {
        internal static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform environment,
            Oc2AssetCatalog catalog, Light key, Light fill)
        {
            var rig = environment.gameObject.AddComponent<World5DeckRig>();
            rig.Initialize(match, catalog, key, fill);
            return rig;
        }
    }

    internal sealed class World5DeckRig : MonoBehaviour, IKitchenDynamicRig
    {
        private const float Radius = 0.28f;
        private KitchenMatchDirector _match;
        private World5DeckArt _art;
        private World3WaterRig.Deck _deck;
        private Rect[] _fixedAreas;
        private Vector2 _destination;
        private float _dockTime;
        private float _travelTime;
        private float _elapsed;
        private KitchenStation[] _burners;
        private int _nextBurner;
        private float _nextIgnition = 28f;
        private bool _announced;

        internal void Initialize(KitchenMatchDirector match, Oc2AssetCatalog catalog, Light key, Light fill)
        {
            _match = match;
            _art = new World5DeckArt(transform, catalog);

            switch (match.Course.courseId)
            {
                case World5DeckCourses.PondCourseId:
                    _fixedAreas = World5DeckCourses.PondBanks;
                    CreateShuttle("Plate raft", World5DeckCourses.PondRaftWest, World5DeckCourses.PondRaftEast,
                        World5DeckCourses.PondRaftHalf, 6f, 4.3f, World5DeckCourses.PondPlateStation);
                    _art.BuildPond(_fixedAreas, _deck.Pivot, _deck.HalfSize, key, fill);
                    break;
                case World5DeckCourses.BalloonCourseId:
                    _fixedAreas = World5DeckCourses.BalloonDecks;
                    _burners = new[]
                    {
                        FindStation(World5DeckCourses.PortBurner),
                        FindStation(World5DeckCourses.StarboardBurner)
                    };
                    _art.BuildBalloon(_fixedAreas, key, fill);
                    break;
                case World5DeckCourses.MineCourseId:
                    _fixedAreas = World5DeckCourses.MinePlatforms;
                    CreateShuttle("Ore-rail trolley", World5DeckCourses.MineCartWest, World5DeckCourses.MineCartEast,
                        World5DeckCourses.MineCartHalf, 7f, 4.8f, World5DeckCourses.MinePlateStation, "mine_rail_handoff");
                    _art.BuildMine(_fixedAreas, _deck.Pivot, _deck.HalfSize, key, fill);
                    break;
                default:
                    throw new ArgumentException($"Unsupported deck course {match.Course.courseId}");
            }
        }

        private KitchenStation FindStation(string id) => _match.Stations.Find(station => station.Spec.stationId == id);

        private void CreateShuttle(string name, Vector2 home, Vector2 destination, Vector2 half,
            float dockTime, float travelTime, params string[] stationIds)
        {
            _deck = new World3WaterRig.Deck(transform, name, home, half);
            _destination = destination;
            _dockTime = dockTime;
            _travelTime = travelTime;
            foreach (string id in stationIds) FindStation(id).transform.SetParent(_deck.Pivot, true);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            _art.Animate(_elapsed);
            if (_burners != null) StepBurners();
            if (_deck == null) return;

            float movement = Mathf.Max(0f, _elapsed - _dockTime);
            float x = Oc2RigMath.SampleSteppedCycle(movement, _deck.Home.x, _destination.x, _travelTime, _dockTime);
            _deck.MoveTo(new Vector2(x, _deck.Home.y));

            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                if (_deck.ContainedBeforeStep(position) && !OnFixed(position))
                {
                    Vector3 carried = position + new Vector3(_deck.StepDelta.x, 0f, _deck.StepDelta.y);
                    chef.transform.position = IsSafe(carried, Radius) ? carried : _deck.Inset(carried, Radius);
                }
                else if (!IsWalkable(position))
                {
                    chef.transform.position = ClosestSurface(position, Radius);
                }
            }
        }

        private void StepBurners()
        {
            if (!_announced && _elapsed >= _nextIgnition - 4f)
            {
                _announced = true;
                string location = _nextBurner == 0 ? "왼쪽" : "오른쪽";
                _match.hudView?.ShowBanner($"{location} 버너 과열", Oc2Palette.StatusAmber, 3f);
                Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
            }

            if (_elapsed < _nextIgnition) return;
            _burners[_nextBurner].IgniteBurner();
            _nextBurner = 1 - _nextBurner;
            _nextIgnition += 34f;
            _announced = false;
        }

        public bool IsWalkable(Vector3 position) => OnFixed(position) || (_deck != null && _deck.Contains(position));

        private bool OnFixed(Vector3 position)
        {
            foreach (Rect area in _fixedAreas)
            {
                if (position.x >= area.xMin && position.x <= area.xMax &&
                    position.z >= area.yMin && position.z <= area.yMax)
                    return true;
            }
            return false;
        }

        public Transform GetSurfaceParent(Vector3 position)
        {
            if (OnFixed(position)) return transform;
            return _deck != null && _deck.Contains(position) ? _deck.Pivot : null;
        }

        public Vector3 ClampPosition(Vector3 before, Vector3 candidate, float radius)
        {
            if (!IsWalkable(before)) before = ClosestSurface(before, radius);
            if (CanWalkBetween(before, candidate, radius)) return candidate;
            var xOnly = new Vector3(candidate.x, 0f, before.z);
            if (CanWalkBetween(before, xOnly, radius)) return xOnly;
            var zOnly = new Vector3(before.x, 0f, candidate.z);
            return CanWalkBetween(before, zOnly, radius) ? zOnly : before;
        }

        private bool CanWalkBetween(Vector3 from, Vector3 to, float radius)
        {
            int steps = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(from, to) / (radius * 0.5f)));
            for (int i = 1; i <= steps; i++)
            {
                if (!IsSafe(Vector3.Lerp(from, to, (float)i / steps), radius)) return false;
            }
            return true;
        }

        private bool IsSafe(Vector3 p, float radius)
        {
            return IsWalkable(p) &&
                   IsWalkable(p + Vector3.right * radius) && IsWalkable(p - Vector3.right * radius) &&
                   IsWalkable(p + Vector3.forward * radius) && IsWalkable(p - Vector3.forward * radius);
        }

        private Vector3 ClosestSurface(Vector3 p, float margin)
        {
            Vector3 closest = _deck != null ? _deck.Inset(p, margin) : Vector3.positiveInfinity;
            foreach (var area in _fixedAreas)
            {
                var snapped = new Vector3(
                    Mathf.Clamp(p.x, area.xMin + margin, area.xMax - margin), 0f,
                    Mathf.Clamp(p.z, area.yMin + margin, area.yMax - margin));
                if ((snapped - p).sqrMagnitude < (closest - p).sqrMagnitude) closest = snapped;
            }
            return closest;
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
