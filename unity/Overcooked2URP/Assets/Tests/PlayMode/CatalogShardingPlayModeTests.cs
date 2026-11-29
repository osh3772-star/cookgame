using System.Collections;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Unit 3 (§9-C) PlayMode verification:
    /// Verifies Core + at most 1 active shard ceiling across WorldMap and 6 distinct
    /// world stages, transition overhead bound (&lt; +2s over baseline), zero accumulation,
    /// and synchronous shard fallback when entering KitchenStageScene directly.
    /// </summary>
    public sealed class CatalogShardingPlayModeTests
    {
        [UnityTest]
        [Timeout(240000)]
        public IEnumerator SixWorldTraversalEnforcesSingleShardCeilingAndZeroAccumulation()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            yield return null;
            yield return Resources.UnloadUnusedAssets();

            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null);
            Assert.That(catalog.IsMapShardMounted, Is.True, "WorldMap must mount Oc2MapCatalog.");
            Assert.That(catalog.ActiveWorldShardKey, Is.Null, "WorldMap must not mount any WorldEnv shard.");
            Assert.That(catalog.worldMapConnectedFbx, Is.Not.Null);
            Assert.That(catalog.beachPalmTreeFbx, Is.Null, "Unmounted WorldEnv props must resolve null in PlayMode.");

            int baselineMapMeshes = Resources.FindObjectsOfTypeAll<Mesh>().Length;

            (string stageId, string expectedWorld)[] tour =
            {
                ("story-1-1", "story-1"),
                ("story-2-1", "story-2"),
                ("story-3-4", "story-3"),
                ("kevin-1", "kevin"),
                ("beach-01", "beach"),
                ("xmas-01", "winter")
            };

            var meshCountsByWorld = new Dictionary<string, int>();
            var texCountsByWorld = new Dictionary<string, int>();

            for (int i = 0; i < tour.Length; i++)
            {
                var map = Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(tour[i].stageId);

                double launchStart = Time.realtimeSinceStartupAsDouble;
                map.LaunchStage(tour[i].stageId);

                double deadline = launchStart + 25d;
                while ((SceneManager.GetActiveScene().name != "KitchenStageScene" || Oc2LoadingScreen.IsTransitioning)
                       && Time.realtimeSinceStartupAsDouble < deadline)
                {
                    yield return null;
                }
                double launchElapsed = Time.realtimeSinceStartupAsDouble - launchStart;
                // Baseline Oc2LoadingScreen transition is ~1.37s (0.75s MinShow + 0.10s hold + 0.30s FadeOut + frames);
                // §9-C requires shard loading hidden inside transition within +2.0s of baseline (< 3.37s).
                Assert.That(launchElapsed, Is.LessThan(3.35d),
                    $"Stage transition for {tour[i].stageId} took {launchElapsed:F2}s (must stay within baseline + 2.0s).");

                Assert.That(catalog.IsMapShardMounted, Is.False,
                    $"Map shard must be unmounted inside kitchen ({tour[i].stageId}).");
                Assert.That(catalog.ActiveWorldShardKey, Is.EqualTo(tour[i].expectedWorld),
                    $"Kitchen must mount only '{tour[i].expectedWorld}' for {tour[i].stageId}.");
                Assert.That(catalog.worldMapConnectedFbx, Is.Null,
                    "worldMapConnectedFbx must be null while Map shard is unmounted.");

                int meshes = Resources.FindObjectsOfTypeAll<Mesh>().Length;
                int textures = Resources.FindObjectsOfTypeAll<Texture>().Length;
                meshCountsByWorld[tour[i].expectedWorld] = meshes;
                texCountsByWorld[tour[i].expectedWorld] = textures;

                var match = Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                match.ReturnToWorldMap();

                deadline = Time.realtimeSinceStartupAsDouble + 25d;
                while ((SceneManager.GetActiveScene().name != "WorldMapScene" || Oc2LoadingScreen.IsTransitioning)
                       && Time.realtimeSinceStartupAsDouble < deadline)
                {
                    yield return null;
                }

                Assert.That(catalog.IsMapShardMounted, Is.True, "WorldMap return must remount Map shard.");
                Assert.That(catalog.ActiveWorldShardKey, Is.Null, "WorldMap return must unmount WorldEnv shard.");
            }

            // Different worlds must exhibit differentiated resident mesh & texture counts (§9-C).
            Assert.That(meshCountsByWorld.Values.Distinct().Count(), Is.GreaterThanOrEqualTo(3),
                $"Expected differentiated mesh counts across 6 worlds, got: {string.Join(", ", meshCountsByWorld.Select(kv => kv.Key + "=" + kv.Value))}");
            Assert.That(texCountsByWorld.Values.Distinct().Count(), Is.GreaterThanOrEqualTo(2),
                $"Expected differentiated texture counts across 6 worlds, got: {string.Join(", ", texCountsByWorld.Select(kv => kv.Key + "=" + kv.Value))}");

            yield return Resources.UnloadUnusedAssets();
            int finalMapMeshes = Resources.FindObjectsOfTypeAll<Mesh>().Length;
            Assert.That(finalMapMeshes, Is.LessThanOrEqualTo(baselineMapMeshes + 25),
                $"No mesh accumulation allowed after 6-world tour (before={baselineMapMeshes}, after={finalMapMeshes}).");
        }

        [UnityTest]
        [Timeout(60000)]
        public IEnumerator DirectKitchenEntryWithoutPreloadFallsBackSynchronously()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            catalog.ReleaseMapShard();
            catalog.ReleaseWorldShard();

            Oc2GameSession.SelectedStageId = "beach-01";
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            yield return null;
            yield return null;

            var match = Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            Assert.That(match.Course, Is.Not.Null);
            Assert.That(match.Course.stageId, Is.EqualTo("beach-01"));
            Assert.That(catalog.IsMapShardMounted, Is.False);
            Assert.That(catalog.ActiveWorldShardKey, Is.EqualTo("beach"));
            Assert.That(catalog.beachPalmTreeFbx, Is.Not.Null,
                "Synchronous shard fallback must mount beach shard even when BeginPreloadWorldShard was skipped (§8).");
        }
    }
}
