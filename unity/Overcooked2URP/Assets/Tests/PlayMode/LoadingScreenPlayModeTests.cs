using System;
using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// Loading screen (UI pass S6): every production scene transition now
    /// runs behind the persistent Oc2LoadingScreen overlay — it must become
    /// visible during the transition, print the destination title on the
    /// visible layout, advance its progress fill, and be gone (root inactive,
    /// no transition flag) once the destination scene is live. Covers all
    /// three production paths: stage entry, round restart, return to map.
    /// </summary>
    public sealed class LoadingScreenPlayModeTests
    {
        // The test assembly does not reference TextMeshPro, so TMP label
        // state is read through reflection on the live components.
        private static readonly Type TmpType =
            Type.GetType("TMPro.TextMeshProUGUI, Unity.TextMeshPro");

        private static string TmpText(Transform node) =>
            (string)TmpType.GetProperty("text").GetValue(node.GetComponent(TmpType));

        private sealed class TransitionWatch
        {
            public bool SawVisible;
            public bool SawProgress;
            public string TitleSeen;
        }

        private static IEnumerator WatchTransition(string destinationScene, TransitionWatch watch, float timeoutSeconds = 90f)
        {
            float start = Time.realtimeSinceStartup;
            while (Time.realtimeSinceStartup - start < timeoutSeconds)
            {
                if (Oc2LoadingScreen.OverlayVisible)
                {
                    watch.SawVisible = true;
                    var host = GameObject.Find("Oc2LoadingScreen");
                    Assert.That(host, Is.Not.Null, "overlay host exists while visible");
                    var root = host.transform.Find("LoadingRoot");
                    Assert.That(root, Is.Not.Null, "loading root exists");
                    Assert.That(root.gameObject.activeSelf, Is.True, "loading root active while transitioning");
                    var standard = root.Find("StandardContent");
                    var card = root.Find("KitchenTravelCard");
                    Assert.That(card.gameObject.activeInHierarchy, Is.Not.EqualTo(standard.gameObject.activeInHierarchy),
                        "one loading layout is visible");
                    float visibleProgress;
                    if (card.gameObject.activeInHierarchy)
                    {
                        var image = card.Find("PhotoMount/KitchenPhotograph").GetComponent<RawImage>();
                        Assert.That(image.texture, Is.Not.Null);
                        Assert.That(image.texture.name, Is.EqualTo(Oc2GameSession.SelectedStageId));
                        watch.TitleSeen = TmpText(card.Find("Course"));
                        visibleProgress = ((RectTransform)card.Find("ProgressRail/ProgressValue")).anchorMax.x;
                    }
                    else
                    {
                        watch.TitleSeen = TmpText(standard.Find("TitleRibbon/TitleText"));
                        visibleProgress = standard.Find("ProgressFill").GetComponent<Image>().fillAmount;
                    }
                    Assert.That(visibleProgress, Is.InRange(0f, 1f));
                    Assert.That(visibleProgress, Is.EqualTo(Oc2LoadingScreen.DisplayedProgress).Within(.001f));
                    if (Oc2LoadingScreen.CurrentTargetScene == "KitchenStageScene")
                        Assert.That(card.gameObject.activeInHierarchy, Is.True, "this kitchen has an entry photograph");
                }
                if (Oc2LoadingScreen.DisplayedProgress > 0f) watch.SawProgress = true;
                if (SceneManager.GetActiveScene().name == destinationScene && !Oc2LoadingScreen.IsTransitioning)
                    yield break;
                yield return null;
            }
            Assert.Fail($"transition to {destinationScene} did not finish within {timeoutSeconds}s");
        }

        private static void AssertCleanLanding(string scene)
        {
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(scene), "landed in the destination scene");
            Assert.That(Oc2LoadingScreen.IsTransitioning, Is.False, "transition flag cleared");
            Assert.That(Oc2LoadingScreen.OverlayVisible, Is.False, "overlay hidden after landing");
            var host = GameObject.Find("Oc2LoadingScreen");
            Assert.That(host, Is.Not.Null, "overlay host persists");
            Assert.That(host.transform.Find("LoadingRoot").gameObject.activeSelf, Is.False,
                "loading root inactive after landing");
        }

        [UnityTest]
        public IEnumerator StageEntryShowsLoadingScreenAndLandsInKitchen()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            var director = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(director, Is.Not.Null, "world map director exists");
            yield return new WaitForSecondsRealtime(0.5f);

            var mapCanvas = UnityEngine.Object.FindAnyObjectByType<WorldMapHudView>().GetComponent<Canvas>();
            int mapSortingOrder = mapCanvas.sortingOrder;
            director.LaunchStage("story-1-1");
            var loadingCanvas = GameObject.Find("Oc2LoadingScreen").GetComponent<Canvas>();
            Assert.That(loadingCanvas.renderMode, Is.EqualTo(RenderMode.ScreenSpaceOverlay));
            Assert.That(loadingCanvas.sortingOrder, Is.GreaterThan(mapSortingOrder));

            var watch = new TransitionWatch();
            yield return WatchTransition("KitchenStageScene", watch);
            Assert.That(watch.SawVisible, Is.True, "loading overlay was visible during stage entry");
            Assert.That(watch.SawProgress, Is.True, "progress advanced past zero");
            Assert.That(watch.TitleSeen, Is.Not.Null.And.Not.Empty, "stage title printed on the entry card");
            AssertCleanLanding("KitchenStageScene");
            Assert.That(UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>(), Is.Not.Null,
                "kitchen director booted");
            var kitchenCanvas = UnityEngine.Object.FindAnyObjectByType<KitchenHudView>().GetComponent<Canvas>();
            Assert.That(kitchenCanvas.renderMode, Is.EqualTo(RenderMode.ScreenSpaceOverlay));
            Assert.That(loadingCanvas.sortingOrder, Is.GreaterThan(kitchenCanvas.sortingOrder));
        }

        [UnityTest]
        public IEnumerator ReturnRequestedDuringEntryTailIsNotDropped()
        {
            // Regression: a return requested while the entry transition is
            // still in its post-activation tail (overlay fading out) used to
            // be silently dropped by the re-entry guard, stranding the game
            // in the kitchen. The request must be queued and honoured.
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage("story-1-1");
            map.TryLaunchStage("story-1-1");

            // Wait until the kitchen is the active scene; the entry
            // transition is still finishing at that point.
            float deadline = Time.realtimeSinceStartup + 20f;
            while (SceneManager.GetActiveScene().name != "KitchenStageScene"
                   && Time.realtimeSinceStartup < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("KitchenStageScene"));

            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            match.ReturnToWorldMap();

            var watch = new TransitionWatch();
            yield return WatchTransition("WorldMapScene", watch);
            AssertCleanLanding("WorldMapScene");
        }

        [UnityTest]
        public IEnumerator RestartRoundShowsLoadingScreenAndReloadsKitchen()
        {
            Oc2GameSession.SelectedStageId = "story-1-1";
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var kitchen = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(kitchen, Is.Not.Null, "kitchen director exists");
            yield return new WaitForSecondsRealtime(0.5f);

            kitchen.RestartRound();

            var watch = new TransitionWatch();
            yield return WatchTransition("KitchenStageScene", watch);
            Assert.That(watch.SawVisible, Is.True, "loading overlay was visible during restart");
            AssertCleanLanding("KitchenStageScene");
            Assert.That(UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>(), Is.Not.Null,
                "kitchen director rebooted after restart");
        }

        [UnityTest]
        public IEnumerator ReturnToWorldMapShowsLoadingScreen()
        {
            Oc2GameSession.SelectedStageId = "story-1-1";
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var kitchen = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(kitchen, Is.Not.Null, "kitchen director exists");
            yield return new WaitForSecondsRealtime(0.5f);

            kitchen.ReturnToWorldMap();

            var watch = new TransitionWatch();
            yield return WatchTransition("WorldMapScene", watch);
            Assert.That(watch.SawVisible, Is.True, "loading overlay was visible during return to map");
            Assert.That(watch.TitleSeen, Is.EqualTo("월드맵"), "return transition titles the world map");
            AssertCleanLanding("WorldMapScene");
            Assert.That(UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>(), Is.Not.Null,
                "world map director booted");
        }
    }
}
