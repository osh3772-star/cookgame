using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// The Tripo chef FBX came in with its baked textures unbound (the
// embedded material has no maps in Unity), so the chef rendered as
// flat clay. Fix: ship the Blender-baked maps as real texture assets,
// build one URP material from them, and remap the FBX's embedded
// material to it on both rigged variants.
public static class ChefTripoMaterialFix
{
    const string BaseTexPath = "Assets/Art/Models/Chefs/Textures/ChefTripo_basecolor.png";
    const string NormalTexPath = "Assets/Art/Models/Chefs/Textures/ChefTripo_normal.png";
    const string MatPath = "Assets/Art/Models/Chefs/ChefTripoMat.mat";
    const string RiggedPath = "Assets/Art/Models/Chefs/ChefTripoRigged.fbx";
    const string OrigPath = "Assets/Art/Models/Chefs/ChefTripoRiggedOrig.fbx";
    const string PrefabPath = "Assets/Art/Models/Chefs/ChefTripo.prefab";
    const string LogPath = "C:/Users/eric5/cheftripo_matfix_log.txt";
    const string ShotPath = "C:/Users/eric5/chefswap_shots/knife_hold_textured.png";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[ChefTripoMaterialFix] " + s);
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
        var baseTex = AssetDatabase.LoadAssetAtPath<Texture2D>(BaseTexPath);
        var normalTex = AssetDatabase.LoadAssetAtPath<Texture2D>(NormalTexPath);
        if (baseTex == null || normalTex == null) { L("ABORT textures missing"); return; }

        var nImp = AssetImporter.GetAtPath(NormalTexPath) as TextureImporter;
        if (nImp != null && nImp.textureType != TextureImporterType.NormalMap)
        {
            nImp.textureType = TextureImporterType.NormalMap;
            nImp.SaveAndReimport();
            normalTex = AssetDatabase.LoadAssetAtPath<Texture2D>(NormalTexPath);
            L("normal map importer set");
        }
        var bImp = AssetImporter.GetAtPath(BaseTexPath) as TextureImporter;
        if (bImp != null && !bImp.sRGBTexture)
        {
            bImp.sRGBTexture = true;
            bImp.SaveAndReimport();
            baseTex = AssetDatabase.LoadAssetAtPath<Texture2D>(BaseTexPath);
            L("basecolor sRGB set");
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
        mat.SetFloat("_Smoothness", 0.45f);
        mat.EnableKeyword("_NORMALMAP");
        EditorUtility.SetDirty(mat);

        Remap(RiggedPath, mat);
        Remap(OrigPath, mat);
        AssetDatabase.SaveAssets();

        // Verify through the prefab's skinned renderer.
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
        foreach (var r in inst.GetComponentsInChildren<SkinnedMeshRenderer>(true))
        {
            var names = new List<string>();
            foreach (var m in r.sharedMaterials) names.Add(m != null ? m.name + "(tex=" + (m.mainTexture != null) + ")" : "NULL");
            L("SMR " + r.name + " mats: " + string.Join(", ", names));
        }
        UnityEngine.Object.DestroyImmediate(inst);

        RenderTexturedShot();
        L("DONE");
    }

    static void Remap(string fbxPath, Material mat)
    {
        var imp = AssetImporter.GetAtPath(fbxPath) as ModelImporter;
        if (imp == null) { L("importer NULL: " + fbxPath); return; }
        var map = imp.GetExternalObjectMap();
        foreach (var kv in map)
            L(fbxPath + " existing remap: " + kv.Key.type.Name + "/" + kv.Key.name + " -> " + (kv.Value != null ? kv.Value.name : "NULL"));

        bool done = false;
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(fbxPath))
        {
            if (a is Material m && m.name == "Chef_Reduced_Mat")
            {
                var id = new AssetImporter.SourceAssetIdentifier(typeof(Material), m.name);
                imp.AddRemap(id, mat);
                done = true;
                L(fbxPath + " remapped Chef_Reduced_Mat -> ChefTripoMat");
            }
        }
        if (!done) { L(fbxPath + " WARN Chef_Reduced_Mat not found"); return; }
        imp.SaveAndReimport();
    }

    static void RenderTexturedShot()
    {
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
        AnimationClip chop = null;
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(RiggedPath))
            if (a is AnimationClip c && c.name.EndsWith("chef_chop")) chop = c;
        if (chop != null) chop.SampleAnimation(inst, 5f / 24f);

        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        cam.transform.position = new Vector3(1.15f, 0.85f, 1.35f);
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
        File.WriteAllBytes(ShotPath, tex.EncodeToPNG());
        RenderTexture.active = null;
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(inst);
        UnityEngine.Object.DestroyImmediate(camGo);
        UnityEngine.Object.DestroyImmediate(lightGo);
        UnityEngine.Object.DestroyImmediate(fillGo);
        L("textured shot saved");
    }
}
