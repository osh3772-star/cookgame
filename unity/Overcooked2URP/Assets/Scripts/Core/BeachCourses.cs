using System;
using UnityEngine;
using static Overcooked.StationKind;

namespace Overcooked
{
    // Beach theme courses (beach-01 .. beach-13), built 2026-11-26 by Muse from the
    // customer reference pack in refs/spec (layout-start/gameplay/result-card images and
    // SPEC.md numbers). Times and star thresholds in SPEC.md (result-card measured) win
    // over the CODEX-SURF-DATA table where the two disagree by 1-2 s of display rounding;
    // the star thresholds agreed exactly. Order pools follow the data table's per-stage
    // recipe lists, mapped onto processes this engine can actually plate (see the build
    // report for the per-stage mapping notes).
    internal static class BeachCourses
    {
        internal static string NormalizeKey(string key) => key switch
        {
            "beach-01" or "beach-1" or "beach01" or "surf-1-1" => "beach-01",
            "beach-02" or "beach-2" or "beach02" or "surf-1-2" => "beach-02",
            "beach-03" or "beach-3" or "beach03" or "surf-1-3" => "beach-03",
            "beach-04" or "beach-4" or "beach04" or "surf-1-4" => "beach-04",
            "beach-05" or "beach-5" or "beach05" or "surf-2-1" => "beach-05",
            "beach-06" or "beach-6" or "beach06" or "surf-2-2" => "beach-06",
            "beach-07" or "beach-7" or "beach07" or "surf-2-3" => "beach-07",
            "beach-08" or "beach-8" or "beach08" or "surf-2-4" => "beach-08",
            "beach-09" or "beach-9" or "beach09" or "surf-3-1" => "beach-09",
            "beach-10" or "beach10" or "surf-3-2" => "beach-10",
            "beach-11" or "beach11" or "surf-3-3" => "beach-11",
            "beach-12" or "beach12" or "surf-3-4" => "beach-12",
            "beach-13" or "beach13" or "surf-kevin-1" => "beach-13",
            _ => null
        };

        internal static KitchenCourseSpec Build(string key) => key switch
        {
            "beach-01" => Beach01(),
            "beach-02" => Beach02(),
            "beach-03" => Beach03(),
            "beach-04" => Beach04(),
            "beach-05" => Beach05(),
            "beach-06" => Beach06(),
            "beach-07" => Beach07(),
            "beach-08" => Beach08(),
            "beach-09" => Beach09(),
            "beach-10" => Beach10(),
            "beach-11" => Beach11(),
            "beach-12" => Beach12(),
            "beach-13" => Beach13(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown beach kitchen.")
        };

        internal static string OpeningTip(string key) => key switch
        {
            "beach-01" or "beach-02" or "beach-04" => "과일을 썰어 스무디를 만드세요",
            "beach-03" or "beach-07" => "패티를 팬에 굽고 번에 올리세요",
            "beach-05" or "beach-06" or "beach-09" => "도우를 화덕에 구워 피자를 완성하세요",
            "beach-08" => "반죽을 화덕에 구워 케이크를 완성하세요",
            "beach-10" => "스무디와 피자 주문이 함께 들어옵니다",
            "beach-11" => "꼬치 재료를 팬에 구우세요",
            "beach-12" => "모든 메뉴가 나오는 대연회입니다",
            "beach-13" => "반죽을 빚어 찜기에 찌세요",
            _ => null
        };

        private static KitchenCourseSpec Beach01()
        {
            var spec = Course(
            "beach-01", "모래사장 주스 바", 210f, 5.45f, 3.9f, (120, 280, 460, 720), 1,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieBasicRecipes(),
            Crate("beach01_crate_strawberry", "strawberry", -0.62f, 3.9f, 180f),
            Crate("beach01_crate_banana", "banana", 0.62f, 3.9f, 180f),
            Station("beach01_board1", ChoppingBoard, -5.1f, 1.24f, 90f),
            Station("beach01_board2", ChoppingBoard, -5.1f, 0.0f, 90f),
            Station("beach01_work_w", Counter, -5.1f, -1.24f, 90f),
            Station("beach01_plate1", Counter, -1.24f, -3.9f, 0f, plate: true),
            Station("beach01_plate2", Counter, 0.0f, -3.9f, 0f, plate: true),
            Station("beach01_serve", ServingPass, 1.24f, -3.9f, 0f),
            Station("beach01_sink", Sink, 2.48f, -3.9f, 0f),
            Station("beach01_return", PlateReturn, 3.72f, -3.9f, 0f),
            Station("beach01_trash", TrashBin, -5.05f, -3.9f, 0f),
            Station("beach01_work_s", Counter, -2.48f, -3.9f, 0f, extinguisher: true));
            // Prep course (reference D 3.3): round clock holds until first serve.
            spec.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            return spec;
        }

        private static KitchenCourseSpec Beach02() => Course(
            "beach-02", "부두 주스 선착장", 208f, 5.75f, 4.1f, (100, 220, 340, 540), 1,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieFullRecipes(),
            Crate("beach02_crate_strawberry", "strawberry", -1.86f, 4.1f, 180f),
            Crate("beach02_crate_banana", "banana", -0.62f, 4.1f, 180f),
            Crate("beach02_crate_watermelon", "watermelon", 0.62f, 4.1f, 180f),
            Crate("beach02_crate_pineapple", "pineapple", 1.86f, 4.1f, 180f),
            Station("beach02_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach02_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach02_work_w", Counter, -5.4f, -1.24f, 90f),
            Station("beach02_plate1", Counter, -1.24f, -4.1f, 0f, plate: true),
            Station("beach02_plate2", Counter, 0.0f, -4.1f, 0f, plate: true),
            Station("beach02_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach02_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach02_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach02_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach02_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach03() => Course(
            "beach-03", "쌍둥이 데크 버거", 209f, 5.75f, 4.1f, (220, 500, 780, 1200), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            BurgerBasicRecipes(),
            Crate("beach03_crate_burger_bun", "burger_bun", -5.35f, 2f, 90f),
            Crate("beach03_crate_beef", "beef", -5.35f, 0.7f, 90f),
            Crate("beach03_crate_lettuce", "lettuce", -5.35f, -0.6f, 90f),
            Crate("beach03_crate_tomato", "tomato", 5.35f, -2f, -90f),
            Crate("beach03_crate_pineapple", "pineapple", 5.35f, -0.7f, -90f),
            Crate("beach03_crate_cheese", "cheese", 5.35f, 0.6f, -90f),
            Station("beach03_board1", ChoppingBoard, -5.35f, -1.3f, 90f),
            Station("beach03_board2", ChoppingBoard, -5.35f, -2.6f, 90f),
            Station("beach03_proc1", StovePan, 5.35f, 2.6f, -90f),
            Station("beach03_serve", ServingPass, 5.35f, 0.0f, -90f),
            Station("beach03_pass1", Counter, 0.0f, 1.24f, 0f, plate: true),
            Station("beach03_pass2", Counter, 0.0f, 0.0f, 0f, plate: true),
            Station("beach03_pass3", Counter, 0.0f, -1.24f, 0f, plate: true),
            Station("beach03_sink", Sink, -2f, -4.1f, 0f),
            Station("beach03_return", PlateReturn, -0.7f, -4.1f, 0f),
            Station("beach03_trash", TrashBin, 0.7f, -4.1f, 0f),
            Station("beach03_work", Counter, 2f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach04() => Course(
            "beach-04", "리조트 풀 주스 바", 208f, 5.75f, 4.1f, (180, 400, 620, 970), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieFullRecipes(),
            Crate("beach04_crate_strawberry", "strawberry", -1.86f, 4.1f, 180f),
            Crate("beach04_crate_banana", "banana", -0.62f, 4.1f, 180f),
            Crate("beach04_crate_watermelon", "watermelon", 0.62f, 4.1f, 180f),
            Crate("beach04_crate_pineapple", "pineapple", 1.86f, 4.1f, 180f),
            Station("beach04_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach04_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach04_work_w", Counter, -5.4f, -1.24f, 90f),
            Station("beach04_plate1", Counter, -1.24f, -4.1f, 0f, plate: true),
            Station("beach04_plate2", Counter, 0.0f, -4.1f, 0f, plate: true),
            Station("beach04_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach04_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach04_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach04_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach04_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach05()
        {
            var spec = Course(
            "beach-05", "모래뜰 피자 화덕", 180f, 5.75f, 4.1f, (160, 360, 560, 890), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            PizzaRecipes(),
            Crate("beach05_crate_dough", "dough", -1.86f, 4.1f, 180f),
            Crate("beach05_crate_tomato", "tomato", -0.62f, 4.1f, 180f),
            Crate("beach05_crate_cheese", "cheese", 0.62f, 4.1f, 180f),
            Crate("beach05_crate_mushroom", "mushroom", 1.86f, 4.1f, 180f),
            Station("beach05_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach05_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach05_work_w", Counter, -5.4f, -1.24f, 90f),
            Station("beach05_proc1", PizzaOven, 5.4f, 1.24f, -90f),
            Station("beach05_proc2", PizzaOven, 5.4f, 0f, -90f),
            Station("beach05_plate1", Counter, -1.24f, -4.1f, 0f, plate: true),
            Station("beach05_plate2", Counter, 0.0f, -4.1f, 0f, plate: true),
            Station("beach05_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach05_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach05_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach05_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach05_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));
            // Prep course (reference D 3.3): round clock holds until first serve.
            spec.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            return spec;
        }

        private static KitchenCourseSpec Beach06() => Course(
            "beach-06", "물 위 뗏목 피자", 239f, 5.45f, 3.9f, (120, 280, 460, 720), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            PizzaRecipes(),
            Crate("beach06_crate_dough", "dough", -1.86f, -3.9f, 0f),
            Crate("beach06_crate_tomato", "tomato", -0.62f, -3.9f, 0f),
            Crate("beach06_crate_cheese", "cheese", 0.62f, -3.9f, 0f),
            Crate("beach06_crate_mushroom", "mushroom", 1.86f, -3.9f, 0f),
            Station("beach06_board1", ChoppingBoard, -5.1f, 0.6f, 90f),
            Station("beach06_board2", ChoppingBoard, 5.1f, 0.6f, -90f),
            Station("beach06_proc1", PizzaOven, 5.1f, -0.6f, -90f),
            Station("beach06_plate1", Counter, -1.24f, 3.9f, 180f, plate: true),
            Station("beach06_plate2", Counter, 0.0f, 3.9f, 180f, plate: true),
            Station("beach06_serve", ServingPass, 1.24f, 3.9f, 180f),
            Station("beach06_sink", Sink, 2.48f, -3.9f, 0f),
            Station("beach06_return", PlateReturn, 3.72f, -3.9f, 0f),
            Station("beach06_trash", TrashBin, -5.05f, -3.9f, 0f),
            Station("beach06_work", Counter, 0.0f, 0.0f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach07() => Course(
            "beach-07", "섬 링 버거", 208f, 5.75f, 4.1f, (120, 260, 420, 650), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            BurgerFullRecipes(),
            Crate("beach07_crate_burger_bun", "burger_bun", -3.1f, 4.1f, 180f),
            Crate("beach07_crate_beef", "beef", -1.86f, 4.1f, 180f),
            Crate("beach07_crate_lettuce", "lettuce", -0.62f, 4.1f, 180f),
            Crate("beach07_crate_tomato", "tomato", 0.62f, 4.1f, 180f),
            Crate("beach07_crate_pineapple", "pineapple", 1.86f, 4.1f, 180f),
            Crate("beach07_crate_cheese", "cheese", 3.1f, 4.1f, 180f),
            Station("beach07_ring_n1", Counter, -1.24f, 1.55f, 180f),
            Station("beach07_ring_s1", Counter, -1.24f, -1.55f, 0f),
            Station("beach07_ring_n2", Counter, 0f, 1.55f, 180f, plate: true),
            Station("beach07_ring_s2", Counter, 0f, -1.55f, 0f),
            Station("beach07_ring_n3", Counter, 1.24f, 1.55f, 180f),
            Station("beach07_ring_s3", Counter, 1.24f, -1.55f, 0f),
            Station("beach07_ring_w", Counter, -1.86f, 0.0f, 90f),
            Station("beach07_ring_e", Counter, 1.86f, 0.0f, -90f),
            Station("beach07_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach07_board2", ChoppingBoard, -5.4f, -1.24f, 90f),
            Station("beach07_proc1", StovePan, 5.4f, 1.24f, -90f),
            Station("beach07_proc2", StovePan, 5.4f, -1.24f, -90f),
            Station("beach07_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach07_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach07_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach07_trash", TrashBin, -5.35f, -4.1f, 0f));

        private static KitchenCourseSpec Beach08() => Course(
            "beach-08", "해변 케이크 미로", 268f, 6.0f, 4.2f, (200, 440, 700, 1080), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            CakeRecipes(),
            Crate("beach08_crate_flour", "flour", -1.24f, 4.2f, 180f),
            Crate("beach08_crate_egg", "egg", 0f, 4.2f, 180f),
            Crate("beach08_crate_chocolate", "chocolate", 1.24f, 4.2f, 180f),
            Station("beach08_maze_w1", Counter, -1.7f, 2.4f, 90f),
            Station("beach08_maze_w2", Counter, -1.7f, 1.2f, 90f),
            Station("beach08_maze_w3", Counter, -1.7f, 0f, 90f),
            Station("beach08_maze_w4", Counter, -1.7f, -1.2f, 90f),
            Station("beach08_maze_e1", Counter, 1.7f, 1.8f, -90f),
            Station("beach08_maze_e2", Counter, 1.7f, 0.6f, -90f, plate: true),
            Station("beach08_maze_e3", Counter, 1.7f, -0.6f, -90f),
            Station("beach08_maze_e4", Counter, 1.7f, -1.8f, -90f),
            Station("beach08_board1", ChoppingBoard, -5.65f, 0.6f, 90f),
            Station("beach08_board2", ChoppingBoard, 5.65f, -0.6f, -90f),
            Station("beach08_proc1", PizzaOven, -5.65f, 2.6f, 90f),
            Station("beach08_proc2", PizzaOven, 5.65f, -2.6f, -90f),
            Station("beach08_serve", ServingPass, 0.0f, -4.2f, 0f),
            Station("beach08_sink", Sink, 1.24f, -4.2f, 0f),
            Station("beach08_return", PlateReturn, 2.48f, -4.2f, 0f),
            Station("beach08_trash", TrashBin, -1.24f, -4.2f, 0f),
            Station("beach08_plate", Counter, -2.48f, -4.2f, 0f, plate: true));

        private static KitchenCourseSpec Beach09() => Course(
            "beach-09", "긴 데크 피자", 238f, 6.0f, 4.1f, (180, 380, 600, 930), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            PizzaRecipes(),
            Crate("beach09_crate_dough", "dough", -1.86f, 4.1f, 180f),
            Crate("beach09_crate_tomato", "tomato", -0.62f, 4.1f, 180f),
            Crate("beach09_crate_cheese", "cheese", 0.62f, 4.1f, 180f),
            Crate("beach09_crate_mushroom", "mushroom", 1.86f, 4.1f, 180f),
            Station("beach09_board1", ChoppingBoard, -5.65f, 1.24f, 90f),
            Station("beach09_board2", ChoppingBoard, -5.65f, 0.0f, 90f),
            Station("beach09_work_w", Counter, -5.65f, -1.24f, 90f),
            Station("beach09_proc1", PizzaOven, 5.65f, 1.24f, -90f),
            Station("beach09_plate1", Counter, -1.24f, -4.1f, 0f, plate: true),
            Station("beach09_plate2", Counter, 0.0f, -4.1f, 0f, plate: true),
            Station("beach09_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach09_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach09_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach09_trash", TrashBin, -5.6f, -4.1f, 0f),
            Station("beach09_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach10() => Course(
            "beach-10", "캠프 주스·피자", 238f, 5.75f, 4.1f, (140, 300, 480, 750), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            CampRecipes(),
            Crate("beach10_crate_banana", "banana", -2.48f, 4.1f, 180f),
            Crate("beach10_crate_pineapple", "pineapple", -1.24f, 4.1f, 180f),
            Crate("beach10_crate_dough", "dough", 0f, 4.1f, 180f),
            Crate("beach10_crate_tomato", "tomato", 1.24f, 4.1f, 180f),
            Crate("beach10_crate_cheese", "cheese", 2.48f, 4.1f, 180f),
            Station("beach10_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach10_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach10_work_w", Counter, -5.4f, -1.24f, 90f),
            Station("beach10_proc1", PizzaOven, 5.4f, 1.24f, -90f),
            Station("beach10_proc2", StovePan, 5.4f, 0f, -90f),
            Station("beach10_plate1", Counter, -1.24f, -4.1f, 0f, plate: true),
            Station("beach10_plate2", Counter, 0.0f, -4.1f, 0f, plate: true),
            Station("beach10_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach10_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach10_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach10_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach10_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach11() => Course(
            "beach-11", "고래 구경 보트 꼬치", 238f, 5.75f, 4.1f, (120, 280, 460, 720), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            KebabRecipes(),
            Crate("beach11_crate_beef", "beef", -5.35f, 2f, 90f),
            Crate("beach11_crate_chicken", "chicken", -5.35f, 0.7f, 90f),
            Crate("beach11_crate_shrimp", "shrimp", -5.35f, -0.6f, 90f),
            Station("beach11_board1", ChoppingBoard, -5.35f, -1.3f, 90f),
            Station("beach11_board2", ChoppingBoard, -5.35f, -2.6f, 90f),
            Station("beach11_proc1", StovePan, 5.35f, 2.6f, -90f),
            Station("beach11_proc2", StovePan, 5.35f, 1.3f, -90f),
            Station("beach11_serve", ServingPass, 5.35f, 0.0f, -90f),
            Station("beach11_pass1", Counter, 0.0f, 1.24f, 0f, plate: true),
            Station("beach11_pass2", Counter, 0.0f, 0.0f, 0f, plate: true),
            Station("beach11_pass3", Counter, 0.0f, -1.24f, 0f, plate: true),
            Station("beach11_sink", Sink, -2f, -4.1f, 0f),
            Station("beach11_return", PlateReturn, -0.7f, -4.1f, 0f),
            Station("beach11_trash", TrashBin, 0.7f, -4.1f, 0f),
            Station("beach11_work", Counter, 2f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach12() => Course(
            "beach-12", "비치 대연회", 390f, 6.2f, 4.3f, (240, 540, 840, 1300), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            FinaleRecipes(),
            Crate("beach12_crate_strawberry", "strawberry", -4.34f, 4.3f, 180f),
            Crate("beach12_crate_banana", "banana", -3.1f, 4.3f, 180f),
            Crate("beach12_crate_burger_bun", "burger_bun", -1.86f, 4.3f, 180f),
            Crate("beach12_crate_beef", "beef", -0.62f, 4.3f, 180f),
            Crate("beach12_crate_lettuce", "lettuce", 0.62f, 4.3f, 180f),
            Crate("beach12_crate_dough", "dough", 1.86f, 4.3f, 180f),
            Crate("beach12_crate_tomato", "tomato", 3.1f, 4.3f, 180f),
            Crate("beach12_crate_cheese", "cheese", 4.34f, 4.3f, 180f),
            Crate("beach12_crate_mushroom", "mushroom", 5.58f, 4.3f, 180f),
            Station("beach12_board1", ChoppingBoard, -5.85f, 1.24f, 90f),
            Station("beach12_board2", ChoppingBoard, -5.85f, 0.0f, 90f),
            Station("beach12_work_w", Counter, -5.85f, -1.24f, 90f),
            Station("beach12_proc1", StovePan, 5.85f, 1.24f, -90f),
            Station("beach12_proc2", PizzaOven, 5.85f, 0f, -90f),
            Station("beach12_plate1", Counter, -1.24f, -4.3f, 0f, plate: true),
            Station("beach12_plate2", Counter, 0.0f, -4.3f, 0f, plate: true),
            Station("beach12_serve", ServingPass, 1.24f, -4.3f, 0f),
            Station("beach12_sink", Sink, 2.48f, -4.3f, 0f),
            Station("beach12_return", PlateReturn, 3.72f, -4.3f, 0f),
            Station("beach12_trash", TrashBin, -5.8f, -4.3f, 0f),
            Station("beach12_work_s", Counter, -2.48f, -4.3f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach13() => Course(
            "beach-13", "실내 풀 만두 찜방", 239f, 5.75f, 4.15f, (100, 220, 340, 530), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            DumplingRecipes(),
            Crate("beach13_crate_flour", "flour", -2.48f, -4.15f, 0f),
            Crate("beach13_crate_beef", "beef", -1.24f, -4.15f, 0f),
            Crate("beach13_crate_fish", "fish", 0f, -4.15f, 0f),
            Crate("beach13_crate_carrot", "carrot", 1.24f, -4.15f, 0f),
            Crate("beach13_crate_shrimp", "shrimp", 2.48f, -4.15f, 0f),
            Station("beach13_mix1", Mixer, -5.4f, 1.24f, 90f),
            Station("beach13_mix2", Mixer, -5.4f, 0.0f, 90f),
            Station("beach13_steam1", Steamer, 5.4f, 1.24f, -90f),
            Station("beach13_steam2", Steamer, 5.4f, 0.0f, -90f),
            Station("beach13_board1", ChoppingBoard, -5.4f, -1.24f, 90f),
            Station("beach13_board2", ChoppingBoard, 5.4f, -1.24f, -90f),
            Station("beach13_plate1", Counter, -1.24f, 4.15f, 180f, plate: true),
            Station("beach13_plate2", Counter, 0.0f, 4.15f, 180f, plate: true),
            Station("beach13_serve", ServingPass, 1.24f, 4.15f, 180f),
            Station("beach13_sink", Sink, 2.48f, 4.15f, 180f),
            Station("beach13_return", PlateReturn, 3.72f, 4.15f, 180f),
            Station("beach13_trash", TrashBin, -5.35f, 4.15f, 180f));

        private static CourseRecipeSpec[] SmoothieBasicRecipes() => new[]
        {
            Recipe("smoothie_strawberry", "딸기 스무디", new[] { "strawberry:chopped" }, new[] { "strawberry" }, 60, 78f),
            Recipe("smoothie_banana", "바나나 스무디", new[] { "banana:chopped" }, new[] { "banana" }, 60, 78f)
        };

        private static CourseRecipeSpec[] SmoothieFullRecipes() => new[]
        {
            Recipe("smoothie_strawberry", "딸기 스무디", new[] { "strawberry:chopped" }, new[] { "strawberry" }, 60, 78f),
            Recipe("smoothie_banana", "바나나 스무디", new[] { "banana:chopped" }, new[] { "banana" }, 60, 78f),
            Recipe("smoothie_watermelon", "수박 스무디", new[] { "watermelon:chopped" }, new[] { "watermelon" }, 65, 80f),
            Recipe("smoothie_pineapple", "파인애플 스무디", new[] { "pineapple:chopped" }, new[] { "pineapple" }, 70, 82f),
            Recipe("smoothie_mixed_fruit", "믹스 과일 스무디", new[] { "strawberry:chopped", "banana:chopped", "pineapple:chopped" }, new[] { "strawberry", "banana", "pineapple" }, 110, 100f)
        };

        private static CourseRecipeSpec[] BurgerBasicRecipes() => new[]
        {
            Recipe("burger_lettuce", "양상추 버거", new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_tomato", "토마토 버거", new[] { "burger_bun:prepared", "beef:cooked", "tomato:chopped" }, new[] { "burger_bun", "cooked_beef", "tomato" }, 115, 90f),
            Recipe("burger_pineapple", "파인애플 버거", new[] { "burger_bun:prepared", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "pineapple" }, 120, 92f)
        };

        private static CourseRecipeSpec[] BurgerFullRecipes() => new[]
        {
            Recipe("burger_basic", "클래식 버거", new[] { "burger_bun:prepared", "beef:cooked" }, new[] { "burger_bun", "cooked_beef" }, 95, 80f),
            Recipe("burger_cheese", "치즈버거", new[] { "burger_bun:prepared", "beef:cooked", "cheese:chopped" }, new[] { "burger_bun", "cooked_beef", "cheese" }, 120, 90f),
            Recipe("burger_lettuce", "양상추 버거", new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_lettuce_tomato", "양상추 토마토 버거", new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce", "tomato" }, 140, 100f),
            Recipe("burger_pineapple", "파인애플 버거", new[] { "burger_bun:prepared", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "pineapple" }, 120, 92f)
        };

        private static CourseRecipeSpec[] PizzaRecipes() => new[]
        {
            Recipe("pizza_tomato", "토마토 피자", new[] { "dough:cooked", "tomato:chopped", "cheese:chopped" }, new[] { "dough", "tomato", "cheese" }, 130, 95f),
            Recipe("pizza_mushroom", "버섯 피자", new[] { "dough:cooked", "mushroom:chopped", "cheese:chopped" }, new[] { "dough", "mushroom", "cheese" }, 135, 98f),
            Recipe("pizza_garden", "토마토 버섯 피자", new[] { "dough:cooked", "tomato:chopped", "mushroom:chopped", "cheese:chopped" }, new[] { "dough", "tomato", "mushroom", "cheese" }, 160, 110f)
        };

        private static CourseRecipeSpec[] CakeRecipes() => new[]
        {
            Recipe("cake_plain", "플레인 케이크", new[] { "flour:cooked", "egg:prepared" }, new[] { "flour", "egg" }, 110, 92f),
            Recipe("cake_chocolate", "초콜릿 케이크", new[] { "flour:cooked", "egg:prepared", "chocolate:chopped" }, new[] { "flour", "egg", "chocolate" }, 145, 105f),
            Recipe("cake_choco_chip", "초코칩 케이크", new[] { "flour:cooked", "chocolate:chopped" }, new[] { "flour", "chocolate" }, 120, 96f)
        };

        private static CourseRecipeSpec[] CampRecipes() => new[]
        {
            Recipe("smoothie_banana", "바나나 스무디", new[] { "banana:chopped" }, new[] { "banana" }, 60, 78f),
            Recipe("smoothie_pineapple", "파인애플 스무디", new[] { "pineapple:chopped" }, new[] { "pineapple" }, 70, 82f),
            Recipe("pizza_tomato", "토마토 피자", new[] { "dough:cooked", "tomato:chopped", "cheese:chopped" }, new[] { "dough", "tomato", "cheese" }, 130, 95f)
        };

        private static CourseRecipeSpec[] KebabRecipes() => new[]
        {
            Recipe("kebab_beef", "소고기 꼬치", new[] { "beef:cooked" }, new[] { "cooked_beef" }, 85, 80f),
            Recipe("kebab_chicken", "닭고기 꼬치", new[] { "chicken:cooked" }, new[] { "cooked_chicken" }, 85, 80f),
            Recipe("kebab_shrimp", "새우 꼬치", new[] { "shrimp:cooked" }, new[] { "cooked_shrimp" }, 90, 82f),
            Recipe("kebab_mixed", "모둠 꼬치", new[] { "beef:cooked", "chicken:cooked" }, new[] { "cooked_beef", "cooked_chicken" }, 130, 98f)
        };

        private static CourseRecipeSpec[] FinaleRecipes() => new[]
        {
            Recipe("smoothie_strawberry", "딸기 스무디", new[] { "strawberry:chopped" }, new[] { "strawberry" }, 60, 78f),
            Recipe("smoothie_banana", "바나나 스무디", new[] { "banana:chopped" }, new[] { "banana" }, 60, 78f),
            Recipe("burger_lettuce", "양상추 버거", new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_basic", "클래식 버거", new[] { "burger_bun:prepared", "beef:cooked" }, new[] { "burger_bun", "cooked_beef" }, 95, 80f),
            Recipe("pizza_tomato", "토마토 피자", new[] { "dough:cooked", "tomato:chopped", "cheese:chopped" }, new[] { "dough", "tomato", "cheese" }, 130, 95f),
            Recipe("pizza_mushroom", "버섯 피자", new[] { "dough:cooked", "mushroom:chopped", "cheese:chopped" }, new[] { "dough", "mushroom", "cheese" }, 135, 98f)
        };

        private static CourseRecipeSpec[] DumplingRecipes() => new[]
        {
            new CourseRecipeSpec
            {
                recipeId = "steamed_fish", titleKo = "생선찜",
                requiredTokens = new[] { "fish:steamed" }, iconIds = new[] { "fish" },
                basePoints = 65, orderDuration = 82f
            },
            Dumpling("beef", "소고기 만두", 95),
            Dumpling("carrot", "당근 만두", 90),
            Dumpling("shrimp", "새우 만두", 96)
        };

        private static CourseRecipeSpec Dumpling(string filling, string label, int points) => new CourseRecipeSpec
        {
            recipeId = $"dumpling_{filling}",
            titleKo = label,
            requiredTokens = new[] { $"{Oc2RecipeEngine.MixedDoughPrefix}{filling}:steamed" },
            iconIds = new[] { filling, "flour" },
            basePoints = points,
            orderDuration = 104f
        };

        private static CourseRecipeSpec Recipe(string id, string title, string[] tokens, string[] icons, int pts, float dur) =>
            new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, requiredTokens = tokens, iconIds = icons,
                basePoints = pts, orderDuration = dur
            };

        private static KitchenCourseSpec Course(string key, string title, float duration, float halfX, float halfZ,
            (int first, int second, int third, int fourth) stars, int confirmedPlayerCount, Vector3 firstSpawn,
            Vector3 secondSpawn, CourseRecipeSpec[] recipes, params CourseStationSpec[] stations)
        {
            return new KitchenCourseSpec
            {
                stageId = key,
                courseId = key,
                titleKo = title,
                theme = KitchenTheme.Beach,
                roundDurationSeconds = duration,
                halfX = halfX,
                halfZ = halfZ,
                gridStep = 0.96f,
                star1Threshold = stars.first,
                star2Threshold = stars.second,
                star3Threshold = stars.third,
                star4Threshold = stars.fourth,
                starThresholdsByPlayerCount = new[]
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
                recipes = recipes,
                stations = stations
            };
        }

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z, float yaw = 0f)
        {
            var crate = Station(id, StationKind.Crate, x, z, yaw);
            crate.crateIngredient = ingredient;
            crate.labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(ingredient, out var label) ? label : ingredient;
            return crate;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z, float yaw = 0f,
            bool plate = false, bool extinguisher = false) => new CourseStationSpec
        {
            stationId = id,
            labelKo = kind switch
            {
                ChoppingBoard => "도마",
                StovePan => "팬",
                PizzaOven => "화덕",
                Mixer => "반죽기",
                Steamer => "찜기",
                ServingPass => "배식대",
                PlateReturn => "접시 반환대",
                Sink => "싱크대",
                TrashBin => "쓰레기통",
                _ => "작업대"
            },
            kind = kind,
            position = new Vector3(x, 0f, z),
            yawDeg = yaw,
            startsWithPlate = plate,
            startsWithExtinguisher = extinguisher,
            startsWithPan = kind == StovePan,
            startsWithMixingBowl = kind == Mixer,
            startsWithSteamerBasket = kind == Steamer
        };
    }
}
