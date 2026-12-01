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

    /// <summary>
    /// Core asset catalog (Assets/Resources/Oc2AssetCatalog.asset).
    /// Serializes ONLY always-resident Core assets (chefs, shared kitchen equipment &amp; ingredients,
    /// shared materials, animator controllers, UI sprites, font, volume profile).
    /// Map-exclusive and World-exclusive environment assets live in sharded ScriptableObjects under
    /// Resources/Catalog/ (Oc2MapCatalog and Oc2WorldEnvCatalog) so only Core + 1 active shard resides in RAM.
    /// </summary>
    [CreateAssetMenu(fileName = "Oc2AssetCatalog", menuName = "Overcooked/Asset Catalog")]
    public class Oc2AssetCatalog : ScriptableObject
    {
        [Header("Typography & Rendering (Core)")]
        public TMP_FontAsset malgunFont;
        public VolumeProfile globalVolumeProfile;
        public Material skyboxMaterial;

        [Header("Crafted Surface Materials (Core)")]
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

        [Header("Particle Materials (Core)")]
        public Material particleAlphaMat;
        public Material particleAdditiveMat;

        [Header("Chefs & Shared Kitchen Libraries (Core)")]
        public GameObject chefAnimatedFbx;
        public GameObject chefHero01Fbx;
        public GameObject chefHero02Fbx;
        public GameObject equipmentFbx;
        public GameObject choppingBoardKnifeFbx;
        public GameObject appliancesFbx;
        public GameObject baseIngredientsFbx;
        public GameObject ingredientOverrideFbx;
        public GameObject dlcIngredientsFbx;
        public GameObject saladPropsFbx;
        public GameObject dlcVesselsFbx;
        public GameObject ingredientCrateFbx;
        public GameObject[] fkChefRosterFbxs;
        public GameObject tripoChefFbx;
        public GameObject chefKnifeFbx;

        [Header("Animation Controllers (Core)")]
        public RuntimeAnimatorController chefAnimatorController;
        public RuntimeAnimatorController dinerAnimatorController;
        public RuntimeAnimatorController kidVisitorAnimatorController;
        public RuntimeAnimatorController tripoChefAnimatorController;

        [Header("UI & HUD Sprites (Core)")]
        public List<Oc2SpriteEntry> sprites = new List<Oc2SpriteEntry>();

        [NonSerialized] private Dictionary<string, Sprite> _spriteLookup;
        [NonSerialized] private Oc2MapCatalog _activeMapShard;
        [NonSerialized] private Oc2WorldEnvCatalog _activeWorldShard;
        [NonSerialized] private string _activeWorldKey;

        private static Oc2AssetCatalog s_cachedCore;
        private static ResourceRequest s_pendingWorldReq;
        private static Oc2WorldEnvCatalog s_preloadedWorldShard;
        private static string s_pendingWorldKey;
        private static float s_pendingStartedRealtime;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            if (s_cachedCore != null)
            {
                s_cachedCore._activeMapShard = null;
                s_cachedCore._activeWorldShard = null;
                s_cachedCore._activeWorldKey = null;
                s_cachedCore._spriteLookup = null;
            }
            s_cachedCore = null;
            s_pendingWorldReq = null;
            s_preloadedWorldShard = null;
            s_pendingWorldKey = null;
            s_pendingStartedRealtime = 0f;
        }

        public bool IsMapShardMounted => _activeMapShard != null;
        public string ActiveWorldShardKey => _activeWorldShard != null ? _activeWorldKey : null;
        public Oc2MapCatalog ActiveMapShard => _activeMapShard;
        public Oc2WorldEnvCatalog ActiveWorldShard => _activeWorldShard;

        public static bool IsShardPreloadInFlight
            => s_pendingWorldReq != null && !s_pendingWorldReq.isDone &&
               (Time.realtimeSinceStartup - s_pendingStartedRealtime) < 4.0f;

        /// <summary>
        /// Pins any completed async WorldEnv preload into a strong managed reference so
        /// Resources.UnloadUnusedAssets() can sweep the outgoing shard without collecting
        /// the incoming preloaded shard before KitchenMatchDirector mounts it.
        /// </summary>
        public static void PinCompletedPreload()
        {
            if (s_pendingWorldReq != null && s_pendingWorldReq.isDone)
            {
                s_preloadedWorldShard = s_pendingWorldReq.asset as Oc2WorldEnvCatalog;
                s_pendingWorldReq = null;
            }
        }

        /// <summary>
        /// Starts async loading of the destination stage's WorldEnv shard so it hides
        /// inside Oc2LoadingScreen's scene transition window.
        /// </summary>
        public static void BeginPreloadWorldShard(string stageOrCourseId)
        {
            string key = Oc2AssetUnload.ResolveWorldKey(stageOrCourseId);
            if (s_preloadedWorldShard != null && string.Equals(s_pendingWorldKey, key, StringComparison.Ordinal))
                return;
            if (s_pendingWorldReq != null && string.Equals(s_pendingWorldKey, key, StringComparison.Ordinal))
                return;
            if (s_preloadedWorldShard != null)
            {
                var stale = s_preloadedWorldShard;
                s_preloadedWorldShard = null;
                Resources.UnloadAsset(stale);
            }
            s_pendingWorldKey = key;
            s_pendingStartedRealtime = Time.realtimeSinceStartup;
            s_pendingWorldReq = Resources.LoadAsync<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + key);
        }

        /// <summary>
        /// Mounts the Map shard and unmounts any active WorldEnv shard (Core + Map only).
        /// </summary>
        public void ActivateMapShard()
        {
            if (s_cachedCore == null && string.Equals(name, "Oc2AssetCatalog", StringComparison.Ordinal))
                s_cachedCore = this;
            ReleaseWorldShard();
            if (_activeMapShard == null)
            {
                _activeMapShard = Resources.Load<Oc2MapCatalog>(Oc2MapCatalog.ResourcePath);
            }
        }

        public void ReleaseMapShard()
        {
            if (_activeMapShard != null)
            {
                var old = _activeMapShard;
                _activeMapShard = null;
                Resources.UnloadAsset(old);
            }
        }

        /// <summary>
        /// Mounts the single WorldEnv shard for the given stage/course and unmounts Map
        /// and any previous WorldEnv shard (Core + 1 WorldEnv only). Synchronous fallback
        /// guarantees gameplay proceeds even if BeginPreloadWorldShard was not called or failed.
        /// </summary>
        public void ActivateWorldShard(string stageOrCourseId)
        {
            if (s_cachedCore == null && string.Equals(name, "Oc2AssetCatalog", StringComparison.Ordinal))
                s_cachedCore = this;
            ReleaseMapShard();
            string key = Oc2AssetUnload.ResolveWorldKey(stageOrCourseId);
            if (_activeWorldShard != null && string.Equals(_activeWorldKey, key, StringComparison.Ordinal))
            {
                if (s_preloadedWorldShard != null && s_preloadedWorldShard != _activeWorldShard)
                    Resources.UnloadAsset(s_preloadedWorldShard);
                s_preloadedWorldShard = null;
                s_pendingWorldReq = null;
                s_pendingWorldKey = null;
                return;
            }

            ReleaseWorldShardKeepPending(key);

            Oc2WorldEnvCatalog loaded = null;
            if (s_preloadedWorldShard != null && string.Equals(s_pendingWorldKey, key, StringComparison.Ordinal))
            {
                loaded = s_preloadedWorldShard;
            }
            else if (s_pendingWorldReq != null && string.Equals(s_pendingWorldKey, key, StringComparison.Ordinal) && s_pendingWorldReq.isDone)
            {
                loaded = s_pendingWorldReq.asset as Oc2WorldEnvCatalog;
            }
            s_preloadedWorldShard = null;
            s_pendingWorldReq = null;
            s_pendingWorldKey = null;

            if (loaded == null)
            {
                loaded = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + key);
            }

            _activeWorldShard = loaded;
            _activeWorldKey = loaded != null ? key : null;
        }

        public void ReleaseWorldShard()
        {
            s_pendingWorldReq = null;
            s_pendingWorldKey = null;
            if (s_preloadedWorldShard != null && s_preloadedWorldShard != _activeWorldShard)
            {
                var pre = s_preloadedWorldShard;
                s_preloadedWorldShard = null;
                Resources.UnloadAsset(pre);
            }
            else
            {
                s_preloadedWorldShard = null;
            }
            if (_activeWorldShard != null)
            {
                var old = _activeWorldShard;
                _activeWorldShard = null;
                _activeWorldKey = null;
                Resources.UnloadAsset(old);
            }
        }

        private void ReleaseWorldShardKeepPending(string keepPendingKey)
        {
            if (!string.Equals(s_pendingWorldKey, keepPendingKey, StringComparison.Ordinal))
            {
                s_pendingWorldReq = null;
                s_pendingWorldKey = null;
                if (s_preloadedWorldShard != null && s_preloadedWorldShard != _activeWorldShard)
                {
                    var pre = s_preloadedWorldShard;
                    s_preloadedWorldShard = null;
                    Resources.UnloadAsset(pre);
                }
                else
                {
                    s_preloadedWorldShard = null;
                }
            }
            if (_activeWorldShard != null)
            {
                var old = _activeWorldShard;
                _activeWorldShard = null;
                _activeWorldKey = null;
                Resources.UnloadAsset(old);
            }
        }

        // ---- Shard Resolution Helpers (Runtime: strictly mounted shard only; EditMode: catalog lookup) ----

        private T ReadMap<T>(Func<Oc2MapCatalog, T> getter) where T : UnityEngine.Object
        {
            if (_activeMapShard != null) return getter(_activeMapShard);
            if (!Application.isPlaying)
            {
                var m = Resources.Load<Oc2MapCatalog>(Oc2MapCatalog.ResourcePath);
                return m != null ? getter(m) : null;
            }
            return null;
        }

        private T ReadWorld<T>(Func<Oc2WorldEnvCatalog, T> getter) where T : UnityEngine.Object
        {
            if (_activeWorldShard != null) return getter(_activeWorldShard);
            if (!Application.isPlaying)
            {
                foreach (var w in Resources.LoadAll<Oc2WorldEnvCatalog>("Catalog"))
                {
                    if (w == null) continue;
                    var v = getter(w);
                    if (v != null) return v;
                }
            }
            return null;
        }

        private T ReadWorldOrMap<T>(Func<Oc2WorldEnvCatalog, T> worldGetter, Func<Oc2MapCatalog, T> mapGetter)
            where T : UnityEngine.Object
        {
            if (_activeWorldShard != null)
            {
                var wv = worldGetter(_activeWorldShard);
                if (wv != null) return wv;
            }
            if (_activeMapShard != null)
            {
                var mv = mapGetter(_activeMapShard);
                if (mv != null) return mv;
            }
            if (!Application.isPlaying)
            {
                var wv = ReadWorld(worldGetter);
                if (wv != null) return wv;
                return ReadMap(mapGetter);
            }
            return null;
        }

        private static void WriteWinterInEditor(Action<Oc2WorldEnvCatalog> writeWorld, Action<Oc2MapCatalog> writeMap = null)
        {
            if (Application.isPlaying) return;
            var w = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "winter");
            if (w != null) writeWorld?.Invoke(w);
            if (writeMap != null)
            {
                var m = Resources.Load<Oc2MapCatalog>(Oc2MapCatalog.ResourcePath);
                if (m != null) writeMap(m);
            }
        }

        // ---- Sharded Properties (Map) ----
        public GameObject worldMapConnectedFbx
        {
            get => ReadMap(m => m.worldMapConnectedFbx);
            set { if (_activeMapShard != null) _activeMapShard.worldMapConnectedFbx = value; }
        }
        public GameObject foodTruckFbx
        {
            get => ReadMap(m => m.foodTruckFbx);
            set { if (_activeMapShard != null) _activeMapShard.foodTruckFbx = value; }
        }
        public GameObject truckPontoonsFbx
        {
            get => ReadMap(m => m.truckPontoonsFbx);
            set { if (_activeMapShard != null) _activeMapShard.truckPontoonsFbx = value; }
        }
        public GameObject winterWorldMapIslandFbx
        {
            get => ReadMap(m => m.winterWorldMapIslandFbx);
            set
            {
                if (_activeMapShard != null) _activeMapShard.winterWorldMapIslandFbx = value;
                WriteWinterInEditor(null, m => m.winterWorldMapIslandFbx = value);
            }
        }

        // ---- Sharded Properties (WorldEnv) ----
        public GameObject story16BalloonFbx => ReadWorld(w => w.story16BalloonFbx);
        public GameObject castleNorthWallFbx => ReadWorld(w => w.castleNorthWallFbx);
        public GameObject bistroNorthWallFbx => ReadWorld(w => w.bistroNorthWallFbx);
        public GameObject restaurantEnvironmentFbx => ReadWorld(w => w.restaurantEnvironmentFbx);
        public GameObject story12WatersideLanternFbx => ReadWorld(w => w.story12WatersideLanternFbx);
        public GameObject story15GondolaFbx => ReadWorld(w => w.story15GondolaFbx);
        public GameObject story21RiverRaftsFbx => ReadWorld(w => w.story21RiverRaftsFbx);
        public GameObject story21RiverBankFbx => ReadWorld(w => w.story21RiverBankFbx);
        public GameObject story22SkyGondolasFbx => ReadWorld(w => w.story22SkyGondolasFbx);
        public GameObject story22RoofVentFbx => ReadWorld(w => w.story22RoofVentFbx);
        public GameObject story23ShuttleBasketFbx => ReadWorld(w => w.story23ShuttleBasketFbx);
        public GameObject story23DiningCheckeredFbx => ReadWorld(w => w.story23DiningCheckeredFbx);
        public GameObject story24MineShellFbx => ReadWorld(w => w.story24MineShellFbx);
        public GameObject mineTimberNorthWallFbx => ReadWorld(w => w.mineTimberNorthWallFbx);
        public GameObject story25CrystalBlueFbx => ReadWorld(w => w.story25CrystalBlueFbx);
        public GameObject story25CrystalGreenFbx => ReadWorld(w => w.story25CrystalGreenFbx);
        public GameObject story26MineFloorFbx => ReadWorld(w => w.story26MineFloorFbx);
        public GameObject story26TurntableTrimFbx => ReadWorld(w => w.story26TurntableTrimFbx);
        public GameObject dinerTableVisitorsFbx => ReadWorld(w => w.dinerTableVisitorsFbx);
        public GameObject bistroStoolFbx => ReadWorld(w => w.bistroStoolFbx);
        public GameObject flotationTubeVisitorFbx => ReadWorld(w => w.flotationTubeVisitorFbx);
        public GameObject minerVisitorFbx => ReadWorld(w => w.minerVisitorFbx);
        public GameObject minerWoodBenchFbx => ReadWorld(w => w.minerWoodBenchFbx);
        public GameObject seatedCaramelVisitorFbx => ReadWorld(w => w.seatedCaramelVisitorFbx);
        public GameObject kidVisitorFbx => ReadWorld(w => w.kidVisitorFbx);
        public GameObject gondolaSeatsFbx => ReadWorld(w => w.gondolaSeatsFbx);
        public GameObject castleBearGuestFbx => ReadWorld(w => w.castleBearGuestFbx);
        public GameObject castleFoxGuestFbx => ReadWorld(w => w.castleFoxGuestFbx);
        public GameObject alienDinerGreenFbx => ReadWorld(w => w.alienDinerGreenFbx);
        public GameObject alienDinerPurpleFbx => ReadWorld(w => w.alienDinerPurpleFbx);
        public GameObject bistroGrannyDinerFbx => ReadWorld(w => w.bistroGrannyDinerFbx);
        public GameObject skyAviatorDinerFbx => ReadWorld(w => w.skyAviatorDinerFbx);
        public Material dinerBistroBlueMat => ReadWorld(w => w.dinerBistroBlueMat);
        public Material dinerBistroSageMat => ReadWorld(w => w.dinerBistroSageMat);
        public RuntimeAnimatorController alienDinerAnimatorController => ReadWorld(w => w.alienDinerAnimatorController);
        public RuntimeAnimatorController santaNpcAnimatorController => ReadWorld(w => w.santaNpcAnimatorController);
        public GameObject beachPalmTreeFbx => ReadWorld(w => w.beachPalmTreeFbx);
        public GameObject beachParasolFbx => ReadWorld(w => w.beachParasolFbx);
        public GameObject beachSurfboardFbx => ReadWorld(w => w.beachSurfboardFbx);
        public GameObject beachBallFbx => ReadWorld(w => w.beachBallFbx);
        public GameObject beachSandcastleFbx => ReadWorld(w => w.beachSandcastleFbx);
        public GameObject beachChairFbx => ReadWorld(w => w.beachChairFbx);
        public GameObject beachTikiTorchFbx => ReadWorld(w => w.beachTikiTorchFbx);
        public GameObject beachCoconutFbx => ReadWorld(w => w.beachCoconutFbx);
        public GameObject beachLifeRingFbx => ReadWorld(w => w.beachLifeRingFbx);
        public GameObject beachStarfishFbx => ReadWorld(w => w.beachStarfishFbx);
        public GameObject joystickFbx => ReadWorld(w => w.joystickFbx);

        // ---- Sharded Properties (Winter Kit & PBR Textures) ----
        public GameObject winterSantaHatFbx
        {
            get => ReadWorld(w => w.winterSantaHatFbx);
            set => WriteWinterInEditor(w => w.winterSantaHatFbx = value);
        }
        public GameObject winterIceBlockFbx
        {
            get => ReadWorldOrMap(w => w.winterIceBlockFbx, m => m.winterIceBlockFbx);
            set => WriteWinterInEditor(w => w.winterIceBlockFbx = value, m => m.winterIceBlockFbx = value);
        }
        public GameObject winterIcicleClusterFbx
        {
            get => ReadWorld(w => w.winterIcicleClusterFbx);
            set => WriteWinterInEditor(w => w.winterIcicleClusterFbx = value);
        }
        public GameObject winterMarketStallFbx
        {
            get => ReadWorldOrMap(w => w.winterMarketStallFbx, m => m.winterMarketStallFbx);
            set => WriteWinterInEditor(w => w.winterMarketStallFbx = value, m => m.winterMarketStallFbx = value);
        }
        public GameObject winterCabinSmallFbx
        {
            get => ReadWorldOrMap(w => w.winterCabinSmallFbx, m => m.winterCabinSmallFbx);
            set => WriteWinterInEditor(w => w.winterCabinSmallFbx = value, m => m.winterCabinSmallFbx = value);
        }
        public GameObject winterPineTreeSnowFbx
        {
            get => ReadWorldOrMap(w => w.winterPineTreeSnowFbx, m => m.winterPineTreeSnowFbx);
            set => WriteWinterInEditor(w => w.winterPineTreeSnowFbx = value, m => m.winterPineTreeSnowFbx = value);
        }
        public GameObject winterDecoratedTreeFbx
        {
            get => ReadWorldOrMap(w => w.winterDecoratedTreeFbx, m => m.winterDecoratedTreeFbx);
            set => WriteWinterInEditor(w => w.winterDecoratedTreeFbx = value, m => m.winterDecoratedTreeFbx = value);
        }
        public GameObject winterSnowmanFbx
        {
            get => ReadWorldOrMap(w => w.winterSnowmanFbx, m => m.winterSnowmanFbx);
            set => WriteWinterInEditor(w => w.winterSnowmanFbx = value, m => m.winterSnowmanFbx = value);
        }
        public GameObject winterGiftBoxSetFbx
        {
            get => ReadWorldOrMap(w => w.winterGiftBoxSetFbx, m => m.winterGiftBoxSetFbx);
            set => WriteWinterInEditor(w => w.winterGiftBoxSetFbx = value, m => m.winterGiftBoxSetFbx = value);
        }
        public GameObject winterSantaToySackFbx
        {
            get => ReadWorld(w => w.winterSantaToySackFbx);
            set => WriteWinterInEditor(w => w.winterSantaToySackFbx = value);
        }
        public GameObject winterSantaNpcFbx
        {
            get => ReadWorldOrMap(w => w.winterSantaNpcFbx, m => m.winterSantaNpcFbx);
            set => WriteWinterInEditor(w => w.winterSantaNpcFbx = value, m => m.winterSantaNpcFbx = value);
        }
        public GameObject winterReindeerFbx
        {
            get => ReadWorldOrMap(w => w.winterReindeerFbx, m => m.winterReindeerFbx);
            set => WriteWinterInEditor(w => w.winterReindeerFbx = value, m => m.winterReindeerFbx = value);
        }
        public GameObject winterCandyCaneFbx
        {
            get => ReadWorldOrMap(w => w.winterCandyCaneFbx, m => m.winterCandyCaneFbx);
            set => WriteWinterInEditor(w => w.winterCandyCaneFbx = value, m => m.winterCandyCaneFbx = value);
        }
        public GameObject winterStreetLampFbx
        {
            get => ReadWorldOrMap(w => w.winterStreetLampFbx, m => m.winterStreetLampFbx);
            set => WriteWinterInEditor(w => w.winterStreetLampFbx = value, m => m.winterStreetLampFbx = value);
        }
        public GameObject winterWreathAndSockFbx
        {
            get => ReadWorld(w => w.winterWreathAndSockFbx);
            set => WriteWinterInEditor(w => w.winterWreathAndSockFbx = value);
        }
        public GameObject winterToyTrainFbx
        {
            get => ReadWorld(w => w.winterToyTrainFbx);
            set => WriteWinterInEditor(w => w.winterToyTrainFbx = value);
        }
        public GameObject winterSnowBunkerFbx
        {
            get => ReadWorld(w => w.winterSnowBunkerFbx);
            set => WriteWinterInEditor(w => w.winterSnowBunkerFbx = value);
        }
        public GameObject winterCannonFbx
        {
            get => ReadWorld(w => w.winterCannonFbx);
            set => WriteWinterInEditor(w => w.winterCannonFbx = value);
        }
        public GameObject winterPortalArchFbx
        {
            get => ReadWorld(w => w.winterPortalArchFbx);
            set => WriteWinterInEditor(w => w.winterPortalArchFbx = value);
        }
        public GameObject winterBackpackFbx
        {
            get => ReadWorld(w => w.winterBackpackFbx);
            set => WriteWinterInEditor(w => w.winterBackpackFbx = value);
        }
        public GameObject winterButtonPedestalFbx
        {
            get => ReadWorld(w => w.winterButtonPedestalFbx);
            set => WriteWinterInEditor(w => w.winterButtonPedestalFbx = value);
        }
        public GameObject winterMugFbx
        {
            get => ReadWorld(w => w.winterMugFbx);
            set => WriteWinterInEditor(w => w.winterMugFbx = value);
        }
        public GameObject winterFoodPackFbx
        {
            get => ReadWorld(w => w.winterFoodPackFbx);
            set => WriteWinterInEditor(w => w.winterFoodPackFbx = value);
        }

        public Texture2D winterCobbleAlbedo
        {
            get => ReadWorld(w => w.winterCobbleAlbedo);
            set => WriteWinterInEditor(w => w.winterCobbleAlbedo = value);
        }
        public Texture2D winterCobbleNormal
        {
            get => ReadWorld(w => w.winterCobbleNormal);
            set => WriteWinterInEditor(w => w.winterCobbleNormal = value);
        }
        public Texture2D winterTimberPlankAlbedo
        {
            get => ReadWorld(w => w.winterTimberPlankAlbedo);
            set => WriteWinterInEditor(w => w.winterTimberPlankAlbedo = value);
        }
        public Texture2D winterTimberPlankNormal
        {
            get => ReadWorld(w => w.winterTimberPlankNormal);
            set => WriteWinterInEditor(w => w.winterTimberPlankNormal = value);
        }
        public Texture2D winterSnowAlbedo
        {
            get => ReadWorld(w => w.winterSnowAlbedo);
            set => WriteWinterInEditor(w => w.winterSnowAlbedo = value);
        }
        public Texture2D winterSnowNormal
        {
            get => ReadWorld(w => w.winterSnowNormal);
            set => WriteWinterInEditor(w => w.winterSnowNormal = value);
        }
        public Texture2D winterIceCrystalAlbedo
        {
            get => ReadWorldOrMap(w => w.winterIceCrystalAlbedo, m => m.winterIceCrystalAlbedo);
            set => WriteWinterInEditor(w => w.winterIceCrystalAlbedo = value, m => m.winterIceCrystalAlbedo = value);
        }
        public Texture2D winterIceCrystalNormal
        {
            get => ReadWorldOrMap(w => w.winterIceCrystalNormal, m => m.winterIceCrystalNormal);
            set => WriteWinterInEditor(w => w.winterIceCrystalNormal = value, m => m.winterIceCrystalNormal = value);
        }
        public Texture2D winterArcticWaterAlbedo
        {
            get => ReadWorld(w => w.winterArcticWaterAlbedo);
            set => WriteWinterInEditor(w => w.winterArcticWaterAlbedo = value);
        }
        public Texture2D winterArcticWaterNormal
        {
            get => ReadWorld(w => w.winterArcticWaterNormal);
            set => WriteWinterInEditor(w => w.winterArcticWaterNormal = value);
        }
        public Texture2D winterMarketWoodAlbedo
        {
            get => ReadWorld(w => w.winterMarketWoodAlbedo);
            set => WriteWinterInEditor(w => w.winterMarketWoodAlbedo = value);
        }
        public Texture2D winterMarketWoodNormal
        {
            get => ReadWorld(w => w.winterMarketWoodNormal);
            set => WriteWinterInEditor(w => w.winterMarketWoodNormal = value);
        }
        public Texture2D winterFabricFeltAlbedo
        {
            get => ReadWorld(w => w.winterFabricFeltAlbedo);
            set => WriteWinterInEditor(w => w.winterFabricFeltAlbedo = value);
        }
        public Texture2D winterFabricFeltNormal
        {
            get => ReadWorld(w => w.winterFabricFeltNormal);
            set => WriteWinterInEditor(w => w.winterFabricFeltNormal = value);
        }
        public Texture2D winterPineNeedlesAlbedo
        {
            get => ReadWorld(w => w.winterPineNeedlesAlbedo);
            set => WriteWinterInEditor(w => w.winterPineNeedlesAlbedo = value);
        }
        public Texture2D winterPineNeedlesNormal
        {
            get => ReadWorld(w => w.winterPineNeedlesNormal);
            set => WriteWinterInEditor(w => w.winterPineNeedlesNormal = value);
        }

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
            if (s_cachedCore != null) return s_cachedCore;
            s_cachedCore = Resources.Load<Oc2AssetCatalog>("Oc2AssetCatalog");
            return s_cachedCore;
        }
    }
}
