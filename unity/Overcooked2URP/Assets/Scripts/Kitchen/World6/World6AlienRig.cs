using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// World 6 alien-lab rig (6-2 tidal causeways, 6-3 ring belt, 6-5 freight
    /// loop). Final QA step 4: causeways now sink on schedule even with a chef
    /// aboard (the chef falls and loses what they carry), the 6-3 ring belt
    /// loop is restored with auto supply / direction button / end-of-line
    /// disposal, and the 6-5 freight belt becomes two counter-rotating lanes
    /// with periodic annex flooding.
    /// </summary>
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

        // 6-3 ring belt state.
        private sealed class RingCargo
        {
            public float S;
            public int Laps;
        }
        private readonly Dictionary<KitchenFloorItem, RingCargo> _ringCargo = new Dictionary<KitchenFloorItem, RingCargo>();
        private KitchenStation _ringButton;
        private float _ringDirection = 1f;
        private float _nextSupply;
        private int _supplyCursor;
        private static readonly string[] RingSupply = { "flour", "egg", "chocolate", "honey", "carrot" };
        private const float RingSpeed = 0.9f;
        private const float RingPerimeter = 16.68f;

        // 6-5 annex flood state.
        private static readonly Rect[] FloodZones =
        {
            Rect.MinMaxRect(-3.82f, 1.15f, -2.45f, 2.00f),
            Rect.MinMaxRect(-2.16f, -2.00f, -1.20f, -1.15f)
        };
        private Transform[] _floodDecks;
        private readonly float[] _floodRaised = { 1f, 1f };
        private bool _floodWarned;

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
                // Sized from the built decks so the state array always matches the loops over it.
                _bridgeRaised = new float[_bridgeDecks.Length];
                for (int i = 0; i < _bridgeDecks.Length; i++) MoveBridgeVisual(i);
            }
            else if (stage == 3)
            {
                _load = World4RigUtil.Find(match.Stations, World6Alien.RingLoad);
                _ringButton = World4RigUtil.Find(match.Stations, World6Alien.RingButton);
                if (_ringButton != null)
                {
                    _ringButton.InteractHook = _ =>
                    {
                        _ringDirection *= -1f;
                        _match.hudView?.ShowBanner(_ringDirection > 0f ? Oc2Loc.T("벨트 방향: 정방향") : Oc2Loc.T("벨트 방향: 역방향"),
                            Oc2Palette.HudPanelNavy, 1.6f);
                        Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.8f);
                    };
                }
            }
            else if (stage == 5)
            {
                _load = World4RigUtil.Find(match.Stations, World6Alien.FreightLoad);
                _unload = World4RigUtil.Find(match.Stations, World6Alien.FreightUnload);
                _floodDecks = _art.BuildCauseways(FloodZones);
            }
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_art == null) return;
            _elapsed += dt;
            _art.Step(_elapsed);
            if (_stage == 2) StepCauseways(dt, chefs);
            else if (_stage == 3) StepRingBelt(dt);
            else if (_stage == 5)
            {
                StepFreight(dt);
                StepFloods(dt, chefs);
            }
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
                _match.hudView?.ShowBanner(exposed ? Oc2Loc.T("수위 하강 — 징검다리 노출") : Oc2Loc.T("수위 상승 — 징검다리 침수"),
                    Oc2Palette.StatusEmerald, 1.5f);
            }

            for (int i = 0; i < _bridgeDecks.Length; i++)
            {
                // Step 4: the tide no longer waits for a chef standing on the
                // causeway — it sinks on schedule and the chef falls.
                float previousRaised = _bridgeRaised[i];
                _bridgeRaised[i] = Mathf.MoveTowards(previousRaised, exposed ? 1f : 0f, dt / 1.15f);
                if (previousRaised >= 0.97f && _bridgeRaised[i] < 0.97f)
                    EvacuateLooseItems(_movableFloors[i]);
                if (_bridgeRaised[i] <= 0.35f && previousRaised > 0.35f)
                    DropChefsOnBridge(_movableFloors[i], chefs);
                MoveBridgeVisual(i);
            }
        }

        private void DropChefsOnBridge(Rect bridge, IList<ChefController> chefs)
        {
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                var point = Flatten(chef.transform.position);
                if (!bridge.Contains(point)) continue;
                if (OnAny(_floors, point)) continue;
                chef.DropHeldItemIntoVoid();
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.WashBubbles,
                    chef.transform.position + Vector3.up * 0.12f, Oc2Palette.StylizedWaterShallow);
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.5f);
                chef.transform.position = World4RigUtil.NearestWalkable(chef.transform.position, (x, z) =>
                    IsWalkable(new Vector3(x, 0f, z)), 3.15f);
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

        // ---- 6-3 ring belt ----
        // The loop is the rectangle through (±RingX, ±RingZ); s is the arc
        // length from the load point (-RingX, +RingZ), running clockwise seen
        // from above at direction +1. Items ride two full laps at most — when
        // an item comes back to the supply point for the second time without
        // being taken, it is disposed of there (end-of-line disposal).

        private static Vector3 RingPoint(float s)
        {
            s = Mathf.Repeat(s, RingPerimeter);
            float rx = World6Alien.RingX, rz = World6Alien.RingZ;
            if (s < 5.10f) return new Vector3(-rx + s, 0f, rz);
            if (s < 8.34f) return new Vector3(rx, 0f, rz - (s - 5.10f));
            if (s < 13.44f) return new Vector3(rx - (s - 8.34f), 0f, -rz);
            return new Vector3(-rx, 0f, -rz + (s - 13.44f));
        }

        private static float NearestRingS(Vector3 position)
        {
            float best = 0f;
            float bestDistance = float.MaxValue;
            for (float s = 0f; s < RingPerimeter; s += 0.17f)
            {
                Vector3 point = RingPoint(s);
                float d = (point - position).sqrMagnitude;
                if (d >= bestDistance) continue;
                bestDistance = d;
                best = s;
            }
            return best;
        }

        private void StepRingBelt(float dt)
        {
            // Release whatever a chef loaded onto the ring_load counter.
            if (_load != null && _load.Item is { kind: HeldItemKind.Ingredient } cargo && _elapsed >= _nextCargo)
            {
                Vector3 entry = RingPoint(0f);
                bool clear = true;
                foreach (var item in _match.FloorItems)
                    if (item != null && (item.transform.position - entry).sqrMagnitude < 0.20f) { clear = false; break; }
                if (clear)
                {
                    var view = _load.TakeItemView();
                    if (view != null) Destroy(view.gameObject);
                    var floor = _match.SpawnFloorItem(cargo, entry);
                    if (floor != null) _ringCargo[floor] = new RingCargo { S = 0f, Laps = 0 };
                    _nextCargo = _elapsed + 0.28f;
                }
            }

            // Auto supply: a fresh raw ingredient joins the loop at the supply
            // point every few seconds while the entry stretch is clear.
            if (_elapsed >= _nextSupply)
            {
                _nextSupply = _elapsed + 7f;
                Vector3 entry = RingPoint(0f);
                bool clear = true;
                foreach (var item in _match.FloorItems)
                    if (item != null && (item.transform.position - entry).sqrMagnitude < 0.45f) { clear = false; break; }
                if (clear)
                {
                    string ingredient = RingSupply[_supplyCursor++ % RingSupply.Length];
                    var floor = _match.SpawnFloorItem(
                        KitchenItemData.CreateIngredient(ingredient, Oc2RecipeEngine.DefaultCrateState(ingredient)), entry);
                    if (floor != null) _ringCargo[floor] = new RingCargo { S = 0f, Laps = 0 };
                }
            }

            // Adopt anything resting on the belt path, then advance the loop.
            // (Reused collections: these lists were allocated every frame.)
            var dead = _ringDead;
            dead.Clear();
            _ringLive.Clear();
            foreach (var item in _match.FloorItems)
            {
                if (item == null) continue;
                _ringLive.Add(item);
                if (!_ringCargo.TryGetValue(item, out var cargoState))
                {
                    float s = NearestRingS(item.transform.position);
                    if ((RingPoint(s) - item.transform.position).sqrMagnitude > 0.15f) continue;
                    cargoState = new RingCargo { S = s, Laps = 0 };
                    _ringCargo[item] = cargoState;
                }
                float before = cargoState.S;
                cargoState.S += _ringDirection * RingSpeed * dt;
                // Count a pass only when the unwrapped arc length really crosses
                // the supply point. The old wrapped comparison counted a lap on
                // the very first reversed step from S = 0, so cargo spawned while
                // the belt ran backwards was disposed after one lap, not two.
                float lapBefore = before / RingPerimeter, lapAfter = cargoState.S / RingPerimeter;
                if ((lapAfter > lapBefore && Mathf.Floor(lapAfter) > Mathf.Floor(lapBefore))
                    || (lapAfter < lapBefore && Mathf.Ceil(lapAfter) < Mathf.Ceil(lapBefore)))
                {
                    cargoState.Laps++;
                }
                if (cargoState.Laps >= 2)
                {
                    dead.Add(item);
                    continue;
                }
                Vector3 point = RingPoint(cargoState.S);
                item.transform.position = new Vector3(point.x, item.transform.position.y, point.z);
            }
            foreach (var item in dead)
            {
                _ringCargo.Remove(item);
                var view = item.TakeViewAndDestroy();
                if (view != null) Destroy(view.gameObject);
                Oc2AudioDirector.Instance.PlaySfx("trash_food_01", 0.5f);
            }
            // Forget items that were picked up or destroyed elsewhere.
            var stale = _ringStale;
            stale.Clear();
            foreach (var entry in _ringCargo)
                if (entry.Key == null || !_ringLive.Contains(entry.Key)) stale.Add(entry.Key);
            foreach (var item in stale) _ringCargo.Remove(item);
        }

        private readonly List<KitchenFloorItem> _ringDead = new List<KitchenFloorItem>();
        private readonly List<KitchenFloorItem> _ringStale = new List<KitchenFloorItem>();
        private readonly HashSet<KitchenFloorItem> _ringLive = new HashSet<KitchenFloorItem>();

        // ---- 6-5 freight loop + annex floods ----

        private void StepFreight(float dt)
        {
            // Release from the load counter onto the north (eastbound) lane.
            // Lane movement itself is the FloorBeltSpec drift on floor items.
            if (_load != null && _load.Item is { kind: HeldItemKind.Ingredient } cargo && _elapsed >= _nextCargo)
            {
                Vector3 entry = new Vector3(World6Alien.FreightStart, 0f, World6Alien.FreightLaneZ);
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
                // Only items actually at a lane end: the old test covered the
                // whole quadrant, so ingredients thrown or dropped near the end
                // crates were trashed or teleported onto the return lane.
                const float LaneHalf = 0.30f;
                bool northEnd = Mathf.Abs(position.z - World6Alien.FreightLaneZ) <= LaneHalf
                    && position.x >= World6Alien.FreightEnd - 0.06f && position.x <= World6Alien.FreightEnd + 0.60f;
                bool southEnd = Mathf.Abs(position.z + World6Alien.FreightLaneZ) <= LaneHalf
                    && position.x <= World6Alien.FreightStart + 0.06f && position.x >= World6Alien.FreightStart - 0.60f;
                if (northEnd)
                {
                    // East end of the loop: hand over to the receiving counter,
                    // or loop back onto the westbound lane when it is occupied.
                    if (_unload != null && _unload.Item == null)
                        _unload.PlaceItemView(item.TakeViewAndDestroy());
                    else
                        item.transform.position = new Vector3(World6Alien.FreightEnd - 0.10f, position.y, -World6Alien.FreightLaneZ);
                }
                else if (southEnd)
                {
                    // West end of the return lane: unclaimed cargo is disposed.
                    var view = item.TakeViewAndDestroy();
                    if (view != null) Destroy(view.gameObject);
                    Oc2AudioDirector.Instance.PlaySfx("trash_food_01", 0.5f);
                }
            }
        }

        private void StepFloods(float dt, IList<ChefController> chefs)
        {
            // One 44s cycle: dry, a banner warning, the annex corners sink for
            // a few seconds, then the water recedes.
            float phase = Mathf.Repeat(_elapsed, 44f);
            if (!_floodWarned && phase >= 27f && phase < 30f)
            {
                _floodWarned = true;
                _match.hudView?.ShowBanner(Oc2Loc.T("별관 침수 주의"), Oc2Palette.StatusAmber, 2.5f);
                Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
            }
            if (phase < 27f) _floodWarned = false;
            float target = phase >= 30f && phase < 40f ? 0f : 1f;
            for (int i = 0; i < _floodDecks.Length; i++)
            {
                _floodRaised[i] = Mathf.MoveTowards(_floodRaised[i], target, dt / 3f);
                float height = Mathf.SmoothStep(-0.83f, 0f, _floodRaised[i]);
                _floodDecks[i].localPosition = Vector3.up * height;
                if (_floodRaised[i] > 0.5f) continue;
                // Chefs caught in the flooding corner wade out to dry floor.
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    if (!FloodZones[i].Contains(Flatten(chef.transform.position))) continue;
                    chef.transform.position = World4RigUtil.NearestWalkable(chef.transform.position, (x, z) =>
                        IsWalkable(new Vector3(x, 0f, z)), 3.15f);
                }
            }
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            var point = Flatten(worldPos);
            if (_stage == 5)
            {
                for (int i = 0; i < FloodZones.Length; i++)
                    if (_floodRaised[i] < 0.97f && FloodZones[i].Contains(point)) return false;
            }
            if (OnAny(_floors, point)) return true;
            for (int i = 0; i < _movableFloors.Length; i++)
                if (_bridgeRaised[i] >= 0.97f && _movableFloors[i].Contains(point)) return true;
            return false;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) => IsWalkable(worldPos) ? transform : null;

        // One cached delegate; the radius goes through a field. The local
        // function used to allocate a closure per call and a delegate per sample.
        private float _clampRadius;
        private System.Func<float, float, bool> _fits;

        private bool FitsXZ(float x, float z)
        {
            var point = new Vector3(x, 0f, z);
            float r = _clampRadius;
            return IsWalkable(point)
                && IsWalkable(point + Vector3.right * r)
                && IsWalkable(point - Vector3.right * r)
                && IsWalkable(point + Vector3.forward * r)
                && IsWalkable(point - Vector3.forward * r);
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            _clampRadius = chefRadius;
            var Fits = _fits ??= FitsXZ;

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

        private void OnDestroy()
        {
            if (_ringButton != null) _ringButton.InteractHook = null;
            _art?.Dispose();
        }
    }
}
