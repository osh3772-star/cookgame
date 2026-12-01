using System;
using System.Collections;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Full-registry online load probe. Multiplayer must play whatever the
    /// single-player course registry offers — the world-map stage list (the
    /// same data the map beacons are built from) plus the city-market course
    /// variants — with no multiplayer-only stage list anywhere. Every
    /// registered course is loaded under the online configuration on both
    /// roles and must resolve to the requested course with two chefs and a
    /// populated station set. Stages added to the registry later are picked
    /// up by this probe automatically.
    /// </summary>
    public sealed class OnlineAllCoursesPlayModeTests
    {
        private static List<string> AllCourseIds()
        {
            var ids = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var stage in WorldMapTerrainSampler.LoadFromResources().Data.stages)
            {
                if (stage == null || string.IsNullOrEmpty(stage.id)) continue;
                if (seen.Add(stage.id)) ids.Add(stage.id);
            }
            for (int i = 1; i <= 6; i++)
            {
                string id = $"city-market-3-{i}";
                if (seen.Add(id)) ids.Add(id);
            }
            return ids;
        }

        [UnityTest]
        [Timeout(3600000)]
        public IEnumerator EveryRegisteredCourseLoadsAsOnlineHost()
        {
            foreach (string id in AllCourseIds())
                yield return LoadAndAssert(id, isHost: true);
        }

        [UnityTest]
        [Timeout(3600000)]
        public IEnumerator EveryRegisteredCourseLoadsAsOnlineClient()
        {
            foreach (string id in AllCourseIds())
                yield return LoadAndAssert(id, isHost: false);
        }

        private static IEnumerator LoadAndAssert(string stageId, bool isHost)
        {
            void Configure(Scene scene, LoadSceneMode mode)
            {
                if (scene.name != "KitchenStageScene") return;
                UnityEngine.Object.FindFirstObjectByType<KitchenMatchDirector>()
                    ?.ConfigureOnlinePrototype(isHost, hostRoster: 0, guestRoster: 1, stageId: stageId);
            }

            SceneManager.sceneLoaded += Configure;
            try
            {
                yield return SceneManager.LoadSceneAsync("KitchenStageScene");
                yield return null;

                var match = UnityEngine.Object.FindFirstObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null, stageId);
                Assert.That(match.IsOnlinePrototype, Is.True, stageId);
                Assert.That(match.IsOnlinePrototypeClient, Is.EqualTo(!isHost), stageId);
                Assert.That(match.Course, Is.Not.Null, stageId);
                Assert.That(Oc2CourseData.NormalizeCourseKey(match.Course.stageId),
                    Is.EqualTo(Oc2CourseData.NormalizeCourseKey(stageId)), stageId);
                Assert.That(match.OnlineStageId, Is.EqualTo(stageId), stageId);
                Assert.That(Oc2GameSession.SelectedStageId, Is.EqualTo(stageId), stageId);
                Assert.That(match.Chefs.Count, Is.EqualTo(2), stageId);
                Assert.That(match.Stations.Count, Is.GreaterThan(0), stageId);
            }
            finally
            {
                SceneManager.sceneLoaded -= Configure;
            }
        }
    }
}
