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
    /// Work-input gate regression: chopping (and sink washing, which shares
    /// the same StepWork path) may only progress while a human player holds
    /// the work input. The web legacy routes every chef's work through the
    /// WorkHoldInputMux (held input or nothing); no chef may advance work
    /// just by standing in front of a station.
    /// </summary>
    public sealed class WorkInputGatePlayModeTests
    {
        private const float Frame = 0.05f;

        [UnityTest]
        public IEnumerator ChoppingDoesNotProgressWithoutWorkInput()
        {
            const string stageId = "story-1-1";
            using var isolatedSave = new IsolatedSave(stageId);
            float priorCaptureDelta = Time.captureDeltaTime;
            float priorMaximumDelta = Time.maximumDeltaTime;
            Time.captureDeltaTime = Frame;

            try
            {
                // Shipping default is partner AI on; the gate must hold anyway.
                Oc2GameSession.PartnerAiEnabled = true;

                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
                map.TryLaunchStage(stageId);
                yield return WaitForScene("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return WaitFor(() => match.State == KitchenMatchState.Playing, 3000,
                    "The ready countdown did not start the round.");
                Assert.That(match.Chefs, Has.Count.EqualTo(2));

                var active = match.Chefs[match.ActiveChefIndex];
                var partner = match.Chefs[(match.ActiveChefIndex + 1) % match.Chefs.Count];
                var board = match.Stations.First(station => station.Spec.kind == StationKind.ChoppingBoard);
                var crate = match.Stations.First(station => station.Spec.kind == StationKind.Crate
                    && station.Spec.crateIngredient == "fish");

                // Setup: the active chef, externally driven, fetches a fish
                // and places it on the board, then steps away.
                foreach (var chef in match.Chefs) chef.SetExternalControl(true);
                Face(match, active, crate);
                active.TriggerInteract();
                Assert.That(active.HeldData?.ingredientId, Is.EqualTo("fish"));
                Face(match, active, board);
                active.TriggerInteract();
                Assert.That(board.Item, Is.Not.Null, "Setup failed: no item on the board.");
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));
                Assert.That(board.Item.progress01, Is.EqualTo(0f));
                Park(match, active);

                // Scenario A: the active (human-controlled) chef stands at
                // the board with no work input. Nothing may progress.
                partner.SetExternalControl(true);
                Park(match, partner);
                active.SetExternalControl(false);
                Face(match, active, board);
                yield return WaitFrames(90);
                TestContext.Progress.WriteLine(
                    $"[gate] active idle at board: progress={board.Item.progress01:F3}, " +
                    $"state={board.Item.prepState}, activeIsChopping={active.IsChopping}");
                Assert.That(board.Item.progress01, Is.EqualTo(0f),
                    "The active chef advanced chopping without work input.");
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));
                Assert.That(active.IsChopping, Is.False);

                // Scenario B: the partner AI is live at the far corner.
                // The phantom-chop gate from the 2026-11-30 report is that
                // work never progresses remotely: the partner must
                // physically walk to the board first. (The assist used to
                // be capped at a 4.2m radius; the 2026-12-01 fix removed
                // the cap because it left half the boards of story-1-1
                // permanently unserved, so range is no longer the gate.)
                // 30 frames at the fixed 0.05s step is 1.5 game-seconds:
                // from the far corner the partner can cover at most ~4.4m
                // of the ~8.2m to the work spot, so it cannot have arrived
                // yet — but it must be visibly en route, or the zero
                // progress below proves nothing.
                active.SetExternalControl(true);
                Park(match, active);
                partner.SetExternalControl(false);
                ParkFar(match, partner, board);
                Vector3 partnerStart = partner.transform.position;
                yield return WaitFrames(30);
                float partnerTravel = Vector3.Distance(
                    new Vector3(partner.transform.position.x, 0f, partner.transform.position.z),
                    new Vector3(partnerStart.x, 0f, partnerStart.z));
                TestContext.Progress.WriteLine(
                    $"[gate] partner live, en route from far corner: progress={board.Item.progress01:F3}, " +
                    $"state={board.Item.prepState}, partnerTravel={partnerTravel:F2}, partnerIsChopping={partner.IsChopping}");
                Assert.That(partnerTravel, Is.GreaterThan(0.3f),
                    "The live partner AI did not set out for the board at all.");
                Assert.That(board.Item.progress01, Is.EqualTo(0f),
                    "Chopping advanced before any chef reached the board (phantom chop).");
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));

                // Scenario C: explicit work input still chops normally.
                partner.SetExternalControl(true);
                Park(match, partner);
                active.SetExternalControl(false);
                Face(match, active, board);
                active.TriggerWork(0.6f);
                Assert.That(board.Item.progress01, Is.GreaterThan(0f),
                    "Work input no longer advances chopping.");
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));
                active.TriggerWork(0.9f);
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Chopped),
                    "Work input no longer completes a chop.");

                // Scenario D: the restored partner assist. A fresh fish is
                // placed and the partner, released at the board, works it
                // on its own - the pre-2026-11-29 assist behavior.
                active.SetExternalControl(true);
                Face(match, active, board);
                active.TriggerInteract(); // pick the chopped fish back up
                active.ApplyOnlineHeldItem(KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole));
                Face(match, active, board);
                active.TriggerInteract(); // place the fresh fish
                Assert.That(board.Item?.prepState, Is.EqualTo(IngredientPrepState.Whole),
                    "Setup failed: no fresh whole fish on the board for the assist check.");
                Park(match, active);
                partner.SetExternalControl(false);
                Face(match, partner, board);
                yield return WaitFrames(90);
                TestContext.Progress.WriteLine(
                    $"[gate] partner assist at board: progress={board.Item.progress01:F3}, " +
                    $"state={board.Item.prepState}, partnerIsChopping={partner.IsChopping}");
                Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Chopped),
                    "The restored partner assist did not work the board.");
            }
            finally
            {
                Time.captureDeltaTime = priorCaptureDelta;
                Time.maximumDeltaTime = priorMaximumDelta;
            }
        }

        [UnityTest]
        public IEnumerator CookwareAndToolsCannotBePlacedOnChoppingBoard()
        {
            const string stageId = "story-1-1";
            using var isolatedSave = new IsolatedSave(stageId);
            float priorCaptureDelta = Time.captureDeltaTime;
            float priorMaximumDelta = Time.maximumDeltaTime;
            Time.captureDeltaTime = Frame;

            try
            {
                Oc2GameSession.PartnerAiEnabled = true;

                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                map.TryLaunchStage(stageId);
                yield return WaitForScene("KitchenStageScene");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return WaitFor(() => match.State == KitchenMatchState.Playing, 3000,
                    "The ready countdown did not start the round.");

                var chef = match.Chefs[match.ActiveChefIndex];
                foreach (var c in match.Chefs) c.SetExternalControl(true);
                var board = match.Stations.First(station => station.Spec.kind == StationKind.ChoppingBoard);
                Assert.That(board.Item, Is.Null, "Setup: the board should start empty.");
                var counter = match.Stations.First(station => station.Spec.kind == StationKind.Counter && station.Item == null);

                // A pot is cookware, not a chopping ingredient: rejected.
                chef.ApplyOnlineHeldItem(KitchenItemData.CreatePot());
                Face(match, chef, board);
                chef.TriggerInteract();
                Assert.That(board.Item, Is.Null, "A pot was placed on the chopping board.");
                Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Pot), "The rejected pot should stay in hand.");

                // A plate is not a chopping ingredient either: rejected.
                chef.ApplyOnlineHeldItem(KitchenItemData.CreatePlate(false));
                Face(match, chef, board);
                chef.TriggerInteract();
                Assert.That(board.Item, Is.Null, "A plate was placed on the chopping board.");
                Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Plate));

                // A raw ingredient is the board's one job: accepted.
                chef.ApplyOnlineHeldItem(KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole));
                Face(match, chef, board);
                chef.TriggerInteract();
                Assert.That(board.Item?.ingredientId, Is.EqualTo("fish"), "A raw ingredient no longer lands on the board.");

                // Cookware still belongs on a plain counter: accepted there.
                Face(match, chef, board);
                chef.TriggerInteract(); // pick the fish back up
                chef.ApplyOnlineHeldItem(KitchenItemData.CreatePot());
                Face(match, chef, counter);
                chef.TriggerInteract();
                Assert.That(counter.Item?.kind, Is.EqualTo(HeldItemKind.Pot), "A pot no longer rests on a counter.");
            }
            finally
            {
                Time.captureDeltaTime = priorCaptureDelta;
                Time.maximumDeltaTime = priorMaximumDelta;
            }
        }

        private static IEnumerator WaitFrames(int frames)
        {
            for (int i = 0; i < frames; i++) yield return null;
        }

        private static IEnumerator WaitForScene(string sceneName)
        {
            // Realtime deadline, not a frame count: with a warm Library the
            // editor ticks frames far faster than the async scene load
            // progresses, and a 600-frame budget expires before activation
            // (the same pattern BeachProcessPlayModeTests uses).
            double deadline = Time.realtimeSinceStartupAsDouble + 30d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName),
                $"Scene {sceneName} did not become active.");
        }

        private static IEnumerator WaitFor(Func<bool> condition, int maxFrames, string message)
        {
            for (int i = 0; i < maxFrames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, message);
        }

        private static void Face(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 1.02f, 0.86f, 1.18f, 0.72f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    if (!match.IsPositionWalkable(approach)) continue;
                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station) return;
                }
            }
            Assert.Fail($"Could not face {station.Spec.stationId} with {chef.name}.");
        }

        private static void Park(KitchenMatchDirector match, ChefController chef)
        {
            // Move the chef to its own spawn area, away from every station,
            // so it cannot be the partner AI's or anyone's work target.
            var spawn = match.Course.chef1Spawn;
            if (chef.ChefIndex == 1) spawn = match.Course.chef2Spawn;
            chef.transform.SetPositionAndRotation(spawn, Quaternion.identity);
            chef.StepMoveToward(spawn, 0f);
        }

        private static void ParkFar(KitchenMatchDirector match, ChefController chef, KitchenStation awayFrom)
        {
            // Park in the room corner farthest from the given station, so
            // the partner starts a full kitchen away from the board and
            // the phantom-chop scenario cannot silently degrade into a
            // partner that was already standing at the board.
            var course = match.Course;
            Vector3 b = awayFrom.transform.position;
            float x = (b.x >= 0f ? -1f : 1f) * Mathf.Max(0f, course.halfX - 0.6f);
            float z = (b.z >= 0f ? -1f : 1f) * Mathf.Max(0f, course.halfZ - 0.6f);
            var spot = new Vector3(x, chef.transform.position.y, z);
            chef.transform.SetPositionAndRotation(spot, Quaternion.identity);
            chef.StepMoveToward(spot, 0f);
            float dist = Vector3.Distance(
                new Vector3(spot.x, 0f, spot.z), new Vector3(b.x, 0f, b.z));
            Assert.That(dist, Is.GreaterThan(4.2f),
                "ParkFar spot is not a far corner (expected > 4.2m from the board).");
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
                // Partner AI stays at its shipping default (on) for this test.
                var save = new Oc2SavePayload { partnerAiEnabled = true };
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
