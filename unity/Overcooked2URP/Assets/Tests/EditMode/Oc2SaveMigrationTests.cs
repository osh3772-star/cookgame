using System.Collections.Generic;
using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    /// <summary>One-time star migration for older saves (Oc2GameSession.MigrateSave, 2026-12-16).</summary>
    public sealed class Oc2SaveMigrationTests
    {
        private static StageRecord Rec(string id, int stars, int score) =>
            new StageRecord { stageId = id, bestStars = stars, bestScore = score };

        [Test]
        public void OldRecordsAreJudgedByTheCurrentSoloSetAndKeepTheLowerCount()
        {
            var t11 = Oc2CourseData.GetCourse("story-1-1").GetStarThresholds(1);
            var data = new Oc2SavePayload
            {
                records = new List<StageRecord>
                {
                    Rec("story-1-1", 4, t11.star2),   // the score now earns 2 stars
                    Rec("story-1-2", 1, 999999),      // never gains stars
                    Rec("story-1-3", 2, 10),          // a clear stays a clear
                    Rec("tutorial", 2, 0),            // no score: left alone
                    Rec("mystery-9", 3, 5),           // unknown stage: left alone
                    Rec("Story-2-1", 0, 50),          // played, not cleared
                }
            };
            Assert.That(data.saveVersion, Is.Zero, "a save without the field reads as version 0");

            Assert.That(Oc2GameSession.MigrateSave(data), Is.True);
            Assert.That(data.records[0].bestStars, Is.EqualTo(2));
            Assert.That(data.records[1].bestStars, Is.EqualTo(1));
            Assert.That(data.records[2].bestStars, Is.EqualTo(1));
            Assert.That(data.records[3].bestStars, Is.EqualTo(2));
            Assert.That(data.records[4].bestStars, Is.EqualTo(3));
            Assert.That(data.records[5].bestStars, Is.Zero);
            Assert.That(data.records[0].bestScore, Is.EqualTo(t11.star2), "scores are never changed");
            Assert.That(data.legacyOpenStages, Is.EquivalentTo(new[]
                { "story-1-1", "story-1-2", "story-1-3", "tutorial", "mystery-9", "story-2-1" }));
            Assert.That(data.saveVersion, Is.EqualTo(Oc2GameSession.CurrentSaveVersion));

            // Runs once: a second load changes nothing.
            data.records[0].bestStars = 4;
            Assert.That(Oc2GameSession.MigrateSave(data), Is.False);
            Assert.That(data.records[0].bestStars, Is.EqualTo(4));
        }

        [Test]
        public void OldJsonWithoutTheNewFieldsMigrates()
        {
            const string oldJson = "{\"lastStageId\":\"story-1-1\",\"records\":[{\"stageId\":\"story-1-1\",\"bestStars\":3,\"bestScore\":1}]}";
            var data = UnityEngine.JsonUtility.FromJson<Oc2SavePayload>(oldJson);
            Assert.That(data.saveVersion, Is.Zero);
            Assert.That(Oc2GameSession.MigrateSave(data), Is.True);
            Assert.That(data.records[0].bestStars, Is.EqualTo(1));
            Assert.That(data.legacyOpenStages, Does.Contain("story-1-1"));
        }

        [Test]
        public void StarsForScoreMatchesTheRecipeEngineRule()
        {
            var course = Oc2CourseData.GetCourse("story-1-1");
            var t = course.GetStarThresholds(1);
            Assert.That(Oc2GameSession.StarsForScore(course, 1, t.star1 - 1), Is.Zero);
            Assert.That(Oc2GameSession.StarsForScore(course, 1, t.star1), Is.EqualTo(1));
            Assert.That(Oc2GameSession.StarsForScore(course, 1, t.star3), Is.EqualTo(3));
            if (t.star4 > 0) Assert.That(Oc2GameSession.StarsForScore(course, 1, t.star4), Is.EqualTo(4));
        }
    }
}
