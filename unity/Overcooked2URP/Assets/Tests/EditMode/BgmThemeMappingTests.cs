using System;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Theme BGM wiring (audio audit gap 1, 2026-11-27): Oc2AudioDirector
    /// .BgmKeysForTheme is the single place the KitchenTheme -> BGM pair
    /// mapping lives, following the audio production design doc section
    /// 11.4 (MUS04 magic/Kevin, MUS05 water, MUS06 beach, MUS07 camp,
    /// MUS09 carnival, MUS03 kitchen fallback). These cases pin the themed
    /// pairs and the fallback so a future remap is a one-line,
    /// test-visible change.
    /// </summary>
    public sealed class BgmThemeMappingTests
    {
        private static void AssertPair(KitchenTheme theme, string baseKey, string urgentKey)
        {
            Oc2AudioDirector.BgmKeysForTheme(theme, out string actualBase, out string actualUrgent);
            Assert.That(actualBase, Is.EqualTo(baseKey), $"base key for {theme}");
            Assert.That(actualUrgent, Is.EqualTo(urgentKey), $"urgent key for {theme}");
        }

        [Test]
        public void BeachPlaysBeachPair()
        {
            AssertPair(KitchenTheme.Beach, "bgm_beach_01", "bgm_beach_urgent_01");
        }

        [Test]
        public void KevinPlaysMagicPair()
        {
            AssertPair(KitchenTheme.Kevin, "bgm_magic_01", "bgm_magic_urgent_01");
        }

        [TestCase(KitchenTheme.World3Water)]
        [TestCase(KitchenTheme.WatersidePier)]
        [TestCase(KitchenTheme.RiverRafts)]
        [TestCase(KitchenTheme.SwampRiver)]
        [TestCase(KitchenTheme.SwampRafts)]
        public void WaterThemesPlayWaterPair(KitchenTheme theme)
        {
            AssertPair(theme, "bgm_water_01", "bgm_water_urgent_01");
        }

        [Test]
        public void SwampCampPlaysCampPair()
        {
            AssertPair(KitchenTheme.SwampCamp, "bgm_camp_01", "bgm_camp_urgent_01");
        }

        [TestCase(KitchenTheme.CityMarket)]
        [TestCase(KitchenTheme.NightSushiMarket)]
        [TestCase(KitchenTheme.CityRoadSushi)]
        public void MarketThemesPlayCarnivalPair(KitchenTheme theme)
        {
            AssertPair(theme, "bgm_carnival_01", "bgm_carnival_urgent_01");
        }

        [TestCase(KitchenTheme.Castle)]
        [TestCase(KitchenTheme.Bistro)]
        [TestCase(KitchenTheme.SkyBalloon)]
        [TestCase(KitchenTheme.SkyGondola)]
        [TestCase(KitchenTheme.MineChasm)]
        [TestCase(KitchenTheme.World3Castle)]
        [TestCase(KitchenTheme.World5)]
        [TestCase(KitchenTheme.World6)]
        public void UnthemedThemesFallBackToKitchenPair(KitchenTheme theme)
        {
            AssertPair(theme, Oc2AudioDirector.KitchenBaseBgmKey, Oc2AudioDirector.KitchenHurryBgmKey);
        }

        [TestCase("story-5-1", "bgm_water_01", "bgm_water_urgent_01")]
        [TestCase("story-7-1", "bgm_water_01", "bgm_water_urgent_01")]
        [TestCase("story-5-4", "bgm_magic_01", "bgm_magic_urgent_01")]
        [TestCase("story-5-5", "bgm_magic_01", "bgm_magic_urgent_01")]
        [TestCase("story-5-6", "bgm_magic_01", "bgm_magic_urgent_01")]
        [TestCase("story-7-4", "bgm_magic_01", "bgm_magic_urgent_01")]
        [TestCase("story-7-5", "bgm_magic_01", "bgm_magic_urgent_01")]
        [TestCase("story-7-6", "bgm_magic_01", "bgm_magic_urgent_01")]
        public void SharedGameplayThemesCanUseSpecificMusic(string stageId, string baseKey, string urgentKey)
        {
            Oc2AudioDirector.BgmKeysForCourse(Oc2CourseData.GetCourse(stageId), out string actualBase, out string actualUrgent);
            Assert.That(actualBase, Is.EqualTo(baseKey));
            Assert.That(actualUrgent, Is.EqualTo(urgentKey));
        }

        [Test]
        public void EveryWorldMapStageHasBothImportedTracks()
        {
            var loaded = new HashSet<string>();
            foreach (string folder in new[] { "Audio/Music", "Audio/MusicThemes" })
            {
                foreach (var clip in Resources.LoadAll<AudioClip>(folder))
                {
                    Assert.That(clip.samples, Is.GreaterThan(0), clip.name);
                    Assert.That(loaded.Add(clip.name), Is.True, $"Duplicate clip key {clip.name}");
                }
            }
            Assert.That(loaded, Does.Contain(Oc2AudioDirector.MenuBgmKey));
            Assert.That(loaded, Does.Contain(Oc2AudioDirector.WorldMapBgmKey));

            var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
            foreach (var stage in stages)
            {
                var course = Oc2CourseData.GetCourse(stage.id);
                Oc2AudioDirector.BgmKeysForCourse(course, out string baseKey, out string urgentKey);
                Assert.That(loaded, Does.Contain(baseKey), stage.id);
                Assert.That(loaded, Does.Contain(urgentKey), stage.id);
                TestContext.WriteLine($"AUDIO_STAGE {stage.id} {course.theme} {baseKey} {urgentKey}");
            }
        }

        [Test]
        public void EveryWorldMapStageHasItsOwnDedicatedTrack()
        {
            var loaded = new HashSet<string>();
            foreach (string folder in new[] { "Audio/Music", "Audio/MusicThemes" })
            {
                foreach (var clip in Resources.LoadAll<AudioClip>(folder))
                {
                    if (clip != null) loaded.Add(clip.name);
                }
            }

            var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
            Assert.That(stages.Length, Is.EqualTo(78), "world map stage count");
            var stageKeys = new HashSet<string>();
            foreach (var stage in stages)
            {
                var course = Oc2CourseData.GetCourse(stage.id);
                string key = Oc2AudioDirector.StageBgmKeyForCourse(course);
                Assert.That(key, Is.Not.Null.And.Not.Empty, stage.id);
                Assert.That(key, Is.EqualTo("bgm_stage_" + Oc2CourseData.NormalizeCourseKey(stage.id)), stage.id);
                Assert.That(stageKeys.Add(key), Is.True, $"duplicate stage track {key}");
                Assert.That(loaded, Does.Contain(key), stage.id);
            }
        }

        [Test]
        public void EveryThemeReturnsADistinctUsablePair()
        {
            foreach (KitchenTheme theme in Enum.GetValues(typeof(KitchenTheme)))
            {
                Oc2AudioDirector.BgmKeysForTheme(theme, out string baseKey, out string urgentKey);
                Assert.That(baseKey, Is.Not.Null.And.Not.Empty, $"base key for {theme}");
                Assert.That(urgentKey, Is.Not.Null.And.Not.Empty, $"urgent key for {theme}");
                Assert.That(baseKey, Is.Not.EqualTo(urgentKey), $"base/urgent must differ for {theme}");
                Assert.That(baseKey, Does.StartWith("bgm_"), $"base key shape for {theme}");
                Assert.That(urgentKey, Does.StartWith("bgm_"), $"urgent key shape for {theme}");
            }
        }
    }
}
