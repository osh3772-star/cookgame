using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    [Serializable]
    public struct Oc2SpriteEntry
    {
        public string id;
        public Sprite sprite;
    }

    [CreateAssetMenu(fileName = "Oc2AssetCatalog", menuName = "Overcooked/Asset Catalog")]
    public class Oc2AssetCatalog : ScriptableObject
    {
        [Header("Typography & Rendering")]
        public TMP_FontAsset malgunFont;
        public VolumeProfile globalVolumeProfile;
        public Material skyboxMaterial;

        [Header("Crafted Surface Materials")]
        public Material castleTileFloorMat;
        public Material royalRunnerMat;
        public Material courtyardGroundMat;
        public Material bistroOakFloorMat;
        public Material bistroPlasterWallMat;
        public Material balloonDeckMat;
        public Material stylizedWaterMat;
        public Material counterSageMat;
        public Material counterTimberMat;
        public Material butcherBlockMat;
        public Material slateTopMat;
        public Material brushedSteelMat;
        public Material brassGoldMat;
        public Material crispPlateMat;
        public Material dirtyPlateMat;
        public Material conveyorBeltMat;
        public Material cloudMat;
        public Material ringChef1Mat;
        public Material ringChef2Mat;
        public Material nightSushiFloorMat;
        public Material cherryBlossomMat;
        public Material mineOcherFloorMat;
        public Material mineDarkRockMat;
        public Material crystalBlueGlowMat;
        public Material crystalGreenGlowMat;

        [Header("Particle Materials")]
        public Material particleAlphaMat;
        public Material particleAdditiveMat;

        [Header("FBX Prefabs")]
        public GameObject chefAnimatedFbx;
        public GameObject chefHero01Fbx;
        public GameObject chefHero02Fbx;
        public GameObject worldMapConnectedFbx;
        public GameObject foodTruckFbx;
        public GameObject truckPontoonsFbx;
        public GameObject equipmentFbx;
        public GameObject choppingBoardKnifeFbx;
        public GameObject appliancesFbx;
        public GameObject baseIngredientsFbx;
        public GameObject ingredientOverrideFbx;
        public GameObject dlcIngredientsFbx;
        public GameObject saladPropsFbx;
        public GameObject dlcVesselsFbx;
        public GameObject ingredientCrateFbx;
        public GameObject story16BalloonFbx;
        public GameObject castleNorthWallFbx;
        public GameObject bistroNorthWallFbx;
        public GameObject restaurantEnvironmentFbx;
        public GameObject story12WatersideLanternFbx;
        public GameObject story15GondolaFbx;
        public GameObject story21RiverRaftsFbx;
        public GameObject story21RiverBankFbx;
        public GameObject story22SkyGondolasFbx;
        public GameObject story22RoofVentFbx;
        public GameObject story23ShuttleBasketFbx;
        public GameObject story23DiningCheckeredFbx;
        public GameObject story24MineShellFbx;
        public GameObject mineTimberNorthWallFbx;
        public GameObject story25CrystalBlueFbx;
        public GameObject story25CrystalGreenFbx;
        public GameObject story26MineFloorFbx;
        public GameObject story26TurntableTrimFbx;
        public GameObject dinerTableVisitorsFbx;
        public GameObject bistroStoolFbx;
        public GameObject flotationTubeVisitorFbx;
        public GameObject minerVisitorFbx;
        public GameObject minerWoodBenchFbx;
        public GameObject seatedCaramelVisitorFbx;
        public GameObject kidVisitorFbx;
        public GameObject gondolaSeatsFbx;
        public GameObject beachPalmTreeFbx;
        public GameObject beachParasolFbx;
        public GameObject beachSurfboardFbx;
        public GameObject beachBallFbx;
        public GameObject beachSandcastleFbx;
        public GameObject beachChairFbx;
        public GameObject beachTikiTorchFbx;
        public GameObject beachCoconutFbx;
        public GameObject beachLifeRingFbx;
        public GameObject joystickFbx;

        [Header("Winter Seasonal Kit (Blender 5.3 FBXs)")]
        public GameObject winterSantaHatFbx;
        public GameObject winterIceBlockFbx;
        public GameObject winterIcicleClusterFbx;
        public GameObject winterMarketStallFbx;
        public GameObject winterCabinSmallFbx;
        public GameObject winterPineTreeSnowFbx;
        public GameObject winterDecoratedTreeFbx;
        public GameObject winterSnowmanFbx;
        public GameObject winterGiftBoxSetFbx;
        public GameObject winterSantaToySackFbx;
        public GameObject winterSantaNpcFbx;
        public GameObject winterReindeerFbx;
        public GameObject winterCandyCaneFbx;
        public GameObject winterStreetLampFbx;
        public GameObject winterWreathAndSockFbx;
        public GameObject winterToyTrainFbx;
        public GameObject winterSnowBunkerFbx;
        public GameObject winterCannonFbx;
        public GameObject winterPortalArchFbx;
        public GameObject winterBackpackFbx;
        public GameObject winterButtonPedestalFbx;
        public GameObject winterMugFbx;
        public GameObject winterFoodPackFbx;
        public GameObject winterWorldMapIslandFbx;

        [Header("Winter PBR Surface Textures (512x512 Seamless)")]
        public Texture2D winterCobbleAlbedo;
        public Texture2D winterCobbleNormal;
        public Texture2D winterTimberPlankAlbedo;
        public Texture2D winterTimberPlankNormal;
        public Texture2D winterSnowAlbedo;
        public Texture2D winterSnowNormal;
        public Texture2D winterIceCrystalAlbedo;
        public Texture2D winterIceCrystalNormal;
        public Texture2D winterArcticWaterAlbedo;
        public Texture2D winterArcticWaterNormal;
        public Texture2D winterMarketWoodAlbedo;
        public Texture2D winterMarketWoodNormal;
        public Texture2D winterFabricFeltAlbedo;
        public Texture2D winterFabricFeltNormal;
        public Texture2D winterPineNeedlesAlbedo;
        public Texture2D winterPineNeedlesNormal;

        public GameObject[] fkChefRosterFbxs;
        public GameObject tripoChefFbx;
        public GameObject chefKnifeFbx;

        [Header("Animation Controllers")]
        public RuntimeAnimatorController chefAnimatorController;
        public RuntimeAnimatorController dinerAnimatorController;
        public RuntimeAnimatorController kidVisitorAnimatorController;
        public RuntimeAnimatorController tripoChefAnimatorController;

        [Header("UI & HUD Sprites")]
        public List<Oc2SpriteEntry> sprites = new List<Oc2SpriteEntry>();

        private Dictionary<string, Sprite> _spriteLookup;

        public Sprite GetSprite(string id)
        {
            if (string.IsNullOrEmpty(id)) return null;
            if (_spriteLookup == null)
            {
                _spriteLookup = new Dictionary<string, Sprite>(StringComparer.OrdinalIgnoreCase);
                for (int i = 0; i < sprites.Count; i++)
                {
                    if (!string.IsNullOrEmpty(sprites[i].id) && sprites[i].sprite != null)
                    {
                        _spriteLookup[sprites[i].id] = sprites[i].sprite;
                    }
                }
            }
            if (_spriteLookup.TryGetValue(id, out var sp) && sp != null) return sp;
            return Resources.Load<Sprite>($"Sprites/{id}");
        }

        public static Oc2AssetCatalog LoadDefault()
        {
            return Resources.Load<Oc2AssetCatalog>("Oc2AssetCatalog");
        }
    }
}
