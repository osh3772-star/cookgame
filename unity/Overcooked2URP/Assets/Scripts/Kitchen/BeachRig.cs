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
    /// Deliberately NOT here (kept approximations, see the step 6 report):
    /// beach-06's joystick raft and beach-11's rotating ingredient stand wait
    /// on the shared joystick component from step 4, and beach-10's
    /// environment fire waits on the shared floor-fire system from steps 4/5.
    /// </summary>
    public sealed class BeachRig : World1RigBase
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

        public IReadOnlyList<PedestrianWalker> Pedestrians => _pedestrians;
        public int BeltFlipCount { get; private set; }
        public int WaveSwapCount { get; private set; }
        public string SubmergedCrateId { get; private set; }

        private const float BeltFlipPeriodSeconds = 14f;
        private const float BeltFlipPeriod13Seconds = 12f;
        private const float FloatCycleSeconds = 9f;
        private const float WaveFirstSeconds = 120f;
        private const float WaveSecondSeconds = 240f;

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
                        Match.hudView.ShowBanner("파도가 주방을 재배치했습니다!", Oc2Palette.AccentGold, 1.6f);
                    Oc2AudioDirector.Instance.PlaySfx("order_new_01", 0.7f);
                }
            }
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
    }
}
