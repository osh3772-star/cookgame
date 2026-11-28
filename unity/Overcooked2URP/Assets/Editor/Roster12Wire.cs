using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// Roster12 unit wiring + FK knife-grip calibration.
// Wire(): point the catalog's dedicated Tripo slot fields at the Tripo
// prefab/controller and the shared knife field at ChefKnife.fbx.
// Calibrate(): render FK chefs in the procedural chop pose with a knife
// socket on the right hand bone so the grip constants in ChefController
// (FkKnifeSocketLocalPos/Euler/Scale) can be tuned from pictures.
public static class Roster12Wire
{
    const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";
    const string TripoPrefabPath = "Assets/Art/Models/Chefs/ChefTripo.prefab";
    const string TripoCtrlPath = "Assets/Art/Animations/ChefTripoAnimator.controller";
    const string KnifePath = "Assets/Art/Models/Chefs/ChefKnife.fbx";
    const string LogPath = "C:/Users/eric5/roster12_wire_log.txt";
    const string ShotDir = "C:/Users/eric5/roster12_cal";

    // Calibration candidate (mirrors ChefController constants; tune here,
    // then copy the winning values into ChefController).
    static readonly Vector3 CandPos = new Vector3(0f, 0f, 0f);
    static readonly Vector3 CandEuler = new Vector3(0f, 0f, 0f);
    const float CandScale = 1f;

    static readonly List<string> log = new List<string>();
    static void L(string s) { log.Add(s); Debug.Log("[Roster12Wire] " + s); }
    static void Flush() { File.WriteAllLines(LogPath, log); }

    public static void Wire()
    {
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("CATALOG NULL"); Flush(); return; }
        var tripo = AssetDatabase.LoadAssetAtPath<GameObject>(TripoPrefabPath);
        var ctrl = AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(TripoCtrlPath);
        var knife = AssetDatabase.LoadAssetAtPath<GameObject>(KnifePath);
        L("tripo=" + (tripo != null ? tripo.name : "NULL") + " ctrl=" + (ctrl != null ? ctrl.name : "NULL") + " knife=" + (knife != null ? knife.name : "NULL"));
        if (tripo == null || ctrl == null || knife == null) { L("ABORT missing asset"); Flush(); return; }
        catalog.tripoChefFbx = tripo;
        catalog.tripoChefAnimatorController = ctrl;
        catalog.chefKnifeFbx = knife;
        EditorUtility.SetDirty(catalog);
        AssetDatabase.SaveAssets();
        L("catalog wired: tripoChefFbx=" + catalog.tripoChefFbx.name
            + " tripoChefAnimatorController=" + catalog.tripoChefAnimatorController.name
            + " chefKnifeFbx=" + catalog.chefKnifeFbx.name);
        Flush();
    }

    public static void ClearSave()
    {
        PlayerPrefs.DeleteKey("oc2_urp_save_v1");
        PlayerPrefs.Save();
        L("save key cleared");
        Flush();
    }

    public static void Calibrate()
    {
        Directory.CreateDirectory(ShotDir);
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("CATALOG NULL"); Flush(); return; }
        var knife = AssetDatabase.LoadAssetAtPath<GameObject>(KnifePath);
        if (knife == null) { L("KNIFE NULL"); Flush(); return; }

        int[] chefs = { 0, 10 };
        foreach (int idx in chefs)
        {
            var src = catalog.fkChefRosterFbxs[idx];
            if (src == null) { L("FK[" + idx + "] NULL"); continue; }
            foreach (float chopDeg in new[] { 0f, -50f })
            {
                var inst = (GameObject)PrefabUtility.InstantiatePrefab(src);
                inst.name = "Calib_" + idx;
                Normalize(inst);
                Transform hand = FindBone(inst, "hand_r", "hand.r", "r_hand", "handr");
                Transform arm = FindBone(inst, "upper_arm_r");
                if (hand == null) { L("FK[" + idx + "] hand bone NOT FOUND"); UnityEngine.Object.DestroyImmediate(inst); continue; }
                L("FK[" + idx + "] hand=" + hand.name + " handWorldPos=" + hand.position
                    + " handWorldEuler=" + hand.eulerAngles + " handLossyScale=" + hand.lossyScale);
                if (arm != null && chopDeg != 0f)
                    arm.localRotation = arm.localRotation * Quaternion.Euler(chopDeg, 0f, 0f);

                var socket = new GameObject("KnifeSocket_R");
                socket.transform.SetParent(hand, false);
                float boneScale = Mathf.Max(0.0001f, hand.lossyScale.x);
                socket.transform.localPosition = CandPos / boneScale;
                socket.transform.localRotation = Quaternion.Euler(CandEuler);
                socket.transform.localScale = Vector3.one * (CandScale / boneScale);
                var k = (GameObject)PrefabUtility.InstantiatePrefab(knife);
                k.transform.SetParent(socket.transform, false);
                k.transform.localPosition = Vector3.zero;
                k.transform.localRotation = Quaternion.identity;
                k.transform.localScale = Vector3.one;
                Bounds kb = default; bool kh = false;
                foreach (var r in k.GetComponentsInChildren<Renderer>(true))
                { if (!kh) { kb = r.bounds; kh = true; } else kb.Encapsulate(r.bounds); }
                L("FK[" + idx + "] knifeWorldBounds size=" + kb.size + " center=" + kb.center);

                string tag = "fk" + idx + "_chop" + (chopDeg == 0f ? "0" : "50");
                RenderShot(inst, hand.position, tag + "_front", new Vector3(0.55f, 0.18f, 0.75f));
                RenderShot(inst, hand.position, tag + "_side", new Vector3(0.85f, 0.15f, -0.25f));
                RenderShot(inst, hand.position, tag + "_wide", new Vector3(0.0f, 0.35f, 1.6f), true);
                UnityEngine.Object.DestroyImmediate(inst);
            }
        }
        L("DONE");
        Flush();
    }

    static Transform FindBone(GameObject root, params string[] names)
    {
        foreach (var t in root.GetComponentsInChildren<Transform>(true))
        {
            string n = t.name.ToLowerInvariant();
            foreach (var want in names) if (n == want) return t;
        }
        return null;
    }

    static void Normalize(GameObject inst)
    {
        // Mirror ChefController's FK normalization (1.24m tall, feet at y=0).
        Bounds b = default;
        bool has = false;
        foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
        {
            if (!has) { b = r.bounds; has = true; } else b.Encapsulate(r.bounds);
        }
        if (!has || b.size.y <= 0.1f) return;
        float scale = 1.24f / b.size.y;
        inst.transform.localScale = Vector3.one * scale;
        b = default; has = false;
        foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
        {
            if (!has) { b = r.bounds; has = true; } else b.Encapsulate(r.bounds);
        }
        inst.transform.position = new Vector3(-b.center.x, -b.min.y, -b.center.z);
    }

    static void RenderShot(GameObject inst, Vector3 handPos, string fileName, Vector3 camOffset, bool wide = false)
    {
        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        Vector3 target = wide ? new Vector3(0f, 0.62f, 0f) : handPos;
        cam.transform.position = target + camOffset;
        cam.transform.LookAt(target);
        cam.fieldOfView = wide ? 42f : 34f;
        cam.nearClipPlane = 0.05f;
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

        int size = 640;
        var rt = new RenderTexture(size, size, 24);
        cam.targetTexture = rt;
        cam.Render();
        RenderTexture.active = rt;
        var tex = new Texture2D(size, size, TextureFormat.RGB24, false);
        tex.ReadPixels(new Rect(0, 0, size, size), 0, 0);
        tex.Apply();
        File.WriteAllBytes(Path.Combine(ShotDir, fileName + ".png"), tex.EncodeToPNG());
        RenderTexture.active = null;
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(tex);
        UnityEngine.Object.DestroyImmediate(camGo);
        UnityEngine.Object.DestroyImmediate(lightGo);
        UnityEngine.Object.DestroyImmediate(fillGo);
        L("shot saved: " + fileName);
    }
}
