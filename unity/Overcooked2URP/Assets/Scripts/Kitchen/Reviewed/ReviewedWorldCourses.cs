using UnityEngine;

namespace Overcooked
{
    internal static class ReviewedWorldCourses
    {
        public static bool IsStage(string key) =>
            key != null && key.Length == 9 && key.StartsWith("story-") &&
            key[6] is '7' or '8' && key[7] == '-' && key[8] is >= '1' and <= '6';

        public static string Normalize(string id) => id switch
        {
            "7-1" or Reviewed.World5DeckCourses.PondCourseId => "story-7-1",
            "7-2" or Reviewed.World5DeckCourses.BalloonCourseId => "story-7-2",
            "7-3" or Reviewed.World5DeckCourses.MineCourseId => "story-7-3",
            "7-4" or Reviewed.World5SchoolCourses.SchoolId => "story-7-4",
            "7-5" or Reviewed.World5SchoolCourses.MirrorsId => "story-7-5",
            "7-6" or Reviewed.World5PhaseRig.CourseId => "story-7-6",
            "8-1" or "world8-1" => "story-8-1",
            "8-2" or "world8-2" => "story-8-2",
            "8-3" or "world8-3" => "story-8-3",
            "8-4" or "world8-4" => "story-8-4",
            "8-5" or "world8-5" => "story-8-5",
            "8-6" or "world8-6" => "story-8-6",
            _ when IsStage(id) => id,
            _ => null
        };

        public static KitchenCourseSpec Build(string key)
        {
            if (string.IsNullOrEmpty(key) || key.Length < 9 || key[8] < '0' || key[8] > '9') return null;
            var spec = key switch
            {
                "story-7-1" or "story-7-2" or "story-7-3" => Reviewed.World5DeckCourses.Build(key),
                "story-7-4" or "story-7-5" => Reviewed.World5SchoolCourses.Build(key),
                "story-7-6" => Reviewed.World5PhaseRig.CreateCourse(),
                "story-8-1" or "story-8-4" => Reviewed.World6Air.Build(key[8] - '0'),
                "story-8-6" => Reviewed.World6Finale.Build(),
                _ => Reviewed.World6Alien.Build(key[8] - '0')
            };
            if (key == "story-8-2")
            {
                // The reviewed copy's default is the documented two-player set.
                spec.starThresholdsByPlayerCount = new[]
                {
                    new PlayerCountStarThresholds { playerCount = 1, star1Threshold = 160, star2Threshold = 200, star3Threshold = 280, star4Threshold = 600 },
                    new PlayerCountStarThresholds { playerCount = 2, star1Threshold = 180, star2Threshold = 220, star3Threshold = 300, star4Threshold = 650 }
                };
            }
            return spec;
        }

        public static IKitchenDynamicRig Attach(KitchenMatchDirector match, Transform env, Oc2AssetCatalog catalog,
            Light keyLight, Light fillLight)
        {
            if (match?.Course == null) return null;
            return match.Course.stageId switch
            {
                "story-7-4" or "story-7-5" => Reviewed.World5Schools.Attach(match, env, catalog, keyLight, fillLight),
                "story-7-6" => new Reviewed.World5PhaseRig(match, env, keyLight, fillLight),
                "story-8-1" or "story-8-4" => Reviewed.World6Air.Attach(match, env, catalog, keyLight, fillLight),
                "story-8-2" or "story-8-3" or "story-8-5" => Reviewed.World6Alien.Attach(match, env, catalog, keyLight, fillLight),
                "story-8-6" => Reviewed.World6Finale.Attach(match, env, keyLight, fillLight),
                // The deck stages are the only ones that fall through here;
                // an unknown stage id gets no rig instead of the wrong one.
                "story-7-1" or "story-7-2" or "story-7-3" => Reviewed.World5Decks.Attach(match, env, catalog, keyLight, fillLight),
                _ => null
            };
        }

        public static string OpeningTip(KitchenCourseSpec course) => Reviewed.World5DeckCourses.OpeningTip(course.courseId)
            ?? (course.stageId switch
            {
                "story-7-4" => Oc2Loc.T("책장 거울로 층간 이동"),
                "story-7-5" => Oc2Loc.T("거울 앞 발판으로 이동"),
                "story-7-6" => Oc2Loc.T("거울로 섬 사이 이동"),
                "story-8-1" => Oc2Loc.T("벨트 건너편 화덕 사용"),
                "story-8-2" => Oc2Loc.T("물 빠진 길로 이동"),
                "story-8-3" => Oc2Loc.T("링 안팎으로 재료 전달"),
                "story-8-4" => Oc2Loc.T("조이스틱으로 재료판을 움직여 재료를 건네기"),
                "story-8-5" => Oc2Loc.T("벨트로 재료를 옮기세요"),
                "story-8-6" => Oc2Loc.T("세 차례의 연회 주문"),
                _ => null
            });
    }
}
