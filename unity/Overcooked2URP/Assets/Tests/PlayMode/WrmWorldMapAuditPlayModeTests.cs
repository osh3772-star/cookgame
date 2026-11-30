using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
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
    /// Deterministic PlayMode capture + performance + grounding probe for the World Map Remaster
    /// (Sections 17.2, 17.3, 18). Captures identical 1920x1080 cameras for before/slice/after comparison
    /// using WRM_CAPTURE_PREFIX and WRM_CAPTURE_DIR environment variables.
    /// </summary>
    [Category("WrmAudit")]
    public sealed class WrmWorldMapAuditPlayModeTests
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        [UnityTest]
        [Timeout(600000)]
        public IEnumerator CaptureWorldMapAndMeasurePerformance()
        {
            string prefix = Environment.GetEnvironmentVariable("WRM_CAPTURE_PREFIX");
            if (string.IsNullOrEmpty(prefix)) prefix = "probe";
            string outDir = Environment.GetEnvironmentVariable("WRM_CAPTURE_DIR");
            if (string.IsNullOrEmpty(outDir))
            {
                outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "..", "worldmap_remaster", "validation", $"captures_{prefix}"));
            }
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            yield return null;

            var director = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(director, Is.Not.Null, "WorldMapDirector must exist");
            var cam = Camera.main;
            Assert.That(cam, Is.Not.Null, "Main Camera must exist");
            var brain = cam.GetComponent("CinemachineBrain") as Behaviour;

            // Hide FadeScrim during deterministic captures & wait for URP async shader compilation!
            var fadeGo = GameObject.Find("FadeScrim");
            if (fadeGo != null) fadeGo.SetActive(false);
            var shaderUtilType = Type.GetType("UnityEditor.ShaderUtil, UnityEditor");
            var compilingProp = shaderUtilType?.GetProperty("anythingCompiling", BindingFlags.Public | BindingFlags.Static);
            for (int w = 0; w < 60; w++)
            {
                yield return null;
                bool compiling = compilingProp != null && (bool)compilingProp.GetValue(null);
                if (!compiling && w >= 10) break;
            }

            // 1. Capture Title State (fixed orbit angle)
            if (brain != null) brain.enabled = false;
            SetCamera(cam, new Vector3(-2.6f, 7.55f, -11.1f), Quaternion.LookRotation(new Vector3(-2.6f, 0.55f, -0.6f) - new Vector3(-2.6f, 7.55f, -11.1f), Vector3.up), 35f);
            // Face TitleSign to this deterministic title camera
            var titleSign = GameObject.Find("TitleSign");
            if (titleSign != null && titleSign.activeSelf)
            {
                Vector3 toCam = cam.transform.position - titleSign.transform.position;
                toCam.y = 0f;
                if (toCam.sqrMagnitude > 1e-4f) titleSign.transform.rotation = Quaternion.LookRotation(toCam.normalized, Vector3.up);
            }
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_01_title_valley.png"));

            // 2. Enter Explore State -> capture all representative worlds with REAL HUD & Beacons
            director.EnterExploreState(instant: true);
            if (fadeGo != null) fadeGo.SetActive(false);
            yield return null;

            var stageShots = new (string file, string stageId, Vector3 camOffset, Vector3 euler, float fov)[]
            {
                ("02_w1_grassland_1_1", "story-1-1", new Vector3(0f, 9.0f, -8.8f), new Vector3(47f, 0f, 0f), 35f),
                ("03_w1_castle_tutorial", "tutorial", new Vector3(1.0f, 8.8f, -8.6f), new Vector3(46f, 0f, 0f), 35f),
                ("04_w2_sky_mine", "story-2-2", new Vector3(0f, 9.5f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
                ("05_w3_forest_river", "story-3-1", new Vector3(0f, 9.2f, -9.0f), new Vector3(47f, 0f, 0f), 35f),
                ("06_w4_marsh_city", "story-4-2", new Vector3(0f, 9.5f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
                ("07_w5_magic_north", "story-5-2", new Vector3(0f, 9.5f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
                ("08_w6_cosmos_north", "story-6-2", new Vector3(0f, 9.5f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
                ("09_beach_lagoon", "beach-01", new Vector3(2.5f, 10.5f, -10.5f), new Vector3(45f, 0f, 0f), 38f),
                ("15_w1_south_village", "story-1-5", new Vector3(0f, 9.6f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
                ("16_w2_canyon_mine", "story-2-5", new Vector3(0f, 9.8f, -9.4f), new Vector3(47f, 0f, 0f), 36f),
                ("17_w3_east_island", "story-3-4", new Vector3(0f, 9.8f, -9.4f), new Vector3(47f, 0f, 0f), 36f),
                ("19_winter_market_hud", "xmas-03", new Vector3(0f, 9.6f, -9.2f), new Vector3(47f, 0f, 0f), 36f),
            };

            foreach (var sh in stageShots)
            {
                director.JumpToStage(sh.stageId);
                yield return null;
                Vector3 tp = director.Truck.transform.position;
                SetCamera(cam, tp + sh.camOffset, Quaternion.Euler(sh.euler), sh.fov);
                yield return null;
                CapturePng(cam, Path.Combine(outDir, $"{prefix}_{sh.file}.png"));
            }

            // 10. Close-up of Home Valley Section 3.1 houses + truck hero shot (hide HUD briefly for clean inspection)
            var hudCanvas = director.hudView != null ? director.hudView.GetComponent<Canvas>() : null;
            if (hudCanvas != null) hudCanvas.enabled = false;

            director.JumpToStage("story-1-1");
            yield return null;
            // Nudge truck slightly off beacon pad and angle 3/4 front-right so headlights, chef hat, awning & wheels are unobstructed!
            Vector3 truckPos = director.Truck.transform.position + new Vector3(0.0f, 0.0f, -1.65f);
            director.Truck.TeleportToPosition(truckPos, 152f);
            yield return null;
            truckPos = director.Truck.transform.position;
            SetCamera(cam, truckPos + new Vector3(2.25f, 1.80f, -2.55f),
                Quaternion.LookRotation((truckPos + Vector3.up * 0.48f) - (truckPos + new Vector3(2.25f, 1.80f, -2.55f)), Vector3.up), 34f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_10_truck_closeup.png"));

            // Home valley grounding close-up (Blue kiosk + Forest hut at z~4.10 + Far coral house)
            SetCamera(cam, new Vector3(-2.5f, 5.2f, -7.8f),
                Quaternion.LookRotation(new Vector3(-2.5f, 0.3f, 0.8f) - new Vector3(-2.5f, 5.2f, -7.8f), Vector3.up), 42f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_11_home_grounding_closeup.png"));

            // Overview of whole world map
            SetCamera(cam, new Vector3(-10f, 56f, -34f), Quaternion.Euler(54f, 0f, 0f), 48f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_12_overview_full.png"));

            // Beach archipelago overview (framing all 7 islets, 13 beacons & SE Headland Lighthouse!)
            SetCamera(cam, new Vector3(32f, 21f, -56f), Quaternion.Euler(43f, 0f, 0f), 46f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_13_beach_overview.png"));

            director.JumpToStage("beach-01");
            yield return null;
            Vector3 bp = director.Truck.transform.position;
            director.Truck.TeleportToPosition(bp + new Vector3(0f, 0f, -1.2f), 145f);
            yield return null;
            bp = director.Truck.transform.position;
            SetCamera(cam, bp + new Vector3(2.8f, 2.2f, -3.2f),
                Quaternion.LookRotation((bp + Vector3.up * 0.45f) - (bp + new Vector3(2.8f, 2.2f, -3.2f)), Vector3.up), 36f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_14_truck_water_pontoons.png"));

            // 18. NW Peninsula / Castle-to-Cosmos causeway audit (ensuring ZERO barren zones remain!)
            SetCamera(cam, new Vector3(-26f, 16.5f, -6f),
                Quaternion.LookRotation(new Vector3(-25f, 0.5f, 12f) - new Vector3(-26f, 16.5f, -6f), Vector3.up), 42f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_18_nw_peninsula_causeway.png"));

            // 20. Winter Seasonal Island Hero Overview (full diorama: Market Promenade, Arched Bridge, Wonderland Ridge & Pier!)
            director.JumpToStage("xmas-03");
            yield return null;
            SetCamera(cam, new Vector3(32.5f, 17.5f, -29.2f),
                Quaternion.LookRotation(new Vector3(32.5f, 0.8f, -9.2f) - new Vector3(32.5f, 17.5f, -29.2f), Vector3.up), 38f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_20_winter_island_overview.png"));

            // 21. Winter Wonderland Alpine Ridge Close-Up (Santa's Lodge, Grand Tree, Carousel, East Bridge & W2-1..W2-3!)
            SetCamera(cam, new Vector3(32.5f, 8.8f, -17.6f),
                Quaternion.LookRotation(new Vector3(32.5f, 1.3f, -6.2f) - new Vector3(32.5f, 8.8f, -17.6f), Vector3.up), 38f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_21_winter_wonderland_closeup.png"));

            // 22. Winter SW Entry Pier & Beach North Cove Seam Check (verifying crisp water strait & ZERO palm collision!)
            SetCamera(cam, new Vector3(23.5f, 9.2f, -25.8f),
                Quaternion.LookRotation(new Vector3(24.5f, 0.5f, -14.8f) - new Vector3(23.5f, 9.2f, -25.8f), Vector3.up), 40f);
            yield return null;
            CapturePng(cam, Path.Combine(outDir, $"{prefix}_22_winter_pier_beach_seam.png"));

            if (hudCanvas != null) hudCanvas.enabled = true;

            // 23. Full live Map Selection HUD verification on Winter Special tab (batchmode-safe ScreenSpaceCamera render!)
            director.SelectTab(WorldMapTabId.Extras);
            yield return null;
            Assert.That(director.ActiveTab, Is.EqualTo(WorldMapTabId.Extras), "Winter Special tab must activate");
            Assert.That(director.NearestBeacon?.StageId, Is.EqualTo("xmas-01"), "Winter Special tab must jump directly to xmas-01");
            Vector3 wp = director.Truck.transform.position;
            SetCamera(cam, wp + new Vector3(6.5f, 11.8f, -12.0f), Quaternion.Euler(46f, 0f, 0f), 38f);
            if (hudCanvas != null)
            {
                var prevMode = hudCanvas.renderMode;
                var prevCam = hudCanvas.worldCamera;
                float prevDist = hudCanvas.planeDistance;
                var camData = cam.GetComponent<UnityEngine.Rendering.Universal.UniversalAdditionalCameraData>();
                bool prevPost = camData != null && camData.renderPostProcessing;
                try
                {
                    // Match real ScreenSpaceOverlay crispness (no camera Depth-of-Field blur on HUD plane)
                    if (camData != null) camData.renderPostProcessing = false;
                    hudCanvas.renderMode = RenderMode.ScreenSpaceCamera;
                    hudCanvas.worldCamera = cam;
                    hudCanvas.planeDistance = 1.2f;
                    Canvas.ForceUpdateCanvases();
                    yield return null;
                    CapturePng(cam, Path.Combine(outDir, $"{prefix}_23_hud_winter_tab_live.png"));

                    // 24. Same spot as user screenshot (xmas-08 W2-2 over bright snow) + expanded Quick Stage Drawer!
                    director.JumpToStage("xmas-08");
                    yield return null;
                    Vector3 w2p = director.Truck.transform.position;
                    SetCamera(cam, w2p + new Vector3(0f, 9.6f, -10.5f), Quaternion.Euler(45f, 0f, 0f), 38f);
                    var toggleBtn = hudCanvas.transform.Find("ExploreHud/TopNavBar/MapQuickStagesToggle")?.GetComponent<UnityEngine.UI.Button>();
                    if (toggleBtn != null) toggleBtn.onClick.Invoke();
                    Canvas.ForceUpdateCanvases();
                    yield return null;
                    CapturePng(cam, Path.Combine(outDir, $"{prefix}_24_hud_winter_w2_quicklist.png"));
                    if (toggleBtn != null) toggleBtn.onClick.Invoke();
                    Canvas.ForceUpdateCanvases();
                    yield return null;

                    // 25. Live HUD + truck with pontoons in newly-opened East Coast sea strait (Mainland <-> Winter)
                    director.SelectTab(WorldMapTabId.Dlc);
                    yield return null;
                    director.Truck.TeleportToPosition(new Vector3(14f, 0f, -12f), 85f);
                    yield return null;
                    Vector3 sp = director.Truck.transform.position;
                    SetCamera(cam, sp + new Vector3(0f, 10.2f, -11.5f), Quaternion.Euler(44f, 0f, 0f), 38f);
                    Canvas.ForceUpdateCanvases();
                    yield return null;
                    CapturePng(cam, Path.Combine(outDir, $"{prefix}_25_hud_sea_strait_open.png"));
                }
                finally
                {
                    if (camData != null) camData.renderPostProcessing = prevPost;
                    hudCanvas.renderMode = prevMode;
                    hudCanvas.worldCamera = prevCam;
                    hudCanvas.planeDistance = prevDist;
                    Canvas.ForceUpdateCanvases();
                }
            }

            // 3. Measure frame times (90 frames at story-1-1) + scene geometry stats + grounding report
            director.JumpToStage("story-1-1");
            Vector3 benchPos = director.Truck.transform.position;
            SetCamera(cam, benchPos + new Vector3(0f, 9.0f, -8.8f), Quaternion.Euler(47f, 0f, 0f), 35f);
            // Warm up 10 frames
            for (int i = 0; i < 10; i++) yield return null;

            var frameMs = new List<double>(90);
            var sw = new Stopwatch();
            for (int i = 0; i < 90; i++)
            {
                sw.Restart();
                yield return null;
                sw.Stop();
                frameMs.Add(sw.Elapsed.TotalMilliseconds);
            }
            frameMs.Sort();
            double medianMs = frameMs[frameMs.Count / 2];
            double p95Ms = frameMs[(int)(frameMs.Count * 0.95)];

            // Geometry & material inventory
            var diorama = GameObject.Find("WorldMapDiorama");
            int rendererCount = 0;
            long totalTris = 0;
            long totalVerts = 0;
            var uniqueMats = new HashSet<Material>();
            var uniqueMeshes = new HashSet<Mesh>();
            if (diorama != null)
            {
                foreach (var r in diorama.GetComponentsInChildren<Renderer>(true))
                {
                    if (!r.enabled || !r.gameObject.activeInHierarchy) continue;
                    rendererCount++;
                    foreach (var m in r.sharedMaterials) if (m != null) uniqueMats.Add(m);
                    var mf = r.GetComponent<MeshFilter>();
                    if (mf != null && mf.sharedMesh != null)
                    {
                        uniqueMeshes.Add(mf.sharedMesh);
                        totalVerts += mf.sharedMesh.vertexCount;
                        for (int sm = 0; sm < mf.sharedMesh.subMeshCount; sm++)
                            totalTris += (long)(mf.sharedMesh.GetIndexCount(sm) / 3);
                    }
                }
            }

            // Section 3.1 grounding audit
            var mapRoot = GameObject.Find("WorldMapConnected");
            string groundingJson = mapRoot != null ? MeasureGroundingJson(mapRoot.transform) : "[]";

            string reportPath = Path.Combine(outDir, $"{prefix}_runtime_report.json");
            string json = "{\n" +
                $"  \"prefix\": \"{prefix}\",\n" +
                $"  \"resolution\": \"{CaptureWidth}x{CaptureHeight}\",\n" +
                $"  \"frames_sampled\": {frameMs.Count},\n" +
                $"  \"median_frame_ms\": {medianMs:F3},\n" +
                $"  \"p95_frame_ms\": {p95Ms:F3},\n" +
                $"  \"diorama_renderers\": {rendererCount},\n" +
                $"  \"diorama_unique_meshes\": {uniqueMeshes.Count},\n" +
                $"  \"diorama_unique_materials\": {uniqueMats.Count},\n" +
                $"  \"diorama_total_verts\": {totalVerts},\n" +
                $"  \"diorama_total_tris\": {totalTris},\n" +
                $"  \"stage_beacons_total\": {director.TotalStageCount},\n" +
                $"  \"grounding_checks\": {groundingJson}\n" +
                "}\n";
            File.WriteAllText(reportPath, json);
            UnityEngine.Debug.Log($"[WRM] OK Runtime Audit Report: {reportPath} (median={medianMs:F2}ms p95={p95Ms:F2}ms tris={totalTris} renderers={rendererCount})");
        }

        private static void SetCamera(Camera cam, Vector3 pos, Quaternion rot, float fov)
        {
            cam.transform.position = pos;
            cam.transform.rotation = rot;
            cam.fieldOfView = fov;
        }

        private static void CapturePng(Camera cam, string path)
        {
            var rt = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, false);
            var prevTarget = cam.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                cam.targetTexture = rt;
                Canvas.ForceUpdateCanvases();
                var req = new UniversalRenderPipeline.SingleCameraRequest { destination = rt };
                Assert.That(RenderPipeline.SupportsRenderRequest(cam, req), Is.True, "Capture requires graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(cam, req);

                RenderTexture.active = rt;
                tex.ReadPixels(new Rect(0, 0, CaptureWidth, CaptureHeight), 0, 0, false);
                tex.Apply(false);
                var bytes = tex.EncodeToPNG();
                for (int attempt = 0; attempt < 5; attempt++)
                {
                    try { File.WriteAllBytes(path, bytes); break; }
                    catch (IOException) when (attempt < 4) { System.Threading.Thread.Sleep(150); }
                }
                Assert.That(new FileInfo(path).Length, Is.GreaterThan(8192), $"Captured PNG too small: {path}");
            }
            finally
            {
                cam.targetTexture = prevTarget;
                RenderTexture.active = prevActive;
                RenderTexture.ReleaseTemporary(rt);
                UnityEngine.Object.Destroy(tex);
            }
        }

        private static string MeasureGroundingJson(Transform mapRoot)
        {
            var groups = new (string label, string[] prefixes)[]
            {
                ("Far coral house", new[] { "Far coral house " }),
                ("Blue foreground kiosk", new[] { "Blue foreground kiosk " }),
                ("Forest hut + pennant", new[] { "Forest hut ", "Forest pennant " }),
            };
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            var entries = new List<string>();
            foreach (var (label, prefixes) in groups)
            {
                var parts = new List<Transform>();
                foreach (var t in mapRoot.GetComponentsInChildren<Transform>(true))
                {
                    if (t == mapRoot) continue;
                    if (prefixes.Any(p => t.name.StartsWith(p, StringComparison.Ordinal))) parts.Add(t);
                }
                Bounds b = default;
                bool has = false;
                foreach (var t in parts)
                {
                    var r = t.GetComponent<Renderer>();
                    if (r == null) continue;
                    if (!has) { b = r.bounds; has = true; } else b.Encapsulate(r.bounds);
                }
                if (!has)
                {
                    entries.Add($"{{\"group\": \"{label}\", \"count\": 0, \"ok\": false}}");
                    continue;
                }
                float lowest = float.PositiveInfinity;
                for (int i = 0; i <= 4; i++)
                for (int j = 0; j <= 4; j++)
                {
                    float x = Mathf.Lerp(b.min.x + 0.05f, b.max.x - 0.05f, i / 4f);
                    float z = Mathf.Lerp(b.min.z + 0.05f, b.max.z - 0.05f, j / 4f);
                    float gy = sampler.Sample(x, z).heightY;
                    if (gy < lowest) lowest = gy;
                }
                float gap = b.min.y - lowest;
                entries.Add($"{{\"group\": \"{label}\", \"count\": {parts.Count}, \"center\": [{b.center.x:F3}, {b.center.y:F3}, {b.center.z:F3}], \"base_y\": {b.min.y:F4}, \"grid_low_y\": {lowest:F4}, \"gap\": " + gap.ToString("F4") + "}");
            }
            return "[" + string.Join(", ", entries) + "]";
        }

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
                    .Select(a => a.GetType("PlayerAuthentication"))
                    .First(t => t != null);
                _authField = authType.GetField("signedIn", PrivateStatic);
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
                if (_hadLocalSave) PlayerPrefs.SetString(SaveKey, _localSave);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
