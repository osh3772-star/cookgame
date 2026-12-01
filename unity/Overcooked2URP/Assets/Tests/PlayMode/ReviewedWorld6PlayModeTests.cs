using System;
using System.Collections;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Reviewed.Tests
{
    public sealed class ReviewedWorld6PlayModeTests
    {
        private const float FrameSeconds = 0.32f;
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6 };

        [UnityTest]
        public IEnumerator PlayFullRoundFromWorldMap([ValueSource(nameof(StageNumbers))] int stageNumber)
        {
            string stageId = $"story-8-{stageNumber}";
            string captureDirectory = Environment.GetEnvironmentVariable("OC2_WORLD6_QA_ARTIFACTS");
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousMaximumDelta = Time.maximumDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;

            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return AwaitSceneReady(() =>
                    UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>()?.Sampler != null,
                    "The world map did not initialize.");

                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
                // World 8 is closed at the player-facing gate ("개발 중",
                // Oc2CourseData.UnderDevelopmentStageIds), so these content
                // rounds enter through the low-level programmatic entry.
                map.LaunchStage(stageId);

                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "KitchenStageScene" &&
                    UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>()?.Course != null,
                    "The beacon did not open the kitchen.");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 150, "The ready countdown did not complete.");
                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(match.Course.theme, Is.EqualTo(KitchenTheme.World6));
                Assert.That(match.Course.courseId, Is.EqualTo($"world8-{stageNumber}"));
                Assert.That(match.Chefs.Count, Is.EqualTo(2));
                Assert.That(match.RecipeEngine.ActiveOrders, Is.Not.Empty);
                AssertChefsOnPlayableSurface(match);
                for (int i = 0; i < 10; i++) yield return null;
                Capture(captureDirectory, stageId, "start");

                Vector3 bridgeProbe = new Vector3(0f, 0f, 0.15f);
                if (stageNumber == 2)
                    Assert.That(match.IsPositionWalkable(bridgeProbe), Is.False, "The second path should start under the basin.");

                Time.maximumDeltaTime = stageNumber == 6 ? 1.1f : Mathf.Max(previousMaximumDelta, FrameSeconds);
                Time.captureDeltaTime = stageNumber == 6 ? 1f : FrameSeconds;
                yield return DeliverFirstOrder(match);

                if (stageNumber == 2)
                    yield return VerifyCauseway(match, bridgeProbe, captureDirectory);

                if (stageNumber == 3)
                {
                    yield return VerifyBelt(match, true);
                    Capture(captureDirectory, stageId, "belt");
                }

                if (stageNumber == 4)
                {
                    yield return VerifyJoystickPlatform(match);
                    Capture(captureDirectory, stageId, "joystick");
                }

                if (stageNumber == 5)
                {
                    yield return VerifyBelt(match, false);
                    Capture(captureDirectory, stageId, "belt");
                }

                var finale = stageNumber == 6 ? new FinaleChecks(match, captureDirectory) : null;
                bool sampledMid = false;
                bool sampledLate = false;
                int budget = Mathf.CeilToInt(match.Course.roundDurationSeconds / Time.captureDeltaTime) + 180;
                while (match.State == KitchenMatchState.Playing && budget-- > 0)
                {
                    float elapsed = match.Course.roundDurationSeconds - match.RemainingSeconds;

                    finale?.CheckFrame(elapsed);
                    if (!sampledMid && elapsed >= match.Course.roundDurationSeconds * 0.5f)
                    {
                        AssertChefsOnPlayableSurface(match);
                        if (stageNumber == 1)
                            Assert.That(match.Stations.Any(s => s.IsOnFire), Is.False,
                                "6-1 has no scheduled burner fires; nothing may be burning by mid-round.");
                        Capture(captureDirectory, stageId, "mid");
                        sampledMid = true;
                    }

                    if (!sampledLate && match.RemainingSeconds <= 24f)
                    {
                        AssertChefsOnPlayableSurface(match);
                        Capture(captureDirectory, stageId, "late");
                        sampledLate = true;
                    }
                    yield return null;
                }

                Assert.That(sampledMid && sampledLate, Is.True);
                Assert.That(match.RemainingSeconds, Is.EqualTo(0f));
                Assert.That(match.State, Is.EqualTo(KitchenMatchState.Won).Or.EqualTo(KitchenMatchState.Lost));
                Assert.That(match.RecipeEngine.ExpiredCount, Is.GreaterThan(0));
                finale?.AssertComplete();
                yield return null;
                Capture(captureDirectory, stageId, "result");

                TestContext.Progress.WriteLine($"{stageId} finished with {match.RecipeEngine.DeliveredCount} deliveries, "
                    + $"{match.RecipeEngine.ExpiredCount} expired orders, and state {match.State}.");
                Time.captureDeltaTime = 0.04f;
                match.ReturnToWorldMap();
                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "WorldMapScene",
                    "The result did not return to the map.");
                yield return null;
                Assert.That(Oc2GameSession.LastWorldMapStageId, Is.EqualTo(stageId));
            }
            finally
            {
                Time.timeScale = previousTimeScale;
                Time.captureDeltaTime = previousCaptureDelta;
                Time.maximumDeltaTime = previousMaximumDelta;
            }
        }

        // 2026-11-29 playtest fix: the direct west-east channel in 8-2 was
        // 4.64m between the closest chef centers against a 3.98m maximum
        // throw reach, so ingredients could not be thrown straight across.
        // The tidal ledges narrow the channel to 3.38m center-to-center;
        // this test throws across it both ways while the causeways are
        // still submerged, then walks the raised causeway onto the far bank.
        [UnityTest]
        public IEnumerator TidalDirectChannelThrowReachesPartner()
        {
            const string stageId = "story-8-2";
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousMaximumDelta = Time.maximumDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;

            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return AwaitSceneReady(() =>
                    UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>()?.Sampler != null,
                    "The world map did not initialize.");

                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
                // World 8 is closed at the player-facing gate ("개발 중",
                // Oc2CourseData.UnderDevelopmentStageIds), so these content
                // rounds enter through the low-level programmatic entry.
                map.LaunchStage(stageId);

                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "KitchenStageScene" &&
                    UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>()?.Course != null,
                    "The beacon did not open the kitchen.");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 150, "The ready countdown did not complete.");
                Assert.That(match.Course.stageId, Is.EqualTo(stageId));

                var west = match.Chefs.First(chef => chef.transform.position.x < 0f);
                var east = match.Chefs.First(chef => chef.transform.position.x > 0f);
                west.SetExternalControl(true);
                east.SetExternalControl(true);

                // High tide: the causeways start submerged, so the direct
                // throw is the only way across the channel.
                var channelProbe = new Vector3(0f, 0f, 0.15f);
                Assert.That(match.IsPositionWalkable(channelProbe), Is.False,
                    "The causeway should still be submerged at round start.");
                // The ledge points were open water before the fix.
                Assert.That(match.IsPositionWalkable(new Vector3(-1.80f, 0f, -0.15f)), Is.True,
                    "The west tidal ledge is not walkable.");
                Assert.That(match.IsPositionWalkable(new Vector3(1.80f, 0f, -0.15f)), Is.True,
                    "The east tidal ledge is not walkable.");

                // Walk both chefs to the closest legal spots on the ledges;
                // the movement clamp stops them a chef radius from the edge.
                for (int i = 0; i < 24; i++)
                {
                    west.StepMoveToward(new Vector3(-1.55f, 0f, -0.15f), 0.05f);
                    east.StepMoveToward(new Vector3(1.55f, 0f, -0.15f), 0.05f);
                    yield return null;
                }
                float centerDistance = Vector3.Distance(west.transform.position, east.transform.position);
                TestContext.Progress.WriteLine(
                    $"{stageId}: direct channel chef centers {west.transform.position.x:0.00} .. {east.transform.position.x:0.00} = {centerDistance:0.00}m.");
                Assert.That(centerDistance, Is.LessThan(3.98f),
                    "The closest chef centers across the direct channel exceed the maximum throw reach.");

                var cargo = KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Whole);
                west.CatchThrownData(cargo);
                Assert.That(west.HeldData, Is.SameAs(cargo));
                var thrown = west.TriggerThrow(east.transform.position);
                Assert.That(thrown, Is.Not.Null, "The west chef could not throw across the direct channel.");
                yield return Await(() => thrown.IsResolved, 90, "The cross-channel throw never landed.");
                Assert.That(east.HeldData, Is.SameAs(cargo),
                    "The east partner did not catch the ingredient thrown across the channel.");
                Assert.That(west.HeldData, Is.Null);

                var thrownBack = east.TriggerThrow(west.transform.position);
                Assert.That(thrownBack, Is.Not.Null, "The east chef could not throw back across the direct channel.");
                yield return Await(() => thrownBack.IsResolved, 90, "The return throw never landed.");
                Assert.That(west.HeldData, Is.SameAs(cargo),
                    "The west partner did not catch the return throw.");

                // When the tide falls, the causeway route must still work
                // end to end: the west chef walks the second causeway onto
                // the east bank.
                yield return Await(() => match.IsPositionWalkable(channelProbe), 900,
                    "The second causeway did not rise.");
                for (int i = 0; i < 60 && west.transform.position.x < 1.55f; i++)
                {
                    west.StepMoveToward(new Vector3(1.9f, 0f, 0.15f), 0.12f);
                    yield return null;
                }
                Assert.That(west.transform.position.x, Is.GreaterThan(1.41f),
                    "The west chef could not walk the raised causeway onto the east bank.");
                Assert.That(match.IsPositionWalkable(west.transform.position), Is.True);

                Time.captureDeltaTime = 0.04f;
                match.ReturnToWorldMap();
                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "WorldMapScene",
                    "The result did not return to the map.");
            }
            finally
            {
                Time.timeScale = previousTimeScale;
                Time.captureDeltaTime = previousCaptureDelta;
                Time.maximumDeltaTime = previousMaximumDelta;
            }
        }

        [UnityTest]
        public IEnumerator FinaleDesignatedOrdersGateCompletionNotScore()
        {
            const string stageId = "story-8-6";
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                Oc2GameSession.SelectedStageId = stageId;
                Oc2GameSession.SelectedStageTitleOverride = null;
                yield return SceneManager.LoadSceneAsync("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 150, "The finale did not start.");
                var rig = match.ActiveRig as IWorld6FinaleRig;
                Assert.That(rig, Is.Not.Null);
                Assert.That(rig.WaveIndex, Is.Zero);
                Assert.That(rig.DesignatedOrdersTotal, Is.EqualTo(16));
                Assert.That(rig.DesignatedOrdersCompleted, Is.Zero);
                int wins = 0;
                match.StateChanged += state =>
                {
                    if (state == KitchenMatchState.Won) wins++;
                };

                // Wave gates still open on score; that behaviour is unchanged.
                DeliverOrdersUntil(match.RecipeEngine, 500);
                yield return Await(() => rig.WaveIndex == 1, 12, "The 500-point wave gate was not opened.");
                Assert.That(match.RemainingSeconds, Is.GreaterThan(1490f), "The fixture should trigger wave two by score.");

                // Push the score past the old 1900-point finish line while the
                // second wave's menu is still active. The burst is synchronous
                // (no frames pass, so the third wave cannot open), and the
                // per-wave designated quotas cap how much of it counts toward
                // the designated set: the score climbs, the designated count
                // does not complete.
                DeliverOrdersUntil(match.RecipeEngine, 1900);
                Assert.That(rig.DesignatedOrdersCompleted, Is.LessThan(rig.DesignatedOrdersTotal));
                yield return Await(() => rig.WaveIndex == 2, 12, "The 1000-point wave gate was not opened.");
                for (int i = 0; i < 10; i++) yield return null;
                Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing),
                    "Reaching 1900 points must not finish the finale any more.");
                Assert.That(wins, Is.Zero);

                // Serving the remaining designated orders ends the round in a
                // win, exactly once, with stars still computed from the score.
                DeliverDesignatedUntilComplete(match.RecipeEngine, rig);
                yield return Await(() => match.State == KitchenMatchState.Won, 12,
                    "Completing every designated order did not finish the finale.");
                for (int i = 0; i < 10; i++) yield return null;
                Assert.That(wins, Is.EqualTo(1), "Finale completion must emit a single result.");
                Assert.That(match.RecipeEngine.ComputeStars(), Is.EqualTo(4));
                Assert.That(Oc2GameSession.GetStageRecord(stageId).bestStars, Is.EqualTo(4));
                Assert.That(Oc2GameSession.GetStageRecord(stageId).bestScore, Is.EqualTo(match.RecipeEngine.Score));
                Capture(Environment.GetEnvironmentVariable("OC2_WORLD6_QA_ARTIFACTS"), stageId, "designated-win");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
            }
        }

        [UnityTest]
        public IEnumerator FinaleTimeExpiryWithDesignatedOrdersMissingFails()
        {
            const string stageId = "story-8-6";
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                Oc2GameSession.SelectedStageId = stageId;
                Oc2GameSession.SelectedStageTitleOverride = null;
                yield return SceneManager.LoadSceneAsync("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 150, "The finale did not start.");
                var rig = match.ActiveRig as IWorld6FinaleRig;
                Assert.That(rig, Is.Not.Null);

                // Bank a score worth stars first: the failure below must come
                // from the unserved designated orders, not from a low score.
                DeliverOrdersUntil(match.RecipeEngine, 500);
                Assert.That(match.RecipeEngine.ComputeStars(), Is.GreaterThanOrEqualTo(1));
                Assert.That(rig.DesignatedOrdersCompleted, Is.LessThan(rig.DesignatedOrdersTotal));

                // Run the round clock down to its last moments (the same
                // private-field reflection pattern IsolatedSession uses).
                var clockField = typeof(KitchenMatchDirector).GetField(
                    "<RemainingSeconds>k__BackingField", BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.That(clockField, Is.Not.Null);
                clockField.SetValue(match, 0.5f);
                yield return Await(() => match.State == KitchenMatchState.Lost, 60,
                    "Expiry with designated orders unserved did not fail the finale.");
                Assert.That(Oc2GameSession.GetStageRecord(stageId).bestStars, Is.Zero,
                    "A failed finale must not record score-based stars.");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
            }
        }

        private static void DeliverDesignatedUntilComplete(Oc2RecipeEngine engine, IWorld6FinaleRig rig)
        {
            for (int i = 0; i < 40 && rig.DesignatedOrdersCompleted < rig.DesignatedOrdersTotal; i++)
            {
                Assert.That(engine.ActiveOrders, Is.Not.Empty);
                Assert.That(engine.DeliverPlate(engine.ActiveOrders[0].recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(rig.DesignatedOrdersCompleted, Is.EqualTo(rig.DesignatedOrdersTotal));
        }

        private static void DeliverOrdersUntil(Oc2RecipeEngine engine, int target)
        {
            for (int i = 0; i < 35 && engine.Score < target; i++)
            {
                Assert.That(engine.ActiveOrders, Is.Not.Empty);
                Assert.That(engine.DeliverPlate(engine.ActiveOrders[0].recipe.requiredTokens).accepted, Is.True);
            }
            Assert.That(engine.Score, Is.GreaterThanOrEqualTo(target));
        }

        private static IEnumerator DeliverFirstOrder(KitchenMatchDirector match)
        {
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            Vector3 originalPosition = chef.transform.position;
            var returnStation = match.Stations.First(s => s.gameObject.activeInHierarchy && s.Spec.kind == StationKind.PlateReturn);
            var plateStation = returnStation.Item != null ? returnStation
                : match.Stations.First(s => s.gameObject.activeInHierarchy && s.Item?.IsEmptyPlate == true);
            FaceStation(match, chef, plateStation);
            chef.TriggerInteract();
            var plate = chef.HeldData;
            Assert.That(plate?.IsEmptyPlate, Is.True);
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            string rawBase = null;
            string cookedBase = null;
            foreach (string token in recipe.requiredTokens)
            {
                string ingredientToken = token;
                if (token is "flour:cooked" or "dough:cooked")
                {
                    cookedBase = token;
                    rawBase = token.Replace(":cooked", ":whole");
                    ingredientToken = rawBase;
                }
                string[] parts = ingredientToken.Split(':');
                var prep = Enum.Parse<IngredientPrepState>(parts[1], ignoreCase: true);
                Assert.That(match.RecipeEngine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(parts[0], prep)),
                    Is.True, $"Unable to assemble {ingredientToken}.");
            }

            if (rawBase != null)
            {
                var oven = match.Stations.First(s => s.gameObject.activeInHierarchy && s.Spec.kind == StationKind.PizzaOven);
                FaceStation(match, chef, oven);
                Assert.That(match.RecipeEngine.CanBakePlate(plate), Is.True);
                chef.TriggerInteract();
                Assert.That(oven.Item, Is.SameAs(plate));
                Assert.That(chef.HeldData, Is.Null);
                yield return Await(() => plate.platedTokens.Contains(cookedBase), 110, "The oven did not bake the order.");
                FaceStation(match, chef, oven);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.SameAs(plate));
            }

            int deliveredBefore = match.RecipeEngine.DeliveredCount;
            var serving = match.Stations.First(s => s.gameObject.activeInHierarchy && s.Spec.kind == StationKind.ServingPass);
            FaceStation(match, chef, serving);
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(deliveredBefore + 1), "The serving pass rejected the active order.");
            Assert.That(chef.HeldData, Is.Null);
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
            yield return Await(() => returnStation.Item?.kind == HeldItemKind.Plate, 45,
                "The serving pass did not return the plate.");
        }

        private static IEnumerator VerifyCauseway(KitchenMatchDirector match, Vector3 probe, string captureDirectory)
        {
            var chef = match.Chefs[0];
            Vector3 originalPosition = chef.transform.position;
            chef.SetExternalControl(true);
            chef.transform.position = new Vector3(-2.7f, 0f, probe.z);
            yield return Await(() => match.IsPositionWalkable(probe), 65, "The second causeway did not rise.");
            for (int i = 0; i < 14 && chef.transform.position.x < -0.35f; i++)
            {
                chef.StepMoveToward(new Vector3(0.2f, 0f, probe.z), 0.12f);
                yield return null;
            }
            Assert.That(chef.transform.position.x, Is.InRange(-0.35f, 0.75f), "The chef could not walk onto the raised causeway.");
            Capture(captureDirectory, match.Course.stageId, "bridge");

            yield return Await(() => match.Course.roundDurationSeconds - match.RemainingSeconds >= 25f, 75,
                "The causeway cycle did not progress.");
            // Step 4: the tide no longer waits for the chef — the causeway sinks
            // on schedule and the chef is washed onto the nearest dry floor.
            yield return Await(() => !match.IsPositionWalkable(probe) && match.IsPositionWalkable(chef.transform.position), 30,
                "The causeway did not sink under the chef, or the chef was not washed ashore.");
            Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True,
                "The fallen chef did not land on a playable surface.");
            chef.transform.position = originalPosition;
            // Clear simulated walking velocity before returning control at the spawn.
            chef.StepMoveToward(originalPosition, 0.2f);
            chef.SetExternalControl(false);
        }

        // Step 4: the ingredient cannon is gone — the dough / bun crates ride a
        // sliding deck that the west-bank joystick drives across the gap.
        private static IEnumerator VerifyJoystickPlatform(KitchenMatchDirector match)
        {
            var rig = match.ActiveRig as IJoystickRig;
            Assert.That(rig, Is.Not.Null, "The airship rig must expose the joystick drive.");
            var joystick = match.Stations.Single(s => s.Spec.stationId == "sky_joystick");
            var crate = match.Stations.First(s => s.Spec.kind == StationKind.Crate && s.Spec.crateIngredient == "dough");
            var chef = match.Chefs[0];
            Vector3 originalPosition = chef.transform.position;
            chef.SetExternalControl(true);
            Vector3 crateStart = crate.transform.position;
            for (int i = 0; i < 14; i++)
            {
                rig.DriveJoystick(chef, joystick, Vector2.left, FrameSeconds);
                yield return null;
            }
            float travel = crateStart.x - crate.transform.position.x;
            Assert.That(travel, Is.GreaterThanOrEqualTo(1.2f),
                $"The joystick did not slide the crate deck west (travel {travel:0.00}).");
            FaceStation(match, chef, crate);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("dough"),
                "The chef could not take dough from the moved crate deck.");
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
        }

        private static IEnumerator VerifyBelt(KitchenMatchDirector match, bool isRing)
        {
            var load = match.Stations.Single(s => s.Spec.stationId == (isRing ? "ring_load" : "freight_load"));
            var crate = match.Stations.First(s => s.Spec.kind == StationKind.Crate);
            var chef = match.Chefs[0];
            Vector3 originalPosition = chef.transform.position;
            chef.SetExternalControl(true);
            FaceStation(match, chef, crate);
            chef.TriggerInteract();
            var cargo = chef.HeldData;
            Assert.That(cargo?.ingredientId, Is.EqualTo(crate.Spec.crateIngredient));
            FaceStation(match, chef, load);
            chef.TriggerInteract();
            Assert.That(load.Item, Is.SameAs(cargo));
            Assert.That(chef.HeldData, Is.Null);
            yield return Await(() => match.FloorItems.Any(item => item != null && ReferenceEquals(item.Data, cargo)), 12,
                "The load counter did not release the ingredient.");
            var floor = match.FloorItems.First(item => item != null && ReferenceEquals(item.Data, cargo));
            float initialX = floor.transform.position.x;
            yield return Await(() => floor != null && floor.transform.position.x > initialX + 0.35f, 16,
                "The belt did not move the ingredient.");
            if (!isRing)
            {
                var unload = match.Stations.Single(s => s.Spec.stationId == "freight_unload");
                yield return Await(() => ReferenceEquals(unload.Item, cargo), 32,
                    "The belt did not transfer the ingredient to the receiving counter.");
            }
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
        }

        private static void FaceStation(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 0.94f, 1.12f, 0.76f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    if (!match.IsPositionWalkable(approach))
                        continue;

                    float halfStation = match.Course.gridStep * 0.44f;
                    bool overlapsStation = match.Stations.Any(other =>
                    {
                        Vector3 delta = approach - other.transform.position;
                        float dx = Mathf.Max(0f, Mathf.Abs(delta.x) - halfStation);
                        float dz = Mathf.Max(0f, Mathf.Abs(delta.z) - halfStation);
                        return Mathf.Abs(delta.y) < 0.5f && dx * dx + dz * dz < 0.28f * 0.28f;
                    });
                    if (overlapsStation)
                        continue;

                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station)
                        return;
                }
            }
            Assert.Fail($"No playable interaction position around {station.Spec.stationId} at {center}.");
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitSceneReady(Func<bool> condition, string failure)
        {
            float deadline = Time.realtimeSinceStartup + 20f;
            while (!condition() && Time.realtimeSinceStartup < deadline)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static void AssertChefsOnPlayableSurface(KitchenMatchDirector match)
        {
            foreach (var chef in match.Chefs)
                Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True,
                    $"{match.Course.stageId} chef {chef.ChefIndex} at {chef.transform.position}");
        }

        private sealed class FinaleChecks
        {
            private readonly KitchenMatchDirector _match;
            private readonly IWorld6FinaleRig _rig;
            private readonly Oc2RecipeEngine _engine;
            private readonly KitchenStation[] _stations;
            private readonly KitchenItemData _carriedItem;
            private readonly KitchenFloorItem _floorItem;
            private readonly string _captureDirectory;
            private readonly float[] _timeFallbacks = { 180f, 360f };
            private int _wave;
            private bool _sawFog;
            private bool _sawBurritoOrder;
            private bool _sawCakeOrder;
            private float _lastRemaining;
            private int _lastTicket;
            private int _lastScore;
            private int _lastExpired;
            private ActiveOrderTicket _persistentTicket;

            public FinaleChecks(KitchenMatchDirector match, string captureDirectory)
            {
                _match = match;
                _captureDirectory = captureDirectory;
                _engine = match.RecipeEngine;
                _rig = match.ActiveRig as IWorld6FinaleRig;
                _stations = match.Stations.ToArray();
                Assert.That(match.Course.roundDurationSeconds, Is.EqualTo(1500f));
                Assert.That(_rig, Is.Not.Null);
                Assert.That(_rig.WaveIndex, Is.Zero);
                Assert.That(_rig.IsFogActive, Is.False);
                _lastRemaining = match.RemainingSeconds;

                var carrier = match.Chefs[1];
                carrier.SetExternalControl(true);
                var ingredient = match.Course.stations.First(s => s.kind == StationKind.Crate).crateIngredient;
                _carriedItem = KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Whole);
                carrier.CatchThrownData(_carriedItem);
                _floorItem = match.SpawnFloorItem(
                    KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Whole), carrier.transform.position);
                Assert.That(_floorItem, Is.Not.Null);
                RecordOrdersAndScore();
            }

            public void CheckFrame(float elapsed)
            {
                Assert.That(_match.RemainingSeconds, Is.LessThanOrEqualTo(_lastRemaining));
                Assert.That(_lastRemaining - _match.RemainingSeconds, Is.LessThanOrEqualTo(1.1f));
                _lastRemaining = _match.RemainingSeconds;
                if (_rig.IsFogActive && !_sawFog)
                {
                    Assert.That(_rig.WaveIndex, Is.EqualTo(1), "Fog should begin in the middle wave.");
                    _sawFog = true;
                    Capture(_captureDirectory, _match.Course.stageId, "fog");
                }

                if (_rig.WaveIndex != _wave)
                {
                    Assert.That(_rig.WaveIndex, Is.EqualTo(_wave + 1));
                    Assert.That(elapsed, Is.EqualTo(_timeFallbacks[_wave]).Within(1.2f));
                    Assert.That(_match.RecipeEngine, Is.SameAs(_engine));
                    Assert.That(_engine.Score, Is.EqualTo(Mathf.Max(0, _lastScore - 15 * (_engine.ExpiredCount - _lastExpired))));
                    Assert.That(_engine.DeliveredCount, Is.EqualTo(1));
                    if (_persistentTicket != null)
                        Assert.That(_engine.ActiveOrders, Does.Contain(_persistentTicket));
                    Assert.That(_match.Stations, Is.EqualTo(_stations));
                    Assert.That(_match.Chefs[1].HeldData, Is.SameAs(_carriedItem));
                    Assert.That(_match.FloorItems, Does.Contain(_floorItem));
                    Assert.That(_match.IsPositionWalkable(_floorItem.transform.position), Is.True);
                    AssertChefsOnPlayableSurface(_match);
                    _wave = _rig.WaveIndex;
                    Capture(_captureDirectory, _match.Course.stageId, $"wave-{_wave + 1}");
                }

                if (elapsed > _timeFallbacks[0] + 2f && _wave == 1)
                    _sawBurritoOrder |= HasNewOrder("tortilla:prepared");
                if (elapsed > _timeFallbacks[1] + 2f && _wave == 2)
                    _sawCakeOrder |= HasNewOrder("flour:cooked");
                RecordOrdersAndScore();
            }

            private bool HasNewOrder(string token) =>
                _engine.ActiveOrders.Any(order => order.ticketId > _lastTicket && order.recipe.requiredTokens.Contains(token));

            private void RecordOrdersAndScore()
            {
                if (_engine.ActiveOrders.Count != 0)
                    _lastTicket = Mathf.Max(_lastTicket, _engine.ActiveOrders.Max(order => order.ticketId));
                _persistentTicket = _engine.ActiveOrders.FirstOrDefault(order => order.remainingSeconds > 1.1f);
                _lastScore = _engine.Score;
                _lastExpired = _engine.ExpiredCount;
            }

            public void AssertComplete()
            {
                Assert.That(_wave, Is.EqualTo(2));
                Assert.That(_sawFog, Is.True);
                Assert.That(_sawBurritoOrder, Is.True);
                Assert.That(_sawCakeOrder, Is.True);
                Assert.That(_rig.IsFogActive, Is.False);
            }
        }

        private static void Capture(string directory, string stageId, string phase)
        {
            if (string.IsNullOrWhiteSpace(directory))
                return;

            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            var target = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, mipChain: false);
            var previousTarget = camera.targetTexture;
            var previousActive = RenderTexture.active;
            try
            {
                camera.targetTexture = target;
                Canvas.ForceUpdateCanvases();
                var request = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True, "The capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);

                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                var center = png.GetPixel(CaptureWidth / 2, CaptureHeight / 2);
                Assert.That(center.maxColorComponent, Is.GreaterThan(0.02f), "The frame appears unrendered");

                Directory.CreateDirectory(directory);
                File.WriteAllBytes(Path.Combine(directory, $"{stageId}-{phase}.png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
        }

        // The rounds exercise normal progress recording while keeping the active user's save and
        // cloud profile isolated. The startup authentication task itself remains owned by the game.
        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public IsolatedSession()
            {
                var authType = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = authType.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);

                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadLocalSave)
                    PlayerPrefs.SetString(SaveKey, _localSave);
                else
                    PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
