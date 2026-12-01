using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Per-world kitchen environment asset shard (RAM On-Demand Unit 3:
    /// Assets/Resources/Catalog/Oc2WorldEnv_&lt;worldKey&gt;.asset).
    /// Only one world shard is mounted at a time while in KitchenStageScene.
    /// </summary>
    [CreateAssetMenu(fileName = "Oc2WorldEnvCatalog", menuName = "Overcooked/World Env Asset Shard")]
    public class Oc2WorldEnvCatalog : ScriptableObject
    {
        public const string ResourcePrefix = "Catalog/Oc2WorldEnv_";

        public string worldKey;

        [Header("Story Architecture & Props")]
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
        public GameObject joystickFbx;

        [Header("Visitors & Seating")]
        public GameObject dinerTableVisitorsFbx;
        public GameObject bistroStoolFbx;
        public GameObject flotationTubeVisitorFbx;
        public GameObject minerVisitorFbx;
        public GameObject minerWoodBenchFbx;
        public GameObject seatedCaramelVisitorFbx;
        public GameObject kidVisitorFbx;
        public GameObject gondolaSeatsFbx;
        public GameObject castleBearGuestFbx;
        public GameObject castleFoxGuestFbx;
        public GameObject alienDinerGreenFbx;
        public GameObject alienDinerPurpleFbx;
        public GameObject bistroGrannyDinerFbx;
        public GameObject skyAviatorDinerFbx;
        public Material dinerBistroBlueMat;
        public Material dinerBistroSageMat;
        public RuntimeAnimatorController alienDinerAnimatorController;
        public RuntimeAnimatorController santaNpcAnimatorController;

        [Header("Beach Props")]
        public GameObject beachPalmTreeFbx;
        public GameObject beachParasolFbx;
        public GameObject beachSurfboardFbx;
        public GameObject beachBallFbx;
        public GameObject beachSandcastleFbx;
        public GameObject beachChairFbx;
        public GameObject beachTikiTorchFbx;
        public GameObject beachCoconutFbx;
        public GameObject beachLifeRingFbx;
        public GameObject beachStarfishFbx;

        [Header("Winter Kitchen Kit")]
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

        [Header("Winter PBR Surface Textures")]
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
    }
}
