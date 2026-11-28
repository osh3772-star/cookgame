using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

// Ingredient visual override wiring (run once in batchmode):
// (a) build URP Lit atlas materials for the KayKit / Kenney combined FBX,
// (b) wrap the FBX in a prefab whose renderers use those materials,
// (c) point catalog.ingredientOverrideFbx at the wrapper prefab.
// Capture() renders before/after comparison shots of every replaced
// ingredient on a counter row (before = in-memory catalog copy with the
// override field cleared, so the staged Fubuki models render instead).
public static class IngredientOverrideWire
{
    const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";
    const string FbxPath = "Assets/Art/Models/KitchenSet/Overrides/IngredientOverrides.fbx";
    const string KayTexPath = "Assets/Art/Models/KitchenSet/Overrides/restaurantbits_texture.png";
    const string KenTexPath = "Assets/Art/Models/KitchenSet/Overrides/kenney_colormap.png";
    const string KayMatPath = "Assets/Art/Materials/KayKitAtlasMat.mat";
    const string KenMatPath = "Assets/Art/Materials/KenneyAtlasMat.mat";
    const string PrefabPath = "Assets/Art/Models/KitchenSet/Overrides/IngredientOverrides.prefab";
    const string LogPath = "C:/Users/eric5/ingr_wire_log.txt";
    const string ShotDir = "C:/Users/eric5/ingr_shots";

    static readonly List<string> log = new List<string>();
    static void L(string s)
    {
        log.Add(s);
        Debug.Log("[IngredientOverrideWire] " + s);
        try { File.WriteAllLines(LogPath, log); } catch { }
    }

    public static void Run()
    {
        try { RunInner(); }
        catch (Exception e) { L("EXCEPTION: " + e); }
        File.WriteAllLines(LogPath, log);
        EditorApplication.Exit(0);
    }

    static Material MakeAtlasMat(string path, string texPath, Material toneRef)
    {
        var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (mat == null)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            mat = new Material(shader) { name = Path.GetFileNameWithoutExtension(path) };
            AssetDatabase.CreateAsset(mat, path);
        }
        var tex = AssetDatabase.LoadAssetAtPath<Texture2D>(texPath);
        if (tex == null) { L("ABORT texture missing: " + texPath); return null; }
        mat.SetTexture("_BaseMap", tex);
        mat.SetColor("_BaseColor", Color.white);
        mat.SetFloat("_Metallic", 0f);
        float smooth = toneRef != null ? toneRef.GetFloat("_Smoothness") : 0.35f;
        mat.SetFloat("_Smoothness", smooth);
        EditorUtility.SetDirty(mat);
        L("material ready: " + path + " tex=" + tex.name + " smoothness=" + smooth);
        return mat;
    }

    static void RunInner()
    {
        AssetDatabase.Refresh();
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("ABORT catalog missing"); return; }

        var kayMat = MakeAtlasMat(KayMatPath, KayTexPath, catalog.crispPlateMat);
        var kenMat = MakeAtlasMat(KenMatPath, KenTexPath, catalog.crispPlateMat);
        kenMat.SetFloat("_Cull", 0f); // Kenney leaf/thin parts are single planes - render double-sided
        EditorUtility.SetDirty(kenMat);
        if (kayMat == null || kenMat == null) return;

        var fbx = AssetDatabase.LoadAssetAtPath<GameObject>(FbxPath);
        if (fbx == null) { L("ABORT fbx missing: " + FbxPath); return; }

        var inst = (GameObject)PrefabUtility.InstantiatePrefab(fbx);
        int swapped = 0, nodes = 0;
        foreach (var t in inst.GetComponentsInChildren<Transform>(true))
        {
            if (t != inst.transform) nodes++;
        }
        foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
        {
            var mats = r.sharedMaterials;
            for (int i = 0; i < mats.Length; i++)
            {
                if (mats[i] == null) continue;
                if (mats[i].name.StartsWith("KayKitAtlas")) { mats[i] = kayMat; swapped++; }
                else if (mats[i].name.StartsWith("KenneyAtlas")) { mats[i] = kenMat; swapped++; }
                else L("WARN unmapped material: " + mats[i].name + " on " + r.name);
            }
            r.sharedMaterials = mats;
        }
        L("nodes=" + nodes + " material slots swapped=" + swapped);

        PrefabUtility.SaveAsPrefabAsset(inst, PrefabPath);
        UnityEngine.Object.DestroyImmediate(inst);
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
        if (prefab == null) { L("ABORT prefab save failed"); return; }

        catalog.ingredientOverrideFbx = prefab;
        EditorUtility.SetDirty(catalog);
        AssetDatabase.SaveAssets();
        L("catalog.ingredientOverrideFbx = " + prefab.name);

        var names = new List<string>();
        foreach (var t in prefab.GetComponentsInChildren<Transform>(true))
            if (t != prefab.transform) names.Add(t.name);
        names.Sort();
        L("prefab nodes: " + string.Join(", ", names));
        L("DONE");
    }

    // ---------------- Capture ----------------

    static readonly (string id, Overcooked.IngredientPrepState st)[] Slots =
    {
        ("lettuce", Overcooked.IngredientPrepState.Whole),
        ("lettuce", Overcooked.IngredientPrepState.Chopped),
        ("tomato", Overcooked.IngredientPrepState.Whole),
        ("tomato", Overcooked.IngredientPrepState.Chopped),
        ("cheese", Overcooked.IngredientPrepState.Whole),
        ("cheese", Overcooked.IngredientPrepState.Chopped),
        ("carrot", Overcooked.IngredientPrepState.Whole),
        ("carrot", Overcooked.IngredientPrepState.Chopped),
        ("potato", Overcooked.IngredientPrepState.Whole),
        ("potato", Overcooked.IngredientPrepState.Chopped),
        ("beef", Overcooked.IngredientPrepState.Whole),
        ("beef", Overcooked.IngredientPrepState.Chopped),
        ("beef", Overcooked.IngredientPrepState.Burnt),
        ("burger_bun", Overcooked.IngredientPrepState.Prepared),
        ("fish", Overcooked.IngredientPrepState.Whole),
        ("mushroom", Overcooked.IngredientPrepState.Whole),
        ("mushroom", Overcooked.IngredientPrepState.Chopped),
        ("chocolate", Overcooked.IngredientPrepState.Whole),
        ("honey", Overcooked.IngredientPrepState.Whole),
        ("strawberry", Overcooked.IngredientPrepState.Whole),
        ("banana", Overcooked.IngredientPrepState.Whole),
        ("pineapple", Overcooked.IngredientPrepState.Whole),
        ("watermelon", Overcooked.IngredientPrepState.Whole),
        ("egg", Overcooked.IngredientPrepState.Whole),
    };

    public static void Capture()
    {
        try { CaptureInner(); }
        catch (Exception e) { L("CAPTURE EXCEPTION: " + e); }
        File.WriteAllLines(LogPath, log);
        EditorApplication.Exit(0);
    }

    static void CaptureInner()
    {
        Directory.CreateDirectory(ShotDir);
        var catalog = AssetDatabase.LoadAssetAtPath<Overcooked.Oc2AssetCatalog>(CatalogPath);
        if (catalog == null) { L("ABORT catalog missing"); return; }

        // before: in-memory copy with the override cleared
        var catBefore = UnityEngine.Object.Instantiate(catalog);
        catBefore.ingredientOverrideFbx = null;
        RenderRow(catBefore, "before.png", new Vector3(0f, 2.6f, 5.4f));
        RenderRow(catalog, "after.png", new Vector3(0f, 2.6f, 5.4f));
        // closer detail pass on the after state (front row only framing)
        RenderRow(catalog, "after_detail.png", new Vector3(-1.6f, 1.7f, 2.6f), 30f);
        UnityEngine.Object.DestroyImmediate(catBefore);
        L("CAPTURE DONE");
    }

    static void RenderRow(Overcooked.Oc2AssetCatalog catalog, string fileName, Vector3 camPos, float fov = 42f)
    {
        var root = new GameObject("CaptureRoot");
        // counter: body + top slab spanning the row
        float rowWidth = Slots.Length * 0.62f + 0.6f;
        var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
        body.name = "CounterBody";
        body.transform.SetParent(root.transform, false);
        body.transform.localScale = new Vector3(rowWidth, 0.74f, 1.1f);
        body.transform.localPosition = new Vector3(0f, 0.37f, 0f);
        if (catalog.counterSageMat != null) body.GetComponent<Renderer>().sharedMaterial = catalog.counterSageMat;
        var slab = GameObject.CreatePrimitive(PrimitiveType.Cube);
        slab.name = "CounterTop";
        slab.transform.SetParent(root.transform, false);
        slab.transform.localScale = new Vector3(rowWidth, 0.07f, 1.2f);
        slab.transform.localPosition = new Vector3(0f, 0.775f, 0f);
        if (catalog.butcherBlockMat != null) slab.GetComponent<Renderer>().sharedMaterial = catalog.butcherBlockMat;
        UnityEngine.Object.DestroyImmediate(body.GetComponent<Collider>());
        UnityEngine.Object.DestroyImmediate(slab.GetComponent<Collider>());

        var factory = new Overcooked.KitchenModelFactory(catalog);
        float x0 = -(Slots.Length - 1) * 0.62f / 2f;
        for (int i = 0; i < Slots.Length; i++)
        {
            var holder = new GameObject("Slot_" + Slots[i].id + "_" + Slots[i].st);
            holder.transform.SetParent(root.transform, false);
            holder.transform.localPosition = new Vector3(x0 + i * 0.62f, 0.81f, 0f);
            var go = factory.SpawnIngredientMesh(Slots[i].id, Slots[i].st, holder.transform);
            if (go == null) L("WARN spawn null: " + Slots[i].id + " " + Slots[i].st);
        }

        var camGo = new GameObject("ShotCam");
        var cam = camGo.AddComponent<Camera>();
        cam.transform.position = camPos;
        cam.transform.LookAt(new Vector3(0f, 0.75f, 0f));
        cam.fieldOfView = fov;
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(0.13f, 0.15f, 0.19f);

        var lightGo = new GameObject("ShotLight");
        var li = lightGo.AddComponent<Light>();
        li.type = LightType.Directional;
        li.intensity = 1.7f;
        lightGo.transform.rotation = Quaternion.Euler(48f, 32f, 0f);
        var fillGo = new GameObject("ShotFill");
        var fill = fillGo.AddComponent<Light>();
        fill.type = LightType.Directional;
        fill.intensity = 0.55f;
        fillGo.transform.rotation = Quaternion.Euler(20f, -120f, 0f);

        const int W = 1600, H = 760;
        var rt = new RenderTexture(W, H, 24);
        cam.targetTexture = rt;
        cam.Render();
        RenderTexture.active = rt;
        var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
        tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
        tex.Apply();
        File.WriteAllBytes(Path.Combine(ShotDir, fileName), tex.EncodeToPNG());
        RenderTexture.active = null;
        UnityEngine.Object.DestroyImmediate(rt);
        UnityEngine.Object.DestroyImmediate(root);
        UnityEngine.Object.DestroyImmediate(camGo);
        UnityEngine.Object.DestroyImmediate(lightGo);
        UnityEngine.Object.DestroyImmediate(fillGo);
        L("shot saved: " + fileName);
    }
}
