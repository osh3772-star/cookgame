using System;
using System.Reflection;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// EditMode verification for minigame satellite beacons (design 2026-12-03 §5):
    ///  1. Satellite count equals MinigameCatalog.Resolve targets on the world map.
    ///  2. Satellite beacons inherit parent lock & under-development gates and build compact
    ///     0.6-scale violet visuals + won/unearned trophy badges.
    ///  3. Old save payloads without minigameWins load cleanly without corruption, and
    ///     recording a minigame win persists only a win mark without affecting stars or progression.
    /// </summary>
    public sealed class MinigameSatelliteEditModeTests
    {
        [Test]
        public void SatellitePlacementCountMatchesAllElevenMinigameThemes()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            Assert.That(sampler, Is.Not.Null);

            var expectedFamilies = new System.Collections.Generic.HashSet<MinigameFamily>();
            foreach (MinigameFamily fam in Enum.GetValues(typeof(MinigameFamily)))
            {
                if (fam != MinigameFamily.None) expectedFamilies.Add(fam);
            }

            var placements = WorldMapSatelliteLayout.ComputeAll(sampler);
            Assert.That(placements.Count, Is.EqualTo(expectedFamilies.Count),
                "expected exactly one themed minigame beacon per MinigameFamily");

            var actualFamilies = new System.Collections.Generic.HashSet<MinigameFamily>();
            foreach (var p in placements)
            {
                Assert.That(p.Spec, Is.Not.Null);
                Assert.That(actualFamilies.Add(p.Spec.family), Is.True, $"duplicate theme beacon for {p.Spec.family}");
                Assert.That(string.IsNullOrWhiteSpace(p.ThemeLabelKo), Is.False);
            }
            Assert.That(actualFamilies.SetEquals(expectedFamilies), Is.True,
                "every MinigameFamily must be represented on the world map");
        }

        [Test]
        public void SatelliteBeaconInheritsParentLockUnderDevAndTrophyState()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            var stageSpec = new WorldMapStageJson
            {
                id = "story-1-2",
                label = "1-2",
                world = "World 1",
                kind = "story",
                courseId = "story-1-2",
                pos = new[] { 0f, 0f, 0f }
            };
            var devStageSpec = new WorldMapStageJson
            {
                id = "story-7-3",
                label = "7-3",
                world = "검수 월드 7",
                kind = "story",
                courseId = "story-7-3",
                pos = new[] { 0f, 0f, 0f }
            };
            var mgSpec = MinigameCatalog.Resolve(stageSpec.id);
            var devMgSpec = MinigameCatalog.Resolve(devStageSpec.id);

            var goUnlocked = new GameObject("TestSatUnlocked");
            var goLocked = new GameObject("TestSatLocked");
            var goDev = new GameObject("TestSatDev");
            try
            {
                var satUnlocked = goUnlocked.AddComponent<WorldMapStageBeacon>();
                satUnlocked.InitializeMinigame(stageSpec, mgSpec, catalog, hasWin: true, isLocked: false, isUnderDevelopment: false);
                Assert.That(satUnlocked.IsMinigame, Is.True);
                Assert.That(satUnlocked.IsLocked, Is.False);
                Assert.That(satUnlocked.IsUnderDevelopment, Is.False);
                Assert.That(satUnlocked.HasMinigameWin, Is.True);
                var ring = goUnlocked.transform.Find("BeaconRing");
                Assert.That(ring, Is.Not.Null);
                Assert.That(ring.localScale.x, Is.EqualTo(WorldMapSatelliteLayout.RingScale).Within(0.01f));
                var trophy = goUnlocked.transform.Find("Crown/BadgeTrophy")?.GetComponent<SpriteRenderer>();
                Assert.That(trophy, Is.Not.Null);
                Assert.That(trophy.sprite?.name, Does.StartWith("minigame_trophy_won"));

                var satLocked = goLocked.AddComponent<WorldMapStageBeacon>();
                satLocked.InitializeMinigame(stageSpec, mgSpec, catalog, hasWin: false, isLocked: true, isUnderDevelopment: false);
                Assert.That(satLocked.IsMinigame, Is.True);
                Assert.That(satLocked.IsLocked, Is.True, "satellite must inherit parent progression lock");
                Assert.That(satLocked.IsUnderDevelopment, Is.False);
                var lockedTrophy = goLocked.transform.Find("Crown/BadgeTrophy")?.GetComponent<SpriteRenderer>();
                Assert.That(lockedTrophy, Is.Not.Null);
                Assert.That(lockedTrophy.sprite?.name, Does.StartWith("minigame_trophy_unearned"));

                var satDev = goDev.AddComponent<WorldMapStageBeacon>();
                satDev.InitializeMinigame(devStageSpec, devMgSpec, catalog, hasWin: false, isLocked: false, isUnderDevelopment: true);
                Assert.That(satDev.IsMinigame, Is.True);
                Assert.That(satDev.IsUnderDevelopment, Is.True, "satellite must inherit parent under-development gate");
                Assert.That(satDev.IsLocked, Is.True, "under-development satellite must present as locked");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(goUnlocked);
                UnityEngine.Object.DestroyImmediate(goLocked);
                UnityEngine.Object.DestroyImmediate(goDev);
            }
        }

        [Test]
        public void OldSaveWithoutMinigameWinsLoadsCleanlyAndWinDoesNotAffectProgression()
        {
            const string saveKey = "oc2_urp_save_v1";
            const BindingFlags privateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            var dataField = typeof(Oc2GameSession).GetField("_data", privateStatic);
            var loadedProp = typeof(Oc2GameSession).GetProperty("IsLoaded", BindingFlags.Public | BindingFlags.Static);
            Assert.That(dataField, Is.Not.Null);
            Assert.That(loadedProp, Is.Not.Null);

            bool hadSave = PlayerPrefs.HasKey(saveKey);
            string prevJson = hadSave ? PlayerPrefs.GetString(saveKey) : null;
            Oc2GameSession.EnsureLoaded();
            object prevData = dataField.GetValue(null);

            try
            {
                // 1. Old save JSON missing minigameWins deserializes cleanly to empty win set.
                // saveVersion is current so the star migration (Oc2GameSession.MigrateSave,
                // covered by Oc2SaveMigrationTests) leaves the record alone: this test is
                // about minigame wins, not star re-judging.
                string oldJson = "{\"lastStageId\":\"story-1-1\",\"musicDb\":-4,\"sfxDb\":-2,\"partnerAiEnabled\":true,\"language\":0,\"saveVersion\":" + Oc2GameSession.CurrentSaveVersion + ",\"records\":[{\"stageId\":\"tutorial\",\"bestStars\":3,\"bestScore\":240}]}";
                var parsedOld = JsonUtility.FromJson<Oc2SavePayload>(oldJson);
                Assert.That(parsedOld, Is.Not.Null);
                Assert.That(parsedOld.records.Count, Is.EqualTo(1));
                Assert.That(parsedOld.minigameWins == null || parsedOld.minigameWins.Count == 0, Is.True);

                // Force reload through Oc2GameSession.EnsureLoaded() from the old JSON in PlayerPrefs.
                PlayerPrefs.SetString(saveKey, oldJson);
                PlayerPrefs.Save();
                loadedProp.SetValue(null, false);
                Oc2GameSession.EnsureLoaded();

                Assert.That(Oc2GameSession.HasWonMinigame("story-1-1"), Is.False);
                Assert.That(Oc2GameSession.TotalStars(), Is.EqualTo(3));

                // 2. Recording a minigame win stores only the win mark and does not touch stars/cleared status.
                Oc2GameSession.RecordMinigameWin("story-1-1");
                Oc2GameSession.RecordMinigameWin("STORY-1-1"); // case-insensitive duplicate ignored
                Assert.That(Oc2GameSession.HasWonMinigame("story-1-1"), Is.True);
                Assert.That(Oc2GameSession.HasWonMinigame("story-1-2"), Is.False);
                Assert.That(Oc2GameSession.TotalStars(), Is.EqualTo(3), "minigame win must not affect total stars");
                Assert.That(Oc2GameSession.HasClearedStage("story-1-1"), Is.False, "minigame win must not clear cooking stage");

                // 3. Round-trip through JSON serialization preserves the win mark without duplicates.
                var current = (Oc2SavePayload)dataField.GetValue(null);
                Assert.That(current.minigameWins.Count, Is.EqualTo(1));
                var roundTrip = JsonUtility.FromJson<Oc2SavePayload>(JsonUtility.ToJson(current));
                Assert.That(roundTrip.minigameWins, Is.Not.Null);
                Assert.That(roundTrip.minigameWins.Count, Is.EqualTo(1));
                Assert.That(roundTrip.minigameWins[0], Is.EqualTo("story-1-1"));
            }
            finally
            {
                dataField.SetValue(null, prevData);
                loadedProp.SetValue(null, true);
                if (hadSave) PlayerPrefs.SetString(saveKey, prevJson);
                else PlayerPrefs.DeleteKey(saveKey);
                PlayerPrefs.Save();
            }
        }
    }
}
