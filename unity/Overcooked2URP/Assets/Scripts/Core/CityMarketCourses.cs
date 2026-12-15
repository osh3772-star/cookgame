using System;
using UnityEngine;

namespace Overcooked
{
    internal static class CityMarketCourses
    {
        public static string NormalizeKey(string input) => input switch
        {
            "3-1" or "story-3-1" or "city_market_plaza" => "story-3-1",
            "3-2" or "story-3-2" or "city_market_rooftop" => "story-3-2",
            "3-3" or "story-3-3" or "city_market_warehouse" => "story-3-3",
            "3-4" or "story-3-4" or "city_market_greenhouse" => "story-3-4",
            "3-5" or "story-3-5" or "city_market_station" => "story-3-5",
            "3-6" or "story-3-6" or "city_market_festival" => "story-3-6",
            _ => null
        };

        public static KitchenCourseSpec Build(string key) => key switch
        {
            "story-3-1" => MorningPlaza(),
            "story-3-2" => RooftopNoodles(),
            "story-3-3" => SortingWarehouse(),
            "story-3-4" => Greenhouse(),
            "story-3-5" => NightStation(),
            "story-3-6" => FestivalHall(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown City Market stage.")
        };

        public static string OpeningTip(string courseId) => courseId switch
        {
            "city_market_plaza" => Oc2Loc.T("가운데 작업대로 재료 전달"),
            "city_market_rooftop" => Oc2Loc.T("면 삶기 · 토핑 볶기"),
            "city_market_warehouse" => Oc2Loc.T("화살표 방향으로 가속"),
            "city_market_greenhouse" => Oc2Loc.T("반납 접시는 싱크대로"),
            "city_market_station" => Oc2Loc.T("배식대가 좌우로 이동"),
            "city_market_festival" => Oc2Loc.T("북쪽 선로에서 접시 회수"),
            _ => null
        };

        private static KitchenCourseSpec MorningPlaza() => Course(
            "story-3-1", "city_market_plaza", Oc2Loc.T("아침 채소 광장"),
            180f, (55, 180, 355), autoClean: true,
            new Vector3(-2.1f, 0f, 1.35f), new Vector3(2.1f, 0f, -1.35f),
            new[]
            {
                Recipe("tomato_salad", Oc2Loc.T("토마토 샐러드"), 40, "lettuce:chopped", "tomato:chopped"),
                Recipe("cucumber_salad", Oc2Loc.T("오이 샐러드"), 45, "lettuce:chopped", "cucumber:chopped")
            },
            new[]
            {
                Crate("lettuce", -4.8f, 2.8f), Crate("tomato", -3.6f, 2.8f), Crate("cucumber", -2.4f, 2.8f),
                Station("prep_west", StationKind.ChoppingBoard, -4.8f, 0.55f),
                Station("prep_north", StationKind.ChoppingBoard, 0f, 2.8f),
                Station("handoff_west", StationKind.Counter, -1.2f, 0f),
                Station("plate", StationKind.Counter, 0f, 0f, plate: true),
                Station("handoff_east", StationKind.Counter, 1.2f, 0f),
                Station("return", StationKind.PlateReturn, 4.8f, 2.8f, plate: true),
                Station("serve", StationKind.ServingPass, 4.8f, -0.6f),
                Station("trash", StationKind.TrashBin, 4.8f, -2.8f)
            });

        private static KitchenCourseSpec RooftopNoodles() => Course(
            "story-3-2", "city_market_rooftop", Oc2Loc.T("지붕 위 국수집"),
            220f, (70, 205, 395), autoClean: true,
            new Vector3(-2.75f, 0f, -0.5f), new Vector3(2.65f, 0f, 0.5f),
            new[]
            {
                Recipe("tomato_noodles", Oc2Loc.T("토마토 국수"), 55, "pasta:cooked", "tomato:cooked"),
                Recipe("mushroom_noodles", Oc2Loc.T("버섯 국수"), 60, "pasta:cooked", "mushroom:cooked")
            },
            new[]
            {
                Crate("pasta", -4.8f, -2.8f), Crate("tomato", -4.8f, 1.6f), Crate("mushroom", -4.8f, 2.8f),
                Station("prep", StationKind.ChoppingBoard, -3.6f, 2.8f),
                Station("pot", StationKind.StovePot, -2.45f, -2.8f),
                Station("prep_handoff", StationKind.Counter, -0.9f, 1.45f),
                Station("plate", StationKind.Counter, -0.9f, 0.25f, plate: true),
                Station("cook_handoff", StationKind.Counter, -0.9f, -0.95f),
                Station("pan_north", StationKind.StovePan, 1.15f, 2.8f),
                Station("pan_south", StationKind.StovePan, 1.15f, -2.8f),
                Station("return", StationKind.PlateReturn, 3.6f, -2.8f, plate: true),
                Station("serve", StationKind.ServingPass, 4.8f, 0f),
                Station("trash", StationKind.TrashBin, 4.8f, 2.8f),
                Station("extinguisher", StationKind.Counter, 3.6f, 2.8f, extinguisher: true)
            });

        private static KitchenCourseSpec SortingWarehouse()
        {
            var course = Course(
                "story-3-3", "city_market_warehouse", Oc2Loc.T("화물 분류장"),
                210f, (65, 220, 420), autoClean: true,
                new Vector3(-3.45f, 0f, 0.8f), new Vector3(3.45f, 0f, -0.8f),
                new[]
                {
                    Recipe("crispy_potato", Oc2Loc.T("감자 튀김"), 50, "potato:cooked"),
                    Recipe("crispy_chicken_salad", Oc2Loc.T("치킨 샐러드"), 65, "chicken:cooked", "lettuce:chopped")
                },
                new[]
                {
                    Crate("chicken", -4.8f, 2.8f), Crate("potato", -4.8f, 1.6f), Crate("lettuce", -4.8f, -2.8f),
                    Station("prep_north", StationKind.ChoppingBoard, -3.6f, 2.8f),
                    Station("prep_south", StationKind.ChoppingBoard, -3.6f, -2.8f),
                    Station("fryer_north", StationKind.Fryer, 0.65f, 2.8f),
                    Station("fryer_south", StationKind.Fryer, 0.65f, -2.8f),
                    Station("separator_west", StationKind.Counter, -1.95f, 0f),
                    Station("separator_mid", StationKind.Counter, -0.65f, 0f),
                    Station("plate", StationKind.Counter, 0.65f, 0f, plate: true),
                    Station("separator_east", StationKind.Counter, 1.95f, 0f),
                    Station("return", StationKind.PlateReturn, 3.6f, -2.8f, plate: true),
                    Station("serve", StationKind.ServingPass, 4.8f, 2.8f),
                    Station("trash", StationKind.TrashBin, 4.8f, -2.8f),
                    Station("extinguisher", StationKind.Counter, 2.55f, 2.8f, extinguisher: true)
                });
            course.floorBelts = new[]
            {
                Belt("outbound", 1.3f, 1.55f),
                Belt("inbound", -1.3f, -1.55f)
            };
            return course;
        }

        private static KitchenCourseSpec Greenhouse()
        {
            var course = Course(
                "story-3-4", "city_market_greenhouse", Oc2Loc.T("유리 온실 식당"),
                220f, (75, 230, 430), autoClean: false,
                new Vector3(-2.5f, 0f, -1f), new Vector3(2.65f, 0f, 1f),
                new[]
                {
                    Recipe("garden_mushroom", Oc2Loc.T("버섯과 잎채소"), 60, "mushroom:cooked", "lettuce:chopped"),
                    Recipe("garden_tomato", Oc2Loc.T("구운 토마토와 오이"), 65, "tomato:cooked", "cucumber:chopped")
                },
                new[]
                {
                    Crate("lettuce", -4.8f, -0.6f), Crate("cucumber", -4.8f, -1.8f),
                    Crate("tomato", -2.45f, 2.8f), Crate("mushroom", -3.65f, 2.8f),
                    Station("prep_north", StationKind.ChoppingBoard, -0.95f, 2.8f),
                    Station("prep_south", StationKind.ChoppingBoard, -3.1f, -2.8f),
                    Station("pan_north", StationKind.StovePan, 1.25f, 2.8f),
                    Station("pan_south", StationKind.StovePan, -0.8f, -2.8f),
                    Station("handoff", StationKind.Counter, -0.1f, 0f),
                    Station("plate", StationKind.Counter, 2.55f, 0f, plate: true),
                    Station("serve", StationKind.ServingPass, 4.8f, 2.8f),
                    Station("return", StationKind.PlateReturn, 4.8f, -2.8f),
                    Station("wash", StationKind.Sink, 3.6f, -2.8f),
                    Station("trash", StationKind.TrashBin, 4.8f, -0.5f),
                    Station("extinguisher", StationKind.Counter, 2.55f, 2.8f, extinguisher: true)
                });
            course.planterPositions = new[]
            {
                new Vector3(-1.55f, 0f, 0f),
                new Vector3(1.28f, 0f, 0f),
                new Vector3(1.28f, 0f, -1.35f)
            };
            return course;
        }

        private static KitchenCourseSpec NightStation()
        {
            var course = Course(
                "story-3-5", "city_market_station", Oc2Loc.T("막차 승강장"),
                225f, (80, 250, 465), autoClean: false,
                new Vector3(-2.15f, 0f, 0.55f), new Vector3(2.4f, 0f, 0.55f),
                new[]
                {
                    Recipe("fish_wrap", Oc2Loc.T("생선 채소 랩"), 65, "tortilla:prepared", "fish:cooked", "cucumber:chopped"),
                    Recipe("mushroom_wrap", Oc2Loc.T("버섯 채소 랩"), 70, "tortilla:prepared", "mushroom:cooked", "lettuce:chopped")
                },
                new[]
                {
                    Crate("fish", -4.8f, 2.8f), Crate("mushroom", -3.6f, 2.8f), Crate("tortilla", -2.4f, 2.8f),
                    Crate("cucumber", 2.4f, 2.8f), Crate("lettuce", 3.6f, 2.8f),
                    Station("prep_west", StationKind.ChoppingBoard, -4.8f, 0.85f),
                    Station("prep_east", StationKind.ChoppingBoard, 4.8f, 0.85f),
                    Station("pan_west", StationKind.StovePan, -1.05f, 1.4f),
                    Station("pan_east", StationKind.StovePan, 1.1f, 1.4f),
                    Station("plate", StationKind.Counter, 0f, -0.55f, plate: true),
                    Station("serve_cart", StationKind.ServingPass, -3.25f, -2.8f),
                    Station("return", StationKind.PlateReturn, 4.85f, -2.8f),
                    Station("wash", StationKind.Sink, 4.85f, -1.4f),
                    Station("trash", StationKind.TrashBin, -4.85f, -2.8f),
                    Station("extinguisher", StationKind.Counter, 0f, 2.8f, extinguisher: true)
                });
            course.cityShuttle = new CityShuttleSpec("serve_cart", 3.25f, 2.2f, 6f);
            return course;
        }

        private static KitchenCourseSpec FestivalHall()
        {
            var course = Course(
                "story-3-6", "city_market_festival", Oc2Loc.T("새벽 축제 식당"),
                245f, (90, 285, 530), autoClean: false,
                new Vector3(-2.25f, 0f, 0.75f), new Vector3(2.3f, 0f, -0.65f),
                new[]
                {
                    Recipe("crispy_chicken_rice", Oc2Loc.T("치킨 튀김 덮밥"), 75, "rice:cooked", "chicken:cooked", "lettuce:chopped"),
                    Recipe("shrimp_rice", Oc2Loc.T("새우 오이 덮밥"), 75, "rice:cooked", "shrimp:cooked", "cucumber:chopped")
                },
                new[]
                {
                    Crate("lettuce", -4.8f, 2.8f), Crate("chicken", -4.8f, 1.6f),
                    Crate("shrimp", 4.8f, 2.8f), Crate("cucumber", 4.8f, 1.6f), Crate("rice", -4.8f, -2.8f),
                    Station("prep_west", StationKind.ChoppingBoard, -4.8f, 0.05f),
                    Station("prep_east", StationKind.ChoppingBoard, 4.8f, 0.05f),
                    Station("return_cart", StationKind.PlateReturn, -3.25f, 2.8f),
                    Station("wash", StationKind.Sink, 4.8f, -1.45f),
                    Station("fryer", StationKind.Fryer, -1.4f, 0.1f),
                    Station("plate", StationKind.Counter, 0f, 0.1f, plate: true),
                    Station("pan", StationKind.StovePan, 1.4f, 0.1f),
                    Station("pot_west", StationKind.StovePot, -3.25f, -2.8f),
                    Station("pot_east", StationKind.StovePot, -1.9f, -2.8f),
                    Station("serve", StationKind.ServingPass, 2.95f, -2.8f),
                    Station("trash", StationKind.TrashBin, 4.8f, -2.8f),
                    Station("extinguisher", StationKind.Counter, 0.8f, -2.8f, extinguisher: true)
                });
            course.floorBelts = new[] { Belt("night_express", -1.28f, 1.35f) };
            course.cityShuttle = new CityShuttleSpec("return_cart", 3.25f, 2.6f, 6.5f);
            return course;
        }

        private static KitchenCourseSpec Course(
            string stageId, string courseId, string titleKo, float seconds, (int first, int second, int third) stars,
            bool autoClean, Vector3 firstSpawn, Vector3 secondSpawn, CourseRecipeSpec[] recipes, CourseStationSpec[] stations)
        {
            return new KitchenCourseSpec
            {
                stageId = stageId,
                courseId = courseId,
                titleKo = titleKo,
                theme = KitchenTheme.CityMarket,
                roundDurationSeconds = seconds,
                halfX = 5.58f,
                halfZ = 3.48f,
                gridStep = 0.94f,
                star1Threshold = stars.first,
                star2Threshold = stars.second,
                star3Threshold = stars.third,
                autoCleanReturnedPlates = autoClean,
                chef1Spawn = firstSpawn,
                chef2Spawn = secondSpawn,
                recipes = recipes,
                stations = stations
            };
        }

        private static CourseRecipeSpec Recipe(string id, string title, int points, params string[] tokens)
        {
            var icons = new string[tokens.Length];
            for (int i = 0; i < tokens.Length; i++)
            {
                string token = tokens[i];
                icons[i] = token switch
                {
                    "chicken:cooked" => "cooked_chicken",
                    "rice:cooked" => "cooked_rice",
                    "beef:cooked" => "cooked_beef",
                    null => "",
                    _ => token.IndexOf(':') < 0 ? token : token.Substring(0, token.IndexOf(':'))
                };
            }
            return new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, basePoints = points, orderDuration = 88f,
                requiredTokens = tokens, iconIds = icons
            };
        }

        private static CourseStationSpec Crate(string ingredient, float x, float z)
        {
            var station = Station("crate_" + ingredient, StationKind.Crate, x, z);
            station.crateIngredient = ingredient;
            station.labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(ingredient, out var label) ? label : ingredient;
            return station;
        }

        private static CourseStationSpec Station(
            string id, StationKind kind, float x, float z, bool plate = false, bool extinguisher = false)
        {
            return new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z),
                startsWithPlate = plate, startsWithExtinguisher = extinguisher,
                startsWithPot = kind == StationKind.StovePot,
                startsWithPan = kind == StationKind.StovePan,
                startsWithFryBasket = kind == StationKind.Fryer,
                labelKo = kind switch
                {
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.StovePot => Oc2Loc.T("냄비"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.Fryer => Oc2Loc.T("튀김기"),
                    StationKind.ServingPass => Oc2Loc.T("배식"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반납"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                }
            };
        }

        private static FloorBeltSpec Belt(string id, float z, float velocityX) => new FloorBeltSpec
        {
            beltId = id,
            center = new Vector3(0f, 0f, z),
            halfSize = new Vector2(2.78f, 0.51f),
            velocity = new Vector2(velocityX, 0f)
        };
    }
}
