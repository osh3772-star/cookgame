using System;
using UnityEngine;
using static Overcooked.StationKind;

namespace Overcooked
{
    internal static class KevinCourses
    {
        // The three-value score cards use the first three tiers. Zero disables the fourth tier.
        internal static string NormalizeKey(string key) => key switch
        {
            "kevin-1" or "kevin1" or "kevin 1" or "k1" => "kevin-1",
            "kevin-2" or "kevin2" or "kevin 2" or "k2" => "kevin-2",
            "kevin-3" or "kevin3" or "kevin 3" or "k3" => "kevin-3",
            "kevin-4" or "kevin4" or "kevin 4" or "k4" => "kevin-4",
            "kevin-5" or "kevin5" or "kevin 5" or "k5" => "kevin-5",
            "kevin-6" or "kevin6" or "kevin 6" or "k6" => "kevin-6",
            "kevin-7" or "kevin7" or "kevin 7" or "k7" => "kevin-7",
            "kevin-8" or "kevin8" or "kevin 8" or "k8" => "kevin-8",
            _ => null
        };

        internal static KitchenCourseSpec Build(string key) => key switch
        {
            "kevin-1" => TwinKitchens(),
            "kevin-2" => MarketIslands(),
            "kevin-3" => LoftKitchen(),
            "kevin-4" => HearthHall(),
            "kevin-5" => Crossing(),
            "kevin-6" => Switchbacks(),
            "kevin-7" => ServiceWindow(),
            "kevin-8" => DispatchBelt(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown Kevin kitchen.")
        };

        private static KitchenCourseSpec TwinKitchens() => Course(
            "kevin-1", Oc2Loc.T("쌍둥이 시식대"), 240f, 5.45f, 3.90f, (300, 380, 520, 920), 1,
            new Vector3(-2.9f, 0f, 0.5f), new Vector3(2.9f, 0f, 0.5f),
            Station("pass_plate_1", Counter, 0f, -2.48f, plate: true),
            Station("pass_plate_2", Counter, 0f, -1.24f, plate: true),
            Station("pass_trash", TrashBin, 0f, 0f),
            Station("pass_plate_3", Counter, 0f, 1.24f, plate: true),
            Station("pass_plate_4", Counter, 0f, 2.48f, plate: true),
            Station("west_work", Counter, -2.00f, 3.14f, 180f),
            Station("east_work", Counter, 2.00f, 3.14f, 180f),
            Station("west_wash", Sink, -3.30f, 3.14f, 180f),
            Station("east_wash", Sink, 3.30f, 3.14f, 180f),
            Station("west_return", PlateReturn, -4.60f, 3.14f, 180f),
            Station("east_serve", ServingPass, 4.60f, 3.14f, 180f),
            Station("west_prep", ChoppingBoard, -4.64f, 1.24f, 90f),
            Station("east_prep", ChoppingBoard, 4.64f, 1.24f, -90f),
            Station("west_mix_north", Mixer, -4.64f, -0.36f, 90f),
            Station("east_steam_north", Steamer, 4.64f, -0.36f, -90f),
            Station("west_mix_south", Mixer, -4.64f, -1.60f, 90f),
            Station("east_steam_south", Steamer, 4.64f, -1.60f, -90f),
            Crate("west_flour", "flour", -4.60f, -3.14f),
            Crate("east_flour", "flour", 4.60f, -3.14f),
            Crate("west_beef", "beef", -3.30f, -3.14f),
            Crate("east_fish", "fish", 3.30f, -3.14f),
            Crate("west_carrot", "carrot", -2.00f, -3.14f),
            Crate("east_shrimp", "shrimp", 2.00f, -3.14f));

        private static KitchenCourseSpec MarketIslands() => Course(
            "kevin-2", Oc2Loc.T("별빛 시장 광장"), 210f, 6.10f, 4.35f, (380, 480, 640, 0), 2,
            new Vector3(-0.85f, 0f, 0.55f), new Vector3(0.85f, 0f, -0.55f),
            Crate("northwest_flour", "flour", -4.10f, 2.31f, 180f),
            Crate("northwest_fish", "fish", -2.94f, 2.31f, 180f),
            Station("northwest_steam", Steamer, -4.10f, 1.15f),
            Station("northwest_plate", Counter, -2.94f, 1.15f, plate: true),
            Station("northeast_mix_west", Mixer, 2.10f, 2.96f, 180f),
            Station("northeast_mix_east", Mixer, 3.26f, 2.96f, 180f),
            Station("northeast_prep_west", ChoppingBoard, 2.10f, 1.80f, 180f),
            Station("northeast_prep_east", ChoppingBoard, 3.26f, 1.80f, 180f),
            Station("southwest_steam", Steamer, -3.72f, -1.36f),
            Station("southwest_serve", ServingPass, -2.56f, -1.36f),
            Station("southwest_wash", Sink, -3.72f, -2.52f, 180f),
            Station("southwest_return", PlateReturn, -2.56f, -2.52f, 180f),
            Station("southwest_plate", Counter, -4.88f, -2.52f, 180f, plate: true),
            Crate("southeast_beef", "beef", 2.64f, -1.62f),
            Crate("southeast_carrot", "carrot", 3.80f, -1.62f),
            Crate("southeast_shrimp", "shrimp", 2.64f, -2.78f, 180f),
            Station("southeast_trash", TrashBin, 3.80f, -2.78f, 180f));

        private static KitchenCourseSpec LoftKitchen()
        {
            const float loft = 1.30f;
            var course = Course("kevin-3", Oc2Loc.T("비취 다락 찜방"), 280f, 5.75f, 4.15f, (500, 1000, 1200, 0), 1,
                new Vector3(-2.25f, 0f, -1.64f), new Vector3(2.35f, loft, 2.14f),
                Crate("floor_fish", "fish", -4.88f, -1.43f, 90f),
                Crate("floor_flour", "flour", -4.88f, -2.57f, 90f),
                Crate("floor_beef", "beef", -4.88f, -3.71f, 90f),
                Crate("floor_carrot", "carrot", -2.96f, -2.43f),
                Crate("floor_shrimp", "shrimp", -2.96f, -3.71f, 90f),
                Station("floor_mix_west", Mixer, -1.73f, -3.37f),
                Station("floor_mix_east", Mixer, 0.02f, -3.37f),
                Station("floor_work", Counter, 1.30f, -3.37f),
                Station("floor_trash", TrashBin, 2.58f, -3.37f),
                Station("floor_prep_south", ChoppingBoard, 3.86f, -3.37f),
                Station("floor_prep_east", ChoppingBoard, 4.89f, -2.08f, -90f),
                Station("loft_steam_west", Steamer, -4.83f, 3.38f, 180f, loft),
                Station("loft_steam_center", Steamer, -3.59f, 3.38f, 180f, loft),
                Station("loft_steam_east", Steamer, -2.35f, 3.38f, 180f, loft),
                Station("loft_plate_west", Counter, -1.11f, 3.38f, 180f, loft, plate: true),
                Station("loft_plate_east", Counter, 0.13f, 3.38f, 180f, loft, plate: true),
                Station("loft_wash", Sink, 1.37f, 3.38f, 180f, loft),
                Station("loft_return", PlateReturn, 2.61f, 3.38f, 180f, loft),
                Station("loft_serve", ServingPass, 4.12f, 3.38f, 180f, loft));
            // Kevin 3 also has an evidenced two-player score card (150/350/550/850)
            // next to the solo card above (500/1000/1200, fourth tier disabled).
            course.starThresholdsByPlayerCount = new[]
            {
                new PlayerCountStarThresholds
                {
                    playerCount = 1,
                    star1Threshold = 500,
                    star2Threshold = 1000,
                    star3Threshold = 1200,
                    star4Threshold = 0
                },
                new PlayerCountStarThresholds
                {
                    playerCount = 2,
                    star1Threshold = 150,
                    star2Threshold = 350,
                    star3Threshold = 550,
                    star4Threshold = 850
                }
            };
            return course;
        }

        private static KitchenCourseSpec HearthHall() => Course(
            "kevin-4", Oc2Loc.T("화로 옆 찻집"), 240f, 5.70f, 4.10f, (340, 420, 580, 960), 2,
            new Vector3(-2.93f, 0f, -0.5f), new Vector3(2.93f, 0f, -0.5f),
            Station("west_chop", ChoppingBoard, -4.58f, 3.28f, 180f),
            Station("east_chop", ChoppingBoard, 4.58f, 3.28f, 180f),
            Station("west_serve", ServingPass, -3.34f, 3.28f, 180f),
            Station("east_serve", ServingPass, 3.34f, 3.28f, 180f),
            Station("west_plate", Counter, -2.10f, 3.28f, 180f, plate: true),
            Station("east_plate", Counter, 2.10f, 3.28f, 180f, plate: true),
            Station("west_mix", Mixer, -4.93f, 1.72f, 90f),
            Station("east_mix", Mixer, 4.93f, 1.72f, -90f),
            Station("west_steam_north", Steamer, -4.93f, 0.48f, 90f),
            Station("east_steam_north", Steamer, 4.93f, 0.48f, -90f),
            Station("west_steam_south", Steamer, -4.93f, -0.76f, 90f),
            Station("east_steam_south", Steamer, 4.93f, -0.76f, -90f),
            Station("west_wash", Sink, -4.93f, -2.00f, 90f),
            Station("east_wash", Sink, 4.93f, -2.00f, -90f),
            Station("west_return", PlateReturn, -2.22f, 1.17f, 180f),
            Station("east_tools", Counter, 2.22f, 1.17f, 180f, extinguisher: true),
            Crate("fish", "fish", -4.55f, -3.29f),
            Crate("flour", "flour", -3.31f, -3.29f),
            Crate("carrot", "carrot", -2.07f, -3.29f),
            Crate("shrimp", "shrimp", 2.07f, -3.29f),
            Crate("beef", "beef", 3.31f, -3.29f),
            Station("east_trash", TrashBin, 4.55f, -3.29f));

        private static KitchenCourseSpec Crossing() => Course(
            "kevin-5", Oc2Loc.T("두 가게 건널목"), 240f, 6.00f, 4.10f, (180, 240, 320, 620), 1,
            new Vector3(-3.40f, 0f, -0.65f), new Vector3(3.40f, 0f, -0.65f),
            Station("west_steam_outer", Steamer, -5.14f, 3.20f, 180f),
            Station("west_steam_inner", Steamer, -3.88f, 3.20f, 180f),
            Station("west_serve", ServingPass, -2.60f, 3.20f, 180f),
            Station("west_prep_north", ChoppingBoard, -5.17f, 1.45f, 90f),
            Station("west_prep_south", ChoppingBoard, -5.17f, 0.17f, 90f),
            Station("west_plate", Counter, -5.17f, -1.65f, 90f, plate: true),
            Station("west_trash", TrashBin, -5.14f, -3.20f),
            Crate("west_flour", "flour", -3.88f, -3.20f),
            Station("west_work", Counter, -2.60f, -3.20f),
            Station("east_serve", ServingPass, 2.60f, 3.20f, 180f),
            Station("east_mix_inner", Mixer, 3.88f, 3.20f, 180f),
            Station("east_mix_outer", Mixer, 5.14f, 3.20f, 180f),
            Station("east_wash", Sink, 5.17f, 1.53f, -90f),
            Station("east_return", PlateReturn, 5.17f, 0.25f, -90f),
            Crate("east_fish", "fish", 5.17f, -1.03f, -90f),
            Crate("east_beef", "beef", 5.14f, -3.20f),
            Crate("east_carrot", "carrot", 3.88f, -3.20f),
            Crate("east_shrimp", "shrimp", 2.60f, -3.20f),
            Station("east_plate", Counter, 2.35f, 1.62f, -90f, plate: true));

        private static KitchenCourseSpec Switchbacks()
        {
            var course = Course(
            "kevin-6", Oc2Loc.T("굽이굽이 찜방"), 240f, 6.00f, 4.20f, (160, 220, 320, 600), 0,
            new Vector3(-3.76f, 0f, -1.65f), new Vector3(3.64f, 0f, 1.86f),
            Station("north_steam_west", Steamer, -4.60f, 3.38f, 180f),
            Station("north_steam_east", Steamer, -3.32f, 3.38f, 180f),
            Station("west_wash", Sink, -5.18f, 0.62f, 90f),
            Station("west_serve", ServingPass, -5.18f, -0.86f, 90f),
            Station("west_return", PlateReturn, -5.18f, -2.16f, 90f),
            Station("east_prep_north", ChoppingBoard, 5.18f, 1.37f, -90f),
            Station("east_prep_south", ChoppingBoard, 5.18f, 0.19f, -90f),
            Station("east_plate_north", Counter, 5.18f, -1.17f, -90f, plate: true),
            Station("east_plate_south", Counter, 5.18f, -2.35f, -90f, plate: true),
            Station("south_mix_west", Mixer, -4.99f, -3.49f),
            Crate("south_flour", "flour", -3.71f, -3.49f),
            Crate("south_fish", "fish", -2.43f, -3.49f),
            Crate("south_beef", "beef", -1.15f, -3.49f),
            Crate("south_carrot", "carrot", 0.13f, -3.49f),
            Crate("south_shrimp", "shrimp", 1.41f, -3.49f),
            Station("south_mix_east", Mixer, 2.69f, -3.49f),
            Station("south_trash", TrashBin, 3.97f, -3.49f),
            Station("maze_west_1", Counter, -1.62f, 3.66f),
            Station("maze_west_2", Counter, -1.62f, 2.60f),
            Station("maze_west_3", Counter, -1.62f, 1.54f),
            Station("maze_west_4", Counter, -1.62f, 0.48f),
            Station("maze_west_5", Counter, -1.62f, -0.58f),
            Station("maze_west_tip", Counter, -1.62f, -1.64f),
            Station("maze_east_1", Counter, 1.54f, -2.31f),
            Station("maze_east_2", Counter, 1.54f, -1.15f),
            Station("maze_east_3", Counter, 1.54f, 0.01f),
            Station("maze_east_tip", Counter, 1.54f, 1.17f));
            // Captured two-player score card (280/360/480/900); the solo card above
            // stays as the fallback for player counts without an evidenced entry.
            course.starThresholdsByPlayerCount = new[]
            {
                new PlayerCountStarThresholds
                {
                    playerCount = 2,
                    star1Threshold = 280,
                    star2Threshold = 360,
                    star3Threshold = 480,
                    star4Threshold = 900
                }
            };
            // Floor conveyor loop (captures show dark ribbed bands along the south
            // corridor, the middle passage and the north edge, returning down the
            // west corridor). Chefs and dropped items ride the lanes through
            // Oc2CourseData.EvaluateBeltVelocityAt; 0.85 m/s matches the 1-4 belt.
            course.floorBelts = new[]
            {
                new FloorBeltSpec { beltId = "south", center = new Vector3(0f, 0f, -2.56f), halfSize = new Vector2(5.6f, 0.5f), velocity = new Vector2(0.85f, 0f) },
                new FloorBeltSpec { beltId = "middle", center = new Vector3(0.05f, 0f, 0f), halfSize = new Vector2(0.55f, 2.6f), velocity = new Vector2(0f, 0.85f) },
                new FloorBeltSpec { beltId = "north", center = new Vector3(0.8f, 0f, 2.9f), halfSize = new Vector2(4.2f, 0.5f), velocity = new Vector2(0.85f, 0f) },
                new FloorBeltSpec { beltId = "west", center = new Vector3(-2.6f, 0f, 0.9f), halfSize = new Vector2(0.5f, 3.0f), velocity = new Vector2(0f, -0.85f) }
            };
            return course;
        }

        private static KitchenCourseSpec ServiceWindow() => Course(
            "kevin-7", Oc2Loc.T("안뜰 배식창"), 270f, 5.45f, 3.90f, (240, 300, 420, 800), 1,
            new Vector3(-1.32f, 0f, 1.57f), new Vector3(1.32f, 0f, -1.57f),
            Station("pass_window", Counter, 0.50f, 0f),
            Crate("north_fish", "fish", -4.55f, 3.16f, 180f),
            Crate("north_flour", "flour", -3.31f, 3.16f, 180f),
            Crate("north_beef", "beef", -2.07f, 3.16f, 180f),
            Crate("north_carrot", "carrot", -0.83f, 3.16f, 180f),
            Crate("north_shrimp", "shrimp", 0.41f, 3.16f, 180f),
            Station("north_plate_1", Counter, 1.65f, 3.16f, 180f, plate: true),
            Station("north_serve", ServingPass, 2.89f, 3.16f, 180f),
            Station("north_prep", ChoppingBoard, -4.63f, 1.49f, 90f),
            Station("north_plate_2", Counter, 2.70f, 1.36f, -90f, plate: true),
            Station("north_steam_high", Steamer, 4.63f, 2.63f, -90f),
            Station("north_steam_low", Steamer, 4.63f, 1.39f, -90f),
            Station("south_mix_high", Mixer, -4.63f, -1.39f, 90f),
            Station("south_mix_low", Mixer, -4.63f, -2.63f, 90f),
            Station("south_return", PlateReturn, -3.17f, -3.16f),
            Station("south_wash", Sink, -1.93f, -3.16f),
            Station("south_work", Counter, 0.55f, -3.16f),
            Station("south_prep", ChoppingBoard, 3.03f, -3.16f),
            Station("south_trash", TrashBin, 4.27f, -3.16f));

        private static KitchenCourseSpec DispatchBelt() => Course(
            "kevin-8", Oc2Loc.T("교차 운반 주방"), 240f, 5.75f, 4.30f, (180, 220, 300, 700), 1,
            new Vector3(-2.83f, 0f, 1.78f), new Vector3(2.83f, 0f, -1.78f),
            Station("belt_junction", Counter, 0f, 0f),
            Station("belt_w1", Counter, -1.16f, 0f),
            Station("belt_w2", Counter, -2.32f, 0f),
            Station("belt_w3", Counter, -3.24f, 0f),
            Station("belt_e1", Counter, 1.16f, 0f),
            Station("belt_e2", Counter, 2.32f, 0f),
            Station("belt_e3", Counter, 3.24f, 0f),
            Station("belt_s1", Counter, 0f, -1.16f),
            Station("belt_s2", Counter, 0f, -2.32f),
            Station("belt_n1", Counter, 0f, 1.16f),
            Station("belt_n2", Counter, 0f, 2.32f),
            Station("north_steam_1", Steamer, -4.45f, 3.49f, 180f),
            Station("north_mix_1", Mixer, -3.03f, 3.49f, 180f),
            Station("north_steam_2", Steamer, -1.61f, 3.49f, 180f),
            Station("north_mix_2", Mixer, 1.45f, 3.49f, 180f),
            Station("north_steam_3", Steamer, 2.87f, 3.49f, 180f),
            Station("north_plate", Counter, 4.29f, 3.49f, 180f, plate: true),
            Station("northwest_wash", Sink, -4.98f, 2.11f, 90f),
            Station("northwest_return", PlateReturn, -4.98f, 0.91f, 90f),
            Station("northeast_serve", ServingPass, 4.98f, 2.11f, -90f),
            Crate("west_fish", "fish", -4.98f, -0.66f, 90f),
            Crate("west_flour", "flour", -4.98f, -1.86f, 90f),
            Crate("east_beef", "beef", 4.98f, 0.80f, -90f),
            Crate("east_carrot", "carrot", 4.98f, -0.40f, -90f),
            Crate("east_shrimp", "shrimp", 4.98f, -1.60f, -90f),
            Station("south_steam_1", Steamer, -3.96f, -3.49f),
            Station("south_steam_2", Steamer, -2.70f, -3.49f),
            Station("south_prep_west", ChoppingBoard, -1.44f, -3.49f),
            Station("south_mix_1", Mixer, 1.45f, -3.49f),
            Station("south_mix_2", Mixer, 2.87f, -3.49f),
            Station("south_plate", Counter, 3.99f, -3.49f, plate: true),
            Station("southeast_prep", ChoppingBoard, 4.98f, -2.80f, -90f),
            Station("southwest_trash", TrashBin, -4.98f, -3.06f, 90f));

        private static KitchenCourseSpec Course(string key, string title, float duration, float halfX, float halfZ,
            (int first, int second, int third, int fourth) stars, int confirmedPlayerCount, Vector3 firstSpawn,
            Vector3 secondSpawn, params CourseStationSpec[] stations)
        {
            return new KitchenCourseSpec
            {
                stageId = key,
                courseId = key,
                titleKo = title,
                theme = KitchenTheme.Kevin,
                roundDurationSeconds = duration,
                halfX = halfX,
                halfZ = halfZ,
                gridStep = 0.96f,
                star1Threshold = stars.first,
                star2Threshold = stars.second,
                star3Threshold = stars.third,
                star4Threshold = stars.fourth,
                starThresholdsByPlayerCount = confirmedPlayerCount == 0 ? null : new[]
                {
                    new PlayerCountStarThresholds
                    {
                        playerCount = confirmedPlayerCount,
                        star1Threshold = stars.first,
                        star2Threshold = stars.second,
                        star3Threshold = stars.third,
                        star4Threshold = stars.fourth
                    }
                },
                chef1Spawn = firstSpawn,
                chef2Spawn = secondSpawn,
                recipes = new[]
                {
                    new CourseRecipeSpec
                    {
                        recipeId = "steamed_fish",
                        titleKo = Oc2Loc.T("생선찜"),
                        requiredTokens = new[] { "fish:steamed" },
                        iconIds = new[] { "fish" },
                        basePoints = 65,
                        orderDuration = 82f
                    },
                    Dumpling("beef", Oc2Loc.T("소고기 만두"), 95),
                    Dumpling("carrot", Oc2Loc.T("당근 만두"), 90),
                    Dumpling("shrimp", Oc2Loc.T("새우 만두"), 96)
                },
                stations = stations
            };
        }

        private static CourseRecipeSpec Dumpling(string filling, string label, int points) => new CourseRecipeSpec
        {
            recipeId = $"dumpling_{filling}",
            titleKo = label,
            requiredTokens = new[] { $"{Oc2RecipeEngine.MixedDoughPrefix}{filling}:steamed" },
            iconIds = new[] { filling, "flour" },
            basePoints = points,
            orderDuration = 104f
        };

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z, float yaw = 0f)
        {
            var crate = Station(id, StationKind.Crate, x, z, yaw);
            crate.crateIngredient = ingredient;
            crate.labelKo = ingredient == "carrot" ? Oc2Loc.T("당근") : (Oc2CourseData.IngredientLabelsKo.TryGetValue(ingredient, out var label) ? label : ingredient);
            return crate;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z, float yaw = 0f,
            float y = 0f, bool plate = false, bool extinguisher = false) => new CourseStationSpec
        {
            stationId = id,
            labelKo = kind switch
            {
                ChoppingBoard => Oc2Loc.T("도마"),
                Mixer => Oc2Loc.T("반죽기"),
                Steamer => Oc2Loc.T("찜기"),
                ServingPass => Oc2Loc.T("배식대"),
                PlateReturn => Oc2Loc.T("접시 반환대"),
                Sink => Oc2Loc.T("싱크대"),
                TrashBin => Oc2Loc.T("쓰레기통"),
                _ => Oc2Loc.T("작업대")
            },
            kind = kind,
            position = new Vector3(x, y, z),
            yawDeg = yaw,
            startsWithPlate = plate,
            startsWithExtinguisher = extinguisher,
            startsWithMixingBowl = kind == Mixer,
            startsWithSteamerBasket = kind == Steamer
        };
    }
}
