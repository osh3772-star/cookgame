using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// Unit 2 wire-up: the classic chef FBX (now carrying the FK roster
// rig, bone names identical to ChefFk01) joins the FK roster as the
// 11th entry. Verifies the rig bones the procedural driver looks up.
public static class ChefClassicRosterWire
{
    const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";
    const string ClassicPath = "Assets/Art/Models/Chefs/ChefClassic.fbx";
    const string LogPath = "C:/Users/eric5/classic_roster_log.txt";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[ClassicRoster] " + s);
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
        var classic = AssetDatabase.LoadAssetAtPath<GameObject>(ClassicPath);
        if (classic == null) { L("ABORT classic fbx null"); return; }

        var names = new HashSet<string>();
        foreach (var t in classic.GetComponentsInChildren<Transform>(true)) names.Add(t.name);
        foreach (var want in new[] { "spine", "chest", "upper_arm_L", "upper_arm_R", "thigh_L", "thigh_R", "hand_R", "carry_socket" })
            L("bone " + want + ": " + (names.Contains(want) ? "OK" : "MISSING"));
        L("transform count=" + names.Count);

        var smr = classic.GetComponentInChildren<SkinnedMeshRenderer>(true);
        L("skinned renderer: " + (smr != null ? ("bones=" + smr.bones.Length + " bounds=" + smr.sharedMesh.bounds.size) : "NONE"));
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(ClassicPath))
            if (a is Material m) L("material: " + m.name + " color=" + m.color);

        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("ABORT catalog null"); return; }
        var so = new SerializedObject(catalog);
        var roster = so.FindProperty("fkChefRosterFbxs");
        L("roster size before=" + roster.arraySize);
        bool present = false;
        for (int i = 0; i < roster.arraySize; i++)
            if (roster.GetArrayElementAtIndex(i).objectReferenceValue == (UnityEngine.Object)classic) present = true;
        if (!present)
        {
            roster.arraySize = roster.arraySize + 1;
            roster.GetArrayElementAtIndex(roster.arraySize - 1).objectReferenceValue = classic;
            so.ApplyModifiedPropertiesWithoutUndo();
            EditorUtility.SetDirty(catalog);
            AssetDatabase.SaveAssets();
            L("roster appended classic at index " + (roster.arraySize - 1));
        }
        else L("classic already in roster");
        L("roster size after=" + roster.arraySize);
        L("DONE");
    }
}
