using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

// Pass 2: (a) bake the knife socket local transform from the actual chop HOLD pose
// (sampled from chef_chop), reproducing the blend grip convention;
// (b) create ChefTripoAnimator.controller as a copy of ChefAnimator.controller with
// motions remapped to the Tripo clips (live controller untouched);
// (c) point ChefTripo.prefab's Animator at the new controller + Tripo avatar.
public static class ChefRigWire
{
    const string ChefPath = "Assets/Art/Models/Chefs/ChefTripoRigged.fbx";
    const string PrefabPath = "Assets/Art/Models/Chefs/ChefTripo.prefab";
    const string SrcCtrlPath = "Assets/Art/Animations/ChefAnimator.controller";
    const string NewCtrlPath = "Assets/Art/Animations/ChefTripoAnimator.controller";
    const string LogPath = "C:/Users/eric5/chefrig_wire_log.txt";

    static readonly Dictionary<string, string> StateToClip = new Dictionary<string, string>
    {
        { "Idle", "chef_idle" }, { "Walk", "chef_run" },
        { "CarryIdle", "chef_carry_idle" }, { "CarryWalk", "chef_carry" },
        { "Chop", "chef_chop" }, { "Pickup", "chef_pickup" },
        { "Putdown", "chef_putdown" }, { "Throw", "chef_throw" },
        { "UseTool", "chef_extinguish" },
    };

    static readonly List<string> log = new List<string>();
    static void L(string s) { log.Add(s); Debug.Log("[ChefRigWire] " + s); }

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
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(ChefPath))
            if (a is AnimationClip c && !c.name.StartsWith("__preview"))
                map[BaseName(c.name)] = c;
        return map;
    }

    static Transform FindBone(GameObject root, string name)
    {
        foreach (var t in root.GetComponentsInChildren<Transform>())
            if (t.name == name) return t;
        return null;
    }

    static void RunInner()
    {
        var clips = LoadClips();
        L("clips loaded: " + clips.Count);

        // (a) sample chop hold pose on a scene instance, bake socket local transform
        var chefAsset = AssetDatabase.LoadAssetAtPath<GameObject>(ChefPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(chefAsset);
        var handR = FindBone(inst, "hand.R");
        if (handR == null) { L("ABORT hand.R missing"); return; }
        var probe = new GameObject("KnifeSocketProbe");
        probe.transform.SetParent(handR, false);
        if (clips.TryGetValue("chef_chop", out var chop))
        {
            float t = 5f / 24f; // hold frame of the 10f chop loop
            chop.SampleAnimation(inst, t);
            L("sampled chef_chop at t=" + t);
        }
        else L("WARN chef_chop clip missing, using bind pose");
        Vector3 gripPos = handR.TransformPoint(new Vector3(0f, 0.04f, 0f));
        // Unity-space equivalent of the blend hold orientation: blade up (+Y), edge forward (+Z)
        probe.transform.SetPositionAndRotation(gripPos, Quaternion.Euler(-90f, 0f, 0f));
        Vector3 sockLocalPos = probe.transform.localPosition;
        Quaternion sockLocalRot = probe.transform.localRotation;
        L("socket local pos=" + sockLocalPos + " rotEuler=" + sockLocalRot.eulerAngles);
        UnityEngine.Object.DestroyImmediate(inst);

        // (b) controller copy + remap
        if (!AssetDatabase.CopyAsset(SrcCtrlPath, NewCtrlPath))
        {
            // CopyAsset fails if destination exists; delete and retry once
            AssetDatabase.DeleteAsset(NewCtrlPath);
            AssetDatabase.CopyAsset(SrcCtrlPath, NewCtrlPath);
        }
        var ctrl = AssetDatabase.LoadAssetAtPath<AnimatorController>(NewCtrlPath);
        if (ctrl == null) { L("ABORT controller copy failed"); return; }
        foreach (var layer in ctrl.layers)
            foreach (var st in layer.stateMachine.states)
            {
                if (StateToClip.TryGetValue(st.state.name, out var clipName) && clips.TryGetValue(clipName, out var clip))
                {
                    if (clipName == "chef_chop")
                        clip = AssetDatabase.LoadAssetAtPath<AnimationClip>("Assets/Art/Animations/chef_chop.anim") ?? clip;
                    st.state.motion = clip;
                    L("state " + st.state.name + " -> " + clip.name);
                }
                else L("state " + st.state.name + " UNMAPPED (motion=" + (st.state.motion != null ? st.state.motion.name : "NULL") + ")");
            }
        EditorUtility.SetDirty(ctrl);

        // (c) prefab: socket local + animator wiring
        var contents = PrefabUtility.LoadPrefabContents(PrefabPath);
        var socket = FindBone(contents, "KnifeSocket_R");
        if (socket != null)
        {
            socket.localPosition = sockLocalPos;
            socket.localRotation = sockLocalRot;
            L("socket baked into prefab");
        }
        else L("WARN KnifeSocket_R not found in prefab");
        var anim = contents.GetComponentInChildren<Animator>(true);
        if (anim == null) { anim = contents.AddComponent<Animator>(); L("Animator component added"); }
        var avatar = AssetDatabase.LoadAssetAtPath<Avatar>(ChefPath);
        anim.avatar = avatar;
        anim.runtimeAnimatorController = ctrl;
        L("prefab Animator: avatar=" + (avatar != null) + " controller=" + ctrl.name);
        PrefabUtility.SaveAsPrefabAsset(contents, PrefabPath);
        PrefabUtility.UnloadPrefabContents(contents);
        AssetDatabase.SaveAssets();
        L("DONE");
    }
}
