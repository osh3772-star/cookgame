using System;
using System.Globalization;

namespace Overcooked
{
    /// <summary>
    /// World-map unlock rules (2026-12-16), used when
    /// Oc2GameSession.PlaytestUnlockAllStages is off.
    ///
    /// Story: stages open one after another inside a world. The first stage
    /// of World 2..6 also needs the previous world's last stage cleared and a
    /// total star count (cumulative stars over every stage). Kevin stages open
    /// with their world's last normal stage. Beach and winter are side
    /// courses: their first stage needs the tutorial and a star total, the
    /// rest open in order. Worlds 7/8 stay closed as "under development"
    /// (Oc2CourseData.UnderDevelopmentStageIds), independent of these rules.
    ///
    /// Star gates (2026-12-16 second pass): a player at normal skill
    /// (NormalPlaySkill, 65% of perfect speed in the Oc2StarTargets
    /// simulation) earns two stars per stage, so a world of six stages is
    /// worth about 12. Each gate asks for GateShare (80%) of what such a
    /// player has earned on the story stages before it, so normal play opens
    /// the next world without replaying, and a few weaker stages are covered.
    /// Oc2ProgressionTests checks the gates against the simulation. Not
    /// play-tested.
    /// </summary>
    public static class Oc2Progression
    {
        /// <summary>Share of perfect speed taken as "normal play" for the gates.</summary>
        public const float NormalPlaySkill = 0.65f;
        /// <summary>Share of the normal-play stars that a gate asks for.</summary>
        public const float GateShare = 0.8f;

        /// <summary>Total stars needed to open the first stage of World 2..6 (index = world).</summary>
        private static readonly int[] WorldStarGates = { 0, 0, 10, 19, 29, 38, 48 };

        /// <summary>Beach side course: between the World 2 and World 3 gates.</summary>
        public const int BeachStarGate = 16;
        /// <summary>Winter side course: between the World 4 and World 5 gates.</summary>
        public const int WinterStarGate = 32;

        public readonly struct StageLock
        {
            public readonly bool Locked;
            /// <summary>Stage that must be cleared first, or null.</summary>
            public readonly string RequiredStageId;
            /// <summary>Total stars needed (0 = none).</summary>
            public readonly int RequiredStars;

            public StageLock(bool locked, string requiredStageId, int requiredStars)
            {
                Locked = locked;
                RequiredStageId = requiredStageId;
                RequiredStars = requiredStars;
            }

            public static StageLock Open => new StageLock(false, null, 0);
        }

        /// <summary>Total stars needed to open World <paramref name="world"/> (0 for World 1 and unknown worlds).</summary>
        public static int StarsForWorld(int world) =>
            world >= 0 && world < WorldStarGates.Length ? WorldStarGates[world] : 0;

        /// <summary>
        /// The stage that must be cleared before <paramref name="stageId"/>
        /// opens, and the total stars it needs. Pure rule: no save data read.
        /// <paramref name="previousInMapOrder"/> is only used for stage ids the
        /// rules do not know (old sequential behaviour).
        /// </summary>
        public static (string requiredStageId, int requiredStars) Requirement(string stageId, string previousInMapOrder)
        {
            string id = (stageId ?? string.Empty).Trim().ToLowerInvariant();
            if (id.Length == 0 || id == "tutorial") return (null, 0);

            if (TryParseStory(id, out int world, out int stage))
            {
                if (stage > 1) return ($"story-{world}-{stage - 1}", 0);
                if (world <= 1) return ("tutorial", 0);
                return ($"story-{world - 1}-6", StarsForWorld(world));
            }

            if (TryParseNumber(id, "kevin-", out int kevin))
            {
                // Each Kevin course opens with its world's last normal stage
                // (World 6 uses 6-5: 6-6 is the long finale).
                string required = kevin switch
                {
                    1 => "story-1-6",
                    2 => "story-2-6",
                    3 => "story-3-6",
                    4 => "story-4-6",
                    5 or 6 => "story-5-6",
                    _ => "story-6-5"
                };
                return (required, 0);
            }

            if (TryParseNumber(id, "beach-", out int beach))
            {
                if (beach <= 1) return ("tutorial", BeachStarGate);
                return ($"beach-{(beach - 1).ToString("00", CultureInfo.InvariantCulture)}", 0);
            }

            int winterIndex = Array.IndexOf(WinterCourses.AllStageIds, id);
            if (winterIndex >= 0)
            {
                if (winterIndex == 0) return ("tutorial", WinterStarGate);
                return (WinterCourses.AllStageIds[winterIndex - 1], 0);
            }

            return (string.IsNullOrEmpty(previousInMapOrder) ? null : previousInMapOrder, 0);
        }

        /// <summary>Lock state for a stage against the given save data.</summary>
        public static StageLock Evaluate(string stageId, string previousInMapOrder,
            Func<string, bool> hasCleared, int totalStars)
        {
            var (required, stars) = Requirement(stageId, previousInMapOrder);
            bool needsStage = !string.IsNullOrEmpty(required) && hasCleared != null && !hasCleared(required);
            bool needsStars = stars > 0 && totalStars < stars;
            return needsStage || needsStars
                ? new StageLock(true, needsStage ? required : null, needsStars ? stars : 0)
                : StageLock.Open;
        }

        /// <summary>One line for the locked stage card: what opens this stage.</summary>
        public static string LockReasonText(StageLock stageLock, int totalStars)
        {
            if (!stageLock.Locked) return string.Empty;
            bool needsStage = !string.IsNullOrEmpty(stageLock.RequiredStageId);
            bool needsStars = stageLock.RequiredStars > 0;
            if (needsStage && needsStars)
                return Oc2Loc.T("잠김 · {0} 클리어와 별 {1}개가 필요합니다 (지금 {2}개)",
                    DisplayCode(stageLock.RequiredStageId), stageLock.RequiredStars, totalStars);
            if (needsStars)
                return Oc2Loc.T("잠김 · 별 {0}개를 모으면 열립니다 (지금 {1}개)", stageLock.RequiredStars, totalStars);
            if (stageLock.RequiredStageId.StartsWith("story-", StringComparison.OrdinalIgnoreCase)
                || string.Equals(stageLock.RequiredStageId, "tutorial", StringComparison.OrdinalIgnoreCase))
                return Oc2Loc.T("잠김 · {0} 클리어 후 열립니다", DisplayCode(stageLock.RequiredStageId));
            return Oc2Loc.T("잠김 · 이전 스테이지를 클리어하면 열립니다");
        }

        /// <summary>Short code for a stage id as the map shows it ("story-1-6" -> "1-6").</summary>
        public static string DisplayCode(string stageId)
        {
            if (string.IsNullOrEmpty(stageId)) return string.Empty;
            string id = stageId.ToLowerInvariant();
            if (TryParseStory(id, out int w, out int s)) return $"{w}-{s}";
            if (id == "tutorial") return Oc2Loc.T("튜토리얼");
            return stageId;
        }

        private static bool TryParseStory(string id, out int world, out int stage)
        {
            world = stage = 0;
            if (!id.StartsWith("story-", StringComparison.Ordinal)) return false;
            string[] parts = id.Substring(6).Split('-');
            return parts.Length == 2
                && int.TryParse(parts[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out world)
                && int.TryParse(parts[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out stage);
        }

        private static bool TryParseNumber(string id, string prefix, out int number)
        {
            number = 0;
            return id.StartsWith(prefix, StringComparison.Ordinal)
                && int.TryParse(id.Substring(prefix.Length), NumberStyles.Integer, CultureInfo.InvariantCulture, out number);
        }
    }
}
