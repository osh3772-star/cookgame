using System;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// World 4 (story-4-1 .. story-4-6) course definitions. Each stage lives in its own partial file
    /// (SwampWorldCourses.Story4X.cs) next to a pure-math geometry class (Story4XGeometry) that the
    /// runtime rig (Kitchen/World4/Story4XRig.cs) and the EditMode tests share.
    /// Coordinate frame matches Oc2CourseData: +X East (screen right), +Z North (screen up).
    /// Layouts, gimmick placement and star targets follow refs/hires/story-4-*; every mesh is built
    /// from project primitives or existing project FBX assets (no reference imagery is used in-game).
    /// </summary>
    public static partial class SwampWorldCourses
    {
        public const string CourseId41 = "course_story_4_1_city_sushi";
        public const string CourseId42 = "course_story_4_2_swamp_rafts";
        public const string CourseId43 = "course_story_4_3_swamp_camp";
        public const string CourseId44 = "course_story_4_4_swamp_river";
        public const string CourseId45 = "course_story_4_5_sushi_cross";
        public const string CourseId46 = "course_story_4_6_mine_diner";

        public static string NormalizeKey(string input) => input switch
        {
            "4-1" or "story-4-1" or CourseId41 => "story-4-1",
            "4-2" or "story-4-2" or CourseId42 => "story-4-2",
            "4-3" or "story-4-3" or CourseId43 => "story-4-3",
            "4-4" or "story-4-4" or CourseId44 => "story-4-4",
            "4-5" or "story-4-5" or CourseId45 => "story-4-5",
            "4-6" or "story-4-6" or CourseId46 => "story-4-6",
            _ => null
        };

        public static KitchenCourseSpec Build(string key) => key switch
        {
            "story-4-1" => Story41(),
            "story-4-2" => Story42(),
            "story-4-3" => Story43(),
            "story-4-4" => Story44(),
            "story-4-5" => Story45(),
            "story-4-6" => Story46(),
            _ => throw new ArgumentOutOfRangeException(nameof(key), key, "Unknown World 4 stage.")
        };

        public static bool IsWorld4Theme(KitchenTheme theme) =>
            theme is KitchenTheme.CityRoadSushi or KitchenTheme.SwampRafts or KitchenTheme.SwampCamp
                or KitchenTheme.SwampRiver or KitchenTheme.SushiCross or KitchenTheme.MineDiner;

        /// <summary>Banner shown on "GO" so players learn the stage gimmick (null = default banner).</summary>
        public static string OpeningTip(string courseId) => courseId switch
        {
            CourseId41 => Oc2Loc.T("빨간불엔 차가 지나가요 · 초록불에 건너기"),
            CourseId42 => Oc2Loc.T("뗏목이 붙었다 떨어져요 · 포털로 이동"),
            CourseId43 => Oc2Loc.T("외곽 벨트가 재료를 한 바퀴 돌려요"),
            CourseId44 => Oc2Loc.T("돌풍 주의! 재료와 요리사가 밀려요"),
            CourseId45 => Oc2Loc.T("발판을 밟으면 십자 플랫폼이 움직여요"),
            CourseId46 => Oc2Loc.T("광차가 협곡을 건너 재료를 날라요"),
            _ => null
        };

        /// <summary>
        /// Walkability of the stage floor with every moving part in its rest pose (the pose the stage
        /// starts in, or the pose documented on the stage's Geometry class). Used by the reachability tests.
        /// Station footprints are NOT included here — callers add them the same way ChefController does.
        /// </summary>
        public static bool IsWalkableAtRest(KitchenCourseSpec course, float x, float z) => course.courseId switch
        {
            CourseId41 => Story41Geometry.IsWalkableAtRest(x, z),
            CourseId42 => Story42Geometry.IsWalkableAtRest(x, z),
            CourseId43 => Story43Geometry.IsWalkableAtRest(x, z),
            CourseId44 => Story44Geometry.IsWalkableAtRest(x, z),
            CourseId45 => Story45Geometry.IsWalkableAtRest(x, z),
            CourseId46 => Story46Geometry.IsWalkableAtRest(x, z),
            _ => Mathf.Abs(x) <= course.halfX - 0.15f && Mathf.Abs(z) <= course.halfZ - 0.15f
        };

        // ---------------------------------------------------------------- shared builders

        internal static KitchenCourseSpec Course(
            string stageId, string courseId, string titleKo, KitchenTheme theme, float seconds,
            int star1, int star2, int star3, int star4, bool autoClean,
            float halfX, float halfZ, float gridStep,
            Vector3 chef1Spawn, Vector3 chef2Spawn, CourseRecipeSpec[] recipes, CourseStationSpec[] stations)
        {
            return new KitchenCourseSpec
            {
                stageId = stageId,
                courseId = courseId,
                titleKo = titleKo,
                theme = theme,
                roundDurationSeconds = seconds,
                halfX = halfX,
                halfZ = halfZ,
                gridStep = gridStep,
                star1Threshold = star1,
                star2Threshold = star2,
                star3Threshold = star3,
                star4Threshold = star4,
                autoCleanReturnedPlates = autoClean,
                chef1Spawn = chef1Spawn,
                chef2Spawn = chef2Spawn,
                recipes = recipes,
                stations = stations
            };
        }

        /// <summary>Recipe with icon ids derived from tokens (cooked meats/rice use their cooked sprites).</summary>
        internal static CourseRecipeSpec Recipe(string id, string title, int points, float duration, params string[] tokens)
        {
            var icons = new string[tokens.Length];
            for (int i = 0; i < tokens.Length; i++)
            {
                icons[i] = tokens[i] switch
                {
                    "chicken:cooked" => "cooked_chicken",
                    "rice:cooked" => "cooked_rice",
                    "beef:cooked" => "cooked_beef",
                    _ => tokens[i].IndexOf(':') < 0 ? tokens[i] : tokens[i].Substring(0, tokens[i].IndexOf(':'))
                };
            }
            return new CourseRecipeSpec
            {
                recipeId = id,
                titleKo = title,
                requiredTokens = tokens,
                iconIds = icons,
                basePoints = points,
                orderDuration = duration
            };
        }

        /// <summary>
        /// Station helper. Cookware flags follow the kind (pot/pan/fry basket start loaded);
        /// the Korean label is derived from kind / crate ingredient unless <paramref name="label"/> is given.
        /// </summary>
        internal static CourseStationSpec St(string id, StationKind kind, float x, float z, float yawDeg = 0f,
            string crate = null, bool plate = false, bool extinguisher = false, string label = null)
        {
            return new CourseStationSpec
            {
                stationId = id,
                kind = kind,
                position = new Vector3(x, 0f, z),
                yawDeg = yawDeg,
                crateIngredient = crate,
                startsWithPlate = plate,
                startsWithExtinguisher = extinguisher,
                startsWithPot = kind == StationKind.StovePot,
                startsWithPan = kind == StationKind.StovePan,
                startsWithFryBasket = kind == StationKind.Fryer,
                labelKo = label ?? kind switch
                {
                    StationKind.Crate => crate != null && Oc2CourseData.IngredientLabelsKo.TryGetValue(crate, out var n) ? Oc2Loc.T("{0} 상자", n) : Oc2Loc.T("재료 상자"),
                    StationKind.ChoppingBoard => Oc2Loc.T("도마"),
                    StationKind.StovePot => Oc2Loc.T("냄비"),
                    StationKind.StovePan => Oc2Loc.T("프라이팬"),
                    StationKind.Fryer => Oc2Loc.T("튀김기"),
                    StationKind.ServingPass => Oc2Loc.T("배식대"),
                    StationKind.PlateReturn => Oc2Loc.T("접시 반환대"),
                    StationKind.Sink => Oc2Loc.T("싱크대"),
                    StationKind.TrashBin => Oc2Loc.T("쓰레기통"),
                    _ => extinguisher ? Oc2Loc.T("소화기 거치대") : plate ? Oc2Loc.T("접시대") : Oc2Loc.T("작업대")
                }
            };
        }
    }
}
