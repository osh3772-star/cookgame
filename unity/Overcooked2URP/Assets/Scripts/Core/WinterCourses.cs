using System;
using System.Collections.Generic;
using UnityEngine;
using static Overcooked.StationKind;

namespace Overcooked
{
    /// <summary>
    /// Authoritative course definitions for the 8 Winter / Christmas seasonal stages
    /// (Final Design Spec 2026-11-29):
    ///   Christmas Market    : xmas-01 .. xmas-05 (KitchenTheme.WinterMarket)
    ///   Winter Wonderland   : xmas-06, xmas-08, xmas-10 (KitchenTheme.WinterWonderland)
    ///
    /// Every timer, star threshold, recipe pool, cup count, bowl count (mixer + 1),
    /// and station roster adheres strictly to §2-1, §2-2, §3, §4, and §9.
    /// </summary>
    public static class WinterCourses
    {
        public static readonly string[] AllStageIds =
        {
            "xmas-01", "xmas-02", "xmas-03", "xmas-04", "xmas-05",
            "xmas-06", "xmas-08", "xmas-10"
        };

        public static bool IsWinterTheme(KitchenTheme theme)
            => theme == KitchenTheme.WinterMarket || theme == KitchenTheme.WinterWonderland;

        public static bool IsWinterStageId(string id)
            => NormalizeKey(id) != null;

        public static string NormalizeKey(string key)
        {
            if (string.IsNullOrEmpty(key)) return null;
            return key.Trim().ToLowerInvariant() switch
            {
                "xmas-01" or "xmas-1" or "xmas01" or "holly-01" or "kcc-1-1" => "xmas-01",
                "xmas-02" or "xmas-2" or "xmas02" or "holly-02" or "kcc-1-2" => "xmas-02",
                "xmas-03" or "xmas-3" or "xmas03" or "holly-03" or "kcc-1-3" => "xmas-03",
                "xmas-04" or "xmas-4" or "xmas04" or "holly-04" or "kcc-1-4" => "xmas-04",
                "xmas-05" or "xmas-5" or "xmas05" or "holly-05" or "kcc-1-5" => "xmas-05",
                "xmas-06" or "xmas-6" or "xmas06" or "glacier-01" or "ww-1-1" => "xmas-06",
                "xmas-08" or "xmas-8" or "xmas08" or "glacier-03" or "ww-1-3" => "xmas-08",
                "xmas-10" or "xmas10" or "glacier-05" or "ww-1-5" => "xmas-10",
                _ => null
            };
        }

        public static string OpeningTip(string key) => NormalizeKey(key) switch
        {
            "xmas-01" => Oc2Loc.T("우유+썬 초콜릿을 끓여 컨베이어로 건네세요!"),
            "xmas-02" => Oc2Loc.T("위·아래 눈다리가 교대로 가라앉아요!"),
            "xmas-03" => Oc2Loc.T("이동 냄비와 물 웅덩이를 조심하세요!"),
            "xmas-04" => Oc2Loc.T("중앙 분리벽이 이동해요! 오렌지로 푸딩 완성!"),
            "xmas-05" => Oc2Loc.T("교대 직전 다리 돌풍! 대시로 돌파하세요!"),
            "xmas-06" => Oc2Loc.T("중앙 버튼으로 위·아래 테이블을 교체하세요!"),
            "xmas-08" => Oc2Loc.T("위층 오렌지·아래층 건과일 백팩을 활용하세요!"),
            "xmas-10" => Oc2Loc.T("대포로 발판 착지, 포털로 복귀! (솔로 3초 발사)"),
            _ => null
        };

        public static KitchenCourseSpec Build(string key) => NormalizeKey(key) switch
        {
            "xmas-01" => BuildXmas01(),
            "xmas-02" => BuildXmas02(),
            "xmas-03" => BuildXmas03(),
            "xmas-04" => BuildXmas04(),
            "xmas-05" => BuildXmas05(),
            "xmas-06" => BuildXmas06(),
            "xmas-08" => BuildXmas08(),
            "xmas-10" => BuildXmas10(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown winter course.")
        };

        // ------------------------------------------------------------------
        // xmas-01: 크리스마스 마켓 입문 — 좌우 분리 + 중앙 얼음축 + 회전 컨베이어
        // 3:30 (210s) | 380 / 520 / 660 / 880 | HotChoco plain+cream | Cups: 3
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas01()
        {
            var recipes = WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: false);
            return Course(
                "xmas-01", Oc2Loc.T("윈터 1-1 · 크리스마스 마켓 광장"), KitchenTheme.WinterMarket,
                210f, 5.8f, 3.8f, (380, 520, 660, 880),
                new Vector3(-3.3f, 0f, 0.2f), new Vector3(3.3f, 0f, 0.2f),
                recipes,
                // Left kitchen (x < -1.3): 3 stove pots (north), 3 cups (west), sink + crates (south)
                Station("x01_pot1", StovePot, -4.6f, 3.4f, 180f, pot: true),
                Station("x01_pot2", StovePot, -3.4f, 3.4f, 180f, pot: true),
                Station("x01_pot3", StovePot, -2.2f, 3.4f, 180f, pot: true),
                Station("x01_cup1", Counter, -5.4f, 1.4f, 90f, cup: true),
                Station("x01_cup2", Counter, -5.4f, 0.2f, 90f, cup: true),
                Station("x01_cup3", Counter, -5.4f, -1.0f, 90f, cup: true),
                Station("x01_sink", Sink, -4.6f, -3.4f, 0f),
                Station("x01_ext", Counter, -3.5f, -3.4f, 0f, extinguisher: true),
                Crate("x01_crate_milk", "milk", -2.5f, -3.4f, 0f),
                Crate("x01_crate_choc", "chocolate", -1.6f, -3.4f, 0f),

                // Central bidirectional counter conveyor loop around ice axis (x = -0.82 & +0.82)
                Station("x01_belt_w1", Counter, -0.82f, -2.0f, 90f),
                Station("x01_belt_w2", Counter, -0.82f, -0.7f, 90f),
                Station("x01_belt_w3", Counter, -0.82f, 0.7f, 90f),
                Station("x01_belt_w4", Counter, -0.82f, 2.0f, 90f),
                Station("x01_belt_e1", Counter, 0.82f, 2.0f, -90f),
                Station("x01_belt_e2", Counter, 0.82f, 0.7f, -90f),
                Station("x01_belt_e3", Counter, 0.82f, -0.7f, -90f),
                Station("x01_belt_e4", Counter, 0.82f, -2.0f, -90f),

                // Right kitchen (x > +1.3): serving pass + return (north), cream topping + trash (east), 2 boards (south)
                Station("x01_work_r1", Counter, 2.2f, 3.4f, 180f),
                Station("x01_serve", ServingPass, 3.6f, 3.4f, 180f),
                Station("x01_return", PlateReturn, 4.8f, 3.4f, 180f),
                Topping("x01_top_cream", "whipped_cream", 5.4f, 0.6f, -90f),
                Station("x01_work_r2", Counter, 5.4f, -0.6f, -90f),
                Station("x01_trash", TrashBin, 5.4f, -2.0f, -90f),
                Station("x01_board1", ChoppingBoard, 2.4f, -3.4f, 0f),
                Station("x01_board2", ChoppingBoard, 3.8f, -3.4f, 0f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-02: 가라앉는 눈다리 + 디저트(쿠키) 도입
        // 4:30 (270s) | 780 / 1040 / 1300 / 2000 | HotChoco plain+cream + Cookie | Cups: 4 | Mixer 1, Bowls 2
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas02()
        {
            var recipes = Combine(
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: false),
                WinterProcessRules.BuildDessertMenu(includePudding: false));
            return Course(
                "xmas-02", Oc2Loc.T("윈터 1-2 · 얼어붙은 눈다리 마켓"), KitchenTheme.WinterMarket,
                270f, 6.0f, 4.0f, (780, 1040, 1300, 2000),
                new Vector3(-3.6f, 0f, 0.2f), new Vector3(3.6f, 0f, -0.2f),
                recipes,
                // Left island (x in [-5.8, -1.7]): 2 pots, 4 cups, sink, milk/chocolate crates, extinguisher
                Station("x02_pot1", StovePot, -4.6f, 3.6f, 180f, pot: true),
                Station("x02_pot2", StovePot, -3.2f, 3.6f, 180f, pot: true),
                Station("x02_ext", Counter, -2.1f, 3.6f, 180f, extinguisher: true),
                Station("x02_cup1", Counter, -5.6f, 2.0f, 90f, cup: true),
                Station("x02_cup2", Counter, -5.6f, 0.8f, 90f, cup: true),
                Station("x02_cup3", Counter, -5.6f, -0.4f, 90f, cup: true),
                Station("x02_cup4", Counter, -5.6f, -1.6f, 90f, cup: true),
                Station("x02_sink", Sink, -4.6f, -3.6f, 0f),
                Station("x02_trash", TrashBin, -3.4f, -3.6f, 0f),
                Crate("x02_crate_milk", "milk", -2.3f, -3.6f, 0f),
                Crate("x02_crate_choc", "chocolate", -5.6f, -2.8f, 90f),

                // Right island (x in [1.7, 5.8]): 2 boards, 1 mixer + 2 bowls, 1 oven, cream topping, serve/return, plates, cookie crates
                Station("x02_mixer", Mixer, 2.2f, 3.6f, 180f, bowl: true),
                Station("x02_bowl2", Counter, 3.3f, 3.6f, 180f, bowl: true),
                Station("x02_oven", PizzaOven, 4.5f, 3.6f, 180f),
                Topping("x02_top_cream", "whipped_cream", 5.6f, 2.4f, -90f),
                Station("x02_board1", ChoppingBoard, 5.6f, 1.1f, -90f),
                Station("x02_board2", ChoppingBoard, 5.6f, -0.1f, -90f),
                Crate("x02_crate_flour", "flour", 5.6f, -1.3f, -90f),
                Crate("x02_crate_egg", "egg", 5.6f, -2.5f, -90f),
                Crate("x02_crate_fruit", "dried_fruit", 4.6f, -3.6f, 0f),
                Station("x02_plate1", Counter, 2.0f, -3.6f, 0f, plate: true),
                Station("x02_plate2", Counter, 2.9f, -3.6f, 0f, plate: true),
                Station("x02_return", PlateReturn, 3.7f, -3.6f, 0f),
                Station("x02_serve", ServingPass, 2.2f, 0.2f, -90f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-03: 이동 냄비 테이블 (~34s) + 물 웅덩이 2곳 + 마시멜로 합류
        // 3:30 (210s) | 440 / 600 / 760 / 950 | HotChoco all 4 + Cookie | Cups: 5 | Mixer 1, Bowls 2
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas03()
        {
            var recipes = Combine(
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true),
                WinterProcessRules.BuildDessertMenu(includePudding: false));
            return Course(
                "xmas-03", Oc2Loc.T("윈터 1-3 · 얼음 웅덩이 선물 거리"), KitchenTheme.WinterMarket,
                210f, 6.0f, 4.0f, (440, 600, 760, 950),
                new Vector3(-3.8f, 0f, 2.0f), new Vector3(3.8f, 0f, -2.0f),
                recipes,
                // Moving vertical pot table (center -> slides between x=-1.4 and x=+1.4 every 34s)
                Station("x03_pot1", StovePot, 0.0f, 1.35f, 90f, pot: true),
                Station("x03_pot2", StovePot, 0.0f, -0.15f, 90f, pot: true),
                Station("x03_pot_counter", Counter, 0.0f, -1.65f, 90f),

                // Left zone: 2 boards, 5 cups, sink, milk/chocolate/dried_fruit crates
                Station("x03_board1", ChoppingBoard, -5.6f, 2.4f, 90f),
                Station("x03_board2", ChoppingBoard, -5.6f, 1.2f, 90f),
                Crate("x03_crate_milk", "milk", -5.6f, 0.0f, 90f),
                Crate("x03_crate_choc", "chocolate", -5.6f, -1.2f, 90f),
                Crate("x03_crate_fruit", "dried_fruit", -5.6f, -2.4f, 90f),
                Station("x03_cup1", Counter, -4.6f, 3.6f, 180f, cup: true),
                Station("x03_cup2", Counter, -3.6f, 3.6f, 180f, cup: true),
                Station("x03_cup3", Counter, -2.6f, 3.6f, 180f, cup: true),
                Station("x03_cup4", Counter, -4.6f, -3.6f, 0f, cup: true),
                Station("x03_cup5", Counter, -3.6f, -3.6f, 0f, cup: true),
                Station("x03_sink", Sink, -2.4f, -3.6f, 0f),

                // Right zone: 1 mixer + 2 bowls, 1 oven, cream & marshmallow toppings, serve/return/trash, flour/egg crates, plates
                Station("x03_mixer", Mixer, 2.4f, 3.6f, 180f, bowl: true),
                Station("x03_bowl2", Counter, 3.5f, 3.6f, 180f, bowl: true),
                Station("x03_oven", PizzaOven, 4.6f, 3.6f, 180f),
                Station("x03_ext", Counter, 5.6f, 2.6f, -90f, extinguisher: true),
                Topping("x03_top_cream", "whipped_cream", 5.6f, 1.4f, -90f),
                Topping("x03_top_mallow", "marshmallow", 5.6f, 0.2f, -90f),
                Crate("x03_crate_flour", "flour", 5.6f, -1.0f, -90f),
                Crate("x03_crate_egg", "egg", 5.6f, -2.2f, -90f),
                Station("x03_plate1", Counter, 2.0f, -3.6f, 0f, plate: true),
                Station("x03_plate2", Counter, 2.9f, -3.6f, 0f, plate: true),
                Station("x03_serve", ServingPass, 3.9f, -3.6f, 0f),
                Station("x03_return", PlateReturn, 4.9f, -3.6f, 0f),
                Station("x03_trash", TrashBin, 1.8f, 3.6f, 180f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-04: 이동 분리벽 (우→중앙→좌) + 대형 마켓 주방 (전 풀 + 푸딩 도입!)
        // 4:30 (270s) | 760 / 1020 / 1280 / 1900 | All 6 | Cups: 6 | Mixers 2, Bowls 3
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas04()
        {
            var recipes = Combine(
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true),
                WinterProcessRules.BuildDessertMenu(includePudding: true));
            return Course(
                "xmas-04", Oc2Loc.T("윈터 1-4 · 이동 벽체 대형 마켓"), KitchenTheme.WinterMarket,
                270f, 6.2f, 4.2f, (760, 1020, 1280, 1900),
                new Vector3(-3.2f, 0f, 0.5f), new Vector3(3.2f, 0f, -0.5f),
                recipes,
                // North edge: 3 pots, 2 ovens, serve, return
                Station("x04_pot1", StovePot, -5.0f, 3.8f, 180f, pot: true),
                Station("x04_pot2", StovePot, -3.9f, 3.8f, 180f, pot: true),
                Station("x04_pot3", StovePot, -2.8f, 3.8f, 180f, pot: true),
                Station("x04_oven1", PizzaOven, -1.2f, 3.8f, 180f),
                Station("x04_oven2", PizzaOven, 0.0f, 3.8f, 180f),
                Station("x04_plate1", Counter, 1.3f, 3.8f, 180f, plate: true),
                Station("x04_plate2", Counter, 2.3f, 3.8f, 180f, plate: true),
                Station("x04_return", PlateReturn, 3.5f, 3.8f, 180f),
                Station("x04_serve", ServingPass, 4.7f, 3.8f, 180f),

                // West edge: 3 boards + 3 cups
                Station("x04_board1", ChoppingBoard, -5.8f, 2.2f, 90f),
                Station("x04_board2", ChoppingBoard, -5.8f, 1.1f, 90f),
                Station("x04_board3", ChoppingBoard, -5.8f, 0.0f, 90f),
                Station("x04_cup1", Counter, -5.8f, -1.1f, 90f, cup: true),
                Station("x04_cup2", Counter, -5.8f, -2.1f, 90f, cup: true),
                Station("x04_cup3", Counter, -5.8f, -3.1f, 90f, cup: true),

                // East edge: toppings + 3 cups + extinguisher
                Station("x04_ext", Counter, 5.8f, 2.4f, -90f, extinguisher: true),
                Topping("x04_top_cream", "whipped_cream", 5.8f, 1.2f, -90f),
                Topping("x04_top_mallow", "marshmallow", 5.8f, 0.0f, -90f),
                Station("x04_cup4", Counter, 5.8f, -1.1f, -90f, cup: true),
                Station("x04_cup5", Counter, 5.8f, -2.1f, -90f, cup: true),
                Station("x04_cup6", Counter, 5.8f, -3.1f, -90f, cup: true),

                // South edge: sink, trash, 6 crates (choc & orange near center divider!), 2 mixers + 3 bowls
                Station("x04_sink", Sink, -4.8f, -3.8f, 0f),
                Station("x04_trash", TrashBin, -3.8f, -3.8f, 0f),
                Crate("x04_crate_milk", "milk", -2.8f, -3.8f, 0f),
                Crate("x04_crate_choc", "chocolate", -1.8f, -3.8f, 0f),
                Crate("x04_crate_orange", "orange", -0.7f, -3.8f, 0f),
                Crate("x04_crate_fruit", "dried_fruit", 0.4f, -3.8f, 0f),
                Crate("x04_crate_flour", "flour", 1.4f, -3.8f, 0f),
                Crate("x04_crate_egg", "egg", 2.4f, -3.8f, 0f),
                Station("x04_mixer1", Mixer, 3.4f, -3.8f, 0f, bowl: true),
                Station("x04_bowl3", Counter, 4.3f, -3.8f, 0f, bowl: true),
                Station("x04_mixer2", Mixer, 5.1f, -3.8f, 0f, bowl: true),

                // Central moving divider counters (3 counters in a vertical spine that slide R -> C -> L)
                Station("x04_div_1", Counter, 1.9f, 1.0f, 90f),
                Station("x04_div_2", Counter, 1.9f, 0.0f, 90f),
                Station("x04_div_3", Counter, 1.9f, -1.0f, 90f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-05: 좌우 대칭 + 교대 테이블 (~30s) + 중앙 다리 돌풍 (교대 직전 4초) + 강 낙하
        // 4:30 (270s) | 620 / 820 / 1040 / 1500 | All 6 | Cups: 6 | Mixers 2, Bowls 4 (2/side)
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas05()
        {
            var recipes = Combine(
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true),
                WinterProcessRules.BuildDessertMenu(includePudding: true));
            return Course(
                "xmas-05", Oc2Loc.T("윈터 1-5 · 눈보라 다리 대칭 주방"), KitchenTheme.WinterMarket,
                270f, 6.2f, 4.2f, (620, 820, 1040, 1500),
                new Vector3(-3.8f, 0f, 0.0f), new Vector3(3.8f, 0f, 0.0f),
                recipes,
                // Left symmetric bank (x in [-6.0, -1.6]): 2 pots, 2 boards, 1 mixer + 2 bowls, 1 oven, serve/return, crates
                Station("x05_pot_l1", StovePot, -5.0f, 3.8f, 180f, pot: true),
                Station("x05_pot_l2", StovePot, -3.9f, 3.8f, 180f, pot: true),
                Station("x05_oven_l", PizzaOven, -2.7f, 3.8f, 180f),
                Station("x05_serve_l", ServingPass, -5.8f, 2.0f, 90f),
                Station("x05_return_l", PlateReturn, -5.8f, 0.9f, 90f),
                Station("x05_plate_l", Counter, -5.8f, -0.2f, 90f, plate: true),
                Station("x05_board_l1", ChoppingBoard, -5.8f, -1.3f, 90f),
                Station("x05_board_l2", ChoppingBoard, -5.8f, -2.4f, 90f),
                Station("x05_mixer_l", Mixer, -4.9f, -3.8f, 0f, bowl: true),
                Station("x05_bowl_l2", Counter, -3.9f, -3.8f, 0f, bowl: true),
                Crate("x05_crate_milk", "milk", -2.9f, -3.8f, 0f),
                Crate("x05_crate_choc", "chocolate", -1.9f, -3.8f, 0f),
                // Left edge shared cups (3 on left bridgehead) + sink + ext
                Station("x05_cup1", Counter, -1.8f, 2.6f, -90f, cup: true),
                Station("x05_cup2", Counter, -1.8f, 1.7f, -90f, cup: true),
                Station("x05_cup3", Counter, -1.8f, -1.8f, -90f, cup: true),
                Station("x05_sink", Sink, -1.8f, -2.8f, -90f),
                Station("x05_ext_l", Counter, -5.8f, -3.5f, 90f, extinguisher: true),

                // Right symmetric bank (x in [1.6, 6.0]): 2 pots, 2 boards, 1 mixer + 2 bowls, 1 oven, serve/return, crates
                Station("x05_oven_r", PizzaOven, 2.7f, 3.8f, 180f),
                Station("x05_pot_r1", StovePot, 3.9f, 3.8f, 180f, pot: true),
                Station("x05_pot_r2", StovePot, 5.0f, 3.8f, 180f, pot: true),
                Station("x05_serve_r", ServingPass, 5.8f, 2.0f, -90f),
                Station("x05_return_r", PlateReturn, 5.8f, 0.9f, -90f),
                Station("x05_plate_r", Counter, 5.8f, -0.2f, -90f, plate: true),
                Station("x05_board_r1", ChoppingBoard, 5.8f, -1.3f, -90f),
                Station("x05_board_r2", ChoppingBoard, 5.8f, -2.4f, -90f),
                Station("x05_mixer_r", Mixer, 4.9f, -3.8f, 0f, bowl: true),
                Station("x05_bowl_r2", Counter, 3.9f, -3.8f, 0f, bowl: true),
                Crate("x05_crate_flour", "flour", 2.9f, -3.8f, 0f),
                Crate("x05_crate_egg", "egg", 1.9f, -3.8f, 0f),
                // Right bridgehead: 3 cups + toppings + orange/dried_fruit + trash
                Station("x05_cup4", Counter, 1.8f, 2.6f, 90f, cup: true),
                Station("x05_cup5", Counter, 1.8f, 1.7f, 90f, cup: true),
                Station("x05_cup6", Counter, 1.8f, -1.8f, 90f, cup: true),
                Topping("x05_top_cream", "whipped_cream", 2.8f, 2.6f, 180f),
                Topping("x05_top_mallow", "marshmallow", 3.8f, 2.6f, 180f),
                Crate("x05_crate_fruit", "dried_fruit", -2.8f, 2.6f, 180f),
                Crate("x05_crate_orange", "orange", -3.8f, 2.6f, 180f),
                Station("x05_trash", TrashBin, 1.8f, -2.8f, 90f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-06: 원더랜드 1 — 버튼식 테이블 교체 (위: 싱크+쓰레기통 ↔ 냄비3 / 아래: 도마3 ↔ 배식+반납)
        // 3:30 (210s) | 300 / 680 / 1060 / 1660 | HotChoco 4종 (마시멜로 비중 높게!) | Cups: 5
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas06()
        {
            var recipes = WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true, marshmallowWeight: 2);
            return Course(
                "xmas-06", Oc2Loc.T("원더랜드 2-1 · 버튼 교대 빙하 주방"), KitchenTheme.WinterWonderland,
                210f, 5.8f, 3.9f, (300, 680, 1060, 1660),
                new Vector3(-2.6f, 0f, 0.2f), new Vector3(2.6f, 0f, 0.2f),
                recipes,
                // Central swap button pedestal!
                Station("x06_button", WinterButton, 0.0f, 0.0f, 0f),

                // Top swappable pair: Active = Sink+Trash (center north), Reserve = 3 Pots (behind north snow bunker -> slides in on press!)
                Station("x06_top_sink", Sink, -0.55f, 3.5f, 180f),
                Station("x06_top_trash", TrashBin, 0.55f, 3.5f, 180f),
                Station("x06_top_pot1", StovePot, -1.1f, 3.5f, 180f, pot: true),
                Station("x06_top_pot2", StovePot, 0.0f, 3.5f, 180f, pot: true),
                Station("x06_top_pot3", StovePot, 1.1f, 3.5f, 180f, pot: true),

                // Bottom swappable pair: Active = 3 ChoppingBoards (center south), Reserve = ServingPass+PlateReturn
                Station("x06_bot_board1", ChoppingBoard, -1.1f, -3.5f, 0f),
                Station("x06_bot_board2", ChoppingBoard, 0.0f, -3.5f, 0f),
                Station("x06_bot_board3", ChoppingBoard, 1.1f, -3.5f, 0f),
                Station("x06_bot_serve", ServingPass, -0.55f, -3.5f, 0f),
                Station("x06_bot_return", PlateReturn, 0.55f, -3.5f, 0f),

                // Fixed West side: 3 cups + milk/chocolate crates + extinguisher
                Crate("x06_crate_milk", "milk", -5.4f, 2.2f, 90f),
                Station("x06_cup1", Counter, -5.4f, 1.1f, 90f, cup: true),
                Station("x06_ext", Counter, -5.4f, 0.0f, 90f, extinguisher: true),
                Station("x06_cup2", Counter, -5.4f, -1.1f, 90f, cup: true),
                Crate("x06_crate_choc", "chocolate", -5.4f, -2.2f, 90f),

                // Fixed East side: 3 cups (total 5) + whipped cream + marshmallow toppings + prep counter
                Topping("x06_top_cream", "whipped_cream", 5.4f, 2.2f, -90f),
                Station("x06_cup3", Counter, 5.4f, 1.1f, -90f, cup: true),
                Station("x06_cup4", Counter, 5.4f, 0.0f, -90f, cup: true),
                Station("x06_cup5", Counter, 5.4f, -1.1f, -90f, cup: true),
                Topping("x06_top_mallow", "marshmallow", 5.4f, -2.2f, -90f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-08: 원더랜드 2 — 2층 샬레 + 오렌지(위층)/건과일(아래층) 백팩 + 구덩이 낙하 (디저트 주력!)
        // 4:00 (240s) | 440 / 960 / 1500 / 2320 | All 6 (디저트 가중치 2) | Cups: 6 | Mixer 1, Bowls 2
        // Note: NO crates for orange or dried_fruit — supplied EXCLUSIVELY by the 2 Backpacks!
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas08()
        {
            var recipes = Combine(
                WinterProcessRules.BuildDessertMenu(includePudding: true, dessertWeight: 2),
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true, marshmallowWeight: 1));
            return Course(
                "xmas-08", Oc2Loc.T("원더랜드 2-2 · 백팩 2층 설산 샬레"), KitchenTheme.WinterWonderland,
                240f, 6.2f, 4.3f, (440, 960, 1500, 2320),
                new Vector3(-1.8f, 1.15f, 2.4f), new Vector3(1.8f, 0f, -2.1f),
                recipes,
                // Upper Tier (y = 1.15m, z in [1.0, 4.1]): 2 ovens, 1 mixer + 2 bowls, 2 boards, Orange Backpack Stand, flour/egg crates, plates
                StationY("x08_oven1", PizzaOven, -2.8f, 1.15f, 3.8f, 180f),
                StationY("x08_oven2", PizzaOven, -1.6f, 1.15f, 3.8f, 180f),
                StationY("x08_mixer", Mixer, -0.3f, 1.15f, 3.8f, 180f, bowl: true),
                StationY("x08_bowl2", Counter, 0.8f, 1.15f, 3.8f, 180f, bowl: true),
                StationY("x08_board_u1", ChoppingBoard, 2.0f, 1.15f, 3.8f, 180f),
                StationY("x08_board_u2", ChoppingBoard, 3.1f, 1.15f, 3.8f, 180f),
                CrateY("x08_crate_flour", "flour", -2.8f, 1.15f, 1.25f, 0f),
                CrateY("x08_crate_egg", "egg", -1.6f, 1.15f, 1.25f, 0f),
                BackpackStandY("x08_bp_orange", "orange", 0.0f, 1.15f, 1.25f, 0f),
                StationY("x08_plate1", Counter, 1.5f, 1.15f, 1.25f, 0f, plate: true),
                StationY("x08_plate2", Counter, 2.5f, 1.15f, 1.25f, 0f, plate: true),

                // Lower Tier (y = 0.0m, z in [-4.1, -0.6]): 3 pots, 1 board, 6 cups, sink, toppings, serve/return/trash, Dried Fruit Backpack Stand, milk/choc crates
                Station("x08_pot1", StovePot, -2.6f, -0.95f, 180f, pot: true),
                Station("x08_pot2", StovePot, -1.4f, -0.95f, 180f, pot: true),
                Station("x08_pot3", StovePot, -0.2f, -0.95f, 180f, pot: true),
                BackpackStandY("x08_bp_fruit", "dried_fruit", 1.2f, 0f, -0.95f, 180f),
                Station("x08_ext", Counter, 2.4f, -0.95f, 180f, extinguisher: true),
                Station("x08_cup1", Counter, -5.6f, -1.2f, 90f, cup: true),
                Station("x08_cup2", Counter, -5.6f, -2.2f, 90f, cup: true),
                Station("x08_cup3", Counter, -5.6f, -3.2f, 90f, cup: true),
                Station("x08_cup4", Counter, 5.6f, -1.2f, -90f, cup: true),
                Station("x08_cup5", Counter, 5.6f, -2.2f, -90f, cup: true),
                Station("x08_cup6", Counter, 5.6f, -3.2f, -90f, cup: true),
                Station("x08_sink", Sink, -4.4f, -3.9f, 0f),
                Crate("x08_crate_milk", "milk", -3.3f, -3.9f, 0f),
                Crate("x08_crate_choc", "chocolate", -2.2f, -3.9f, 0f),
                Station("x08_board_l1", ChoppingBoard, -1.0f, -3.9f, 0f),
                Topping("x08_top_cream", "whipped_cream", 0.2f, -3.9f, 0f),
                Topping("x08_top_mallow", "marshmallow", 1.3f, -3.9f, 0f),
                Station("x08_serve", ServingPass, 2.6f, -3.9f, 0f),
                Station("x08_return", PlateReturn, 3.7f, -3.9f, 0f),
                Station("x08_trash", TrashBin, 4.7f, -3.9f, 0f)
            );
        }

        // ------------------------------------------------------------------
        // xmas-10: 원더랜드 피날레 — 얼음 강 분리 + 셰프 대포 + 이동 얼음 발판 + 단방향 복귀 포털!
        // 4:00 (240s) | 500 / 760 / 1100 / 1600 | All 6 | Cups: 6 | Mixers 2, Bowls 3
        // ------------------------------------------------------------------
        private static KitchenCourseSpec BuildXmas10()
        {
            var recipes = Combine(
                WinterProcessRules.BuildHotChocolateMenu(includeMarshmallow: true),
                WinterProcessRules.BuildDessertMenu(includePudding: true));
            return Course(
                "xmas-10", Oc2Loc.T("원더랜드 2-3 · 대포와 포털 대축제"), KitchenTheme.WinterWonderland,
                240f, 6.4f, 4.3f, (500, 760, 1100, 1600),
                new Vector3(-4.0f, 0f, 0.6f), new Vector3(4.0f, 0f, 0.2f),
                recipes,
                // Left Bank (x in [-6.2, -2.0]): 3 boards, 2 mixers + 3 bowls, all 6 crates, 6 cups, Chef Cannon!
                Station("x10_board1", ChoppingBoard, -5.0f, 3.9f, 180f),
                Station("x10_board2", ChoppingBoard, -3.9f, 3.9f, 180f),
                Station("x10_board3", ChoppingBoard, -2.8f, 3.9f, 180f),
                Station("x10_cannon", ChefCannon, -5.8f, 1.3f, 90f),
                Crate("x10_crate_milk", "milk", -5.8f, -0.1f, 90f),
                Crate("x10_crate_choc", "chocolate", -5.8f, -1.2f, 90f),
                Crate("x10_crate_flour", "flour", -5.8f, -2.3f, 90f),
                Crate("x10_crate_egg", "egg", -5.8f, -3.4f, 90f),
                Station("x10_mixer1", Mixer, -4.7f, -3.9f, 0f, bowl: true),
                Station("x10_bowl3", Counter, -3.6f, -3.9f, 0f, bowl: true),
                Station("x10_mixer2", Mixer, -2.5f, -3.9f, 0f, bowl: true),
                Crate("x10_crate_fruit", "dried_fruit", -2.2f, 2.5f, -90f),
                Crate("x10_crate_orange", "orange", -2.2f, 1.4f, -90f),
                Station("x10_cup1", Counter, -2.2f, 0.2f, -90f, cup: true),
                Station("x10_cup2", Counter, -2.2f, -0.8f, -90f, cup: true),
                Station("x10_cup3", Counter, -2.2f, -1.8f, -90f, cup: true),
                Station("x10_cup4", Counter, -2.2f, -2.8f, -90f, cup: true),
                Station("x10_cup5", Counter, -4.8f, 2.6f, 90f, cup: true),
                Station("x10_cup6", Counter, -3.8f, 2.6f, 180f, cup: true),

                // Right Bank (x in [2.0, 6.2]): 2 ovens, 2 pots, serve, return, sink, toppings, Cannon Fire Button, plates, trash, ext
                Station("x10_oven1", PizzaOven, 2.7f, 3.9f, 180f),
                Station("x10_oven2", PizzaOven, 3.9f, 3.9f, 180f),
                Station("x10_plate1", Counter, 5.0f, 3.9f, 180f, plate: true),
                Station("x10_plate2", Counter, 5.9f, 2.8f, -90f, plate: true),
                Station("x10_serve", ServingPass, 5.9f, 1.5f, -90f),
                Station("x10_return", PlateReturn, 5.9f, 0.3f, -90f),
                Station("x10_sink", Sink, 5.9f, -1.5f, -90f),
                Station("x10_trash", TrashBin, 5.9f, -2.7f, -90f),
                Station("x10_pot1", StovePot, 3.2f, -3.9f, 0f, pot: true),
                Station("x10_pot2", StovePot, 4.5f, -3.9f, 0f, pot: true),
                Station("x10_ext", Counter, 2.2f, -3.9f, 0f, extinguisher: true),
                Topping("x10_top_cream", "whipped_cream", 2.3f, 3.0f, 90f),
                Topping("x10_top_mallow", "marshmallow", 2.3f, 2.2f, 90f),
                Station("x10_fire_btn", WinterButton, 2.3f, -1.5f, 90f)
            );
        }

        // ---- Spec Helpers ----

        private static CourseRecipeSpec[] Combine(params CourseRecipeSpec[][] groups)
        {
            var list = new List<CourseRecipeSpec>();
            foreach (var g in groups)
                if (g != null) list.AddRange(g);
            return list.ToArray();
        }

        private static KitchenCourseSpec Course(
            string id, string title, KitchenTheme theme, float duration, float halfX, float halfZ,
            (int s1, int s2, int s3, int s4) stars,
            Vector3 spawn1, Vector3 spawn2,
            CourseRecipeSpec[] recipes,
            params CourseStationSpec[] stations)
        {
            // Single-table thresholds (§2-2): 2P reference numbers apply identically to both solo & 2P.
            return new KitchenCourseSpec
            {
                stageId = id,
                courseId = id,
                titleKo = title,
                theme = theme,
                roundDurationSeconds = duration,
                halfX = halfX,
                halfZ = halfZ,
                gridStep = 0.80f,
                star1Threshold = stars.s1,
                star2Threshold = stars.s2,
                star3Threshold = stars.s3,
                star4Threshold = stars.s4,
                chef1Spawn = spawn1,
                chef2Spawn = spawn2,
                recipes = recipes,
                stations = stations
            };
        }

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z, float yaw)
            => new CourseStationSpec
            {
                stationId = id,
                labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(ingredient, out var lbl) ? lbl : ingredient,
                kind = StationKind.Crate,
                position = new Vector3(x, 0f, z),
                yawDeg = yaw,
                crateIngredient = ingredient
            };

        private static CourseStationSpec CrateY(string id, string ingredient, float x, float y, float z, float yaw)
        {
            var s = Crate(id, ingredient, x, z, yaw);
            s.position.y = y;
            return s;
        }

        private static CourseStationSpec Topping(string id, string toppingIngredient, float x, float z, float yaw)
            => new CourseStationSpec
            {
                stationId = id,
                labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(toppingIngredient, out var lbl) ? lbl + Oc2Loc.T(" 토핑") : Oc2Loc.T("토핑"),
                kind = ToppingStation,
                position = new Vector3(x, 0f, z),
                yawDeg = yaw,
                crateIngredient = toppingIngredient
            };

        private static CourseStationSpec BackpackStandY(string id, string ingredient, float x, float y, float z, float yaw)
            => new CourseStationSpec
            {
                stationId = id,
                labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(ingredient, out var lbl) ? lbl + Oc2Loc.T(" 백팩") : Oc2Loc.T("백팩"),
                kind = BackpackStand,
                position = new Vector3(x, y, z),
                yawDeg = yaw,
                crateIngredient = ingredient
            };

        private static CourseStationSpec Station(
            string id, StationKind kind, float x, float z, float yaw,
            bool plate = false, bool pot = false, bool bowl = false, bool cup = false, bool extinguisher = false)
            => new CourseStationSpec
            {
                stationId = id,
                labelKo = id,
                kind = kind,
                position = new Vector3(x, 0f, z),
                yawDeg = yaw,
                startsWithPlate = plate,
                startsWithPot = pot,
                startsWithMixingBowl = bowl,
                startsWithCup = cup,
                startsWithExtinguisher = extinguisher
            };

        private static CourseStationSpec StationY(
            string id, StationKind kind, float x, float y, float z, float yaw,
            bool plate = false, bool pot = false, bool bowl = false, bool cup = false, bool extinguisher = false)
        {
            var s = Station(id, kind, x, z, yaw, plate, pot, bowl, cup, extinguisher);
            s.position.y = y;
            return s;
        }
    }
}
