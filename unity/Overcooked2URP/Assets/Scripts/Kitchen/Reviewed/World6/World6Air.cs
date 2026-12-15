using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal static class World6Air
    {
        private const string Airship = "world8-1";
        private const string Diner = "world8-4";
        private const string PortBurner = "airship_burner_port";
        private const string StarboardBurner = "airship_burner_starboard";
        internal const string JoystickStation = "sky_joystick";
        internal const string DoughCrate = "sky_dough";
        internal const string BunCrate = "sky_bun";
        internal const string PepperoniCrate = "sky_pepperoni";

        // The diner crate platform: a deck sliding along X between the west
        // dock (overlapping the main floor) and its east home over the annex.
        internal static readonly Vector2 CrateDeckHome = new Vector2(4.65f, -1.73f);
        internal const float CrateDeckWestX = 3.30f;
        internal static readonly Vector2 CrateDeckHalf = new Vector2(1.13f, 1.45f);

        private static readonly Rect[] AirshipFloors =
        {
            Rect.MinMaxRect(-4.05f, -2.36f, 5.76f, 2.66f),
            Rect.MinMaxRect(-3.76f, -3.25f, 0.95f, -1.94f),
            Rect.MinMaxRect(-2.0f, 2.38f, 2.75f, 3.25f),
            // Split-deck layout: both ovens sit on their own west annex deck,
            // joined to the main deck by the vertical conveyor strip (last rect).
            Rect.MinMaxRect(-6.55f, -1.55f, -4.95f, 1.55f),
            Rect.MinMaxRect(-4.95f, -1.55f, -4.05f, 1.55f)
        };

        private static readonly Rect[] DinerFloors =
        {
            Rect.MinMaxRect(-5.82f, -2.57f, 2.92f, 2.98f),
            Rect.MinMaxRect(3.65f, -3.18f, 5.91f, -0.28f),
            Rect.MinMaxRect(2.61f, -1.86f, 3.99f, -0.06f)
        };

        internal static KitchenCourseSpec Build(int stage) => stage switch
        {
            1 => BuildAirship(),
            4 => BuildDiner(),
            _ => throw new System.ArgumentOutOfRangeException(nameof(stage))
        };

        internal static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform environment,
            Oc2AssetCatalog catalog, Light key, Light fill)
        {
            bool airship = match.Course.courseId == Airship;
            Rect[] floors = airship ? AirshipFloors : DinerFloors;
            var scenery = environment.gameObject.AddComponent<World6AirScenery>();
            scenery.Build(floors, airship, catalog, key, fill);
            var rig = new AirRig(match, environment, floors, scenery, airship);
            if (!airship)
                scenery.BuildCrateDeck(rig.CrateDeck.Pivot, rig.CrateDeck.HalfSize,
                    new Vector2(CrateDeckWestX, CrateDeckHome.x), CrateDeckHome.y);
            return rig;
        }

        private static KitchenCourseSpec BuildAirship()
        {
            var course = Course("story-8-1", Airship, Oc2Loc.T("바람결 베이커리"),
                (420, 520, 700, 0), new Vector3(-2.71f, 0f, -0.39f), new Vector3(2.53f, 0f, -0.40f),
                new[]
                {
                    // Final QA step 4: the bakery serves mixer-made cakes —
                    // honey is the documented base cake, with carrot and
                    // chocolate variants (the capture shows honey, carrot and
                    // a mixing bowl on this deck).
                    // Ticket icons are the batter ingredients, not the
                    // served dish ids - the dish ids have no sprite artwork
                    // and fell back to the pale plate sprite (see World6Alien).
                    Recipe("airship_honey_cake", Oc2Loc.T("꿀 케이크"), 110, 97f,
                        new[] { "cake_honey:cooked" }, new[] { "flour", "egg", "honey" }),
                    Recipe("airship_carrot_cake", Oc2Loc.T("당근 케이크"), 118, 105f,
                        new[] { "cake_carrot:cooked" }, new[] { "flour", "egg", "carrot" }),
                    Recipe("airship_chocolate_cake", Oc2Loc.T("초콜릿 케이크"), 124, 105f,
                        new[] { "cake_chocolate:cooked" }, new[] { "flour", "egg", "chocolate" })
                },
                Crate("airship_flour", "flour", -2.67f, 1.91f),
                Crate("airship_egg", "egg", -3.83f, 1.91f),
                Crate("airship_chocolate", "chocolate", -3.45f, -2.50f),
                Crate("airship_honey", "honey", -1.55f, 1.91f),
                Crate("airship_carrot", "carrot", 1.45f, 1.91f),
                Station("airship_chop_west", StationKind.ChoppingBoard, -3.45f, 0.69f),
                Station("airship_chop_aft", StationKind.ChoppingBoard, -2.60f, -2.50f),
                Station("airship_trash", StationKind.TrashBin, 0.45f, -2.50f),
                Station("airship_mix_west", StationKind.Mixer, -2.53f, -1.51f, mixer: true),
                Station("airship_mix_aft", StationKind.Counter, -0.90f, -2.50f, plate: true),
                Station("airship_extinguisher_port", StationKind.Counter, -1.75f, -2.50f, extinguisher: true),
                Station(PortBurner, StationKind.PizzaOven, -6.05f, 0.74f, 90f),
                Station(StarboardBurner, StationKind.PizzaOven, -6.05f, -0.74f, 90f),
                Station("airship_cooling", StationKind.Counter, 2.58f, 2.02f, plate: true),
                Station("airship_extinguisher_starboard", StationKind.Counter, 3.68f, -1.66f, extinguisher: true),
                Station("airship_serve", StationKind.ServingPass, 4.98f, 1.91f, -90f),
                Station("airship_return", StationKind.PlateReturn, 4.98f, 0.69f, -90f),
                Station("airship_sink", StationKind.Sink, 4.98f, -0.56f, -90f));
            course.halfX = 6.60f;
            // Prep course (reference D 3.3): round clock holds until first serve.
            course.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            // Vertical conveyor strip between the oven annex and the main deck;
            // chefs standing on it are carried south (same FloorBeltSpec pattern as 6-5).
            course.floorBelts = new[]
            {
                new FloorBeltSpec
                {
                    beltId = "world6_airship_belt",
                    center = new Vector3(-4.50f, 0f, 0f),
                    halfSize = new Vector2(0.45f, 1.55f),
                    velocity = new Vector2(0f, -1.6f)
                }
            };
            return course;
        }

        private static KitchenCourseSpec BuildDiner() => Course("story-8-4", Diner, Oc2Loc.T("구름 정거장 식당"),
            (140, 180, 260, 600), new Vector3(-3.27f, 0f, 0.36f), new Vector3(1.49f, 0f, 0.43f),
            new[]
            {
                Recipe("sky_burger", Oc2Loc.T("스카이 버거"), 78, 91f, "burger_bun:prepared", "beef:cooked"),
                Recipe("sky_tomato_pizza", Oc2Loc.T("토마토 피자"), 103, 103f, "dough:cooked", "tomato:chopped", "cheese:chopped"),
                Recipe("sky_lettuce_burger", Oc2Loc.T("양상추 버거"), 87, 101f, "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "cheese:chopped"),
                // Final QA step 4: chicken pizza and the lettuce + tomato
                // burger were missing from the menu. Closing-QA follow-up:
                // the captured tickets show the chicken pizza WITH tomato
                // and the lettuce + tomato burger WITH beef, plus a
                // pepperoni pizza (dough / tomato / cheese / pepperoni)
                // that was not served at all — its crate rides the deck.
                // Second follow-up: across every captured 6-4 ticket the
                // lettuce burger only ever appears WITH cheese (bun /
                // lettuce / beef / cheese) and never without, so the
                // lettuce burger itself carries cheese:chopped.
                Recipe("sky_chicken_pizza", Oc2Loc.T("닭고기 피자"), 108, 103f, "dough:cooked", "tomato:chopped", "cheese:chopped", "chicken:chopped"),
                Recipe("sky_pepperoni_pizza", Oc2Loc.T("페퍼로니 피자"), 110, 103f, "dough:cooked", "tomato:chopped", "cheese:chopped", "pepperoni:chopped"),
                Recipe("sky_garden_burger", Oc2Loc.T("양상추 토마토 버거"), 80, 95f, "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped")
            },
            Crate(DoughCrate, "dough", 4.11f, -2.36f),
            Crate(BunCrate, "burger_bun", 5.19f, -2.36f),
            Crate(PepperoniCrate, "pepperoni", 4.65f, -1.10f),
            Station("sky_work_counter", StationKind.Counter, -1.65f, 0.08f),
            Station(JoystickStation, StationKind.Joystick, -5.03f, 0.92f),
            Crate("sky_chicken", "chicken", 1.63f, -1.85f),
            Crate("sky_tomato", "tomato", -5.02f, -1.85f),
            Crate("sky_cheese", "cheese", -3.90f, -1.85f),
            Crate("sky_beef", "beef", -2.78f, -1.85f),
            Crate("sky_lettuce", "lettuce", -1.63f, -1.85f),
            Station("sky_chop_port", StationKind.ChoppingBoard, -5.03f, 2.21f),
            Station("sky_chop_starboard", StationKind.ChoppingBoard, -3.91f, 2.21f),
            Station("sky_oven_port", StationKind.PizzaOven, -2.80f, 2.21f, 0f),
            Station("sky_oven_starboard", StationKind.PizzaOven, -1.68f, 2.21f, 0f),
            Station("sky_pan_port", StationKind.StovePan, -0.55f, 2.21f),
            Station("sky_pan_starboard", StationKind.StovePan, 0.58f, 2.21f),
            Station("sky_tray_left", StationKind.Counter, -4.92f, 0.26f, plate: true),
            Station("sky_tray_right", StationKind.Counter, 0.16f, -0.13f, plate: true),
            Station("sky_extinguisher", StationKind.Counter, 0.44f, -1.83f, extinguisher: true),
            Station("sky_trash", StationKind.TrashBin, -0.64f, -1.83f),
            Station("sky_serve", StationKind.ServingPass, 2.16f, 2.19f, -90f),
            Station("sky_return", StationKind.PlateReturn, 1.08f, 2.21f),
            Station("sky_sink", StationKind.Sink, 2.13f, 1.05f, -90f));

        private static KitchenCourseSpec Course(string stage, string id, string title,
            (int one, int two, int three, int four) stars, Vector3 first, Vector3 second,
            CourseRecipeSpec[] recipes, params CourseStationSpec[] stations)
        {
            var spec = new KitchenCourseSpec
            {
                stageId = stage, courseId = id, titleKo = title, theme = KitchenTheme.World6,
                roundDurationSeconds = 240f, halfX = 6.12f, halfZ = 3.42f, gridStep = 0.82f,
                star1Threshold = stars.one, star2Threshold = stars.two,
                star3Threshold = stars.three, star4Threshold = stars.four,
                chef1Spawn = first, chef2Spawn = second, recipes = recipes, stations = stations
            };
            if (stage == "story-8-1")
            {
                // The captured two-player result card documents only three
                // values (420/520/700) and which tier is missing is
                // unconfirmed, so the two-player entry carries star4 = 0 and
                // the fourth star stays a follow-up measurement item
                // (final QA step 0-B).
                spec.starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 2, star1Threshold = stars.one, star2Threshold = stars.two, star3Threshold = stars.three, star4Threshold = 0 }
                };
            }
            if (stage == "story-8-4")
            {
                // Solo star set evidenced by captured screens (moved here from
                // Oc2CourseData.ApplyPlayerCountStarOverrides when the native
                // World 6 specs landed).
                spec.starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = stars.one, star2Threshold = stars.two, star3Threshold = stars.three, star4Threshold = stars.four }
                };
            }
            return spec;
        }

        private static CourseRecipeSpec Recipe(string id, string label, int points, float duration, params string[] tokens)
        {
            var icons = new string[tokens.Length];
            for (int i = 0; i < tokens.Length; i++)
                icons[i] = tokens[i] == "beef:cooked" ? "cooked_beef" : tokens[i].Substring(0, tokens[i].IndexOf(':'));
            return new CourseRecipeSpec
            {
                recipeId = id, titleKo = label, basePoints = points, orderDuration = duration,
                requiredTokens = tokens, iconIds = icons
            };
        }

        private static CourseRecipeSpec Recipe(string id, string label, int points, float duration,
            string[] tokens, string[] icons)
            => new CourseRecipeSpec
            {
                recipeId = id, titleKo = label, basePoints = points, orderDuration = duration,
                requiredTokens = tokens, iconIds = icons
            };

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z)
        {
            var spec = Station(id, StationKind.Crate, x, z);
            spec.crateIngredient = ingredient;
            spec.labelKo = Oc2CourseData.IngredientLabelsKo[ingredient];
            return spec;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z,
            float yaw = 0f, bool plate = false, bool extinguisher = false, bool mixer = false)
        {
            return new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z), yawDeg = yaw,
                startsWithPlate = plate, startsWithPan = kind == StationKind.StovePan,
                startsWithExtinguisher = extinguisher, startsWithMixingBowl = mixer,
                labelKo = kind switch
                {
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.PizzaOven => Oc2Loc.T("화덕"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.ServingPass => Oc2Loc.T("배식대"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반환"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    StationKind.Mixer => Oc2Loc.T("믹서"),
                    StationKind.Joystick => Oc2Loc.T("재료판 조이스틱"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                }
            };
        }

        private sealed class AirRig : IKitchenDynamicRig, IJoystickRig, IThrowBarrierRig
        {
            private const float PlatformSpeed = 0.85f;
            private const float ChefRadius = 0.28f;
            // The tall walls flanking the airship's conveyor strip: throws may
            // not cross either wall line inside the belt's Z span (step 4).
            private static readonly float[] WallX = { -4.95f, -4.05f };
            private const float WallZMin = -1.55f;
            private const float WallZMax = 1.55f;

            private readonly KitchenMatchDirector _match;
            private readonly Transform _environment;
            private readonly Rect[] _floors;
            private readonly World6AirScenery _scenery;
            private readonly bool _airship;
            private float _elapsed;
            private Vector2 _deckPos;

            internal World3WaterRig.Deck CrateDeck { get; }

            public AirRig(KitchenMatchDirector match, Transform environment, Rect[] floors,
                World6AirScenery scenery, bool airship)
            {
                _match = match;
                _environment = environment;
                _floors = floors;
                _scenery = scenery;
                _airship = airship;
                if (!airship)
                {
                    CrateDeck = new World3WaterRig.Deck(environment, "Crate platform", CrateDeckHome, CrateDeckHalf);
                    _deckPos = CrateDeckHome;
                    FindStation(DoughCrate)?.transform.SetParent(CrateDeck.Pivot, true);
                    FindStation(BunCrate)?.transform.SetParent(CrateDeck.Pivot, true);
                    FindStation(PepperoniCrate)?.transform.SetParent(CrateDeck.Pivot, true);
                }
            }

            private KitchenStation FindStation(string id) => _match.Stations.Find(s => s.Spec.stationId == id);

            // The west lever slides the crate platform along its rail: push
            // left and the platform comes to the main deck, push right and it
            // returns to the annex dock.
            public void DriveJoystick(ChefController chef, KitchenStation station, Vector2 input, float dt)
            {
                if (CrateDeck == null || station == null || station.Spec.stationId != JoystickStation) return;
                _deckPos.x = Mathf.Clamp(_deckPos.x + input.x * PlatformSpeed * dt, CrateDeckWestX, CrateDeckHome.x);
            }

            public bool CanThrowAcross(Vector3 from, Vector3 to) =>
                !_airship || !CrossesWall(from, to, out _, out _);

            public Vector3 ClampThrowLanding(Vector3 from, Vector3 land)
            {
                if (!_airship) return land;
                if (!CrossesWall(from, land, out float wallX, out float crossZ)) return land;
                float dir = Mathf.Sign(land.x - from.x);
                return new Vector3(wallX - dir * 0.35f, land.y, Mathf.Clamp(crossZ, WallZMin + 0.05f, WallZMax - 0.05f));
            }

            private static bool CrossesWall(Vector3 from, Vector3 to, out float wallX, out float crossZ)
            {
                wallX = 0f;
                crossZ = 0f;
                float bestT = float.MaxValue;
                foreach (float wx in WallX)
                {
                    float dx = to.x - from.x;
                    if (Mathf.Abs(dx) < 0.0001f) continue;
                    float t = (wx - from.x) / dx;
                    if (t <= 0f || t >= 1f || t >= bestT) continue;
                    float z = Mathf.Lerp(from.z, to.z, t);
                    if (z < WallZMin || z > WallZMax) continue;
                    bestT = t;
                    wallX = wx;
                    crossZ = z;
                }
                return bestT != float.MaxValue;
            }

            public void Step(float dt, IList<ChefController> chefs)
            {
                _elapsed += dt;
                _scenery.Animate(_elapsed);
                if (CrateDeck == null) return;

                CrateDeck.MoveTo(_deckPos);
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    Vector3 position = chef.transform.position;
                    if (!CrateDeck.ContainedBeforeStep(position)) continue;
                    if (OnFixedFloor(position)) continue;
                    Vector3 carried = position + new Vector3(CrateDeck.StepDelta.x, 0f, CrateDeck.StepDelta.y);
                    chef.transform.position = IsWalkable(carried) ? carried : CrateDeck.Inset(carried, ChefRadius);
                }
            }

            private bool OnFixedFloor(Vector3 p)
            {
                foreach (Rect area in _floors)
                {
                    if (p.x >= area.xMin && p.x <= area.xMax && p.z >= area.yMin && p.z <= area.yMax)
                        return true;
                }
                return false;
            }

            public bool IsWalkable(Vector3 p)
            {
                if (CrateDeck != null && CrateDeck.Contains(p)) return true;
                return OnFixedFloor(p);
            }

            public Transform GetSurfaceParent(Vector3 p)
            {
                if (CrateDeck != null && CrateDeck.Contains(p)) return CrateDeck.Pivot;
                return IsWalkable(p) ? _environment : null;
            }

            // Cached delegate + radius field: the local function allocated a
            // closure per call and a delegate per sample, every frame per chef.
            private float _clampRadius;
            private System.Func<float, float, bool> _walkable;

            private bool WalkableXZ(float x, float z)
            {
                var p = new Vector3(x, 0f, z);
                float radius = _clampRadius;
                return IsWalkable(p) && IsWalkable(p + Vector3.right * radius) &&
                    IsWalkable(p - Vector3.right * radius) && IsWalkable(p + Vector3.forward * radius) &&
                    IsWalkable(p - Vector3.forward * radius);
            }

            public Vector3 ClampPosition(Vector3 previous, Vector3 next, float radius)
            {
                _clampRadius = radius;
                var Walkable = _walkable ??= WalkableXZ;

                int samples = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(previous, next) / 0.18f));
                Vector3 safe = previous;
                for (int i = 1; i <= samples; i++)
                    safe = World4RigUtil.SlideClamp(safe, Vector3.Lerp(previous, next, (float)i / samples), Walkable);
                return safe;
            }
        }
    }
}
