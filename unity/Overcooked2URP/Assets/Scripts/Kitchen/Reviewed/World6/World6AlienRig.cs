using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal sealed class World6AlienRig : MonoBehaviour, IKitchenDynamicRig
    {
        private Rect[] _floors;
        private Rect[] _movableFloors = System.Array.Empty<Rect>();
        private Transform[] _bridgeDecks;
        private float[] _bridgeRaised;
        private KitchenMatchDirector _match;
        private World6AlienArt _art;
        private KitchenStation _load;
        private KitchenStation _unload;
        private int _stage;
        private float _elapsed;
        private float _nextCargo;
        private bool _tideExposed;

        internal void Initialize(int stage, KitchenMatchDirector match, Oc2AssetCatalog catalog, Light key, Light fill, Rect[] floors)
        {
            _stage = stage;
            _match = match;
            _floors = floors;
            _art = new World6AlienArt(transform, catalog, stage);
            _art.Build(floors, key, fill, match.Stations);

            if (stage == 2)
            {
                _movableFloors = World6Alien.Causeways;
                _bridgeDecks = _art.BuildCauseways(_movableFloors);
                // The tide starts high: every causeway begins submerged and surfaces together.
                _bridgeRaised = new[] { 0f, 0f, 0f };
                for (int i = 0; i < _bridgeDecks.Length; i++) MoveBridgeVisual(i);
            }
            else if (stage == 5)
            {
                _load = World4RigUtil.Find(match.Stations, World6Alien.FreightLoad);
                _unload = World4RigUtil.Find(match.Stations, World6Alien.FreightUnload);
            }
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            _art.Step(_elapsed);
            if (_stage == 2) StepCauseways(dt, chefs);
            else if (_stage == 5) StepCargo(dt);
        }

        private void StepCauseways(float dt, IList<ChefController> chefs)
        {
            // Water-level terrain: one tide cycle (32s) submerges every causeway, then the
            // falling water exposes all of them together for the [8s, 24s) window.
            float phase = Mathf.Repeat(_elapsed, 32f);
            bool exposed = phase >= 8f && phase < 24f;
            if (_tideExposed != exposed)
            {
                _tideExposed = exposed;
                _match.hudView?.ShowBanner(exposed ? "수위 하강 — 징검다리 노출" : "수위 상승 — 징검다리 침수",
                    Oc2Palette.StatusEmerald, 1.5f);
            }

            for (int i = 0; i < _bridgeDecks.Length; i++)
            {
                bool requested = exposed;
                // A departing bridge waits for everybody to step onto an adjacent deck.
                bool occupied = _bridgeRaised[i] >= 0.97f && HasChefOnBridge(_movableFloors[i], chefs);
                float target = requested || occupied ? 1f : 0f;
                float previousRaised = _bridgeRaised[i];
                _bridgeRaised[i] = Mathf.MoveTowards(previousRaised, target, dt / 1.15f);
                if (previousRaised >= 0.97f && _bridgeRaised[i] < 0.97f)
                    EvacuateLooseItems(_movableFloors[i]);
                MoveBridgeVisual(i);
            }
        }

        private bool HasChefOnBridge(Rect bridge, IList<ChefController> chefs)
        {
            Rect standing = Rect.MinMaxRect(bridge.xMin - 0.06f, bridge.yMin - 0.06f, bridge.xMax + 0.06f, bridge.yMax + 0.06f);
            foreach (var chef in chefs)
            {
                var point = Flatten(chef.transform.position);
                if (standing.Contains(point) && !OnAny(_floors, point)) return true;
            }
            return false;
        }

        private void EvacuateLooseItems(Rect bridge)
        {
            foreach (var item in _match.FloorItems)
            {
                if (item == null || !bridge.Contains(Flatten(item.transform.position)) || IsWalkable(item.transform.position)) continue;
                var position = item.transform.position;
                item.transform.position = World4RigUtil.NearestWalkable(position, (x, z) =>
                    IsWalkable(new Vector3(x, 0f, z)), 3.15f);
            }
        }

        private void MoveBridgeVisual(int index)
        {
            float height = Mathf.SmoothStep(-0.83f, 0f, _bridgeRaised[index]);
            _bridgeDecks[index].localPosition = Vector3.up * height;
        }

        // Freight conveyor for 6-5 only. 6-3's ring is a plain counter layout: its former
        // belt loop (ring_load release + rectangular cargo path) was removed with the loop.
        private void StepCargo(float dt)
        {
            if (_load != null && _load.Item is { kind: HeldItemKind.Ingredient } cargo && _elapsed >= _nextCargo)
            {
                Vector3 entry = new Vector3(World6Alien.FreightStart, 0f, 0f);
                bool clear = true;
                foreach (var item in _match.FloorItems)
                    if (item != null && (item.transform.position - entry).sqrMagnitude < 0.20f) { clear = false; break; }
                if (clear)
                {
                    var view = _load.TakeItemView();
                    if (view != null) Destroy(view.gameObject);
                    _match.SpawnFloorItem(cargo, entry);
                    _nextCargo = _elapsed + 0.28f;
                }
            }

            for (int i = _match.FloorItems.Count - 1; i >= 0; i--)
            {
                var item = _match.FloorItems[i];
                if (item == null) continue;
                Vector3 position = item.transform.position;
                if (Mathf.Abs(position.z) > World6Alien.ConveyorHalfWidth ||
                    position.x < World6Alien.FreightStart || position.x > World6Alien.FreightEnd) continue;
                position.x = Mathf.Min(position.x + World6Alien.FreightVelocity * dt, World6Alien.FreightEnd);
                item.transform.position = position;
                if (position.x >= World6Alien.FreightEnd && _unload != null && _unload.Item == null)
                    _unload.PlaceItemView(item.TakeViewAndDestroy());
            }
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            var point = Flatten(worldPos);
            if (OnAny(_floors, point)) return true;
            for (int i = 0; i < _movableFloors.Length; i++)
                if (_bridgeRaised[i] >= 0.97f && _movableFloors[i].Contains(point)) return true;
            return false;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? transform : null;

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            bool Fits(float x, float z)
            {
                var point = new Vector3(x, 0f, z);
                return IsWalkable(point)
                    && IsWalkable(point + Vector3.right * chefRadius)
                    && IsWalkable(point - Vector3.right * chefRadius)
                    && IsWalkable(point + Vector3.forward * chefRadius)
                    && IsWalkable(point - Vector3.forward * chefRadius);
            }

            int steps = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(prevPos, nextPos) / 0.22f));
            Vector3 position = prevPos;
            for (int i = 1; i <= steps; i++)
                position = World4RigUtil.SlideClamp(position, Vector3.Lerp(prevPos, nextPos, (float)i / steps), Fits);
            return position;
        }

        private static Vector2 Flatten(Vector3 p) => new Vector2(p.x, p.z);

        private static bool OnAny(Rect[] rects, Vector2 position)
        {
            foreach (var rect in rects)
                if (rect.Contains(position)) return true;
            return false;
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
