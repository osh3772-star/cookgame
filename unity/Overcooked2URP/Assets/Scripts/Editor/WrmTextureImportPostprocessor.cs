using UnityEditor;
using UnityEngine;

namespace Overcooked.WorldMapRemaster.Editor
{
    /// <summary>
    /// Enforces Section 16.4 color-space & normal-map import rules for all World Map Remaster textures
    /// under Assets/Art/WorldMapRemaster/Textures/.
    /// </summary>
    public sealed class WrmTextureImportPostprocessor : AssetPostprocessor
    {
        private void OnPreprocessTexture()
        {
            if (string.IsNullOrEmpty(assetPath)) return;
            string p = assetPath.Replace('\\', '/');
            if (!p.Contains("WorldMapRemaster/Textures/")) return;

            var importer = (TextureImporter)assetImporter;
            importer.wrapMode = TextureWrapMode.Repeat;
            importer.filterMode = FilterMode.Trilinear;
            importer.anisoLevel = 4;
            importer.mipmapEnabled = true;

            if (p.EndsWith("_Normal.png"))
            {
                importer.textureType = TextureImporterType.NormalMap;
                importer.sRGBTexture = false;
                importer.textureCompression = TextureImporterCompression.CompressedHQ;
            }
            else if (p.EndsWith("_URP_MetSmooth.png") || p.EndsWith("_AO.png") || p.EndsWith("_ORM.png"))
            {
                importer.textureType = TextureImporterType.Default;
                importer.sRGBTexture = false;
                importer.alphaSource = TextureImporterAlphaSource.FromInput;
                importer.textureCompression = TextureImporterCompression.CompressedHQ;
            }
            else
            {
                importer.textureType = TextureImporterType.Default;
                importer.sRGBTexture = true;
                importer.textureCompression = TextureImporterCompression.CompressedHQ;
            }
        }
    }
}
