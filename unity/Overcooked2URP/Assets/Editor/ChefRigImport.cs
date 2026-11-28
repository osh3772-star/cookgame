using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// ChefTripo rigged FBX (chopfix = canonical) + original rigged FBX + ChefKnife import.
// Sets Humanoid avatar, clip loop flags, builds ChefTripo.prefab with a knife socket on hand.R.
public static class ChefRigImport
{
    const string ChefPath = "Assets/Art/Models/Chefs/ChefTripoRigged.fbx";
    const string ChefOrigPath = "Assets/Art/Models/Chefs/ChefTripoRiggedOrig.fbx";
    const string KnifePath = "Assets/Art/Models/Chefs/ChefKnife.fbx";
    const string PrefabPath = "Assets/Art/Models/Chefs/ChefTripo.prefab";
    const string LogPath = "C:/Users/eric5/chefrig_import_log.txt";

    static readonly HashSet<string> LoopClips = new HashSet<string>
    {
        "chef_idle", "chef_run", "chef_chop", "chef_carry", "chef_wash",
        "chef_extinguish", "chef_watergun", "chef_bellows", "chef_lever", "chef_carry_idle"
    };

    static readonly List<string> log = new List<string>();
    static void L(string s) { log.Add(s); Debug.Log("[ChefRig] " + s); }

    public static void Run()
    {
        try { RunInner(); }
        catch (Exception e) { L("EXCEPTION: " + e); }
        File.WriteAllLines(LogPath, log);
        EditorApplication.Exit(0);
    }

    static void RunInner()
    {
        AssetDatabase.Refresh();
        ConfigureChef(ChefPath, "CANONICAL(chopfix)");
        ConfigureChef(ChefOrigPath, "ORIG");
        ConfigureKnife();
        Inspect(ChefPath, "CANONICAL");
        Inspect(ChefOrigPath, "ORIG");
        BuildPrefab();
        InspectController();
    }

    static void ConfigureChef(string path, string tag)
    {
        var imp = AssetImporter.GetAtPath(path) as ModelImporter;
        if (imp == null) { L(tag + " importer NULL: " + path); return; }
        imp.animationType = ModelImporterAnimationType.Human;
        imp.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
        imp.importAnimation = true;
        imp.animationCompression = ModelImporterAnimationCompression.Off;
        imp.SaveAndReimport();
        L(tag + " humanoid import done");

        // Avatar check; fall back to explicit human bone mapping if auto-map failed.
        var avatar = AssetDatabase.LoadAssetAtPath<Avatar>(path);
        L(tag + " avatar after auto: " + (avatar == null ? "NULL" : ("valid=" + avatar.isValid + " human=" + avatar.isHuman)));
        if (avatar == null || !avatar.isValid || !avatar.isHuman)
        {
            var hd = imp.humanDescription;
            hd.human = BuildHumanBones();
            imp.humanDescription = hd;
            imp.SaveAndReimport();
            avatar = AssetDatabase.LoadAssetAtPath<Avatar>(path);
            L(tag + " avatar after explicit mapping: " + (avatar == null ? "NULL" : ("valid=" + avatar.isValid + " human=" + avatar.isHuman)));
        }

        // Clip loop flags.
        var clips = imp.defaultClipAnimations;
        if (clips != null && clips.Length > 0)
        {
            var arr = new ModelImporterClipAnimation[clips.Length];
            for (int i = 0; i < clips.Length; i++)
            {
                arr[i] = clips[i];
                string baseName = BaseClipName(arr[i].name);
                arr[i].loopTime = LoopClips.Contains(baseName);
            }
            imp.clipAnimations = arr;
            imp.SaveAndReimport();
            L(tag + " clip loop flags set on " + arr.Length + " clips");
        }
        else L(tag + " defaultClipAnimations EMPTY");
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

    static void ConfigureKnife()
    {
        var imp = AssetImporter.GetAtPath(KnifePath) as ModelImporter;
        if (imp == null) { L("KNIFE importer NULL"); return; }
        imp.animationType = ModelImporterAnimationType.None;
        imp.importAnimation = false;
        imp.SaveAndReimport();
        L("KNIFE import done");
    }

    static void Inspect(string path, string tag)
    {
        var assets = AssetDatabase.LoadAllAssetsAtPath(path);
        int smr = 0, bones = 0;
        var go = AssetDatabase.LoadAssetAtPath<GameObject>(path);
        if (go != null)
        {
            smr = go.GetComponentsInChildren<SkinnedMeshRenderer>().Length;
            bones = go.GetComponentsInChildren<Transform>().Length;
            var r = go.GetComponentInChildren<SkinnedMeshRenderer>();
            if (r != null) L(tag + " smr bounds size=" + r.sharedMesh.bounds.size + " verts=" + r.sharedMesh.vertexCount);
        }
        L(tag + " subassets=" + assets.Length + " smrCount=" + smr + " transformCount=" + bones);
        foreach (var a in assets)
        {
            if (a is AnimationClip clip && !clip.name.StartsWith("__preview"))
                L(tag + " CLIP " + clip.name + " len=" + clip.length.ToString("F3") + " loop=" + clip.isLooping + " humanoid=" + clip.humanMotion);
            else if (a is Avatar av)
                L(tag + " AVATAR valid=" + av.isValid + " human=" + av.isHuman);
        }
    }

    static void BuildPrefab()
    {
        var chefAsset = AssetDatabase.LoadAssetAtPath<GameObject>(ChefPath);
        var knifeAsset = AssetDatabase.LoadAssetAtPath<GameObject>(KnifePath);
        if (chefAsset == null || knifeAsset == null) { L("PREFAB abort: asset null"); return; }

        var root = (GameObject)PrefabUtility.InstantiatePrefab(chefAsset);
        root.name = "ChefTripo";
        Transform handR = null;
        foreach (var t in root.GetComponentsInChildren<Transform>())
            if (t.name == "hand.R") { handR = t; break; }
        if (handR == null) { L("PREFAB abort: hand.R not found"); UnityEngine.Object.DestroyImmediate(root); return; }
        L("hand.R found, worldPos=" + handR.position);

        // Knife measurement: blade direction (farthest vertex from grip origin)
        // and edge direction (centroid of the KnifeEdge submesh), in knife local space.
        var knife = (GameObject)PrefabUtility.InstantiatePrefab(knifeAsset);
        knife.name = "ChefKnife";
        knife.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        var mf = knife.GetComponentInChildren<MeshFilter>();
        var mr = knife.GetComponentInChildren<MeshRenderer>();
        Vector3 bladeDirW = Vector3.up, edgeDirW = Vector3.forward;
        if (mf != null)
        {
            var mesh = mf.sharedMesh;
            var verts = mesh.vertices;
            Vector3 far = Vector3.zero; float best = -1f;
            foreach (var v in verts) { float s = v.sqrMagnitude; if (s > best) { best = s; far = v; } }
            Vector3 bladeLocal = far.normalized;
            bladeDirW = mf.transform.TransformDirection(bladeLocal);
            L("knife bladeLocal=" + bladeLocal + " bladeWorld=" + bladeDirW);

            int edgeSub = -1;
            if (mr != null)
            {
                var mats = mr.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                    if (mats[i] != null && mats[i].name.IndexOf("Edge", StringComparison.OrdinalIgnoreCase) >= 0) edgeSub = i;
            }
            L("knife edgeSubmesh=" + edgeSub + " subMeshCount=" + mesh.subMeshCount);
            if (edgeSub >= 0 && edgeSub < mesh.subMeshCount)
            {
                var idx = mesh.GetIndices(edgeSub);
                Vector3 c = Vector3.zero; var seen = new HashSet<int>();
                foreach (var i in idx) if (seen.Add(i)) c += verts[i];
                if (seen.Count > 0) c /= seen.Count;
                Vector3 edgeLocal = c - bladeLocal * Vector3.Dot(c, bladeLocal);
                if (edgeLocal.sqrMagnitude > 1e-8f)
                {
                    edgeDirW = mf.transform.TransformDirection(edgeLocal.normalized);
                    L("knife edgeLocal(perp)=" + edgeLocal.normalized + " edgeWorld=" + edgeDirW);
                }
            }
        }

        // Desired knife world transform in prefab (bind) pose, following the blend convention:
        // grip point = hand.R origin offset by bone-local (0, 0.04, 0); blade up (+Y), edge forward (+Z).
        Vector3 gripPos = handR.TransformPoint(new Vector3(0f, 0.04f, 0f));
        Vector3 yAxis = Vector3.up;
        Vector3 zAxis = Vector3.forward - yAxis * Vector3.Dot(Vector3.forward, yAxis);
        zAxis.Normalize();
        Vector3 xAxis = Vector3.Cross(yAxis, zAxis);
        var rot = Quaternion.LookRotation(zAxis, yAxis);
        L("gripPos=" + gripPos + " (hand worldPos=" + handR.position + ")");

        var socket = new GameObject("KnifeSocket_R");
        socket.transform.SetParent(handR, false);
        socket.transform.SetPositionAndRotation(gripPos, rot);

        knife.transform.SetPositionAndRotation(gripPos, rot);
        knife.transform.SetParent(socket.transform, true);
        L("knife local in socket: pos=" + knife.transform.localPosition + " rot=" + knife.transform.localRotation.eulerAngles);

        var saved = PrefabUtility.SaveAsPrefabAsset(root, PrefabPath);
        L("PREFAB saved: " + (saved != null ? PrefabPath : "FAILED"));
        UnityEngine.Object.DestroyImmediate(root);
        UnityEngine.Object.DestroyImmediate(knife);
    }

    static void InspectController()
    {
        var ctrl = AssetDatabase.LoadAssetAtPath<UnityEditor.Animations.AnimatorController>("Assets/Art/Animations/ChefAnimator.controller");
        if (ctrl == null) { L("CONTROLLER not found"); return; }
        foreach (var p in ctrl.parameters)
            L("CTRL param " + p.name + " type=" + p.type);
        foreach (var layer in ctrl.layers)
        {
            L("CTRL layer " + layer.name);
            foreach (var st in layer.stateMachine.states)
                L("CTRL state " + st.state.name + " motion=" + (st.state.motion != null ? st.state.motion.name : "NULL"));
        }
    }
}
