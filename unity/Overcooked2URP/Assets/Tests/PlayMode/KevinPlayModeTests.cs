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

namespace Overcooked.Tests
{
    public sealed class KevinPlayModeTests
    {
        private const float CookFrame = 0.08f;
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6, 7, 8 };
        private static readonly Func<Vector3, bool> West = position => position.x < 0f;
        private static readonly Func<Vector3, bool> East = position => position.x > 0f;
        private static readonly Func<Vector3, bool> South = position => position.z < 0f;
        private static readonly Func<Vector3, bool> North = position => position.z > 0f;
        private static readonly Func<Vector3, bool> Anywhere = _ => true;

        [UnityTest]
        public IEnumerator PlaysACompleteRoundFromAnUnlockedBeacon([ValueSource(nameof(StageNumbers))] int number)
        {
            string stageId = $"kevin-{number}";
            using var isolatedSave = new IsolatedSave(stageId);
            float priorCaptureDelta = Time.captureDeltaTime;
            float priorMaximumDelta = Time.maximumDeltaTime;
            float priorTimeScale = Time.timeScale;
            Time.timeScale = 1f;
            Time.captureDeltaTime = CookFrame;

            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
                Assert.That(map.IsStageLocked(stageId), Is.False);
                map.TryLaunchStage(stageId);
                yield return WaitForScene("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return WaitFor(() => match.State == KitchenMatchState.Playing, 100,
                    "The ready countdown did not start the round.");
                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(match.Course.theme, Is.EqualTo(KitchenTheme.Kevin));
                Assert.That(match.ActiveRig, Is.TypeOf<KevinKitchenRig>());
                Assert.That(match.Chefs, Has.Count.EqualTo(2));
                Assert.That(match.RemainingSeconds, Is.EqualTo(match.Course.roundDurationSeconds).Within(0.25f));
                var spawnPoints = match.Chefs.Select(chef => chef.transform.position).ToArray();
                foreach (var chef in match.Chefs)
                {
                    Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True, $"Chef {chef.ChefIndex} spawn");
                    chef.SetExternalControl(true);
                }

                for (int i = 0; i < 5; i++) yield return null;
                Capture(stageId, "start");
                yield return CookAndDeliver(match, number);
                RestoreSpawnPoints(match, spawnPoints);
                yield return CheckGimmick(match, number);
                RestoreSpawnPoints(match, spawnPoints);

                Time.maximumDeltaTime = 1.1f;
                Time.captureDeltaTime = 1f;
                int maxFrames = Mathf.CeilToInt(match.RemainingSeconds) + 60;
                yield return WaitFor(() => match.State is KitchenMatchState.Won or KitchenMatchState.Lost,
                    maxFrames, "The Kevin round never reached its timer result.");
                Assert.That(match.RemainingSeconds, Is.Zero);
                Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1));
                Assert.That(match.RecipeEngine.ExpiredCount, Is.GreaterThan(0));
                Capture(stageId, "result");
                TestContext.Progress.WriteLine($"{stageId}: {match.RecipeEngine.DeliveredCount} delivery, "
                    + $"{match.RecipeEngine.ExpiredCount} expired orders, {match.State}.");

                Time.captureDeltaTime = CookFrame;
                match.ReturnToWorldMap();
                yield return WaitForScene("WorldMapScene");
                Assert.That(Oc2GameSession.LastWorldMapStageId, Is.EqualTo(stageId));
            }
            finally
            {
                Time.captureDeltaTime = priorCaptureDelta;
                Time.maximumDeltaTime = priorMaximumDelta;
                Time.timeScale = priorTimeScale;
            }
        }

        private static IEnumerator CookAndDeliver(KitchenMatchDirector match, int number)
        {
            var work = new KitchenWork(match, number);
            var menu = match.Course.recipes;
            string preferredToken = number switch
            {
                1 => "dumpling_beef:steamed",
                2 => "dumpling_shrimp:steamed",
                3 => "fish:steamed",
                _ => null
            };
            var recipe = menu.FirstOrDefault(item => preferredToken != null && item.requiredTokens.Contains(preferredToken));
            recipe ??= match.RecipeEngine.ActiveOrders.Select(order => order.recipe)
                .FirstOrDefault(item => item.requiredTokens.Any(token => token.StartsWith("dumpling_", StringComparison.Ordinal)))
                ?? match.RecipeEngine.ActiveOrders[0].recipe;
            for (int i = 0; i < menu.Sum(item => Math.Max(1, item.orderWeight)) + 3
                && !match.RecipeEngine.ActiveOrders.Any(order => order.recipe == recipe); i++)
            {
                match.RecipeEngine.SpawnNextOrder();
            }
            Assert.That(match.RecipeEngine.ActiveOrders.Any(order => order.recipe == recipe), Is.True);
            Assert.That(recipe.requiredTokens, Has.Length.EqualTo(1));
            string ingredient = recipe.requiredTokens[0].Split(':')[0];
            bool dumpling = ingredient.StartsWith("dumpling_", StringComparison.Ordinal);
            string filling = dumpling ? ingredient.Substring("dumpling_".Length) : ingredient;
            if (preferredToken != null) Assert.That(recipe.requiredTokens, Does.Contain(preferredToken));

            if (number == 1)
            {
                // Move one of the starting plates from the handoff counter to an east-side work surface.
                work.Pick(work.Finisher, work.Pass, work.FinisherSide);
                Assert.That(work.Finisher.HeldData?.IsEmptyPlate, Is.True);
                work.Put(work.Finisher, work.Find("east_work"), work.FinisherSide);
            }

            ChefController chopChef = number == 7 ? work.Finisher : work.Prep;
            var chopSide = number == 7 ? work.FinisherSide : work.PrepSide;
            work.GetIngredient(chopChef, filling, chopSide);
            var board = work.Find(StationKind.ChoppingBoard, chopSide);
            work.Put(chopChef, board, chopSide);
            chopChef.TriggerWork(0.6f);
            Assert.That(board.Item?.prepState, Is.EqualTo(IngredientPrepState.Whole));
            chopChef.TriggerWork(0.9f);
            Assert.That(board.Item?.prepState, Is.EqualTo(IngredientPrepState.Chopped));
            work.Pick(chopChef, board, chopSide);

            if (dumpling)
            {
                if (number == 7)
                    work.Handoff(work.Finisher, work.FinisherSide, work.Prep, work.PrepSide);
                var mixer = work.Find(StationKind.Mixer, work.PrepSide);
                work.Put(work.Prep, mixer, work.PrepSide);
                Assert.That(mixer.Item.contentTokens, Does.Contain($"{filling}:chopped"));
                if (number == 7)
                {
                    work.GetIngredient(work.Finisher, "flour", work.FinisherSide);
                    work.Handoff(work.Finisher, work.FinisherSide, work.Prep, work.PrepSide);
                }
                else work.GetIngredient(work.Prep, "flour", work.PrepSide);
                work.Put(work.Prep, mixer, work.PrepSide);
                float mixStart = match.RemainingSeconds;
                yield return WaitFor(() => mixer.Item?.HasMixedDough == true, 80, "The loaded mixer did not make dough.");
                float mixSeconds = mixStart - match.RemainingSeconds;
                Assert.That(mixSeconds, Is.EqualTo(4.5f).Within(0.2f));
                work.Pick(work.Prep, mixer, work.PrepSide);
                Assert.That(work.Prep.HeldData?.CanonicalToken(), Is.EqualTo($"{ingredient}:mixed"));
                if (number is 1 or 7)
                    work.Handoff(work.Prep, work.PrepSide, work.Finisher, work.FinisherSide);
                TestContext.Progress.WriteLine($"{match.Course.stageId}: mixer {mixSeconds:F2}s.");
            }
            else if (number == 1)
            {
                work.Handoff(work.Prep, work.PrepSide, work.Finisher, work.FinisherSide);
            }

            if (number == 3)
            {
                WalkTo(work.Finisher, new Vector3(3.86f, 0f, -1.45f));
                WalkTo(work.Finisher, new Vector3(-3.8f, 0f, -1.45f));
                WalkTo(work.Finisher, new Vector3(-3.8f, 1.3f, 1.22f));
                Assert.That(work.Finisher.transform.position.y, Is.EqualTo(1.3f).Within(0.08f));
                Assert.That(work.Finisher.HeldData?.CanonicalToken(), Is.EqualTo("fish:chopped"));
            }

            var steamer = work.Find(StationKind.Steamer, work.FinisherSide);
            work.Put(work.Finisher, steamer, work.FinisherSide);
            Assert.That(steamer.Item?.ingredientId, Is.EqualTo(ingredient));
            Assert.That(steamer.Item?.prepState,
                Is.EqualTo(dumpling ? IngredientPrepState.Mixed : IngredientPrepState.Chopped));
            float steamStart = match.RemainingSeconds;
            yield return WaitFor(() => steamer.Item?.prepState == IngredientPrepState.Steamed, 85,
                "The loaded basket did not steam.");
            float steamSeconds = steamStart - match.RemainingSeconds;
            Assert.That(steamSeconds, Is.EqualTo(5f).Within(0.2f));
            TestContext.Progress.WriteLine($"{match.Course.stageId}: steamer {steamSeconds:F2}s.");

            var cleanPlate = number == 1 ? work.Find("east_work")
                : match.Stations.First(station => station.Item?.IsEmptyPlate == true && work.FinisherSide(station.transform.position));
            work.Pick(work.Finisher, cleanPlate, work.FinisherSide);
            Assert.That(work.Finisher.HeldData?.IsEmptyPlate, Is.True);
            work.Face(work.Finisher, steamer, work.FinisherSide);
            work.Finisher.TriggerInteract();
            var plated = work.Finisher.HeldData;
            Assert.That(plated.platedTokens, Is.EqualTo(recipe.requiredTokens));
            Assert.That(steamer.Item?.IsEmptySteamerBasket, Is.True);
            var serving = work.Find(StationKind.ServingPass, work.FinisherSide);
            work.Put(work.Finisher, serving, work.FinisherSide);
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1));
            Assert.That(match.RecipeEngine.Score, Is.GreaterThan(0));
            if (number is 1 or 7)
            {
                var plateReturn = work.Find(StationKind.PlateReturn, work.PrepSide);
                yield return WaitFor(() => plateReturn.Item?.isDirty == true, 60, "A dirty plate did not return from the serving window.");
                work.Pick(work.Prep, plateReturn, work.PrepSide);
                var sink = work.Find(StationKind.Sink, work.PrepSide);
                work.Put(work.Prep, sink, work.PrepSide);
                work.Prep.TriggerWork(1.4f);
                Assert.That(sink.Item?.IsEmptyPlate, Is.True);
                work.Pick(work.Prep, sink, work.PrepSide);
                work.Handoff(work.Prep, work.PrepSide, work.Finisher, work.FinisherSide);
                work.Put(work.Finisher, cleanPlate, work.FinisherSide);
            }
        }

        private static IEnumerator CheckGimmick(KitchenMatchDirector match, int number)
        {
            var rig = (KevinKitchenRig)match.ActiveRig;
            switch (number)
            {
                case 1:
                    AssertDividerStopsChef(match.Chefs.Single(chef => West(chef.transform.position)),
                        new Vector3(-1.2f, 0f, 0.6f), new Vector3(1.2f, 0f, 0.6f), West);
                    yield return CheckKevin1ThrowAcross(match);
                    break;
                case 2:
                    yield return WaitFor(() => rig.IslandRotationCount >= 1, 500,
                        "The market islands never rotated.");
                    break;
                case 3:
                    yield return CheckLift(match, rig);
                    break;
                case 4:
                    yield return WaitFor(() => rig.HearthFlamesActive, 235, "The hearth did not ignite during its cycle.");
                    Assert.That(match.IsPositionWalkable(Vector3.zero), Is.False);
                    Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, 3f)), Is.True);
                    Assert.That(rig.SpreadCellsBurning, Is.GreaterThanOrEqualTo(6),
                        "The hearth fire did not spread to the floor cells.");
                    Assert.That(match.IsPositionWalkable(new Vector3(1.05f, 0f, 0f)), Is.False,
                        "A burning spread cell stayed walkable.");
                    Capture(match.Course.stageId, "hearth");
                    yield return WaitFor(() => !rig.HearthFlamesActive, 85, "The hearth fire never subsided.");
                    Assert.That(match.IsPositionWalkable(Vector3.zero), Is.True);
                    Assert.That(rig.SpreadCellsBurning, Is.Zero);
                    break;
                case 5:
                    CheckCrossing(match);
                    yield return WaitFor(() => rig.GustCount >= 1, 400, "No wind gust crossed the avenue.");
                    break;
                case 6:
                    CheckMaze(match.Chefs[0]);
                    CheckBeltDrift(match);
                    break;
                case 7:
                    AssertDividerStopsChef(match.Chefs.Single(chef => South(chef.transform.position)),
                        new Vector3(0.5f, 0f, -1.4f), new Vector3(0.5f, 0f, 1.4f), South);
                    yield return WaitFor(() => rig.EquipmentSwapCount >= 1, 900,
                        "The mixers and steamers never swapped rooms.");
                    break;
                case 8:
                    CheckBelts(match, rig);
                    Capture(match.Course.stageId, "belt");
                    break;
            }
        }

        // 2026-11-29 playtest fix: kevin-1 partners must be able to throw an
        // ingredient straight across the center line (the walking divider
        // above still applies, and the round flow already proved the pass
        // counter handoff still works).
        private static IEnumerator CheckKevin1ThrowAcross(KitchenMatchDirector match)
        {
            var west = match.Chefs.Single(chef => West(chef.transform.position));
            var east = match.Chefs.Single(chef => East(chef.transform.position));
            Assert.That(west.HeldData, Is.Null, "West chef must start the throw check empty-handed.");
            Assert.That(east.HeldData, Is.Null, "East chef must start the throw check empty-handed.");

            west.transform.position = new Vector3(-1.0f, 0f, 0.6f);
            east.transform.position = new Vector3(1.0f, 0f, 0.6f);
            west.StepMoveToward(west.transform.position, 0f);
            east.StepMoveToward(east.transform.position, 0f);
            var cargo = KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole);
            west.CatchThrownData(cargo);
            Assert.That(west.HeldData, Is.SameAs(cargo));

            var thrown = west.TriggerThrow(east.transform.position);
            Assert.That(thrown, Is.Not.Null, "The kevin-1 center-line throw was still blocked.");
            yield return WaitFor(() => thrown.IsResolved, 60, "The cross-divider throw never landed.");
            Assert.That(east.HeldData, Is.SameAs(cargo),
                "The east partner did not catch the ingredient thrown across the divider.");
            Assert.That(west.HeldData, Is.Null);
        }

        private static void AssertDividerStopsChef(ChefController chef, Vector3 from, Vector3 to,
            Func<Vector3, bool> legalSide)
        {
            chef.transform.position = from;
            StepMovement(chef, to, 24);
            Assert.That(legalSide(chef.transform.position), Is.True, "The chef crossed the kitchen divider on foot.");
        }

        private static IEnumerator CheckLift(KitchenMatchDirector match, KevinKitchenRig rig)
        {
            var rider = match.Chefs[0];
            var stairStart = new Vector3(-3.8f, 0f, -0.95f);
            var stairEnd = new Vector3(-3.8f, 1.3f, 0.95f);
            Assert.That(rig.HeightAt(stairStart), Is.EqualTo(0f).Within(0.1f));
            Assert.That(rig.HeightAt(stairEnd), Is.EqualTo(1.3f).Within(0.1f));

            yield return WaitFor(() => rig.LiftHeight < 0.06f, 300, "The lift never docked on the lower deck.");
            rider.transform.position = new Vector3(0.6f, rig.LiftHeight, -1.15f);
            WalkTo(rider, new Vector3(0.6f, rig.LiftHeight, 0f));
            Assert.That(match.IsPositionWalkable(rider.transform.position), Is.True);
            yield return WaitFor(() => rig.LiftHeight > 1.28f, 300, "The lift never reached the upper deck.");
            Assert.That(rider.transform.position.y, Is.EqualTo(rig.LiftHeight).Within(0.1f), "The lift left its rider behind.");
            WalkTo(rider, new Vector3(0.6f, 1.3f, 1.26f));
            Capture(match.Course.stageId, "lift");
        }

        private static void CheckCrossing(KitchenMatchDirector match)
        {
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, 2f)), Is.False);
            Assert.That(match.IsPositionWalkable(new Vector3(0f, 0f, -0.65f)), Is.True);
            var chef = match.Chefs[0];
            chef.transform.position = new Vector3(-2f, 0f, -0.65f);
            StepMovement(chef, new Vector3(2.1f, 0f, -0.65f), 30);
            Assert.That(chef.transform.position.x, Is.GreaterThan(1.6f), "The chef could not walk through the crossing.");
        }

        private static void CheckMaze(ChefController chef)
        {
            chef.transform.position = new Vector3(-2.55f, 0f, 1.34f);
            StepMovement(chef, new Vector3(-0.64f, 0f, 1.34f), 24, CookFrame);
            Assert.That(chef.transform.position.x, Is.LessThan(-1.62f));
            WalkTo(chef, new Vector3(-2.55f, 0f, -2.56f));
            WalkTo(chef, new Vector3(0.18f, 0f, -2.56f));
            WalkTo(chef, new Vector3(0.18f, 0f, 2.12f));
            WalkTo(chef, new Vector3(2.65f, 0f, 2.12f));
        }

        private static void CheckBeltDrift(KitchenMatchDirector match)
        {
            var chef = match.Chefs[1];
            chef.transform.position = new Vector3(-2f, 0f, -2.56f);
            for (int i = 0; i < 20; i++) chef.StepConveyorTick(CookFrame);
            Assert.That(chef.transform.position.x, Is.GreaterThan(-1.2f),
                "The floor belt did not carry the chef east.");
        }

        private static readonly string[] BeltStationIds =
        {
            "belt_w1", "belt_w2", "belt_w3", "belt_s1", "belt_s2", "belt_junction",
            "belt_e1", "belt_e2", "belt_e3", "belt_n1", "belt_n2"
        };

        private static void CheckBelts(KitchenMatchDirector match, KevinKitchenRig rig)
        {
            var work = new KitchenWork(match, 8);
            // Auto supply may have stocked the belt during the cook flow; clear
            // every belt cell and run one tick so the distributor re-homes.
            foreach (string id in BeltStationIds) work.Find(id).SetItemData(null);
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            var west = work.Find("belt_w1");
            var south = work.Find("belt_s1");
            var junction = work.Find("belt_junction");
            var cargoWest = KitchenItemData.CreateIngredient("carrot", IngredientPrepState.Whole);
            var cargoSouth = KitchenItemData.CreateIngredient("beef", IngredientPrepState.Whole);
            west.SetItemData(cargoWest);
            south.SetItemData(cargoSouth);
            int hops = rig.BeltMoveCount;
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(junction.Item, Is.SameAs(cargoWest));
            Assert.That(south.Item, Is.SameAs(cargoSouth));
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(work.Find("belt_e1").Item, Is.SameAs(cargoWest));
            Assert.That(junction.Item, Is.SameAs(cargoSouth));
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(work.Find("belt_n1").Item, Is.SameAs(cargoSouth));
            Assert.That(rig.BeltMoveCount - hops, Is.GreaterThanOrEqualTo(5));

            var east1 = work.Find("belt_e1");
            var east2 = work.Find("belt_e2");
            var east3 = work.Find("belt_e3");
            var queued = KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole);
            var blocking = KitchenItemData.CreateIngredient("shrimp", IngredientPrepState.Whole);
            east1.SetItemData(queued);
            east3.SetItemData(blocking);
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(east3.Item, Is.SameAs(blocking));
            Assert.That(east2.Item, Is.SameAs(cargoWest));
            Assert.That(east1.Item, Is.SameAs(queued));

            // Step 5-B: the distributor re-homes on an empty belt, items that
            // ride to a belt end are discarded, and the inputs restock.
            foreach (string id in BeltStationIds) work.Find(id).SetItemData(null);
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            var probe = KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole);
            work.Find("belt_w1").SetItemData(probe);
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(junction.Item, Is.SameAs(probe));
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(east1.Item, Is.SameAs(probe), "The distributor did not re-home to the east exit.");
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(east2.Item, Is.SameAs(probe));
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(east3.Item, Is.SameAs(probe));
            rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
            Assert.That(east3.Item, Is.Null, "The belt end did not discard the delivered item.");
            Assert.That(rig.BeltDisposedCount, Is.GreaterThanOrEqualTo(1));
            int supplyBefore = rig.BeltSupplyCount;
            bool supplied = false;
            for (int i = 0; i < 20 && !supplied; i++)
            {
                rig.Step(KevinKitchenRig.BeltTickSeconds, match.Chefs);
                supplied = rig.BeltSupplyCount > supplyBefore
                    || work.Find("belt_w3").Item != null || work.Find("belt_s2").Item != null;
            }
            Assert.That(supplied, Is.True, "Auto supply never stocked the belt.");
        }

        private static void StepMovement(ChefController chef, Vector3 destination, int steps, float dt = 0.04f)
        {
            for (int i = 0; i < steps; i++) chef.StepMoveToward(destination, dt);
        }

        private static void WalkTo(ChefController chef, Vector3 destination)
        {
            for (int step = 0; step < 110 && Vector3.Distance(chef.transform.position, destination) > 0.13f; step++)
                chef.StepMoveToward(destination, 0.025f);
            Assert.That(Vector3.Distance(chef.transform.position, destination), Is.LessThan(0.17f),
                $"Chef could not reach {destination} from {chef.transform.position}.");
        }

        private static void RestoreSpawnPoints(KitchenMatchDirector match, Vector3[] spawnPoints)
        {
            for (int i = 0; i < match.Chefs.Count; i++)
            {
                match.Chefs[i].transform.position = spawnPoints[i];
                match.Chefs[i].StepMoveToward(spawnPoints[i], 0f);
            }
        }

        private static IEnumerator WaitFor(Func<bool> condition, int frames, string message)
        {
            while (!condition() && frames-- > 0) yield return null;
            Assert.That(condition(), Is.True, message);
        }

        private static IEnumerator WaitForScene(string sceneName)
        {
            // The map fade uses real time, while the round uses captured simulation time.
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName));
        }

        private static void Capture(string stageId, string label)
        {
            string directory = Environment.GetEnvironmentVariable("OC2_KEVIN_QA_ARTIFACTS");
            if (string.IsNullOrEmpty(directory)) return;
            var camera = Camera.main;
            Assert.That(camera, Is.Not.Null);
            Directory.CreateDirectory(directory);
            const int width = 1280;
            const int height = 720;
            var target = RenderTexture.GetTemporary(width, height, 24);
            var prior = RenderTexture.active;
            var priorTarget = camera.targetTexture;
            var texture = new Texture2D(width, height, TextureFormat.RGB24, false);
            try
            {
                camera.targetTexture = target;
                Canvas.ForceUpdateCanvases();
                var request = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True);
                RenderPipeline.SubmitRenderRequest(camera, request);
                RenderTexture.active = target;
                texture.ReadPixels(new Rect(0, 0, width, height), 0, 0);
                texture.Apply();
                File.WriteAllBytes(Path.Combine(directory, $"{stageId}-{label}.png"), texture.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = priorTarget;
                RenderTexture.active = prior;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(texture);
            }
        }

        private sealed class KitchenWork
        {
            private readonly KitchenMatchDirector _match;
            private readonly int _number;
            internal readonly ChefController Prep;
            internal readonly ChefController Finisher;
            internal readonly Func<Vector3, bool> PrepSide;
            internal readonly Func<Vector3, bool> FinisherSide;
            internal readonly KitchenStation Pass;

            internal KitchenWork(KitchenMatchDirector match, int number)
            {
                _match = match;
                _number = number;
                PrepSide = number == 1 ? West : number == 7 ? South : Anywhere;
                FinisherSide = number == 1 ? East : number == 7 ? North : Anywhere;
                Prep = match.Chefs.First(chef => PrepSide(chef.transform.position));
                Finisher = match.Chefs.First(chef => FinisherSide(chef.transform.position));
                Pass = number == 1 ? Find("pass_plate_1") : number == 7 ? Find("pass_window") : null;
            }

            internal KitchenStation Find(string id) => _match.Stations.Single(station => station.Spec.stationId == id);

            internal KitchenStation Find(StationKind kind, Func<Vector3, bool> side)
                => _match.Stations.First(station => station.Spec.kind == kind && side(station.transform.position));

            internal void GetIngredient(ChefController chef, string ingredient, Func<Vector3, bool> side)
            {
                var crate = _match.Stations.First(station => station.Spec.kind == StationKind.Crate
                    && station.Spec.crateIngredient == ingredient && side(station.transform.position));
                Pick(chef, crate, side);
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo(ingredient));
            }

            internal void Pick(ChefController chef, KitchenStation station, Func<Vector3, bool> side)
            {
                Assert.That(chef.HeldData, Is.Null);
                Face(chef, station, side);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.Not.Null, $"Could not take item at {station.Spec.stationId}.");
            }

            internal void Put(ChefController chef, KitchenStation station, Func<Vector3, bool> side)
            {
                Assert.That(chef.HeldData, Is.Not.Null);
                Face(chef, station, side);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.Null, $"Could not place item at {station.Spec.stationId}.");
            }

            internal void Handoff(ChefController from, Func<Vector3, bool> fromSide,
                ChefController to, Func<Vector3, bool> toSide)
            {
                var cargo = from.HeldData;
                // kevin-7 keeps its z-divider throw block, so a handoff there
                // must go through the pass window. kevin-1 throws across the
                // center line are legal since the 2026-11-29 playtest fix
                // (verified in CheckKevin1ThrowAcross), so no block is
                // asserted for it here; the pass counter route below is the
                // behavior under test for both stages.
                if (cargo.kind == HeldItemKind.Ingredient && _number == 7)
                {
                    Face(from, Pass, fromSide);
                    Vector3 acrossDivider = Pass.transform.position * 2f - from.transform.position;
                    Assert.That(from.TriggerThrow(acrossDivider), Is.Null, "A throw bypassed the handoff counter.");
                    Assert.That(from.HeldData, Is.SameAs(cargo));
                }
                Put(from, Pass, fromSide);
                Assert.That(Pass.Item, Is.SameAs(cargo));
                Pick(to, Pass, toSide);
                Assert.That(to.HeldData, Is.SameAs(cargo));
            }

            internal void Face(ChefController chef, KitchenStation station, Func<Vector3, bool> side)
            {
                // Position the fixture for interaction; divider, crossing and lift motion have separate checks.
                Vector3 center = station.transform.position;
                foreach (float radius in new[] { 1.02f, 0.86f, 1.18f, 0.72f })
                {
                    for (int direction = 0; direction < 16; direction++)
                    {
                        Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                        Vector3 approach = center + outward * radius;
                        if (!side(approach) || !_match.IsPositionWalkable(approach)) continue;
                        chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                        chef.StepMoveToward(approach, 0f);
                        if (chef.TargetStation == station && side(chef.transform.position)) return;
                    }
                }
                Assert.Fail($"No reachable interaction position was found for {station.Spec.stationId} at {center}.");
            }
        }

        private sealed class IsolatedSave : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            internal IsolatedSave(string stageId)
            {
                var auth = AppDomain.CurrentDomain.GetAssemblies().Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = auth.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);

                var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
                int index = Array.FindIndex(stages, stage => stage.id == stageId);
                Assert.That(index, Is.GreaterThan(0), $"Missing {stageId} map stage.");
                var save = new Oc2SavePayload { partnerAiEnabled = false };
                save.records.Add(new StageRecord { stageId = stages[index - 1].id, bestStars = 1 });
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, save);
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadSave) PlayerPrefs.SetString(SaveKey, _localSave);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
