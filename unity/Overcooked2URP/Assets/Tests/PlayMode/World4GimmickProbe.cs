using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Observes a running World 4 round and asserts the stage gimmick actually did something:
    /// floor walkability changing (road / rafts), stations travelling (rafts / platform / carts),
    /// a belt item circulating (4-3) and a loose ingredient being blown by the wind (4-4).
    /// </summary>
    internal sealed class World4GimmickProbe
    {
        private readonly int _stage;
        private readonly List<Vector3> _gridPoints = new List<Vector3>();
        private readonly bool[] _gridStart;
        private readonly Vector3[] _stationStart;
        private int _walkFlips;
        private float _maxStationTravel;
        private KitchenItemView _beltItem;
        private KitchenStation _beltStart;
        private bool _beltMoved;
        private KitchenFloorItem _windItem;
        private Vector3 _windItemStart;
        private bool _windItemAffected;
        private bool[] _gridPrev;
        private bool _sawCar;
        private bool _belt42Moved;

        private World4GimmickProbe(int stage, KitchenMatchDirector match)
        {
            _stage = stage;
            var c = match.Course;
            for (float x = -c.halfX + 0.3f; x <= c.halfX - 0.3f; x += 0.4f)
            for (float z = -c.halfZ + 0.3f; z <= c.halfZ - 0.3f; z += 0.4f)
                _gridPoints.Add(new Vector3(x, 0f, z));
            _gridStart = _gridPoints.Select(match.IsPositionWalkable).ToArray();
            _gridPrev = (bool[])_gridStart.Clone();
            _stationStart = match.Stations.Select(s => s.transform.position).ToArray();
        }

        public static World4GimmickProbe Begin(int stage, KitchenMatchDirector match)
        {
            var probe = new World4GimmickProbe(stage, match);
            if (stage == 2) probe.SeedBelt42Item(match);
            if (stage == 3) probe.SeedBeltItem(match);
            if (stage == 4) probe.SeedWindItem(match);
            return probe;
        }

        private void SeedBelt42Item(KitchenMatchDirector match)
        {
            // Step 3: a loose ingredient seeded at the head of the raft-B L-belt
            // must be carried along the chain (or swept away at its end).
            var start = match.Stations.FirstOrDefault(s => s.Spec.stationId == "s42_b_seam4");
            Assert.That(start, Is.Not.Null, "4-2 should expose the L-belt head s42_b_seam4");
            start.SetItemData(KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Whole));
        }

        private void SeedBeltItem(KitchenMatchDirector match)
        {
            _beltStart = match.Stations.FirstOrDefault(s => s.Spec.stationId.Contains("belt") && s.ItemView == null);
            Assert.That(_beltStart, Is.Not.Null, "4-3 should expose empty belt stations (ids containing 'belt')");
            _beltStart.SetItemData(KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Whole));
            _beltItem = _beltStart.ItemView;
        }

        private void SeedWindItem(KitchenMatchDirector match)
        {
            // Drop a raw potato where chef 2 stands (always playable floor) — the wind must push or sweep it.
            Vector3 p = match.Chefs[1].transform.position + new Vector3(0f, 0f, 0.6f);
            if (!match.IsPositionWalkable(p)) p = match.Chefs[1].transform.position;
            _windItem = match.SpawnFloorItem(KitchenItemData.CreateIngredient("potato", IngredientPrepState.Whole), p);
            _windItemStart = _windItem.transform.position;
        }

        public void Tick(KitchenMatchDirector match, float elapsed)
        {
            for (int i = 0; i < _gridPoints.Count; i++)
            {
                bool w = match.IsPositionWalkable(_gridPoints[i]);
                if (w != _gridPrev[i]) _walkFlips++;
                _gridPrev[i] = w;
            }
            for (int i = 0; i < _stationStart.Length && i < match.Stations.Count; i++)
            {
                float d = Vector3.Distance(_stationStart[i], match.Stations[i].transform.position);
                if (d > _maxStationTravel) _maxStationTravel = d;
            }
            if (_beltItem != null && !_beltMoved)
            {
                var holder = match.Stations.FirstOrDefault(s => s.ItemView == _beltItem);
                if (holder != null && holder != _beltStart) _beltMoved = true;
            }
            if (_stage == 1 && match.ActiveRig is Story41Rig rig41 && rig41.ActiveCarCount > 0) _sawCar = true;
            if (_stage == 2 && match.ActiveRig is Story42Rig rig42 && (rig42.BeltMoveCount > 0 || rig42.BeltDisposedCount > 0)) _belt42Moved = true;
            if (_windItem == null && _stage == 4 && !_windItemAffected) _windItemAffected = true; // swept away
            else if (_windItem != null && Vector3.Distance(_windItem.transform.position, _windItemStart) > 0.25f) _windItemAffected = true;

            // 4-5: keep chef 1 standing on the platform buttons in turn so the cross has to travel.
            if (_stage == 5) DriveButtons(match, elapsed);
        }

        private void DriveButtons(KitchenMatchDirector match, float elapsed)
        {
            if (!(match.ActiveRig is Story45Rig rig)) return;
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            // Green (→ east dock) for the first 8 s of every 16 s, then red (→ west dock); the button rides the deck.
            bool green = Mathf.Repeat(elapsed, 16f) < 8f;
            Vector3 target = Story45Geometry.ButtonWorld(!green, rig.PlatformX);
            chef.transform.position = new Vector3(target.x, 0f, target.z);
        }

        public void AssertObserved(KitchenMatchDirector match)
        {
            string id = match.Course.stageId;
            switch (_stage)
            {
                case 1:
                    // Step 3: the road never closes any more; traffic itself is the hazard.
                    Assert.That(_sawCar, Is.True, $"{id}: no car ever drove through");
                    break;
                case 2:
                    Assert.That(_walkFlips, Is.GreaterThan(0), $"{id}: the rafts never joined/split");
                    Assert.That(_maxStationTravel, Is.GreaterThan(0.3f), $"{id}: raft stations never moved");
                    Assert.That(_belt42Moved, Is.True, $"{id}: the L-belt never carried the seeded ingredient");
                    break;
                case 3:
                    Assert.That(_beltMoved, Is.True, $"{id}: an item on the belt did not travel");
                    break;
                case 4:
                    Assert.That(_windItemAffected, Is.True, $"{id}: the gust never moved a loose ingredient");
                    break;
                case 5:
                    Assert.That(_maxStationTravel, Is.GreaterThan(0.5f), $"{id}: the cross platform never moved");
                    match.Chefs[0].SetExternalControl(false);
                    break;
                case 6:
                    Assert.That(_maxStationTravel, Is.GreaterThan(0.5f), $"{id}: the mine cart never moved");
                    break;
            }
        }
    }
}
