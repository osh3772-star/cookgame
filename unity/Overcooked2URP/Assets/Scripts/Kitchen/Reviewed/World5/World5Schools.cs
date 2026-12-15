using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    /// <summary>
    /// School (5-4) and mirror hall (5-5) rig. Final QA step 4: the school's
    /// mezzanine portal exits drift along X and its canal stepping stones
    /// periodically sink; the mirror hall's two canal platforms are decks
    /// driven from the opposite side's joystick lever (IJoystickRig) instead
    /// of sitting static.
    /// </summary>
    internal sealed class World5Schools : IKitchenDynamicRig, IWorld5Elevation, IJoystickRig
    {
        private const float StoneCycle = 20f;
        private const float StoneWarningAt = 14f;
        private const float StoneHiddenAt = 17f;
        private const float PlatformSpeed = 0.85f;
        private const float PlatformZLimit = 2.60f;

        private readonly Transform _environment;
        private readonly Rect[] _floors;
        private readonly bool _isSchool;
        private readonly World3CastleRig[] _portals;
        private readonly KitchenCourseSpec[] _portalSpecs;
        private readonly Vector3[] _portalPoints;
        private readonly World5SchoolDecor _decor;
        private readonly World3WaterRig.Deck[] _platforms;
        private readonly Vector2[] _platformPos;
        private float _runtime;
        private bool _stonesHidden;

        private World5Schools(KitchenMatchDirector match, Transform env, Light keyLight, Light fillLight)
        {
            _environment = env;
            KitchenCourseSpec course = match.Course;
            _isSchool = course.courseId == World5SchoolCourses.SchoolId;
            _floors = World5SchoolCourses.Floors(course.courseId);
            _portalPoints = World5SchoolCourses.Portals(course.courseId);

            if (!_isSchool && _floors != null && _floors.Length >= 4)
            {
                _platforms = new World3WaterRig.Deck[2];
                _platformPos = new Vector2[2];
                for (int i = 0; i < 2; i++)
                {
                    Rect rect = _floors[i + 2];
                    _platforms[i] = new World3WaterRig.Deck(env, i == 0 ? "Mirror platform west" : "Mirror platform east",
                        rect.center, new Vector2(rect.width * 0.5f, rect.height * 0.5f));
                    _platformPos[i] = rect.center;
                }
            }

            _decor = env.gameObject.AddComponent<World5SchoolDecor>();
            _decor.Build(_isSchool, _floors, _portalPoints, keyLight, fillLight,
                _platforms != null ? new[] { _platforms[0].Pivot, _platforms[1].Pivot } : null);

            _portals = new World3CastleRig[_portalPoints.Length / 2];
            _portalSpecs = new KitchenCourseSpec[_portals.Length];
            for (int pair = 0; pair < _portals.Length; pair++)
            {
                var portalCourse = new KitchenCourseSpec
                {
                    halfX = course.halfX,
                    halfZ = course.halfZ,
                    world3Castle = new World3CastleSpec { portals = new[] { _portalPoints[pair * 2], _portalPoints[pair * 2 + 1] } }
                };
                _portalSpecs[pair] = portalCourse;
                _portals[pair] = new World3CastleRig(portalCourse, env, Array.Empty<KitchenStation>());
            }
        }

        public static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform env, Oc2AssetCatalog catalog,
            Light keyLight, Light fillLight) => new World5Schools(match, env, keyLight, fillLight);

        // Each lever drives the platform on the far side of the canal: the
        // west lever moves the east platform and vice versa, so the chef who
        // needs the crossing depends on their partner working the lever.
        public void DriveJoystick(ChefController chef, KitchenStation station, Vector2 input, float dt)
        {
            if (_platforms == null || chef == null || station == null || station.Spec == null
                || station.Spec.kind != StationKind.Joystick) return;
            int deckIndex = station.Spec.stationId != null
                && station.Spec.stationId.StartsWith("west_", StringComparison.Ordinal) ? 1 : 0;
            float clampedY = Mathf.Clamp(input.y, -1f, 1f);
            float clampedDt = Mathf.Clamp(dt, 0f, 0.1f);
            _platformPos[deckIndex].y = Mathf.Clamp(
                _platformPos[deckIndex].y + clampedY * PlatformSpeed * clampedDt, -PlatformZLimit, PlatformZLimit);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _runtime += dt;
            StepPortalExits();
            StepSteppingStones(chefs);
            StepPlatforms(chefs);
            foreach (var portal in _portals) portal.Step(dt, chefs);
            _decor.StepMirrors(_runtime);
        }

        private void StepPortalExits()
        {
            if (!_isSchool) return;
            // Both mezzanine exits drift along X on an 8-second sway; the
            // ground entries stay fixed. The castle rig reads the spec points
            // every step, so writing the drifted points is the whole mechanism.
            float sway = Mathf.Sin(_runtime * (Mathf.PI * 2f / 8f)) * 1.0f;
            for (int pair = 0; pair < _portalSpecs.Length; pair++)
            {
                Vector3 home = _portalPoints[pair * 2 + 1];
                float phase = pair == 0 ? sway : -sway;
                var drifted = new Vector3(home.x + phase, home.y, home.z);
                _portalSpecs[pair].world3Castle.portals[1] = drifted;
                _decor.SetPortalMarkerPosition(pair * 2 + 1, drifted);
            }
        }

        private void StepSteppingStones(IList<ChefController> chefs)
        {
            if (!_isSchool) return;
            if (_floors == null || _floors.Length < 4) return;
            float phase = Mathf.Repeat(_runtime, StoneCycle);
            bool hidden = phase >= StoneHiddenAt;
            _decor.SetSteppingStones(!hidden, phase >= StoneWarningAt && !hidden, _runtime);
            if (hidden == _stonesHidden) return;
            _stonesHidden = hidden;
            if (!hidden) return;
            // The stones just sank: any chef caught on them is set down on the
            // nearest bank instead of standing on water. (Checked against the
            // raw stone rects — FindFloor already excludes the sunken stones.)
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                var point = new Vector2(position.x, position.z);
                bool onStones = (_floors[2].Contains(point) || _floors[3].Contains(point))
                    && !_floors[0].Contains(point) && !_floors[1].Contains(point);
                if (!onStones) continue;
                chef.transform.position = NearestBankPosition(position);
            }
        }

        private void StepPlatforms(IList<ChefController> chefs)
        {
            if (_platforms == null) return;
            for (int i = 0; i < _platforms.Length; i++)
                _platforms[i].MoveTo(_platformPos[i]);
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                foreach (var deck in _platforms)
                {
                    if (!deck.ContainedBeforeStep(position)) continue;
                    if (FindFloor(position) is 0 or 1) continue; // standing on a fixed bank, not the deck
                    Vector3 carried = position + new Vector3(deck.StepDelta.x, 0f, deck.StepDelta.y);
                    chef.transform.position = IsWalkable(carried) ? carried : deck.Inset(carried, 0.28f);
                    break;
                }
            }
        }

        private Vector3 NearestBankPosition(Vector3 position)
        {
            Vector3 best = position;
            float bestDistance = float.PositiveInfinity;
            for (int i = 0; i < 2; i++)
            {
                Rect bank = _floors[i];
                var candidate = new Vector3(
                    Mathf.Clamp(position.x, bank.xMin + 0.28f, bank.xMax - 0.28f),
                    FloorHeight(i),
                    Mathf.Clamp(position.z, bank.yMin + 0.28f, bank.yMax - 0.28f));
                float distance = (candidate - position).sqrMagnitude;
                if (distance >= bestDistance) continue;
                bestDistance = distance;
                best = candidate;
            }
            return best;
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            int currentFloor = FindFloor(prevPos);
            if (currentFloor < 0) currentFloor = NearestFloor(prevPos);
            int nextFloor = FindFloor(nextPos);
            if (nextFloor >= 0 && nextFloor != currentFloor)
            {
                // Stepping stones (5-4) and floating platforms (5-5) overlap the
                // floors they bridge, so a step that lands on the neighbouring
                // area is a crossing, not a fall: allow it at its own height.
                return new Vector3(nextPos.x, FloorHeight(nextFloor), nextPos.z);
            }
            Rect bounds = FloorRect(currentFloor);
            return new Vector3(
                Mathf.Clamp(nextPos.x, bounds.xMin + chefRadius, bounds.xMax - chefRadius),
                FloorHeight(currentFloor),
                Mathf.Clamp(nextPos.z, bounds.yMin + chefRadius, bounds.yMax - chefRadius));
        }

        public bool IsWalkable(Vector3 worldPos) => FindFloor(worldPos) >= 0;

        public Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? _environment : null;

        public float HeightAt(Vector3 position)
        {
            int floor = FindFloor(position);
            return floor >= 0 ? FloorHeight(floor) : 0f;
        }

        private float FloorHeight(int floor) => _isSchool && floor == 1 ? World5SchoolCourses.MezzanineHeight : 0f;

        private Rect FloorRect(int floor)
        {
            if (_platforms != null && floor >= 2 && floor - 2 < _platforms.Length)
            {
                var deck = _platforms[floor - 2];
                Vector3 center = deck.Pivot.position;
                return Rect.MinMaxRect(center.x - deck.HalfSize.x, center.z - deck.HalfSize.y,
                    center.x + deck.HalfSize.x, center.z + deck.HalfSize.y);
            }
            return _floors[floor];
        }

        private int FindFloor(Vector3 position)
        {
            Vector2 point = new Vector2(position.x, position.z);
            for (int i = 0; i < _floors.Length; i++)
            {
                if (_isSchool && _stonesHidden && i >= 2) continue;
                if (FloorRect(i).Contains(point)) return i;
            }
            return -1;
        }

        private int NearestFloor(Vector3 position)
        {
            float bestDistance = float.PositiveInfinity;
            int nearest = 0;
            for (int i = 0; i < _floors.Length; i++)
            {
                Rect floor = FloorRect(i);
                float dx = position.x - Mathf.Clamp(position.x, floor.xMin, floor.xMax);
                float dz = position.z - Mathf.Clamp(position.z, floor.yMin, floor.yMax);
                float distance = dx * dx + dz * dz;
                if (distance >= bestDistance) continue;
                bestDistance = distance;
                nearest = i;
            }
            return nearest;
        }
    }
}
