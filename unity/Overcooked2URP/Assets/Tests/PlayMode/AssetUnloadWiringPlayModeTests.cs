using System.Collections;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Unit 2 (§9-B) PlayMode verification:
    /// Exercises real player flow (WorldMap -> LaunchStage -> LoadCourse world switch -> ReturnToWorldMap)
    /// WITHOUT Oc2BenchLaunch and asserts that Oc2AssetUnload fires "[Oc2Unload]" logs at all three
    /// wired unload points while static caches release cleanly.
    /// </summary>
    public sealed class AssetUnloadWiringPlayModeTests
    {
        [Test]
        public void ResolveWorldKeyMapsEveryWorldSeriesCorrectly()
        {
            Assert.That(Oc2AssetUnload.ResolveWorldKey("tutorial"), Is.EqualTo("story-1"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-1-6"), Is.EqualTo("story-1"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-2-4"), Is.EqualTo("story-2"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-3-5"), Is.EqualTo("story-3"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("city-market-3-1"), Is.EqualTo("story-3"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-4-6"), Is.EqualTo("story-4"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-5-1"), Is.EqualTo("story-5"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-6-6"), Is.EqualTo("story-6"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-7-2"), Is.EqualTo("story-7"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("story-8-4"), Is.EqualTo("story-8"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("kevin-3"), Is.EqualTo("kevin"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("beach-08"), Is.EqualTo("beach"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("xmas-01"), Is.EqualTo("winter"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("holly-01"), Is.EqualTo("winter"));
            Assert.That(Oc2AssetUnload.ResolveWorldKey("glacier-05"), Is.EqualTo("winter"));
        }

        [UnityTest]
        [Timeout(180000)]
        public IEnumerator NaturalFlowFiresUnloadAtStageEntryWorldSwitchAndMapReturn()
        {
            var capturedLogs = new List<string>();
            void OnLog(string condition, string stackTrace, LogType type)
            {
                if (condition != null && condition.StartsWith("[Oc2Unload]"))
                    capturedLogs.Add(condition);
            }

            Application.logMessageReceived += OnLog;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                yield return null;

                int baselineFlushCount = Oc2AssetUnload.FlushCount;
                var map = Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);

                // 1. WorldMap -> KitchenStageScene via LaunchStage (TransitionRoutine point)
                map.EnterExploreState(instant: true);
                map.JumpToStage("story-1-1");
                map.LaunchStage("story-1-1");

                double deadline = Time.realtimeSinceStartupAsDouble + 25d;
                while ((SceneManager.GetActiveScene().name != "KitchenStageScene" || Oc2LoadingScreen.IsTransitioning)
                       && Time.realtimeSinceStartupAsDouble < deadline)
                {
                    yield return null;
                }
                Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("KitchenStageScene"));
                Assert.That(Oc2AssetUnload.FlushCount, Is.GreaterThan(baselineFlushCount),
                    "Transition into KitchenStageScene must execute Oc2AssetUnload.");
                Assert.That(Oc2AssetUnload.LastFlushReason, Is.EqualTo("transition:KitchenStageScene"));
                Assert.That(WorldMapDirector.Instance, Is.Null, "WorldMapDirector.Instance must clear on scene destroy.");

                // 2. Kitchen LoadCourse cross-world switch: story-1 -> winter -> beach
                int beforeWorldSwitch = Oc2AssetUnload.FlushCount;
                var match = Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                match.LoadCourse("xmas-01", instantStart: true);
                deadline = Time.realtimeSinceStartupAsDouble + 10d;
                while (Oc2AssetUnload.FlushCount <= beforeWorldSwitch && Time.realtimeSinceStartupAsDouble < deadline)
                    yield return null;
                Assert.That(Oc2AssetUnload.LastFlushReason, Is.EqualTo("loadCourse:story-1->winter"));
                Assert.That(WinterEnvironment.ActiveCatalog, Is.Not.Null);

                int beforeLeaveWinter = Oc2AssetUnload.FlushCount;
                match.LoadCourse("beach-01", instantStart: true);
                deadline = Time.realtimeSinceStartupAsDouble + 10d;
                while (Oc2AssetUnload.FlushCount <= beforeLeaveWinter && Time.realtimeSinceStartupAsDouble < deadline)
                    yield return null;
                Assert.That(Oc2AssetUnload.LastFlushReason, Is.EqualTo("loadCourse:winter->beach"));
                Assert.That(WinterEnvironment.ActiveCatalog, Is.Null,
                    "WinterEnvironment static cache must release when switching away from winter.");

                // 3. Kitchen -> WorldMapScene via ReturnToWorldMap
                int beforeReturn = Oc2AssetUnload.FlushCount;
                match.ReturnToWorldMap();
                deadline = Time.realtimeSinceStartupAsDouble + 25d;
                while ((SceneManager.GetActiveScene().name != "WorldMapScene" || Oc2LoadingScreen.IsTransitioning)
                       && Time.realtimeSinceStartupAsDouble < deadline)
                {
                    yield return null;
                }
                Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"));
                Assert.That(Oc2AssetUnload.FlushCount, Is.GreaterThan(beforeReturn),
                    "ReturnToWorldMap must execute Oc2AssetUnload.");
                Assert.That(Oc2AssetUnload.LastFlushReason, Is.EqualTo("returnToWorldMap"));

                Assert.That(capturedLogs.Count, Is.GreaterThanOrEqualTo(4),
                    "Expected [Oc2Unload] logs for stage entry, two cross-world switches, and map return.");
            }
            finally
            {
                Application.logMessageReceived -= OnLog;
            }
        }
    }
}
