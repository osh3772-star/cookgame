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
    /// Final QA step 6 process verification through the real interaction
    /// path: the chef is driven with the same FaceStation + TriggerInteract /
    /// TriggerWork harness as the step 2 PlayMode suite (external control,
    /// verified target station, synchronous interact/work calls) - no direct
    /// DeliverPlate calls stand in for a process. The one exception is the
    /// water-gun test, which uses the director delivery only to produce a
    /// dirty returned plate (the wash itself is all real gun input).
    /// </summary>
    public sealed class BeachProcessPlayModeTests
    {
        [UnityTest]
        public IEnumerator SmoothieRunsBlenderAndCupThroughRealInputs()
        {
            yield return LaunchStage("beach-01");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            Assert.That(recipe.ingredientCounts, Is.Not.Null.And.Not.Empty, "beach-01 opens with a smoothie order.");
            string fruit = recipe.ingredientCounts[0].ingredientId;
            int fruitCount = recipe.ingredientCounts.Sum(line => line.count);
            Assert.That(recipe.ingredientCounts.Length, Is.EqualTo(1), "beach-01 smoothies are single-fruit.");

            var crate = FindCrate(match, fruit);
            var board = FindStation(match, StationKind.ChoppingBoard);
            var blender = FindStation(match, StationKind.Blender);
            var cupCounter = match.Stations.First(s => s.Spec.startsWithCup);
            var serve = FindStation(match, StationKind.ServingPass);

            for (int i = 0; i < fruitCount; i++)
            {
                FaceStation(match, chef, crate);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo(fruit), "Crate hands over the fruit.");
                ChopHeldIngredient(match, chef, board);
                FaceStation(match, chef, board);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.prepState, Is.EqualTo(IngredientPrepState.Chopped));
                FaceStation(match, chef, blender);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.Null, "Chopped fruit went into the blender jug.");
            }

            var jug = blender.Item;
            Assert.That(jug, Is.Not.Null);
            yield return AwaitCondition(() => jug.HasBlendedDrink, 200, "The blender never finished the drink.");
            Assert.That(jug.ingredientId, Is.EqualTo(recipe.recipeId));

            FaceStation(match, chef, cupCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Cup), "Cup counter hands over a cup.");
            FaceStation(match, chef, blender);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.HasDrinkInCup, Is.True, "The cup filled from the jug.");
            Assert.That(jug.HasBlendedDrink, Is.False, "The jug emptied into the cup.");

            FaceStation(match, chef, serve);
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1), "The smoothie was served in its cup.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator KebabThreadsGrillsWithBellowsAndServes()
        {
            yield return LaunchStage("beach-05");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            Assert.That(BeachProcessRules.IsKebabRecipe(recipe), Is.True, "beach-05 opens with a kebab order.");

            var stand = FindStation(match, StationKind.SkewerStand);
            var bbq = FindStation(match, StationKind.Barbecue);
            var board = FindStation(match, StationKind.ChoppingBoard);
            var bellowsCounter = match.Stations.First(s => s.Spec.startsWithBellows);
            var serve = FindStation(match, StationKind.ServingPass);
            var bbqHeat = bbq.GetComponent<BeachBarbecueStation>();
            Assert.That(bbqHeat, Is.Not.Null, "The rig attached the BBQ heat model.");

            // Take a skewer and park it on the grill so ingredients can be
            // threaded onto it station-side while the hands stay free.
            FaceStation(match, chef, stand);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Skewer));
            FaceStation(match, chef, bbq);
            chef.TriggerInteract();
            Assert.That(bbq.Item?.kind, Is.EqualTo(HeldItemKind.Skewer), "Skewer parked on the BBQ.");

            foreach (string token in recipe.requiredTokens)
            {
                string ingredient = token.Split(':')[0];
                var crate = FindCrate(match, ingredient);
                FaceStation(match, chef, crate);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo(ingredient));
                ChopHeldIngredient(match, chef, board);
                FaceStation(match, chef, board);
                chef.TriggerInteract();
                Assert.That(chef.HeldData?.prepState, Is.EqualTo(IngredientPrepState.Chopped));
                FaceStation(match, chef, bbq);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.Null, $"Chopped {ingredient} threaded onto the skewer.");
            }
            Assert.That(BeachProcessRules.IsSkewerRaw(bbq.Item), Is.True);

            // Pump the bellows: heat must climb while the skewer grills.
            FaceStation(match, chef, bellowsCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Bellows));
            FaceStation(match, chef, bbq);
            float heatBefore = bbqHeat.Heat01;
            for (int i = 0; i < 8; i++)
            {
                FaceStation(match, chef, bbq);
                chef.TriggerWork(0.3f);
            }
            Assert.That(bbqHeat.Heat01, Is.GreaterThan(heatBefore + 0.2f), "Bellows pumping raises the BBQ heat.");
            FaceStation(match, chef, bellowsCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData, Is.Null, "Bellows put back on its counter.");

            yield return AwaitCondition(() => BeachProcessRules.IsSkewerCooked(bbq.Item), 500,
                "The skewer never finished grilling.");
            FaceStation(match, chef, bbq);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Skewer));
            FaceStation(match, chef, serve);
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1), "The grilled skewer was served.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator WaterGunWashesAReturnedDirtyPlateAtRange()
        {
            yield return LaunchStage("beach-03");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var plateReturn = FindStation(match, StationKind.PlateReturn);
            var gunCounter = match.Stations.First(s => s.Spec.startsWithWaterGun);
            var serve = FindStation(match, StationKind.ServingPass);

            // Produce a dirty returned plate through the director's own
            // delivery + return pipeline (the wash itself is all real input).
            var firstRecipe = match.RecipeEngine.ActiveOrders[0].recipe;
            match.DeliverPlate(firstRecipe.requiredTokens, serve.transform.position);
            yield return AwaitCondition(() => plateReturn.Item is { isDirty: true }, 200,
                "No dirty plate came back to the return station.");

            FaceStation(match, chef, gunCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.WaterGun), "The counter hands over the water gun.");

            // Face the return station from its neighbour spot and spray: the
            // gun washes at range, no sink trip.
            FaceStation(match, chef, plateReturn);
            for (int i = 0; i < 8 && plateReturn.Item is { isDirty: true }; i++)
            {
                FaceStation(match, chef, plateReturn);
                chef.TriggerWork(0.25f);
            }
            Assert.That(plateReturn.Item, Is.Not.Null);
            Assert.That(plateReturn.Item.isDirty, Is.False, "The water gun washed the plate at range.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        // ---- Driving helpers (step 2 PlayMode harness pattern) ----

        private static KitchenStation FindStation(KitchenMatchDirector match, StationKind kind) =>
            match.Stations.First(s => s.Spec.kind == kind);

        private static KitchenStation FindCrate(KitchenMatchDirector match, string ingredient) =>
            match.Stations.First(s => s.Spec.kind == StationKind.Crate && s.Spec.crateIngredient == ingredient);

        private static void ChopHeldIngredient(KitchenMatchDirector match, ChefController chef, KitchenStation board)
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

        // ---- Stage launch (same world-map path as BeachPlayModeTests) ----

        private IEnumerator LaunchStage(string stageId)
        {
            // The save has to outlive the whole test; a using-scope inside
            // this helper iterator cannot do that, so it is held on the
            // fixture and restored by the TearDown below.
            _saveHolder = new ProcessIsolatedSave(stageId);
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage(stageId);
            Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
            Assert.That(map.IsStageLocked(stageId), Is.False);
            map.TryLaunchStage(stageId);
            yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150,
                "The ready countdown did not start the round.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
        }

        private ProcessIsolatedSave _saveHolder;

        [TearDown]
        public void RestoreSave()
        {
            _saveHolder?.Dispose();
            _saveHolder = null;
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private sealed class ProcessIsolatedSave : IDisposable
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

            internal ProcessIsolatedSave(string stageId)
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
                if (_hadSave)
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
