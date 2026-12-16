using System.Collections.Generic;
using NUnit.Framework;
using Overcooked;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>World-map unlock rules with cumulative star gates (Oc2Progression, 2026-12-16).</summary>
    public sealed class Oc2ProgressionTests
    {
        private static Oc2Progression.StageLock Eval(string id, int stars, params string[] cleared)
        {
            var set = new HashSet<string>(cleared);
            return Oc2Progression.Evaluate(id, null, set.Contains, stars);
        }

        [Test]
        public void UnlockAllStagesArgumentIsStable()
        {
            // The release default; the editor menu / -unlockAllStages turn it on for dev.
            Assert.That(Oc2GameSession.UnlockAllStagesArg, Is.EqualTo("-unlockAllStages"));
            var field = typeof(Oc2GameSession).GetField(nameof(Oc2GameSession.PlaytestUnlockAllStages));
            Assert.That(field, Is.Not.Null);
        }

        [Test]
        public void StoryStagesOpenInOrderInsideAWorld()
        {
            Assert.That(Eval("tutorial", 0).Locked, Is.False);
            Assert.That(Eval("story-1-1", 0).Locked, Is.True);
            Assert.That(Eval("story-1-1", 0).RequiredStageId, Is.EqualTo("tutorial"));
            Assert.That(Eval("story-1-1", 0, "tutorial").Locked, Is.False);
            Assert.That(Eval("story-1-3", 0, "tutorial", "story-1-1").Locked, Is.True);
            Assert.That(Eval("story-1-3", 0, "tutorial", "story-1-1", "story-1-2").Locked, Is.False);
        }

        [Test]
        public void NextWorldNeedsLastStageAndStarTotal()
        {
            int gate = Oc2Progression.StarsForWorld(2);
            var noStars = Eval("story-2-1", gate - 1, "story-1-6");
            Assert.That(noStars.Locked, Is.True);
            Assert.That(noStars.RequiredStageId, Is.Null);
            Assert.That(noStars.RequiredStars, Is.EqualTo(Oc2Progression.StarsForWorld(2)));
            Assert.That(Eval("story-2-1", gate, "story-1-6").Locked, Is.False);

            var notCleared = Eval("story-2-1", 30);
            Assert.That(notCleared.Locked, Is.True);
            Assert.That(notCleared.RequiredStageId, Is.EqualTo("story-1-6"));
            Assert.That(notCleared.RequiredStars, Is.Zero);

            int previous = 0;
            for (int world = 2; world <= 6; world++)
            {
                Assert.That(Oc2Progression.StarsForWorld(world), Is.GreaterThan(previous), $"world {world}");
                previous = Oc2Progression.StarsForWorld(world);
            }
        }

        [Test]
        public void StarGatesFollowNormalPlay()
        {
            // A simulated player at normal skill (65% of perfect speed) plays
            // the tutorial and every story stage once. Each world gate asks
            // for about 80% of the stars that player has by then: never more
            // (normal play opens the next world without replaying), and not
            // much less (the gate still means something).
            int earned = StarsAtNormalSkill("tutorial");
            var log = new System.Text.StringBuilder("world | normal-play stars before it | gate\n");
            for (int world = 2; world <= 6; world++)
            {
                for (int stage = 1; stage <= 6; stage++)
                    earned += StarsAtNormalSkill($"story-{world - 1}-{stage}");
                int gate = Oc2Progression.StarsForWorld(world);
                log.AppendLine($"{world} | {earned} | {gate}");
                Assert.That(gate, Is.LessThanOrEqualTo(Mathf.CeilToInt(earned * Oc2Progression.GateShare)), $"world {world}");
                Assert.That(gate, Is.GreaterThanOrEqualTo(Mathf.FloorToInt(earned * 0.6f)), $"world {world}");
                if (world == 3)
                    Assert.That(Oc2Progression.BeachStarGate, Is.LessThanOrEqualTo(Mathf.CeilToInt(earned * Oc2Progression.GateShare)), "beach");
                if (world == 5)
                    Assert.That(Oc2Progression.WinterStarGate, Is.LessThanOrEqualTo(Mathf.CeilToInt(earned * Oc2Progression.GateShare)), "winter");
            }
            Debug.Log(log.ToString());
            Assert.That(Oc2Progression.BeachStarGate, Is.GreaterThan(Oc2Progression.StarsForWorld(2)));
            Assert.That(Oc2Progression.WinterStarGate, Is.GreaterThan(Oc2Progression.StarsForWorld(4)));
        }

        private static int StarsAtNormalSkill(string stageId)
        {
            var course = Oc2CourseData.GetCourse(stageId);
            int score = Oc2StarTargets.SimulateScore(course, 1, Oc2Progression.NormalPlaySkill);
            var t = course.GetStarThresholds(1);
            if (t.star4 > 0 && score >= t.star4) return 4;
            if (score >= t.star3) return 3;
            if (score >= t.star2) return 2;
            return score >= t.star1 ? 1 : 0;
        }

        [Test]
        public void KevinBeachAndWinterFollowTheirOwnRules()
        {
            Assert.That(Oc2Progression.Requirement("kevin-1", "story-6-6").requiredStageId, Is.EqualTo("story-1-6"));
            Assert.That(Oc2Progression.Requirement("kevin-6", null).requiredStageId, Is.EqualTo("story-5-6"));
            Assert.That(Oc2Progression.Requirement("kevin-8", null).requiredStageId, Is.EqualTo("story-6-5"));

            // beach-01 follows story-8-6 in map order, which can never be cleared
            // (world 8 is closed): it must not depend on it.
            Assert.That(Eval("beach-01", Oc2Progression.BeachStarGate, "tutorial").Locked, Is.False);
            Assert.That(Eval("beach-01", Oc2Progression.BeachStarGate - 1, "tutorial").Locked, Is.True);
            Assert.That(Oc2Progression.Requirement("beach-10", null).requiredStageId, Is.EqualTo("beach-09"));

            Assert.That(Eval("xmas-01", Oc2Progression.WinterStarGate, "tutorial").Locked, Is.False);
            Assert.That(Oc2Progression.Requirement("xmas-08", null).requiredStageId, Is.EqualTo("xmas-06"));
            Assert.That(Oc2Progression.Requirement("xmas-10", null).requiredStageId, Is.EqualTo("xmas-08"));
        }

        [Test]
        public void UnknownStagesKeepTheOldSequentialRule()
        {
            var set = new HashSet<string>();
            Assert.That(Oc2Progression.Evaluate("mystery-1", "story-1-1", set.Contains, 0).Locked, Is.True);
            set.Add("story-1-1");
            Assert.That(Oc2Progression.Evaluate("mystery-1", "story-1-1", set.Contains, 0).Locked, Is.False);
        }

        [Test]
        public void EveryMapStageIsReachable()
        {
            // Walk the map in order, clearing whatever is open with two stars
            // each; every stage outside the closed worlds must open eventually.
            var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
            var cleared = new HashSet<string>();
            int stars = 0;
            bool progress = true;
            while (progress)
            {
                progress = false;
                for (int i = 0; i < stages.Length; i++)
                {
                    string id = stages[i].id;
                    if (cleared.Contains(id) || Oc2CourseData.IsStageUnderDevelopment(id)) continue;
                    var stageLock = Oc2Progression.Evaluate(id, i > 0 ? stages[i - 1].id : null, cleared.Contains, stars);
                    if (stageLock.Locked) continue;
                    cleared.Add(id);
                    stars += 2;
                    progress = true;
                }
            }
            foreach (var stage in stages)
            {
                if (Oc2CourseData.IsStageUnderDevelopment(stage.id)) continue;
                Assert.That(cleared.Contains(stage.id), Is.True, $"{stage.id} never opens");
            }
        }

        [Test]
        public void LockReasonNamesWhatIsMissing()
        {
            var both = new Oc2Progression.StageLock(true, "story-1-6", 12);
            Assert.That(Oc2Progression.LockReasonText(both, 5), Does.Contain("1-6").And.Contain("12").And.Contain("5"));
            var stars = new Oc2Progression.StageLock(true, null, 20);
            Assert.That(Oc2Progression.LockReasonText(stars, 7), Does.Contain("20").And.Contain("7"));
            Assert.That(Oc2Progression.LockReasonText(Oc2Progression.StageLock.Open, 0), Is.Empty);
        }
    }
}
