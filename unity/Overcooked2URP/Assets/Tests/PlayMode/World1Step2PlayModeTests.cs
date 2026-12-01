using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 2 PlayMode verification, driven through the real
    /// interaction path (FaceStation + TriggerInteract / TriggerWork):
    /// the tutorial guide walks take -> chop -> plate -> serve and then
    /// completes on the trio salad; story 1-2's pedestrians cross the
    /// kitchen and push the chef; story 1-4's floor belt carries a dropped
    /// ingredient; story 1-6's storm transition swaps the kitchen while
    /// the order queue and the round clock carry over.
    /// Frame waits use Time.captureDeltaTime, so game time advances
    /// deterministically per frame.
    /// </summary>
    public sealed class World1Step2PlayModeTests
    {
        [UnityTest]
        public IEnumerator BistroCrateAndServiceHatchRespondToItemExchange()
        {
            using var session = new IsolatedSession();
            float oldDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                yield return LoadStage("story-1-1");
                var match = _loadedMatch;
                var crate = match.Stations.First(s => s.Spec.kind == StationKind.Crate);
                var hatch = match.Stations.First(s => s.Spec.kind == StationKind.ServingPass);
                var display = crate.transform.Find("CrateDisplay_" + crate.Spec.crateIngredient);
                var ticket = hatch.GetComponentsInChildren<Transform>().Single(t => t.name == "OrderTicket");
                Assert.That(display, Is.Not.Null);
                var hatchRenderer = ticket.parent.GetComponentInChildren<MeshRenderer>();
                var ticketRenderer = ticket.GetComponentInChildren<MeshRenderer>();
                Assert.That(ticketRenderer.sharedMaterial, Is.SameAs(hatchRenderer.sharedMaterial));
                Assert.That(ticketRenderer.sharedMaterial.name, Is.EqualTo("Workshop"));
                var originalPosition = display.localPosition;
                var originalRotation = ticket.localRotation;

                var picker = match.Chefs[0];
                picker.SetExternalControl(true);
                FaceStation(match, picker, crate);
                picker.TriggerInteract();
                Assert.That(picker.HeldData?.ingredientId, Is.EqualTo(crate.Spec.crateIngredient));

                var server = match.Chefs[1];
                server.SetExternalControl(true);
                var plate = KitchenItemData.CreatePlate(false);
                plate.platedTokens.Add("fish:chopped");
                server.SpawnAndHoldExternal(plate);
                FaceStation(match, server, hatch);
                server.TriggerInteract();
                Assert.That(server.HeldData, Is.Null);
                yield return new WaitForSeconds(0.08f);
                Assert.That(display.localPosition.y, Is.GreaterThan(originalPosition.y + 0.01f));
                Assert.That(Quaternion.Angle(ticket.localRotation, originalRotation), Is.GreaterThan(2f));
                yield return new WaitForSeconds(0.36f);
                Assert.That(Vector3.Distance(display.localPosition, originalPosition), Is.LessThan(0.001f));
                Assert.That(Quaternion.Angle(ticket.localRotation, originalRotation), Is.LessThan(0.1f));
            }
            finally
            {
                Time.captureDeltaTime = oldDelta;
            }
        }

        [UnityTest]
        public IEnumerator TutorialGuideWalksTheWholeSequence()
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadStage("tutorial");
                var match = _loadedMatch;
                var guide = match.ActiveRig as ITutorialGuideRig;
                Assert.That(guide, Is.Not.Null, "The tutorial must run under the guide rig.");
                Assert.That(guide.CurrentStepIndex, Is.EqualTo(0));
                Assert.That(match.RecipeEngine.ActiveOrders.All(o => o.recipe.recipeId == "salad_lettuce"),
                    Is.True, "Only the lettuce salad may be ordered during the guided phase.");

                var chef = match.Chefs[0];
                chef.SetExternalControl(true);

                // Step 0 -> 1: take a lettuce from its crate.
                var lettuceCrate = Station(match, "tut_crate_lettuce");
                FaceStation(match, chef, lettuceCrate);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("lettuce"));
                yield return Await(() => guide.CurrentStepIndex == 1, 30, "Taking the lettuce did not advance the guide.");

                // Step 1 -> 2: chop it on a board.
                var board = Station(match, "tut_board_1");
                ChopIngredient(match, chef, board);
                yield return Await(() => guide.CurrentStepIndex == 2, 30, "Chopping the lettuce did not advance the guide.");

                // Step 2 -> 3: plate the chopped lettuce.
                FaceStation(match, chef, board);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.prepState, Is.EqualTo(IngredientPrepState.Chopped));
                var plateCounter = Station(match, "tut_plate_1");
                FaceStation(match, chef, plateCounter);
                chef.TriggerInteract();
                Assert.That(plateCounter.Item?.platedTokens, Does.Contain("lettuce:chopped"));
                yield return Await(() => guide.CurrentStepIndex == 3, 30, "Plating the lettuce did not advance the guide.");

                // Step 3 -> 4: serve it; the full menu (trio included) opens.
                ServeFromCounter(match, chef, plateCounter);
                Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1));
                yield return Await(() => guide.CurrentStepIndex == 4, 30, "The first serve did not open the full menu.");

                // Guarantee a trio ticket is on the board, then cook it for real.
                for (int i = 0; i < 16 && !match.RecipeEngine.ActiveOrders.Any(o => o.recipe.recipeId == "salad_trio"); i++)
                    match.RecipeEngine.SpawnNextOrder();
                Assert.That(match.RecipeEngine.ActiveOrders.Any(o => o.recipe.recipeId == "salad_trio"),
                    Is.True, "No trio salad ticket could be dealt after the menu opened.");

                var trioPlate = Station(match, "tut_plate_2");
                AddChoppedToPlate(match, chef, board, trioPlate, "tut_crate_lettuce");
                AddChoppedToPlate(match, chef, board, trioPlate, "tut_crate_tomato");
                AddChoppedToPlate(match, chef, board, trioPlate, "tut_crate_cucumber");
                Assert.That(trioPlate.Item?.platedTokens, Is.EquivalentTo(
                    new[] { "lettuce:chopped", "tomato:chopped", "cucumber:chopped" }));

                ServeFromCounter(match, chef, trioPlate);
                yield return Await(() => guide.IsComplete, 30, "Serving the trio salad did not complete the tutorial.");
                Assert.That(match.State, Is.EqualTo(KitchenMatchState.Won),
                    "Tutorial completion - not the score - must decide the round.");
                chef.SetExternalControl(false);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        [UnityTest]
        public IEnumerator Story12PedestriansCrossAndPushTheChef()
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadStage("story-1-2");
                var match = _loadedMatch;
                var rig = match.ActiveRig as IStory12PedestrianRig;
                Assert.That(rig, Is.Not.Null, "Story 1-2 must run under the pedestrian rig.");
                Assert.That(rig.Pedestrians, Has.Count.EqualTo(2));

                var walker = rig.Pedestrians[0];
                float startX = walker.transform.position.x;
                for (int i = 0; i < 50; i++) yield return null;
                Assert.That(Mathf.Abs(walker.transform.position.x - startX), Is.GreaterThan(0.5f),
                    "The pedestrian did not cross the kitchen.");

                var chef = match.Chefs[0];
                chef.SetExternalControl(true);
                chef.transform.position = walker.transform.position;
                yield return Await(() => walker.PushCount >= 1, 30, "The pedestrian never pushed the chef.");
                float separation = Vector2.Distance(
                    new Vector2(chef.transform.position.x, chef.transform.position.z),
                    new Vector2(walker.transform.position.x, walker.transform.position.z));
                Assert.That(separation, Is.GreaterThan(0.5f),
                    "The chef was left standing inside the pedestrian.");
                chef.SetExternalControl(false);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        [UnityTest]
        public IEnumerator Story14BeltCarriesFloorItems()
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadStage("story-1-4");
                var match = _loadedMatch;
                var onBelt = match.SpawnFloorItem(
                    KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole),
                    new Vector3(-2.0f, 0f, 1.65f));
                var offBelt = match.SpawnFloorItem(
                    KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole),
                    new Vector3(0f, 0f, -3.40f));
                Assert.That(onBelt, Is.Not.Null);
                Assert.That(offBelt, Is.Not.Null);

                for (int i = 0; i < 50; i++) yield return null;
                Assert.That(onBelt.transform.position.x, Is.GreaterThan(-1.2f),
                    "The north belt (+0.85 m/s) did not carry the dropped fish east.");
                Assert.That(offBelt.transform.position.x, Is.EqualTo(0f).Within(0.01f),
                    "An item off the belt lanes must stay put.");
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        [UnityTest]
        public IEnumerator Story16StormTransitionKeepsQueueAndClock()
        {
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 1.0f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadStage("story-1-6");
                var match = _loadedMatch;
                var rig = match.ActiveRig as IStory16PhaseRig;
                Assert.That(rig, Is.Not.Null, "Story 1-6 must run under the balloon phase rig.");
                Assert.That(rig.PhaseIndex, Is.EqualTo(0));
                Assert.That(match.RecipeEngine.ActiveOrders.All(o => o.recipe.recipeId.StartsWith("salad_")),
                    Is.True, "Phase 1 may only order salads.");

                var phase2Stove = Station(match, "bal2_stove_1");
                Assert.That(Mathf.Abs(phase2Stove.transform.position.x), Is.GreaterThan(50f),
                    "Phase-2 stations must start parked off-stage.");

                // Play up to just before the storm, then deal a fresh salad
                // ticket whose timer cannot expire across the transition.
                int guard = 0;
                while (match.RemainingSeconds > 250f - (rig.TransitionAtSeconds - 6f) && guard++ < 200)
                    yield return null;
                var fresh = match.RecipeEngine.SpawnNextOrder();
                Assert.That(fresh, Is.Not.Null);
                int keptTicketId = fresh.ticketId;
                float clockBefore = match.RemainingSeconds;

                yield return Await(() => rig.TransitionDone, 40, "The storm transition never fired.");
                Assert.That(rig.PhaseIndex, Is.EqualTo(1));
                Assert.That(phase2Stove.transform.position, Is.EqualTo(phase2Stove.Spec.position),
                    "The phase-2 rice pot did not swap into the restaurant.");
                var phase1Board = Station(match, "bal_board_1");
                Assert.That(Mathf.Abs(phase1Board.transform.position.x), Is.GreaterThan(50f),
                    "The balloon stations must be parked after the crash.");
                Assert.That(match.RecipeEngine.ActiveOrders.Any(o => o.ticketId == keptTicketId),
                    Is.True, "The order queue must carry across the transition.");
                Assert.That(match.RemainingSeconds, Is.LessThan(clockBefore),
                    "The round clock must keep running across the transition.");
                Assert.That(match.RemainingSeconds, Is.GreaterThan(clockBefore - 20f),
                    "The round clock must not reset at the transition.");

                for (int i = 0; i < 3; i++)
                {
                    var next = match.RecipeEngine.SpawnNextOrder();
                    Assert.That(next.recipe.recipeId, Does.StartWith("sushi_"),
                        "Phase 2 may only order sushi.");
                }
                var scenery = GameObject.Find("Story16RestaurantScenery");
                Assert.That(scenery, Is.Not.Null, "The restaurant scenery did not appear.");
                Assert.That(scenery.activeInHierarchy, Is.True);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
        }

        // ---- driving helpers (real interaction path) ----

        private static KitchenStation Station(KitchenMatchDirector match, string stationId)
            => match.Stations.First(s => s.Spec.stationId == stationId);

        private static void ChopIngredient(KitchenMatchDirector match, ChefController chef, KitchenStation board)
        {
            // The chef is holding a whole ingredient: place it, then work it.
            FaceStation(match, chef, board);
            chef.TriggerInteract();
            Assert.That(board.Item, Is.Not.Null, "The ingredient was not placed on the board.");
            for (int i = 0; i < 10 && board.Item.prepState != IngredientPrepState.Chopped; i++)
            {
                FaceStation(match, chef, board);
                chef.TriggerWork(0.5f);
            }
            Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Chopped),
                "The ingredient never finished chopping.");
        }

        private static void AddChoppedToPlate(KitchenMatchDirector match, ChefController chef,
            KitchenStation board, KitchenStation plateCounter, string crateId)
        {
            var crate = Station(match, crateId);
            FaceStation(match, chef, crate);
            chef.TriggerInteract();
            Assert.That(chef.HeldData, Is.Not.Null, $"Nothing came out of {crateId}.");
            ChopIngredient(match, chef, board);
            FaceStation(match, chef, board);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.prepState, Is.EqualTo(IngredientPrepState.Chopped));
            FaceStation(match, chef, plateCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData, Is.Null, "The chopped ingredient was not plated.");
        }

        private static void ServeFromCounter(KitchenMatchDirector match, ChefController chef, KitchenStation plateCounter)
        {
            int delivered = match.RecipeEngine.DeliveredCount;
            FaceStation(match, chef, plateCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.HasFoodOnPlate, Is.True, "The chef did not pick up the plated dish.");
            var serving = match.Stations.First(s => s.Spec.kind == StationKind.ServingPass);
            FaceStation(match, chef, serving);
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(delivered + 1),
                "The serving pass rejected the dish.");
            Assert.That(chef.HeldData, Is.Null);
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
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static KitchenMatchDirector _loadedMatch;

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return Await(() => match.State == KitchenMatchState.Playing, 200, "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            _loadedMatch = match;
        }

        // Mirrors the save-isolation helper used by the other PlayMode suites.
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
