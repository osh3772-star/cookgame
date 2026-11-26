using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    internal static class World6Air
    {
        private const string Airship = "world6-1";
        private const string Diner = "world6-4";
        private const string PortBurner = "airship_burner_port";
        private const string StarboardBurner = "airship_burner_starboard";
        private const string CannonIntake = "sky_cannon_intake";
        private const string CannonReceiver = "sky_cannon_receiver";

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
            Vector3 StationPosition(string id) => match.Stations.Find(s => s.Spec.stationId == id).transform.position;
            if (!airship)
                scenery.BuildCannon(StationPosition(CannonIntake), StationPosition(CannonReceiver));
            return new AirRig(match, environment, floors, scenery, airship);
        }

        private static KitchenCourseSpec BuildAirship()
        {
            var course = Course("story-6-1", Airship, "바람결 베이커리",
                (420, 520, 700, 0), new Vector3(-2.71f, 0f, -0.39f), new Vector3(2.53f, 0f, -0.40f),
                new[]
                {
                    Recipe("airship_vanilla_cake", "달걀 케이크", 103, 97f, "flour:cooked", "egg:prepared"),
                    Recipe("airship_chocolate_cake", "초콜릿 케이크", 124, 105f, "flour:cooked", "egg:prepared", "chocolate:chopped")
                },
                Crate("airship_flour", "flour", -2.67f, 1.91f),
                Crate("airship_egg", "egg", -3.83f, 1.91f),
                Crate("airship_chocolate", "chocolate", -3.45f, -2.50f),
                Station("airship_chop_west", StationKind.ChoppingBoard, -3.45f, 0.69f),
                Station("airship_chop_aft", StationKind.ChoppingBoard, -2.60f, -2.50f),
                Station("airship_trash", StationKind.TrashBin, 0.45f, -2.50f),
                Station("airship_mix_west", StationKind.Counter, -2.53f, -1.51f, plate: true),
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

        private static KitchenCourseSpec BuildDiner() => Course("story-6-4", Diner, "구름 정거장 식당",
            (140, 180, 260, 600), new Vector3(-3.27f, 0f, 0.36f), new Vector3(1.49f, 0f, 0.43f),
            new[]
            {
                Recipe("sky_burger", "스카이 버거", 78, 91f, "burger_bun:prepared", "beef:cooked"),
                Recipe("sky_tomato_pizza", "토마토 피자", 103, 103f, "dough:cooked", "tomato:chopped", "cheese:chopped"),
                Recipe("sky_lettuce_burger", "양상추 버거", 87, 101f, "burger_bun:prepared", "beef:cooked", "lettuce:chopped")
            },
            Crate("sky_dough", "dough", 4.11f, -2.36f),
            Crate("sky_bun", "burger_bun", 5.19f, -2.36f),
            Station(CannonIntake, StationKind.Counter, 4.87f, -0.80f, -70f),
            Station(CannonReceiver, StationKind.Counter, -1.65f, 0.08f),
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
            if (stage == "story-6-1")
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
            if (stage == "story-6-4")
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

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z)
        {
            var spec = Station(id, StationKind.Crate, x, z);
            spec.crateIngredient = ingredient;
            spec.labelKo = Oc2CourseData.IngredientLabelsKo[ingredient];
            return spec;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z,
            float yaw = 0f, bool plate = false, bool extinguisher = false)
        {
            return new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z), yawDeg = yaw,
                startsWithPlate = plate, startsWithPan = kind == StationKind.StovePan,
                startsWithExtinguisher = extinguisher,
                labelKo = kind switch
                {
                    StationKind.ChoppingBoard => "도마",
                    StationKind.PizzaOven => "화덕",
                    StationKind.StovePan => "프라이팬",
                    StationKind.ServingPass => "배식대",
                    StationKind.PlateReturn => "접시 반환",
                    StationKind.Sink => "싱크대",
                    StationKind.TrashBin => "쓰레기통",
                    _ => id == CannonIntake ? "재료 발사대" : id == CannonReceiver ? "재료 받침대" :
                         extinguisher ? "소화기" : "작업대"
                }
            };
        }

        private sealed class AirRig : IKitchenDynamicRig
        {
            private readonly KitchenMatchDirector _match;
            private readonly Transform _environment;
            private readonly Rect[] _floors;
            private readonly World6AirScenery _scenery;
            private readonly bool _airship;
            private readonly KitchenStation _intake;
            private readonly KitchenStation _receiver;
            private float _elapsed;
            private float _charge;
            private KitchenItemView _loadedView;
            private KitchenThrownItem _flight;

            public AirRig(KitchenMatchDirector match, Transform environment, Rect[] floors,
                World6AirScenery scenery, bool airship)
            {
                _match = match;
                _environment = environment;
                _floors = floors;
                _scenery = scenery;
                _airship = airship;
                if (!airship)
                    (_intake, _receiver) = (FindStation(CannonIntake), FindStation(CannonReceiver));
            }

            private KitchenStation FindStation(string id) => _match.Stations.Find(s => s.Spec.stationId == id);

            public void Step(float dt, IList<ChefController> chefs)
            {
                _elapsed += dt;
                _scenery.Animate(_elapsed);
                // The airship has no scheduled burner fires; only the diner runs a device (its cannon).
                if (!_airship) TickCannon(dt);
            }

            private void TickCannon(float dt)
            {
                var candidate = _intake.ItemView;
                if (candidate != _loadedView)
                {
                    _loadedView = candidate;
                    _charge = 0f;
                }
                if (candidate == null || candidate.Data.kind != HeldItemKind.Ingredient ||
                    _receiver.Item != null || (_flight != null && !_flight.IsResolved))
                {
                    _charge = 0f;
                    _scenery.SetCannonCharge(0f);
                    return;
                }

                const float chargeSeconds = 0.45f;
                _charge += dt;
                _scenery.SetCannonCharge(Mathf.Clamp01(_charge / chargeSeconds));
                if (_charge < chargeSeconds) return;

                var payload = _intake.TakeItemView();
                if (payload == null) return;
                var start = _scenery.CannonMuzzle;
                _flight = _match.SpawnThrownItem(payload.Data, start, _receiver.transform.position);
                Object.Destroy(payload.gameObject);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, start, Oc2Palette.CloudPuffWhite);
                Oc2AudioDirector.Instance.PlaySfx("plate_place_01", 0.8f, 0.25f);
            }

            public bool IsWalkable(Vector3 p)
            {
                foreach (Rect area in _floors)
                {
                    if (p.x >= area.xMin && p.x <= area.xMax && p.z >= area.yMin && p.z <= area.yMax)
                        return true;
                }
                return false;
            }

            public Transform GetSurfaceParent(Vector3 p) => IsWalkable(p) ? _environment : null;

            public Vector3 ClampPosition(Vector3 previous, Vector3 next, float radius)
            {
                bool Walkable(float x, float z)
                {
                    var p = new Vector3(x, 0f, z);
                    return IsWalkable(p) && IsWalkable(p + Vector3.right * radius) &&
                        IsWalkable(p - Vector3.right * radius) && IsWalkable(p + Vector3.forward * radius) &&
                        IsWalkable(p - Vector3.forward * radius);
                }

                int samples = Mathf.Max(1, Mathf.CeilToInt(Vector3.Distance(previous, next) / 0.18f));
                Vector3 safe = previous;
                for (int i = 1; i <= samples; i++)
                    safe = World4RigUtil.SlideClamp(safe, Vector3.Lerp(previous, next, (float)i / samples), Walkable);
                return safe;
            }
        }
    }
}
