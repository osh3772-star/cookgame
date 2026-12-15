using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    [Serializable]
    public sealed class World3CastleSpec
    {
        public Vector3[] portals;
        public string[] slidingStations;
        public Vector3 slideOffset;
        /// <summary>When non-zero, slider cycles alternate between slideOffset (even
        /// cycles) and this offset (odd cycles) — the split direction swaps.</summary>
        public Vector3 slideOffsetAlternate;
        /// <summary>3-2: walkableAreas[3] (east) and [4] (west) are stair bridges of
        /// which only one links the cook island at a time.</summary>
        public bool switchingBridges;
        public float bridgeSwitchSeconds;
        public string[] hatchStations;
        public Rect[] walkableAreas;
        public Rect[] obstacles;

        /// <summary>Active bridge area index at <paramref name="elapsed"/>: west (4) on
        /// even half periods, east (3) on odd ones. Matches the captures: west link at
        /// the start, east link at ~112 s with a 30 s half period.</summary>
        public static int ActiveBridgeIndex(float elapsed, float switchSeconds)
        {
            float period = switchSeconds > 0f ? switchSeconds : 30f;
            return Mathf.FloorToInt(Mathf.Max(0f, elapsed) / period) % 2 == 0 ? 4 : 3;
        }
    }

    internal sealed class World3CastleRig : IKitchenDynamicRig
    {
        private const float PortalRadius = 0.50f;
        private const float HatchCycle = 2.7f;
        private readonly KitchenCourseSpec _course;
        private readonly World3CastleSpec _spec;
        private readonly Transform _surface;
        private readonly IList<KitchenStation> _stations;
        private readonly List<KitchenStation> _sliders = new List<KitchenStation>();
        private readonly List<KitchenStation> _hatches = new List<KitchenStation>();
        private readonly HashSet<ChefController> _portalLatched = new HashSet<ChefController>();
        private float _elapsed;
        private float _hatchRemaining;
        private Vector3 _slidePosition;
        private int _activeBridge = -1;
        private Transform _bridgeEastVisual;
        private Transform _bridgeWestVisual;
        private bool _bridgeVisualsSought;

        public World3CastleRig(KitchenCourseSpec course, Transform surface, IList<KitchenStation> stations)
        {
            if (course?.world3Castle == null) throw new ArgumentNullException(nameof(course));
            if (stations == null) throw new ArgumentNullException(nameof(stations));
            _course = course;
            _spec = course.world3Castle;
            _surface = surface;
            _stations = stations;
            foreach (var station in stations)
            {
                if (_spec.slidingStations != null && Array.IndexOf(_spec.slidingStations, station.Spec.stationId) >= 0)
                    _sliders.Add(station);
                if (_spec.hatchStations != null && Array.IndexOf(_spec.hatchStations, station.Spec.stationId) >= 0)
                    _hatches.Add(station);
            }
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            StepSliders(chefs);
            StepBridges(chefs);
            if (chefs != null)
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    StepPortal(chef);
                }
            if (_hatchRemaining <= 0f) return;

            _hatchRemaining = Mathf.Max(0f, _hatchRemaining - dt);
            float height = -0.8f * Mathf.SmoothStep(0f, 1f,
                Mathf.Min(HatchCycle - _hatchRemaining, _hatchRemaining) / 0.65f);
            foreach (var hatch in _hatches)
                hatch.transform.position = hatch.Spec.position + Vector3.up * height;
        }

        public bool IsServingStationReady(KitchenStation station)
        {
            return _hatchRemaining <= 0f || !_hatches.Contains(station);
        }

        public void OnServedAt(Vector3 position)
        {
            foreach (var hatch in _hatches)
            {
                if ((hatch.transform.position - position).sqrMagnitude > 0.01f) continue;
                _hatchRemaining = HatchCycle;
                return;
            }
        }

        private void StepPortal(ChefController chef)
        {
            if (_spec.portals == null || _spec.portals.Length < 2 || _spec.portals.Length % 2 != 0) return;
            Vector3 position = chef.transform.position;
            int entry = -1;
            for (int i = 0; i < _spec.portals.Length; i++)
            {
                if ((position - _spec.portals[i]).sqrMagnitude <= PortalRadius * PortalRadius) entry = i;
            }
            if (entry < 0)
            {
                // The chef must clear the arrival portal before it can send them back.
                _portalLatched.Remove(chef);
                return;
            }
            if (!_portalLatched.Add(chef)) return;

            // Portals pair up adjacently: (0,1), (2,3), ... — entry^1 is the pair mate.
            chef.transform.position = _spec.portals[entry ^ 1];
            var vfx = Oc2VfxDirector.Instance;
            vfx?.SpawnBurst(Oc2VfxKind.DeliveryBurst, position + Vector3.up * 0.4f, Oc2Palette.Chef1RingCyan);
            vfx?.SpawnBurst(Oc2VfxKind.DeliveryBurst, chef.transform.position + Vector3.up * 0.4f, Oc2Palette.AccentGold);
        }

        private void StepSliders(IList<ChefController> chefs)
        {
            if (_sliders.Count == 0) return;
            float phase = _elapsed % 40f;
            const float travelSeconds = 3f;
            float fraction = phase < 20f
                ? Mathf.SmoothStep(0f, 1f, (phase - 12f) / travelSeconds)
                : Mathf.SmoothStep(1f, 0f, (phase - 32f) / travelSeconds);
            Vector3 activeOffset = _spec.slideOffset;
            if (_spec.slideOffsetAlternate.sqrMagnitude > 0f &&
                Mathf.FloorToInt(_elapsed / 40f) % 2 == 1)
                activeOffset = _spec.slideOffsetAlternate;
            Vector3 offset = activeOffset * fraction;
            Vector3 delta = offset - _slidePosition;
            if (delta.sqrMagnitude < 0.00000001f) return;

            foreach (var station in _sliders) station.transform.position = station.Spec.position + offset;
            _slidePosition = offset;
            float buffer = _course.gridStep * 0.44f + 0.29f;
            foreach (var chef in chefs)
            {
                Vector3 position = chef.transform.position;
                foreach (var station in _sliders)
                {
                    Vector3 difference = position - station.transform.position;
                    if (Mathf.Abs(difference.x) >= buffer || Mathf.Abs(difference.z) >= buffer) continue;

                    // Escape to the nearer aisle, perpendicular to the direction of travel.
                    Vector3 escape = Vector3.Cross(Vector3.up, delta).normalized;
                    if (Vector3.Dot(escape, difference) < 0f) escape = -escape;
                    Vector3 center = station.transform.position;
                    Vector3 candidate = position + escape * (buffer - Vector3.Dot(difference, escape) + 0.02f);
                    if (IsClear(candidate, buffer)) chef.transform.position = candidate;
                    else
                    {
                        candidate = center - escape * (buffer + 0.02f);
                        if (IsClear(candidate, buffer)) chef.transform.position = candidate;
                    }
                    break;
                }
            }
        }

        /// <summary>
        /// 3-2 stair switching: when the active bridge flips, chefs caught on the
        /// closing bridge are set down on the nearer island end, and the bridge
        /// visuals built by the environment (SwitchBridgeEast / SwitchBridgeWest
        /// groups under the shared surface root) follow the active side.
        /// </summary>
        private void StepBridges(IList<ChefController> chefs)
        {
            if (_spec == null || !_spec.switchingBridges || _spec.walkableAreas == null ||
                _spec.walkableAreas.Length < 5)
                return;
            int active = World3CastleSpec.ActiveBridgeIndex(_elapsed, _spec.bridgeSwitchSeconds);
            if (_activeBridge == active) return;
            bool firstSync = _activeBridge < 0;
            _activeBridge = active;
            UpdateBridgeVisuals(active);
            if (firstSync || chefs == null) return;

            Rect closed = _spec.walkableAreas[active == 3 ? 4 : 3];
            float midX = (closed.xMin + closed.xMax) * 0.5f;
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                if (!closed.Contains(new Vector2(p.x, p.z))) continue;
                float targetX = p.x < midX ? closed.xMin - 0.15f : closed.xMax + 0.15f;
                chef.transform.position = new Vector3(targetX, p.y, p.z);
            }
        }

        private void UpdateBridgeVisuals(int active)
        {
            if (!_bridgeVisualsSought)
            {
                _bridgeVisualsSought = true;
                if (_surface != null)
                {
                    _bridgeEastVisual = FindDescendant(_surface, "SwitchBridgeEast");
                    _bridgeWestVisual = FindDescendant(_surface, "SwitchBridgeWest");
                }
            }
            if (_bridgeEastVisual != null) _bridgeEastVisual.gameObject.SetActive(active == 3);
            if (_bridgeWestVisual != null) _bridgeWestVisual.gameObject.SetActive(active == 4);
        }

        private static Transform FindDescendant(Transform root, string name)
        {
            if (root.name == name) return root;
            for (int i = 0; i < root.childCount; i++)
            {
                var found = FindDescendant(root.GetChild(i), name);
                if (found != null) return found;
            }
            return null;
        }

        private bool IsClear(Vector3 position, float buffer)
        {
            if (!IsWalkable(position)) return false;
            foreach (var station in _stations)
            {
                Vector3 offset = position - station.transform.position;
                if (Mathf.Abs(offset.x) < buffer && Mathf.Abs(offset.z) < buffer) return false;
            }
            return true;
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            return IsWalkable(worldPos, 0f);
        }

        private bool IsWalkable(Vector3 worldPos, float radius)
        {
            Vector2 point = new Vector2(worldPos.x, worldPos.z);
            if (Mathf.Abs(point.x) > _course.halfX - radius || Mathf.Abs(point.y) > _course.halfZ - radius) return false;
            if (_spec.obstacles != null)
            {
                foreach (var rect in _spec.obstacles)
                {
                    Vector2 nearest = new Vector2(Mathf.Clamp(point.x, rect.xMin, rect.xMax), Mathf.Clamp(point.y, rect.yMin, rect.yMax));
                    if (rect.Contains(point) || (nearest - point).sqrMagnitude < radius * radius) return false;
                }
            }
            if (_spec.walkableAreas == null || _spec.walkableAreas.Length == 0) return true;
            for (int i = 0; i < _spec.walkableAreas.Length; i++)
            {
                // 3-2: only the active stair bridge is floor; the other is open water.
                if (_spec.switchingBridges && _spec.walkableAreas.Length >= 5 && (i == 3 || i == 4) &&
                    i != World3CastleSpec.ActiveBridgeIndex(_elapsed, _spec.bridgeSwitchSeconds))
                    continue;
                if (_spec.walkableAreas[i].Contains(point)) return true;
            }
            return false;
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (IsWalkable(nextPos, chefRadius)) return nextPos;
            Vector3 xOnly = new Vector3(nextPos.x, prevPos.y, prevPos.z);
            if (IsWalkable(xOnly, chefRadius)) return xOnly;
            Vector3 zOnly = new Vector3(prevPos.x, prevPos.y, nextPos.z);
            return IsWalkable(zOnly, chefRadius) ? zOnly : prevPos;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? _surface : null;
    }
}
