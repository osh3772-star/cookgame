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
    public sealed class ReviewedWorld5PlayModeTests
    {
        private const float FrameSeconds = 0.32f;
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6 };

        [UnityTest]
        public IEnumerator PlayFullRoundFromWorldMap([ValueSource(nameof(StageNumbers))] int stageNumber)
        {
            string stageId = $"story-7-{stageNumber}";
            string captureDirectory = Environment.GetEnvironmentVariable("OC2_WORLD5_QA_ARTIFACTS");
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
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
                // World 7 is closed at the player-facing gate ("개발 중",
                // Oc2CourseData.UnderDevelopmentStageIds), so these content
                // rounds enter through the low-level programmatic entry.
                map.LaunchStage(stageId);

                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "KitchenStageScene" &&
                    UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>()?.Course != null,
                    "The beacon did not open the kitchen.");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return Await(() => match.State == KitchenMatchState.Playing, 150, "The ready countdown did not complete.");
                yield return null;

                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(match.Course.theme, Is.EqualTo(KitchenTheme.World5));
                Assert.That(match.Chefs.Count, Is.EqualTo(2));
                Assert.That(match.RecipeEngine.ActiveOrders, Is.Not.Empty);
                AssertChefsOnPlayableSurface(match);
                // Allow the first scene's camera and asynchronously imported shader variants to settle.
                for (int i = 0; i < 10; i++) yield return null;
                Capture(captureDirectory, stageId, "start");

                Time.captureDeltaTime = FrameSeconds;
                if (stageNumber is 1 or 3)
                    yield return VerifyJoystickDrive(match, stageNumber);
                if (stageNumber is 4 or 5)
                    yield return VerifyPortal(match, climbs: stageNumber == 4);
                yield return DeliverFirstOrder(match);

                bool fireExtinguished = false;
                var phases = stageNumber == 6 ? new PhaseChecks(match, captureDirectory) : null;
                bool sampledMid = false;
                bool sampledLate = false;
                int budget = Mathf.CeilToInt(match.Course.roundDurationSeconds / 0.25f) + 120;
                while (match.State == KitchenMatchState.Playing && budget-- > 0)
                {
                    float elapsed = match.Course.roundDurationSeconds - match.RemainingSeconds;

                    if (stageNumber == 2 && !fireExtinguished)
                    {
                        // Step 4: the fire is an environment floor fire now, not
                        // a burner ignition — same 28s first-ignition schedule.
                        var fireRig = match.ActiveRig as IFloorFireRig;
                        Assert.That(fireRig, Is.Not.Null, "The balloon rig must expose the floor-fire state.");
                        if (fireRig.AnyBurning)
                        {
                            Assert.That(elapsed, Is.EqualTo(28f).Within(0.8f));
                            Capture(captureDirectory, stageId, "fire");
                            yield return ExtinguishFloorFire(match, fireRig);
                            fireExtinguished = true;
                        }
                    }

                    phases?.CheckFrame(elapsed);
                    if (!sampledMid && elapsed >= match.Course.roundDurationSeconds * 0.5f)
                    {
                        AssertChefsOnPlayableSurface(match);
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
                if (stageNumber == 2)
                    Assert.That(fireExtinguished, Is.True, "The floor fire never entered the scheduled fire state.");
                phases?.AssertComplete();
                yield return null;
                Capture(captureDirectory, stageId, "result");

                TestContext.Progress.WriteLine($"{stageId} finished with {match.RecipeEngine.DeliveredCount} deliveries, "
                    + $"{match.RecipeEngine.ExpiredCount} expired orders, {match.State}.");
                Time.captureDeltaTime = 0.04f;
                match.ReturnToWorldMap();
                yield return AwaitSceneReady(() => SceneManager.GetActiveScene().name == "WorldMapScene", "The result did not return to the map.");
                yield return null;
                Assert.That(Oc2GameSession.LastWorldMapStageId, Is.EqualTo(stageId));
            }
            finally
            {
                Time.timeScale = 1f;
                Time.captureDeltaTime = previousCaptureDelta;
            }
        }

        private static IEnumerator DeliverFirstOrder(KitchenMatchDirector match)
        {
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            Vector3 originalPosition = chef.transform.position;
            var returnStation = match.Stations.First(s => s.Spec.kind == StationKind.PlateReturn);
            var plateStation = returnStation.Item != null ? returnStation : match.Stations.First(s => s.Spec.startsWithPlate);
            FaceStation(match, chef, plateStation);
            chef.TriggerInteract();
            var plate = chef.HeldData;
            Assert.That(plate?.IsEmptyPlate, Is.True);
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            ArrangePlate(match.RecipeEngine, plate, recipe, needsBaking: true);

            if (plate.platedTokens.Contains("flour:whole"))
            {
                var oven = match.Stations.First(s => s.Spec.kind == StationKind.PizzaOven);
                FaceStation(match, chef, oven);
                Assert.That(match.RecipeEngine.CanBakePlate(plate), Is.True);
                chef.TriggerInteract();
                Assert.That(oven.Item, Is.SameAs(plate));
                Assert.That(chef.HeldData, Is.Null);
                yield return Await(() => plate.platedTokens.Contains("flour:cooked"), 45, "The cake did not finish baking.");
                FaceStation(match, chef, oven);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.SameAs(plate));
            }

            ServeHeldPlate(match, chef);
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);

            yield return Await(() => returnStation.Item?.kind == HeldItemKind.Plate, 30, "The serving pass did not return the plate.");
        }

        private static void ArrangePlate(Oc2RecipeEngine engine, KitchenItemData plate, CourseRecipeSpec recipe, bool needsBaking)
        {
            foreach (string token in recipe.requiredTokens)
            {
                string ingredientToken = needsBaking && token == "flour:cooked" ? "flour:whole" : token;
                string[] parts = ingredientToken.Split(':');
                var prep = Enum.Parse<IngredientPrepState>(parts[1], ignoreCase: true);
                Assert.That(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(parts[0], prep)),
                    Is.True, $"Unable to assemble {ingredientToken}.");
            }
        }

        private static void ServeHeldPlate(KitchenMatchDirector match, ChefController chef)
        {
            int count = match.RecipeEngine.DeliveredCount;
            var serving = match.Stations.First(s => s.Spec.kind == StationKind.ServingPass);
            FaceStation(match, chef, serving);
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(count + 1), "The serving pass rejected the active order.");
            Assert.That(chef.HeldData, Is.Null);
        }

        private static IEnumerator VerifyPortal(KitchenMatchDirector match, bool climbs)
        {
            var entry = GameObject.Find("World5PortalEntry")?.transform;
            var exit = GameObject.Find("World5PortalExit")?.transform;
            Assert.That(entry, Is.Not.Null);
            Assert.That(exit, Is.Not.Null);
            if (climbs)
                Assert.That(exit.position.y - entry.position.y, Is.GreaterThan(0.6f), "The school portals should connect different elevations.");

            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            Vector3 originalPosition = chef.transform.position;
            chef.transform.position = entry.position;
            yield return Await(() => Vector3.Distance(chef.transform.position, exit.position) < 0.55f,
                12, "The chef did not emerge from the paired mirror.");
            yield return null;
            Assert.That(Vector3.Distance(chef.transform.position, exit.position), Is.LessThan(0.55f),
                "The paired mirror teleported the chef back without leaving the trigger.");
            AssertChefsOnPlayableSurface(match);
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
        }

        // Step 4: the pond raft (5-1) and the mine cart (5-3) no longer shuttle
        // on their own — the joystick station drives them. Drive the lever via
        // the rig interface and confirm the tracked station actually rides.
        private static IEnumerator VerifyJoystickDrive(KitchenMatchDirector match, int stageNumber)
        {
            var rig = match.ActiveRig as IJoystickRig;
            Assert.That(rig, Is.Not.Null, "The deck rig must expose the joystick drive.");
            string joystickId = stageNumber == 1 ? "pond_joystick" : "mine_joystick";
            string trackedId = stageNumber == 1 ? "pond_raft_plates" : "mine_rail_plate";
            var joystick = match.Stations.Single(s => s.Spec.stationId == joystickId);
            var tracked = match.Stations.Single(s => s.Spec.stationId == trackedId);
            Vector3 start = tracked.transform.position;
            var chef = match.Chefs[0];
            for (int i = 0; i < 14; i++)
            {
                rig.DriveJoystick(chef, joystick, Vector2.right, FrameSeconds);
                yield return null;
            }
            float travel = Vector3.Distance(start, tracked.transform.position);
            Assert.That(travel, Is.GreaterThan(0.4f),
                $"The joystick did not move the {(stageNumber == 1 ? "raft" : "cart")} (travel {travel:0.00}).");
            for (int i = 0; i < 14; i++)
            {
                rig.DriveJoystick(chef, joystick, Vector2.left, FrameSeconds);
                yield return null;
            }
        }

        private static IEnumerator ExtinguishFloorFire(KitchenMatchDirector match, IFloorFireRig fireRig)
        {
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            Vector3 originalPosition = chef.transform.position;
            var extinguisher = match.Stations.First(s => s.Item?.kind == HeldItemKind.FireExtinguisher);
            FaceStation(match, chef, extinguisher);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.FireExtinguisher));

            // Two zones ignite together; re-aim at whichever zone is burning
            // whenever the chef is not already standing next to it.
            for (int i = 0; i < 40 && fireRig.AnyBurning; i++)
            {
                Vector3 zoneCenter = fireRig.FirstBurningZoneCenter;
                Vector3 flat = chef.transform.position - zoneCenter;
                flat.y = 0f;
                if (flat.magnitude > 1.3f)
                {
                    bool placed = false;
                    for (int direction = 0; direction < 16 && !placed; direction++)
                    {
                        Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                        Vector3 approach = zoneCenter + outward * 1.0f;
                        approach.y = chef.transform.position.y;
                        if (!match.IsPositionWalkable(approach)) continue;
                        chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                        placed = true;
                    }
                    Assert.That(placed, Is.True, "No playable position next to the burning zone.");
                }
                chef.TriggerWork(0.4f);
                yield return null;
            }
            Assert.That(fireRig.AnyBurning, Is.False, "The extinguisher did not clear the floor fire.");
            FaceStation(match, chef, extinguisher);
            chef.TriggerInteract();
            Assert.That(chef.HeldData, Is.Null);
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

        private sealed class PhaseChecks
        {
            private readonly KitchenMatchDirector _match;
            private readonly IWorld5PhaseRig _rig;
            private readonly Oc2RecipeEngine _engine;
            private readonly KitchenStation[] _stations;
            private readonly Vector3[] _initialPositions;
            private readonly KitchenStation _pot;
            private readonly KitchenItemData _potContents;
            private readonly KitchenItemData _carriedItem;
            private readonly KitchenFloorItem _floorItem;
            private readonly string _directory;
            private readonly float[] _boundaries = { 105f, 215f };

            private int _phase;
            private bool _armed;
            private int _priorScore;
            private int _priorDelivered;
            private int _priorExpired;
            private int _priorMultiplier;
            private float _priorTime;
            private ActiveOrderTicket _ticket;

            public PhaseChecks(KitchenMatchDirector match, string directory)
            {
                _match = match;
                Assert.That(match.Course.roundDurationSeconds, Is.EqualTo(310f));
                _rig = match.ActiveRig as IWorld5PhaseRig;
                Assert.That(_rig, Is.Not.Null);
                Assert.That(_rig.PhaseIndex, Is.EqualTo(0));
                _engine = match.RecipeEngine;
                _stations = match.Stations.ToArray();
                _initialPositions = _stations.Select(s => s.transform.position).ToArray();
                _pot = _stations.First(s => s.Item?.kind == HeldItemKind.Pot);
                _potContents = _pot.Item;
                _directory = directory;

                var carrier = match.Chefs[1];
                carrier.SetExternalControl(true);
                _carriedItem = KitchenItemData.CreateIngredient("pasta", IngredientPrepState.Whole);
                carrier.CatchThrownData(_carriedItem);
                _floorItem = match.SpawnFloorItem(
                    KitchenItemData.CreateIngredient("pasta", IngredientPrepState.Whole), carrier.transform.position);
            }

            public void CheckFrame(float elapsed)
            {
                if (_rig.PhaseIndex != _phase)
                {
                    VerifyTransition(elapsed);
                    _phase = _rig.PhaseIndex;
                    _armed = false;
                }

                if (_phase >= _boundaries.Length)
                    return;
                if (!_armed && _boundaries[_phase] - elapsed <= 1.5f)
                {
                    var chef = _match.Chefs[0];
                    chef.SetExternalControl(true);
                    Vector3 before = chef.transform.position;
                    var plate = KitchenItemData.CreatePlate();
                    ArrangePlate(_engine, plate, _engine.ActiveOrders[0].recipe, needsBaking: false);
                    chef.CatchThrownData(plate);
                    ServeHeldPlate(_match, chef);
                    chef.transform.position = before;
                    chef.SetExternalControl(false);
                    _armed = true;
                }

                if (!_armed)
                    return;

                _ticket = _engine.ActiveOrders.FirstOrDefault(o => o.remainingSeconds > FrameSeconds * 2f)
                    ?? _engine.SpawnNextOrder();
                _priorScore = _engine.Score;
                _priorDelivered = _engine.DeliveredCount;
                _priorExpired = _engine.ExpiredCount;
                _priorMultiplier = _engine.TipMultiplier;
                _priorTime = _match.RemainingSeconds;
            }

            private void VerifyTransition(float elapsed)
            {
                Assert.That(_armed, Is.True);
                Assert.That(_rig.PhaseIndex, Is.EqualTo(_phase + 1));
                Assert.That(elapsed, Is.EqualTo(_boundaries[_phase]).Within(0.65f));
                Assert.That(_match.RemainingSeconds, Is.LessThan(_priorTime));
                Assert.That(_priorTime - _match.RemainingSeconds, Is.LessThan(0.5f), "The timer reset or skipped at the transition.");
                Assert.That(_match.RecipeEngine, Is.SameAs(_engine));
                int expiries = _engine.ExpiredCount - _priorExpired;
                Assert.That(_engine.Score, Is.EqualTo(Mathf.Max(0, _priorScore - expiries * 15)));
                Assert.That(_engine.TipMultiplier, Is.EqualTo(expiries > 0 ? 1 : _priorMultiplier));
                Assert.That(_engine.DeliveredCount, Is.EqualTo(_priorDelivered));
                Assert.That(_engine.ActiveOrders, Does.Contain(_ticket));
                Assert.That(_match.Stations, Is.EqualTo(_stations));
                Assert.That(_pot.Item, Is.SameAs(_potContents));
                Assert.That(_match.Chefs[1].HeldData, Is.SameAs(_carriedItem));
                Assert.That(_match.FloorItems, Does.Contain(_floorItem));
                Assert.That(_match.IsPositionWalkable(_floorItem.transform.position), Is.True);
                AssertChefsOnPlayableSurface(_match);
                Capture(_directory, _match.Course.stageId, $"phase-{_rig.PhaseIndex + 1}");
            }

            public void AssertComplete()
            {
                Assert.That(_phase, Is.EqualTo(2));
                Assert.That(_stations.Where((station, i) => Vector3.Distance(station.transform.position, _initialPositions[i]) > 0.4f),
                    Is.Not.Empty, "The final phase should reposition stations.");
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
