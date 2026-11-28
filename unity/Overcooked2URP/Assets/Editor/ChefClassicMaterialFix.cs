using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// The classic chef's main material (Material_0.*) carries the Meshy
// texture in Blender, but the FBX import left it unbound in Unity, so
// the chef rendered flat gray (the White/ShoeBlack flat materials
// were fine). Fix: ship the GLB's basecolor/normal maps as assets,
// build one URP material, remap Material_0 to it, and re-render.
public static class ChefClassicMaterialFix
{
    const string BaseTexPath = "Assets/Art/Models/Chefs/Textures/ChefClassic_basecolor.jpg";
    const string NormalTexPath = "Assets/Art/Models/Chefs/Textures/ChefClassic_normal.png";
    const string MatPath = "Assets/Art/Models/Chefs/ChefClassicMat.mat";
    const string ClassicPath = "Assets/Art/Models/Chefs/ChefClassic.fbx";
    const string LogPath = "C:/Users/eric5/classic_matfix_log.txt";
    const string ShotPath = "C:/Users/eric5/classic_shot_textured.png";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[ClassicMatFix] " + s);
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

        var imp = AssetImporter.GetAtPath(ClassicPath) as ModelImporter;
        if (imp == null) { L("ABORT importer null"); return; }
        bool done = false;
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(ClassicPath))
        {
            if (a is Material m && m.name.StartsWith("Material_0"))
            {
                var id = new AssetImporter.SourceAssetIdentifier(typeof(Material), m.name);
                imp.AddRemap(id, mat);
                done = true;
                L("remapped " + m.name + " -> ChefClassicMat");
            }
        }
        if (!done) { L("ABORT Material_0 not found"); return; }
        imp.SaveAndReimport();
        AssetDatabase.SaveAssets();

        RenderShot();
        L("DONE");
    }

    static void RenderShot()
    {
        var asset = AssetDatabase.LoadAssetAtPath<GameObject>(ClassicPath);
        var inst = (GameObject)PrefabUtility.InstantiatePrefab(asset);
        foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
        {
            var names = "";
            foreach (var m in r.sharedMaterials) names += (m != null ? m.name + "(tex=" + (m.mainTexture != null) + "); " : "NULL; ");
            L("renderer " + r.name + " mats: " + names);
        }
        // Normalize framing on the renderer's bounds.
        var rend = inst.GetComponentInChildren<Renderer>(true);
        var b = rend.bounds;
        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        cam.transform.position = b.center + new Vector3(0.35f, 0.15f, 1.0f) * (b.size.y * 1.15f);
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
