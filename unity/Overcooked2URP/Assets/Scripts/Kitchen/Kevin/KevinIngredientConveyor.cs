using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// One transfer at a time can occupy the crossing. A rotating distributor
    /// sends successive junction items out alternating exits, the far input
    /// cells restock themselves, and anything that reaches a belt end is
    /// discarded on the next tick.
    /// </summary>
    internal sealed class KevinIngredientConveyor
    {
        private const int MaxTicksPerFrame = 6;
        private const float GlideSeconds = 0.34f;
        private const float HousingHalfWidth = 0.43f;
        private const float JunctionHalfWidth = 0.485f;
        private const float SupplyIntervalSeconds = 6f;
        private static readonly string[] SupplyIngredients = { "flour", "beef", "carrot", "shrimp", "fish" };

        private readonly KitchenStation _junction;
        private readonly KitchenStation[][] _input;
        private readonly KitchenStation[][] _output;
        private readonly List<Glide> _glides = new List<Glide>();
        private readonly List<Treads> _treads = new List<Treads>();
        private readonly Rect[] _housing = new Rect[2];
        private readonly KitchenItemView[] _endArrivals = new KitchenItemView[2];
        private int _preferredInput;
        private int _nextExitLane;
        private float _supplyClock;
        private int _supplyLane;
        private int _supplyIndex;
        private float _elapsed;
        private float _nextTick = KevinKitchenRig.BeltTickSeconds;
        private MeshRenderer _junctionLight;
        private Material[] _laneLights;

        public int MoveCount { get; private set; }
        public int SupplyCount { get; private set; }
        public int DisposedCount { get; private set; }

        internal KevinIngredientConveyor(List<KitchenStation> stations, KevinGimmickScenery art, Oc2AssetCatalog catalog)
        {
            var byId = new Dictionary<string, KitchenStation>(stations.Count);
            foreach (KitchenStation station in stations)
                byId.Add(station.Spec.stationId, station);

            _junction = byId["belt_junction"];
            _input = new[]
            {
                new[] { byId["belt_w1"], byId["belt_w2"], byId["belt_w3"] },
                new[] { byId["belt_s1"], byId["belt_s2"] }
            };
            _output = new[]
            {
                new[] { byId["belt_e1"], byId["belt_e2"], byId["belt_e3"] },
                new[] { byId["belt_n1"], byId["belt_n2"] }
            };
            BuildVisuals(art, catalog);
        }

        internal bool ContainsHousing(Vector3 p) =>
            (Mathf.Abs(p.x) < JunctionHalfWidth && Mathf.Abs(p.z) < JunctionHalfWidth) ||
            _housing[0].Contains(new Vector2(p.x, p.z)) ||
            _housing[1].Contains(new Vector2(p.x, p.z));

        public void Step(float dt)
        {
            if (dt <= 0f) return;
            _elapsed += dt;
            int ticks = 0;

            while (_nextTick <= _elapsed && ticks < MaxTicksPerFrame)
            {
                FinishGlides(_nextTick);
                Advance(_nextTick);
                _nextTick += KevinKitchenRig.BeltTickSeconds;
                ticks++;
            }
            if (_nextTick <= _elapsed) _nextTick = _elapsed + KevinKitchenRig.BeltTickSeconds;

            FinishGlides(_elapsed);
            AnimateBelt();
        }

        private void Advance(float tickTime)
        {
            DisposeEndArrivals();
            if (IsBeltEmpty())
            {
                // An idle belt re-homes the distributor and the input priority,
                // so the next run starts from a known state.
                _nextExitLane = 0;
                _preferredInput = 0;
            }

            for (int lane = 0; lane < _output.Length; lane++)
            {
                var arm = _output[lane];
                for (int i = arm.Length - 2; i >= 0; i--)
                {
                    if (Transfer(arm[i], arm[i + 1], tickTime) && i == arm.Length - 2)
                        _endArrivals[lane] = arm[i + 1].ItemView;
                }
            }

            if (_junction.ItemView != null)
            {
                int first = _nextExitLane;
                if (Transfer(_junction, _output[first][0], tickTime))
                    _nextExitLane = 1 - first;
                else if (Transfer(_junction, _output[1 - first][0], tickTime))
                    _nextExitLane = first;
            }

            if (_junction.ItemView == null)
            {
                int first = _preferredInput;
                int second = 1 - first;
                if (Transfer(_input[first][0], _junction, tickTime))
                    RememberIncomingLane(first);
                else if (Transfer(_input[second][0], _junction, tickTime))
                    RememberIncomingLane(second);
            }

            foreach (var arm in _input)
            {
                for (int i = 1; i < arm.Length; i++)
                    Transfer(arm[i], arm[i - 1], tickTime);
            }

            StepSupply();
        }

        private void RememberIncomingLane(int lane) => _preferredInput = 1 - lane;

        private bool IsBeltEmpty()
        {
            if (_junction.ItemView != null) return false;
            foreach (var arm in _input)
                foreach (var station in arm)
                    if (station.ItemView != null) return false;
            foreach (var arm in _output)
                foreach (var station in arm)
                    if (station.ItemView != null) return false;
            return true;
        }

        // An item the belt itself carried into the last cell of an output arm
        // is discarded at the start of the next tick if it is still there.
        // Items placed on the end cell by hand are never recorded, so they stay.
        private void DisposeEndArrivals()
        {
            for (int lane = 0; lane < _output.Length; lane++)
            {
                var view = _endArrivals[lane];
                if (view == null) continue;
                _endArrivals[lane] = null;
                var last = _output[lane][_output[lane].Length - 1];
                if (last.ItemView != view) continue;
                var taken = last.TakeItemView();
                if (taken != null)
                {
                    Object.Destroy(taken.gameObject);
                    DisposedCount++;
                }
            }
        }

        // Raw ingredients feed themselves onto the far end of each input arm
        // in turn whenever that end is clear.
        private void StepSupply()
        {
            _supplyClock += KevinKitchenRig.BeltTickSeconds;
            if (_supplyClock < SupplyIntervalSeconds) return;
            _supplyClock = 0f;
            for (int attempt = 0; attempt < 2; attempt++)
            {
                int lane = (_supplyLane + attempt) % 2;
                var arm = _input[lane];
                var far = arm[arm.Length - 1];
                if (far.ItemView != null || far.IsOnFire) continue;
                far.SetItemData(KitchenItemData.CreateIngredient(
                    SupplyIngredients[_supplyIndex++ % SupplyIngredients.Length], IngredientPrepState.Whole));
                _supplyLane = 1 - lane;
                SupplyCount++;
                return;
            }
        }

        private bool Transfer(KitchenStation from, KitchenStation to, float tickTime)
        {
            if (!from.isActiveAndEnabled || !to.isActiveAndEnabled || from.IsOnFire || to.IsOnFire ||
                from.ItemView == null || to.ItemView != null) return false;

            KitchenItemView view = from.TakeItemView();
            Vector3 start = view.transform.position;
            to.PlaceItemView(view);
            Vector3 offset = view.transform.parent.InverseTransformPoint(start);
            view.transform.localPosition = offset;
            _glides.Add(new Glide(to, view, offset, tickTime));
            MoveCount++;
            return true;
        }

        private void FinishGlides(float now)
        {
            for (int i = _glides.Count - 1; i >= 0; i--)
            {
                var glide = _glides[i];
                if (glide.View == null || glide.Station.ItemView != glide.View)
                {
                    _glides.RemoveAt(i);
                    continue;
                }

                float fraction = Mathf.Clamp01((now - glide.StartTime) / GlideSeconds);
                glide.View.transform.localPosition = Vector3.Lerp(glide.Offset, Vector3.zero, fraction);
                if (fraction >= 1f) _glides.RemoveAt(i);
            }
        }

        private void BuildVisuals(KevinGimmickScenery art, Oc2AssetCatalog catalog)
        {
            Material steel = art.Paint("#4D626A", 0.5f);
            Material dark = catalog != null && catalog.conveyorBeltMat != null
                ? catalog.conveyorBeltMat : art.Paint("#1E353A");
            Material tread = art.Paint("#657F81", 0.15f);
            Material brass = art.Paint("#BA8248", 0.3f);
            _laneLights = new[] { art.Paint("#E7A363", 0.25f, 0.4f), art.Paint("#79CAE1", 0.25f, 0.4f) };
            Transform root = art.Group(art.Root, "Ingredient transfer belts", Vector3.zero);

            for (int lane = 0; lane < 2; lane++)
            {
                Vector3 direction = lane == 0 ? Vector3.right : Vector3.forward;
                float start = Vector3.Dot(_input[lane][_input[lane].Length - 1].transform.position, direction) - 0.42f;
                float end = Vector3.Dot(_output[lane][_output[lane].Length - 1].transform.position, direction) + 0.42f;
                _housing[lane] = lane == 0
                    ? Rect.MinMaxRect(start, -HousingHalfWidth, end, HousingHalfWidth)
                    : Rect.MinMaxRect(-HousingHalfWidth, start, HousingHalfWidth, end);
                art.Box(root, "Continuous belt housing", direction * ((start + end) * 0.5f) + Vector3.up * 0.59f,
                    new Vector3(_housing[lane].width, 0.15f, _housing[lane].height), steel);

                BuildArm(art, root, _input[lane], lane, direction, dark, tread, steel);
                BuildArm(art, root, _output[lane], lane, direction, dark, tread, steel);
            }

            Vector3 center = _junction.transform.position;
            art.Box(root, "Square switching table", center + Vector3.up * 0.81f, new Vector3(JunctionHalfWidth * 2f, 0.055f, JunctionHalfWidth * 2f), steel);
            art.Box(root, "Junction brass bearing", center + Vector3.up * 0.836f, new Vector3(0.65f, 0.02f, 0.65f), brass);
            _junctionLight = art.Box(root, "Direction signal", center + new Vector3(-0.39f, 0.863f, -0.39f),
                new Vector3(0.11f, 0.02f, 0.11f), _laneLights[0]).GetComponent<MeshRenderer>();
        }

        private void BuildArm(KevinGimmickScenery art, Transform root, KitchenStation[] arm,
            int lane, Vector3 direction, Material dark, Material tread, Material steel)
        {
            float sign = Mathf.Sign(Vector3.Dot(arm[0].transform.position, direction));
            float inner = 0.494f;
            for (int i = 0; i < arm.Length; i++)
            {
                Vector3 stationPosition = arm[i].transform.position;
                float distance = Mathf.Abs(Vector3.Dot(stationPosition, direction));
                float outer = i == arm.Length - 1 ? distance + 0.42f :
                    0.5f * (distance + Mathf.Abs(Vector3.Dot(arm[i + 1].transform.position, direction)));
                float center = (inner + outer) * 0.5f * sign;
                float length = outer - inner;
                Vector3 p = direction * center + Vector3.up * stationPosition.y;
                Transform segment = art.Group(root, "Belt " + arm[i].Spec.stationId, p);
                segment.localRotation = Quaternion.LookRotation(direction);
                art.Box(segment, "Rubber bed", new Vector3(0f, 0.818f, 0f), new Vector3(0.74f, 0.045f, length - 0.008f), dark);
                art.Box(segment, "Guide rail", new Vector3(-0.40f, 0.836f, 0f), new Vector3(0.07f, 0.05f, length - 0.008f), steel);
                art.Box(segment, "Guide rail", new Vector3(0.40f, 0.836f, 0f), new Vector3(0.07f, 0.05f, length - 0.008f), steel);
                art.Box(segment, lane == 0 ? "East indicator" : "North indicator",
                    new Vector3(0.40f, 0.869f, length * 0.26f), new Vector3(0.05f, 0.013f, 0.16f), _laneLights[lane]);

                var slats = new Transform[4];
                for (int slat = 0; slat < slats.Length; slat++)
                    slats[slat] = art.Box(segment, "Moving belt tread",
                        new Vector3(0f, 0.845f, (length - 0.07f) * ((slat + 0.5f) / slats.Length - 0.5f)),
                        new Vector3(0.675f, 0.012f, 0.055f), tread);
                _treads.Add(new Treads(slats, length - 0.07f));
                inner = outer;
            }
        }

        private void AnimateBelt()
        {
            float fraction = Mathf.Repeat(_elapsed, KevinKitchenRig.BeltTickSeconds) / KevinKitchenRig.BeltTickSeconds;
            foreach (var segment in _treads)
            {
                for (int i = 0; i < segment.Slats.Length; i++)
                {
                    float progress = Mathf.Repeat((i + 0.5f + fraction) / segment.Slats.Length, 1f) - 0.5f;
                    segment.Slats[i].localPosition = new Vector3(0f, 0.845f, progress * segment.RollLength);
                }
            }
            _junctionLight.sharedMaterial = _laneLights[_nextExitLane];
        }

        private readonly struct Glide
        {
            internal readonly KitchenStation Station;
            internal readonly KitchenItemView View;
            internal readonly Vector3 Offset;
            internal readonly float StartTime;

            internal Glide(KitchenStation station, KitchenItemView view, Vector3 offset, float startTime)
            {
                Station = station;
                View = view;
                Offset = offset;
                StartTime = startTime;
            }
        }

        private readonly struct Treads
        {
            internal readonly Transform[] Slats;
            internal readonly float RollLength;

            internal Treads(Transform[] slats, float rollLength)
            {
                Slats = slats;
                RollLength = rollLength;
            }
        }
    }
}
