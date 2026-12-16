using System.Text;
using NUnit.Framework;
using Overcooked;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Derived star thresholds (Oc2StarTargets, 2026-12-16 second pass). The
    /// values come from simulated rounds against the real order board, not
    /// from play testing. These tests pin the model's shape (every playable
    /// stage has a rising 1P and 2P set, the 4th star stays where the course
    /// had one), check that every star is reachable at the skill it stands
    /// for, and keep the C# model in step with tools/balance/star_targets.py.
    /// </summary>
    public sealed class Oc2StarTargetsTests
    {
        [Test]
        public void EveryPlayableStageHasRisingSoloAndDuoSets()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            var table = new StringBuilder("stage | 1P | 2P | 1P sim 40/60/85/100% | reference\n");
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
                string sims = $"{Sim(course, 1, 1)}/{Sim(course, 1, 2)}/{Sim(course, 1, 3)}/{Sim(course, 1, 4)}";
                table.AppendLine($"{stage.id} | {solo} | {duo} | {sims} | {refSolo}");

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
            Debug.Log("Derived star thresholds (simulated, not play-tested):\n" + table);
            Assert.That(checkedStages, Is.GreaterThan(50));
        }

        [Test]
        public void EveryStarIsReachableAtTheSkillItStandsFor()
        {
            // Reachability: a simulated run at a star's skill level scores at
            // least that star's threshold, for one and for two players, on
            // every playable course (World 1 to 8, Kevin, beach, winter).
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            int checkedStages = 0;
            foreach (var stage in sampler.Data.stages)
            {
                if (Oc2CourseData.IsStageUnderDevelopment(stage.id)) continue;
                if (Oc2StarTargets.KeepsReferenceStars(Oc2CourseData.NormalizeCourseKey(stage.id))) continue;
                var course = Oc2CourseData.GetCourse(stage.id);
                if (!course.HasPlayerCountStarThresholds(1)) continue; // reference set kept (checked above)
                checkedStages++;
                for (int players = 1; players <= 2; players++)
                {
                    var t = course.GetStarThresholds(players);
                    int[] thresholds = { t.star1, t.star2, t.star3, t.star4 };
                    for (int star = 1; star <= 4; star++)
                    {
                        int threshold = thresholds[star - 1];
                        if (threshold <= 0) continue;
                        int score = Sim(course, players, star);
                        Assert.That(score, Is.GreaterThanOrEqualTo(threshold),
                            $"{stage.id} {players}P: {star} star(s) at {Oc2StarTargets.SkillForStar(star):P0} skill scores {score}, needs {threshold}");
                    }
                }
            }
            Assert.That(checkedStages, Is.GreaterThan(50));
        }

        [Test]
        public void SlowerPlayNeverEarnsMoreStars()
        {
            // Courses whose numbers tools/balance/star_targets.py also prints.
            foreach (string id in new[] { "tutorial", "story-1-1", "story-1-3", "story-1-4", "story-1-6", "story-2-1", "story-2-3", "story-2-6" })
            {
                var course = Oc2CourseData.GetCourse(id);
                for (int players = 1; players <= 2; players++)
                {
                    int previous = -1;
                    foreach (float skill in new[] { 0.2f, 0.3f, 0.4f, 0.5f, 0.6f, 0.75f, 0.85f, 1f })
                    {
                        int stars = StarsFor(course, players, Oc2StarTargets.SimulateScore(course, players, skill));
                        Assert.That(stars, Is.GreaterThanOrEqualTo(previous), $"{id} {players}P at {skill:P0}");
                        previous = stars;
                    }
                    // A run at the 1-star skill clears the stage; a perfect run
                    // earns every star the course has.
                    Assert.That(StarsFor(course, players, Sim(course, players, 1)), Is.GreaterThanOrEqualTo(1), $"{id} {players}P");
                    int maxStars = course.GetStarThresholds(players).star4 > 0 ? 4 : 3;
                    Assert.That(StarsFor(course, players, Sim(course, players, 4)), Is.EqualTo(maxStars), $"{id} {players}P");
                }
            }
        }

        [Test]
        public void Story11MatchesTheWorkedExampleInTheBalanceScript()
        {
            // tools/balance/star_targets.py prints the same numbers for 1-1
            // (it mirrors the engine's seeded order flow).
            var course = Oc2CourseData.GetCourse("story-1-1");
            AssertNear(course.GetStarThresholds(1), (460, 1200, 2040, 2380));
            AssertNear(course.GetStarThresholds(2), (680, 1890, 3360, 3940));
            var tutorial = Oc2CourseData.GetCourse("tutorial");
            AssertNear(tutorial.GetStarThresholds(1), (120, 240, 410, 0));
        }

        [Test]
        public void FirstStoryStageAsksLessForOneStar()
        {
            // story-1-1 is the first real round and its 1 star opens World 1,
            // so its 1-star line is set at 30% of perfect speed, not 40%.
            var first = Oc2CourseData.GetCourse(Oc2StarTargets.FirstStoryStageId);
            Assert.That(Oc2StarTargets.Star1SkillFor(first), Is.EqualTo(Oc2StarTargets.FirstStageStar1Skill));
            Assert.That(Oc2StarTargets.Star1SkillFor(Oc2CourseData.GetCourse("story-1-2")), Is.EqualTo(Oc2StarTargets.Star1Skill));
            int oneStar = first.GetStarThresholds(1).star1;
            Assert.That(Oc2StarTargets.SimulateScore(first, 1, Oc2StarTargets.FirstStageStar1Skill), Is.GreaterThanOrEqualTo(oneStar));
            Assert.That(oneStar, Is.LessThan(Oc2StarTargets.SimulateScore(first, 1, Oc2StarTargets.Star1Skill)));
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
        public void SimulationIsDeterministic()
        {
            var a = Oc2CourseData.GetCourse("story-2-4");
            var b = Oc2CourseData.GetCourse("story-2-4");
            Assert.That(Oc2StarTargets.SimulateScore(a, 1, 0.7f), Is.EqualTo(Oc2StarTargets.SimulateScore(b, 1, 0.7f)));
        }

        private static int Sim(KitchenCourseSpec course, int players, int star)
            => Oc2StarTargets.SimulateScore(course, players, Oc2StarTargets.SkillForStar(star));

        private static int StarsFor(KitchenCourseSpec course, int players, int score)
        {
            var t = course.GetStarThresholds(players);
            if (t.star4 > 0 && score >= t.star4) return 4;
            if (score >= t.star3) return 3;
            if (score >= t.star2) return 2;
            if (score >= t.star1) return 1;
            return 0;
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
