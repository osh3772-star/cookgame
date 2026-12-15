using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Ingredient dropped onto a walkable floor/raft/deck surface after a throw.
    /// Automatically rides any moving deck parent and can be picked up by an empty-handed chef.
    /// </summary>
    public sealed class KitchenFloorItem : MonoBehaviour
    {
        public KitchenItemData Data { get; private set; }
        public KitchenItemView View { get; private set; }

        private KitchenMatchDirector _director;

        public void Initialize(KitchenItemData data, KitchenModelFactory factory, Oc2AssetCatalog catalog, KitchenMatchDirector director)
        {
            Data = data;
            _director = director;

            var viewGo = new GameObject($"FloorItemView_{data.ingredientId}");
            viewGo.transform.SetParent(transform, false);
            View = viewGo.AddComponent<KitchenItemView>();
            View.Initialize(data, factory, catalog);
            StartCoroutine(Oc2Ease.PopTransform(viewGo.transform, Vector3.one, 1.24f, 0.16f));
        }

        public KitchenItemView TakeViewAndDestroy()
        {
            var view = View;
            if (view != null)
            {
                view.transform.SetParent(null, false);
                View = null;
            }
            if (_director != null) _director.FloorItems.Remove(this);
            Destroy(gameObject);
            return view;
        }

        // Final QA step 2 (1-4): floor belts carry items resting on them, not
        // just chefs. The chef path already adds EvaluateBeltVelocityAt to the
        // chef velocity; a dropped/thrown ingredient on a belt lane now drifts
        // with the same field and stops where the belt field ends. Courses
        // without floor belts are unaffected (the field evaluates to zero),
        // and items parented to moving decks keep riding their deck because
        // the drift is zero off belt lanes.
        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing) return;
            if (_director.Course == null) return;
            Vector2 belt = Oc2CourseData.EvaluateBeltVelocityAt(
                _director.Course, transform.position.x, transform.position.z);
            if (belt.sqrMagnitude <= 0.0001f) return;

            Vector3 p = transform.position + new Vector3(belt.x, 0f, belt.y) * Time.deltaTime;
            var c = _director.Course;
            p.x = Mathf.Clamp(p.x, -c.halfX + 0.2f, c.halfX - 0.2f);
            p.z = Mathf.Clamp(p.z, -c.halfZ + 0.2f, c.halfZ - 0.2f);
            transform.position = p;
        }
    }

    /// <summary>
    /// Parabolic ingredient projectile launched across water/sky/mine gaps.
    /// Lands into matching empty cookware/counters/plates, empty-handed chefs, walkable floors, or splashes into void.
    /// </summary>
    public sealed class KitchenThrownItem : MonoBehaviour
    {
        private KitchenItemData _data;
        private KitchenModelFactory _factory;
        private Oc2AssetCatalog _catalog;
        private KitchenMatchDirector _director;
        private Vector3 _startPos;
        private Vector3 _targetPos;
        private float _t;
        private bool _resolved;

        private const float FlightDuration = 0.28f;
        private const float ArcPeak = 0.95f;

        public bool IsResolved => _resolved;

        public void Launch(KitchenItemData data, KitchenModelFactory factory, Oc2AssetCatalog catalog, KitchenMatchDirector director, Vector3 startPos, Vector3 targetPos)
        {
            _data = data;
            _factory = factory;
            _catalog = catalog;
            _director = director;
            _startPos = startPos;
            _targetPos = new Vector3(targetPos.x, (director?.SurfaceHeight(targetPos) ?? 0f) + 0.24f, targetPos.z);
            _t = 0f;
            _resolved = false;

            transform.position = _startPos;
            var viewGo = new GameObject($"ThrownView_{data.ingredientId}");
            viewGo.transform.SetParent(transform, false);
            var view = viewGo.AddComponent<KitchenItemView>();
            view.Initialize(data, factory, catalog);

            Oc2VfxDirector.Instance?.AttachLoopEffect(transform, Vector3.zero, Oc2Palette.CloudPuffWhite, 0.12f, 5f, false);
        }

        private void Update()
        {
            if (_resolved || _director == null) return;
            if (_director.State != KitchenMatchState.Playing) return;
            StepFlight(Time.deltaTime);
        }

        public bool StepFlight(float dt)
        {
            if (_resolved) return true;
            _t = Mathf.Min(1f, _t + Mathf.Max(0.001f, dt) / FlightDuration);
            Vector3 p = Vector3.Lerp(_startPos, _targetPos, _t);
            p.y += 4f * ArcPeak * _t * (1f - _t);
            transform.position = p;

            if (_t < 1f) return false;
            ResolveLanding();
            return true;
        }

        private void ResolveLanding()
        {
            if (_resolved) return;
            _resolved = true;
            Vector3 land = new Vector3(_targetPos.x, _director?.SurfaceHeight(_targetPos) ?? 0f, _targetPos.z);

            // Final QA step 4: barrier rigs (6-1 / 8-1 tall belt walls) stop
            // the throw at the wall base on the thrower's side; the catch /
            // station / floor checks below then run against the clamped point.
            if (_director != null && _director.ActiveRig is IThrowBarrierRig barrier)
                land = barrier.ClampThrowLanding(_startPos, land);

            // 1. Caught mid-air by an empty-handed chef near landing point
            if (_director != null && _director.Chefs != null)
            {
                ChefController bestChef = null;
                float bestDist = 0.88f;
                for (int i = 0; i < _director.Chefs.Count; i++)
                {
                    var chef = _director.Chefs[i];
                    if (chef == null || chef.HeldData != null) continue;
                    if (!_director.SameWorkLevel(land, chef.transform.position)) continue;
                    if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanThrowAcross(_startPos, chef.transform.position)) continue;
                    if (_director.ActiveRig is IThrowBarrierRig chefBarrier && !chefBarrier.CanThrowAcross(_startPos, chef.transform.position)) continue;
                    float d = Vector2.Distance(
                        new Vector2(chef.transform.position.x, chef.transform.position.z),
                        new Vector2(land.x, land.z));
                    if (d <= bestDist)
                    {
                        bestDist = d;
                        bestChef = chef;
                    }
                }
                if (bestChef != null)
                {
                    bestChef.CatchThrownData(_data);
                    Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, land + Vector3.up * 0.6f, Oc2Palette.AccentGold);
                    CleanupSelf();
                    return;
                }
            }

            // 2. Lands directly onto a compatible counter, chopping board, plate, pot, pan, or fryer
            if (_director != null && _director.Stations != null)
            {
                KitchenStation bestStation = null;
                float bestDist = 0.82f;
                for (int i = 0; i < _director.Stations.Count; i++)
                {
                    var st = _director.Stations[i];
                    if (st == null) continue;
                    if (!_director.SameWorkLevel(land, st.transform.position)) continue;
                    if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanThrowAcross(_startPos, st.transform.position)) continue;
                    if (_director.ActiveRig is IThrowBarrierRig stationBarrier && !stationBarrier.CanThrowAcross(_startPos, st.transform.position)) continue;
                    float d = Vector2.Distance(
                        new Vector2(st.transform.position.x, st.transform.position.z),
                        new Vector2(land.x, land.z));
                    if (d <= bestDist)
                    {
                        bestDist = d;
                        bestStation = st;
                    }
                }
                if (bestStation != null && bestStation.TryAcceptThrownIngredient(_data))
                {
                    Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, bestStation.transform.position + Vector3.up * 0.85f, Oc2Palette.AccentGold);
                    CleanupSelf();
                    return;
                }
            }

            // 3. Lands safely onto walkable deck/floor/raft
            if (_director != null && _director.IsPositionWalkable(land))
            {
                _director.SpawnFloorItem(_data, land);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, land + Vector3.up * 0.1f, Oc2Palette.CloudPuffWhite);
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlayItemPlacement(_data, 0.6f);
                CleanupSelf();
                return;
            }

            // 4. Missed into water / sky / chasm void -> splash puff & clean despawn
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.WashBubbles, land + Vector3.up * 0.12f, Oc2Palette.StylizedWaterShallow);
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.45f);
            CleanupSelf();
        }

        private void CleanupSelf()
        {
            if (_director != null) _director.ThrownItems.Remove(this);
            Destroy(gameObject);
        }

        private void OnDestroy()
        {
            if (_director != null) _director.ThrownItems.Remove(this);
        }

        internal void RemapFlight(System.Func<Vector3, Vector3> remap)
        {
            if (_resolved) return;
            _startPos = remap(_startPos);
            _targetPos = remap(_targetPos);
            var position = Vector3.Lerp(_startPos, _targetPos, _t);
            position.y += 4f * ArcPeak * _t * (1f - _t);
            transform.position = position;
        }
    }
}
