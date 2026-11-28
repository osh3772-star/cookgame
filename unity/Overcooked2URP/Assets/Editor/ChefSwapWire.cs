using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

// Unit 1 wiring (run once in batchmode, then safe to delete):
// (a) point the catalog's animated-chef slots at the rigged Tripo chef
//     (chefAnimatedFbx -> ChefTripo.prefab, chefAnimatorController ->
//     ChefTripoAnimator.controller), replacing the legacy ChefAnimated
//     model as the skeletal player chef;
// (b) split the Tripo controller's single UseTool state per tool:
//     UseTool stays the extinguisher state (ToolKind=1) and gains
//     UseWaterGun (2), UseBellows (3) and a Wash state (IsWashing),
//     with the Chop entry yielding to Wash at sinks;
// (c) render the chop HOLD pose to PNGs so the knife grip can be
//     eyeballed against the sampled pose.
public static class ChefSwapWire
{
    const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";
    const string ChefFbxPath = "Assets/Art/Models/Chefs/ChefTripoRigged.fbx";
    const string PrefabPath = "Assets/Art/Models/Chefs/ChefTripo.prefab";
    const string CtrlPath = "Assets/Art/Animations/ChefTripoAnimator.controller";
    const string LogPath = "C:/Users/eric5/chefswap_wire_log.txt";
    const string ShotDir = "C:/Users/eric5/chefswap_shots";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[ChefSwapWire] " + s);
        try { File.WriteAllLines(LogPath, log); } catch { }
    }

    public static void Run()
    {
        try { RunInner(); }
        catch (Exception e) { L("EXCEPTION: " + e); }
        File.WriteAllLines(LogPath, log);
        EditorApplication.Exit(0);
    }

    static string BaseName(string n)
    {
        int i = n.LastIndexOf('|');
        return i >= 0 ? n.Substring(i + 1) : n;
    }

    static Dictionary<string, AnimationClip> LoadClips()
    {
        var map = new Dictionary<string, AnimationClip>();
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(ChefFbxPath))
            if (a is AnimationClip c && !c.name.StartsWith("__preview"))
                map[BaseName(c.name)] = c;
        return map;
    }

    static bool HasParam(AnimatorController ctrl, string name)
    {
        foreach (var p in ctrl.parameters) if (p.name == name) return true;
        return false;
    }

    static AnimatorState FindState(AnimatorStateMachine sm, string name)
    {
        foreach (var cs in sm.states) if (cs.state.name == name) return cs.state;
        return null;
    }

    static Vector3 StatePosition(AnimatorStateMachine sm, AnimatorState state)
    {
        foreach (var cs in sm.states) if (cs.state == state) return cs.position;
        return Vector3.zero;
    }

    static void RunInner()
    {
        Directory.CreateDirectory(ShotDir);
        var clips = LoadClips();
        L("clips: " + string.Join(",", clips.Keys));

        // (a) catalog swap
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("ABORT catalog missing"); return; }
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
        var ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(CtrlPath);
        if (prefab == null || ctrl == null) { L("ABORT prefab/controller missing"); return; }
        L("catalog before: chefAnimatedFbx=" + (catalog.chefAnimatedFbx != null ? catalog.chefAnimatedFbx.name : "NULL")
            + " controller=" + (catalog.chefAnimatorController != null ? catalog.chefAnimatorController.name : "NULL"));
        catalog.chefAnimatedFbx = prefab;
        catalog.chefAnimatorController = ctrl;
        EditorUtility.SetDirty(catalog);
        L("catalog after: chefAnimatedFbx=ChefTripo controller=ChefTripoAnimator");

        // (b) controller surgery
        if (!HasParam(ctrl, "ToolKind"))
        {
            ctrl.AddParameter("ToolKind", AnimatorControllerParameterType.Int);
            L("param ToolKind added");
        }
        if (!HasParam(ctrl, "IsWashing"))
        {
            ctrl.AddParameter("IsWashing", AnimatorControllerParameterType.Bool);
            L("param IsWashing added");
        }

        var sm = ctrl.layers[0].stateMachine;
        var useTool = FindState(sm, "UseTool");
        if (useTool == null) { L("ABORT UseTool state missing"); return; }

        // Mirror the existing UseTool entry/exit shape for the new states.
        AnimatorStateTransition useToolEntry = null;
        foreach (var t in sm.anyStateTransitions)
            if (t.destinationState == useTool) useToolEntry = t;
        AnimatorStateTransition useToolExit = useTool.transitions.Length > 0 ? useTool.transitions[0] : null;
        if (useToolEntry == null) { L("ABORT UseTool any-state entry missing"); return; }

        // Extinguisher is ToolKind 1: gate the existing entry on it.
        bool gated = false;
        foreach (var c in useToolEntry.conditions) if (c.parameter == "ToolKind") gated = true;
        if (!gated)
        {
            useToolEntry.AddCondition(AnimatorConditionMode.Equals, 1f, "ToolKind");
            L("UseTool entry gated on ToolKind==1");
        }

        // Chop yields to Wash at sinks. The Chop entry is NOT an
        // any-state transition in this controller (it hangs off the
        // locomotion states), so gate every transition into Chop that
        // keys on IsChopping, wherever it lives.
        int chopGated = 0;
        var allTransitions = new List<AnimatorStateTransition>();
        allTransitions.AddRange(sm.anyStateTransitions);
        foreach (var cs in sm.states) allTransitions.AddRange(cs.state.transitions);
        foreach (var t in allTransitions)
        {
            if (t.destinationState == null || t.destinationState.name != "Chop") continue;
            bool keysOnChop = false, hasWash = false;
            foreach (var c in t.conditions)
            {
                if (c.parameter == "IsChopping") keysOnChop = true;
                if (c.parameter == "IsWashing") hasWash = true;
            }
            if (keysOnChop && !hasWash)
            {
                t.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsWashing");
                chopGated++;
            }
        }
        L("Chop entries gated on !IsWashing: " + chopGated);

        AddToolState(sm, clips, useTool, useToolEntry, useToolExit, "UseWaterGun", "chef_watergun", 2);
        AddToolState(sm, clips, useTool, useToolEntry, useToolExit, "UseBellows", "chef_bellows", 3);

        // Wash state: entered on IsWashing, exits when it clears.
        if (FindState(sm, "Wash") == null)
        {
            if (!clips.TryGetValue("chef_wash", out var washClip)) { L("ABORT chef_wash clip missing"); return; }
            var wash = sm.AddState("Wash", StatePosition(sm, useTool) + new Vector3(0f, 55f, 0f));
            wash.motion = washClip;
            var entry = sm.AddAnyStateTransition(wash);
            entry.hasExitTime = useToolEntry.hasExitTime;
            entry.duration = useToolEntry.duration;
            entry.AddCondition(AnimatorConditionMode.If, 0f, "IsWashing");
            if (useToolExit != null && useToolExit.destinationState != null)
            {
                var exit = wash.AddTransition(useToolExit.destinationState);
                exit.hasExitTime = useToolExit.hasExitTime;
                exit.duration = useToolExit.duration;
                exit.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsWashing");
            }
            L("Wash state added");
        }
        EditorUtility.SetDirty(ctrl);
        AssetDatabase.SaveAssets();

        // Dump final graph for the log.
        foreach (var p in ctrl.parameters) L("param: " + p.name + " (" + p.type + ")");
        foreach (var cs in sm.states) L("state: " + cs.state.name + " motion=" + (cs.state.motion != null ? cs.state.motion.name : "NULL"));
        foreach (var t in sm.anyStateTransitions)
        {
            var conds = new List<string>();
            foreach (var c in t.conditions) conds.Add(c.parameter + "/" + c.mode + "/" + c.threshold);
            L("any-> " + (t.destinationState != null ? t.destinationState.name : "?") + " [" + string.Join(", ", conds) + "]");
        }

        // material/texture sanity for the report
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(ChefFbxPath))
        {
            if (a is Material m)
                L("fbx material: " + m.name + " shader=" + (m.shader != null ? m.shader.name : "NULL")
                    + " mainTex=" + (m.mainTexture != null ? m.mainTexture.name : "NULL"));
            else if (a is Texture2D tx)
                L("fbx texture: " + tx.name + " " + tx.width + "x" + tx.height);
        }

        // (c) knife grip renders at the chop hold frame
        RenderShot(clips, new Vector3(1.15f, 0.85f, 1.35f), "knife_hold_front.png");
        RenderShot(clips, new Vector3(1.5f, 0.7f, -0.35f), "knife_hold_side.png");
        L("DONE");
    }

    static void AddToolState(AnimatorStateMachine sm, Dictionary<string, AnimationClip> clips,
        AnimatorState useTool, AnimatorStateTransition entryProto, AnimatorStateTransition exitProto,
        string stateName, string clipName, int toolKind)
    {
        if (FindState(sm, stateName) != null) { L(stateName + " already exists"); return; }
        if (!clips.TryGetValue(clipName, out var clip)) { L("ABORT clip missing: " + clipName); return; }
        var st = sm.AddState(stateName, StatePosition(sm, useTool) + new Vector3(0f, toolKind * 55f, 0f));
        st.motion = clip;
        var entry = sm.AddAnyStateTransition(st);
        entry.hasExitTime = entryProto.hasExitTime;
        entry.duration = entryProto.duration;
        entry.AddCondition(AnimatorConditionMode.If, 0f, "IsUsingTool");
        entry.AddCondition(AnimatorConditionMode.Equals, toolKind, "ToolKind");
        if (exitProto != null && exitProto.destinationState != null)
        {
            var exit = st.AddTransition(exitProto.destinationState);
            exit.hasExitTime = exitProto.hasExitTime;
            exit.duration = exitProto.duration;
            exit.AddCondition(AnimatorConditionMode.IfNot, 0f, "IsUsingTool");
        }
        L(stateName + " state added (ToolKind=" + toolKind + ")");
    }

    static void RenderShot(Dictionary<string, AnimationClip> clips, Vector3 camPos, string fileName)
    {
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
        inst.transform.position = Vector3.zero;
        if (clips.TryGetValue("chef_chop", out var chop))
            chop.SampleAnimation(inst, 5f / 24f);

        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        cam.transform.position = camPos;
        cam.transform.LookAt(new Vector3(0f, 0.52f, 0f));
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
        File.WriteAllBytes(Path.Combine(ShotDir, fileName), tex.EncodeToPNG());
        RenderTexture.active = null;
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(inst);
        UnityEngine.Object.DestroyImmediate(camGo);
        UnityEngine.Object.DestroyImmediate(lightGo);
        UnityEngine.Object.DestroyImmediate(fillGo);
        L("shot saved: " + fileName);
    }
}
