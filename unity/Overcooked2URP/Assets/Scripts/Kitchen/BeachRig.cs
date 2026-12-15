using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Beach course rig (final QA step 6): attaches the blender / barbecue
    /// process ticks to their stations and runs the per-course gimmicks that
    /// existing shared components cover -
    ///   beach-09: boardwalk pedestrian parade (step 2's PedestrianWalker),
    ///   beach-07: ring conveyor that reverses direction on a cycle,
    ///   beach-13: two-way centre belt that flips on a cycle,
    ///   beach-12: wave rearrangement - the wave swaps station pairs mid-round
    ///             (the 1-6 / 5-6 phase-swap precedent, items ride along),
    ///   beach-02 / 04: floating ingredient platforms - one fruit crate at a
    ///             time sinks below the surface and comes back up.
    /// Follow-up connections (after step 6, once the shared step 4/5
    /// components landed in the main tree):
    ///   beach-06: the kitchen raft is a joystick-driven deck (the 5-1 / 5-3
    ///             IJoystickRig shuttle pattern) sliding between the north
    ///             and south shores - chefs and stations ride it, and the
    ///             water channel is only crossable while docked.
    ///   beach-11: two rotating ingredient stands (the 2-6 turntable
    ///             pattern) carry the pancake crates in pools; the buttons
    ///             on the far north / south rows turn both stands a quarter
    ///             turn per press (the 6-3 InteractHook button pattern).
    ///   beach-10: the shared environment floor-fire field (the 5-2
    ///             EnvironmentFireField + IFloorFireRig pattern) ignites
    ///             deck zones on a schedule; the extinguisher sprays them
    ///             through the floor-fire point path, and the water gun
    ///             douses any zone inside its spray cone on top of its
    ///             dish-washing role.
    /// </summary>
    public sealed class BeachRig : World1RigBase, IJoystickRig, IFloorFireRig
    {
        private readonly List<PedestrianWalker> _pedestrians = new List<PedestrianWalker>();
        private List<KitchenStation> _floatCrates;
        private int _floatIndex = -1;
        private float _floatTimer;
        private Vector3[] _floatHomes;
        private float _beltTimer;
        private float _beltPeriod;
        private bool _beltFlippable;
        private KitchenStation _waveA1, _waveA2, _waveB1, _waveB2;
        private int _waveStage;
        private float _waveTimer;

        // beach-06 raft state.
        private World3WaterRig.Deck _raft;
        private Rect[] _raftShores;
        private Vector2 _raftPos;
        private KitchenStation _raftLever;

        // beach-11 rotating stand state.
        private sealed class RotatingStand
        {
            public Transform Pivot;
            public Vector3 Center;
        }
        private readonly List<RotatingStand> _stands = new List<RotatingStand>();
        private float _standYaw;
        private float _standTargetYaw;

        // beach-10 floor-fire state.
        private EnvironmentFireField _fires;

        public IReadOnlyList<PedestrianWalker> Pedestrians => _pedestrians;
        public int BeltFlipCount { get; private set; }
        public int WaveSwapCount { get; private set; }
        public string SubmergedCrateId { get; private set; }

        // Follow-up test surface.
        public bool HasRaft => _raft != null;
        public float RaftZ => _raftPos.y;
        public float StandYawDeg => _standYaw;
        public float StandTargetYawDeg => _standTargetYaw;
        public int StandRotationCount { get; private set; }
        public bool AnyBurning => _fires != null && _fires.AnyBurning;
        public int BurningZoneCount => _fires != null ? _fires.BurningZoneCount : 0;
        public Vector3 FirstBurningZoneCenter => _fires != null ? _fires.FirstBurningZoneCenter : Vector3.zero;

        private const float BeltFlipPeriodSeconds = 14f;
        private const float BeltFlipPeriod13Seconds = 12f;
        private const float FloatCycleSeconds = 9f;
        private const float WaveFirstSeconds = 120f;
        private const float WaveSecondSeconds = 240f;

        // beach-06: the raft spans the full room width and 3.0 m of depth,
        // travelling +-1.0 m so its edge exactly meets either shore strip.
        private const float RaftHalfZ = 1.5f;
        private const float RaftTravelZ = 1.0f;
        private const float RaftSpeed = 0.85f;
        private const float ShoreEdgeZ = 2.5f;
        private const float ChefRadius = 0.28f;

        // beach-11: pool discs are water; only the rotating deck rect inside
        // each pool can be stood on / reached across.
        private const float StandPoolRadius = 1.15f;
        private const float StandDeckHalfX = 1.05f;
        private const float StandDeckHalfZ = 0.55f;
        private const float StandTurnSpeedDeg = 150f;

        public static BeachRig Attach(KitchenMatchDirector match, Transform root, Oc2AssetCatalog catalog)
        {
            var go = new GameObject("BeachRig");
            go.transform.SetParent(root, false);
            var rig = go.AddComponent<BeachRig>();
            rig.Init(match);
            rig.Setup();
            return rig;
        }

        private void Setup()
        {
            var match = Match;
            foreach (var station in match.Stations)
            {
                if (station.Spec.kind == StationKind.Blender)
                    BeachBlenderStation.Attach(station, match);
                else if (station.Spec.kind == StationKind.Barbecue)
                    BeachBarbecueStation.Attach(station, match);
            }

            switch (match.Course.stageId)
            {
                case "beach-09":
                    SpawnPedestrians();
                    break;
                case "beach-07":
                    _beltFlippable = match.Course.floorBelts != null;
                    _beltPeriod = BeltFlipPeriodSeconds;
                    break;
                case "beach-13":
                    _beltFlippable = match.Course.floorBelts != null;
                    _beltPeriod = BeltFlipPeriod13Seconds;
                    break;
                case "beach-02":
                case "beach-04":
                    SetupFloatingCrates();
                    break;
                case "beach-12":
                    _waveA1 = FindStation("beach12_proc1");
                    _waveA2 = FindStation("beach12_proc2");
                    _waveB1 = FindStation("beach12_board1");
                    _waveB2 = FindStation("beach12_board2");
                    _waveTimer = WaveFirstSeconds;
                    break;
                case "beach-06":
                    SetupRaft();
                    break;
                case "beach-10":
                    SetupFires();
                    break;
                case "beach-11":
                    SetupStands();
                    break;
            }
        }

        private KitchenStation FindStation(string stationId)
        {
            foreach (var station in Match.Stations)
                if (station.Spec.stationId == stationId) return station;
            return null;
        }

        private void SpawnPedestrians()
        {
            // Three boardwalk lanes crossing the deck at different depths,
            // speeds and phases - the parade the design asks for on beach-09.
            _pedestrians.Add(PedestrianWalker.Create(transform, Match,
                new Vector3(-5.5f, 0f, 2.3f), new Vector3(5.5f, 0f, 2.3f), 0.95f, 0.15f, "#E4572E", "#F2C14E"));
            _pedestrians.Add(PedestrianWalker.Create(transform, Match,
                new Vector3(5.5f, 0f, -0.4f), new Vector3(-5.5f, 0f, -0.4f), 0.8f, 0.55f, "#2E86AB", "#F6F7EB"));
            _pedestrians.Add(PedestrianWalker.Create(transform, Match,
                new Vector3(-5.5f, 0f, -2.6f), new Vector3(5.5f, 0f, -2.6f), 1.05f, 0.8f, "#6AB04C", "#FFFFFF"));
        }

        private void SetupFloatingCrates()
        {
            _floatCrates = new List<KitchenStation>();
            foreach (var station in Match.Stations)
                if (station.Spec.kind == StationKind.Crate) _floatCrates.Add(station);
            _floatHomes = new Vector3[_floatCrates.Count];
            for (int i = 0; i < _floatCrates.Count; i++)
                _floatHomes[i] = _floatCrates[i].transform.position;
            _floatTimer = FloatCycleSeconds;
        }

        // ---- beach-06: joystick raft ----

        private void SetupRaft()
        {
            var course = Match.Course;
            _raftShores = new[]
            {
                Rect.MinMaxRect(-course.halfX, ShoreEdgeZ, course.halfX, course.halfZ),
                Rect.MinMaxRect(-course.halfX, -course.halfZ, course.halfX, -ShoreEdgeZ)
            };
            _raft = new World3WaterRig.Deck(transform, "Beach06Raft",
                new Vector2(0f, 0f), new Vector2(course.halfX, RaftHalfZ));
            _raftPos = new Vector2(0f, 0f);
            BuildRaftVisual(_raft.Pivot, course.halfX, RaftHalfZ);

            // The whole middle band rides the raft: both boards, the BBQ,
            // the skewer stand, the work counter and the lever itself.
            foreach (string id in new[]
            {
                "beach06_board1", "beach06_board2", "beach06_bbq",
                "beach06_skewer", "beach06_work", "beach06_lever"
            })
            {
                var station = FindStation(id);
                if (station != null) station.transform.SetParent(_raft.Pivot, true);
            }
            _raftLever = FindStation("beach06_lever");
        }

        private void BuildRaftVisual(Transform pivot, float halfX, float halfZ)
        {
            var deckSize = new Vector3(halfX * 2f, 0.1f, halfZ * 2f);
            var deck = Shape(pivot, "Beach06 raft deck", PrimitiveType.Cube,
                new Vector3(0f, -0.03f, 0f), deckSize, "#B0824F");
            Oc2SurfaceMats.TryApplyKey(deck.GetComponent<Renderer>(), "deck", deckSize,
                Oc2Palette.Hex("#BA935E"), rotate90: true);
            Panel(pivot, "Beach06 raft rim N", new Vector3(0f, 0.04f, halfZ - 0.09f),
                new Vector3(halfX * 2f, 0.18f, 0.18f), "#8A6238");
            Panel(pivot, "Beach06 raft rim S", new Vector3(0f, 0.04f, -halfZ + 0.09f),
                new Vector3(halfX * 2f, 0.18f, 0.18f), "#8A6238");
        }

        /// <summary>
        /// IJoystickRig (5-1 / 5-3 pattern): while a chef works the raft
        /// lever, their movement input slides the raft along the channel
        /// instead of walking. The lever input's Y component drives the
        /// raft toward either shore dock.
        /// </summary>
        public void DriveJoystick(ChefController chef, KitchenStation station, Vector2 input, float dt)
        {
            if (_raft == null || station == null || station != _raftLever) return;
            _raftPos.y = Mathf.Clamp(_raftPos.y + input.y * RaftSpeed * dt, -RaftTravelZ, RaftTravelZ);
        }

        private void StepRaft(IList<ChefController> chefs)
        {
            _raft.MoveTo(_raftPos);
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                if (_raft.ContainedBeforeStep(position) && !OnShore(position))
                {
                    Vector3 carried = position + new Vector3(_raft.StepDelta.x, 0f, _raft.StepDelta.y);
                    chef.transform.position = IsSafe(carried, ChefRadius)
                        ? carried
                        : _raft.Inset(carried, ChefRadius);
                }
                else if (!IsWalkable(position))
                {
                    chef.transform.position = ClosestBeachSurface(position, ChefRadius);
                }
            }
        }

        private bool OnShore(Vector3 position)
        {
            var point = new Vector2(position.x, position.z);
            foreach (var rect in _raftShores)
                if (rect.Contains(point)) return true;
            return false;
        }

        // ---- beach-11: rotating ingredient stands ----

        private void SetupStands()
        {
            AddStand(new Vector3(-3.1f, 0f, 0f), "Beach11StandW",
                "beach11_crate_flour", "beach11_crate_egg");
            AddStand(new Vector3(3.1f, 0f, 0f), "Beach11StandE",
                "beach11_crate_chocolate", "beach11_crate_strawberry");
            foreach (string buttonId in new[] { "beach11_button_n", "beach11_button_s" })
            {
                var button = FindStation(buttonId);
                if (button != null) button.InteractHook = _ => RotateStands();
            }
        }

        private void AddStand(Vector3 center, string name, params string[] crateIds)
        {
            var pivot = new GameObject(name).transform;
            pivot.SetParent(transform, false);
            pivot.position = center;
            // Inflatable ring + wooden deck, rotating with the stand.
            Shape(pivot, name + " ring", PrimitiveType.Cylinder,
                new Vector3(0f, -0.06f, 0f), new Vector3(StandPoolRadius * 2f, 0.05f, StandPoolRadius * 2f), "#69B44C");
            Panel(pivot, name + " deck", new Vector3(0f, -0.01f, 0f),
                new Vector3(StandDeckHalfX * 2f, 0.1f, StandDeckHalfZ * 2f), "#B0824F");
            foreach (string id in crateIds)
            {
                var crate = FindStation(id);
                if (crate != null) crate.transform.SetParent(pivot, true);
            }
            _stands.Add(new RotatingStand { Pivot = pivot, Center = center });
        }

        /// <summary>
        /// The 6-3 button pattern: an empty-handed interaction with either
        /// far-side button queues another quarter turn on both stands.
        /// </summary>
        private void RotateStands()
        {
            _standTargetYaw += 90f;
            StandRotationCount++;
            if (Match.hudView != null)
                Match.hudView.ShowBanner(Oc2Loc.T("재료대가 회전했어요!"), Oc2Palette.HudPanelNavy, 1.2f);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.8f);
        }

        private void StepStands(float dt, IList<ChefController> chefs)
        {
            if (Mathf.Approximately(_standYaw, _standTargetYaw)) return;
            float previous = _standYaw;
            _standYaw = Mathf.MoveTowards(_standYaw, _standTargetYaw, StandTurnSpeedDeg * dt);
            float delta = _standYaw - previous;
            if (Mathf.Abs(delta) < 1e-5f) return;
            foreach (var stand in _stands)
                stand.Pivot.localRotation = Quaternion.Euler(0f, _standYaw, 0f);
            // Chefs standing on a deck ride the rotation (2-6 pattern).
            var rotation = Quaternion.Euler(0f, delta, 0f);
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                foreach (var stand in _stands)
                {
                    if (!OnStandDeck(stand, position)) continue;
                    Vector3 rotated = stand.Center + rotation * (position - stand.Center);
                    rotated.y = position.y;
                    chef.transform.position = rotated;
                    break;
                }
            }
        }

        private bool InPool(Vector3 position)
        {
            foreach (var stand in _stands)
            {
                float dx = position.x - stand.Center.x;
                float dz = position.z - stand.Center.z;
                if (dx * dx + dz * dz <= StandPoolRadius * StandPoolRadius) return true;
            }
            return false;
        }

        private bool OnStandDeck(RotatingStand stand, Vector3 position)
        {
            Vector3 local = stand.Pivot.InverseTransformPoint(position);
            return Mathf.Abs(local.x) <= StandDeckHalfX && Mathf.Abs(local.z) <= StandDeckHalfZ;
        }

        private bool OnAnyStandDeck(Vector3 position)
        {
            foreach (var stand in _stands)
                if (OnStandDeck(stand, position)) return true;
            return false;
        }

        private Transform StandPivotAt(Vector3 position)
        {
            foreach (var stand in _stands)
                if (OnStandDeck(stand, position)) return stand.Pivot;
            return null;
        }

        // ---- beach-10: environment floor fires ----

        private void SetupFires()
        {
            // Two clusters of deck zones, west and east of the centre
            // campfire spot, matching the reference's burn pattern. Zones
            // keep clear of station work spots and both chef spawns.
            _fires = new EnvironmentFireField(transform,
                new[]
                {
                    new Vector3(-2.7f, 0f, 0.95f),
                    new Vector3(-2.7f, 0f, -0.75f),
                    new Vector3(2.7f, 0f, 0.95f),
                    new Vector3(2.7f, 0f, -0.75f)
                },
                0.55f, 30f, 36f,
                position => new Vector3(
                    Mathf.Clamp(position.x, -Match.Course.halfX + 0.3f, Match.Course.halfX - 0.3f), 0f,
                    Mathf.Clamp(position.z, -Match.Course.halfZ + 0.3f, Match.Course.halfZ - 0.3f)),
                message => Match.hudView?.ShowBanner(message, Oc2Palette.StatusAmber, 3f));
        }

        /// <summary>IFloorFireRig (5-2 pattern): the extinguisher spray path.</summary>
        public bool TryExtinguishNear(Vector3 point, float dt) =>
            _fires != null && _fires.TryExtinguishNear(point, dt);

        /// <summary>IFloorFireRig: the water gun's cone spray path.</summary>
        public bool TryExtinguishInCone(Vector3 origin, Vector3 facing, float range, float minDot, float dt) =>
            _fires != null && _fires.TryExtinguishInCone(origin, facing, range, minDot, dt);

        // ---- shared rig overrides ----

        public override bool IsWalkable(Vector3 worldPos)
        {
            if (!base.IsWalkable(worldPos)) return false;
            if (_raft != null) return OnShore(worldPos) || _raft.Contains(worldPos);
            if (_stands.Count > 0 && InPool(worldPos) && !OnAnyStandDeck(worldPos)) return false;
            if (_fires != null && _fires.IsBlocked(worldPos)) return false;
            return true;
        }

        public override Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (_raft == null && _stands.Count == 0 && _fires == null)
                return base.ClampPosition(prevPos, nextPos, chefRadius);
            // 5-1 deck pattern: only travel between points whose whole
            // swept path stays on walkable floor (water, pools and burning
            // zones all refuse the crossing).
            if (!IsWalkable(prevPos)) prevPos = ClosestBeachSurface(prevPos, chefRadius);
            if (CanWalkBetween(prevPos, nextPos, chefRadius)) return nextPos;
            var xOnly = new Vector3(nextPos.x, 0f, prevPos.z);
            if (CanWalkBetween(prevPos, xOnly, chefRadius)) return xOnly;
            var zOnly = new Vector3(prevPos.x, 0f, nextPos.z);
            return CanWalkBetween(prevPos, zOnly, chefRadius) ? zOnly : prevPos;
        }

        public override Transform GetSurfaceParent(Vector3 worldPos)
        {
            if (_raft != null && _raft.Contains(worldPos)) return _raft.Pivot;
            if (_stands.Count > 0)
            {
                var pivot = StandPivotAt(worldPos);
                if (pivot != null) return pivot;
            }
            return base.GetSurfaceParent(worldPos);
        }

        private bool CanWalkBetween(Vector3 from, Vector3 to, float radius)
        {
            int steps = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(from, to) / (radius * 0.5f)));
            for (int i = 1; i <= steps; i++)
                if (!IsSafe(Vector3.Lerp(from, to, (float)i / steps), radius)) return false;
            return true;
        }

        private bool IsSafe(Vector3 p, float radius)
        {
            return IsWalkable(p) &&
                   IsWalkable(p + Vector3.right * radius) && IsWalkable(p - Vector3.right * radius) &&
                   IsWalkable(p + Vector3.forward * radius) && IsWalkable(p - Vector3.forward * radius);
        }

        private Vector3 ClosestBeachSurface(Vector3 p, float margin)
        {
            var course = Match.Course;
            Vector3 best = new Vector3(
                Mathf.Clamp(p.x, -course.halfX + margin, course.halfX - margin), 0f,
                Mathf.Clamp(p.z, -course.halfZ + margin, course.halfZ - margin));
            float bestDistance = (best - p).sqrMagnitude;
            void Consider(Vector3 candidate)
            {
                float d = (candidate - p).sqrMagnitude;
                if (d < bestDistance)
                {
                    bestDistance = d;
                    best = candidate;
                }
            }
            if (_raft != null)
            {
                Consider(_raft.Inset(p, margin));
                foreach (var rect in _raftShores)
                    Consider(new Vector3(
                        Mathf.Clamp(p.x, rect.xMin + margin, rect.xMax - margin), 0f,
                        Mathf.Clamp(p.z, rect.yMin + margin, rect.yMax - margin)));
            }
            foreach (var stand in _stands)
            {
                float dx = p.x - stand.Center.x;
                float dz = p.z - stand.Center.z;
                float length = Mathf.Sqrt(dx * dx + dz * dz);
                if (length < 0.001f)
                {
                    dx = 1f;
                    length = 1f;
                }
                float reach = StandPoolRadius + margin;
                Consider(new Vector3(stand.Center.x + dx / length * reach, 0f,
                    stand.Center.z + dz / length * reach));
            }
            return best;
        }

        // ---- step ----

        public override void Step(float dt, IList<ChefController> chefs)
        {
            if (_beltFlippable)
            {
                _beltTimer += dt;
                if (_beltTimer >= _beltPeriod)
                {
                    _beltTimer = 0f;
                    FlipBelts();
                }
            }

            if (_floatCrates != null)
            {
                _floatTimer -= dt;
                if (_floatTimer <= 0f)
                {
                    _floatTimer = FloatCycleSeconds;
                    CycleFloatingCrate();
                }
            }

            if (_waveA1 != null && _waveStage < 2)
            {
                _waveTimer -= dt;
                if (_waveTimer <= 0f)
                {
                    SwapPair(_waveA1, _waveA2);
                    SwapPair(_waveB1, _waveB2);
                    WaveSwapCount++;
                    _waveStage++;
                    _waveTimer = WaveSecondSeconds - WaveFirstSeconds;
                    if (Match.hudView != null)
                        Match.hudView.ShowBanner(Oc2Loc.T("파도가 주방을 재배치했습니다!"), Oc2Palette.AccentGold, 1.6f);
                    if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("order_new_01", 0.7f);
                }
            }

            if (_raft != null) StepRaft(chefs);
            if (_stands.Count > 0) StepStands(dt, chefs);
            _fires?.Step(dt, chefs);
        }

        private void FlipBelts()
        {
            var belts = Match.Course.floorBelts;
            if (belts == null) return;
            for (int i = 0; i < belts.Length; i++)
                belts[i].velocity = -belts[i].velocity;
            BeltFlipCount++;
        }

        private void CycleFloatingCrate()
        {
            // Restore the currently sunk crate, then sink the next one. The
            // parked spot sits past the north rim in the sea: targeting and
            // collision both ignore stations beyond the course bounds, so a
            // sunken crate simply cannot be used until it floats back up.
            if (_floatIndex >= 0 && _floatIndex < _floatCrates.Count)
            {
                _floatCrates[_floatIndex].transform.position = _floatHomes[_floatIndex];
                SubmergedCrateId = null;
            }
            if (_floatCrates.Count == 0) return;
            _floatIndex = (_floatIndex + 1) % _floatCrates.Count;
            var home = _floatHomes[_floatIndex];
            _floatCrates[_floatIndex].transform.position =
                new Vector3(home.x, -0.55f, Match.Course.halfZ + 2.4f);
            SubmergedCrateId = _floatCrates[_floatIndex].Spec.stationId;
        }

        private static void SwapPair(KitchenStation a, KitchenStation b)
        {
            if (a == null || b == null) return;
            Vector3 pa = a.transform.position;
            a.transform.position = b.transform.position;
            b.transform.position = pa;
            var specPos = a.Spec.position;
            a.Spec.position = b.Spec.position;
            b.Spec.position = specPos;
        }

        // ---- small visual helpers (EnvironmentFireField pattern) ----

        private static Material _visualMaterial;

        private static void Panel(Transform parent, string name, Vector3 position, Vector3 scale, string color)
            => Shape(parent, name, PrimitiveType.Cube, position, scale, color);

        private static GameObject Shape(Transform parent, string name, PrimitiveType type,
            Vector3 position, Vector3 scale, string color)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            Object.DestroyImmediate(shape.GetComponent<Collider>());
            shape.transform.SetParent(parent, false);
            shape.transform.localPosition = position;
            shape.transform.localScale = scale;
            if (_visualMaterial == null)
            {
                var shader = Shader.Find("Universal Render Pipeline/Lit");
                if (shader != null)
                {
                    _visualMaterial = new Material(shader) { name = "Beach rig visual" };
                    _visualMaterial.SetFloat("_Smoothness", 0.2f);
                }
            }
            if (_visualMaterial != null)
            {
                var renderer = shape.GetComponent<Renderer>();
                renderer.sharedMaterial = _visualMaterial;
                var tint = new MaterialPropertyBlock();
                tint.SetColor("_BaseColor", Oc2Palette.Hex(color));
                renderer.SetPropertyBlock(tint);
            }
            return shape;
        }
    }
}
