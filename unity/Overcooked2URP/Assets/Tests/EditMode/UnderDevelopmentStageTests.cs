using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// "개발 중" stage closure (2026-12-01): worlds 7/8 are renumbered copies
    /// of worlds 5/6, so their world-map entry is closed until real maps
    /// replace them. The closure list lives in Oc2CourseData and gates only
    /// the player-facing entry (WorldMapDirector.TryLaunchStage); course
    /// data must keep loading so tests, benchmarks and the all-courses
    /// online load checks are unaffected.
    /// </summary>
    public sealed class UnderDevelopmentStageTests
    {
        private static readonly string[] ExpectedClosedStages =
        {
            "story-7-1", "story-7-2", "story-7-3", "story-7-4", "story-7-5", "story-7-6",
            "story-8-1", "story-8-2", "story-8-3", "story-8-4", "story-8-5", "story-8-6"
        };

        [Test]
        public void ClosedListIsExactlyWorldsSevenAndEight()
        {
            Assert.That(Oc2CourseData.UnderDevelopmentStageIds,
                Is.EquivalentTo(ExpectedClosedStages));
        }

        [Test]
        public void EveryClosedStageReportsUnderDevelopment()
        {
            foreach (var stageId in ExpectedClosedStages)
            {
                Assert.That(Oc2CourseData.IsStageUnderDevelopment(stageId), Is.True, stageId);
                Assert.That(Oc2CourseData.IsStageUnderDevelopment(stageId.ToUpperInvariant()), Is.True,
                    $"{stageId}: lookup must be case-insensitive");
            }
        }

        [Test]
        public void OpenStagesAndEmptyIdsAreNotUnderDevelopment()
        {
            Assert.That(Oc2CourseData.IsStageUnderDevelopment("story-5-3"), Is.False);
            Assert.That(Oc2CourseData.IsStageUnderDevelopment("story-6-2"), Is.False);
            Assert.That(Oc2CourseData.IsStageUnderDevelopment("tutorial"), Is.False);
            Assert.That(Oc2CourseData.IsStageUnderDevelopment("beach-01"), Is.False);
            Assert.That(Oc2CourseData.IsStageUnderDevelopment(null), Is.False);
            Assert.That(Oc2CourseData.IsStageUnderDevelopment(string.Empty), Is.False);
        }

        [Test]
        public void ClosedStagesCourseDataStillLoads()
        {
            foreach (var stageId in ExpectedClosedStages)
            {
                var course = Oc2CourseData.GetCourse(stageId);
                Assert.That(course, Is.Not.Null, $"{stageId}: course data must keep loading");
                Assert.That(course.stations, Is.Not.Empty, $"{stageId}: stations must keep loading");
            }
        }
    }
}
