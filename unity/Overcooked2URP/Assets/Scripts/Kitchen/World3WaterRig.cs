using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    public sealed class World3WaterRig : MonoBehaviour, IKitchenDynamicRig
    {
        // Final QA step 3: mostly north/south shear (west raft rides north, east
        // raft south, as in the captures) with a slight x separation, so at full
        // drift the seam is fully open and crossing waits for the next docking.
        private static readonly Vector2[] RaftDrift = { new Vector2(-0.55f, 0.95f), new Vector2(0.55f, -0.95f) };
        private static readonly Vector2 BowDrift = new Vector2(-0.95f, 1.45f);
        private static readonly Vector2 SternDrift = new Vector2(1.15f, -1.70f);
        private static readonly string[] RaftNames = { "Preparation raft", "Frying raft" };
        private static readonly string[] ShipNames = { "Bow", "Galley", "Stern" };
        private const float ChefRadius = 0.28f;
        private const float DeckEpsilon = 0.001f;

        private World3WaterArt _art;
        private Deck[] _decks;
        private bool _ship;
        private float _elapsed;

        internal sealed class Deck
        {
            public readonly Transform Pivot;
            public readonly Vector2 Home;
            public readonly Vector2 HalfSize;
            public Vector2 StepDelta { get; private set; }

            public Deck(Transform parent, string name, Vector2 center, Vector2 halfSize)
            {
                Pivot = new GameObject(name).transform;
                Pivot.SetParent(parent, false);
                Home = center;
                HalfSize = halfSize;
                MoveTo(center);
            }

            public void MoveTo(Vector2 center)
            {
                Vector3 target = new Vector3(center.x, 0f, center.y);
                Vector3 delta = target - Pivot.localPosition;
                StepDelta = new Vector2(delta.x, delta.z);
                Pivot.localPosition = target;
            }

            public bool Contains(Vector3 point) => Contains(point, false);
            public bool ContainedBeforeStep(Vector3 point) => Contains(point, true);

            private bool Contains(Vector3 point, bool beforeStep)
            {
                Vector3 offset = point - Pivot.position;
                if (beforeStep)
                {
                    offset.x += StepDelta.x;
                    offset.z += StepDelta.y;
                }
                return Mathf.Abs(offset.x) <= HalfSize.x + DeckEpsilon &&
                       Mathf.Abs(offset.z) <= HalfSize.y + DeckEpsilon;
            }

            public Vector3 Inset(Vector3 point, float margin)
            {
                Vector3 center = Pivot.position;
                return new Vector3(
                    Mathf.Clamp(point.x, center.x - HalfSize.x + margin, center.x + HalfSize.x - margin),
                    0f,
                    Mathf.Clamp(point.z, center.z - HalfSize.y + margin, center.z + HalfSize.y - margin));
            }
        }

        public void Initialize(KitchenCourseSpec course, IList<KitchenStation> stations)
        {
            _ship = course.courseId == World3WaterCourses.ShipCourseId;
            Vector2[] centers = _ship ? World3WaterCourses.ShipCenters : World3WaterCourses.RaftCenters;
            Vector2[] sizes = _ship ? World3WaterCourses.ShipHalfSizes : World3WaterCourses.RaftHalfSizes;
            string[] names = _ship ? ShipNames : RaftNames;
            _art = new World3WaterArt();
            _decks = new Deck[centers.Length];
            for (int i = 0; i < centers.Length; i++)
            {
                _decks[i] = new Deck(transform, names[i], centers[i], sizes[i]);
                BuildDeck(_decks[i], i);
            }

            foreach (var station in stations)
            {
                var deck = FindDeck(station.transform.position);
                if (deck != null) station.transform.SetParent(deck.Pivot, true);
            }
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_decks == null) return;
            _elapsed += dt;
            for (int i = 0; i < _decks.Length; i++)
            {
                Deck deck = _decks[i];
                deck.MoveTo(deck.Home + EvaluateDrift(i));
            }

            if (chefs == null) return;
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 position = chef.transform.position;
                Deck rider = null;
                foreach (var deck in _decks)
                {
                    if (!deck.ContainedBeforeStep(position)) continue;
                    rider = deck;
                    break;
                }

                if (rider == null)
                {
                    chef.transform.position = NearestDeckPosition(position, ChefRadius);
                    continue;
                }

                Vector3 carried = position + new Vector3(rider.StepDelta.x, 0f, rider.StepDelta.y);
                chef.transform.position = IsSafeForChef(carried, ChefRadius)
                    ? carried
                    : rider.Inset(carried, ChefRadius);
            }
        }

        private Vector2 EvaluateDrift(int index)
        {
            if (!_ship)
                return RaftDrift[index] * RepeatingDrift(_elapsed - 15f, 4.5f, 7.5f, 12f);
            if (index == 0)
                return BowDrift * RepeatingDrift(_elapsed - 49f, 5f, 7f, 14f);
            if (index == 2)
                return SternDrift * RepeatingDrift(_elapsed - 112f, 5f, 7f, 14f);
            return Vector2.zero;
        }

        private static float RepeatingDrift(float elapsed, float travel, float away, float docked)
        {
            if (elapsed <= 0f) return 0f;
            float phase = Mathf.Repeat(elapsed, travel * 2f + away + docked);
            if (phase <= travel) return Mathf.SmoothStep(0f, 1f, phase / travel);
            if (phase <= travel + away) return 1f;
            return Mathf.SmoothStep(1f, 0f, (phase - travel - away) / travel);
        }

        public bool IsWalkable(Vector3 worldPos) => FindDeck(worldPos) != null;
        public Transform GetSurfaceParent(Vector3 worldPos) => FindDeck(worldPos)?.Pivot;

        private Deck FindDeck(Vector3 point)
        {
            if (_decks == null) return null;
            foreach (var deck in _decks)
            {
                if (deck.Contains(point)) return deck;
            }
            return null;
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (!IsSafeForChef(prevPos, chefRadius))
                prevPos = FindDeck(prevPos)?.Inset(prevPos, chefRadius) ?? NearestDeckPosition(prevPos, chefRadius);

            if (CanWalkBetween(prevPos, nextPos, chefRadius)) return nextPos;

            Vector3 alongX = new Vector3(nextPos.x, 0f, prevPos.z);
            Vector3 alongZ = new Vector3(prevPos.x, 0f, nextPos.z);
            if (CanWalkBetween(prevPos, alongX, chefRadius)) return alongX;
            if (CanWalkBetween(prevPos, alongZ, chefRadius)) return alongZ;

            var currentDeck = FindDeck(prevPos);
            return currentDeck != null ? currentDeck.Inset(nextPos, chefRadius) : prevPos;
        }

        private bool CanWalkBetween(Vector3 start, Vector3 end, float radius)
        {
            int steps = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(start, end) / (radius * 0.5f)));
            for (int i = 1; i <= steps; i++)
            {
                if (!IsSafeForChef(Vector3.Lerp(start, end, (float)i / steps), radius)) return false;
            }
            return true;
        }

        private bool IsSafeForChef(Vector3 position, float radius)
        {
            return IsWalkable(position) &&
                   IsWalkable(position + Vector3.right * radius) && IsWalkable(position - Vector3.right * radius) &&
                   IsWalkable(position + Vector3.forward * radius) && IsWalkable(position - Vector3.forward * radius);
        }

        private Vector3 NearestDeckPosition(Vector3 point, float margin)
        {
            float nearestDistance = float.MaxValue;
            Vector3 nearest = point;
            foreach (var deck in _decks)
            {
                Vector3 candidate = deck.Inset(point, margin);
                float distance = (point - candidate).sqrMagnitude;
                if (distance >= nearestDistance) continue;
                nearestDistance = distance;
                nearest = candidate;
            }
            return nearest;
        }

        private void BuildDeck(Deck deck, int index)
        {
            Transform pivot = deck.Pivot;
            float x = deck.HalfSize.x;
            float z = deck.HalfSize.y;
            var trim = _art.Paint(_ship ? "#C58D56" : index == 0 ? "#548177" : "#D08D4A");
            var hull = _art.Paint(_ship ? "#433953" : "#604839");
            var edge = _art.Paint(_ship ? "#983F48" : "#806046");
            var planks = _ship
                ? new[] { _art.Paint("#BF966A"), _art.Paint("#AE825C"), _art.Paint("#C5A173"), _art.Paint("#D0AA7B") }
                : new[] { _art.Paint("#C9925D"), _art.Paint("#D4A370"), _art.Paint("#BF8557"), _art.Paint("#D7AF7A") };
            var iron = _art.Paint("#5D5F69", smoothness: 0.36f);
            var pin = _art.Paint("#EBD09C", smoothness: 0.46f);
            _art.Shape(pivot, "Deck slab", PrimitiveType.Cube, new Vector3(0f, -0.21f, 0f),
                new Vector3(2f * x, 0.29f, 2f * z), hull);
            _art.Shape(pivot, "Hull band", PrimitiveType.Cube, new Vector3(0f, -0.33f, 0f),
                new Vector3(2f * x + 0.07f, 0.12f, 2f * z + 0.04f), edge);

            int count = _ship ? 16 : 12;
            float plankWidth = 2f * x / count;
            for (int i = 0; i < count; i++)
            {
                float plankX = -x + (i + 0.5f) * plankWidth;
                _art.Shape(pivot, "Timber plank", PrimitiveType.Cube, new Vector3(plankX, -0.055f, 0f),
                    new Vector3(plankWidth - 0.012f, 0.11f, 2f * z - 0.025f), planks[(i * 5 + i / 3 + index) % planks.Length]);
            }

            if (_ship)
            {
                ShipDetails(pivot, index, x, z, hull, trim, edge, iron, pin);
                return;
            }

            int sign = index == 0 ? -1 : 1;
            _art.Shape(pivot, "Painted river side beam", PrimitiveType.Cube, new Vector3(sign * (x - 0.06f), -0.01f, 0f),
                new Vector3(0.13f, 0.19f, 2f * z + 0.07f), trim);
            for (int i = 0; i < 8; i++)
            {
                float logX = Mathf.Lerp(-x + 0.20f, x - 0.20f, i / 7f);
                float halfLength = z + (i == 0 || i == 7 ? 0.02f : 0.13f);
                _art.Rod(pivot, "Raft flotation log", new Vector3(logX, -0.27f, -halfLength),
                    new Vector3(logX, -0.27f, halfLength), 0.26f, planks[(i + 2) % planks.Length]);
            }
            for (int i = -1; i <= 1; i += 2)
            {
                _art.Shape(pivot, "Painted rafting end band", PrimitiveType.Cube, new Vector3(0f, -0.025f, i * (z - 0.05f)),
                    new Vector3(2f * x - 0.03f, 0.10f, 0.10f), trim);
                AddCleat(pivot, sign * (x - 0.18f), i * (z - 0.26f), iron, pin);
            }
        }

        private void ShipDetails(Transform pivot, int index, float x, float z, Material hull, Material trim, Material edge,
            Material iron, Material pin)
        {
            for (int side = -1; side <= 1; side += 2)
            {
                float railX = side * (x - 0.06f);
                _art.Shape(pivot, "Painted gunwale", PrimitiveType.Cube, new Vector3(railX, 0.06f, 0f),
                    new Vector3(0.13f, 0.27f, 2f * z - 0.06f), edge);
                _art.Shape(pivot, "Gunwale brass edge", PrimitiveType.Cube, new Vector3(railX, 0.21f, 0f),
                    new Vector3(0.16f, 0.055f, 2f * z - 0.07f), trim);
                AddCleat(pivot, side * (x - 0.18f), -z + 0.26f, iron, pin);
                AddCleat(pivot, side * (x - 0.18f), z - 0.26f, iron, pin);
            }

            if (index == 1) return;
            float sign = index == 0 ? 1f : -1f;
            Vector2[] cap = index == 0
                ? new[] { new Vector2(-x, z - 0.02f), new Vector2(x, z - 0.02f), new Vector2(0.82f, z + 0.91f), new Vector2(-0.82f, z + 0.91f) }
                : new[] { new Vector2(-x + 0.31f, -z - 0.45f), new Vector2(x - 0.31f, -z - 0.45f), new Vector2(x, -z + 0.02f), new Vector2(-x, -z + 0.02f) };
            _art.Prism(pivot, "Hull end", cap, -0.08f, -0.49f, hull);
            _art.Prism(pivot, "Hull carved paint", cap, 0.015f, -0.08f, edge);
            _art.Shape(pivot, "Hull end trim", PrimitiveType.Cube, new Vector3(0f, 0.04f, sign * (z + 0.11f)),
                new Vector3(2f * x - 0.10f, 0.06f, 0.12f), trim);
            if (index == 0) BuildMast(pivot, z + 0.47f, iron, trim);
            else BuildSternLamps(pivot, x, -z - 0.20f, iron);
        }

        private void AddCleat(Transform pivot, float x, float z, Material dark, Material bright)
        {
            _art.Shape(pivot, "Rope cleat", PrimitiveType.Cube, new Vector3(x, 0.055f, z),
                new Vector3(0.22f, 0.11f, 0.19f), dark);
            _art.Shape(pivot, "Cleat inlay", PrimitiveType.Cylinder, new Vector3(x, 0.115f, z),
                new Vector3(0.09f, 0.018f, 0.09f), bright);
        }

        private void BuildMast(Transform pivot, float z, Material iron, Material trim)
        {
            var sail = _art.Paint("#F1E3BD");
            var sailFold = _art.Paint("#D7BF96");
            var pennant = _art.Paint("#953F53");
            _art.Rod(pivot, "Short mast", new Vector3(0f, 0f, z), new Vector3(0f, 2.3f, z), 0.18f, trim);
            _art.Rod(pivot, "Yardarm", new Vector3(-0.95f, 1.80f, z), new Vector3(0.95f, 1.80f, z), 0.09f, iron);
            for (int i = 0; i < 3; i++)
            {
                _art.Shape(pivot, "Furled canvas", PrimitiveType.Cylinder,
                    new Vector3(0f, 1.70f - i * 0.11f, z - 0.07f + i * 0.07f),
                    new Vector3(0.13f, 0.74f - i * 0.11f, 0.13f), i % 2 == 0 ? sail : sailFold)
                    .transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            }
            _art.Shape(pivot, "Signal pennant", PrimitiveType.Cube, new Vector3(0.34f, 2.17f, z),
                new Vector3(0.60f, 0.24f, 0.045f), pennant);
            _art.Shape(pivot, "Pennant insignia", PrimitiveType.Cube, new Vector3(0.30f, 2.17f, z - 0.026f),
                new Vector3(0.14f, 0.14f, 0.035f), sail).transform.localRotation = Quaternion.Euler(0f, 0f, 45f);
        }

        private void BuildSternLamps(Transform pivot, float x, float z, Material iron)
        {
            for (int side = -1; side <= 1; side += 2)
            {
                Vector3 p = new Vector3(side * (x - 0.44f), 0f, z);
                _art.Rod(pivot, "Stern lamp stem", p, p + Vector3.up * 0.32f, 0.09f, iron);
                _art.Shape(pivot, "Stern lamp glass", PrimitiveType.Sphere, p + Vector3.up * 0.39f,
                    new Vector3(0.21f, 0.26f, 0.21f), _art.Paint("#FFC375", 0.85f));
                _art.Shape(pivot, "Stern lamp cap", PrimitiveType.Cylinder, p + Vector3.up * 0.52f,
                    new Vector3(0.26f, 0.045f, 0.26f), iron);
            }
        }

        private void OnDestroy() => _art?.Dispose();
    }
}
