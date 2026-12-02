using System.Collections.Generic;
using TMPro;
using UnityEditor;
using UnityEngine;
using UnityEngine.TextCore.LowLevel;

// Japanese fallback font wiring for the localization pass (2026-12-02).
// The UI font (MalgunGothicBold SDF, dynamic) has no glyphs for 56 of the
// characters the Japanese table needs (・, ー and 54 kanji), so a subset
// Noto Sans JP Bold (OFL, see Assets/Fonts/NotoSansJP-OFL.txt) is created
// as a dynamic TMP font asset and registered as a fallback both on the
// Malgun asset itself and in TMP Settings, which together cover every
// TMP_Text in the game.
//
// Run: Unity -batchmode -nographics -quit -executeMethod LocalizationFontSetup.Apply
public static class LocalizationFontSetup
{
    private const string SourceFontPath = "Assets/Fonts/NotoSansJP-Bold.ttf";
    private const string FontAssetPath = "Assets/Fonts/NotoSansJP-Bold SDF.asset";
    private const string MalgunAssetPath = "Assets/Fonts/MalgunGothicBold SDF.asset";
    private const string TmpSettingsPath = "Assets/TextMesh Pro/Resources/TMP Settings.asset";

    public static void Apply()
    {
        var sourceFont = AssetDatabase.LoadAssetAtPath<Font>(SourceFontPath);
        if (sourceFont == null)
        {
            Debug.LogError("[LocalizationFontSetup] Source font not found: " + SourceFontPath);
            EditorApplication.Exit(1);
            return;
        }

        var fontAsset = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>(FontAssetPath);
        if (fontAsset == null)
        {
            fontAsset = TMP_FontAsset.CreateFontAsset(sourceFont, 90, 9,
                GlyphRenderMode.SDFAA, 1024, 1024, AtlasPopulationMode.Dynamic, true);
            if (fontAsset == null)
            {
                Debug.LogError("[LocalizationFontSetup] CreateFontAsset failed");
                EditorApplication.Exit(1);
                return;
            }
            fontAsset.name = "NotoSansJP-Bold SDF";
            AssetDatabase.CreateAsset(fontAsset, FontAssetPath);
            if (fontAsset.material != null && string.IsNullOrEmpty(AssetDatabase.GetAssetPath(fontAsset.material)))
            {
                fontAsset.material.name = "NotoSansJP-Bold SDF Material";
                AssetDatabase.AddObjectToAsset(fontAsset.material, fontAsset);
            }
            if (fontAsset.atlasTextures != null)
            {
                for (int i = 0; i < fontAsset.atlasTextures.Length; i++)
                {
                    var tex = fontAsset.atlasTextures[i];
                    if (tex != null && string.IsNullOrEmpty(AssetDatabase.GetAssetPath(tex)))
                    {
                        tex.name = "NotoSansJP-Bold SDF Atlas " + i;
                        AssetDatabase.AddObjectToAsset(tex, fontAsset);
                    }
                }
            }
            EditorUtility.SetDirty(fontAsset);
            Debug.Log("[LocalizationFontSetup] Created " + FontAssetPath);
        }

        AddFallbackToFontAsset(MalgunAssetPath, fontAsset);
        AddFallbackToTmpSettings(fontAsset);

        AssetDatabase.SaveAssets();
        AssetDatabase.Refresh();
        Debug.Log("[LocalizationFontSetup] Done");
    }

    private static void AddFallbackToFontAsset(string path, TMP_FontAsset fallback)
    {
        var primary = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>(path);
        if (primary == null)
        {
            Debug.LogWarning("[LocalizationFontSetup] Primary font asset not found: " + path);
            return;
        }
        var table = primary.fallbackFontAssetTable;
        if (table == null)
        {
            Debug.LogWarning("[LocalizationFontSetup] fallbackFontAssetTable null on " + path);
            return;
        }
        if (!table.Contains(fallback))
        {
            table.Add(fallback);
            EditorUtility.SetDirty(primary);
            Debug.Log("[LocalizationFontSetup] Added fallback to " + path);
        }
    }

    private static void AddFallbackToTmpSettings(TMP_FontAsset fallback)
    {
        var settings = AssetDatabase.LoadAssetAtPath<TMP_Settings>(TmpSettingsPath);
        if (settings == null)
        {
            Debug.LogWarning("[LocalizationFontSetup] TMP Settings not found: " + TmpSettingsPath);
            return;
        }
        var so = new SerializedObject(settings);
        var list = so.FindProperty("m_fallbackFontAssets");
        if (list == null)
        {
            Debug.LogWarning("[LocalizationFontSetup] m_fallbackFontAssets not found on TMP Settings");
            return;
        }
        for (int i = 0; i < list.arraySize; i++)
        {
            if (list.GetArrayElementAtIndex(i).objectReferenceValue == fallback) return;
        }
        list.InsertArrayElementAtIndex(list.arraySize);
        list.GetArrayElementAtIndex(list.arraySize - 1).objectReferenceValue = fallback;
        so.ApplyModifiedPropertiesWithoutUndo();
        EditorUtility.SetDirty(settings);
        Debug.Log("[LocalizationFontSetup] Added fallback to TMP Settings");
    }
}
