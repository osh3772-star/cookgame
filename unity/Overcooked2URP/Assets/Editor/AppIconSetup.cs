using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEngine;

// Applies Assets/Art/UI/AppIcon.png as the player icon (default + Standalone).
// Run: Unity -batchmode -nographics -quit -executeMethod AppIconSetup.Apply
public static class AppIconSetup
{
    private const string IconPath = "Assets/Art/UI/AppIcon.png";

    public static void Apply()
    {
        var tex = AssetDatabase.LoadAssetAtPath<Texture2D>(IconPath);
        if (tex == null)
            throw new Exception("AppIcon texture not found at " + IconPath);
        var icons = new[] { tex };
        PlayerSettings.SetIcons(NamedBuildTarget.Standalone, icons, IconKind.Application);
        PlayerSettings.SetIconsForTargetGroup(BuildTargetGroup.Unknown, icons);
        AssetDatabase.SaveAssets();
        Debug.Log("[AppIconSetup] icons applied from " + IconPath);
    }
}
