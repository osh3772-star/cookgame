using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// World-map-only asset shard (RAM On-Demand Unit 3: Assets/Resources/Catalog/Oc2MapCatalog.asset).
    /// Mounted exclusively while WorldMapScene is active and unloaded upon entering a kitchen stage.
    /// </summary>
    [CreateAssetMenu(fileName = "Oc2MapCatalog", menuName = "Overcooked/Map Asset Shard")]
    public class Oc2MapCatalog : ScriptableObject
    {
        public const string ResourcePath = "Catalog/Oc2MapCatalog";

        [Header("World Map Diorama & Vehicle")]
        public GameObject worldMapConnectedFbx;
        public GameObject foodTruckFbx;
        public GameObject truckPontoonsFbx;

        [Header("World Map Winter Island Diorama Subset")]
        public GameObject winterWorldMapIslandFbx;
        public GameObject winterIceBlockFbx;
        public GameObject winterMarketStallFbx;
        public GameObject winterCabinSmallFbx;
        public GameObject winterPineTreeSnowFbx;
        public GameObject winterDecoratedTreeFbx;
        public GameObject winterSnowmanFbx;
        public GameObject winterGiftBoxSetFbx;
        public GameObject winterSantaNpcFbx;
        public GameObject winterReindeerFbx;
        public GameObject winterCandyCaneFbx;
        public GameObject winterStreetLampFbx;
        public Texture2D winterIceCrystalAlbedo;
        public Texture2D winterIceCrystalNormal;
    }
}
