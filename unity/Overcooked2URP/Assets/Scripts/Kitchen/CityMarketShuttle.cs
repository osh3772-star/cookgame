using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    [Serializable]
    public sealed class CityShuttleSpec
    {
        public string stationId;
        public float destinationX;
        public float dwellSeconds;
        public float travelSeconds;

        public CityShuttleSpec(string stationId, float destinationX, float dwellSeconds, float travelSeconds)
        {
            this.stationId = stationId;
            this.destinationX = destinationX;
            this.dwellSeconds = dwellSeconds;
            this.travelSeconds = travelSeconds;
        }
    }

    internal sealed class CityMarketShuttle : IKitchenDynamicRig
    {
        private readonly KitchenCourseSpec _course;
        private readonly Transform _station;
        private readonly Vector3 _westDock;
        private readonly CityShuttleSpec _route;
        private float _elapsed;

        public CityMarketShuttle(KitchenCourseSpec course, KitchenStation station)
        {
            _course = course;
            _station = station?.transform;
            _westDock = station != null ? station.transform.position : Vector3.zero;
            _route = course?.cityShuttle;
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_route == null || _station == null) return;
            float legSeconds = _route.dwellSeconds + _route.travelSeconds;
            if (legSeconds <= 0f) return;
            _elapsed = Mathf.Repeat(_elapsed + dt, 2f * legSeconds);
            bool headingWest = _elapsed >= legSeconds;
            float legTime = headingWest ? _elapsed - legSeconds : _elapsed;
            float progress = _route.travelSeconds <= 0f
                ? (legTime > _route.dwellSeconds ? 1f : 0f)
                : Mathf.Clamp01((legTime - _route.dwellSeconds) / _route.travelSeconds);
            float fraction = Mathf.SmoothStep(0f, 1f, progress);
            var position = _westDock;
            position.x = Mathf.Lerp(_westDock.x, _route.destinationX, headingWest ? 1f - fraction : fraction);
            _station.position = position;
        }

        public Vector3 ClampPosition(Vector3 previousPosition, Vector3 nextPosition, float chefRadius) => nextPosition;

        public bool IsWalkable(Vector3 position) =>
            Mathf.Abs(position.x) <= _course.halfX - 0.15f && Mathf.Abs(position.z) <= _course.halfZ - 0.15f;

        public Transform GetSurfaceParent(Vector3 position) => null;
    }
}
