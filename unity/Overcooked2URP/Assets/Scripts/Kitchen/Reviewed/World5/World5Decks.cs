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

    /// <summary>
    /// Pond / balloon / mine deck rig. Final QA step 4: the raft and the mine
    /// cart no longer shuttle on an automatic cycle — a chef works the course
    /// joystick lever and drives the platform (IJoystickRig), and the balloon
    /// deck's alternating burner ignitions are replaced by the shared
    /// environment floor-fire field (EnvironmentFireField).
    /// </summary>
    internal sealed class World5DeckRig : MonoBehaviour, IKitchenDynamicRig, IJoystickRig, IFloorFireRig
    {
        private const float Radius = 0.28f;
        private const float ShuttleSpeed = 0.85f;
        private KitchenMatchDirector _match;
        private World5DeckArt _art;
        private World3WaterRig.Deck _deck;
        private Rect[] _fixedAreas;
        private Vector2 _destination;
        private Vector2 _shuttlePos;
        private float _elapsed;
        private EnvironmentFireField _fires;

        internal void Initialize(KitchenMatchDirector match, Oc2AssetCatalog catalog, Light key, Light fill)
        {
            _match = match;
            _art = new World5DeckArt(transform, catalog);

            switch (match.Course.courseId)
            {
                case World5DeckCourses.PondCourseId:
                    _fixedAreas = World5DeckCourses.PondBanks;
                    CreateShuttle("Plate raft", World5DeckCourses.PondRaftWest, World5DeckCourses.PondRaftEast,
                        World5DeckCourses.PondRaftHalf, World5DeckCourses.PondPlateStation);
                    _art.BuildPond(_fixedAreas, _deck.Pivot, _deck.HalfSize, key, fill);
                    break;
                case World5DeckCourses.BalloonCourseId:
                    _fixedAreas = World5DeckCourses.BalloonDecks;
                    _fires = new EnvironmentFireField(transform,
                        new[]
                        {
                            new Vector3(-0.10f, 0f, 0.42f),
                            new Vector3(-3.11f, 0f, 0.03f),
                            new Vector3(2.60f, 0f, -1.35f)
                        },
                        0.55f, 28f, 34f,
                        position => ClosestSurface(position, Radius),
                        message => _match.hudView?.ShowBanner(message, Oc2Palette.StatusAmber, 3f));
                    _art.BuildBalloon(_fixedAreas, key, fill);
                    break;
                case World5DeckCourses.MineCourseId:
                    _fixedAreas = World5DeckCourses.MinePlatforms;
                    CreateShuttle("Ore-rail trolley", World5DeckCourses.MineCartWest, World5DeckCourses.MineCartEast,
                        World5DeckCourses.MineCartHalf, World5DeckCourses.MinePlateStation, "mine_rail_handoff");
                    _art.BuildMine(_fixedAreas, _deck.Pivot, _deck.HalfSize, key, fill);
                    break;
                default:
                    throw new ArgumentException($"Unsupported deck course {match.Course.courseId}");
            }
        }

        private KitchenStation FindStation(string id) => _match.Stations.Find(station => station.Spec.stationId == id);

        private void CreateShuttle(string name, Vector2 home, Vector2 destination, Vector2 half, params string[] stationIds)
        {
            _deck = new World3WaterRig.Deck(transform, name, home, half);
            _destination = destination;
            _shuttlePos = home;
            foreach (string id in stationIds)
            {
                var station = FindStation(id);
                if (station == null) continue;
                station.transform.SetParent(_deck.Pivot, true);
            }
        }

        // The shuttle rails run along X between the home and destination docks;
        // the lever input's X component drives the deck toward either dock.
        public void DriveJoystick(ChefController chef, KitchenStation station, Vector2 input, float dt)
        {
            if (_deck == null || station == null || station.Spec.kind != StationKind.Joystick) return;
            float minX = Mathf.Min(_deck.Home.x, _destination.x);
            float maxX = Mathf.Max(_deck.Home.x, _destination.x);
            _shuttlePos.x = Mathf.Clamp(_shuttlePos.x + input.x * ShuttleSpeed * dt, minX, maxX);
        }

        public bool AnyBurning => _fires != null && _fires.AnyBurning;
        public int BurningZoneCount => _fires != null ? _fires.BurningZoneCount : 0;
        public Vector3 FirstBurningZoneCenter => _fires != null ? _fires.FirstBurningZoneCenter : Vector3.zero;
        public bool TryExtinguishNear(Vector3 point, float dt) => _fires != null && _fires.TryExtinguishNear(point, dt);

        public bool TryExtinguishInCone(Vector3 origin, Vector3 facing, float range, float minDot, float dt) => _fires != null && _fires.TryExtinguishInCone(origin, facing, range, minDot, dt);

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            _art.Animate(_elapsed);
            _fires?.Step(dt, chefs);
            if (_deck == null) return;

            _deck.MoveTo(_shuttlePos);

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

        public bool IsWalkable(Vector3 position)
        {
            if (_fires != null && _fires.IsBlocked(position)) return false;
            return OnFixed(position) || (_deck != null && _deck.Contains(position));
        }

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
            // Prefer the closest point that is not inside a burning fire zone;
            // a plain closest-point snap can land back inside the same zone on
            // narrow decks (the balloon bridge) and strand the chef in the fire.
            Vector3 closest = Vector3.positiveInfinity;
            Vector3 closestUnblocked = Vector3.positiveInfinity;
            void Consider(Vector3 candidate)
            {
                if ((candidate - p).sqrMagnitude < (closest - p).sqrMagnitude) closest = candidate;
                if ((_fires == null || !_fires.IsBlocked(candidate)) &&
                    (candidate - p).sqrMagnitude < (closestUnblocked - p).sqrMagnitude)
                    closestUnblocked = candidate;
            }
            if (_deck != null) Consider(_deck.Inset(p, margin));
            foreach (var area in _fixedAreas)
            {
                Consider(new Vector3(
                    Mathf.Clamp(p.x, area.xMin + margin, area.xMax - margin), 0f,
                    Mathf.Clamp(p.z, area.yMin + margin, area.yMax - margin)));
            }
            return float.IsFinite(closestUnblocked.x) ? closestUnblocked : closest;
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
