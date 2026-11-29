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
    public sealed class World3PlayModeTests
    {
        private const string SaveKey = "oc2_urp_save_v1";
        private const string RawPizzaBase = "dough:whole";
        private const string BakedPizzaBase = "dough:cooked";
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;
        private static readonly int[] StageNumbers = { 1, 2, 3, 4, 5, 6 };
        private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;

        [UnityTest]
        public IEnumerator PlayFullRoundFromWorldMap([ValueSource(nameof(StageNumbers))] int stageNumber)
        {
            string stageId = $"story-3-{stageNumber}";
            string captureDirectory = Environment.GetEnvironmentVariable("OC2_WORLD3_QA_ARTIFACTS");
            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;

            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;

                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage(stageId);
                Assert.That(map.NearestBeacon, Is.Not.Null, stageId);
                Assert.That(map.NearestBeacon.StageId, Is.EqualTo(stageId));
                map.LaunchStage();

                yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                Assert.That(match, Is.Not.Null);
                yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150, "Ready countdown did not complete");
                yield return null;

                Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                Assert.That(match.Course.theme, Is.Not.EqualTo(KitchenTheme.CityMarket));
                Assert.That(match.Chefs.Count, Is.EqualTo(2));
                Assert.That(match.Stations, Is.Not.Empty);
                Assert.That(match.RecipeEngine.ActiveOrders, Is.Not.Empty);
                AssertChefsOnPlayableSurface(match);
                Capture(captureDirectory, stageId, "start");

                var startingPositions = match.Stations.Select(station => station.transform.position).ToArray();
                var gapProbes = stageNumber switch
                {
                    5 => new[] { Vector3.zero },
                    6 => new[] { new Vector3(0f, 0f, 2f), new Vector3(0f, 0f, -1.45f) },
                    _ => Array.Empty<Vector3>()
                };
                var openedGaps = new bool[gapProbes.Length];
                foreach (var probe in gapProbes)
                    Assert.That(match.IsPositionWalkable(probe), Is.True, $"The decks should start joined at {probe}");
                float maxStationTravel = 0f;
                Time.captureDeltaTime = 0.32f;
                yield return VerifyPortalTransfer(match);
                yield return DeliverFirstOrder(match);

                int budget = Mathf.CeilToInt(match.Course.roundDurationSeconds / 0.25f) + 100;
                bool sampledMid = false;
                bool sampledLate = false;
                float midElapsed = stageNumber is 3 or 5 ? 135f : match.Course.roundDurationSeconds * 0.5f;
                while (match.State == KitchenMatchState.Playing && budget-- > 0)
                {
                    for (int i = 0; i < match.Stations.Count; i++)
                    {
                        maxStationTravel = Mathf.Max(maxStationTravel,
                            Vector3.Distance(startingPositions[i], match.Stations[i].transform.position));
                    }
                    for (int i = 0; i < gapProbes.Length; i++)
                        openedGaps[i] |= !match.IsPositionWalkable(gapProbes[i]);

                    if (!sampledMid && match.Course.roundDurationSeconds - match.RemainingSeconds >= midElapsed)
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

                Assert.That(sampledMid && sampledLate, Is.True, "The match did not pass both time checkpoints");
                Assert.That(match.RemainingSeconds, Is.EqualTo(0f), "The round must end via the actual clock");
                Assert.That(match.State, Is.EqualTo(KitchenMatchState.Won).Or.EqualTo(KitchenMatchState.Lost));
                Assert.That(match.RecipeEngine.ExpiredCount, Is.GreaterThan(0), "Orders must also progress with the clock");
                Assert.That(openedGaps.All(gap => gap), Is.True, "Every authored water gap must open during the match");
                if (stageNumber is 3 or 5 or 6)
                    Assert.That(maxStationTravel, Is.GreaterThan(0.4f), "At least one station must move with its counter or deck");
                yield return null;
                Capture(captureDirectory, stageId, "result");

                TestContext.Progress.WriteLine($"{stageId} finished at {match.RemainingSeconds:0.00}s, "
                    + $"{match.RecipeEngine.DeliveredCount} delivered, {match.RecipeEngine.ExpiredCount} expired, "
                    + $"state {match.State}, maximum station travel {maxStationTravel:0.00}");
                Time.captureDeltaTime = 0.04f;
                match.ReturnToWorldMap();
                // The return transition (loading fade + scene load) runs on
                // unscaled real time, so a frame budget times out in a warm
                // batch editor; wait on the wall clock like the load above.
                yield return AwaitSceneRealtime("WorldMapScene", "Results did not return to the world map");
                yield return null;
                Assert.That(Oc2GameSession.LastWorldMapStageId, Is.EqualTo(stageId));
            }
            finally
            {
                Time.timeScale = 1f;
                Time.captureDeltaTime = previousCaptureDelta;
            }
        }

        private static IEnumerator VerifyPortalTransfer(KitchenMatchDirector match)
        {
            var portals = match.Course.world3Castle?.portals;
            if (portals == null || portals.Length == 0)
                yield break;

            Assert.That(portals.Length % 2, Is.EqualTo(0), "Portals must pair up.");
            Assert.That(portals.Length, Is.GreaterThanOrEqualTo(2));
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var originalPosition = chef.transform.position;
            chef.transform.position = portals[0];
            yield return AwaitCondition(
                () => Vector3.Distance(chef.transform.position, portals[1]) < 0.1f, 15,
                "Stepping into the entrance did not send the chef to the other portal");
            yield return null;
            Assert.That(Vector3.Distance(chef.transform.position, portals[1]), Is.LessThan(0.1f),
                "The exit sent the chef back before they left its trigger");
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
        }

        private static IEnumerator DeliverFirstOrder(KitchenMatchDirector match)
        {
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var originalPosition = chef.transform.position;
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            var plate = KitchenItemData.CreatePlate();
            var oven = match.Stations.FirstOrDefault(station => station.Spec.kind == StationKind.PizzaOven);
            foreach (string token in recipe.requiredTokens)
            {
                string ingredientToken = oven != null && token == BakedPizzaBase
                    ? RawPizzaBase : token;
                string[] parts = ingredientToken.Split(':');
                var prep = Enum.Parse<IngredientPrepState>(parts[1], ignoreCase: true);
                Assert.That(match.RecipeEngine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient(parts[0], prep)),
                    Is.True, $"Unable to assemble {ingredientToken}");
            }

            chef.CatchThrownData(plate);
            if (oven != null)
            {
                FaceStation(match, chef, oven);
                Assert.That(match.RecipeEngine.CanBakePizza(chef.HeldData), Is.True);
                chef.TriggerInteract();
                Assert.That(oven.Item, Is.SameAs(plate));
                Assert.That(chef.HeldData, Is.Null);
                yield return AwaitCondition(() => plate.platedTokens.Contains(BakedPizzaBase), 50, "Pizza did not finish baking");
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.SameAs(plate));
            }

            var serving = match.Stations.First(station => station.Spec.kind == StationKind.ServingPass);
            FaceStation(match, chef, serving);
            Vector3 servingPosition = serving.transform.position;
            chef.TriggerInteract();
            Assert.That(match.RecipeEngine.DeliveredCount, Is.EqualTo(1), "The serving interaction did not accept the active recipe");
            Assert.That(chef.HeldData, Is.Null);

            if (match.Course.world3Castle?.hatchStations?.Contains(serving.Spec.stationId) == true)
            {
                Assert.That(match.IsServingStationReady(serving), Is.False, "The hatch did not close after a delivery");
                yield return AwaitCondition(() => serving.transform.position.y < servingPosition.y - 0.2f, 10, "The lift did not descend");
                yield return AwaitCondition(() => match.IsServingStationReady(serving), 20, "The hatch did not reopen");
                Assert.That(Vector3.Distance(serving.transform.position, servingPosition), Is.LessThan(0.02f));
            }

            var returnedPlate = match.Stations.First(station => station.Spec.kind == StationKind.PlateReturn);
            yield return AwaitCondition(() => returnedPlate.Item != null, 30, "Serving did not return a plate");
            chef.transform.position = originalPosition;
            chef.SetExternalControl(false);
        }

        private static void FaceStation(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 0.95f, 1.16f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    approach.y = 0f;
                    if (!match.IsPositionWalkable(approach))
                        continue;
                    float halfStation = match.Course.gridStep * 0.44f;
                    bool overlapsStation = match.Stations.Any(other =>
                    {
                        Vector3 delta = approach - other.transform.position;
                        float dx = Mathf.Max(0f, Mathf.Abs(delta.x) - halfStation);
                        float dz = Mathf.Max(0f, Mathf.Abs(delta.z) - halfStation);
                        return dx * dx + dz * dz < 0.28f * 0.28f;
                    });
                    if (overlapsStation)
                        continue;

                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station)
                        return;
                }
            }
            Assert.Fail($"No playable interaction position around {station.Spec.stationId}");
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        // The world-map fade (WorldMapHudView.FadeOutAndRun) runs on unscaled real time, which Time.captureDeltaTime does
        // not drive. A frame budget times out once the editor is warm and batch frames take ~1 ms, so wait on real time.
        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private static void AssertChefsOnPlayableSurface(KitchenMatchDirector match)
        {
            foreach (var chef in match.Chefs)
                Assert.That(match.IsPositionWalkable(chef.transform.position), Is.True,
                    $"{match.Course.stageId} chef {chef.ChefIndex} at {chef.transform.position}");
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
