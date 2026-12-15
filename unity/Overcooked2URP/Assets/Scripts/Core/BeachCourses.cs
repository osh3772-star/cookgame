using System;
using UnityEngine;
using static Overcooked.StationKind;

namespace Overcooked
{
    // Beach theme courses (beach-01 .. beach-13), built 2026-11-26 by Muse from the
    // customer reference pack in refs/spec (layout-start/gameplay/result-card images and
    // SPEC.md numbers). Times and star thresholds in SPEC.md (result-card measured) win
    // over the CODEX-SURF-DATA table where the two disagree by 1-2 s of display rounding;
    // the star thresholds agreed exactly.
    //
    // Final QA step 6 replaced the substitute processes with the pack's own
    // processes: smoothies run through the blender + cup with real quantities
    // (R3.1), kebabs are threaded onto skewers and grilled on the BBQ with a
    // bellows-fed heat model (R3.2), the water gun washes dishes at range
    // (beach-03/04/10), cakes and pancakes run on the shared batter rules
    // (mixer -> oven / pan, R2.10), and the burger pools carry the full
    // combinations. Round times and star thresholds are untouched by step 6:
    // the beach time base is settled by step 7 measurement, not here.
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
            "beach-01" or "beach-02" or "beach-04" => Oc2Loc.T("과일을 썰어 블렌더에 갈고 컵에 담으세요"),
            "beach-03" or "beach-07" => Oc2Loc.T("패티를 팬에 굽고 번에 올리세요"),
            "beach-05" or "beach-06" or "beach-09" => Oc2Loc.T("꼬치를 꿰어 바비큐에 굽고 풀무로 불을 살리세요"),
            "beach-08" => Oc2Loc.T("반죽을 믹서에 섞어 화덕에 구우세요"),
            "beach-10" => Oc2Loc.T("스무디와 꼬치 주문이 함께 들어옵니다"),
            "beach-11" => Oc2Loc.T("꼬치와 팬케이크를 함께 만드세요"),
            "beach-12" => Oc2Loc.T("스무디·버거·꼬치 대연회입니다"),
            "beach-13" => Oc2Loc.T("반죽을 빚어 찜기에 찌세요"),
            _ => null
        };

        private static KitchenCourseSpec Beach01()
        {
            var spec = Course(
            "beach-01", Oc2Loc.T("모래사장 주스 바"), 210f, 5.45f, 3.9f, (120, 280, 460, 720), 1,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieBasicRecipes(),
            Crate("beach01_crate_strawberry", "strawberry", -0.62f, 3.9f, 180f),
            Crate("beach01_crate_banana", "banana", 0.62f, 3.9f, 180f),
            Station("beach01_board1", ChoppingBoard, -5.1f, 1.24f, 90f),
            Station("beach01_board2", ChoppingBoard, -5.1f, 0.0f, 90f),
            Station("beach01_blender", Blender, -5.1f, -1.24f, 90f),
            Station("beach01_cup1", Counter, -1.24f, -3.9f, 0f, cup: true),
            Station("beach01_cup2", Counter, 0.0f, -3.9f, 0f, cup: true),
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
            "beach-02", Oc2Loc.T("부두 주스 선착장"), 208f, 5.75f, 4.1f, (100, 220, 340, 540), 1,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieFullRecipes(),
            Crate("beach02_crate_strawberry", "strawberry", -1.86f, 4.1f, 180f),
            Crate("beach02_crate_banana", "banana", -0.62f, 4.1f, 180f),
            Crate("beach02_crate_watermelon", "watermelon", 0.62f, 4.1f, 180f),
            Crate("beach02_crate_pineapple", "pineapple", 1.86f, 4.1f, 180f),
            Station("beach02_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach02_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach02_blender", Blender, -5.4f, -1.24f, 90f),
            Station("beach02_cup1", Counter, -1.24f, -4.1f, 0f, cup: true),
            Station("beach02_cup2", Counter, 0.0f, -4.1f, 0f, cup: true),
            Station("beach02_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach02_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach02_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach02_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach02_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach03() => Course(
            "beach-03", Oc2Loc.T("쌍둥이 데크 버거"), 209f, 5.75f, 4.1f, (220, 500, 780, 1200), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            BurgerBeach03Recipes(),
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
            Station("beach03_work", Counter, 2f, -4.1f, 0f, extinguisher: true),
            Station("beach03_gun", Counter, 3.3f, -4.1f, 0f, waterGun: true));

        private static KitchenCourseSpec Beach04() => Course(
            "beach-04", Oc2Loc.T("리조트 풀 주스 바"), 208f, 5.75f, 4.1f, (180, 400, 620, 970), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            SmoothieFullRecipes(),
            Crate("beach04_crate_strawberry", "strawberry", -1.86f, 4.1f, 180f),
            Crate("beach04_crate_banana", "banana", -0.62f, 4.1f, 180f),
            Crate("beach04_crate_watermelon", "watermelon", 0.62f, 4.1f, 180f),
            Crate("beach04_crate_pineapple", "pineapple", 1.86f, 4.1f, 180f),
            Station("beach04_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach04_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach04_blender", Blender, -5.4f, -1.24f, 90f),
            Station("beach04_cup1", Counter, -1.24f, -4.1f, 0f, cup: true),
            Station("beach04_cup2", Counter, 0.0f, -4.1f, 0f, cup: true),
            Station("beach04_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach04_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach04_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach04_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach04_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true),
            Station("beach04_gun", Counter, 4.96f, -4.1f, 0f, waterGun: true));

        private static KitchenCourseSpec Beach05()
        {
            var spec = Course(
            "beach-05", Oc2Loc.T("모래뜰 바비큐장"), 180f, 5.75f, 4.1f, (160, 360, 560, 890), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            KebabRecipes(),
            Crate("beach05_crate_tomato", "tomato", -1.86f, 4.1f, 180f),
            Crate("beach05_crate_chicken", "chicken", -0.62f, 4.1f, 180f),
            Crate("beach05_crate_beef", "beef", 0.62f, 4.1f, 180f),
            Crate("beach05_crate_mushroom", "mushroom", 1.86f, 4.1f, 180f),
            Crate("beach05_crate_pineapple", "pineapple", -5.4f, -1.24f, 90f),
            Station("beach05_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach05_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach05_bbq1", Barbecue, 5.4f, 1.24f, -90f),
            Station("beach05_bbq2", Barbecue, 5.4f, 0f, -90f),
            Station("beach05_skewer", SkewerStand, -1.24f, -4.1f, 0f),
            Station("beach05_bellows", Counter, 0.0f, -4.1f, 0f, bellows: true, extinguisher: true),
            Station("beach05_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach05_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach05_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach05_trash", TrashBin, -5.35f, -4.1f, 0f));
            // Prep course (reference D 3.3): round clock holds until first serve.
            spec.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            return spec;
        }

        private static KitchenCourseSpec Beach06() => Course(
            "beach-06", Oc2Loc.T("물 위 뗏목 바비큐"), 239f, 5.45f, 3.9f, (120, 280, 460, 720), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            KebabRecipes(),
            Crate("beach06_crate_pineapple", "pineapple", -3.72f, -3.9f, 0f),
            Crate("beach06_crate_tomato", "tomato", -2.48f, -3.9f, 0f),
            Crate("beach06_crate_chicken", "chicken", -1.24f, -3.9f, 0f),
            Crate("beach06_crate_beef", "beef", 0.62f, -3.9f, 0f),
            Crate("beach06_crate_mushroom", "mushroom", 1.86f, -3.9f, 0f),
            Station("beach06_board1", ChoppingBoard, -5.1f, 0.6f, 90f),
            Station("beach06_board2", ChoppingBoard, 5.1f, 0.6f, -90f),
            Station("beach06_bbq", Barbecue, 5.1f, -0.6f, -90f),
            Station("beach06_skewer", SkewerStand, -5.1f, -0.6f, 90f),
            Station("beach06_bellows", Counter, -1.24f, 3.9f, 180f, bellows: true),
            Station("beach06_work_n", Counter, 0.0f, 3.9f, 180f),
            Station("beach06_serve", ServingPass, 1.24f, 3.9f, 180f),
            Station("beach06_sink", Sink, 2.48f, -3.9f, 0f),
            Station("beach06_return", PlateReturn, 3.72f, -3.9f, 0f),
            Station("beach06_trash", TrashBin, -5.05f, -3.9f, 0f),
            // Raft lever (follow-up): the centre of the raft is the joystick
            // that drives it between the two shores; the extinguisher counter
            // shifts one column east to make room for it.
            Station("beach06_lever", Joystick, 0.0f, 0.0f, 0f),
            Station("beach06_work", Counter, 1.24f, 0.0f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach07()
        {
            var spec = Course(
            "beach-07", Oc2Loc.T("섬 링 버거"), 208f, 5.75f, 4.1f, (120, 260, 420, 650), 2,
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
            // The two pans share the stove burn timeline, so a burnt patty
            // sets the station on fire - and a station fire is only cleared
            // by the extinguisher spray. The east ring counter carries the
            // course's extinguisher source, on the same side as the pans.
            Station("beach07_ring_e", Counter, 1.86f, 0.0f, -90f, extinguisher: true),
            Station("beach07_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach07_board2", ChoppingBoard, -5.4f, -1.24f, 90f),
            Station("beach07_proc1", StovePan, 5.4f, 1.24f, -90f),
            Station("beach07_proc2", StovePan, 5.4f, -1.24f, -90f),
            Station("beach07_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach07_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach07_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach07_trash", TrashBin, -5.35f, -4.1f, 0f));
            // Ring conveyor (step 6): four belt strips form the ring around
            // the centre counters; the rig reverses every strip on a cycle.
            spec.floorBelts = new[]
            {
                Belt("beach07_belt_n", 0f, 1.55f, 1.9f, 0.5f, 0.85f, 0f),
                Belt("beach07_belt_e", 1.86f, 0f, 0.5f, 1.55f, 0f, -0.85f),
                Belt("beach07_belt_s", 0f, -1.55f, 1.9f, 0.5f, -0.85f, 0f),
                Belt("beach07_belt_w", -1.86f, 0f, 0.5f, 1.55f, 0f, 0.85f)
            };
            return spec;
        }

        private static KitchenCourseSpec Beach08()
        {
            var spec = Course(
            "beach-08", Oc2Loc.T("해변 케이크 미로"), 268f, 6.0f, 4.2f, (200, 440, 700, 1080), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            CakeRecipes(),
            Crate("beach08_crate_honey", "honey", -2.48f, 4.2f, 180f),
            Crate("beach08_crate_flour", "flour", -1.24f, 4.2f, 180f),
            Crate("beach08_crate_egg", "egg", 0f, 4.2f, 180f),
            Crate("beach08_crate_chocolate", "chocolate", 1.24f, 4.2f, 180f),
            Crate("beach08_crate_carrot", "carrot", 2.48f, 4.2f, 180f),
            Station("beach08_maze_w1", Counter, -1.7f, 2.4f, 90f),
            // The two ovens share the burn timeline, so a cake left inside
            // sets the oven on fire - and a station fire is only cleared by
            // the extinguisher spray. The maze counter by the belt column
            // carries the course's extinguisher source, central to both.
            Station("beach08_maze_w2", Counter, -1.7f, 1.2f, 90f, extinguisher: true),
            Station("beach08_mix_w", Mixer, -1.7f, 0f, 90f),
            Station("beach08_maze_w4", Counter, -1.7f, -1.2f, 90f),
            Station("beach08_maze_e1", Counter, 1.7f, 1.8f, -90f),
            Station("beach08_maze_e2", Counter, 1.7f, 0.6f, -90f, plate: true),
            Station("beach08_mix_e", Mixer, 1.7f, -0.6f, -90f),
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
            // Vertical belt (step 6): the west walkway column carries chefs
            // and dropped items south, ending at the trash bin on the same
            // column - the belt-end trash of the design.
            spec.floorBelts = new[]
            {
                Belt("beach08_belt_w", -1.24f, 0.2f, 0.48f, 3.6f, 0f, -0.85f)
            };
            return spec;
        }

        private static KitchenCourseSpec Beach09() => Course(
            "beach-09", Oc2Loc.T("긴 데크 바비큐"), 238f, 6.0f, 4.1f, (180, 380, 600, 930), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            KebabRecipes(),
            Crate("beach09_crate_tomato", "tomato", -1.86f, 4.1f, 180f),
            Crate("beach09_crate_chicken", "chicken", -0.62f, 4.1f, 180f),
            Crate("beach09_crate_beef", "beef", 0.62f, 4.1f, 180f),
            Crate("beach09_crate_mushroom", "mushroom", 1.86f, 4.1f, 180f),
            Crate("beach09_crate_pineapple", "pineapple", -5.65f, -1.24f, 90f),
            Station("beach09_board1", ChoppingBoard, -5.65f, 1.24f, 90f),
            Station("beach09_board2", ChoppingBoard, -5.65f, 0.0f, 90f),
            Station("beach09_bbq", Barbecue, 5.65f, 1.24f, -90f),
            Station("beach09_skewer", SkewerStand, -1.24f, -4.1f, 0f),
            Station("beach09_bellows", Counter, 0.0f, -4.1f, 0f, bellows: true),
            Station("beach09_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach09_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach09_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach09_trash", TrashBin, -5.6f, -4.1f, 0f),
            Station("beach09_work_s", Counter, -2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach10() => Course(
            "beach-10", Oc2Loc.T("캠프 주스·바비큐"), 238f, 5.75f, 4.1f, (140, 300, 480, 750), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            CampRecipes(),
            Crate("beach10_crate_banana", "banana", -2.48f, 4.1f, 180f),
            Crate("beach10_crate_pineapple", "pineapple", -1.24f, 4.1f, 180f),
            Crate("beach10_crate_chicken", "chicken", 0f, 4.1f, 180f),
            Crate("beach10_crate_tomato", "tomato", 1.24f, 4.1f, 180f),
            Crate("beach10_crate_mushroom", "mushroom", 2.48f, 4.1f, 180f),
            Crate("beach10_crate_beef", "beef", 3.72f, 4.1f, 180f),
            Station("beach10_board1", ChoppingBoard, -5.4f, 1.24f, 90f),
            Station("beach10_board2", ChoppingBoard, -5.4f, 0.0f, 90f),
            Station("beach10_skewer", SkewerStand, -5.4f, -1.24f, 90f),
            Station("beach10_blender", Blender, 5.4f, 1.24f, -90f),
            Station("beach10_bbq", Barbecue, 5.4f, 0f, -90f),
            Station("beach10_cup1", Counter, -1.24f, -4.1f, 0f, cup: true),
            Station("beach10_cup2", Counter, 0.0f, -4.1f, 0f, cup: true),
            Station("beach10_serve", ServingPass, 1.24f, -4.1f, 0f),
            Station("beach10_sink", Sink, 2.48f, -4.1f, 0f),
            Station("beach10_return", PlateReturn, 3.72f, -4.1f, 0f),
            Station("beach10_trash", TrashBin, -5.35f, -4.1f, 0f),
            Station("beach10_bellows", Counter, -2.48f, -4.1f, 0f, bellows: true),
            // Environment-fire follow-up: the shared floor-fire field ignites
            // on this deck, so the course needs an extinguisher source (floor
            // fires are sprayed through the IFloorFireRig extinguisher path,
            // as on 5-2 - and the water gun below douses any burning zone
            // inside its spray cone on top of washing dishes).
            Station("beach10_work_s", Counter, -3.72f, -4.1f, 0f, extinguisher: true),
            Station("beach10_gun", Counter, 4.96f, -4.1f, 0f, waterGun: true));

        private static KitchenCourseSpec Beach11() => Course(
            "beach-11", Oc2Loc.T("고래 구경 보트 주방"), 238f, 5.75f, 4.1f, (120, 280, 460, 720), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            BoatRecipes(),
            Crate("beach11_crate_beef", "beef", -5.35f, 2.6f, 90f),
            Crate("beach11_crate_chicken", "chicken", -5.35f, 1.3f, 90f),
            Crate("beach11_crate_tomato", "tomato", -5.35f, -2.6f, 90f),
            // Rotating ingredient stands (follow-up): the four pancake crates
            // ride two turntable rafts in pools at (-3.1, 0) and (3.1, 0) -
            // flour+egg west, chocolate+strawberry east, two slots each. The
            // rig parents them to the stand pivots; the buttons on the far
            // north/south rows rotate both stands a quarter turn per press.
            Crate("beach11_crate_flour", "flour", -3.72f, 0.0f, -90f),
            Crate("beach11_crate_egg", "egg", -2.48f, 0.0f, 90f),
            Crate("beach11_crate_chocolate", "chocolate", 2.48f, 0.0f, -90f),
            Crate("beach11_crate_strawberry", "strawberry", 3.72f, 0.0f, 90f),
            Crate("beach11_crate_mushroom", "mushroom", -4.34f, -4.1f, 0f),
            Crate("beach11_crate_pineapple", "pineapple", 4.34f, -4.1f, 0f),
            Station("beach11_board1", ChoppingBoard, -5.35f, 0.0f, 90f),
            Station("beach11_board2", ChoppingBoard, -5.35f, -1.3f, 90f),
            Station("beach11_bbq", Barbecue, 5.35f, 2.6f, -90f),
            Station("beach11_proc1", StovePan, 5.35f, 1.3f, -90f),
            Station("beach11_serve", ServingPass, 5.35f, 0.0f, -90f),
            Station("beach11_skewer", SkewerStand, 5.35f, -1.3f, -90f),
            Station("beach11_bellows", Counter, 5.35f, -2.6f, -90f, bellows: true),
            Station("beach11_pass1", Counter, 0.0f, 1.24f, 0f, plate: true),
            Station("beach11_mix", Mixer, 0.0f, 0.0f, 0f),
            Station("beach11_pass3", Counter, 0.0f, -1.24f, 0f, plate: true),
            Station("beach11_button_n", Counter, 0.0f, 4.1f, 180f),
            Station("beach11_sink", Sink, -2.48f, -4.1f, 0f),
            Station("beach11_return", PlateReturn, -1.24f, -4.1f, 0f),
            Station("beach11_button_s", Counter, 0.0f, -4.1f, 0f),
            Station("beach11_trash", TrashBin, 1.24f, -4.1f, 0f),
            Station("beach11_work", Counter, 2.48f, -4.1f, 0f, extinguisher: true));

        private static KitchenCourseSpec Beach12() => Course(
            "beach-12", Oc2Loc.T("비치 대연회"), 390f, 6.2f, 4.3f, (240, 540, 840, 1300), 2,
            new Vector3(-1.6f, 0f, -0.6f), new Vector3(1.6f, 0f, 0.6f),
            FinaleRecipes(),
            Crate("beach12_crate_strawberry", "strawberry", -4.34f, 4.3f, 180f),
            Crate("beach12_crate_banana", "banana", -3.1f, 4.3f, 180f),
            Crate("beach12_crate_burger_bun", "burger_bun", -1.86f, 4.3f, 180f),
            Crate("beach12_crate_beef", "beef", -0.62f, 4.3f, 180f),
            Crate("beach12_crate_lettuce", "lettuce", 0.62f, 4.3f, 180f),
            Crate("beach12_crate_tomato", "tomato", 1.86f, 4.3f, 180f),
            Crate("beach12_crate_chicken", "chicken", 3.1f, 4.3f, 180f),
            Crate("beach12_crate_pineapple", "pineapple", 4.34f, 4.3f, 180f),
            Crate("beach12_crate_mushroom", "mushroom", 5.58f, 4.3f, 180f),
            Station("beach12_board1", ChoppingBoard, -5.85f, 1.24f, 90f),
            Station("beach12_board2", ChoppingBoard, -5.85f, 0.0f, 90f),
            Station("beach12_skewer", SkewerStand, -5.85f, -1.24f, 90f),
            Station("beach12_proc1", StovePan, 5.85f, 1.24f, -90f),
            Station("beach12_proc2", Blender, 5.85f, 0f, -90f),
            Station("beach12_bbq", Barbecue, 5.85f, -1.24f, -90f),
            Station("beach12_plate1", Counter, -1.24f, -4.3f, 0f, plate: true),
            Station("beach12_cup1", Counter, 0.0f, -4.3f, 0f, cup: true),
            Station("beach12_serve", ServingPass, 1.24f, -4.3f, 0f),
            Station("beach12_sink", Sink, 2.48f, -4.3f, 0f),
            Station("beach12_return", PlateReturn, 3.72f, -4.3f, 0f),
            Station("beach12_trash", TrashBin, -5.8f, -4.3f, 0f),
            Station("beach12_work_s", Counter, -2.48f, -4.3f, 0f, extinguisher: true),
            Station("beach12_bellows", Counter, 4.96f, -4.3f, 0f, bellows: true));

        private static KitchenCourseSpec Beach13()
        {
            var spec = Course(
            "beach-13", Oc2Loc.T("실내 풀 만두 찜방"), 239f, 5.75f, 4.15f, (100, 220, 340, 530), 2,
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
            // Two-way centre belt (step 6): one strip down the middle that
            // the rig flips on a cycle, so the carry direction alternates.
            spec.floorBelts = new[]
            {
                Belt("beach13_belt_c", 0f, 0f, 4.4f, 0.5f, 0.85f, 0f)
            };
            return spec;
        }

        // ---- Recipe pools ----

        private static CourseRecipeSpec[] SmoothieBasicRecipes() => new[]
        {
            Smoothie("smoothie_strawberry", Oc2Loc.T("딸기 스무디"), 100, 90f, ("strawberry", 3)),
            Smoothie("smoothie_banana", Oc2Loc.T("바나나 스무디"), 100, 90f, ("banana", 3))
        };

        private static CourseRecipeSpec[] SmoothieFullRecipes() => new[]
        {
            Smoothie("smoothie_strawberry", Oc2Loc.T("딸기 스무디"), 100, 90f, ("strawberry", 3)),
            Smoothie("smoothie_banana", Oc2Loc.T("바나나 스무디"), 100, 90f, ("banana", 3)),
            Smoothie("smoothie_watermelon", Oc2Loc.T("수박 스무디"), 110, 95f, ("watermelon", 3)),
            Smoothie("smoothie_pineapple", Oc2Loc.T("파인애플 스무디"), 115, 95f, ("pineapple", 3)),
            Smoothie("smoothie_banana_pineapple", Oc2Loc.T("바나나 파인애플 스무디"), 130, 105f, ("banana", 2), ("pineapple", 2)),
            Smoothie("smoothie_four_fruit", Oc2Loc.T("네 과일 스무디"), 140, 110f,
                ("strawberry", 1), ("banana", 1), ("watermelon", 1), ("pineapple", 1))
        };

        private static CourseRecipeSpec[] BurgerBeach03Recipes() => new[]
        {
            Recipe("burger_lettuce", Oc2Loc.T("양상추 버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_tomato", Oc2Loc.T("토마토 버거"), new[] { "burger_bun:prepared", "beef:cooked", "tomato:chopped" }, new[] { "burger_bun", "cooked_beef", "tomato" }, 115, 90f),
            Recipe("burger_pineapple", Oc2Loc.T("파인애플 버거"), new[] { "burger_bun:prepared", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "pineapple" }, 120, 92f),
            Recipe("burger_lettuce_cheese", Oc2Loc.T("양상추 치즈버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "cheese:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce", "cheese" }, 135, 98f),
            Recipe("burger_lettuce_tomato", Oc2Loc.T("양상추 토마토 버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce", "tomato" }, 140, 100f),
            // Double patty (step 6): the multiset rules already count
            // duplicates, so two patties on one bun is a data-only recipe.
            Recipe("burger_pineapple_double", Oc2Loc.T("파인애플 더블 버거"), new[] { "burger_bun:prepared", "beef:cooked", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "cooked_beef", "pineapple" }, 150, 105f)
        };

        private static CourseRecipeSpec[] BurgerFullRecipes() => new[]
        {
            Recipe("burger_basic", Oc2Loc.T("클래식 버거"), new[] { "burger_bun:prepared", "beef:cooked" }, new[] { "burger_bun", "cooked_beef" }, 95, 80f),
            Recipe("burger_cheese", Oc2Loc.T("치즈버거"), new[] { "burger_bun:prepared", "beef:cooked", "cheese:chopped" }, new[] { "burger_bun", "cooked_beef", "cheese" }, 120, 90f),
            Recipe("burger_lettuce", Oc2Loc.T("양상추 버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_lettuce_tomato", Oc2Loc.T("양상추 토마토 버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce", "tomato" }, 140, 100f),
            Recipe("burger_pineapple", Oc2Loc.T("파인애플 버거"), new[] { "burger_bun:prepared", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "pineapple" }, 120, 92f),
            Recipe("burger_pineapple_double", Oc2Loc.T("파인애플 더블 버거"), new[] { "burger_bun:prepared", "beef:cooked", "beef:cooked", "pineapple:chopped" }, new[] { "burger_bun", "cooked_beef", "cooked_beef", "pineapple" }, 150, 105f)
        };

        private static CourseRecipeSpec[] KebabRecipes() => new[]
        {
            // The four documented combinations (reference R3.2): ingredients
            // are threaded chopped and the BBQ flips them to cooked, so the
            // served tokens are the cooked multiset.
            Recipe("kebab_tomato_chicken", Oc2Loc.T("토마토 닭 꼬치"), new[] { "tomato:cooked", "chicken:cooked" }, new[] { "tomato", "chicken" }, 110, 88f),
            Recipe("kebab_tomato_chicken_beef", Oc2Loc.T("토마토 닭·소 꼬치"), new[] { "tomato:cooked", "chicken:cooked", "beef:cooked" }, new[] { "tomato", "chicken", "beef" }, 145, 100f),
            Recipe("kebab_pineapple_mushroom_beef", Oc2Loc.T("파인애플 버섯 소 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "beef:cooked" }, new[] { "pineapple", "mushroom", "beef" }, 145, 100f),
            Recipe("kebab_pineapple_mushroom_tomato", Oc2Loc.T("파인애플 버섯 토마토 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "tomato:cooked" }, new[] { "pineapple", "mushroom", "tomato" }, 140, 98f)
        };

        private static CourseRecipeSpec[] CakeRecipes() => new[]
        {
            // Batter cakes (R2.10): flour + egg + one chopped extra go through
            // the mixer, the batter bakes loose in the oven, and the finished
            // cake is plated by hand - so the served token is the cake itself.
            Recipe("cake_honey", Oc2Loc.T("꿀 케이크"), new[] { "cake_honey:cooked" }, new[] { "flour", "egg", "honey" }, 130, 100f),
            Recipe("cake_carrot", Oc2Loc.T("당근 케이크"), new[] { "cake_carrot:cooked" }, new[] { "flour", "egg", "carrot" }, 135, 102f),
            Recipe("cake_chocolate", Oc2Loc.T("초콜릿 케이크"), new[] { "cake_chocolate:cooked" }, new[] { "flour", "egg", "chocolate" }, 145, 105f)
        };

        private static CourseRecipeSpec[] CampRecipes() => new[]
        {
            Smoothie("smoothie_banana", Oc2Loc.T("바나나 스무디"), 100, 90f, ("banana", 3)),
            Smoothie("smoothie_pineapple", Oc2Loc.T("파인애플 스무디"), 115, 95f, ("pineapple", 3)),
            Smoothie("smoothie_banana_pineapple", Oc2Loc.T("바나나 파인애플 스무디"), 130, 105f, ("banana", 2), ("pineapple", 2)),
            Recipe("kebab_tomato_chicken", Oc2Loc.T("토마토 닭 꼬치"), new[] { "tomato:cooked", "chicken:cooked" }, new[] { "tomato", "chicken" }, 110, 88f),
            Recipe("kebab_pineapple_mushroom_beef", Oc2Loc.T("파인애플 버섯 소 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "beef:cooked" }, new[] { "pineapple", "mushroom", "beef" }, 145, 100f)
        };

        private static CourseRecipeSpec[] BoatRecipes() => new[]
        {
            Recipe("kebab_tomato_chicken", Oc2Loc.T("토마토 닭 꼬치"), new[] { "tomato:cooked", "chicken:cooked" }, new[] { "tomato", "chicken" }, 110, 88f),
            Recipe("kebab_tomato_chicken_beef", Oc2Loc.T("토마토 닭·소 꼬치"), new[] { "tomato:cooked", "chicken:cooked", "beef:cooked" }, new[] { "tomato", "chicken", "beef" }, 145, 100f),
            Recipe("kebab_pineapple_mushroom_beef", Oc2Loc.T("파인애플 버섯 소 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "beef:cooked" }, new[] { "pineapple", "mushroom", "beef" }, 145, 100f),
            Recipe("kebab_pineapple_mushroom_tomato", Oc2Loc.T("파인애플 버섯 토마토 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "tomato:cooked" }, new[] { "pineapple", "mushroom", "tomato" }, 140, 98f),
            // Pancakes (R2.9): plain and chocolate fry from their batters; the
            // strawberry pancake is a plain pancake topped with chopped
            // strawberry on the plate.
            Recipe("pancake_plain", Oc2Loc.T("플레인 팬케이크"), new[] { "pancake:cooked" }, new[] { "flour", "egg" }, 95, 85f),
            Recipe("pancake_chocolate", Oc2Loc.T("초콜릿 팬케이크"), new[] { "pancake_chocolate:cooked" }, new[] { "flour", "egg", "chocolate" }, 120, 95f),
            Recipe("pancake_strawberry", Oc2Loc.T("딸기 팬케이크"), new[] { "pancake:cooked", "strawberry:chopped" }, new[] { "flour", "egg", "strawberry" }, 125, 98f)
        };

        private static CourseRecipeSpec[] FinaleRecipes() => new[]
        {
            Smoothie("smoothie_strawberry", Oc2Loc.T("딸기 스무디"), 100, 90f, ("strawberry", 3)),
            Smoothie("smoothie_banana", Oc2Loc.T("바나나 스무디"), 100, 90f, ("banana", 3)),
            Recipe("burger_lettuce", Oc2Loc.T("양상추 버거"), new[] { "burger_bun:prepared", "beef:cooked", "lettuce:chopped" }, new[] { "burger_bun", "cooked_beef", "lettuce" }, 110, 88f),
            Recipe("burger_basic", Oc2Loc.T("클래식 버거"), new[] { "burger_bun:prepared", "beef:cooked" }, new[] { "burger_bun", "cooked_beef" }, 95, 80f),
            Recipe("kebab_tomato_chicken", Oc2Loc.T("토마토 닭 꼬치"), new[] { "tomato:cooked", "chicken:cooked" }, new[] { "tomato", "chicken" }, 110, 88f),
            Recipe("kebab_tomato_chicken_beef", Oc2Loc.T("토마토 닭·소 꼬치"), new[] { "tomato:cooked", "chicken:cooked", "beef:cooked" }, new[] { "tomato", "chicken", "beef" }, 145, 100f),
            Recipe("kebab_pineapple_mushroom_beef", Oc2Loc.T("파인애플 버섯 소 꼬치"), new[] { "pineapple:cooked", "mushroom:cooked", "beef:cooked" }, new[] { "pineapple", "mushroom", "beef" }, 145, 100f)
        };

        private static CourseRecipeSpec[] DumplingRecipes() => new[]
        {
            new CourseRecipeSpec
            {
                recipeId = "steamed_fish", titleKo = Oc2Loc.T("생선찜"),
                requiredTokens = new[] { "fish:steamed" }, iconIds = new[] { "fish" },
                basePoints = 65, orderDuration = 82f
            },
            Dumpling("beef", Oc2Loc.T("소고기 만두"), 95),
            Dumpling("carrot", Oc2Loc.T("당근 만두"), 90),
            Dumpling("shrimp", Oc2Loc.T("새우 만두"), 96)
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

        /// <summary>
        /// A smoothie recipe (R3.1): the served token is the single blended
        /// drink; the fruit enters through ingredientCounts, expanded by the
        /// blender rules into chopped tokens with real quantities.
        /// </summary>
        private static CourseRecipeSpec Smoothie(string id, string title, int pts, float dur,
            params (string ingredient, int count)[] counts)
        {
            var lines = new RecipeIngredientCount[counts.Length];
            var icons = new string[counts.Length];
            for (int i = 0; i < counts.Length; i++)
            {
                lines[i] = new RecipeIngredientCount { ingredientId = counts[i].ingredient, count = counts[i].count };
                icons[i] = counts[i].ingredient;
            }
            return new CourseRecipeSpec
            {
                recipeId = id,
                titleKo = title,
                requiredTokens = new[] { id + BeachProcessRules.DrinkTokenSuffix },
                iconIds = icons,
                basePoints = pts,
                orderDuration = dur,
                ingredientCounts = lines
            };
        }

        private static FloorBeltSpec Belt(string id, float cx, float cz, float hx, float hz, float vx, float vz) =>
            new FloorBeltSpec
            {
                beltId = id,
                center = new Vector3(cx, 0f, cz),
                halfSize = new Vector2(hx, hz),
                velocity = new Vector2(vx, vz)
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
            bool plate = false, bool extinguisher = false, bool cup = false, bool waterGun = false, bool bellows = false) => new CourseStationSpec
        {
            stationId = id,
            labelKo = kind switch
            {
                ChoppingBoard => Oc2Loc.T("도마"),
                StovePan => Oc2Loc.T("팬"),
                PizzaOven => Oc2Loc.T("화덕"),
                Mixer => Oc2Loc.T("반죽기"),
                Steamer => Oc2Loc.T("찜기"),
                Joystick => Oc2Loc.T("조이스틱"),
                Blender => Oc2Loc.T("블렌더"),
                Barbecue => Oc2Loc.T("바비큐 그릴"),
                SkewerStand => Oc2Loc.T("꼬치대"),
                ServingPass => Oc2Loc.T("배식대"),
                PlateReturn => Oc2Loc.T("접시 반환대"),
                Sink => Oc2Loc.T("싱크대"),
                TrashBin => Oc2Loc.T("쓰레기통"),
                _ => Oc2Loc.T("작업대")
            },
            kind = kind,
            position = new Vector3(x, 0f, z),
            yawDeg = yaw,
            startsWithPlate = plate,
            startsWithCup = cup,
            startsWithWaterGun = waterGun,
            startsWithBellows = bellows,
            startsWithExtinguisher = extinguisher,
            startsWithPan = kind == StovePan,
            startsWithMixingBowl = kind == Mixer,
            startsWithSteamerBasket = kind == Steamer,
            startsWithBlenderJug = kind == Blender
        };
    }
}
