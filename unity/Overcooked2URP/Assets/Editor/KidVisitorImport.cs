using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

// Unit 3: kid visitor rig import.
// - KidVisitor.fbx (content replaced with the Blender-rigged version:
//   21 humanoid bones, kid_idle/kid_walk) gets a Humanoid avatar and
//   looping clips.
// - Its baked maps are bound through a real material (same fix as the
//   Tripo/classic chefs: FBX-embedded maps do not bind in Unity).
// - A KidVisitorAnimator controller (Idle/Walk on a Speed parameter)
//   is built from the kid clips, and both assets are wired into the
//   catalog next to the other visitor entries, so builders can spawn
//   the kid through the same pattern as the diner visitors
//   (KitchenCourseBuilder assigns catalog controllers to instances).
public static class KidVisitorImport
{
    const string KidPath = "Assets/Art/Models/Diners/KidVisitor.fbx";
    const string BaseTexPath = "Assets/Art/Models/Diners/Textures/KidVisitor_basecolor.png";
    const string NormalTexPath = "Assets/Art/Models/Diners/Textures/KidVisitor_normal.png";
    const string MatPath = "Assets/Art/Models/Diners/KidVisitorMat.mat";
    const string CtrlPath = "Assets/Art/Animations/KidVisitorAnimator.controller";
    const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";
    const string LogPath = "C:/Users/eric5/kid_import_log.txt";
    const string ShotPath = "C:/Users/eric5/kid_shot.png";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[KidImport] " + s);
        try { File.WriteAllLines(LogPath, log); } catch { }
    }

    public static void Run()
    {
        try { RunInner(); }
        catch (Exception e) { L("EXCEPTION: " + e); }
        File.WriteAllLines(LogPath, log);
        EditorApplication.Exit(0);
    }

    static void RunInner()
    {
        ConfigureImport();
        var mat = BuildMaterial();
        if (mat != null) RemapMaterials(mat);
        var ctrl = BuildController();
        WireCatalog(ctrl);
        VerifyAndRender();
        L("DONE");
    }

    static void ConfigureImport()
    {
        var imp = AssetImporter.GetAtPath(KidPath) as ModelImporter;
        if (imp == null) { L("ABORT importer null"); return; }
        imp.animationType = ModelImporterAnimationType.Human;
        imp.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
        imp.importAnimation = true;
        imp.animationCompression = ModelImporterAnimationCompression.Off;
        imp.SaveAndReimport();

        var avatar = AssetDatabase.LoadAssetAtPath<Avatar>(KidPath);
        L("avatar auto: " + (avatar == null ? "NULL" : ("valid=" + avatar.isValid + " human=" + avatar.isHuman)));
        if (avatar == null || !avatar.isValid || !avatar.isHuman)
        {
            var hd = imp.humanDescription;
            hd.human = BuildHumanBones();
            imp.humanDescription = hd;
            imp.SaveAndReimport();
            avatar = AssetDatabase.LoadAssetAtPath<Avatar>(KidPath);
            L("avatar explicit: " + (avatar == null ? "NULL" : ("valid=" + avatar.isValid + " human=" + avatar.isHuman)));
        }

        var clips = imp.defaultClipAnimations;
        if (clips != null && clips.Length > 0)
        {
            var arr = new ModelImporterClipAnimation[clips.Length];
            for (int i = 0; i < clips.Length; i++)
            {
                arr[i] = clips[i];
                string bn = BaseClipName(arr[i].name);
                arr[i].loopTime = (bn == "kid_idle" || bn == "kid_walk");
                L("clip " + arr[i].name + " loop=" + arr[i].loopTime);
            }
            imp.clipAnimations = arr;
            imp.SaveAndReimport();
        }
        else L("WARN no clips");
    }

    static string BaseClipName(string n)
    {
        int idx = n.LastIndexOf('|');
        return idx >= 0 ? n.Substring(idx + 1) : n;
    }

    static HumanBone[] BuildHumanBones()
    {
        var map = new Dictionary<string, string>
        {
            { "hips", "Hips" }, { "spine", "Spine" }, { "chest", "Chest" },
            { "neck", "Neck" }, { "head", "Head" },
            { "clavicle.L", "LeftShoulder" }, { "upper_arm.L", "LeftUpperArm" },
            { "forearm.L", "LeftLowerArm" }, { "hand.L", "LeftHand" },
            { "thigh.L", "LeftUpperLeg" }, { "shin.L", "LeftLowerLeg" },
            { "foot.L", "LeftFoot" }, { "toe.L", "LeftToes" },
            { "clavicle.R", "RightShoulder" }, { "upper_arm.R", "RightUpperArm" },
            { "forearm.R", "RightLowerArm" }, { "hand.R", "RightHand" },
            { "thigh.R", "RightUpperLeg" }, { "shin.R", "RightLowerLeg" },
            { "foot.R", "RightFoot" }, { "toe.R", "RightToes" },
        };
        var list = new List<HumanBone>();
        foreach (var kv in map)
        {
            var hb = new HumanBone { boneName = kv.Key, humanName = kv.Value };
            hb.limit.useDefaultValues = true;
            list.Add(hb);
        }
        return list.ToArray();
    }

    static Material BuildMaterial()
    {
        var baseTex = AssetDatabase.LoadAssetAtPath<Texture2D>(BaseTexPath);
        var normalTex = AssetDatabase.LoadAssetAtPath<Texture2D>(NormalTexPath);
        if (baseTex == null || normalTex == null) { L("ABORT kid textures missing"); return null; }
        var nImp = AssetImporter.GetAtPath(NormalTexPath) as TextureImporter;
        if (nImp != null && nImp.textureType != TextureImporterType.NormalMap)
        {
            nImp.textureType = TextureImporterType.NormalMap;
            nImp.SaveAndReimport();
            normalTex = AssetDatabase.LoadAssetAtPath<Texture2D>(NormalTexPath);
            L("normal importer set");
        }
        var mat = AssetDatabase.LoadAssetAtPath<Material>(MatPath);
        if (mat == null)
        {
            mat = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            AssetDatabase.CreateAsset(mat, MatPath);
            L("material created");
        }
        mat.SetTexture("_BaseMap", baseTex);
        mat.SetTexture("_BumpMap", normalTex);
        mat.SetColor("_BaseColor", Color.white);
        mat.SetFloat("_Metallic", 0f);
        mat.SetFloat("_Smoothness", 0.62f);
        mat.EnableKeyword("_NORMALMAP");
        EditorUtility.SetDirty(mat);
        return mat;
    }

    static void RemapMaterials(Material mat)
    {
        var imp = AssetImporter.GetAtPath(KidPath) as ModelImporter;
        if (imp == null) { L("ABORT importer null (remap)"); return; }
        int n = 0;
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(KidPath))
        {
            if (a is Material m)
            {
                var id = new AssetImporter.SourceAssetIdentifier(typeof(Material), m.name);
                imp.AddRemap(id, mat);
                n++;
                L("remapped material " + m.name);
            }
        }
        if (n == 0) L("WARN no embedded materials found");
        imp.SaveAndReimport();
    }

    static AnimationClip FindClip(string baseName)
    {
        AnimationClip fallback = null;
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(KidPath))
        {
            if (a is AnimationClip c && !c.name.StartsWith("__preview"))
            {
                if (c.name == baseName) return c;
                if (BaseClipName(c.name) == baseName) fallback = c;
            }
        }
        return fallback;
    }

    static AnimatorController BuildController()
    {
        var idle = FindClip("kid_idle");
        var walk = FindClip("kid_walk");
        if (idle == null || walk == null) { L("ABORT kid clips missing idle=" + (idle != null) + " walk=" + (walk != null)); return null; }
        L("clips: idle=" + idle.name + " len=" + idle.length + " walk=" + walk.name + " len=" + walk.length);

        var ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(CtrlPath);
        if (ctrl == null)
        {
            ctrl = AnimatorController.CreateAnimatorControllerAtPath(CtrlPath);
            L("controller created");
        }
        ctrl.AddParameter("Speed", AnimatorControllerParameterType.Float);
        var sm = ctrl.layers[0].stateMachine;
        AnimatorState idleState = null, walkState = null;
        foreach (var cs in sm.states)
        {
            if (cs.state.name == "Idle") idleState = cs.state;
            if (cs.state.name == "Walk") walkState = cs.state;
        }
        if (idleState == null) idleState = sm.AddState("Idle", new Vector3(250, 100, 0));
        if (walkState == null) walkState = sm.AddState("Walk", new Vector3(250, 220, 0));
        idleState.motion = idle;
        walkState.motion = walk;
        sm.defaultState = idleState;

        if (idleState.transitions.Length == 0)
        {
            var t = idleState.AddTransition(walkState);
            t.hasExitTime = false;
            t.duration = 0.1f;
            t.AddCondition(AnimatorConditionMode.Greater, 0.1f, "Speed");
        }
        if (walkState.transitions.Length == 0)
        {
            var t = walkState.AddTransition(idleState);
            t.hasExitTime = false;
            t.duration = 0.1f;
            t.AddCondition(AnimatorConditionMode.Less, 0.1f, "Speed");
        }
        EditorUtility.SetDirty(ctrl);
        AssetDatabase.SaveAssets();
        L("controller wired");
        return ctrl;
    }

    static void WireCatalog(AnimatorController ctrl)
    {
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("ABORT catalog null"); return; }
        var kid = AssetDatabase.LoadAssetAtPath<GameObject>(KidPath);
        var so = new SerializedObject(catalog);
        so.FindProperty("kidVisitorFbx").objectReferenceValue = kid;
        if (ctrl != null) so.FindProperty("kidVisitorAnimatorController").objectReferenceValue = ctrl;
        so.ApplyModifiedPropertiesWithoutUndo();
        EditorUtility.SetDirty(catalog);
        AssetDatabase.SaveAssets();
        L("catalog wired: kidVisitorFbx=" + (kid != null) + " ctrl=" + (ctrl != null));
    }

    static void VerifyAndRender()
    {
        var asset = AssetDatabase.LoadAssetAtPath<GameObject>(KidPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(asset);
        var smr = inst.GetComponentInChildren<SkinnedMeshRenderer>(true);
        L("kid SMR bones=" + (smr != null ? smr.bones.Length.ToString() : "NONE")
            + " bounds=" + (smr != null ? smr.sharedMesh.bounds.size.ToString() : "-"));
        if (smr != null)
        {
            var names = "";
            foreach (var m in smr.sharedMaterials) names += (m != null ? m.name + "(tex=" + (m.mainTexture != null) + "); " : "NULL; ");
            L("kid mats: " + names);
        }
        var idle = FindClip("kid_idle");
        if (idle != null) idle.SampleAnimation(inst, 0.7f);

        var b = smr != null ? smr.bounds : new Bounds(Vector3.up * 0.5f, Vector3.one);
        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        cam.transform.position = b.center + new Vector3(0.3f, 0.12f, 1.0f) * (b.size.y * 1.25f);
        cam.transform.LookAt(b.center);
        cam.fieldOfView = 40f;
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(0.16f, 0.17f, 0.2f);
        var lightGo = new GameObject("ShotLight");
        var li = lightGo.AddComponent<Light>();
        li.type = LightType.Directional;
        li.intensity = 1.6f;
        lightGo.transform.rotation = Quaternion.Euler(48f, 32f, 0f);
        var fillGo = new GameObject("ShotFill");
        var fill = fillGo.AddComponent<Light>();
        fill.type = LightType.Directional;
        fill.intensity = 0.55f;
        fillGo.transform.rotation = Quaternion.Euler(20f, -120f, 0f);

        var rt = new RenderTexture(640, 640, 24);
        cam.targetTexture = rt;
        cam.Render();
        RenderTexture.active = rt;
        var tex = new Texture2D(640, 640, TextureFormat.RGB24, false);
        tex.ReadPixels(new Rect(0, 0, 640, 640), 0, 0);
        tex.Apply();
        File.WriteAllBytes(ShotPath, tex.EncodeToPNG());
        RenderTexture.active = null;
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(inst);
        UnityEngine.Object.DestroyImmediate(camGo);
        UnityEngine.Object.DestroyImmediate(lightGo);
        UnityEngine.Object.DestroyImmediate(fillGo);
        L("shot saved");
    }
}
