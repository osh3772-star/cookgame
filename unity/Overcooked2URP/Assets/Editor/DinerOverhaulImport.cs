using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace Overcooked.Editor
{
    /// <summary>
    /// End-to-end automated Unity 6.3 URP importer & wirer for the 100x Customer Overhaul:
    /// - Configures all baked 2K/1K PBR textures (BaseColor sRGB, NormalMap, MetallicSmoothness).
    /// - Creates crisp URP Lit materials (including HDR emissive Miner Headlamp Glow & Bistro variants).
    /// - Configures Generic rigs, looping IdleDiner/CheerDiner clips, and remaps every material
    ///   slot across all 13 upgraded customer FBXs.
    /// - Rebuilds DinerAnimator.controller + AlienDinerAnimator.controller + WinterSantaAnimator.controller.
    /// - Wires new customer prefabs, variant materials, and controllers into per-world Oc2WorldEnv shards
    ///   without bloating Oc2AssetCatalog.asset (respects CatalogShardingTests).
    /// </summary>
    public static class DinerOverhaulImport
    {
        private const string DinersDir = "Assets/Art/Models/Diners";
        private const string TexDir = DinersDir + "/Textures";
        private const string MatDir = DinersDir + "/Materials";
        private const string WinterDir = "Assets/Art/Models/Winter";
        private const string AnimDir = "Assets/Art/Animations";
        private const string OverridesDir = "Assets/Resources/DinerOverrides";
        private const string CatalogDir = "Assets/Resources/Catalog";
        private const string CoreCatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";

        [MenuItem("Overcooked/Tools/Import & Wire 100x Customers")]
        public static void RunFromMenu()
        {
            RunInternal();
        }

        public static void Run()
        {
            try
            {
                RunInternal();
                Debug.Log("[DinerOverhaulImport] SUCCESS");
                EditorApplication.Exit(0);
            }
            catch (Exception e)
            {
                Debug.LogError("[DinerOverhaulImport] FAILED: " + e);
                EditorApplication.Exit(1);
            }
        }

        private static void RunInternal()
        {
            EnsureFolder(MatDir);
            EnsureFolder(OverridesDir);
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            ConfigureAllTextures();
            var mats = BuildAllMaterials();
            ConfigureAllModels(mats);

            var dinerCtrl = BuildDinerController(
                AnimDir + "/DinerAnimator.controller",
                DinersDir + "/SeatedCaramelVisitor.fbx");
            var alienCtrl = BuildDinerController(
                AnimDir + "/AlienDinerAnimator.controller",
                DinersDir + "/AlienDinerGreen.fbx");
            var santaCtrl = BuildDinerController(
                AnimDir + "/WinterSantaAnimator.controller",
                WinterDir + "/WinterSantaNpc.fbx");

            BuildPerModelOverrideControllers(dinerCtrl);
            WireCatalogShards(mats, dinerCtrl, alienCtrl, santaCtrl);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
            Debug.Log("[DinerOverhaulImport] All 13 customer assets, PBR materials, override controllers, and shards wired.");
        }

        private static void EnsureFolder(string assetPath)
        {
            if (AssetDatabase.IsValidFolder(assetPath)) return;
            string parent = Path.GetDirectoryName(assetPath).Replace("\\", "/");
            string leaf = Path.GetFileName(assetPath);
            if (!AssetDatabase.IsValidFolder(parent)) EnsureFolder(parent);
            AssetDatabase.CreateFolder(parent, leaf);
        }

        private static void ConfigureAllTextures()
        {
            string[] guids = AssetDatabase.FindAssets("t:Texture2D", new[] { TexDir });
            foreach (string g in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(g);
                if (!path.EndsWith(".png", StringComparison.OrdinalIgnoreCase)) continue;
                var imp = AssetImporter.GetAtPath(path) as TextureImporter;
                if (imp == null) continue;

                string file = Path.GetFileName(path);
                if (file.StartsWith("KidVisitor_", StringComparison.OrdinalIgnoreCase)) continue;

                bool isNormal = file.IndexOf("_Normal", StringComparison.OrdinalIgnoreCase) >= 0;
                bool isMS = file.IndexOf("_MetallicSmoothness", StringComparison.OrdinalIgnoreCase) >= 0;
                bool isHero2k = file.IndexOf("BistroGourmet", StringComparison.OrdinalIgnoreCase) >= 0 && !isNormal && !isMS;

                bool dirty = false;
                var targetType = isNormal ? TextureImporterType.NormalMap : TextureImporterType.Default;
                if (imp.textureType != targetType) { imp.textureType = targetType; dirty = true; }

                bool wantSrgb = !isNormal && !isMS;
                if (imp.sRGBTexture != wantSrgb) { imp.sRGBTexture = wantSrgb; dirty = true; }

                int wantMax = isHero2k ? 2048 : 1024;
                if (imp.maxTextureSize != wantMax) { imp.maxTextureSize = wantMax; dirty = true; }

                if (!imp.mipmapEnabled) { imp.mipmapEnabled = true; dirty = true; }
                if (imp.alphaIsTransparency) { imp.alphaIsTransparency = false; dirty = true; }
                if (imp.textureCompression != TextureImporterCompression.Compressed)
                {
                    imp.textureCompression = TextureImporterCompression.Compressed;
                    dirty = true;
                }

                if (dirty) imp.SaveAndReimport();
            }
        }

        private static Material CreateOrUpdateUrpLit(
            string matFileName,
            string baseTexFile = null,
            string normalTexFile = null,
            string msTexFile = null,
            Color? baseColor = null,
            float metallic = 0f,
            float smoothness = 0.35f,
            float bumpScale = 0.72f,
            Color? emissionColor = null)
        {
            string matPath = $"{MatDir}/{matFileName}.mat";
            Shader lit = Shader.Find("Universal Render Pipeline/Lit");
            if (lit == null) throw new InvalidOperationException("URP Lit shader not found.");

            var mat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
            if (mat == null)
            {
                mat = new Material(lit);
                AssetDatabase.CreateAsset(mat, matPath);
            }
            else if (mat.shader != lit)
            {
                mat.shader = lit;
            }

            Color col = baseColor ?? Color.white;
            mat.SetColor("_BaseColor", col);
            mat.SetColor("_Color", col);

            Texture2D bcTex = string.IsNullOrEmpty(baseTexFile)
                ? null : AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexDir}/{baseTexFile}");
            Texture2D nrmTex = string.IsNullOrEmpty(normalTexFile)
                ? null : AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexDir}/{normalTexFile}");
            Texture2D msTex = string.IsNullOrEmpty(msTexFile)
                ? null : AssetDatabase.LoadAssetAtPath<Texture2D>($"{TexDir}/{msTexFile}");

            mat.SetTexture("_BaseMap", bcTex);
            mat.SetTexture("_MainTex", bcTex);

            if (nrmTex != null)
            {
                mat.SetTexture("_BumpMap", nrmTex);
                mat.SetFloat("_BumpScale", bumpScale);
                mat.EnableKeyword("_NORMALMAP");
            }
            else
            {
                mat.SetTexture("_BumpMap", null);
                mat.DisableKeyword("_NORMALMAP");
            }

            if (msTex != null)
            {
                mat.SetTexture("_MetallicGlossMap", msTex);
                mat.SetFloat("_Smoothness", smoothness);
                mat.SetFloat("_Metallic", 1f);
                mat.EnableKeyword("_METALLICSPECGLOSSMAP");
            }
            else
            {
                mat.SetTexture("_MetallicGlossMap", null);
                mat.SetFloat("_Metallic", metallic);
                mat.SetFloat("_Smoothness", smoothness);
                mat.DisableKeyword("_METALLICSPECGLOSSMAP");
            }

            if (emissionColor.HasValue)
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", emissionColor.Value);
                mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            else
            {
                mat.DisableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", Color.black);
            }

            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static Dictionary<string, Material> BuildAllMaterials()
        {
            var m = new Dictionary<string, Material>(StringComparer.OrdinalIgnoreCase);

            // Textured PBR hero customer materials (tuned matte Pixar clay/wool smoothness for crisp URP sun readability)
            m["BistroGourmet"] = CreateOrUpdateUrpLit(
                "Diner_BistroGourmet",
                "Diner_BistroGourmet_BaseColor.png",
                "Diner_BistroGourmet_Normal.png",
                "Diner_BistroGourmet_MetallicSmoothness.png",
                smoothness: 0.36f, bumpScale: 0.72f);

            m["BistroGourmetBlue"] = CreateOrUpdateUrpLit(
                "Diner_BistroGourmet_Blue",
                "Diner_BistroGourmet_Blue_BaseColor.png",
                "Diner_BistroGourmet_Normal.png",
                "Diner_BistroGourmet_MetallicSmoothness.png",
                smoothness: 0.36f, bumpScale: 0.72f);

            m["BistroGourmetSage"] = CreateOrUpdateUrpLit(
                "Diner_BistroGourmet_Sage",
                "Diner_BistroGourmet_Sage_BaseColor.png",
                "Diner_BistroGourmet_Normal.png",
                "Diner_BistroGourmet_MetallicSmoothness.png",
                smoothness: 0.36f, bumpScale: 0.72f);

            m["QuarryMiner"] = CreateOrUpdateUrpLit(
                "Diner_QuarryMiner",
                "Diner_QuarryMiner_BaseColor.png",
                "Diner_QuarryMiner_Normal.png",
                "Diner_QuarryMiner_MetallicSmoothness.png",
                smoothness: 0.45f, bumpScale: 0.65f);

            m["QuarryMinerGreen"] = CreateOrUpdateUrpLit(
                "Diner_QuarryMiner_Green",
                "Diner_QuarryMiner_Green_BaseColor.png",
                "Diner_QuarryMiner_Normal.png",
                "Diner_QuarryMiner_MetallicSmoothness.png",
                smoothness: 0.45f, bumpScale: 0.65f);

            m["CastleBear"] = CreateOrUpdateUrpLit(
                "Diner_CastleBear",
                "CastleBearGuest_BaseColor.png",
                "CastleBearGuest_Normal.png",
                "CastleBearGuest_MetallicSmoothness.png",
                smoothness: 0.50f, bumpScale: 0.60f);

            m["BistroBear"] = CreateOrUpdateUrpLit(
                "Diner_BistroBear",
                "BistroBearDiner_BaseColor.png",
                "BistroBearDiner_Normal.png",
                "BistroBearDiner_MetallicSmoothness.png",
                smoothness: 0.48f, bumpScale: 0.60f);

            m["CastleFox"] = CreateOrUpdateUrpLit(
                "Diner_CastleFox",
                "CastleFoxGuest_BaseColor.png",
                "CastleFoxGuest_Normal.png",
                "CastleFoxGuest_MetallicSmoothness.png",
                smoothness: 0.50f, bumpScale: 0.60f);

            m["AlienGreen"] = CreateOrUpdateUrpLit(
                "Diner_AlienGreen",
                "AlienDinerGreen_BaseColor.png",
                "AlienDinerGreen_Normal.png",
                "AlienDinerGreen_MetallicSmoothness.png",
                smoothness: 0.56f, bumpScale: 0.55f);

            m["AlienPurple"] = CreateOrUpdateUrpLit(
                "Diner_AlienPurple",
                "AlienDinerPurple_BaseColor.png",
                "AlienDinerPurple_Normal.png",
                "AlienDinerPurple_MetallicSmoothness.png",
                smoothness: 0.56f, bumpScale: 0.55f);

            m["FlotationSwimmer"] = CreateOrUpdateUrpLit(
                "Diner_FlotationSwimmer",
                "FlotationTubeVisitor_BaseColor.png",
                "FlotationTubeVisitor_Normal.png",
                "FlotationTubeVisitor_MetallicSmoothness.png",
                smoothness: 0.44f, bumpScale: 0.60f);

            m["BistroGranny"] = CreateOrUpdateUrpLit(
                "Diner_BistroGranny",
                "BistroGrannyDiner_BaseColor.png",
                "BistroGrannyDiner_Normal.png",
                "BistroGrannyDiner_MetallicSmoothness.png",
                smoothness: 0.48f, bumpScale: 0.58f);

            m["SkyAviator"] = CreateOrUpdateUrpLit(
                "Diner_SkyAviator",
                "SkyAviatorDiner_BaseColor.png",
                "SkyAviatorDiner_Normal.png",
                "SkyAviatorDiner_MetallicSmoothness.png",
                smoothness: 0.48f, bumpScale: 0.62f);

            m["WinterSanta"] = CreateOrUpdateUrpLit(
                "WinterSantaNpc",
                "WinterSantaNpc_BaseColor.png",
                "WinterSantaNpc_Normal.png",
                "WinterSantaNpc_MetallicSmoothness.png",
                smoothness: 0.38f, bumpScale: 0.55f);

            // Solid PBR prop & accessory materials
            m["MinerHeadlampBrass"] = CreateOrUpdateUrpLit(
                "Diner_MinerHeadlampBrass", baseColor: new Color(0.84f, 0.62f, 0.22f), metallic: 0.88f, smoothness: 0.72f);
            m["MinerHeadlampGlow"] = CreateOrUpdateUrpLit(
                "Diner_MinerHeadlampGlow", baseColor: new Color(1.0f, 0.95f, 0.72f), metallic: 0.0f, smoothness: 0.90f,
                emissionColor: new Color(2.6f, 2.15f, 0.95f, 1f));
            m["MineBenchWood"] = CreateOrUpdateUrpLit(
                "Diner_MineBenchWood", baseColor: new Color(0.45f, 0.28f, 0.16f), metallic: 0.0f, smoothness: 0.28f);
            m["MineBenchWoodDark"] = CreateOrUpdateUrpLit(
                "Diner_MineBenchWoodDark", baseColor: new Color(0.26f, 0.16f, 0.09f), metallic: 0.0f, smoothness: 0.24f);
            m["MineBenchIron"] = CreateOrUpdateUrpLit(
                "Diner_MineBenchIron", baseColor: new Color(0.22f, 0.24f, 0.27f), metallic: 0.85f, smoothness: 0.58f);
            m["GondolaWood"] = CreateOrUpdateUrpLit(
                "Diner_GondolaChairWood", baseColor: new Color(0.62f, 0.38f, 0.19f), metallic: 0.0f, smoothness: 0.48f);
            m["GondolaVelvet"] = CreateOrUpdateUrpLit(
                "Diner_GondolaChairVelvet", baseColor: new Color(0.76f, 0.16f, 0.18f), metallic: 0.0f, smoothness: 0.22f);
            m["GondolaBrass"] = CreateOrUpdateUrpLit(
                "Diner_GondolaChairBrass", baseColor: new Color(0.92f, 0.72f, 0.25f), metallic: 0.88f, smoothness: 0.74f);
            m["SantaHatVelvet"] = CreateOrUpdateUrpLit(
                "WinterSantaHatVelvet", baseColor: new Color(0.74f, 0.07f, 0.09f), metallic: 0.0f, smoothness: 0.26f);
            m["SantaHatFleece"] = CreateOrUpdateUrpLit(
                "WinterSantaHatFleece", baseColor: new Color(0.96f, 0.94f, 0.91f), metallic: 0.0f, smoothness: 0.14f);

            return m;
        }

        private static Material ResolveMaterialForName(string fbxPath, string embeddedName, Dictionary<string, Material> mats)
        {
            string n = embeddedName ?? string.Empty;
            // Specific accessory/prop matches first
            if (n.IndexOf("HeadlampGlow", StringComparison.OrdinalIgnoreCase) >= 0) return mats["MinerHeadlampGlow"];
            if (n.IndexOf("HeadlampBrass", StringComparison.OrdinalIgnoreCase) >= 0) return mats["MinerHeadlampBrass"];
            if (n.IndexOf("MineBenchWoodDark", StringComparison.OrdinalIgnoreCase) >= 0) return mats["MineBenchWoodDark"];
            if (n.IndexOf("MineBenchWood", StringComparison.OrdinalIgnoreCase) >= 0) return mats["MineBenchWood"];
            if (n.IndexOf("MineBenchIron", StringComparison.OrdinalIgnoreCase) >= 0) return mats["MineBenchIron"];
            if (n.IndexOf("HoneyOak", StringComparison.OrdinalIgnoreCase) >= 0) return mats["GondolaWood"];
            if (n.IndexOf("CrimsonVelvet", StringComparison.OrdinalIgnoreCase) >= 0) return mats["GondolaVelvet"];
            if (n.IndexOf("BrassTrim", StringComparison.OrdinalIgnoreCase) >= 0) return mats["GondolaBrass"];
            if (n.IndexOf("SantaHatVelvet", StringComparison.OrdinalIgnoreCase) >= 0) return mats["SantaHatVelvet"];
            if (n.IndexOf("SantaHatFleece", StringComparison.OrdinalIgnoreCase) >= 0) return mats["SantaHatFleece"];

            // Character body matches
            if (n.IndexOf("SkyGourmetBlue", StringComparison.OrdinalIgnoreCase) >= 0) return mats["BistroGourmetBlue"];
            if (n.IndexOf("QuarryMiner_Green", StringComparison.OrdinalIgnoreCase) >= 0) return mats["QuarryMinerGreen"];
            if (n.IndexOf("QuarryMiner", StringComparison.OrdinalIgnoreCase) >= 0) return mats["QuarryMiner"];
            if (n.IndexOf("BistroGourmet", StringComparison.OrdinalIgnoreCase) >= 0) return mats["BistroGourmet"];
            if (n.IndexOf("CastleBear", StringComparison.OrdinalIgnoreCase) >= 0) return mats["CastleBear"];
            if (n.IndexOf("BistroBear", StringComparison.OrdinalIgnoreCase) >= 0) return mats["BistroBear"];
            if (n.IndexOf("CastleFox", StringComparison.OrdinalIgnoreCase) >= 0) return mats["CastleFox"];
            if (n.IndexOf("AlienDinerGreen", StringComparison.OrdinalIgnoreCase) >= 0) return mats["AlienGreen"];
            if (n.IndexOf("AlienDinerPurple", StringComparison.OrdinalIgnoreCase) >= 0) return mats["AlienPurple"];
            if (n.IndexOf("FlotationTube", StringComparison.OrdinalIgnoreCase) >= 0) return mats["FlotationSwimmer"];
            if (n.IndexOf("BistroGranny", StringComparison.OrdinalIgnoreCase) >= 0) return mats["BistroGranny"];
            if (n.IndexOf("SkyAviator", StringComparison.OrdinalIgnoreCase) >= 0) return mats["SkyAviator"];
            if (n.IndexOf("WinterSanta", StringComparison.OrdinalIgnoreCase) >= 0) return mats["WinterSanta"];

            // Fallback by FBX filename
            string file = Path.GetFileNameWithoutExtension(fbxPath);
            if (file.Equals("SeatedCaramelVisitor", StringComparison.OrdinalIgnoreCase)) return mats["BistroGourmet"];
            if (file.Equals("MinerVisitor", StringComparison.OrdinalIgnoreCase)) return mats["QuarryMiner"];
            if (file.Equals("MinerWoodBench", StringComparison.OrdinalIgnoreCase)) return mats["QuarryMinerGreen"];
            if (file.Equals("FlotationTubeVisitor", StringComparison.OrdinalIgnoreCase)) return mats["FlotationSwimmer"];
            if (file.Equals("CastleBearGuest", StringComparison.OrdinalIgnoreCase)) return mats["CastleBear"];
            if (file.Equals("CastleFoxGuest", StringComparison.OrdinalIgnoreCase)) return mats["CastleFox"];
            if (file.Equals("AlienDinerGreen", StringComparison.OrdinalIgnoreCase)) return mats["AlienGreen"];
            if (file.Equals("AlienDinerPurple", StringComparison.OrdinalIgnoreCase)) return mats["AlienPurple"];
            if (file.Equals("BistroGrannyDiner", StringComparison.OrdinalIgnoreCase)) return mats["BistroGranny"];
            if (file.Equals("SkyAviatorDiner", StringComparison.OrdinalIgnoreCase)) return mats["SkyAviator"];
            if (file.Equals("WinterSantaNpc", StringComparison.OrdinalIgnoreCase)) return mats["WinterSanta"];
            return null;
        }

        private static void ConfigureAllModels(Dictionary<string, Material> mats)
        {
            string[] fbxs =
            {
                DinersDir + "/SeatedCaramelVisitor.fbx",
                DinersDir + "/MinerVisitor.fbx",
                DinersDir + "/MinerWoodBench.fbx",
                DinersDir + "/FlotationTubeVisitor.fbx",
                DinersDir + "/DinerTableVisitors.fbx",
                DinersDir + "/GondolaSeats.fbx",
                DinersDir + "/CastleBearGuest.fbx",
                DinersDir + "/CastleFoxGuest.fbx",
                DinersDir + "/AlienDinerGreen.fbx",
                DinersDir + "/AlienDinerPurple.fbx",
                DinersDir + "/BistroGrannyDiner.fbx",
                DinersDir + "/SkyAviatorDiner.fbx",
                WinterDir + "/WinterSantaNpc.fbx",
            };

            foreach (string path in fbxs)
            {
                var imp = AssetImporter.GetAtPath(path) as ModelImporter;
                if (imp == null)
                {
                    Debug.LogWarning("[DinerOverhaulImport] Missing FBX: " + path);
                    continue;
                }

                imp.animationType = ModelImporterAnimationType.Generic;
                imp.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
                imp.importAnimation = true;
                imp.animationCompression = ModelImporterAnimationCompression.KeyframeReduction;
                imp.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
                imp.materialLocation = ModelImporterMaterialLocation.InPrefab;

                // Ensure all IdleDiner / CheerDiner clips loop smoothly
                var defClips = imp.defaultClipAnimations;
                if (defClips != null && defClips.Length > 0)
                {
                    var clips = new List<ModelImporterClipAnimation>();
                    foreach (var dc in defClips)
                    {
                        var c = new ModelImporterClipAnimation
                        {
                            name = dc.name,
                            takeName = dc.takeName,
                            firstFrame = dc.firstFrame,
                            lastFrame = dc.lastFrame,
                            loopTime = true,
                            loopPose = true,
                        };
                        clips.Add(c);
                    }
                    imp.clipAnimations = clips.ToArray();
                }

                imp.SaveAndReimport();

                // Remap every embedded material in the FBX to our crisp URP Lit PBR materials!
                var subAssets = AssetDatabase.LoadAllAssetsAtPath(path);
                int remapped = 0;
                foreach (var obj in subAssets)
                {
                    if (obj is Material embMat)
                    {
                        var target = ResolveMaterialForName(path, embMat.name, mats);
                        if (target != null)
                        {
                            imp.AddRemap(new AssetImporter.SourceAssetIdentifier(typeof(Material), embMat.name), target);
                            remapped++;
                        }
                    }
                }
                if (remapped > 0) imp.SaveAndReimport();
                Debug.Log($"[DinerOverhaulImport] Configured {Path.GetFileName(path)}: remapped={remapped}, clips={imp.clipAnimations.Length}");
            }
        }

        private static AnimationClip FindClip(string fbxPath, string keyword)
        {
            var assets = AssetDatabase.LoadAllAssetsAtPath(fbxPath);
            AnimationClip fallback = null;
            foreach (var obj in assets)
            {
                if (obj is AnimationClip clip && !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                {
                    if (fallback == null) fallback = clip;
                    if (clip.name.IndexOf(keyword, StringComparison.OrdinalIgnoreCase) >= 0)
                        return clip;
                }
            }
            return fallback;
        }

        private static RuntimeAnimatorController BuildDinerController(string ctrlPath, string sourceFbxPath)
        {
            var idleClip = FindClip(sourceFbxPath, "IdleDiner");
            var cheerClip = FindClip(sourceFbxPath, "CheerDiner") ?? idleClip;
            if (idleClip == null)
            {
                Debug.LogWarning($"[DinerOverhaulImport] No animation clip found in {sourceFbxPath}");
                return AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(ctrlPath);
            }

            // Preserve existing DinerAnimator.controller GUID when updating in place!
            AnimatorController ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(ctrlPath);
            if (ctrl == null)
            {
                ctrl = AnimatorController.CreateAnimatorControllerAtPath(ctrlPath);
            }
            else
            {
                // Clear existing parameters & states cleanly while preserving GUID
                for (int i = ctrl.parameters.Length - 1; i >= 0; i--) ctrl.RemoveParameter(i);
                var sm0 = ctrl.layers[0].stateMachine;
                foreach (var st in sm0.states.ToArray()) sm0.RemoveState(st.state);
            }

            ctrl.AddParameter("IsCheering", AnimatorControllerParameterType.Bool);
            var sm = ctrl.layers[0].stateMachine;
            var idleState = sm.AddState("IdleDiner", new Vector3(240, 40, 0));
            idleState.motion = idleClip;
            sm.defaultState = idleState;

            var cheerState = sm.AddState("CheerDiner", new Vector3(240, 150, 0));
            cheerState.motion = cheerClip;

            var toCheer = idleState.AddTransition(cheerState);
            toCheer.hasExitTime = false;
            toCheer.duration = 0.14f;
            toCheer.AddCondition(AnimatorConditionMode.If, 0f, "IsCheering");

            var toIdle = cheerState.AddTransition(idleState);
            toIdle.hasExitTime = false;
            toIdle.duration = 0.22f;
            toIdle.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsCheering");

            EditorUtility.SetDirty(ctrl);
            Debug.Log($"[DinerOverhaulImport] Built controller {ctrlPath}: idle={idleClip.name}, cheer={cheerClip.name}");
            return ctrl;
        }

        private static void BuildPerModelOverrideControllers(RuntimeAnimatorController baseCtrl)
        {
            if (baseCtrl == null) return;
            var baseIdle = FindClip(DinersDir + "/SeatedCaramelVisitor.fbx", "IdleDiner");
            var baseCheer = FindClip(DinersDir + "/SeatedCaramelVisitor.fbx", "CheerDiner");
            if (baseIdle == null) return;

            string[] fbxs =
            {
                DinersDir + "/SeatedCaramelVisitor.fbx",
                DinersDir + "/MinerVisitor.fbx",
                DinersDir + "/MinerWoodBench.fbx",
                DinersDir + "/FlotationTubeVisitor.fbx",
                DinersDir + "/DinerTableVisitors.fbx",
                DinersDir + "/GondolaSeats.fbx",
                DinersDir + "/CastleBearGuest.fbx",
                DinersDir + "/CastleFoxGuest.fbx",
                DinersDir + "/AlienDinerGreen.fbx",
                DinersDir + "/AlienDinerPurple.fbx",
                DinersDir + "/BistroGrannyDiner.fbx",
                DinersDir + "/SkyAviatorDiner.fbx",
                WinterDir + "/WinterSantaNpc.fbx",
            };

            foreach (string fbxPath in fbxs)
            {
                var idle = FindClip(fbxPath, "IdleDiner");
                var cheer = FindClip(fbxPath, "CheerDiner") ?? idle;
                if (idle == null) continue;

                string stem = Path.GetFileNameWithoutExtension(fbxPath);
                string ovPath = $"{OverridesDir}/{stem}.overrideController";
                var ov = AssetDatabase.LoadAssetAtPath<AnimatorOverrideController>(ovPath);
                if (ov == null)
                {
                    ov = new AnimatorOverrideController(baseCtrl);
                    AssetDatabase.CreateAsset(ov, ovPath);
                }
                else
                {
                    ov.runtimeAnimatorController = baseCtrl;
                }

                var overrides = new List<KeyValuePair<AnimationClip, AnimationClip>>
                {
                    new KeyValuePair<AnimationClip, AnimationClip>(baseIdle, idle)
                };
                if (baseCheer != null && baseCheer != baseIdle)
                {
                    overrides.Add(new KeyValuePair<AnimationClip, AnimationClip>(baseCheer, cheer));
                }
                ov.ApplyOverrides(overrides);
                EditorUtility.SetDirty(ov);
            }
            Debug.Log($"[DinerOverhaulImport] Built {fbxs.Length} per-FBX AnimatorOverrideControllers in {OverridesDir}.");
        }

        private static void WireCatalogShards(
            Dictionary<string, Material> mats,
            RuntimeAnimatorController dinerCtrl,
            RuntimeAnimatorController alienCtrl,
            RuntimeAnimatorController santaCtrl)
        {
            var seatedCaramel = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/SeatedCaramelVisitor.fbx");
            var castleBear = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/CastleBearGuest.fbx");
            var castleFox = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/CastleFoxGuest.fbx");
            var alienGreen = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/AlienDinerGreen.fbx");
            var alienPurple = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/AlienDinerPurple.fbx");
            var granny = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/BistroGrannyDiner.fbx");
            var aviator = AssetDatabase.LoadAssetAtPath<GameObject>(DinersDir + "/SkyAviatorDiner.fbx");
            var blueMat = mats["BistroGourmetBlue"];
            var sageMat = mats["BistroGourmetSage"];

            // Update Core catalog's existing dinerAnimatorController reference (does NOT add any sharded field!)
            var core = AssetDatabase.LoadAssetAtPath<Oc2AssetCatalog>(CoreCatalogPath);
            if (core != null && dinerCtrl != null)
            {
                core.dinerAnimatorController = dinerCtrl;
                EditorUtility.SetDirty(core);
            }

            // Wire per-world shards cleanly (respecting RAM On-Demand shard isolation!)
            void WireShard(string key, Action<Oc2WorldEnvCatalog> apply)
            {
                string path = $"{CatalogDir}/Oc2WorldEnv_{key}.asset";
                var shard = AssetDatabase.LoadAssetAtPath<Oc2WorldEnvCatalog>(path);
                if (shard == null) return;
                apply(shard);
                EditorUtility.SetDirty(shard);
            }

            foreach (string w in new[] { "story-1", "story-2", "story-4", "story-5", "story-7" })
            {
                WireShard(w, s =>
                {
                    if (s.seatedCaramelVisitorFbx == null) s.seatedCaramelVisitorFbx = seatedCaramel;
                    s.bistroGrannyDinerFbx = granny;
                    s.skyAviatorDinerFbx = aviator;
                    s.dinerBistroBlueMat = blueMat;
                    s.dinerBistroSageMat = sageMat;
                });
            }

            WireShard("story-3", s =>
            {
                s.castleBearGuestFbx = castleBear;
                s.castleFoxGuestFbx = castleFox;
                s.bistroGrannyDinerFbx = granny;
                s.skyAviatorDinerFbx = aviator;
                s.dinerBistroBlueMat = blueMat;
                s.dinerBistroSageMat = sageMat;
            });

            foreach (string w in new[] { "story-6", "story-8" })
            {
                WireShard(w, s =>
                {
                    if (s.seatedCaramelVisitorFbx == null) s.seatedCaramelVisitorFbx = seatedCaramel;
                    s.alienDinerGreenFbx = alienGreen;
                    s.alienDinerPurpleFbx = alienPurple;
                    s.bistroGrannyDinerFbx = granny;
                    s.skyAviatorDinerFbx = aviator;
                    s.dinerBistroBlueMat = blueMat;
                    s.dinerBistroSageMat = sageMat;
                    s.alienDinerAnimatorController = alienCtrl;
                });
            }

            WireShard("winter", s =>
            {
                s.santaNpcAnimatorController = santaCtrl;
            });
        }
    }
}
