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
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// 8-2 plate re-check (2026-11-29): compares the user's live-play photos
    /// against the current build directly. Logs, for story-8-2 (and story-1-1
    /// as a cross-stage control), the plate stations' surface height vs the
    /// spawned station visual's real top (seating gap), the plate model's
    /// world size (diameter / height), and the actual sprite names the order
    /// ticket cards end up with. Captures the full stage in the low-tide
    /// phase plus close-ups of the empty plates and of plated dishes.
    /// Explicit: only runs when selected by name/filter.
    /// Output: C:\Users\eric5\oc2plate_captures\<tag>\*.png where <tag> comes
    /// from C:\Users\eric5\oc2plate_tag.txt (default "run").
    /// </summary>
    [Category("PlateCheck")]
    public sealed class PlateCheckCaptureTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Explicit]
        [Timeout(1500000)]
        public IEnumerator CapturePlateCheck()
        {
            string tag = "run";
            string tagPath = @"C:\Users\eric5\oc2plate_tag.txt";
            if (File.Exists(tagPath))
            {
                string fromFile = File.ReadAllText(tagPath).Trim();
                if (!string.IsNullOrEmpty(fromFile)) tag = fromFile;
            }
            string outDir = Path.Combine(@"C:\Users\eric5\oc2plate_captures", tag);
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float previousCaptureDelta = Time.captureDeltaTime;
            float previousTimeScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                // ---------- story-8-2 ----------
                var match = null as KitchenMatchDirector;
                yield return LoadStage("story-8-2", m => match = m);
                yield return WaitForShaderWarmup();
                yield return WaitForTideExposed(2400);
                // Let the bridges finish rising and the banner clear.
                double settleUntil = Time.realtimeSinceStartupAsDouble + 1.5d;
                while (Time.realtimeSinceStartupAsDouble < settleUntil) yield return null;

                LogPlateMetrics("story-8-2");
                LogTicketSprites(match, "story-8-2");
                Capture(outDir, "story-8-2_full");

                var plate1 = FindStation("tidal_plate1");
                var plate2 = FindStation("tidal_plate2");
                Assert.That(plate1, Is.Not.Null);
                Assert.That(plate2, Is.Not.Null);
                Vector3 pairMid = (plate1.transform.position + plate2.transform.position) * 0.5f
                    + Vector3.up * plate1.SurfaceLocalPos.y;
                yield return CaptureCloseUp(outDir, "story-8-2_plates_empty", pairMid);

                // Plated dishes on the two plate counters.
                var pancake = KitchenItemData.CreatePlate(false);
                pancake.platedTokens.Add("pancake:cooked");
                plate2.SetItemData(pancake);
                var cake = KitchenItemData.CreatePlate(false);
                cake.platedTokens.Add("cake_honey:cooked");
                plate1.SetItemData(cake);
                for (int i = 0; i < 12; i++) yield return null;
                LogPlateMetrics("story-8-2-plated");
                yield return CaptureCloseUp(outDir, "story-8-2_plates_plated", pairMid);

                // ---------- story-1-1 (cross-stage control) ----------
                yield return LoadStage("story-1-1", m => match = m);
                settleUntil = Time.realtimeSinceStartupAsDouble + 1.5d;
                while (Time.realtimeSinceStartupAsDouble < settleUntil) yield return null;
                LogPlateMetrics("story-1-1");
                LogTicketSprites(match, "story-1-1");
                var control = UnityEngine.Object.FindObjectsByType<KitchenStation>(FindObjectsSortMode.None)
                    .FirstOrDefault(s => s.Spec != null && s.Spec.startsWithPlate);
                Assert.That(control, Is.Not.Null);
                Vector3 target = control.transform.position + Vector3.up * control.SurfaceLocalPos.y;
                yield return CaptureCloseUp(outDir, "story-1-1_plates_empty", target);
            }
            finally
            {
                Time.captureDeltaTime = previousCaptureDelta;
                Time.timeScale = previousTimeScale;
            }
            Debug.Log($"[PLATE] DONE tag={tag} dir={outDir}");
        }

        private static KitchenStation FindStation(string stationId)
            => UnityEngine.Object.FindObjectsByType<KitchenStation>(FindObjectsSortMode.None)
                .FirstOrDefault(s => s.Spec != null && s.Spec.stationId == stationId);

        private static void LogPlateMetrics(string stageTag)
        {
            foreach (var s in UnityEngine.Object.FindObjectsByType<KitchenStation>(FindObjectsSortMode.None))
            {
                if (s.Spec == null) continue;
                bool hasPlate = s.Item != null && s.Item.kind == HeldItemKind.Plate;
                if (!s.Spec.startsWithPlate && !hasPlate) continue;

                // Station visual top: renderers under the station, excluding
                // the mounted item's own renderers.
                float visualTop = float.MinValue;
                foreach (var r in s.GetComponentsInChildren<Renderer>())
                {
                    if (s.ItemView != null && r.transform.IsChildOf(s.ItemView.transform)) continue;
                    if (r.enabled && r.bounds.max.y > visualTop) visualTop = r.bounds.max.y;
                }
                float stationY = s.transform.position.y;
                string line = $"[PLATE] {stageTag} station={s.Spec.stationId} kind={s.Spec.kind} " +
                    $"surfaceY={s.SurfaceLocalPos.y:F3} visualTopLocal={(visualTop == float.MinValue ? -1f : visualTop - stationY):F3}";
                if (hasPlate)
                {
                    Bounds pb = default;
                    bool first = true;
                    foreach (var r in s.ItemView.GetComponentsInChildren<Renderer>())
                    {
                        if (!r.enabled) continue;
                        if (first) { pb = r.bounds; first = false; }
                        else pb.Encapsulate(r.bounds);
                    }
                    float gap = pb.min.y - visualTop;
                    line += $" plateSize=({pb.size.x:F3},{pb.size.y:F3},{pb.size.z:F3}) " +
                        $"plateBottomLocal={pb.min.y - stationY:F3} gapVsVisualTop={gap:F3} " +
                        $"tokens={(s.Item.platedTokens.Count == 0 ? "-" : string.Join("+", s.Item.platedTokens))} dirty={s.Item.isDirty}";
                    var meshFilter = s.ItemView.GetComponentInChildren<MeshFilter>();
                    if (meshFilter != null && meshFilter.sharedMesh != null)
                        line += $" firstMesh={meshFilter.sharedMesh.name} meshBounds={meshFilter.sharedMesh.bounds.size}";
                }
                else
                {
                    line += " item=none";
                }
                Debug.Log(line);
            }
        }

        private static void LogTicketSprites(KitchenMatchDirector match, string stageTag)
        {
            var hud = match != null ? match.hudView : null;
            if (hud == null)
            {
                Debug.Log($"[PLATE] {stageTag} tickets: hudView null");
                return;
            }
            int cards = 0;
            foreach (var img in hud.GetComponentsInChildren<Image>(true))
            {
                // Only the order-card subtree: an ancestor named Order_<id>.
                Transform t = img.transform;
                string card = null;
                while (t != null && t != hud.transform)
                {
                    if (t.name.StartsWith("Order_", StringComparison.Ordinal)) { card = t.name; break; }
                    t = t.parent;
                }
                if (card == null) continue;
                if (img.name != "DishPlate" && img.name != "IngIcon" && img.name != "StepIcon"
                    && !img.name.StartsWith("DishIng_", StringComparison.Ordinal)) continue;
                cards++;
                Debug.Log($"[PLATE] {stageTag} ticket {card} img={img.name} sprite={(img.sprite != null ? img.sprite.name : "NULL")} alpha={img.color.a:F2}");
            }
            Debug.Log($"[PLATE] {stageTag} ticket images logged={cards}");
        }

        private static IEnumerator WaitForTideExposed(int maxFrames)
        {
            // The tidal rig (Overcooked.Reviewed.World6AlienRig) is internal;
            // read its private _tideExposed flag by reflection.
            Component rig = null;
            FieldInfo exposedField = null;
            for (int i = 0; i < maxFrames; i++)
            {
                if (rig == null)
                {
                    foreach (var mb in UnityEngine.Object.FindObjectsByType<MonoBehaviour>(FindObjectsSortMode.None))
                    {
                        if (mb.GetType().Name == "World6AlienRig") { rig = mb; break; }
                    }
                    if (rig != null)
                        exposedField = rig.GetType().GetField("_tideExposed",
                            BindingFlags.NonPublic | BindingFlags.Instance);
                }
                if (exposedField != null && (bool)exposedField.GetValue(rig))
                {
                    Debug.Log("[PLATE] tide exposed reached");
                    yield break;
                }
                yield return null;
            }
            Debug.Log("[PLATE] WARNING: tide exposed not reached within frame budget");
        }

        private static IEnumerator CaptureCloseUp(string outDir, string fileName, Vector3 target)
        {
            var main = Camera.main;
            Assert.That(main, Is.Not.Null);
            // The match camera rig re-poses Camera.main every frame, so a
            // moved main camera snaps back before the render request. Use a
            // temporary camera with the same FOV and post-processing instead.
            var camGo = new GameObject("PlateCheckCloseCam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = main.fieldOfView;
            cam.nearClipPlane = main.nearClipPlane;
            cam.farClipPlane = main.farClipPlane;
            cam.clearFlags = main.clearFlags;
            cam.backgroundColor = main.backgroundColor;
            var extra = camGo.AddComponent<UniversalAdditionalCameraData>();
            extra.renderPostProcessing = true;
            Vector3 outward = new Vector3(target.x, 0f, target.z);
            if (outward.sqrMagnitude < 0.01f) outward = Vector3.back;
            outward.Normalize();
            cam.transform.position = target + outward * 1.35f + Vector3.up * 1.15f;
            cam.transform.LookAt(target + Vector3.up * 0.02f);
            yield return null;
            Capture(outDir, fileName, cam);
            UnityEngine.Object.Destroy(camGo);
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
            yield return Await(() => match.State == KitchenMatchState.Playing, 900, "The round did not start.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
            assign(match);
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static void Capture(string directory, string fileName, Camera useCamera = null)
        {
            var camera = useCamera != null ? useCamera : Camera.main;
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
                var center = png.GetPixel(CaptureWidth / 2, CaptureHeight / 2);
                Assert.That(center.maxColorComponent, Is.GreaterThan(0.02f), "The frame appears unrendered");

                File.WriteAllBytes(Path.Combine(directory, $"{fileName}.png"), png.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = previousTarget;
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
            }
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
