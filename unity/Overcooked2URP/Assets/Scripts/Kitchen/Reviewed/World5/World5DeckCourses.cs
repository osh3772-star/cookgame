using System;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal static class World5DeckCourses
    {
        internal const string PondCourseId = "course_story_7_1_pond";
        internal const string BalloonCourseId = "course_story_7_2_balloon";
        internal const string MineCourseId = "course_story_7_3_mine";
        internal const string PondPlateStation = "pond_raft_plates";
        internal const string MinePlateStation = "mine_rail_plate";
        internal const string PortBurner = "balloon_pan_port";
        internal const string StarboardBurner = "balloon_pan_starboard";

        internal static readonly Rect[] PondBanks =
        {
            Rect.MinMaxRect(-5.9f, -3.24f, -1.65f, 3.25f),
            Rect.MinMaxRect(1.65f, -3.24f, 5.9f, 3.25f),
            Rect.MinMaxRect(-2.05f, 2.16f, 2.05f, 3.25f)
        };
        internal static readonly Vector2 PondRaftWest = new Vector2(-0.90f, -0.72f);
        internal static readonly Vector2 PondRaftEast = new Vector2(0.90f, -0.72f);
        internal static readonly Vector2 PondRaftHalf = new Vector2(0.78f, 1.36f);

        internal static readonly Rect[] BalloonDecks =
        {
            Rect.MinMaxRect(-2.78f, -3.22f, 5.68f, 3.22f),
            Rect.MinMaxRect(-6.03f, -1.72f, -3.48f, 2.02f),
            Rect.MinMaxRect(-3.76f, -0.55f, -2.46f, 0.62f)
        };

        internal static readonly Rect[] MinePlatforms =
        {
            Rect.MinMaxRect(-6.12f, -3.02f, -2.15f, 2.78f),
            Rect.MinMaxRect(2.20f, -2.76f, 6.12f, 3.28f),
            Rect.MinMaxRect(-2.48f, 2.08f, 2.55f, 3.25f)
        };
        internal static readonly Vector2 MineCartWest = new Vector2(-1.13f, -0.74f);
        internal static readonly Vector2 MineCartEast = new Vector2(1.18f, -0.74f);
        internal static readonly Vector2 MineCartHalf = new Vector2(1.52f, 1.34f);

        internal static KitchenCourseSpec Build(string key) => key switch
        {
            "story-7-1" => Pond(),
            "story-7-2" => Balloon(),
            "story-7-3" => Mine(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown World 5 deck course.")
        };

        internal static string OpeningTip(string id) => id switch
        {
            PondCourseId => Oc2Loc.T("조이스틱으로 뗏목 조작"),
            BalloonCourseId => Oc2Loc.T("바닥 화재는 소화기로"),
            MineCourseId => Oc2Loc.T("조이스틱으로 광차 조작"),
            _ => null
        };

        private static KitchenCourseSpec Pond() => Course("story-7-1", PondCourseId, Oc2Loc.T("연못 스시 식당"),
            (240, 300, 420, 700), new Vector3(-3.35f, 0f, -0.46f), new Vector3(3.53f, 0f, -0.42f),
            new[]
            {
                Dish("pond_fish_maki", Oc2Loc.T("생선 김초밥"), 83, "rice:cooked", "fish:chopped", "nori:prepared"),
                Dish("pond_cucumber_maki", Oc2Loc.T("오이 김초밥"), 80, "rice:cooked", "cucumber:chopped", "nori:prepared"),
                // Final QA step 4: the combined fish + cucumber maki was missing.
                Dish("pond_fish_cucumber_maki", Oc2Loc.T("생선 오이 김초밥"), 95, "rice:cooked", "fish:chopped", "cucumber:chopped", "nori:prepared"),
                Dish("pond_burger", Oc2Loc.T("클래식 버거"), 68, "burger_bun:prepared", "beef:cooked")
            },
            Crate("pond_rice", "rice", -5.22f, -2.41f),
            Crate("pond_nori", "nori", -4.12f, -2.41f),
            Crate("pond_bun", "burger_bun", -3.02f, -2.41f),
            Station("pond_pot_lower", StationKind.StovePot, -5.23f, -1.24f),
            Station("pond_pan", StationKind.StovePan, -4.13f, -1.24f),
            Station("pond_pot_upper", StationKind.StovePot, -5.23f, -0.15f),
            Station("pond_prep_west", StationKind.Counter, -4.18f, 1.24f),
            Station("pond_extinguisher", StationKind.Counter, -5.22f, 1.19f, extinguisher: true),
            Station("pond_trash", StationKind.TrashBin, -5.22f, 2.41f),
            Crate("pond_fish", "fish", 5.17f, -2.41f),
            Crate("pond_cucumber", "cucumber", 4.08f, -2.41f),
            Crate("pond_beef", "beef", 2.98f, -2.41f),
            Station("pond_chop_lower", StationKind.ChoppingBoard, 5.17f, -1.24f),
            Station("pond_chop_upper", StationKind.ChoppingBoard, 5.17f, -0.14f),
            Station("pond_plate_east", StationKind.Counter, 4.06f, 1.19f, plate: true),
            Station("pond_sink", StationKind.Sink, 5.17f, 1.19f),
            Station("pond_serve", StationKind.ServingPass, 5.17f, 2.41f),
            Station("pond_joystick", StationKind.Joystick, -3.02f, 1.24f),
            Station(PondPlateStation, StationKind.PlateReturn, PondRaftWest.x, 0.31f, plate: true));

        private static KitchenCourseSpec Balloon() => Course("story-7-2", BalloonCourseId, Oc2Loc.T("버너 열기구 갑판"),
            (180, 220, 300, 580), new Vector3(-0.53f, 0f, -0.94f), new Vector3(3.36f, 0f, 0.96f),
            new[]
            {
                Dish("balloon_burger", Oc2Loc.T("클래식 버거"), 68, "burger_bun:prepared", "beef:cooked"),
                Dish("balloon_cheeseburger", Oc2Loc.T("치즈버거"), 79, "burger_bun:prepared", "beef:cooked", "cheese:chopped"),
                Dish("balloon_garden_burger", Oc2Loc.T("양상추 버거"), 83, "burger_bun:prepared", "beef:cooked", "lettuce:chopped"),
                // Final QA step 4: the two side salads were missing tickets.
                Dish("balloon_tomato_salad", Oc2Loc.T("토마토 샐러드"), 62, "tomato:chopped", "lettuce:chopped"),
                Dish("balloon_cheese_salad", Oc2Loc.T("치즈 샐러드"), 66, "cheese:chopped", "lettuce:chopped")
            },
            Crate("balloon_tomato", "tomato", -0.90f, -2.42f),
            Crate("balloon_bun", "burger_bun", -1.98f, 2.49f),
            Crate("balloon_beef", "beef", -0.86f, 2.49f),
            Crate("balloon_cheese", "cheese", 0.26f, 2.49f),
            Crate("balloon_lettuce", "lettuce", 1.38f, 2.49f),
            Station("balloon_chop_fore", StationKind.ChoppingBoard, 2.63f, 2.49f),
            Station("balloon_chop_side", StationKind.ChoppingBoard, 4.88f, 1.91f),
            Station(PortBurner, StationKind.StovePan, -0.68f, 0.42f),
            Station(StarboardBurner, StationKind.StovePan, 0.54f, 0.42f),
            Station("balloon_pan_spare", StationKind.StovePan, 4.88f, 0.67f, -90f),
            Station("balloon_plate_main", StationKind.Counter, 1.77f, 0.42f, plate: true),
            Station("balloon_plate_annex", StationKind.Counter, -4.89f, 1.19f, plate: true),
            Station("balloon_sink", StationKind.Sink, -2.04f, -2.42f),
            Station("balloon_trash", StationKind.TrashBin, 1.32f, -2.42f),
            Station("balloon_ext_fore", StationKind.Counter, 3.76f, 2.49f, extinguisher: true),
            Station("balloon_ext_aft", StationKind.Counter, 3.84f, -2.42f, extinguisher: true),
            Station("balloon_serve", StationKind.ServingPass, -5.29f, 0.04f, 90f),
            Station("balloon_return", StationKind.PlateReturn, -4.59f, -0.92f));

        private static KitchenCourseSpec Mine() => Course("story-7-3", MineCourseId, Oc2Loc.T("광차 부리또 광산"),
            (120, 140, 200, 680), new Vector3(-3.36f, 0f, -0.28f), new Vector3(4.16f, 0f, 0.13f),
            new[]
            {
                Dish("mine_chicken_burrito", Oc2Loc.T("닭고기 부리또"), 99, "tortilla:prepared", "rice:cooked", "chicken:cooked"),
                Dish("mine_beef_burrito", Oc2Loc.T("소고기 부리또"), 106, "tortilla:prepared", "rice:cooked", "beef:cooked"),
                Dish("mine_mushroom_burrito", Oc2Loc.T("버섯 부리또"), 92, "tortilla:prepared", "rice:cooked", "mushroom:cooked")
            },
            Crate("mine_tortilla", "tortilla", -4.29f, -2.27f),
            Crate("mine_rice", "rice", -5.34f, -2.27f),
            Crate("mine_chicken", "chicken", -5.34f, -1.2f),
            Crate("mine_beef", "beef", -5.34f, -0.12f),
            Crate("mine_mushroom", "mushroom", -5.34f, 0.96f),
            Station("mine_chop_1", StationKind.ChoppingBoard, -5.34f, 2.02f),
            Station("mine_chop_2", StationKind.ChoppingBoard, -4.20f, 2.02f),
            Station("mine_trash", StationKind.TrashBin, -3.07f, -2.27f),
            Station(MinePlateStation, StationKind.Counter, MineCartWest.x, 0.14f, plate: true),
            Station("mine_rail_handoff", StationKind.Counter, MineCartWest.x, -1.64f),
            Station("mine_joystick", StationKind.Joystick, -3.07f, -0.12f),
            Station("mine_pot_1", StationKind.StovePot, 3.19f, -1.98f),
            Station("mine_pot_2", StationKind.StovePot, 4.27f, -1.98f),
            Station("mine_pan_1", StationKind.StovePan, 5.34f, -1.98f),
            Station("mine_pan_2", StationKind.StovePan, 5.34f, -0.9f, -90f),
            Station("mine_pot_3", StationKind.StovePot, 5.34f, 0.19f, -90f),
            Station("mine_pan_3", StationKind.StovePan, 5.34f, 1.28f, -90f),
            Station("mine_serve", StationKind.ServingPass, 5.34f, 2.48f),
            Station("mine_plate_fixed", StationKind.Counter, 3.13f, 1.59f, plate: true),
            Station("mine_return", StationKind.PlateReturn, 4.26f, 2.48f),
            Station("mine_sink", StationKind.Sink, 4.23f, 1.35f),
            Station("mine_extinguisher", StationKind.Counter, 3.14f, 0.46f, extinguisher: true));

        private static KitchenCourseSpec Course(string stage, string id, string title,
            (int one, int two, int three, int four) stars, Vector3 first, Vector3 second,
            CourseRecipeSpec[] recipes, params CourseStationSpec[] stations)
        {
            return new KitchenCourseSpec
            {
                stageId = stage, courseId = id, titleKo = title, theme = KitchenTheme.World5,
                roundDurationSeconds = 240f, halfX = 6.20f, halfZ = 3.35f, gridStep = 0.84f,
                star1Threshold = stars.one, star2Threshold = stars.two, star3Threshold = stars.three,
                star4Threshold = stars.four, chef1Spawn = first, chef2Spawn = second,
                recipes = recipes, stations = stations
            };
        }

        private static CourseRecipeSpec Dish(string id, string label, int points, params string[] tokens)
        {
            var icons = new string[tokens.Length];
            for (int i = 0; i < tokens.Length; i++)
            {
                string ingredient = tokens[i].Substring(0, tokens[i].IndexOf(':'));
                icons[i] = tokens[i] == ingredient + ":cooked" && (ingredient is "rice" or "chicken" or "beef")
                    ? "cooked_" + ingredient : ingredient;
            }
            return new CourseRecipeSpec
            {
                recipeId = id, titleKo = label, basePoints = points, requiredTokens = tokens, iconIds = icons,
                orderDuration = 96f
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
                startsWithPlate = plate, startsWithExtinguisher = extinguisher,
                startsWithPot = kind == StationKind.StovePot, startsWithPan = kind == StationKind.StovePan,
                labelKo = kind switch
                {
                    StationKind.ServingPass => Oc2Loc.T("배식대"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반환대"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬 버너"),
                    StationKind.StovePot => Oc2Loc.T("냄비 버너"),
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    StationKind.Joystick => Oc2Loc.T("조이스틱"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                }
            };
        }
    }
}
