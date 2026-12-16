using System.Linq;
using System.Text;
using NUnit.Framework;
using Overcooked;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Derived star thresholds (Oc2StarTargets, 2026-12-16). The values come
    /// from a throughput model, not from play testing; these tests only pin
    /// the model's shape (every playable stage has a 1P and a 2P set, the
    /// steps rise, the 4th star stays where the course had one) and keep the
    /// C# model in step with tools/balance/star_targets.py.
    /// </summary>
    public sealed class Oc2StarTargetsTests
    {
        [Test]
        public void EveryPlayableStageHasRisingSoloAndDuoSets()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            var table = new StringBuilder("stage | 1P | 2P | reference\n");
            int checkedStages = 0;
            foreach (var stage in sampler.Data.stages)
            {
                if (Oc2CourseData.IsStageUnderDevelopment(stage.id)) continue;
                var course = Oc2CourseData.GetCourse(stage.id);
                var reference = Oc2CourseData.GetReferenceCourse(stage.id);
                var refSolo = reference.GetStarThresholds(1);
                var refDuo = reference.GetStarThresholds(2);
                var solo = course.GetStarThresholds(1);
                var duo = course.GetStarThresholds(2);
                table.AppendLine($"{stage.id} | {solo} | {duo} | {refSolo}");

                if (Oc2StarTargets.KeepsReferenceStars(Oc2CourseData.NormalizeCourseKey(stage.id)))
                {
                    Assert.That(solo, Is.EqualTo(refSolo), stage.id);
                    continue;
                }

                checkedStages++;
                Assert.That(course.HasPlayerCountStarThresholds(1), Is.True, stage.id);
                Assert.That(course.HasPlayerCountStarThresholds(2), Is.True, stage.id);
                bool hadFourth = refSolo.star4 > 0 || refDuo.star4 > 0;
                foreach (var set in new[] { solo, duo })
                {
                    Assert.That(set.star1, Is.GreaterThanOrEqualTo(10), stage.id);
                    Assert.That(set.star2, Is.GreaterThan(set.star1), stage.id);
                    Assert.That(set.star3, Is.GreaterThan(set.star2), stage.id);
                    if (hadFourth) Assert.That(set.star4, Is.GreaterThan(set.star3), stage.id);
                    else Assert.That(set.star4, Is.Zero, stage.id);
                }
                Assert.That(duo.star3, Is.GreaterThan(solo.star3), $"{stage.id}: two players should need more points");
                // The legacy fields mirror the solo set (fallback for 3-4 players).
                Assert.That((course.star1Threshold, course.star2Threshold, course.star3Threshold, course.star4Threshold),
                    Is.EqualTo(solo), stage.id);
            }
            Debug.Log("Derived star thresholds (model values, not play-tested):\n" + table);
            Assert.That(checkedStages, Is.GreaterThan(50));
        }

        [Test]
        public void Story11MatchesTheWorkedExampleInTheBalanceScript()
        {
            // tools/balance/star_targets.py prints the same numbers for 1-1.
            var course = Oc2CourseData.GetCourse("story-1-1");
            var solo = course.GetStarThresholds(1);
            var duo = course.GetStarThresholds(2);
            AssertNear(solo, (360, 970, 1700, 2430));
            AssertNear(duo, (500, 1330, 2330, 3320));
        }

        [Test]
        public void ClosedWorldsKeepTheirReferenceSets()
        {
            foreach (string id in new[] { "story-7-1", "story-8-1" })
            {
                var course = Oc2CourseData.GetCourse(id);
                var reference = Oc2CourseData.GetReferenceCourse(id);
                Assert.That(course.GetStarThresholds(1), Is.EqualTo(reference.GetStarThresholds(1)), id);
                Assert.That(course.GetStarThresholds(2), Is.EqualTo(reference.GetStarThresholds(2)), id);
            }
        }

        [Test]
        public void FirstStarNeedsOnlyAFewDishes()
        {
            // 1 star should come within about five plain serves even with
            // late (red) tips, so a first-time player can clear the stage.
            foreach (string id in new[] { "story-1-1", "story-1-2", "story-2-1", "story-3-1" })
            {
                var course = Oc2CourseData.GetCourse(id);
                float avgBase = Oc2StarTargets.AverageBasePoints(course);
                float dishes = course.GetStarThresholds(1).star1 / (avgBase + Oc2RecipeEngine.TipLatePoints);
                Assert.That(dishes, Is.LessThanOrEqualTo(6f), id);
            }
        }

        // Float vs double rounding can move a value by one 10-point step.
        private static void AssertNear((int star1, int star2, int star3, int star4) actual,
            (int star1, int star2, int star3, int star4) expected)
        {
            Assert.That(actual.star1, Is.EqualTo(expected.star1).Within(10));
            Assert.That(actual.star2, Is.EqualTo(expected.star2).Within(10));
            Assert.That(actual.star3, Is.EqualTo(expected.star3).Within(10));
            Assert.That(actual.star4, Is.EqualTo(expected.star4).Within(10));
        }
    }
}
