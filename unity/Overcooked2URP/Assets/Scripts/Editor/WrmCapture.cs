using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Overcooked.WorldMapRemaster.Editor
{
    /// <summary>
    /// CLI batchmode helpers for Section 17.2 (CaptureWorldMap), Section 16.1 (VerifyRoundTrip),
    /// and Section 17.4 (BuildWindows). Invoked via -executeMethod.
    /// </summary>
    public static class WrmCapture
    {
        private const int CaptureWidth = 1920;
        private const int CaptureHeight = 1080;

        public static void CaptureWorldMap()
        {
            try
            {
                string prefix = GetArg("-wrm-prefix", "capture");
                string outDir = GetArg("-wrm-out", Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "..", "worldmap_remaster", "validation")));
                Directory.CreateDirectory(outDir);

                EditorSceneManager.OpenScene("Assets/Scenes/WorldMapScene.unity", OpenSceneMode.Single);
                var catalog = Oc2AssetCatalog.LoadDefault();
                var sampler = WorldMapTerrainSampler.LoadFromResources();
                var mainCam = Camera.main;
                if (mainCam == null)
                    throw new InvalidOperationException("Main Camera missing in WorldMapScene");

                // Build temporary editor-mode diorama matching WorldMapDirector.BuildWorldEnvironment()
                var tempRoot = new GameObject("__WrmTempDiorama");
                try
                {
                    if (catalog != null && catalog.worldMapConnectedFbx != null)
                    {
                        var map = (GameObject)PrefabUtility.InstantiatePrefab(catalog.worldMapConnectedFbx, tempRoot.transform);
                        map.name = "WorldMapConnected";
                        map.transform.localPosition = Vector3.zero;
                        map.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                        Oc2MaterialStyler.StyleWorldMapMaterials(map);
                    }

                    var sea = GameObject.CreatePrimitive(PrimitiveType.Quad);
                    sea.name = "StylizedWorldSea";
                    sea.transform.SetParent(tempRoot.transform, false);
                    sea.transform.localPosition = new Vector3(-8f, -0.14f, 10f);
                    sea.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                    sea.transform.localScale = new Vector3(260f, 260f, 1f);
                    if (catalog != null && catalog.stylizedWaterMat != null)
                        sea.GetComponent<Renderer>().sharedMaterial = catalog.stylizedWaterMat;

                    var shots = new (string name, Vector3 pos, Quaternion rot, float fov)[]
                    {
                        ("valley_1_1", new Vector3(0.12f, 9.03f, -9.23f), Quaternion.Euler(47f, 0f, 0f), 35f),
                        ("overview_full", new Vector3(-10f, 48f, -26f), Quaternion.Euler(56f, 0f, 0f), 46f),
                        ("beach_lagoon", new Vector3(28f, 16f, -45f), Quaternion.Euler(46f, 0f, 0f), 38f),
                    };

                    foreach (var s in shots)
                    {
                        mainCam.transform.position = s.pos;
                        mainCam.transform.rotation = s.rot;
                        mainCam.fieldOfView = s.fov;
                        string path = Path.Combine(outDir, $"{prefix}_editor_{s.name}.png");
                        RenderCameraToPng(mainCam, path);
                        Debug.Log($"[WRM] Captured {path}");
                    }
                }
                finally
                {
                    UnityEngine.Object.DestroyImmediate(tempRoot);
                }

                Debug.Log($"[WRM] OK CaptureWorldMap prefix={prefix} out={outDir}");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL CaptureWorldMap: {ex}");
                EditorApplication.Exit(1);
            }
        }

        public static void VerifyRoundTrip()
        {
            try
            {
                string fbxAssetPath = GetArg("-wrm-fbx", "Assets/Art/Models/WorldMap/WrmCalibrationProbe.fbx");
                string outJson = GetArg("-wrm-out", Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "..", "worldmap_remaster", "validation", "roundtrip_report.json")));
                AssetDatabase.ImportAsset(fbxAssetPath, ImportAssetOptions.ForceUpdate);
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(fbxAssetPath);
                if (prefab == null)
                    throw new FileNotFoundException($"Could not load FBX asset at {fbxAssetPath}");

                var inst = UnityEngine.Object.Instantiate(prefab);
                inst.transform.position = Vector3.zero;
                // Match WorldMapDirector's 180 deg Y convention
                inst.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
                inst.transform.localScale = Vector3.one;

                var lines = new List<string>();
                lines.Add("{");
                lines.Add($"  \"fbx\": \"{fbxAssetPath.Replace("\\", "/")}\",");
                lines.Add("  \"objects\": [");
                var renderers = inst.GetComponentsInChildren<Renderer>(true);
                for (int i = 0; i < renderers.Length; i++)
                {
                    var r = renderers[i];
                    var b = r.bounds;
                    var mf = r.GetComponent<MeshFilter>();
                    int tris = mf != null && mf.sharedMesh != null ? mf.sharedMesh.triangles.Length / 3 : 0;
                    int mats = r.sharedMaterials != null ? r.sharedMaterials.Length : 0;
                    string comma = i + 1 < renderers.Length ? "," : "";
                    lines.Add(
                        $"    {{\"name\": \"{r.name}\", \"tris\": {tris}, \"mats\": {mats}, " +
                        $"\"center\": [{b.center.x:F4}, {b.center.y:F4}, {b.center.z:F4}], " +
                        $"\"size\": [{b.size.x:F4}, {b.size.y:F4}, {b.size.z:F4}], " +
                        $"\"min\": [{b.min.x:F4}, {b.min.y:F4}, {b.min.z:F4}], " +
                        $"\"max\": [{b.max.x:F4}, {b.max.y:F4}, {b.max.z:F4}]}}{comma}");
                }
                lines.Add("  ]");
                lines.Add("}");

                UnityEngine.Object.DestroyImmediate(inst);
                Directory.CreateDirectory(Path.GetDirectoryName(outJson));
                File.WriteAllLines(outJson, lines);
                Debug.Log($"[WRM] OK VerifyRoundTrip -> {outJson}");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL VerifyRoundTrip: {ex}");
                EditorApplication.Exit(1);
            }
        }

        public static void GenerateWorldMapMaterials()
        {
            try
            {
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

                const string matDir = "Assets/Resources/WorldMapRemaster/Materials";
                const string texDir = "Assets/Resources/WorldMapRemaster/Textures";
                Directory.CreateDirectory(Path.Combine(Application.dataPath, "..", matDir));

                var shDiorama = Shader.Find("Overcooked/WrmStylizedDiorama");
                var shTerrain = Shader.Find("Overcooked/WrmStylizedTerrain");
                var shWater = Shader.Find("Overcooked/WrmStylizedWater");
                if (shDiorama == null || shTerrain == null || shWater == null)
                    throw new InvalidOperationException($"Custom WRM shader missing: diorama={shDiorama!=null} terrain={shTerrain!=null} water={shWater!=null}");

                // 1. Base Diorama template (also ensures shader is always included in player builds!)
                SaveMat($"{matDir}/WrmDioramaBase.mat", shDiorama, m =>
                {
                    m.SetColor("_BaseColor", Color.white);
                    m.SetFloat("_Smoothness", 0.28f);
                    m.SetFloat("_VertexColorStrength", 0.82f);
                    m.SetFloat("_RimStrength", 0.16f);
                    m.SetFloat("_WindStrength", 0f);
                });

                // 2. Terrain template with Grass + Cliff strata textures
                SaveMat($"{matDir}/WrmTerrainMain.mat", shTerrain, m =>
                {
                    m.SetTexture("_GrassMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_Grass_BaseColor.png"));
                    m.SetTexture("_GrassNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_Grass_Normal.png"));
                    m.SetTexture("_CliffMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_CliffRock_BaseColor.png"));
                    m.SetTexture("_CliffNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_CliffRock_Normal.png"));
                    m.SetColor("_BaseColor", new Color(0.48f, 0.77f, 0.34f, 1f));
                    m.SetColor("_SunlitColor", new Color(0.72f, 0.89f, 0.44f, 1f));
                    m.SetColor("_CliffColor", new Color(0.73f, 0.55f, 0.36f, 1f));
                    m.SetColor("_ShoreSandColor", new Color(0.96f, 0.86f, 0.62f, 1f));
                    m.SetFloat("_TopTile", 0.28f);
                    m.SetFloat("_CliffTile", 0.36f);
                    m.SetFloat("_BumpScale", 0.72f);
                    m.SetFloat("_VertexColorStrength", 0.92f);
                });

                // 3. Beach Sand Islets template
                SaveMat($"{matDir}/WrmTerrainBeachSand.mat", shTerrain, m =>
                {
                    m.SetTexture("_GrassMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_SandBeach_BaseColor.png"));
                    m.SetTexture("_GrassNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_SandBeach_Normal.png"));
                    m.SetTexture("_CliffMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_SandBeach_BaseColor.png"));
                    m.SetTexture("_CliffNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_SandBeach_Normal.png"));
                    m.SetColor("_BaseColor", new Color(0.96f, 0.86f, 0.62f, 1f));
                    m.SetColor("_SunlitColor", new Color(0.99f, 0.92f, 0.72f, 1f));
                    m.SetColor("_CliffColor", new Color(0.86f, 0.72f, 0.49f, 1f));
                    m.SetColor("_ShoreSandColor", new Color(0.86f, 0.72f, 0.49f, 1f));
                    m.SetFloat("_TopTile", 0.34f);
                    m.SetFloat("_CliffTile", 0.34f);
                    m.SetFloat("_BumpScale", 0.52f);
                    m.SetFloat("_VertexColorStrength", 0.95f);
                });

                // 3b. Winter Seasonal Snow & Glacier Cliff Terrain template
                ConfigureWrmTexturePair(texDir, "T_WM_WinterSnow");
                ConfigureWrmTexturePair(texDir, "T_WM_WinterIceCliff");
                SaveMat($"{matDir}/WrmTerrainWinterSnow.mat", shTerrain, m =>
                {
                    m.SetTexture("_GrassMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_WinterSnow_BaseColor.png"));
                    m.SetTexture("_GrassNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_WinterSnow_Normal.png"));
                    m.SetTexture("_CliffMap", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_WinterIceCliff_BaseColor.png"));
                    m.SetTexture("_CliffNormal", AssetDatabase.LoadAssetAtPath<Texture2D>($"{texDir}/T_WM_WinterIceCliff_Normal.png"));
                    m.SetColor("_BaseColor", new Color(0.80f, 0.89f, 0.96f, 1f));
                    m.SetColor("_SunlitColor", new Color(0.93f, 0.97f, 1.00f, 1f));
                    m.SetColor("_CliffColor", new Color(0.42f, 0.68f, 0.92f, 1f));
                    m.SetColor("_ShoreSandColor", new Color(0.62f, 0.86f, 0.96f, 1f));
                    m.SetFloat("_TopTile", 0.24f);
                    m.SetFloat("_CliffTile", 0.34f);
                    m.SetFloat("_BumpScale", 0.64f);
                    m.SetFloat("_CliffSlopeStart", 0.56f);
                    m.SetFloat("_CliffSlopeEnd", 0.82f);
                    m.SetFloat("_ShoreHeight", 0.06f);
                    m.SetFloat("_VertexColorStrength", 0.86f);
                    m.SetFloat("_Smoothness", 0.24f);
                    m.SetColor("_ShadowTint", new Color(0.44f, 0.60f, 0.88f, 1f));
                });

                // 4. Animated Diorama Stylized Ocean Water template (vibrant Link's Awakening / OC2 turquoise!)
                SaveMat($"{matDir}/WrmStylizedWater.mat", shWater, m =>
                {
                    m.SetColor("_ShallowColor", new Color(0.35f, 0.89f, 0.91f, 1f));
                    m.SetColor("_MidColor", new Color(0.16f, 0.65f, 0.86f, 1f));
                    m.SetColor("_DeepColor", new Color(0.10f, 0.46f, 0.74f, 1f));
                    m.SetColor("_FoamColor", new Color(0.97f, 0.995f, 1.00f, 1f));
                    m.SetFloat("_DepthMax", 2.3f);
                    m.SetFloat("_FoamWidth", 0.44f);
                    m.SetFloat("_WaveSpeed", 0.34f);
                    m.SetFloat("_WaveScale", 0.26f);
                    m.SetFloat("_SparkleStrength", 0.42f);
                });

                // 5. Sparkling Inland Pond / River Water template (thin crisp shore foam, vivid turquoise!)
                SaveMat($"{matDir}/WrmPondWater.mat", shWater, m =>
                {
                    m.SetColor("_ShallowColor", new Color(0.34f, 0.87f, 0.90f, 1f));
                    m.SetColor("_MidColor", new Color(0.18f, 0.66f, 0.84f, 1f));
                    m.SetColor("_DeepColor", new Color(0.12f, 0.50f, 0.72f, 1f));
                    m.SetColor("_FoamColor", new Color(0.96f, 0.995f, 1.00f, 1f));
                    m.SetFloat("_DepthMax", 0.85f);
                    m.SetFloat("_FoamWidth", 0.10f);
                    m.SetFloat("_WaveSpeed", 0.40f);
                    m.SetFloat("_WaveScale", 0.52f);
                    m.SetFloat("_SparkleStrength", 0.48f);
                });

                // 6. Build-safe Soft Atmospheric Particle template (cherry petals, fireflies, smoke, starlight!)
                var shPart = Shader.Find("Universal Render Pipeline/Particles/Unlit");
                if (shPart != null)
                {
                    SaveMat($"{matDir}/WrmSoftParticle.mat", shPart, m =>
                    {
                        m.SetColor("_BaseColor", Color.white);
                        m.SetFloat("_Surface", 1f);
                        m.SetFloat("_Blend", 0f);
                        m.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
                        m.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
                        m.SetInt("_ZWrite", 0);
                        m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                        m.renderQueue = 3100;
                    });
                }

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                Debug.Log("[WRM] OK GenerateWorldMapMaterials");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL GenerateWorldMapMaterials: {ex}");
                EditorApplication.Exit(1);
            }
        }

        public static void ConfigureWorldMapHudSprites()
        {
            try
            {
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                const string dir = "Assets/Resources/Sprites/WorldMapHud";
                var borders = new (string file, Vector4 border)[]
                {
                    ("wm_wood_topbar.png", new Vector4(32, 24, 32, 22)),
                    ("wm_parchment_card.png", new Vector4(40, 38, 40, 36)),
                    ("wm_wood_tray.png", new Vector4(26, 22, 26, 20)),
                    ("wm_star_plaque.png", new Vector4(36, 22, 36, 20)),
                    ("wm_badge_ribbon.png", new Vector4(24, 13, 24, 12)),
                    ("wm_accent_pill.png", new Vector4(12, 12, 12, 12)),
                    ("wm_tab_idle.png", new Vector4(26, 20, 26, 18)),
                    ("wm_tab_active.png", new Vector4(26, 20, 26, 18)),
                    ("wm_tab_pressed.png", new Vector4(26, 18, 26, 18)),
                    ("wm_btn_emerald.png", new Vector4(26, 24, 26, 20)),
                    ("wm_btn_blue.png", new Vector4(26, 24, 26, 20)),
                    ("wm_btn_coral.png", new Vector4(26, 24, 26, 20)),
                    ("wm_btn_slate.png", new Vector4(24, 20, 24, 18)),
                    ("wm_btn_disabled.png", new Vector4(26, 24, 26, 20)),
                    ("wm_btn_pill_sm.png", new Vector4(18, 12, 18, 11)),
                };

                int configured = 0;
                foreach (var entry in borders)
                {
                    string assetPath = $"{dir}/{entry.file}";
                    var imp = AssetImporter.GetAtPath(assetPath) as TextureImporter;
                    if (imp == null)
                    {
                        Debug.LogWarning($"[WRM] Missing HUD sprite: {assetPath}");
                        continue;
                    }
                    imp.textureType = TextureImporterType.Sprite;
                    imp.spriteImportMode = SpriteImportMode.Single;
                    imp.spritePixelsPerUnit = 100f;
                    imp.spriteBorder = entry.border;
                    imp.mipmapEnabled = false;
                    imp.alphaIsTransparency = true;
                    imp.filterMode = FilterMode.Bilinear;
                    imp.wrapMode = TextureWrapMode.Clamp;
                    imp.textureCompression = TextureImporterCompression.Uncompressed;
                    imp.SaveAndReimport();
                    configured++;
                }

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                Debug.Log($"[WRM] OK ConfigureWorldMapHudSprites ({configured}/{borders.Length})");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL ConfigureWorldMapHudSprites: {ex}");
                EditorApplication.Exit(1);
            }
        }

        private static void ConfigureWrmTexturePair(string texDir, string prefix)
        {
            string[] files = { $"{texDir}/{prefix}_BaseColor.png", $"{texDir}/{prefix}_Normal.png" };
            for (int i = 0; i < files.Length; i++)
            {
                bool isNormal = i == 1;
                var imp = AssetImporter.GetAtPath(files[i]) as TextureImporter;
                if (imp == null) continue;
                bool changed = false;
                var wantType = isNormal ? TextureImporterType.NormalMap : TextureImporterType.Default;
                if (imp.textureType != wantType) { imp.textureType = wantType; changed = true; }
                if (imp.wrapMode != TextureWrapMode.Repeat) { imp.wrapMode = TextureWrapMode.Repeat; changed = true; }
                if (imp.anisoLevel != 8) { imp.anisoLevel = 8; changed = true; }
                if (!isNormal && !imp.sRGBTexture) { imp.sRGBTexture = true; changed = true; }
                if (changed) imp.SaveAndReimport();
            }
        }

        private static void SaveMat(string assetPath, Shader shader, Action<Material> configure)
        {
            var mat = AssetDatabase.LoadAssetAtPath<Material>(assetPath);
            if (mat == null)
            {
                mat = new Material(shader);
                configure(mat);
                AssetDatabase.CreateAsset(mat, assetPath);
            }
            else
            {
                mat.shader = shader;
                configure(mat);
                EditorUtility.SetDirty(mat);
            }
        }

        public static void PrepareWorldMapRemaster()
        {
            ReimportWorldMapAssets();
            GenerateWorldMapMaterials();
            if (File.Exists(Path.Combine(Application.dataPath, "..", "Assets/Art/Models/WorldMap/WrmCalibrationProbe.fbx")))
            {
                VerifyRoundTrip();
            }
            Debug.Log("[WRM] OK PrepareWorldMapRemaster");
        }

        public static void ReimportWorldMapAssets()
        {
            try
            {
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                string[] paths =
                {
                    "Assets/Art/Models/WorldMap/WorldMapConnected.fbx",
                    "Assets/Art/Models/WorldMap/FoodTruck.fbx",
                    "Assets/Art/Models/WorldMap/TruckPontoons.fbx",
                    "Assets/Art/Models/Winter/WinterWorldMapIsland.fbx"
                };
                foreach (var p in paths)
                {
                    if (File.Exists(Path.Combine(Application.dataPath, "..", p)))
                    {
                        var importer = AssetImporter.GetAtPath(p) as ModelImporter;
                        if (importer != null)
                        {
                            // Keep meshes readable for WorldMapDirector triangle grounding pass!
                            importer.isReadable = true;
                            importer.importNormals = ModelImporterNormals.Import;
                            importer.importTangents = ModelImporterTangents.CalculateMikk;
                            importer.SaveAndReimport();
                            Debug.Log($"[WRM] Reimported {p} (isReadable=true)");
                        }
                    }
                }
                AssetDatabase.SaveAssets();
                Debug.Log("[WRM] OK ReimportWorldMapAssets");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL ReimportWorldMapAssets: {ex}");
                EditorApplication.Exit(1);
            }
        }

        private static void RenderCameraToPng(Camera cam, string path)
        {
            var rt = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, false);
            var prevTarget = cam.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                cam.targetTexture = rt;
                var req = new UniversalRenderPipeline.SingleCameraRequest { destination = rt };
                if (RenderPipeline.SupportsRenderRequest(cam, req))
                    RenderPipeline.SubmitRenderRequest(cam, req);
                else
                    cam.Render();

                RenderTexture.active = rt;
                tex.ReadPixels(new Rect(0, 0, CaptureWidth, CaptureHeight), 0, 0, false);
                tex.Apply(false);
                File.WriteAllBytes(path, tex.EncodeToPNG());
            }
            finally
            {
                cam.targetTexture = prevTarget;
                RenderTexture.active = prevActive;
                RenderTexture.ReleaseTemporary(rt);
                UnityEngine.Object.DestroyImmediate(tex);
            }
        }

        private static string GetArg(string flag, string fallback)
        {
            var args = Environment.GetCommandLineArgs();
            int idx = Array.IndexOf(args, flag);
            if (idx >= 0 && idx + 1 < args.Length) return args[idx + 1];
            return fallback;
        }
    }

    public static class WrmBuild
    {
        public static void BuildWindows()
        {
            try
            {
                string outDir = GetArg("-wrm-build-out", Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..", "..", "worldmap_remaster", "validation", "windows_build")));
                Directory.CreateDirectory(outDir);

                string[] scenes = EditorBuildSettings.scenes
                    .Where(s => s.enabled)
                    .Select(s => s.path)
                    .ToArray();
                if (scenes.Length == 0 || scenes[0] != "Assets/Scenes/WorldMapScene.unity")
                    throw new InvalidOperationException("WorldMapScene.unity must be the first enabled scene.");

                string exePath = Path.Combine(outDir, "Overcooked2URP.exe");
                var opts = new BuildPlayerOptions
                {
                    scenes = scenes,
                    locationPathName = exePath,
                    target = BuildTarget.StandaloneWindows64,
                    options = BuildOptions.Development
                };
                BuildSummary summary = BuildPipeline.BuildPlayer(opts).summary;
                if (summary.result != BuildResult.Succeeded)
                    throw new InvalidOperationException($"Build failed: {summary.result} (errors={summary.totalErrors})");

                Debug.Log($"[WRM] OK BuildWindows exe={exePath} bytes={summary.totalSize} warnings={summary.totalWarnings}");
            }
            catch (Exception ex)
            {
                Debug.LogError($"[WRM] FAIL BuildWindows: {ex}");
                EditorApplication.Exit(1);
            }
        }

        private static string GetArg(string flag, string fallback)
        {
            var args = Environment.GetCommandLineArgs();
            int idx = Array.IndexOf(args, flag);
            if (idx >= 0 && idx + 1 < args.Length) return args[idx + 1];
            return fallback;
        }
    }
}
