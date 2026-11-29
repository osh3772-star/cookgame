using System;
using System.Collections;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Profiling;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Unit 1 (§9-A) PlayMode verification:
    /// 1. Boot / WorldMap idle has zero stage BGM clips loaded in _clips.
    /// 2. Entering a stage loads only that single stage track on demand and plays it.
    /// 3. Returning to WorldMap releases the stage track back to zero resident stage clips.
    /// 4. A course without a dedicated stage track falls back to its theme BGM pair.
    /// </summary>
    public sealed class AudioOnDemandPlayModeTests
    {
        [UnityTest]
        [Timeout(120000)]
        public IEnumerator StageBgmLoadsOnDemandReleasesOnReturnAndFallsBackWhenMissing()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            yield return null;

            var audio = Oc2AudioDirector.Instance;
            Assert.That(audio, Is.Not.Null);
            audio.ReleaseStageBgm();

            int mapBaselineCount = audio.LoadedClipCount;
            Assert.That(audio.LoadedStageClipCount, Is.EqualTo(0), "WorldMap idle must hold zero stage BGM clips.");
            Assert.That(audio.IsClipLoaded("bgm_stage_story-1-1"), Is.False);
            Assert.That(audio.IsClipLoaded("bgm_stage_beach-01"), Is.False);
            int residentStageObjectsAtIdle = Resources.FindObjectsOfTypeAll<AudioClip>()
                .Count(c => c != null && Oc2AudioDirector.IsStageBgmKey(c.name));
            Assert.That(residentStageObjectsAtIdle, Is.EqualTo(0), "Zero bgm_stage_* AudioClip objects may reside in WorldMap idle.");

            // Launch story-1-1: only bgm_stage_story-1-1 loads on demand.
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage("story-1-1");
            map.LaunchStage("story-1-1");

            double deadline = Time.realtimeSinceStartupAsDouble + 20d;
            while (SceneManager.GetActiveScene().name != "KitchenStageScene" && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("KitchenStageScene"));
            while (Oc2LoadingScreen.IsTransitioning && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;

            Assert.That(audio.LoadedStageClipCount, Is.EqualTo(1), "Exactly 1 stage BGM should be resident in kitchen.");
            Assert.That(audio.IsClipLoaded("bgm_stage_story-1-1"), Is.True);
            Assert.That(audio.IsClipLoaded("bgm_stage_beach-01"), Is.False);
            Assert.That(audio.LoadedClipCount, Is.EqualTo(mapBaselineCount + 1));
            Assert.That(audio.BgmSource.clip != null && audio.BgmSource.clip.name == "bgm_stage_story-1-1", Is.True);
            Assert.That(Profiler.GetRuntimeMemorySizeLong(audio.BgmSource.clip), Is.GreaterThan(4 * 1024 * 1024),
                "Active stage BGM PCM should be decoded on demand (~6 MB).");

            // Return to WorldMap: stage BGM unloads after transition/crossfade.
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            match.ReturnToWorldMap();

            deadline = Time.realtimeSinceStartupAsDouble + 20d;
            while (SceneManager.GetActiveScene().name != "WorldMapScene" && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"));
            while (Oc2LoadingScreen.IsTransitioning && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;

            Assert.That(audio.LoadedStageClipCount, Is.EqualTo(0), "Stage BGM must be released upon returning to WorldMap.");
            Assert.That(audio.IsClipLoaded("bgm_stage_story-1-1"), Is.False);
            Assert.That(audio.LoadedClipCount, Is.EqualTo(mapBaselineCount));
            yield return Resources.UnloadUnusedAssets();
            int residentStageObjectsAfterReturn = Resources.FindObjectsOfTypeAll<AudioClip>()
                .Count(c => c != null && Oc2AudioDirector.IsStageBgmKey(c.name) && c.loadState == AudioDataLoadState.Loaded);
            Assert.That(residentStageObjectsAfterReturn, Is.EqualTo(0), "Zero loaded stage PCM buffers may remain after returning to WorldMap.");

            // Fallback check: real non-worldmap course (city-market-3-1) has no dedicated bgm_stage_* track
            // and must fall back cleanly to its CityMarket theme pair (bgm_carnival_01 / bgm_carnival_urgent_01).
            var cityMarketCourse = Oc2CourseData.GetCourse("city-market-3-1");
            Assert.That(Oc2AudioDirector.StageBgmKeyForCourse(cityMarketCourse), Is.EqualTo("bgm_stage_city-market-3-1"));
            audio.PlayCourseBgm(cityMarketCourse);
            deadline = Time.realtimeSinceStartupAsDouble + 5d;
            while ((audio.BgmSource.clip == null || audio.BgmSource.clip.name != "bgm_carnival_01") && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(audio.BgmSource.clip != null ? audio.BgmSource.clip.name : null, Is.EqualTo("bgm_carnival_01"));
            Assert.That(audio.LoadedStageClipCount, Is.EqualTo(0));

            audio.SetKitchenHurry(true);
            deadline = Time.realtimeSinceStartupAsDouble + 5d;
            while ((audio.BgmSource.clip == null || audio.BgmSource.clip.name != "bgm_carnival_urgent_01") && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(audio.BgmSource.clip != null ? audio.BgmSource.clip.name : null, Is.EqualTo("bgm_carnival_urgent_01"));

            audio.PlayFrontendBgm(Oc2AudioDirector.WorldMapBgmKey);
            audio.FlushPendingStageBgmRelease();
        }
    }
}
