using UnityEngine;

namespace Overcooked
{
    internal static class World3WaterCourses
    {
        internal const string RaftsCourseId = "course_story_3_5_tide_rafts";
        internal const string ShipCourseId = "course_story_3_6_breakaway_ship";

        // Final QA step 3: the rafts rest side by side at the same z and shear
        // apart north/south while drifting (captures: aligned at start, offset mid-round).
        internal static readonly Vector2[] RaftCenters = { new Vector2(-2.10f, 0f), new Vector2(2.10f, 0f) };
        internal static readonly Vector2[] RaftHalfSizes = { new Vector2(2.10f, 1.77f), new Vector2(2.10f, 1.77f) };
        internal static readonly Vector2[] ShipCenters = { new Vector2(-0.90f, 2.60f), new Vector2(0.30f, 0.25f), new Vector2(0.35f, -2.15f) };
        internal static readonly Vector2[] ShipHalfSizes = { new Vector2(2.55f, 1.18f), new Vector2(2.95f, 1.17f), new Vector2(2.70f, 1.23f) };

        public static KitchenCourseSpec Build(string key) => key == "story-3-6" ? BuildShip() : BuildRafts();

        public static string OpeningTip(string courseId) => courseId switch
        {
            ShipCourseId => Oc2Loc.T("이음새가 벌어지면 식재료를 던져 전달하세요. 갑판이 맞닿을 때 건널 수 있어요."),
            RaftsCourseId => Oc2Loc.T("뗏목이 맞닿을 때 건너고, 떨어져 있을 때 손질한 재료를 던져 주세요."),
            _ => null
        };

        private static KitchenCourseSpec BuildRafts() => new KitchenCourseSpec
        {
            stageId = "story-3-5",
            courseId = RaftsCourseId,
            titleKo = Oc2Loc.T("이동 뗏목"),
            theme = KitchenTheme.World3Water,
            roundDurationSeconds = 240f,
            halfX = 5.45f,
            halfZ = 3.80f,
            gridStep = 0.76f,
            star1Threshold = 140,
            star2Threshold = 180,
            star3Threshold = 240,
            star4Threshold = 830,
            autoCleanReturnedPlates = true,
            chef1Spawn = new Vector3(-2.12f, 0f, -0.32f),
            chef2Spawn = new Vector3(2.08f, 0f, 0.40f),
            recipes = new[]
            {
                Dish("fried_potato", Oc2Loc.T("감자튀김"), new[] { "potato:cooked" }, new[] { "potato" }, 65, 62f),
                Dish("fried_chicken", Oc2Loc.T("닭튀김"), new[] { "chicken:cooked" }, new[] { "chicken" }, 65, 62f),
                Dish("fried_combo", Oc2Loc.T("치킨 앤 칩스"), new[] { "chicken:cooked", "potato:cooked" }, new[] { "chicken", "potato" }, 120, 78f)
            },
            stations = new[]
            {
                Station("s35_crate_chicken", Oc2Loc.T("닭고기 상자"), StationKind.Crate, -3.74f, 1.20f, 90f, "chicken"),
                Station("s35_crate_potato", Oc2Loc.T("감자 상자"), StationKind.Crate, -3.74f, 0.35f, 90f, "potato"),
                Station("s35_chop_w", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, -2.74f, 1.27f, 180f),
                Station("s35_chop_e", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, -1.86f, 1.27f, 180f),
                // Final QA step 3: the serving hatch rides the prep (west) raft at its
                // north-east corner, as in the captures — not on the frying raft.
                Station("s35_prep_n", Oc2Loc.T("뗏목 배식대"), StationKind.ServingPass, -0.98f, 1.27f, 180f),
                Station("s35_prep_s", Oc2Loc.T("뗏목 전달대"), StationKind.Counter, -2.90f, -1.29f, 0f),
                Station("s35_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -3.73f, -1.29f, 90f),

                Station("s35_fryer_w", Oc2Loc.T("튀김기 1"), StationKind.Fryer, 0.80f, -1.29f, 0f, fryer: true),
                Station("s35_fryer_e", Oc2Loc.T("튀김기 2"), StationKind.Fryer, 1.65f, -1.29f, 0f, fryer: true),
                Station("s35_plate_w", Oc2Loc.T("접시 1"), StationKind.Counter, 2.50f, -1.29f, 0f, plate: true),
                Station("s35_plate_e", Oc2Loc.T("접시 2"), StationKind.Counter, 3.35f, -1.29f, 0f, plate: true),
                Station("s35_serving", Oc2Loc.T("강변 작업대"), StationKind.Counter, 3.70f, -0.16f, -90f),
                Station("s35_return", Oc2Loc.T("깨끗한 접시 반환대"), StationKind.PlateReturn, 3.70f, 0.70f, -90f),
                Station("s35_ext", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 3.70f, 1.36f, -90f, extinguisher: true),
                Station("s35_cook_prep", Oc2Loc.T("튀김 작업대"), StationKind.Counter, 0.80f, 1.32f, -90f)
            }
        };

        private static KitchenCourseSpec BuildShip() => new KitchenCourseSpec
        {
            stageId = "story-3-6",
            courseId = ShipCourseId,
            titleKo = Oc2Loc.T("해적선"),
            theme = KitchenTheme.World3Water,
            roundDurationSeconds = 250f,
            halfX = 5.25f,
            halfZ = 5.20f,
            gridStep = 0.76f,
            star1Threshold = 240,
            star2Threshold = 300,
            star3Threshold = 400,
            star4Threshold = 1050,
            autoCleanReturnedPlates = false,
            chef1Spawn = new Vector3(-1.15f, 0f, 2.25f),
            chef2Spawn = new Vector3(1.15f, 0f, -1.60f),
            recipes = new[]
            {
                Dish("burrito_chicken", Oc2Loc.T("닭고기 부리또"), new[] { "tortilla:prepared", "rice:cooked", "chicken:cooked" }, new[] { "tortilla", "cooked_rice", "cooked_chicken" }, 140, 92f),
                Dish("burrito_beef", Oc2Loc.T("소고기 부리또"), new[] { "tortilla:prepared", "rice:cooked", "beef:cooked" }, new[] { "tortilla", "cooked_rice", "cooked_beef" }, 140, 92f),
                Dish("burrito_mushroom", Oc2Loc.T("버섯 부리또"), new[] { "tortilla:prepared", "rice:cooked", "mushroom:cooked" }, new[] { "tortilla", "cooked_rice", "mushroom" }, 135, 90f)
            },
            stations = new[]
            {
                Station("s36_bow_chicken", Oc2Loc.T("닭고기 상자"), StationKind.Crate, -2.56f, 3.27f, 180f, "chicken"),
                Station("s36_bow_beef", Oc2Loc.T("소고기 상자"), StationKind.Crate, -1.71f, 3.27f, 180f, "beef"),
                Station("s36_bow_mushroom", Oc2Loc.T("버섯 상자"), StationKind.Crate, -0.86f, 3.27f, 180f, "mushroom"),
                Station("s36_bow_chop_w", Oc2Loc.T("도마 1"), StationKind.ChoppingBoard, 0.36f, 3.27f, 180f),
                Station("s36_bow_chop_e", Oc2Loc.T("도마 2"), StationKind.ChoppingBoard, 1.45f, 2.87f, -90f),
                Station("s36_bow_transfer", Oc2Loc.T("선수 전달대"), StationKind.Counter, 1.45f, 1.97f, -90f),

                Station("s36_galley_rice", Oc2Loc.T("쌀 상자"), StationKind.Crate, -2.42f, 0.93f, 90f, "rice"),
                Station("s36_galley_pot1", Oc2Loc.T("밥 냄비 1"), StationKind.StovePot, -2.42f, 0.06f, 90f, pot: true),
                Station("s36_galley_pot2", Oc2Loc.T("밥 냄비 2"), StationKind.StovePot, -2.42f, -0.52f, 90f, pot: true),
                Station("s36_galley_pan1", Oc2Loc.T("프라이팬 1"), StationKind.StovePan, 2.42f, 0.93f, -90f, pan: true),
                Station("s36_galley_pan2", Oc2Loc.T("프라이팬 2"), StationKind.StovePan, 2.42f, 0.06f, -90f, pan: true),
                Station("s36_galley_ext", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 2.50f, -0.52f, -90f, extinguisher: true),
                Station("s36_galley_tortilla", Oc2Loc.T("토르티야 상자"), StationKind.Crate, 0.05f, 0.34f, 180f, "tortilla"),
                Station("s36_galley_chop", Oc2Loc.T("도마 3"), StationKind.ChoppingBoard, 0.88f, 0.34f, 180f),

                Station("s36_stern_plate1", Oc2Loc.T("접시 1"), StationKind.Counter, -1.62f, -2.91f, 0f, plate: true),
                Station("s36_stern_plate2", Oc2Loc.T("접시 2"), StationKind.Counter, -0.79f, -2.91f, 0f, plate: true),
                Station("s36_stern_return", Oc2Loc.T("접시 반환대"), StationKind.PlateReturn, 0.04f, -2.91f, 0f),
                Station("s36_stern_sink", Oc2Loc.T("싱크대"), StationKind.Sink, 0.87f, -2.91f, 0f),
                Station("s36_stern_serve", Oc2Loc.T("선미 배식대"), StationKind.ServingPass, 2.71f, -2.26f, -90f),
                Station("s36_stern_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 2.71f, -3.00f, -90f)
            }
        };

        private static CourseRecipeSpec Dish(string id, string label, string[] tokens, string[] icons, int points, float duration)
            => new CourseRecipeSpec
            {
                recipeId = id,
                titleKo = label,
                requiredTokens = tokens,
                iconIds = icons,
                basePoints = points,
                orderDuration = duration
            };

        private static CourseStationSpec Station(string id, string label, StationKind kind, float x, float z, float yaw,
            string ingredient = null, bool plate = false, bool pot = false, bool pan = false, bool fryer = false, bool extinguisher = false)
            => new CourseStationSpec
            {
                stationId = id,
                labelKo = label,
                kind = kind,
                position = new Vector3(x, 0f, z),
                yawDeg = yaw,
                crateIngredient = ingredient,
                startsWithPlate = plate,
                startsWithPot = pot,
                startsWithPan = pan,
                startsWithFryBasket = fryer,
                startsWithExtinguisher = extinguisher
            };
    }
}
