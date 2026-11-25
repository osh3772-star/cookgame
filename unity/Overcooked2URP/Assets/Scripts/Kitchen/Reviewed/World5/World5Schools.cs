using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal sealed class World5Schools : IKitchenDynamicRig, IWorld5Elevation
    {
        private readonly Transform _environment;
        private readonly Rect[] _floors;
        private readonly bool _isSchool;
        private readonly World3CastleRig[] _portals;
        private readonly World5SchoolDecor _decor;
        private float _runtime;

        private World5Schools(KitchenMatchDirector match, Transform env, Light keyLight, Light fillLight)
        {
            _environment = env;
            KitchenCourseSpec course = match.Course;
            _isSchool = course.courseId == World5SchoolCourses.SchoolId;
            _floors = World5SchoolCourses.Floors(course.courseId);
            Vector3[] points = World5SchoolCourses.Portals(course.courseId);
            _decor = env.gameObject.AddComponent<World5SchoolDecor>();
            _decor.Build(_isSchool, _floors, points, keyLight, fillLight);

            _portals = new World3CastleRig[points.Length / 2];
            for (int pair = 0; pair < _portals.Length; pair++)
            {
                var portalCourse = new KitchenCourseSpec
                {
                    halfX = course.halfX,
                    halfZ = course.halfZ,
                    world3Castle = new World3CastleSpec { portals = new[] { points[pair * 2], points[pair * 2 + 1] } }
                };
                _portals[pair] = new World3CastleRig(portalCourse, env, Array.Empty<KitchenStation>());
            }
        }

        public static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform env, Oc2AssetCatalog catalog,
            Light keyLight, Light fillLight) => new World5Schools(match, env, keyLight, fillLight);

        public void Step(float dt, IList<ChefController> chefs)
        {
            foreach (var portal in _portals) portal.Step(dt, chefs);
            _runtime += dt;
            _decor.StepMirrors(_runtime);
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
            Rect bounds = _floors[currentFloor];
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

        private int FindFloor(Vector3 position)
        {
            Vector2 point = new Vector2(position.x, position.z);
            for (int i = 0; i < _floors.Length; i++)
            {
                if (_floors[i].Contains(point)) return i;
            }
            return -1;
        }

        private int NearestFloor(Vector3 position)
        {
            float bestDistance = float.PositiveInfinity;
            int nearest = 0;
            for (int i = 0; i < _floors.Length; i++)
            {
                Rect floor = _floors[i];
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
