using System.IO;
using UnityEditor;
using UnityEngine;

namespace Overcooked.Editor
{
    public static class WinterAssetsWire
    {
        private const string WinterModelsDir = "Assets/Art/Models/Winter";
        private const string WinterTexturesDir = "Assets/Art/Textures/Winter";
        private const string SpritesDir = "Assets/Resources/Sprites";
        private const string CatalogPath = "Assets/Resources/Oc2AssetCatalog.asset";

        private static readonly string[] WinterTextureFiles =
        {
            "T_Winter_Cobble_Albedo.png", "T_Winter_Cobble_Normal.png",
            "T_Winter_TimberPlank_Albedo.png", "T_Winter_TimberPlank_Normal.png",
            "T_Winter_Snow_Albedo.png", "T_Winter_Snow_Normal.png",
            "T_Winter_IceCrystal_Albedo.png", "T_Winter_IceCrystal_Normal.png",
            "T_Winter_ArcticWater_Albedo.png", "T_Winter_ArcticWater_Normal.png",
            "T_Winter_MarketWood_Albedo.png", "T_Winter_MarketWood_Normal.png",
            "T_Winter_FabricFelt_Albedo.png", "T_Winter_FabricFelt_Normal.png",
            "T_Winter_PineNeedles_Albedo.png", "T_Winter_PineNeedles_Normal.png",
        };

        private static readonly string[] WinterSpriteIds =
        {
            "milk", "whipped_cream", "marshmallow", "dried_fruit", "orange",
            "xmas_cookie", "xmas_pudding", "hot_chocolate", "mug"
        };

        [MenuItem("Overcooked/Wire Winter Seasonal Assets")]
        public static string WireAll()
        {
            AssetDatabase.Refresh(ImportAssetOptions.ForceUpdate);

            // 1. Configure all 9 Winter PNGs as crisp transparent UI Sprites
            int spritesConfigured = 0;
            foreach (string id in WinterSpriteIds)
            {
                string path = $"{SpritesDir}/{id}.png";
                var imp = AssetImporter.GetAtPath(path) as TextureImporter;
                if (imp == null) continue;
                bool changed = false;
                if (imp.textureType != TextureImporterType.Sprite) { imp.textureType = TextureImporterType.Sprite; changed = true; }
                if (imp.spriteImportMode != SpriteImportMode.Single) { imp.spriteImportMode = SpriteImportMode.Single; changed = true; }
                if (!imp.alphaIsTransparency) { imp.alphaIsTransparency = true; changed = true; }
                if (imp.mipmapEnabled) { imp.mipmapEnabled = false; changed = true; }
                if (changed) imp.SaveAndReimport();
                spritesConfigured++;
            }

            // 1b. Configure all 16 seamless Winter PBR Albedo & Normal textures
            int texturesConfigured = 0;
            foreach (string texFile in WinterTextureFiles)
            {
                string path = $"{WinterTexturesDir}/{texFile}";
                var imp = AssetImporter.GetAtPath(path) as TextureImporter;
                if (imp == null) continue;
                bool isNormal = texFile.Contains("_Normal");
                bool changed = false;
                var wantType = isNormal ? TextureImporterType.NormalMap : TextureImporterType.Default;
                if (imp.textureType != wantType) { imp.textureType = wantType; changed = true; }
                if (imp.wrapMode != TextureWrapMode.Repeat) { imp.wrapMode = TextureWrapMode.Repeat; changed = true; }
                if (imp.anisoLevel != 8) { imp.anisoLevel = 8; changed = true; }
                if (!isNormal && !imp.sRGBTexture) { imp.sRGBTexture = true; changed = true; }
                if (changed) imp.SaveAndReimport();
                texturesConfigured++;
            }

            // 2. Wire all 24 Winter FBXs + 16 PBR Textures + 9 Sprites into Oc2AssetCatalog
            var catalog = AssetDatabase.LoadAssetAtPath<Oc2AssetCatalog>(CatalogPath);
            if (catalog == null) return "ERROR: Could not load Oc2AssetCatalog.asset";

            GameObject LoadFbx(string fileName) => AssetDatabase.LoadAssetAtPath<GameObject>($"{WinterModelsDir}/{fileName}");

            catalog.winterSantaHatFbx = LoadFbx("WinterSantaHat.fbx");
            catalog.winterIceBlockFbx = LoadFbx("WinterIceBlock.fbx");
            catalog.winterIcicleClusterFbx = LoadFbx("WinterIcicleCluster.fbx");
            catalog.winterMarketStallFbx = LoadFbx("WinterMarketStall.fbx");
            catalog.winterCabinSmallFbx = LoadFbx("WinterCabinSmall.fbx");
            catalog.winterPineTreeSnowFbx = LoadFbx("WinterPineTreeSnow.fbx");
            catalog.winterDecoratedTreeFbx = LoadFbx("WinterDecoratedTree.fbx");
            catalog.winterSnowmanFbx = LoadFbx("WinterSnowman.fbx");
            catalog.winterGiftBoxSetFbx = LoadFbx("WinterGiftBoxSet.fbx");
            catalog.winterSantaToySackFbx = LoadFbx("WinterSantaToySack.fbx");
            catalog.winterSantaNpcFbx = LoadFbx("WinterSantaNpc.fbx");
            catalog.winterReindeerFbx = LoadFbx("WinterReindeer.fbx");
            catalog.winterCandyCaneFbx = LoadFbx("WinterCandyCane.fbx");
            catalog.winterStreetLampFbx = LoadFbx("WinterStreetLamp.fbx");
            catalog.winterWreathAndSockFbx = LoadFbx("WinterWreathAndSock.fbx");
            catalog.winterToyTrainFbx = LoadFbx("WinterToyTrain.fbx");
            catalog.winterSnowBunkerFbx = LoadFbx("WinterSnowBunker.fbx");
            catalog.winterCannonFbx = LoadFbx("WinterCannon.fbx");
            catalog.winterPortalArchFbx = LoadFbx("WinterPortalArch.fbx");
            catalog.winterBackpackFbx = LoadFbx("WinterBackpack.fbx");
            catalog.winterButtonPedestalFbx = LoadFbx("WinterButtonPedestal.fbx");
            catalog.winterMugFbx = LoadFbx("WinterMug.fbx");
            catalog.winterFoodPackFbx = LoadFbx("WinterFoodPack.fbx");
            catalog.winterWorldMapIslandFbx = LoadFbx("WinterWorldMapIsland.fbx");

            Texture2D LoadTex(string fileName) => AssetDatabase.LoadAssetAtPath<Texture2D>($"{WinterTexturesDir}/{fileName}");
            catalog.winterCobbleAlbedo = LoadTex("T_Winter_Cobble_Albedo.png");
            catalog.winterCobbleNormal = LoadTex("T_Winter_Cobble_Normal.png");
            catalog.winterTimberPlankAlbedo = LoadTex("T_Winter_TimberPlank_Albedo.png");
            catalog.winterTimberPlankNormal = LoadTex("T_Winter_TimberPlank_Normal.png");
            catalog.winterSnowAlbedo = LoadTex("T_Winter_Snow_Albedo.png");
            catalog.winterSnowNormal = LoadTex("T_Winter_Snow_Normal.png");
            catalog.winterIceCrystalAlbedo = LoadTex("T_Winter_IceCrystal_Albedo.png");
            catalog.winterIceCrystalNormal = LoadTex("T_Winter_IceCrystal_Normal.png");
            catalog.winterArcticWaterAlbedo = LoadTex("T_Winter_ArcticWater_Albedo.png");
            catalog.winterArcticWaterNormal = LoadTex("T_Winter_ArcticWater_Normal.png");
            catalog.winterMarketWoodAlbedo = LoadTex("T_Winter_MarketWood_Albedo.png");
            catalog.winterMarketWoodNormal = LoadTex("T_Winter_MarketWood_Normal.png");
            catalog.winterFabricFeltAlbedo = LoadTex("T_Winter_FabricFelt_Albedo.png");
            catalog.winterFabricFeltNormal = LoadTex("T_Winter_FabricFelt_Normal.png");
            catalog.winterPineNeedlesAlbedo = LoadTex("T_Winter_PineNeedles_Albedo.png");
            catalog.winterPineNeedlesNormal = LoadTex("T_Winter_PineNeedles_Normal.png");

            int wiredTextures = 0;
            Texture2D[] allTex =
            {
                catalog.winterCobbleAlbedo, catalog.winterCobbleNormal,
                catalog.winterTimberPlankAlbedo, catalog.winterTimberPlankNormal,
                catalog.winterSnowAlbedo, catalog.winterSnowNormal,
                catalog.winterIceCrystalAlbedo, catalog.winterIceCrystalNormal,
                catalog.winterArcticWaterAlbedo, catalog.winterArcticWaterNormal,
                catalog.winterMarketWoodAlbedo, catalog.winterMarketWoodNormal,
                catalog.winterFabricFeltAlbedo, catalog.winterFabricFeltNormal,
                catalog.winterPineNeedlesAlbedo, catalog.winterPineNeedlesNormal
            };
            foreach (var t in allTex) if (t != null) wiredTextures++;

            int wiredFbxs = 0;
            GameObject[] allFbxs =
            {
                catalog.winterSantaHatFbx, catalog.winterIceBlockFbx, catalog.winterIcicleClusterFbx,
                catalog.winterMarketStallFbx, catalog.winterCabinSmallFbx, catalog.winterPineTreeSnowFbx,
                catalog.winterDecoratedTreeFbx, catalog.winterSnowmanFbx, catalog.winterGiftBoxSetFbx,
                catalog.winterSantaToySackFbx, catalog.winterSantaNpcFbx, catalog.winterReindeerFbx,
                catalog.winterCandyCaneFbx, catalog.winterStreetLampFbx, catalog.winterWreathAndSockFbx,
                catalog.winterToyTrainFbx, catalog.winterSnowBunkerFbx, catalog.winterCannonFbx,
                catalog.winterPortalArchFbx, catalog.winterBackpackFbx, catalog.winterButtonPedestalFbx,
                catalog.winterMugFbx, catalog.winterFoodPackFbx
            };
            foreach (var g in allFbxs) if (g != null) wiredFbxs++;

            int wiredSprites = 0;
            foreach (string id in WinterSpriteIds)
            {
                var sp = AssetDatabase.LoadAssetAtPath<Sprite>($"{SpritesDir}/{id}.png");
                if (sp == null) continue;
                int existingIdx = catalog.sprites.FindIndex(e => string.Equals(e.id, id, System.StringComparison.OrdinalIgnoreCase));
                var entry = new Oc2SpriteEntry { id = id, sprite = sp };
                if (existingIdx >= 0) catalog.sprites[existingIdx] = entry;
                else catalog.sprites.Add(entry);
                wiredSprites++;
            }

            EditorUtility.SetDirty(catalog);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            return $"OK: Wired {wiredFbxs}/23+island Winter FBXs, {wiredTextures}/16 PBR Textures (configured={texturesConfigured}), and {wiredSprites}/9 Winter Sprites (configured={spritesConfigured}) into Oc2AssetCatalog.";
        }
    }
}
