using System;
using System.Collections;
using System.Collections.Generic;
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
    /// <summary>
    /// Partner-AI repro phase 2 (2026-12-01, user follow-up "켜도 안하던데"):
    /// phase 1 of this suite proved the AI works when the save starts ON and
    /// the fish lands on the RIGHT board of story-1-1 (work spot 3.40 m from
    /// the partner spawn, inside the 4.2 m assist radius). The user's real
    /// flow differs in two ways: (a) the match starts with the toggle OFF
    /// (their persisted save) and they flip it ON mid-match with H, and
    /// (b) P1 spawns on the LEFT and naturally uses the LEFT boards — board
    /// l2's work spot is 4.55 m from the partner spawn, OUTSIDE the 4.2 m
    /// radius in StepGentlePartnerAi, so the partner can never start.
    /// This run reproduces exactly that: payload starts OFF, chef 0 places
    /// a fish on the LEFT board, THEN the toggle is flipped on (the same
    /// statement the H handler runs), partner observed 20 s (phase A);
    /// then the fish is moved to the RIGHT board as a control (phase B).
    /// Isolated in-memory save only; the user's real save is never touched.
    /// Explicit: only runs when selected by name/filter.
    /// </summary>
    [Category("PartnerAiRepro")]
    public sealed class PartnerAiReproPlayModeTests
    {
        private const string OutDir = @"C:\Users\eric5\oc2paifix_captures";
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator PartnerToggleMidMatchLeftVsRightBoard()
        {
            Directory.CreateDirectory(OutDir);
            var lines = new List<string>();
            void Log(string msg)
            {
                string line = $"[PAI] {msg}";
                lines.Add(line);
                Debug.Log(line);
            }

            using var session = new IsolatedSession();
            Assert.That(Oc2GameSession.PartnerAiEnabled, Is.False, "Isolated session must start with partner AI OFF (user's saved state).");
            var match = null as KitchenMatchDirector;
            yield return LoadStage("story-1-1", m => match = m);
            yield return WaitForShaderWarmup();

            var chef0 = match.Chefs[0];
            var chef1 = match.Chefs[1];
            var boardL = match.Stations.First(s => s.Spec.stationId == "s11_board_l2");
            var boardR = match.Stations.First(s => s.Spec.stationId == "s11_board_r1");
            var fishCrate = match.Stations.First(s => s.Spec.stationId == "s11_crate_fish");
            Log($"start: PartnerAiEnabled={Oc2GameSession.PartnerAiEnabled} chef1 pos={Fmt(chef1.transform.position)}");
            Log($"boardL pos={Fmt(boardL.transform.position)} fwd={Fmt(boardL.transform.forward)} workSpot={Fmt(boardL.transform.position + boardL.transform.forward * 0.72f)}");
            Log($"boardR pos={Fmt(boardR.transform.position)} fwd={Fmt(boardR.transform.forward)} workSpot={Fmt(boardR.transform.position + boardR.transform.forward * 0.72f)}");

            // Chef 0 fetches a fish and places it on the LEFT board while
            // the AI toggle is still OFF (the user's starting state).
            yield return FetchFishAndPlace(chef0, fishCrate, boardL, new Vector3(-1.70f, 0f, -1.55f), new Vector3(-1.70f, 0f, -2.02f), Log);
            Assert.That(boardL.Item, Is.Not.Null, "Fish not placed on left board.");
            Assert.That(boardL.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));

            // The user presses H mid-match: exactly the statement the
            // KitchenMatchDirector H handler executes.
            Oc2GameSession.PartnerAiEnabled = !Oc2GameSession.PartnerAiEnabled;
            Log($"H toggle executed -> PartnerAiEnabled={Oc2GameSession.PartnerAiEnabled}");
            Assert.That(Oc2GameSession.PartnerAiEnabled, Is.True);

            yield return DriveChefTo(chef0, new Vector3(-1.35f, 0f, 1.25f), Log);
            yield return CaptureWide(OutDir, "A0_left_placed", boardL.transform.position, chef1.transform.position);

            // Phase A: observe 20 s with the fish on the LEFT board.
            var phaseA = new PhaseResult();
            yield return Observe(match, chef1, boardL, 20d, "A", Log, phaseA);
            yield return CaptureWide(OutDir, "A1_left_end", boardL.transform.position, chef1.transform.position);
            Log($"PHASE A RESULT moved={phaseA.Moved} chopped={phaseA.ItemChopped} partnerPos={Fmt(chef1.transform.position)}");

            // Phase B (control): move the fish to the RIGHT board. If the
            // left-board fish is no longer Whole, fetch a fresh one.
            if (boardL.Item != null && boardL.Item.prepState == IngredientPrepState.Whole)
            {
                yield return DriveChefTo(chef0, new Vector3(-1.70f, 0f, -1.55f), Log);
                yield return DriveChefTo(chef0, new Vector3(-1.70f, 0f, -2.02f), Log);
                chef0.TriggerInteract();
                yield return null; yield return null;
                Log($"phase B pickup: chef0 held={(chef0.HeldData != null ? chef0.HeldData.ingredientId + "/" + chef0.HeldData.prepState : "null")}");
                Assert.That(chef0.HeldData, Is.Not.Null, "Chef0 failed to pick the fish back up.");
                yield return DriveChefTo(chef0, new Vector3(1.70f, 0f, -1.55f), Log);
                yield return DriveChefTo(chef0, new Vector3(1.70f, 0f, -2.02f), Log);
                chef0.TriggerInteract();
                yield return null; yield return null;
            }
            else
            {
                yield return FetchFishAndPlace(chef0, fishCrate, boardR, new Vector3(1.70f, 0f, -1.55f), new Vector3(1.70f, 0f, -2.02f), Log);
            }
            Log($"phase B setup: boardR item={(boardR.Item != null ? $"{boardR.Item.ingredientId}/{boardR.Item.prepState}" : "null")}");
            Assert.That(boardR.Item, Is.Not.Null, "Fish not placed on right board.");
            Assert.That(boardR.Item.prepState, Is.EqualTo(IngredientPrepState.Whole));

            yield return DriveChefTo(chef0, new Vector3(-1.35f, 0f, 1.25f), Log);
            var phaseB = new PhaseResult();
            yield return Observe(match, chef1, boardR, 20d, "B", Log, phaseB);
            yield return CaptureWide(OutDir, "B1_right_end", boardR.transform.position, chef1.transform.position);
            Log($"PHASE B RESULT moved={phaseB.Moved} chopped={phaseB.ItemChopped} partnerPos={Fmt(chef1.transform.position)}");

            File.WriteAllLines(Path.Combine(OutDir, "partner-timeline2.txt"), lines);

            Assert.That(phaseB.ItemChopped, Is.True, "CONTROL FAILED: partner did not chop on the right board either — defect is not (only) the radius.");
            Assert.That(phaseA.ItemChopped, Is.True, "DEFECT REPRODUCED: partner never chopped the fish on the LEFT board with the toggle ON (mid-match H). See partner-timeline2.txt scan distances.");
        }

        private sealed class PhaseResult
        {
            public bool Moved;
            public bool ItemChopped;
        }

        private static IEnumerator Observe(KitchenMatchDirector match, ChefController partner, KitchenStation board, double seconds, string tag, Action<string> log, PhaseResult result)
        {
            double t0 = Time.realtimeSinceStartupAsDouble;
            double lastSample = -10d;
            Vector3 prevPos = partner.transform.position;
            double prevT = 0d;
            Vector3 startPos = partner.transform.position;
            while (Time.realtimeSinceStartupAsDouble - t0 < seconds)
            {
                yield return null;
                double t = Time.realtimeSinceStartupAsDouble - t0;
                Vector3 ppos = partner.transform.position;
                float speed = prevT > 0d ? (float)((ppos - prevPos).magnitude / Math.Max(t - prevT, 0.001d)) : 0f;
                prevPos = ppos; prevT = t;
                if (speed > 0.3f) result.Moved = true;
                if (board.Item != null && board.Item.prepState == IngredientPrepState.Chopped)
                {
                    result.ItemChopped = true;
                    log($"[{tag}] ITEM CHOPPED at t={t:F2} partnerPos={Fmt(ppos)}");
                    break;
                }
                if (t - lastSample >= 1.0d)
                {
                    lastSample = t;
                    log($"[{tag}] t={t:F1} partner pos={Fmt(ppos)} speed={speed:F2} chopping={partner.IsChopping} " +
                        $"target={(partner.TargetStation != null ? partner.TargetStation.Spec.stationId : "null")} " +
                        $"boardItem={(board.Item != null ? $"{board.Item.prepState}/{board.Item.progress01:F2}" : "null")} | {ScanSummary(match, partner)}");
                }
            }
            Vector3 disp = partner.transform.position - startPos; disp.y = 0f;
            log($"[{tag}] observe end: displacement={disp.magnitude:F2} moved={result.Moved} chopped={result.ItemChopped}");
        }

        private static IEnumerator FetchFishAndPlace(ChefController chef, KitchenStation crate, KitchenStation board, Vector3 midPoint, Vector3 frontPoint, Action<string> log)
        {
            // Crate front: crate at (-3.65,0), room side is +X.
            yield return DriveChefTo(chef, new Vector3(-2.85f, 0f, 0f), log);
            chef.TriggerInteract();
            yield return null; yield return null;
            log($"fetch: held={(chef.HeldData != null ? chef.HeldData.ingredientId + "/" + chef.HeldData.prepState : "null")}");
            Assert.That(chef.HeldData, Is.Not.Null, "Chef failed to pick up the fish.");
            yield return DriveChefTo(chef, midPoint, log);
            yield return DriveChefTo(chef, frontPoint, log);
            chef.TriggerInteract();
            yield return null; yield return null;
            log($"place on {board.Spec.stationId}: item={(board.Item != null ? $"{board.Item.ingredientId}/{board.Item.prepState}" : "null")} held={(chef.HeldData != null ? chef.HeldData.ingredientId : "null")}");
        }

        private static string Fmt(Vector3 v) => $"({v.x:F2},{v.y:F2},{v.z:F2})";

        // Test-side replication of the StepGentlePartnerAi scan verdicts.
        private static string ScanSummary(KitchenMatchDirector match, ChefController partner)
        {
            var parts = new List<string>();
            foreach (var st in match.Stations)
            {
                bool isBoard = st.Spec.kind == StationKind.ChoppingBoard;
                bool isSink = st.Spec.kind == StationKind.Sink;
                if (!isBoard && !isSink) continue;
                bool needsWork =
                    (isBoard && st.Item != null && Oc2RecipeEngine.CanChop(st.Item.ingredientId, st.Item.prepState)) ||
                    (isSink && st.Item != null && (st.Item.kind == HeldItemKind.Plate || st.Item.kind == HeldItemKind.Cup) && st.Item.isDirty);
                if (!needsWork) { parts.Add($"{st.Spec.stationId}:noWork"); continue; }
                Vector3 workSpot = st.transform.position + st.transform.forward * 0.72f;
                Vector3 to = workSpot - partner.transform.position; to.y = 0f;
                bool halfXok = MathF.Abs(st.transform.position.x) <= match.Course.halfX + 0.25f;
                bool walkable = match.ActiveRig == null || match.ActiveRig.IsWalkable(workSpot);
                parts.Add($"{st.Spec.stationId}:work dist={to.magnitude:F2} halfXok={halfXok} walkable={walkable}");
            }
            return string.Join(" ", parts);
        }

        private static IEnumerator DriveChefTo(ChefController chef, Vector3 target, Action<string> log)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 20d;
            while (Time.realtimeSinceStartupAsDouble < deadline)
            {
                Vector3 diff = target - chef.transform.position; diff.y = 0f;
                if (diff.magnitude <= 0.09f) break;
                chef.StepMoveToward(target, Time.deltaTime);
                yield return null;
            }
            Vector3 d = target - chef.transform.position; d.y = 0f;
            log($"DriveChefTo chef{chef.ChefIndex} target={Fmt(target)} arrivedDist={d.magnitude:F2} pos={Fmt(chef.transform.position)} targetStation={(chef.TargetStation != null ? chef.TargetStation.Spec.stationId : "null")}");
        }

        private static IEnumerator CaptureWide(string outDir, string fileName, Vector3 boardPos, Vector3 partnerPos)
        {
            var main = Camera.main;
            Assert.That(main, Is.Not.Null);
            var camGo = new GameObject("PartnerCheckCam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = main.fieldOfView;
            cam.nearClipPlane = main.nearClipPlane;
            cam.farClipPlane = main.farClipPlane;
            cam.clearFlags = main.clearFlags;
            cam.backgroundColor = main.backgroundColor;
            var extra = camGo.AddComponent<UniversalAdditionalCameraData>();
            extra.renderPostProcessing = true;
            Vector3 mid = (boardPos + partnerPos) * 0.5f + new Vector3(0f, 0.6f, 0f);
            cam.transform.position = mid + new Vector3(0f, 4.2f, 3.4f);
            cam.transform.LookAt(mid);
            yield return null;
            yield return null;
            Capture(outDir, fileName, cam);
            UnityEngine.Object.Destroy(camGo);
        }

        private static void Capture(string directory, string fileName, Camera camera)
        {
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
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True,
                    "The capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);
                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                File.WriteAllBytes(Path.Combine(directory, $"{fileName}.png"), png.EncodeToPNG());
                Debug.Log($"[PAI] captured {fileName}.png");
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
        }

        private static IEnumerator WaitForShaderWarmup()
        {
            var shaderUtilType = Type.GetType("UnityEditor.ShaderUtil, UnityEditor");
            var compilingProp = shaderUtilType?.GetProperty("anythingCompiling", BindingFlags.Public | BindingFlags.Static);
            for (int w = 0; w < 120; w++)
            {
                yield return null;
                bool compiling = compilingProp != null && (bool)compilingProp.GetValue(null);
                if (!compiling && w >= 10) break;
            }
        }

        private static IEnumerator LoadStage(string stageId, Action<KitchenMatchDirector> assign)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            double deadline = Time.realtimeSinceStartupAsDouble + 90d;
            while (match.State != KitchenMatchState.Playing && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing), "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            assign(match);
        }

        // Save isolation: swaps the in-memory payload only (partner AI OFF,
        // mirroring the user's persisted save), restores payload +
        // PlayerPrefs verbatim on Dispose. The user's real save is never
        // written by this suite.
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
