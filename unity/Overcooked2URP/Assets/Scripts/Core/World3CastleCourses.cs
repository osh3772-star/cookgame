using System;
using UnityEngine;

namespace Overcooked
{
    internal static class World3CastleCourses
    {
        public static KitchenCourseSpec Build(string key) => key switch
        {
            "story-3-1" => DiningRoom(),
            "story-3-2" => CastleIslands(),
            "story-3-3" => SlidingCounters(),
            "story-3-4" => ServingLift(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown World 3 castle stage.")
        };

        public static string OpeningTip(string courseId) => courseId switch
        {
            "world3_castle_dining" => Oc2Loc.T("피자를 구워 오른쪽 손님 테이블로 가져가세요"),
            "world3_castle_islands" => Oc2Loc.T("빛나는 포털로 식재료 구역을 오가세요"),
            "world3_castle_slide" => Oc2Loc.T("작업대가 움직이면 반대편 통로로 돌아가세요"),
            "world3_castle_hatch" => Oc2Loc.T("벽면 거울 포털로 오가며 상단 리프트로 배식하세요"),
            _ => null
        };

        private static KitchenCourseSpec DiningRoom()
        {
            var spec = Course(
            "story-3-1", "world3_castle_dining", Oc2Loc.T("성 식당"), 210f,
            (240, 340, 460, 830), new Vector3(-3.6f, 0f, -0.33f), new Vector3(-0.65f, 0f, 0.2f),
            PizzaMenu(),
            new World3CastleSpec
            {
                obstacles = new[] { Area(3.15f, -1.89f, 5.9f, -0.74f), Area(3.15f, 0.74f, 5.9f, 1.89f) },
                // Final QA step 3: the divided plate counter slides east-west on the
                // castle slider cycle, splitting and rejoining the galley worktop.
                slidingStations = new[] { "plate_west", "plate_east" },
                slideOffset = new Vector3(1.88f, 0f, 0f)
            },
            Crate("dough", -5.49f, 2.78f), Crate("tomato", -4.31f, 2.78f), Crate("cheese", -3.13f, 2.78f),
            Crate("mushroom", -1.95f, 2.78f), Station("wash", StationKind.Sink, -0.77f, 2.78f),
            Station("prep_north", StationKind.ChoppingBoard, -5.49f, 1.25f),
            Station("prep_south", StationKind.ChoppingBoard, -5.49f, -0.02f),
            Station("trash", StationKind.TrashBin, -5.49f, -2.78f),
            Station("plate_west", StationKind.Counter, -2.88f, 0.78f, plate: true),
            Station("plate_east", StationKind.Counter, -1.8f, 0.78f, plate: true),
            Station("oven_west", StationKind.PizzaOven, -3.62f, -2.78f),
            Station("oven_east", StationKind.PizzaOven, -2.43f, -2.78f),
            Station("extinguisher", StationKind.Counter, -1.24f, -2.78f, extinguisher: true),
            Station("return", StationKind.PlateReturn, 0.89f, 2.78f),
            Station("table_north", StationKind.ServingPass, 2.64f, 1.32f, Oc2Loc.T("북쪽 손님")),
            Station("table_south", StationKind.ServingPass, 2.64f, -1.32f, Oc2Loc.T("남쪽 손님")));
            // Prep course (reference D 3.3): round clock holds until first serve.
            spec.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            return spec;
        }

        private static KitchenCourseSpec CastleIslands() => Course(
            "story-3-2", "world3_castle_islands", Oc2Loc.T("성 주방"), 240f,
            (160, 240, 320, 750), new Vector3(-4.45f, 0f, -0.55f), new Vector3(0.15f, 0f, -1.49f),
            BurgerMenu(),
            new World3CastleSpec
            {
                walkableAreas = new[]
                {
                    Area(-6.17f, -1.55f, -3.35f, 2.45f), Area(-2.55f, -2.45f, 2.35f, 2.05f),
                    Area(3.30f, -1.55f, 6.17f, 2.45f), Area(2.35f, -1.35f, 3.30f, -0.45f),
                    Area(-3.35f, 0.50f, -2.55f, 1.40f)
                },
                portals = new[] { new Vector3(-3.62f, 0f, 1.05f), new Vector3(3.62f, 0f, 1.05f) },
                // Final QA step 3: only one stair bridge (areas [4] west / [3] east)
                // links the cook island at a time; the link swaps every half period.
                switchingBridges = true,
                bridgeSwitchSeconds = 30f
            },
            Crate("lettuce", -5.52f, 1.80f), Crate("cheese", -5.52f, 0.80f),
            Station("prep_supplies_west", StationKind.ChoppingBoard, -5.52f, -0.20f),
            Station("prep_supplies_north", StationKind.ChoppingBoard, -4.30f, 2.02f),
            Station("stash_supplies", StationKind.Counter, -3.85f, -1.05f),
            Station("serve", StationKind.ServingPass, 5.55f, 1.95f),
            Station("return", StationKind.PlateReturn, 5.55f, 0.80f),
            Station("wash", StationKind.Sink, 5.55f, -0.35f),
            Crate("burger_bun", -1.85f, -2.05f), Crate("beef", -0.75f, -2.05f),
            Station("prep_main", StationKind.ChoppingBoard, 0.45f, -2.05f),
            Station("extinguisher", StationKind.Counter, 1.60f, -2.05f, extinguisher: true),
            Station("pan_west", StationKind.StovePan, -2.02f, 0.0f),
            Station("pan_east", StationKind.StovePan, 1.82f, 0.0f),
            Station("plate_main", StationKind.Counter, 1.50f, 1.68f, plate: true),
            Station("trash", StationKind.TrashBin, -2.02f, -1.05f),
            Station("table_west", StationKind.ServingPass, -1.50f, 1.68f, Oc2Loc.T("서쪽 손님 테이블")),
            Station("table_east", StationKind.ServingPass, 0.40f, 1.68f, Oc2Loc.T("동쪽 손님 테이블")));

        private static KitchenCourseSpec SlidingCounters() => Course(
            "story-3-3", "world3_castle_slide", Oc2Loc.T("이동 카운터"), 240f,
            (200, 280, 380, 660), new Vector3(-2.6f, 0f, 1.38f), new Vector3(2.85f, 0f, -1.45f),
            PizzaMenuPepperoni(),
            new World3CastleSpec
            {
                slidingStations = new[] { "slide_middle", "slide_north", "slide_south", "slide_west", "slide_east" },
                slideOffset = new Vector3(3.5f, 0f, 0f),
                // Final QA step 3: the split alternates — even cycles slide east-west,
                // odd cycles slide north-south.
                slideOffsetAlternate = new Vector3(0f, 0f, 1.55f)
            },
            Crate("dough", -5.45f, 2.78f), Crate("tomato", -4.24f, 2.78f),
            Crate("pepperoni", -3.13f, 2.78f),
            Crate("cheese", -5.45f, -2.78f), Crate("mushroom", -4.24f, -2.78f),
            Station("prep_north", StationKind.ChoppingBoard, -0.05f, 2.78f),
            Station("prep_south", StationKind.ChoppingBoard, 0.45f, -2.78f),
            Station("oven_south", StationKind.PizzaOven, 4.2f, -2.78f),
            Station("oven_north", StationKind.PizzaOven, 4.05f, 2.78f),
            Station("plate_north", StationKind.Counter, 1.18f, 2.78f, plate: true),
            Station("slide_middle", StationKind.Counter, -1.75f, 0.1f, plate: true),
            Station("slide_north", StationKind.Counter, -1.75f, 1.16f),
            Station("slide_south", StationKind.Counter, -1.75f, -0.96f),
            Station("slide_west", StationKind.Counter, -2.84f, 0.1f),
            Station("slide_east", StationKind.Counter, -0.66f, 0.1f),
            Station("west_end", StationKind.Counter, -4.08f, 0.1f),
            Station("east_end", StationKind.Counter, 4.08f, 0.1f),
            Station("extinguisher", StationKind.Counter, 5.41f, -2.78f, extinguisher: true),
            Station("serve", StationKind.ServingPass, 5.43f, 2.78f),
            Station("trash", StationKind.TrashBin, -5.46f, 0.1f),
            Station("return", StationKind.PlateReturn, 1.67f, -2.78f),
            Station("wash", StationKind.Sink, 2.91f, -2.78f));

        private static KitchenCourseSpec ServingLift() => Course(
            "story-3-4", "world3_castle_hatch", Oc2Loc.T("배식 해치"), 240f,
            (160, 240, 300, 600), new Vector3(-3.25f, 0f, 0.15f), new Vector3(3.1f, 0f, -0.2f),
            BurgerMenuTomato(),
            new World3CastleSpec
            {
                walkableAreas = new[]
                {
                    Area(-6.17f, -3.48f, -0.62f, 2.53f), Area(0.62f, -3.48f, 6.17f, 2.53f),
                    // Final QA step 3: no fixed north bypass — the rear strip is only
                    // the hatch pocket; the canal between the banks is crossed by portal.
                    Area(-2.45f, 2.86f, 2.45f, 3.48f)
                },
                portals = new[]
                {
                    new Vector3(-5.80f, 0f, 0.95f), new Vector3(-1.55f, 0f, 3.10f),
                    new Vector3(1.55f, 0f, 3.10f), new Vector3(5.80f, 0f, 0.95f)
                },
                hatchStations = new[] { "hatch_serve" }
            },
            Crate("burger_bun", 2.93f, 2.78f), Crate("beef", 4.1f, 2.78f),
            Crate("lettuce", 5.43f, 2.78f), Crate("cheese", 5.43f, 1.47f),
            Station("prep_east", StationKind.ChoppingBoard, 5.43f, 0.22f),
            Station("prep_west", StationKind.ChoppingBoard, -4.05f, 2.78f),
            Station("pan_inner", StationKind.StovePan, -2.89f, -2.79f),
            Station("pan_outer", StationKind.StovePan, -4.08f, -2.79f),
            Station("extinguisher", StationKind.Counter, -5.43f, -2.79f, extinguisher: true),
            Station("plate", StationKind.Counter, -1.52f, 0.63f, plate: true),
            Station("hatch_serve", StationKind.ServingPass, 0.0f, 3.02f, Oc2Loc.T("배식 리프트")),
            Station("return", StationKind.PlateReturn, 5.43f, -0.95f),
            Crate("tomato", 5.43f, -2.2f),
            Station("wash", StationKind.Sink, 1.62f, 2.78f),
            Station("trash", StationKind.TrashBin, -5.43f, 2.78f));

        private static KitchenCourseSpec Course(
            string stageId, string courseId, string title, float duration, (int first, int second, int third, int fourth) stars,
            Vector3 firstSpawn, Vector3 secondSpawn, CourseRecipeSpec[] menu, World3CastleSpec castle,
            params CourseStationSpec[] stations) => new KitchenCourseSpec
        {
            stageId = stageId,
            courseId = courseId,
            titleKo = title,
            theme = KitchenTheme.World3Castle,
            roundDurationSeconds = duration,
            halfX = 6.17f,
            halfZ = 3.48f,
            gridStep = 0.94f,
            star1Threshold = stars.first,
            star2Threshold = stars.second,
            star3Threshold = stars.third,
            star4Threshold = stars.fourth,
            chef1Spawn = firstSpawn,
            chef2Spawn = secondSpawn,
            recipes = menu,
            world3Castle = castle,
            stations = stations
        };

        private static Rect Area(float left, float near, float right, float far) =>
            Rect.MinMaxRect(left, near, right, far);

        private static CourseRecipeSpec[] PizzaMenu() => new[]
        {
            Recipe("pizza_tomato", Oc2Loc.T("토마토 피자"), 88, 90f, "dough:cooked", "tomato:chopped", "cheese:chopped"),
            Recipe("pizza_mushroom", Oc2Loc.T("버섯 피자"), 102, 105f,
                "dough:cooked", "tomato:chopped", "cheese:chopped", "mushroom:chopped")
        };

        // Final QA step 3: 3-3 serves the pepperoni pizza seen in the captures.
        // Kept separate from PizzaMenu() so 3-1 (no pepperoni crate) never draws it.
        // The mushroom pizza stays: captures neither confirm nor rule it out.
        private static CourseRecipeSpec[] PizzaMenuPepperoni()
        {
            var baseMenu = PizzaMenu();
            var menu = new CourseRecipeSpec[baseMenu.Length + 1];
            baseMenu.CopyTo(menu, 0);
            menu[baseMenu.Length] = Recipe("pizza_pepperoni", Oc2Loc.T("페퍼로니 피자"), 110, 105f,
                "dough:cooked", "tomato:chopped", "cheese:chopped", "pepperoni:chopped");
            return menu;
        }

        // Final QA step 3: 3-4 serves the lettuce+tomato burger. Separate from
        // BurgerMenu() because 3-2 has no tomato crate.
        private static CourseRecipeSpec[] BurgerMenuTomato()
        {
            var baseMenu = BurgerMenu();
            var menu = new CourseRecipeSpec[baseMenu.Length + 1];
            baseMenu.CopyTo(menu, 0);
            menu[baseMenu.Length] = Recipe("burger_tomato_lettuce", Oc2Loc.T("양상추 토마토 버거"), 80, 100f,
                "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped");
            return menu;
        }

        private static CourseRecipeSpec[] BurgerMenu() => new[]
        {
            Recipe("burger_basic", Oc2Loc.T("클래식 버거"), 62, 82f, "burger_bun:prepared", "beef:cooked"),
            Recipe("burger_cheese", Oc2Loc.T("치즈버거"), 72, 92f, "burger_bun:prepared", "beef:cooked", "cheese:chopped"),
            Recipe("burger_garden", Oc2Loc.T("양상추 치즈버거"), 83, 105f,
                "burger_bun:prepared", "beef:cooked", "cheese:chopped", "lettuce:chopped")
        };

        private static CourseRecipeSpec Recipe(string id, string title, int points, float patience, params string[] tokens)
        {
            var icons = new string[tokens.Length];
            for (int i = 0; i < tokens.Length; i++)
                icons[i] = tokens[i] == "beef:cooked" ? "cooked_beef" : tokens[i].Substring(0, tokens[i].IndexOf(':'));
            return new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, basePoints = points, orderDuration = patience,
                requiredTokens = tokens, iconIds = icons
            };
        }

        private static CourseStationSpec Crate(string ingredient, float x, float z)
        {
            var spec = Station("crate_" + ingredient, StationKind.Crate, x, z, Oc2CourseData.IngredientLabelsKo[ingredient]);
            spec.crateIngredient = ingredient;
            return spec;
        }

        private static CourseStationSpec Station(
            string id, StationKind kind, float x, float z, string label = null, bool plate = false, bool extinguisher = false)
        {
            return new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z),
                yawDeg = z >= 2.5f ? 180f : 0f,
                startsWithPlate = plate, startsWithExtinguisher = extinguisher,
                startsWithPan = kind == StationKind.StovePan,
                labelKo = label ?? kind switch
                {
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.PizzaOven => Oc2Loc.T("피자 화덕"),
                    StationKind.ServingPass => Oc2Loc.T("배식"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반납"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                }
            };
        }
    }
}

