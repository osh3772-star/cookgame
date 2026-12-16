using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 0: prep-phase timer policy (0-A) and the numeric
    /// alignment pass (0-B) - World 1/2 durations, captured star sets,
    /// World 2 fourth stars, and the 6-1/8-1 two-player star entries.
    /// Kevin and beach numbers are user-decision items and stay untouched;
    /// the beach-01/beach-05 timer flags followed in the step 0 follow-up.
    /// </summary>
    public sealed class Step0CourseDataTests
    {
        private static readonly string[] PrepStages =
        {
            "story-1-1", "story-1-2", "story-1-5", "story-2-4", "story-2-6",
            "story-3-1", "story-5-4", "story-6-1", "story-7-4", "story-8-1",
            // beach-01/beach-05 flags landed in the step 0 follow-up, once the
            // beach prop track had released BeachCourses.cs.
            "beach-01", "beach-05"
        };

        [Test]
        public void PrepStagesHoldRoundTimerUntilFirstServe()
        {
            foreach (string id in PrepStages)
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.AreEqual(TimerStartPolicy.HoldUntilFirstServe, spec.timerStartPolicy, id);
                Assert.IsTrue(spec.ShouldHoldRoundTimer(false), id);
                Assert.IsFalse(spec.ShouldHoldRoundTimer(true), id);
            }
        }

        [Test]
        public void NonPrepStagesKeepAlwaysRunningPolicy()
        {
            // Kevin stages and the tutorial are not prep levels.
            foreach (string id in new[]
            {
                "tutorial", "story-1-3", "story-1-4", "story-1-6", "story-2-1",
                "story-5-5", "kevin-1"
            })
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.AreEqual(TimerStartPolicy.AlwaysRunning, spec.timerStartPolicy, id);
                Assert.IsFalse(spec.ShouldHoldRoundTimer(false), id);
            }
        }

        [Test]
        public void World1DurationsMatchCapturedValues()
        {
            Assert.AreEqual(90f, Oc2CourseData.GetCourse("tutorial").roundDurationSeconds);
            Assert.AreEqual(150f, Oc2CourseData.GetCourse("story-1-1").roundDurationSeconds);
            Assert.AreEqual(150f, Oc2CourseData.GetCourse("story-1-2").roundDurationSeconds);
            Assert.AreEqual(180f, Oc2CourseData.GetCourse("story-1-3").roundDurationSeconds);
            Assert.AreEqual(210f, Oc2CourseData.GetCourse("story-1-4").roundDurationSeconds);
            Assert.AreEqual(180f, Oc2CourseData.GetCourse("story-1-5").roundDurationSeconds);
            Assert.AreEqual(250f, Oc2CourseData.GetCourse("story-1-6").roundDurationSeconds);
        }

        [Test]
        public void World1StarThresholdsMatchCapturedSoloSets()
        {
            AssertStarSet("story-1-1", 20, 60, 240, 1300);
            AssertStarSet("story-1-2", 60, 180, 300, 1350);
            AssertStarSet("story-1-3", 40, 120, 160, 890);
            AssertStarSet("story-1-4", 80, 180, 340, 950);
            AssertStarSet("story-1-5", 40, 100, 200, 700);
            AssertStarSet("story-1-6", 200, 240, 340, 1050);
        }

        [Test]
        public void World2FourthStarsAreFilled()
        {
            AssertStar4("story-2-1", 520);
            AssertStar4("story-2-2", 750);
            AssertStar4("story-2-3", 700);
            AssertStar4("story-2-4", 1250);
            AssertStar4("story-2-5", 800);
            AssertStar4("story-2-6", 1180);
        }

        [Test]
        public void Story61And81RegisterCapturedTwoPlayerStarSet()
        {
            foreach (string id in new[] { "story-6-1", "story-8-1" })
            {
                var spec = Oc2CourseData.GetReferenceCourse(id);
                Assert.IsTrue(spec.HasPlayerCountStarThresholds(2), id);
                var th = spec.GetStarThresholds(2);
                Assert.AreEqual((420, 520, 700, 0), (th.star1, th.star2, th.star3, th.star4), id);
            }
        }

        // Captured reference sets stay in the course builders; gameplay uses the
        // derived sets from Oc2StarTargets (see Oc2StarTargetsTests).
        private static void AssertStarSet(string id, int s1, int s2, int s3, int s4)
        {
            var spec = Oc2CourseData.GetReferenceCourse(id);
            Assert.IsTrue(spec.HasPlayerCountStarThresholds(1), id);
            var th = spec.GetStarThresholds(1);
            Assert.AreEqual((s1, s2, s3, s4), (th.star1, th.star2, th.star3, th.star4), id);
        }

        private static void AssertStar4(string id, int star4)
        {
            var spec = Oc2CourseData.GetReferenceCourse(id);
            Assert.AreEqual(star4, spec.GetStarThresholds(1).star4, id);
            Assert.AreEqual(star4, spec.star4Threshold, id);
        }
    }
}
