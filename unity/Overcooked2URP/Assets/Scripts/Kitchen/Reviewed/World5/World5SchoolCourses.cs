using System;
using UnityEngine;

namespace Overcooked.Reviewed
{
    internal static class World5SchoolCourses
    {
        internal const string SchoolId = "course_story_7_4_school";
        internal const string MirrorsId = "course_story_7_5_mirrors";
        internal const float MezzanineHeight = 1.08f;

        private static readonly Rect[] SchoolFloors =
        {
            Rect.MinMaxRect(-5.65f, -3.82f, 5.65f, -0.56f),
            Rect.MinMaxRect(-5.65f, 0.65f, 5.65f, 3.89f),
            // Stepping-stone groups bridging the canal between the two floors.
            Rect.MinMaxRect(-2.95f, -0.62f, -1.55f, 0.71f),
            Rect.MinMaxRect(1.55f, -0.62f, 2.95f, 0.71f)
        };
        private static readonly Rect[] MirrorFloors =
        {
            Rect.MinMaxRect(-5.90f, -3.59f, -0.92f, 3.59f),
            Rect.MinMaxRect(0.92f, -3.59f, 5.90f, 3.59f),
            // Floating platforms on the central canal, in front of the mirror pair.
            Rect.MinMaxRect(-0.98f, 0.28f, 0.06f, 1.98f),
            Rect.MinMaxRect(-0.06f, 0.28f, 0.98f, 1.98f)
        };

        private static readonly Vector3[] SchoolPortals =
        {
            new Vector3(-4.10f, 0f, -1.49f),
            new Vector3(-3.59f, MezzanineHeight, 1.76f),
            new Vector3(4.38f, 0f, -1.49f),
            new Vector3(4.22f, MezzanineHeight, 1.76f)
        };
        private static readonly Vector3[] MirrorPortals =
        {
            new Vector3(-2.32f, 0f, 1.21f),
            new Vector3(2.32f, 0f, 1.21f)
        };

        internal static Rect[] Floors(string courseId) => courseId == SchoolId ? SchoolFloors : MirrorFloors;
        internal static Vector3[] Portals(string courseId) => courseId == SchoolId ? SchoolPortals : MirrorPortals;

        public static KitchenCourseSpec Build(string key) => key switch
        {
            "story-7-4" => BuildSchool(),
            "story-7-5" => BuildMirrors(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown World 5 mirror kitchen.")
        };

        private static KitchenCourseSpec BuildSchool()
        {
            // Final QA step 4: these are pancakes, not oven cakes — flour + egg
            // (plus chopped chocolate for the variant) go through the mixing
            // bowl and fry in a pan; the old plate-and-bake shortcut is gone.
            var recipes = new[]
            {
                Dish("pancake_plain", Oc2Loc.T("팬케이크"), 94, 100f,
                    new[] { "pancake:cooked" }, new[] { "flour", "egg" }),
                Dish("pancake_chocolate", Oc2Loc.T("초콜릿 팬케이크"), 112, 110f,
                    new[] { "pancake_chocolate:cooked" }, new[] { "flour", "egg", "chocolate" })
            };
            float top = MezzanineHeight;
            var spec = Course("story-7-4", SchoolId, Oc2Loc.T("마법학교"), 240f, (160, 200, 280, 1150),
                new Vector3(-2.81f, 0f, -1.62f), new Vector3(0.67f, top, 1.83f), recipes,
                Station("flour", Oc2Loc.T("밀가루"), StationKind.Crate, -4.84f, -3.10f, ingredient: "flour"),
                Station("egg", Oc2Loc.T("달걀"), StationKind.Crate, -3.72f, -3.10f, ingredient: "egg"),
                Station("chocolate", Oc2Loc.T("초콜릿"), StationKind.Crate, -2.60f, -3.10f, ingredient: "chocolate"),
                Station("chop", Oc2Loc.T("도마"), StationKind.ChoppingBoard, -1.48f, -3.10f),
                Station("plate", Oc2Loc.T("팬케이크 접시"), StationKind.Counter, -0.36f, -3.10f, plate: true),
                Station("mixer_ground", Oc2Loc.T("반죽 믹서"), StationKind.Mixer, 0.76f, -3.10f, mixer: true),
                Station("wash", Oc2Loc.T("싱크대"), StationKind.Sink, 2.27f, -3.10f),
                Station("return", Oc2Loc.T("접시 반환"), StationKind.PlateReturn, 3.39f, -3.10f),
                Station("trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 4.76f, -3.10f),
                Station("serve", Oc2Loc.T("도서실 배식"), StationKind.ServingPass, 0.20f, -1.16f),
                Station("pan_west", Oc2Loc.T("왼쪽 팬"), StationKind.StovePan, -4.76f, 3.15f, top, pan: true),
                Station("pan_east", Oc2Loc.T("오른쪽 팬"), StationKind.StovePan, -2.10f, 3.15f, top, pan: true),
                Station("upper_counter", Oc2Loc.T("식힘 작업대"), StationKind.Counter, -0.86f, 3.15f, top),
                Station("extinguisher", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 0.38f, 3.15f, top, extinguisher: true),
                Station("upper_plate", Oc2Loc.T("팬케이크 접시"), StationKind.Counter, 1.66f, 3.15f, top, plate: true),
                Station("mixer_upper", Oc2Loc.T("반죽 믹서"), StationKind.Mixer, 2.91f, 3.15f, top, mixer: true));
            // Prep course (reference D 3.3): round clock holds until first serve.
            spec.timerStartPolicy = TimerStartPolicy.HoldUntilFirstServe;
            return spec;
        }

        private static KitchenCourseSpec BuildMirrors()
        {
            var recipes = new[]
            {
                Dish("pasta_beef", Oc2Loc.T("미트 파스타"), 112, 88f,
                    new[] { "pasta:cooked", "beef:cooked" }, new[] { "pasta", "cooked_beef" }),
                Dish("pasta_mushroom", Oc2Loc.T("버섯 파스타"), 108, 88f,
                    new[] { "pasta:cooked", "mushroom:cooked" }, new[] { "pasta", "mushroom" }),
                Dish("pasta_tomato", Oc2Loc.T("토마토 파스타"), 105, 82f,
                    new[] { "pasta:cooked", "tomato:cooked" }, new[] { "pasta", "tomato" })
            };
            return Course("story-7-5", MirrorsId, Oc2Loc.T("거울 주방"), 210f, (160, 200, 280, 650),
                new Vector3(-3.64f, 0f, -0.25f), new Vector3(3.64f, 0f, -0.25f), recipes,
                Station("west_pan", Oc2Loc.T("토핑 팬"), StationKind.StovePan, -5.23f, 2.91f, pan: true),
                Station("west_pot", Oc2Loc.T("면 냄비"), StationKind.StovePot, -4.10f, 2.91f, pot: true),
                Station("west_chop", Oc2Loc.T("도마"), StationKind.ChoppingBoard, -2.97f, 2.91f),
                Station("west_plate", Oc2Loc.T("배식용 접시"), StationKind.Counter, -1.84f, 2.91f, plate: true),
                Station("east_pan", Oc2Loc.T("토핑 팬"), StationKind.StovePan, 5.23f, 2.91f, pan: true),
                Station("east_pot", Oc2Loc.T("면 냄비"), StationKind.StovePot, 4.10f, 2.91f, pot: true),
                Station("east_chop", Oc2Loc.T("도마"), StationKind.ChoppingBoard, 2.97f, 2.91f),
                Station("east_plate", Oc2Loc.T("배식용 접시"), StationKind.Counter, 1.84f, 2.91f, plate: true),
                Station("beef", Oc2Loc.T("소고기"), StationKind.Crate, -5.23f, -2.91f, ingredient: "beef"),
                Station("west_pasta", Oc2Loc.T("파스타면"), StationKind.Crate, -4.10f, -2.91f, ingredient: "pasta"),
                Station("return", Oc2Loc.T("접시 반환"), StationKind.PlateReturn, -2.97f, -2.91f),
                Station("wash", Oc2Loc.T("싱크대"), StationKind.Sink, -1.84f, -2.91f),
                Station("mushroom", Oc2Loc.T("버섯"), StationKind.Crate, 5.23f, -2.91f, ingredient: "mushroom"),
                Station("east_pasta", Oc2Loc.T("파스타면"), StationKind.Crate, 4.10f, -2.91f, ingredient: "pasta"),
                Station("serve", Oc2Loc.T("거울홀 배식"), StationKind.ServingPass, 2.97f, -2.91f),
                Station("tomato", Oc2Loc.T("토마토"), StationKind.Crate, 1.84f, -2.91f, ingredient: "tomato"),
                Station("west_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, -5.22f, -1.36f),
                Station("west_extinguisher", Oc2Loc.T("소화기 거치대"), StationKind.Counter, -5.22f, -0.22f, extinguisher: true),
                // Final QA step 4: each side's lever drives the OPPOSITE canal
                // platform — your partner moves the platform you stand on.
                Station("west_joystick", Oc2Loc.T("동쪽 발판 조이스틱"), StationKind.Joystick, -5.22f, 0.92f),
                Station("east_trash", Oc2Loc.T("쓰레기통"), StationKind.TrashBin, 5.22f, -1.36f),
                Station("east_extinguisher", Oc2Loc.T("소화기 거치대"), StationKind.Counter, 5.22f, -0.22f, extinguisher: true),
                Station("east_joystick", Oc2Loc.T("서쪽 발판 조이스틱"), StationKind.Joystick, 5.22f, 0.92f));
        }

        private static KitchenCourseSpec Course(string stage, string id, string title, float duration,
            (int first, int second, int third, int fourth) stars, Vector3 p1, Vector3 p2, CourseRecipeSpec[] menu,
            params CourseStationSpec[] stations)
        {
            var spec = new KitchenCourseSpec
            {
                stageId = stage, courseId = id, titleKo = title, theme = KitchenTheme.World5,
                roundDurationSeconds = duration, halfX = 6.0f, halfZ = 4.0f, gridStep = 0.94f,
                star1Threshold = stars.first, star2Threshold = stars.second, star3Threshold = stars.third, star4Threshold = stars.fourth,
                chef1Spawn = p1, chef2Spawn = p2, recipes = menu, stations = stations
            };
            if (id == MirrorsId)
            {
                // story-7-5 solo star set documented as solo in SOURCES.md
                // (loading card from a solo run; moved here from
                // Oc2CourseData.ApplyPlayerCountStarOverrides when the native
                // World 5 specs landed). The 5-4 set's player count is not
                // documented, so the school course keeps no entry.
                spec.starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = stars.first, star2Threshold = stars.second, star3Threshold = stars.third, star4Threshold = stars.fourth }
                };
            }
            return spec;
        }

        private static CourseRecipeSpec Dish(string id, string title, int points, float patience, string[] tokens, string[] icons)
        {
            return new CourseRecipeSpec
            {
                recipeId = id, titleKo = title, basePoints = points, orderDuration = patience, requiredTokens = tokens, iconIds = icons
            };
        }

        private static CourseStationSpec Station(string id, string label, StationKind kind, float x, float z, float y = 0f,
            string ingredient = null, bool plate = false, bool pot = false, bool pan = false, bool extinguisher = false,
            bool mixer = false)
        {
            return new CourseStationSpec
            {
                stationId = id, labelKo = label, kind = kind, position = new Vector3(x, y, z), yawDeg = z > 2.3f ? 180f : 0f,
                crateIngredient = ingredient, startsWithPlate = plate, startsWithPot = pot, startsWithPan = pan, startsWithExtinguisher = extinguisher,
                startsWithMixingBowl = mixer
            };
        }
    }
}
