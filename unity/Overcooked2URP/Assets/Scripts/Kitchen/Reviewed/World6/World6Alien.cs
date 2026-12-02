using System;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal static class World6Alien
    {
        internal const float RingX = 2.55f;
        internal const float RingZ = 1.62f;
        internal const float ConveyorHalfWidth = 0.38f;
        internal const float FreightStart = -3.74f;
        internal const float FreightEnd = 3.74f;
        internal const float FreightVelocity = 1.75f;
        internal const string RingLoad = "ring_load";
        internal const string RingButton = "ring_button";
        internal const string FreightLoad = "freight_load";
        internal const string FreightUnload = "freight_unload";
        internal const float FreightLaneZ = 0.55f;

        // X/Z floor boundaries also drive the art, bridge deployment and movement clamp.
        // 2026-11-29 playtest fix: the two inner ledges narrow the direct
        // west-east channel so a thrown ingredient can cross it. The channel
        // was 4.08m edge-to-edge (4.64m between the closest chef centers,
        // which stop a 0.28m radius short of each edge) against a measured
        // maximum throw reach of 3.98m, leaving the direct route 0.66m
        // short. The ledges bring the edges to |x| = 1.41: 2.82m
        // edge-to-edge, 3.38m center-to-center. They stop at z = 1.30,
        // short of the north island (z >= 1.58), so the island stays
        // reachable only via the third causeway, exactly as before.
        // Follow-up (2026-12-01): at 2.82m the partner catch worked, but
        // a floor-landing throw from the closest chef centre fell short
        // by ~1.2e-7 -- the landing check is an exact point test against
        // the fixed 3.1m throw target and has no tolerance. Rather than
        // adding a global landing tolerance (which would affect every
        // stage), both ledges widen by 0.01m: edges at |x| = 1.40,
        // 2.80m edge-to-edge, 3.36m center-to-center. Story-6-2's twin
        // layout (World6 World6Alien) carries the same adjustment.
        private static readonly Rect[] TidalLabs =
        {
            Area(-6.05f, -3.40f, -2.04f, 2.48f),
            Area(2.04f, -2.73f, 6.05f, 3.36f),
            Area(-1.67f, 1.58f, 1.67f, 3.56f),
            Area(-2.04f, -2.73f, -1.40f, 1.30f),
            Area(1.40f, -2.73f, 2.04f, 1.30f)
        };

        internal static readonly Rect[] Causeways =
        {
            // The two channel causeways keep their 0.26m tuck under the
            // banks; the banks are the new ledges now, so their span
            // narrows from |x| <= 2.30 to |x| <= 1.67.
            Area(-1.67f, -2.32f, 1.67f, -1.04f),
            Area(-1.67f, -0.47f, 1.67f, 0.79f),
            Area(-0.71f, 0.60f, 0.71f, 1.81f)
        };

        private static readonly Rect[] RingLab =
        {
            Area(-5.88f, -3.53f, 5.88f, 3.44f)
        };

        private static readonly Rect[] FreightLab =
        {
            Area(-6.00f, -1.31f, 6.00f, 1.31f),
            Area(-3.82f, 1.15f, 2.16f, 3.48f),
            Area(-2.16f, -3.48f, 3.82f, -1.15f)
        };

        public static KitchenCourseSpec Build(int stage) => stage switch
        {
            2 => BuildTidalLabs(),
            3 => BuildRingLab(),
            5 => BuildFreightLab(),
            _ => throw new ArgumentOutOfRangeException(nameof(stage))
        };

        public static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform env, Oc2AssetCatalog catalog,
            Light key, Light fill)
        {
            int stage = match.Course.courseId switch
            {
                "world8-2" => 2,
                "world8-3" => 3,
                "world8-5" => 5,
                _ => throw new ArgumentOutOfRangeException(nameof(match))
            };
            var rig = env.gameObject.AddComponent<World6AlienRig>();
            rig.Initialize(stage, match, catalog, key, fill, GetFloors(stage));
            return rig;
        }

        private static Rect[] GetFloors(int stage) => stage switch
        {
            2 => TidalLabs,
            3 => RingLab,
            _ => FreightLab
        };

        // Star targets confirmed from reference result cards (2026-11-25): solo 160/200/280/600,
        // 2P 180/220/300/650, time limit 3:30. This build always fields two chefs, so the 2P set applies.
        private static KitchenCourseSpec BuildTidalLabs() => Course(2, Oc2Loc.T("조수 연구소"), (180, 220, 300, 650),
            new Vector3(-3.74f, 0f, -0.60f), new Vector3(3.90f, 0f, 0.45f), Cakes(),
            Crate("tidal_chocolate", "chocolate", -5.20f, 1.68f),
            Crate("tidal_flour_backup", "flour", -4.07f, 1.68f),
            Station("tidal_board1", StationKind.ChoppingBoard, -5.16f, 0.50f),
            Station("tidal_board2", StationKind.ChoppingBoard, -5.16f, -0.70f),
            Station("tidal_plate1", StationKind.Counter, -3.91f, -2.68f, plate: true),
            Station("tidal_plate2", StationKind.Counter, -5.08f, -2.68f, plate: true),
            Station("tidal_trash", StationKind.TrashBin, -5.27f, -1.72f),
            Crate("tidal_flour", "flour", -0.98f, 2.94f),
            Crate("tidal_egg", "egg", 0f, 2.94f),
            // Final QA step 4: the pantry transfer counter becomes the mixing
            // station; honey and carrot crates join the layout and the east
            // island gains a frying pan for the pancakes.
            Station("tidal_pantry_transfer", StationKind.Mixer, 0.98f, 2.94f, mixer: true),
            Crate("tidal_honey", "honey", -2.94f, 1.68f),
            Crate("tidal_carrot", "carrot", 2.76f, 2.66f),
            Station("tidal_pan", StationKind.StovePan, 2.76f, 1.35f),
            Station("tidal_oven1", StationKind.PizzaOven, 4.01f, 2.66f),
            Station("tidal_oven2", StationKind.PizzaOven, 5.20f, 2.66f),
            Station("tidal_extinguisher", StationKind.Counter, 5.20f, 1.35f, extinguisher: true),
            Station("tidal_serve", StationKind.ServingPass, 5.20f, 0.19f),
            Station("tidal_return", StationKind.PlateReturn, 5.20f, -0.96f),
            Station("tidal_sink", StationKind.Sink, 4.82f, -1.97f),
            Station("tidal_transfer", StationKind.Counter, 3.52f, -1.97f));

        private static KitchenCourseSpec BuildRingLab() => Course(3, Oc2Loc.T("순환 제과 연구소"), (280, 360, 520, 850),
            new Vector3(-1.35f, 0f, -0.84f), new Vector3(1.34f, 0f, 0.85f), Cakes(),
            Crate("ring_flour", "flour", -5.12f, 2.67f),
            Crate("ring_egg", "egg", -3.93f, 2.67f),
            Crate("ring_chocolate", "chocolate", -2.75f, 2.67f),
            Station("ring_board1", StationKind.ChoppingBoard, -1.56f, 2.67f),
            Station("ring_board2", StationKind.ChoppingBoard, -0.36f, 2.67f),
            Station("ring_plate1", StationKind.Counter, 0.94f, 2.67f, plate: true),
            Station("ring_oven1", StationKind.PizzaOven, 2.13f, 2.67f),
            Station("ring_oven2", StationKind.PizzaOven, 3.32f, 2.67f),
            Station("ring_extinguisher", StationKind.Counter, 4.52f, 2.67f, extinguisher: true),
            Station("ring_serve", StationKind.ServingPass, 5.07f, 1.42f),
            Station("ring_return", StationKind.PlateReturn, 5.07f, 0.23f),
            Station("ring_sink", StationKind.Sink, 5.07f, -0.96f),
            Station("ring_trash", StationKind.TrashBin, 5.07f, -2.22f),
            Station("ring_plate2", StationKind.Counter, 2.58f, -2.80f, plate: true),
            Station("ring_prep", StationKind.Counter, -2.55f, -2.80f),
            Station(RingLoad, StationKind.Counter, -3.55f, RingZ),
            Station("ring_transfer", StationKind.Counter, -5.12f, 0.31f),
            // Final QA step 4: honey + carrot crates, a mixing station and a
            // frying pan join the ring lab, plus the belt direction button.
            Crate("ring_honey", "honey", -5.12f, -1.55f),
            Crate("ring_carrot", "carrot", -3.93f, -2.80f),
            Station("ring_mixer", StationKind.Mixer, -1.20f, -2.80f, mixer: true),
            Station("ring_pan", StationKind.StovePan, 0.90f, -2.80f),
            Station(RingButton, StationKind.Counter, -3.55f, -RingZ, label: Oc2Loc.T("벨트 방향 버튼")));

        private static KitchenCourseSpec BuildFreightLab()
        {
            var course = Course(5, Oc2Loc.T("운석 화물 주방"), (180, 220, 300, 480),
                new Vector3(-2.82f, 0f, -0.68f), new Vector3(2.53f, 0f, 0.71f), Burgers(),
                Crate("freight_bun", "burger_bun", -5.16f, 0.68f),
                Crate("freight_beef", "beef", -5.16f, -0.53f),
                Crate("freight_lettuce", "lettuce", -0.82f, -2.76f),
                Crate("freight_cheese", "cheese", -1.96f, -2.76f),
                Station(FreightLoad, StationKind.Counter, -4.51f, 0.02f, label: Oc2Loc.T("화물 투입")),
                Station(FreightUnload, StationKind.Counter, 4.51f, 0.02f, label: Oc2Loc.T("화물 수취")),
                Station("freight_board1", StationKind.ChoppingBoard, 0.33f, -2.76f),
                Station("freight_board2", StationKind.ChoppingBoard, 1.47f, -2.76f),
                Station("freight_pan1", StationKind.StovePan, 2.62f, -2.76f),
                Station("freight_pan2", StationKind.StovePan, 3.14f, -1.60f),
                Station("freight_serve", StationKind.ServingPass, 1.42f, 2.79f),
                Station("freight_plate1", StationKind.Counter, 0.25f, 2.79f, plate: true),
                Station("freight_plate2", StationKind.Counter, -0.92f, 2.79f, plate: true),
                Station("freight_return", StationKind.PlateReturn, -2.08f, 2.79f),
                Station("freight_sink", StationKind.Sink, -3.19f, 2.61f),
                Station("freight_trash", StationKind.TrashBin, 5.24f, -0.65f),
                Station("freight_extinguisher", StationKind.Counter, 5.27f, 0.65f, extinguisher: true));
            // Final QA step 4: two counter-rotating lanes form the loop — the
            // north lane carries east, the south lane carries back west.
            course.floorBelts = new[]
            {
                new FloorBeltSpec
                {
                    beltId = "world6_freight_belt_north",
                    center = new Vector3(0f, 0f, FreightLaneZ),
                    halfSize = new Vector2(FreightEnd, 0.30f),
                    velocity = new Vector2(FreightVelocity, 0f)
                },
                new FloorBeltSpec
                {
                    beltId = "world6_freight_belt_south",
                    center = new Vector3(0f, 0f, -FreightLaneZ),
                    halfSize = new Vector2(FreightEnd, 0.30f),
                    velocity = new Vector2(-FreightVelocity, 0f)
                }
            };
            return course;
        }

        private static KitchenCourseSpec Course(int stage, string name, (int one, int two, int three, int four) stars,
            Vector3 playerOne, Vector3 playerTwo, CourseRecipeSpec[] recipes, params CourseStationSpec[] stations)
            => new KitchenCourseSpec
            {
                stageId = $"story-8-{stage}", courseId = $"world8-{stage}", titleKo = $"8-{stage} {name}",
                theme = KitchenTheme.World6, roundDurationSeconds = stage == 2 ? 210f : 240f, halfX = 6.15f, halfZ = 3.66f,
                gridStep = 0.82f, chef1Spawn = playerOne, chef2Spawn = playerTwo, recipes = recipes,
                stations = stations, star1Threshold = stars.one, star2Threshold = stars.two,
                star3Threshold = stars.three, star4Threshold = stars.four,
                starThresholdsByPlayerCount = PlayerCountStars(stage, stars)
            };

        // Per-player-count star thresholds evidenced by captured result/loading
        // screens (moved here from Oc2CourseData.ApplyPlayerCountStarOverrides
        // when the native World 6 specs landed). 6-2 documents both the solo set
        // (160/200/280/600) and the 2P set (the legacy thresholds above); 6-3 and
        // 6-5 document the solo set only, which is also their legacy set.
        private static PlayerCountStarThresholds[] PlayerCountStars(int stage, (int one, int two, int three, int four) stars)
        {
            if (stage == 2)
            {
                return new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 160, star2Threshold = 200, star3Threshold = 280, star4Threshold = 600 },
                    new PlayerCountStarThresholds { playerCount = 2, star1Threshold = stars.one, star2Threshold = stars.two, star3Threshold = stars.three, star4Threshold = stars.four }
                };
            }
            return new[]
            {
                new PlayerCountStarThresholds { playerCount = 1, star1Threshold = stars.one, star2Threshold = stars.two, star3Threshold = stars.three, star4Threshold = stars.four }
            };
        }

        // Final QA step 4: pancakes and cakes go through the mixing bowl —
        // batter fries in the pan or bakes in the oven; the old plate-assembly
        // cake shortcut (flour:cooked + egg on a plate) is gone.
        private static CourseRecipeSpec[] Cakes() => new[]
        {
            // Ticket icons are the batter ingredients (the beach cake pass
            // pattern): the served dish ids (pancake / cake_*) have no sprite
            // artwork, so deriving the icons from the tokens made every
            // ticket fall back to the pale plate sprite in every cell.
            Recipe("lunar_pancake", Oc2Loc.T("팬케이크"), 100, 96f,
                new[] { "pancake:cooked" }, new[] { "flour", "egg" }),
            Recipe("lunar_chocolate_pancake", Oc2Loc.T("초콜릿 팬케이크"), 120, 110f,
                new[] { "pancake_chocolate:cooked" }, new[] { "flour", "egg", "chocolate" }),
            Recipe("lunar_honey_cake", Oc2Loc.T("꿀 케이크"), 115, 105f,
                new[] { "cake_honey:cooked" }, new[] { "flour", "egg", "honey" }),
            Recipe("lunar_carrot_cake", Oc2Loc.T("당근 케이크"), 125, 110f,
                new[] { "cake_carrot:cooked" }, new[] { "flour", "egg", "carrot" })
        };

        private static CourseRecipeSpec[] Burgers() => new[]
        {
            Recipe("freight_classic", Oc2Loc.T("클래식 버거"), 72, 68f, "burger_bun:prepared", "beef:cooked"),
            Recipe("freight_cheeseburger", Oc2Loc.T("치즈 버거"), 87, 79f, "burger_bun:prepared", "beef:cooked", "cheese:chopped"),
            Recipe("freight_green", Oc2Loc.T("양상추 버거"), 87, 79f, "burger_bun:prepared", "beef:cooked", "lettuce:chopped"),
            // Final QA step 4: the lettuce + cheese burger was missing.
            Recipe("freight_garden_cheese", Oc2Loc.T("양상추 치즈 버거"), 95, 85f, "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "cheese:chopped")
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

        private static CourseRecipeSpec Recipe(string id, string title, int points, float patience,
            string[] tokens, string[] icons)
            => new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, basePoints = points, orderDuration = patience,
                requiredTokens = tokens, iconIds = icons
            };

        private static CourseStationSpec Crate(string id, string ingredient, float x, float z)
        {
            var st = Station(id, StationKind.Crate, x, z, label: Oc2CourseData.IngredientLabelsKo[ingredient]);
            st.crateIngredient = ingredient;
            return st;
        }

        private static CourseStationSpec Station(string id, StationKind kind, float x, float z, bool plate = false,
            bool extinguisher = false, string label = null, bool mixer = false)
            => new CourseStationSpec
            {
                stationId = id, kind = kind, position = new Vector3(x, 0f, z), yawDeg = z > 1.45f ? 180f : 0f,
                startsWithPlate = plate, startsWithExtinguisher = extinguisher, startsWithMixingBowl = mixer,
                startsWithPan = kind == StationKind.StovePan,
                labelKo = label ?? (kind switch
                {
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.PizzaOven => Oc2Loc.T("오븐"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.ServingPass => Oc2Loc.T("배식대"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반환"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    _ => extinguisher ? Oc2Loc.T("소화기") : Oc2Loc.T("작업대")
                })
            };

        private static Rect Area(float left, float near, float right, float far) => Rect.MinMaxRect(left, near, right, far);
    }
}
