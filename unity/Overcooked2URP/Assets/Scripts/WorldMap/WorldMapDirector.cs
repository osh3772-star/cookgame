using System;
using System.Collections.Generic;
using Unity.Cinemachine;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    public enum WorldMapGameState
    {
        Title = 0,
        Explore = 1,
        Settings = 2,
        CharacterSelect = 3,
        MainMenu = 4,
        StorySubmenu = 5,
        SaveSlot = 6,
        OnlineMenu = 7,
        OnlineMap = 8
    }

    public enum WorldMapTabId
    {
        BaseWorld = 0,
        Dlc = 1,
        Extras = 2
    }

    /// <summary>
    /// Orchestrates the 3D Onion Kingdom World Map scene:
    /// Live Title orbit -> 3/4 Follow Camera driving (plus Overview toggle) -> 45 Stage Beacons -> Scene transition into KitchenStageScene.
    /// </summary>
    public sealed class WorldMapDirector : MonoBehaviour
    {
        public static WorldMapDirector Instance { get; private set; }
        public static event Action OnlineMenuOpened;
        internal static bool OnlineMenuAvailable => OnlineMenuOpened != null;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetOnlineMenu() => OnlineMenuOpened = null;

        [Header("Scene References")]
        public Oc2AssetCatalog catalog;
        public CinemachineCamera titleCamera;
        public CinemachineCamera followCamera;
        public CinemachineCamera overviewCamera;
        public WorldMapHudView hudView;

        public WorldMapGameState State { get; private set; } = WorldMapGameState.Title;

        private WorldMapGameState _settingsReturnState = WorldMapGameState.Explore;

        /// <summary>Where closing the settings modal returns to: Explore, or MainMenu when the modal was opened from the main menu.</summary>
        public WorldMapGameState SettingsReturnState => _settingsReturnState;
        public WorldMapTabId ActiveTab { get; private set; } = WorldMapTabId.BaseWorld;
        public bool IsOverviewCamera { get; private set; }
        public WorldMapStageBeacon NearestBeacon { get; private set; }
        public WorldMapTruckController Truck { get; private set; }
        public WorldMapTerrainSampler Sampler { get; private set; }

        private readonly List<WorldMapStageBeacon> _beacons = new List<WorldMapStageBeacon>();
        private readonly List<WorldMapStageBeacon> _satellites = new List<WorldMapStageBeacon>();
        private readonly List<Transform> _cloudGroups = new List<Transform>();
        private readonly List<float> _cloudSpeeds = new List<float>();
        private Transform _worldRoot;
        private GameObject _titleSign;
        private Transform _titleOrbitPivot;
        private Material _routeDotCreamMat;
        private Material _routeDotGreyMat;
        private float _titleOrbitAngle;
        private bool _transitioning;
        private bool _releasedForTransition;
        private Pointer _titlePressPointer;
        private string _onlineStageId;
        private Action<string> _launchOnlineStage;
        // Minigame entry on the shared online map (host only; design v3 6-6).
        private Action<string> _launchOnlineMinigame;
        private Transform _onlineCameraTarget;
        private int _onlineMapOpenedFrame;
        internal bool CanLaunchOnlineStage => _launchOnlineStage != null;
        internal bool CanLaunchOnlineMinigame => _launchOnlineMinigame != null;
        public int SatelliteBeaconCount => _satellites.Count;
        public IReadOnlyList<WorldMapStageBeacon> SatelliteBeacons => _satellites;

        private void Awake()
        {
            Instance = this;
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.FlushPendingStageBgmRelease();
            if (catalog == null) catalog = Oc2AssetCatalog.LoadDefault();
            catalog?.ActivateMapShard();
            Application.runInBackground = true;
            Time.timeScale = 1f;
            Oc2GameSession.EnsureLoaded();
        }

        internal void ReleaseForStageTransition()
        {
            if (_releasedForTransition) return;
            _releasedForTransition = true;

            if (Truck != null)
            {
                Truck.ControlEnabled = false;
                for (int i = Truck.transform.childCount - 1; i >= 0; i--)
                {
                    Destroy(Truck.transform.GetChild(i).gameObject);
                }
            }
            if (_titleSign != null)
            {
                Destroy(_titleSign);
                _titleSign = null;
            }
            if (_worldRoot != null)
            {
                Destroy(_worldRoot.gameObject);
                _worldRoot = null;
            }
            if (_titleOrbitPivot != null)
            {
                Destroy(_titleOrbitPivot.gameObject);
                _titleOrbitPivot = null;
            }
            if (_routeDotCreamMat != null)
            {
                Destroy(_routeDotCreamMat);
                _routeDotCreamMat = null;
            }
            if (_routeDotGreyMat != null)
            {
                Destroy(_routeDotGreyMat);
                _routeDotGreyMat = null;
            }
            _beacons.Clear();
            _satellites.Clear();
            _cloudGroups.Clear();
            _cloudSpeeds.Clear();
            NearestBeacon = null;

            Oc2MaterialStyler.ReleaseWorldMapCache();
            WinterEnvironment.ReleaseCachedAssets();
            catalog?.ReleaseMapShard();
        }

        private void OnDestroy()
        {
            bool wasActive = Instance == this;
            if (wasActive) Instance = null;
            if (_routeDotCreamMat != null)
            {
                Destroy(_routeDotCreamMat);
                _routeDotCreamMat = null;
            }
            if (_routeDotGreyMat != null)
            {
                Destroy(_routeDotGreyMat);
                _routeDotGreyMat = null;
            }
            if (wasActive && !_releasedForTransition)
            {
                Oc2MaterialStyler.ReleaseWorldMapCache();
                WinterEnvironment.ReleaseCachedAssets();
                if (SceneManager.GetActiveScene().name != "WorldMapScene")
                {
                    catalog?.ReleaseMapShard();
                }
            }
        }

        private void Start()
        {
            Sampler = WorldMapTerrainSampler.LoadFromResources();
            BuildWorldEnvironment();
            BuildTitleSign();
            BuildBeacons();
            BuildRouteDots();
            BuildClouds();
            SpawnTruck();
            SetupCameras();

            if (hudView == null) hudView = FindAnyObjectByType<WorldMapHudView>();
            if (hudView != null) hudView.Bind(this, catalog);

            // Spawn subtle ambient pollen/sparkle motes over starting valley
            var vfx = Oc2VfxDirector.Instance;
            if (vfx != null)
            {
                vfx.AttachLoopEffect(transform, new Vector3(0f, 3.8f, 0f), Oc2Palette.WarmKeySun * 0.85f, 0.14f, 3.5f, false);
            }

            if (Oc2GameSession.SkipTitleOnWorldMapLoad)
            {
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
                string lastStage = Oc2GameSession.LastWorldMapStageId;
                if (!string.IsNullOrEmpty(lastStage)) JumpToStage(lastStage);
                EnterExploreState(instant: true);
            }
            else
            {
                EnterTitleState();
            }

            _ = Oc2GameSession.RefreshLiveServicesAsync();
        }

        private void BuildWorldEnvironment()
        {
            _worldRoot = new GameObject("WorldMapDiorama").transform;

            if (catalog != null && catalog.worldMapConnectedFbx != null)
            {
                var map = Instantiate(catalog.worldMapConnectedFbx, _worldRoot);
                map.name = "WorldMapConnected";
                // Rotate 180° around Y so (-x_fbx, -z_fbx) aligns 1:1 with Unity (x_json, -z_json)
                map.transform.localPosition = Vector3.zero;
                map.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                Oc2MaterialStyler.StyleWorldMapMaterials(map);
                ApplyHomeValleyPlacementFixes(map);
            }

            // Rich turquoise-cerulean animated stylized diorama sea with shoreline foam rings
            var sea = GameObject.CreatePrimitive(PrimitiveType.Quad);
            sea.name = "StylizedWorldSea";
            DestroyImmediate(sea.GetComponent<Collider>());
            sea.transform.SetParent(_worldRoot, false);
            sea.transform.localPosition = new Vector3(-8f, -0.14f, 10f);
            sea.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            sea.transform.localScale = new Vector3(320f, 320f, 1f);
            var seaRenderer = sea.GetComponent<Renderer>();
            var remasterWater = Oc2MaterialStyler.GetRemasterWaterMaterial();
            if (remasterWater != null)
            {
                seaRenderer.sharedMaterial = remasterWater;
            }
            else if (catalog != null && catalog.stylizedWaterMat != null)
            {
                seaRenderer.sharedMaterial = catalog.stylizedWaterMat;
            }

            BuildWinterIslandDiorama();

            var animator = _worldRoot.gameObject.AddComponent<WorldMapAmbientAnimator>();
            animator.BindWorldMap(_worldRoot.gameObject);
            animator.SpawnAtmosphericVfx(_worldRoot);
        }

        /// <summary>
        /// Builds the handcrafted stylized Blender 5.3 Winter / Christmas seasonal island diorama
        /// sitting on the snow island pocket north of Beach (Unity x in [20..45], z in [-15.3..-3.6]),
        /// routed through Oc2MaterialStyler (WrmStylizedTerrain + WrmStylizedDiorama) and bound to
        /// WorldMapAmbientAnimator for animated stars, carousel, buoys, holiday boat & drift-ice floes,
        /// while keeping WorldMapConnected.fbx and all 4 home-valley grounding prefixes untouched (§6).
        /// </summary>
        private void BuildWinterIslandDiorama()
        {
            if (_worldRoot == null) return;
            WinterEnvironment.BindCatalog(catalog);
            var root = new GameObject("WinterSeasonalIslandDiorama").transform;
            root.SetParent(_worldRoot, false);

            // Sculpted Blender 5.3 stylized Winter Island Diorama (aligned 1:1 with worldmap_connected.json at Y=0, yaw=180)
            if (catalog != null && catalog.winterWorldMapIslandFbx != null)
            {
                var island = Instantiate(catalog.winterWorldMapIslandFbx, root);
                island.name = "WinterIslandSculptedMesh";
                island.transform.localPosition = new Vector3(32.5f, 0.0f, -10.5f);
                island.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                island.transform.localScale = Vector3.one;
                foreach (var c in island.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                Oc2MaterialStyler.StyleWorldMapMaterials(island);
            }
            else
            {
                var g = GameObject.CreatePrimitive(PrimitiveType.Cube);
                g.name = "WinterIslandFallback";
                DestroyImmediate(g.GetComponent<Collider>());
                g.transform.SetParent(root, false);
                g.transform.localPosition = new Vector3(32.5f, 0.22f, -10.5f);
                g.transform.localScale = new Vector3(25.4f, 0.56f, 10.2f);
                g.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#C4DBF0", 0.42f);
            }

            // Curated Santa & Reindeer holiday figurines cleanly grounded beside Santa's Lodge & Carousel (clear of W2-2 label!)
            WinterEnvironment.SpawnProp(root, catalog?.winterSantaNpcFbx, "WM_Santa", new Vector3(30.5f, 0.69f, -6.35f), 18f, 0.94f);
            WinterEnvironment.SpawnProp(root, catalog?.winterReindeerFbx, "WM_Reindeer", new Vector3(35.65f, 0.69f, -6.30f), -28f, 0.94f);
        }

        // ------------------------------------------------------------------
        // Home-valley placement fixes (stage-7 close-up verdicts, 2026-11-27).
        // Three building groups in the baked WorldMapConnected FBX are
        // mis-seated around the home valley:
        //  * "Far coral house" (tutorial south-west dead end) and
        //    "Blue foreground kiosk" (foreground of the spawn valley) sit
        //    exactly on the y=0 plane with zero embed while the terrain
        //    undulates a few centimetres around them, so their beveled
        //    box bottoms read as hovering and the contact shadow detaches.
        //  * "Forest hut" (east of the tutorial beacon) sits in the middle
        //    of the west-branch road: the road surface runs underneath it,
        //    which reads as floating from a distance.
        // The FBX is baked art, so the named groups are corrected
        // procedurally at build time instead of re-exporting it: the hut
        // (with its pennant sign) is shifted north onto the grass plot
        // above the road, then every listed group is seated onto the
        // actual terrain surface measured from the map meshes' triangles,
        // the same runtime-correction pattern as the truck wheel fix.
        // Road / route-dot / truck logic is grid-based and untouched.
        private void ApplyHomeValleyPlacementFixes(GameObject map)
        {
            if (map == null)
            {
                return;
            }

            var hutParts = CollectNamedParts(map.transform, "Forest hut ", "Forest pennant ");
            foreach (var part in hutParts)
            {
                part.position += new Vector3(0f, 0f, 2.13f);
            }

            GroundGroupOnTerrain(map.transform, CollectNamedParts(map.transform, "Far coral house "));
            GroundGroupOnTerrain(map.transform, CollectNamedParts(map.transform, "Blue foreground kiosk "));
            GroundGroupOnTerrain(map.transform, hutParts);
        }

        private static Transform[] CollectNamedParts(Transform root, params string[] prefixes)
        {
            var parts = new List<Transform>();
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
            {
                if (t == root)
                {
                    continue;
                }

                for (int i = 0; i < prefixes.Length; i++)
                {
                    if (t.name.StartsWith(prefixes[i], StringComparison.Ordinal))
                    {
                        parts.Add(t);
                        break;
                    }
                }
            }

            return parts.ToArray();
        }

        // Seats a group of FBX parts onto the terrain surface measured
        // under its own footprint. The surface height is sampled from the
        // map meshes' triangles (world-space barycentric interpolation);
        // the lowest contact under the footprint wins, and the group is
        // embedded a few centimetres so the beveled box bottoms meet the
        // ground with the contact shadow attached. Falls back to the
        // baked terrain-grid heights if no mesh data is readable.
        private void GroundGroupOnTerrain(Transform mapRoot, Transform[] group)
        {
            if (group == null || group.Length == 0)
            {
                return;
            }

            var groupSet = new HashSet<Transform>(group);
            Bounds bounds = default;
            bool hasBounds = false;
            foreach (var t in group)
            {
                var r = t.GetComponent<Renderer>();
                if (r == null)
                {
                    continue;
                }

                if (!hasBounds)
                {
                    bounds = r.bounds;
                    hasBounds = true;
                }
                else
                {
                    bounds.Encapsulate(r.bounds);
                }
            }

            if (!hasBounds)
            {
                return;
            }

            // World-space triangles of the map meshes near the footprint.
            var tris = new List<Vector3>();
            var expanded = bounds;
            expanded.Expand(new Vector3(0.6f, 2.0f, 0.6f));
            foreach (var mf in mapRoot.GetComponentsInChildren<MeshFilter>(true))
            {
                if (groupSet.Contains(mf.transform) || mf.sharedMesh == null)
                {
                    continue;
                }

                var r = mf.GetComponent<Renderer>();
                if (r == null || !r.bounds.Intersects(expanded) || !mf.sharedMesh.isReadable)
                {
                    continue;
                }

                Vector3[] verts = mf.sharedMesh.vertices;
                int[] indices = mf.sharedMesh.triangles;

                var m = mf.transform.localToWorldMatrix;
                for (int i = 0; i + 2 < indices.Length; i += 3)
                {
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i]]));
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i + 1]]));
                    tris.Add(m.MultiplyPoint3x4(verts[indices[i + 2]]));
                }
            }

            const int gridN = 4;
            float lowest = float.PositiveInfinity;
            for (int i = 0; i <= gridN; i++)
            {
                for (int j = 0; j <= gridN; j++)
                {
                    float x = Mathf.Lerp(bounds.min.x + 0.05f, bounds.max.x - 0.05f, i / (float)gridN);
                    float z = Mathf.Lerp(bounds.min.z + 0.05f, bounds.max.z - 0.05f, j / (float)gridN);
                    if (TrySurfaceHeight(tris, x, z, bounds.min.y + 0.02f, out float y) && y < lowest)
                    {
                        lowest = y;
                    }
                }
            }

            if (float.IsPositiveInfinity(lowest) && Sampler != null)
            {
                for (int i = 0; i <= gridN; i++)
                {
                    for (int j = 0; j <= gridN; j++)
                    {
                        float x = Mathf.Lerp(bounds.min.x + 0.05f, bounds.max.x - 0.05f, i / (float)gridN);
                        float z = Mathf.Lerp(bounds.min.z + 0.05f, bounds.max.z - 0.05f, j / (float)gridN);
                        float gy = Sampler.Sample(x, z).heightY;
                        if (gy < lowest)
                        {
                            lowest = gy;
                        }
                    }
                }
            }

            if (float.IsPositiveInfinity(lowest))
            {
                return;
            }

            float dy = lowest - bounds.min.y - 0.04f;
            if (Mathf.Abs(dy) < 0.005f)
            {
                return;
            }

            foreach (var t in group)
            {
                t.position += new Vector3(0f, dy, 0f);
            }
        }

        // Highest surface height at (x, z) among the given world-space
        // triangles that does not exceed maxY (surfaces above the group's
        // base are overhanging props, not ground).
        private static bool TrySurfaceHeight(List<Vector3> tris, float x, float z, float maxY, out float height)
        {
            height = float.NegativeInfinity;
            bool found = false;
            for (int i = 0; i + 2 < tris.Count; i += 3)
            {
                var a = tris[i];
                var b = tris[i + 1];
                var c = tris[i + 2];
                float denom = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
                if (Mathf.Abs(denom) < 1e-9f)
                {
                    continue;
                }

                float w0 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / denom;
                float w1 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / denom;
                float w2 = 1f - w0 - w1;
                if (w0 < -1e-4f || w1 < -1e-4f || w2 < -1e-4f)
                {
                    continue;
                }

                float y = w0 * a.y + w1 * b.y + w2 * c.y;
                if (y <= maxY && y > height)
                {
                    height = y;
                    found = true;
                }
            }

            return found;
        }
        /// <summary>
        /// The title sign is real world geometry (see TitleSignBuilder), not a
        /// UI sprite: it stands in the valley, is lit with the map, casts a
        /// shadow, and yaw-faces the orbiting title camera. Visible only in
        /// the Title state, synced in ApplyCameraPriorities like the title
        /// overlay it replaces.
        /// </summary>
        private void BuildTitleSign()
        {
            _titleSign = TitleSignBuilder.Build(catalog, Sampler, _worldRoot);
        }

        private void BuildBeacons()
        {
            var container = new GameObject("StageBeacons").transform;
            container.SetParent(_worldRoot, false);

            var stages = Sampler?.Data?.stages;
            if (stages == null) return;
            for (int i = 0; i < stages.Length; i++)
            {
                var stage = stages[i];
                var go = new GameObject($"Beacon_{stage.id}");
                go.transform.SetParent(container, false);
                go.transform.position = WorldMapTerrainSampler.JsonPosToUnity(stage.pos);
                var beacon = go.AddComponent<WorldMapStageBeacon>();
                var (stars, score) = Oc2GameSession.GetStageRecord(stage.id);
                // Unlock rules live in Oc2Progression (in-world order, cumulative star
                // gates for World 2..6, Kevin/beach/winter rules); the previous stage in
                // map order is only used for ids those rules do not know.
                // Oc2GameSession.PlaytestUnlockAllStages (검증 빌드 전용 플래그)가 켜져 있으면 전부 열린다.
                bool underDevelopment = Oc2CourseData.IsStageUnderDevelopment(stage.id);
                bool isLocked = underDevelopment
                    || (!ReviewedWorldCourses.IsStage(stage.id)
                        && Oc2GameSession.GetStageLock(stage.id, i > 0 ? stages[i - 1].id : null).Locked);
                beacon.Initialize(stage, catalog, stars, score, isLocked, underDevelopment);
                _beacons.Add(beacon);
            }

            // Dedicated themed minigame beacons: one violet landmark per MinigameFamily (11 total)
            // placed naturally in its matching world-map theme, inheriting the theme entrance's
            // lock state and showing the saved trophy win mark.
            var satContainer = new GameObject("MinigameSatelliteBeacons").transform;
            satContainer.SetParent(_worldRoot, false);
            var placements = WorldMapSatelliteLayout.ComputeAll(Sampler);
            for (int i = 0; i < placements.Count; i++)
            {
                var p = placements[i];
                var unlockParent = p.UnlockStageIndex >= 0 && p.UnlockStageIndex < _beacons.Count ? _beacons[p.UnlockStageIndex] : null;
                bool underDev = unlockParent != null ? unlockParent.IsUnderDevelopment : Oc2CourseData.IsStageUnderDevelopment(p.Stage.id);
                bool locked = unlockParent != null ? unlockParent.IsLocked : underDev;
                bool hasWin = Oc2GameSession.HasWonMinigame(p.Stage.id);

                var satGo = new GameObject($"SatelliteBeacon_{p.Stage.id}");
                satGo.transform.SetParent(satContainer, false);
                satGo.transform.position = p.Position;
                var satBeacon = satGo.AddComponent<WorldMapStageBeacon>();
                satBeacon.InitializeMinigame(p.Stage, p.Spec, catalog, hasWin, locked, underDev, p.ThemeLabelKo);
                _satellites.Add(satBeacon);
            }
        }

        /// <summary>
        /// Dotted progression trail between consecutive stages of the same world
        /// (plus tutorial → 1-1): cream dots toward unlocked stages, grey toward
        /// locked ones. Dots follow the sampled terrain height and skip water /
        /// void, so the trail hugs the ground instead of cutting across the sea.
        /// Purely visual — navigation and unlock rules are untouched.
        /// </summary>
        private void BuildRouteDots()
        {
            var trailStud = StageWorkshop.Load("TrailStud");
            if (trailStud == null || Sampler == null) return;
            var studRenderer = trailStud.GetComponentInChildren<MeshRenderer>();
            if (studRenderer == null || studRenderer.sharedMaterial == null) return;
            var studMaterial = studRenderer.sharedMaterial;
            var root = new GameObject("RouteDots").transform;
            root.SetParent(_worldRoot, false);

            var creamMat = new Material(studMaterial) { name = "RouteDotUnlocked" };
            creamMat.SetColor("_BaseColor", new Color(1.0f, 0.88f, 0.55f));
            var greyMat = new Material(studMaterial) { name = "RouteDotLocked" };
            greyMat.SetColor("_BaseColor", new Color(0.52f, 0.54f, 0.58f));
            _routeDotCreamMat = creamMat;
            _routeDotGreyMat = greyMat;

            for (int i = 0; i + 1 < _beacons.Count; i++)
            {
                var a = _beacons[i];
                var b = _beacons[i + 1];
                bool chainLink = (a.StageId == "tutorial" && b.StageId == "story-1-1")
                    || (!string.IsNullOrEmpty(a.WorldTitle) && a.WorldTitle == b.WorldTitle)
                    || (a.StageKind == "winter" && b.StageKind == "winter");
                if (!chainLink) continue;

                Vector3 pa = a.transform.position;
                Vector3 pb = b.transform.position;
                float dist = Vector2.Distance(new Vector2(pa.x, pa.z), new Vector2(pb.x, pb.z));
                if (dist < 3f || dist > 20f) continue;

                var mat = b.IsLocked ? greyMat : creamMat;
                float heading = Mathf.Atan2(pb.x - pa.x, pb.z - pa.z) * Mathf.Rad2Deg;
                int steps = Mathf.FloorToInt(dist / 1.15f);
                for (int s = 1; s < steps; s++)
                {
                    float t = s / (float)steps;
                    float x = Mathf.Lerp(pa.x, pb.x, t);
                    float z = Mathf.Lerp(pa.z, pb.z, t);
                    var sample = Sampler.Sample(x, z);
                    if (sample.kind == 0 || sample.kind == 3) continue;
                    var dot = StageWorkshop.Spawn(trailStud, root, new Vector3(x, sample.heightY + 0.07f, z),
                        Vector3.one, heading);
                    dot.name = "RouteDot";
                    var dotRenderer = dot.GetComponentInChildren<MeshRenderer>();
                    dotRenderer.sharedMaterial = mat;
                    dotRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                }
            }
        }

        /// <summary>
        /// Stylised low-poly cloud puffs drifting slowly over the diorama so the
        /// sky band above the map is alive instead of an empty gradient.
        /// Deterministic placement (fixed seed) keeps captures reproducible.
        /// </summary>
        private void BuildClouds()
        {
            var cloudMat = Oc2MaterialStyler.GetRemasterCloudMaterial();
            if (cloudMat == null && catalog != null) cloudMat = catalog.cloudMat;
            if (cloudMat == null) return;
            var root = new GameObject("WorldMapClouds").transform;
            root.SetParent(_worldRoot, false);
            var rng = new System.Random(20261126);
            // Frame the outer sky perimeter so high clouds add depth without photobombing center landmarks!
            Vector2 center = new Vector2(-8f, 4f);
            for (int i = 0; i < 12; i++)
            {
                float angle = (i / 12f) * Mathf.PI * 2f + (float)(rng.NextDouble() - 0.5) * 0.35f;
                float radius = Mathf.Lerp(44f, 70f, (float)rng.NextDouble());
                var group = new GameObject($"Cloud{i + 1}").transform;
                group.SetParent(root, false);
                group.position = new Vector3(
                    center.x + Mathf.Cos(angle) * radius,
                    Mathf.Lerp(13.5f, 19.5f, (float)rng.NextDouble()),
                    center.y + Mathf.Sin(angle) * radius);
                int puffs = 3 + rng.Next(3);
                for (int p = 0; p < puffs; p++)
                {
                    var puff = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    puff.name = "CloudPuff";
                    DestroyImmediate(puff.GetComponent<Collider>());
                    puff.transform.SetParent(group, false);
                    puff.transform.localPosition = new Vector3(
                        (p - (puffs - 1) * 0.5f) * 1.35f + (float)(rng.NextDouble() - 0.5) * 0.7f,
                        (float)(rng.NextDouble() - 0.5) * 0.5f,
                        (float)(rng.NextDouble() - 0.5) * 1.1f);
                    float s = 1.6f + (float)rng.NextDouble() * 1.7f;
                    puff.transform.localScale = new Vector3(s, s * 0.52f, s * 0.82f);
                    var puffRenderer = puff.GetComponent<Renderer>();
                    puffRenderer.sharedMaterial = cloudMat;
                    puffRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                }
                _cloudGroups.Add(group);
                _cloudSpeeds.Add(0.28f + (float)rng.NextDouble() * 0.40f);
            }
        }

        private void UpdateClouds(float dt)
        {
            for (int i = 0; i < _cloudGroups.Count; i++)
            {
                var g = _cloudGroups[i];
                if (g == null) continue;
                Vector3 p = g.position;
                p.x += _cloudSpeeds[i] * dt;
                if (p.x > 78f) p.x = -78f;
                g.position = p;
            }
        }

        private void SpawnTruck()
        {
            var truckGo = new GameObject("PlayerFoodTruck");
            Truck = truckGo.AddComponent<WorldMapTruckController>();
            Truck.Initialize(Sampler, catalog);
        }

        private void SetupCameras()
        {
            _titleOrbitPivot = new GameObject("TitleOrbitPivot").transform;
            _titleOrbitPivot.position = Truck != null ? Truck.transform.position : Vector3.zero;

            if (titleCamera != null)
            {
                titleCamera.Lens.FieldOfView = 35f;
                titleCamera.Target.TrackingTarget = null;
            }
            if (followCamera != null)
            {
                followCamera.Lens.FieldOfView = 35f;
                followCamera.Target.TrackingTarget = null;
            }
            if (overviewCamera != null)
            {
                overviewCamera.Lens.FieldOfView = 42f;
                overviewCamera.Target.TrackingTarget = null;
            }
            UpdateCameraTransforms(Time.deltaTime > 0f ? Time.deltaTime : 0.016f, snap: true);
        }

        public void EnterTitleState()
        {
            State = WorldMapGameState.Title;
            _titlePressPointer = null;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.MenuBgmKey);
            if (hudView != null) hudView.RefreshState();
        }

        /// <summary>Title -> main menu: the mode-select screen that used to be folded into the title card.</summary>
        public void EnterMainMenuState()
        {
            State = WorldMapGameState.MainMenu;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.MenuBgmKey);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            if (hudView != null) hudView.RefreshState();
        }

        public void EnterOnlineMenuState()
        {
            if (_transitioning || OnlineMenuOpened == null) return;

            State = WorldMapGameState.OnlineMenu;
            _launchOnlineStage = null;
            _launchOnlineMinigame = null;
            _onlineCameraTarget = null;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.MenuBgmKey);
            hudView?.RefreshState();
            OnlineMenuOpened.Invoke();
        }

        public void EnterOnlineMap(string stageId, Action<string> launchStage) => EnterOnlineMap(stageId, launchStage, null);

        public void EnterOnlineMap(string stageId, Action<string> launchStage, Action<string> launchMinigame)
        {
            if (Truck == null || State == WorldMapGameState.OnlineMap) return;

            State = WorldMapGameState.OnlineMap;
            _onlineStageId = stageId;
            _launchOnlineStage = launchStage;
            _launchOnlineMinigame = launchMinigame;
            _onlineCameraTarget = Truck.transform;
            IsOverviewCamera = false;
            _onlineMapOpenedFrame = Time.frameCount;
            Truck.ControlEnabled = launchStage != null;
            if (Truck.ControlEnabled) Truck.SetSharedDrivingInput(Vector2.zero, false);
            else Truck.EnableOnlineReplica();

            JumpToStage(stageId);
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.WorldMapBgmKey);
            hudView?.RefreshState();
        }

        public void SetOnlineCameraTarget(Transform target)
        {
            if (State == WorldMapGameState.OnlineMap)
                _onlineCameraTarget = target;
        }

        public void EnterExploreState(bool instant = false)
        {
            State = WorldMapGameState.Explore;
            if (Truck != null) Truck.ControlEnabled = true;
            ApplyCameraPriorities();
            if (instant) UpdateCameraTransforms(1f, snap: true);
            Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.WorldMapBgmKey);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            if (hudView != null) hudView.RefreshState();
        }

        public void EnterCharacterSelectState()
        {
            State = WorldMapGameState.CharacterSelect;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (hudView != null) hudView.RefreshState();
        }

        /// <summary>
        /// Main menu -> story submenu: the Story hub the mode card opens
        /// into (continue / chef select / stage select / load game), built
        /// after the original's paper submenu layout.
        /// </summary>
        public void EnterStorySubmenuState()
        {
            State = WorldMapGameState.StorySubmenu;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (hudView != null) hudView.RefreshState();
        }

        /// <summary>
        /// Story submenu -> save slot screen. This build keeps exactly one
        /// autosave (Oc2SavePayload in PlayerPrefs + cloud merge), so the
        /// screen presents that save as slot 1; no slot structure is added.
        /// </summary>
        public void EnterSaveSlotState()
        {
            State = WorldMapGameState.SaveSlot;
            if (Truck != null) Truck.ControlEnabled = false;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (hudView != null) hudView.RefreshState();
        }

        /// <summary>Stages placed on the world map that already have a clear on record (save slot readout).</summary>
        public int ClearedStageCount()
        {
            int n = 0;
            for (int i = 0; i < _beacons.Count; i++)
                if (Oc2GameSession.HasClearedStage(_beacons[i].StageId)) n++;
            return n;
        }

        /// <summary>Total stages placed on the world map (save slot readout denominator).</summary>
        public int TotalStageCount => _beacons.Count;

        /// <summary>Title "계속하기": jump the truck to the last played stage and enter the world map.</summary>
        public void ContinueGame()
        {
            string lastStage = Oc2GameSession.LastWorldMapStageId;
            if (!string.IsNullOrEmpty(lastStage)) JumpToStage(lastStage);
            EnterExploreState();
        }

        public WorldMapStageBeacon FindBeacon(string stageId)
        {
            if (string.IsNullOrEmpty(stageId)) return null;
            for (int i = 0; i < _beacons.Count; i++)
            {
                if (string.Equals(_beacons[i].StageId, stageId, StringComparison.OrdinalIgnoreCase))
                    return _beacons[i];
            }
            return null;
        }

        public WorldMapStageBeacon FindSatelliteBeacon(string stageId)
        {
            if (string.IsNullOrEmpty(stageId)) return null;
            for (int i = 0; i < _satellites.Count; i++)
            {
                if (string.Equals(_satellites[i].StageId, stageId, StringComparison.OrdinalIgnoreCase))
                    return _satellites[i];
            }
            var family = Minigame.MinigameCatalog.FamilyFor(stageId);
            return family != Minigame.MinigameFamily.None ? FindMinigameBeacon(family) : null;
        }

        public WorldMapStageBeacon FindMinigameBeacon(Minigame.MinigameFamily family)
        {
            if (family == Minigame.MinigameFamily.None) return null;
            for (int i = 0; i < _satellites.Count; i++)
            {
                if (_satellites[i].MinigameSpec != null && _satellites[i].MinigameSpec.family == family)
                    return _satellites[i];
            }
            return null;
        }

        /// <summary>Unified world-map entry: dispatches cooking or minigame based on the focused beacon.</summary>
        public void TryLaunchFocused()
        {
            if (NearestBeacon == null) return;
            if (NearestBeacon.IsMinigame) TryLaunchMinigame(NearestBeacon.StageId);
            else TryLaunchStage(NearestBeacon.StageId);
        }

        public bool IsStageLocked(string stageId)
        {
            var beacon = FindBeacon(stageId);
            return beacon != null && beacon.IsLocked;
        }

        /// <summary>
        /// Player-facing stage entry: locked stages refuse entry with feedback.
        /// LaunchStage stays the low-level programmatic entry (tests, quick-play shortcuts).
        /// </summary>
        public void TryLaunchStage(string stageId = null)
        {
            string chosenId = !string.IsNullOrEmpty(stageId)
                ? stageId
                : (NearestBeacon != null ? NearestBeacon.StageId : null);
            if (Oc2CourseData.IsStageUnderDevelopment(chosenId))
            {
                // "개발 중" stages refuse entry in single-player and online
                // alike, independent of the progression/playtest unlock state;
                // the focused stage card carries the notice.
                Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                if (hudView != null && NearestBeacon != null) hudView.RefreshStageCard(NearestBeacon);
                return;
            }
            if (State == WorldMapGameState.OnlineMap)
            {
                // Online stage entry mirrors single-player: the stage whose
                // beacon the truck is at is the stage that gets played. The
                // host's callback receives the chosen id and relays it to the
                // guest; guests have no callback and simply follow.
                // Progression (2026-12-16): the host picks the stage, so the
                // host's own unlock state decides. Online rounds now count in
                // both saves, so an open online map would let a pair skip the
                // star gates; a locked stage refuses here as in single-player.
                if (_launchOnlineStage == null || chosenId == null || NearestBeacon == null
                    || NearestBeacon.IsMinigame || NearestBeacon.StageId != chosenId) return;
                if (NearestBeacon.IsLocked)
                {
                    Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                    return;
                }
                _launchOnlineStage(chosenId);
                return;
            }

            if (chosenId != null && IsStageLocked(chosenId))
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                return;
            }
            LaunchStage(stageId);
        }

        /// <summary>
        /// Player-facing minigame entry from the focused stage card (design v3
        /// 2-4): same gates as cooking - under-development and locked stages
        /// refuse, and on the shared online map only the host's callback can
        /// start it (the guest follows through the room signal).
        /// </summary>
        public void TryLaunchMinigame(string stageId = null)
        {
            string chosenId = !string.IsNullOrEmpty(stageId)
                ? stageId
                : (NearestBeacon != null ? NearestBeacon.StageId : null);
            if (chosenId == null || Minigame.MinigameCatalog.Resolve(chosenId) == null || Oc2CourseData.IsStageUnderDevelopment(chosenId))
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                if (hudView != null && NearestBeacon != null) hudView.RefreshStageCard(NearestBeacon);
                return;
            }
            var sat = FindSatelliteBeacon(chosenId);
            bool locked = sat != null ? sat.IsLocked : IsStageLocked(chosenId);
            if (State == WorldMapGameState.OnlineMap)
            {
                // Same host-progression rule as TryLaunchStage.
                if (_launchOnlineMinigame == null || NearestBeacon == null || NearestBeacon.StageId != chosenId) return;
                if (locked)
                {
                    Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                    return;
                }
                _launchOnlineMinigame(chosenId);
                return;
            }
            if (locked)
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                return;
            }
            LaunchMinigame(chosenId);
        }

        /// <summary>Low-level minigame launch (tests, shortcuts): loads the arena scene for the stage.</summary>
        public void LaunchMinigame(string stageId)
        {
            if (_transitioning || string.IsNullOrEmpty(stageId)) return;
            var spec = Minigame.MinigameCatalog.Resolve(stageId);
            if (spec == null) return;
            _transitioning = true;
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            Oc2GameSession.LastWorldMapStageId = stageId;
            Oc2AssetCatalog.BeginPreloadWorldShard(stageId);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            var course = Oc2CourseData.GetCourse(stageId);
            Oc2LoadingScreen.LoadScene(Minigame.MinigameDirector.SceneName, Oc2Loc.T("미니게임 · {0}", spec.TitleKo),
                Minigame.MinigameCatalog.RuleLineKo(spec.family),
                onBegin: () => Oc2AudioDirector.Instance.PlayCourseBgm(course));
        }

        public void ToggleSettings(bool open)
        {
            if (open)
            {
                // The settings modal is shared between the explore HUD and
                // the main menu: remember where it was opened from so
                // closing returns there instead of always landing in Explore.
                if (State == WorldMapGameState.MainMenu) _settingsReturnState = WorldMapGameState.MainMenu;
                else if (State == WorldMapGameState.Explore) _settingsReturnState = WorldMapGameState.Explore;
                State = WorldMapGameState.Settings;
            }
            else
            {
                State = _settingsReturnState;
            }
            if (Truck != null) Truck.ControlEnabled = State == WorldMapGameState.Explore;
            Oc2AudioDirector.Instance.PlaySfx(open ? "ui_click_01" : "ui_back_01");
            if (hudView != null) hudView.RefreshState();
        }

        public void SelectTab(WorldMapTabId tab)
        {
            ActiveTab = tab;
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (tab == WorldMapTabId.BaseWorld)
            {
                JumpToStage("tutorial");
            }
            else if (tab == WorldMapTabId.Dlc)
            {
                JumpToStage("beach-01");
            }
            else
            {
                JumpToStage("xmas-01");
            }
            if (hudView != null) hudView.RefreshState();
        }

        public void ToggleOverviewCamera()
        {
            IsOverviewCamera = !IsOverviewCamera;
            ApplyCameraPriorities();
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (hudView != null) hudView.RefreshState();
        }

        public void SetOverviewCamera(bool overview)
        {
            IsOverviewCamera = overview;
            ApplyCameraPriorities();
            if (hudView != null) hudView.RefreshState();
        }

        public void JumpToStage(string stageId)
        {
            if (Truck == null || Sampler == null) return;
            for (int i = 0; i < Sampler.Data.stages.Length; i++)
            {
                if (string.Equals(Sampler.Data.stages[i].id, stageId, StringComparison.OrdinalIgnoreCase))
                {
                    Vector3 p = WorldMapTerrainSampler.JsonPosToUnity(Sampler.Data.stages[i].pos);
                    float yaw = 0f;
                    if (string.Equals(stageId, "story-2-1", StringComparison.OrdinalIgnoreCase))
                    {
                        p += new Vector3(-1.75f, 0f, 0.30f);
                        yaw = 95f;
                    }
                    Truck.TeleportToPosition(p, yaw);
                    UpdateNearestBeacon();
                    UpdateCameraTransforms(1f, snap: true);
                    if (hudView != null) hudView.RefreshStageCard(NearestBeacon);
                    return;
                }
            }
        }

        public void JumpToMinigame(string stageId)
        {
            if (Truck == null) return;
            var sat = FindSatelliteBeacon(stageId);
            if (sat == null) return;
            Truck.TeleportToPosition(sat.transform.position, 0f);
            UpdateNearestBeacon();
            UpdateCameraTransforms(1f, snap: true);
            if (hudView != null) hudView.RefreshStageCard(NearestBeacon);
        }

        public void LaunchStage(string stageId = null, string titleOverride = null)
        {
            if (_transitioning) return;
            _transitioning = true;
            try
            {
            string chosenId = !string.IsNullOrEmpty(stageId)
                ? stageId
                : (NearestBeacon != null ? NearestBeacon.StageId : "tutorial");
            Oc2GameSession.SelectedStageId = chosenId;
            Oc2GameSession.SelectedStageTitleOverride = titleOverride ?? (NearestBeacon != null && NearestBeacon.StageId == chosenId
                ? $"{NearestBeacon.WorldTitle} · {NearestBeacon.Label}"
                : null);
            Oc2GameSession.LastWorldMapStageId = chosenId;

            Oc2AssetCatalog.BeginPreloadWorldShard(chosenId);

            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            var course = Oc2CourseData.GetCourse(chosenId);
            string loadTitle = Oc2GameSession.SelectedStageTitleOverride
                ?? (course != null ? course.titleKo : chosenId);
            // Same-PC player count for this round (chosen in the pause menu or
            // by the second player's join press), shown before the round starts.
            int players = Oc2GameSession.LocalTwoPlayer ? 2 : 1;
            string loadInfo = course != null
                ? Oc2Loc.T("목표 3★ {0}점 · {1}인", course.GetStarThresholds(players).star3, players)
                : null;
            Oc2LoadingScreen.LoadScene("KitchenStageScene", loadTitle, loadInfo,
                onBegin: () => Oc2AudioDirector.Instance.PlayCourseBgm(course));
            }
            catch
            {
                _transitioning = false;
                throw;
            }
        }

        private void ApplyCameraPriorities()
        {
            bool titleCamActive = State == WorldMapGameState.Title || State == WorldMapGameState.CharacterSelect
                || State == WorldMapGameState.MainMenu || State == WorldMapGameState.OnlineMenu
                || State == WorldMapGameState.StorySubmenu || State == WorldMapGameState.SaveSlot
                || (State == WorldMapGameState.Settings && _settingsReturnState == WorldMapGameState.MainMenu);
            bool mapCamActive = State == WorldMapGameState.Explore || State == WorldMapGameState.OnlineMap
                || (State == WorldMapGameState.Settings && _settingsReturnState == WorldMapGameState.Explore);
            if (titleCamera != null) titleCamera.Priority.Value = titleCamActive ? 30 : 5;
            if (followCamera != null) followCamera.Priority.Value = mapCamActive && !IsOverviewCamera ? 25 : 5;
            if (overviewCamera != null) overviewCamera.Priority.Value = mapCamActive && IsOverviewCamera ? 28 : 5;
            if (_titleSign != null) _titleSign.SetActive(State == WorldMapGameState.Title);
            foreach (var beacon in _beacons) beacon.ShowNavigation(mapCamActive);
            foreach (var sat in _satellites) sat.ShowNavigation(mapCamActive);
        }

        private void Update()
        {
            if (_releasedForTransition || KeyboardSettingsView.TakesInput) return;
            UpdateCameraTransforms(Time.deltaTime, snap: false);
            UpdateClouds(Time.deltaTime);

            var kb = Keyboard.current;
            if (State == WorldMapGameState.Title)
            {
                if (Oc2LoadingScreen.OverlayVisible) return;

                var pointer = Pointer.current;
                if (pointer != null && pointer.press.wasPressedThisFrame)
                    _titlePressPointer = pointer;

                // Wait for release so the click cannot also activate a menu button.
                bool clicked = _titlePressPointer != null && _titlePressPointer.press.wasReleasedThisFrame;
                if (clicked || (kb != null && kb.anyKey.wasPressedThisFrame))
                {
                    EnterMainMenuState();
                }
                else if (Oc2PadInput.TryReadAnyPad(out var titlePad) && titlePad.confirmPressed)
                {
                    EnterMainMenuState();
                }
                return;
            }

            if (State == WorldMapGameState.MainMenu)
            {
                hudView?.HandleMainMenuInput();
                return;
            }

            if (State == WorldMapGameState.StorySubmenu)
            {
                hudView?.HandleStoryMenuInput();
                return;
            }

            if (State == WorldMapGameState.OnlineMenu) return;

            if (State == WorldMapGameState.OnlineMap)
            {
                UpdateNearestBeacon();
                Oc2PadInput.TryReadAnyPad(out var mapPad);
                if (Time.frameCount > _onlineMapOpenedFrame && NearestBeacon != null &&
                    (GameKeys.Pressed(KeyLayout.Map, GameAction.Start) || mapPad.confirmPressed))
                {
                    if (NearestBeacon.IsMinigame)
                    {
                        if (_launchOnlineMinigame != null) TryLaunchMinigame();
                    }
                    else if (_launchOnlineStage != null)
                    {
                        TryLaunchStage();
                    }
                }
                return;
            }

            if (State == WorldMapGameState.SaveSlot)
            {
                // Confirm loads the autosave (the same ContinueGame the
                // slot card and the continue button run); back returns to
                // the story submenu.
                if (kb != null && kb.escapeKey.wasPressedThisFrame)
                {
                    EnterStorySubmenuState();
                }
                else if (kb != null && (kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame)
                         && Oc2GameSession.HasAnyStageRecord())
                {
                    ContinueGame();
                }
                else if (Oc2PadInput.TryReadAnyPad(out var slotPad))
                {
                    if (slotPad.backPressed) EnterStorySubmenuState();
                    else if (slotPad.confirmPressed && Oc2GameSession.HasAnyStageRecord()) ContinueGame();
                }
                return;
            }

            if (State == WorldMapGameState.CharacterSelect)
            {
                if (kb != null)
                {
                    // Carousel input (original layout): 1P cycles with ←/→, 2P with A/D.
                    if (kb.leftArrowKey.wasPressedThisFrame && hudView != null) hudView.CycleChefFromInput(0, -1);
                    if (kb.rightArrowKey.wasPressedThisFrame && hudView != null) hudView.CycleChefFromInput(0, 1);
                    if (kb.aKey.wasPressedThisFrame && hudView != null) hudView.CycleChefFromInput(1, -1);
                    if (kb.dKey.wasPressedThisFrame && hudView != null) hudView.CycleChefFromInput(1, 1);
                    if (kb.escapeKey.wasPressedThisFrame) EnterStorySubmenuState();
                    else if (kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame) EnterExploreState();
                }
                // Gamepad: each slot's pad cycles only its own carousel -
                // which carousel a pad moves is its slot declaration, and an
                // unassigned pad is claimed by the first free slot the moment
                // it gives input (Oc2PadInput press-to-join). A confirms,
                // B goes back to the story submenu (the screen that led in).
                for (int slot = 0; slot < 2; slot++)
                {
                    if (Oc2PadInput.TryReadChef(slot, out var slotPad) && slotPad.carouselStep != 0 && hudView != null)
                    {
                        hudView.CycleChefFromInput(slot, slotPad.carouselStep);
                    }
                }
                if (Oc2PadInput.TryReadAnyPad(out var selectPad))
                {
                    if (selectPad.backPressed) EnterStorySubmenuState();
                    else if (selectPad.confirmPressed) EnterExploreState();
                }
                return;
            }

            if (State == WorldMapGameState.Settings)
            {
                if (kb != null && kb.escapeKey.wasPressedThisFrame) ToggleSettings(false);
                else if (Oc2PadInput.TryReadAnyPad(out var settingsPad) && settingsPad.backPressed) ToggleSettings(false);
                return;
            }

            UpdateNearestBeacon();

            if (kb != null)
            {
                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Camera)) ToggleOverviewCamera();
                if (kb.escapeKey.wasPressedThisFrame) ToggleSettings(true);
                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Shortcut1)) JumpToStage("tutorial");
                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Shortcut2)) JumpToStage("beach-01");
                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Shortcut3)) JumpToStage("xmas-01");
                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Shortcut4)) JumpToStage("xmas-06");

                if (GameKeys.Pressed(KeyLayout.Map, GameAction.Start) && NearestBeacon != null)
                {
                    TryLaunchFocused();
                }
            }
            // Gamepad (Phase A, Switch layout): A enters the focused beacon
            // (cooking stage or minigame satellite), and Y toggles the overview
            // camera like C. B deliberately does NOT open settings here: in
            // Explore B is the truck boost (held), so an open-settings edge on
            // B would fire the moment a player boosts.
            if (Oc2PadInput.TryReadAnyPad(out var explorePad))
            {
                if (explorePad.workPressed) ToggleOverviewCamera();
                if (explorePad.confirmPressed && NearestBeacon != null)
                {
                    TryLaunchFocused();
                }
            }
        }

        private void UpdateNearestBeacon()
        {
            if (Truck == null || Sampler?.Data == null) return;
            float cookingRadius = Mathf.Max(Sampler.Data.enterRadius > 0.2f ? Sampler.Data.enterRadius + 0.55f : 1.95f, 2.35f);
            float satelliteRadius = WorldMapSatelliteLayout.EnterRadius;
            float bestDist = float.MaxValue;
            WorldMapStageBeacon best = null;
            Vector3 focusPosition = GetMapFocusPosition();
            var mapPosition = new Vector2(focusPosition.x, focusPosition.z);

            for (int i = 0; i < _beacons.Count; i++)
            {
                var b = _beacons[i];
                float d = Vector2.Distance(new Vector2(b.transform.position.x, b.transform.position.z), mapPosition);
                // Online maps focus every beacon, exactly like single-player:
                // any stage the truck reaches can be launched into the match.
                bool hit = d <= cookingRadius && d < bestDist;
                b.SetFocused(false);
                if (hit)
                {
                    bestDist = d;
                    best = b;
                }
            }

            for (int i = 0; i < _satellites.Count; i++)
            {
                var s = _satellites[i];
                float d = Vector2.Distance(new Vector2(s.transform.position.x, s.transform.position.z), mapPosition);
                bool hit = d <= satelliteRadius && d < bestDist;
                s.SetFocused(false);
                if (hit)
                {
                    bestDist = d;
                    best = s;
                }
            }

            if (best != null) best.SetFocused(true);
            if (NearestBeacon != best)
            {
                NearestBeacon = best;
                if (best != null) Oc2AudioDirector.Instance.PlaySfx("ui_hover_01", 0.55f);
                if (hudView != null) hudView.RefreshStageCard(NearestBeacon);
            }
        }

        private Vector3 GetMapFocusPosition()
        {
            if (State == WorldMapGameState.OnlineMap && _onlineCameraTarget != null)
                return _onlineCameraTarget.position;
            return Truck != null ? Truck.transform.position : Vector3.zero;
        }

        private void UpdateCameraTransforms(float dt, bool snap)
        {
            Vector3 truckPos = GetMapFocusPosition();

            if (titleCamera != null)
            {
                _titleOrbitAngle = (_titleOrbitAngle + dt * 5.5f) % 360f;
                // Center over Onion Kingdom Valley (Tutorial Castle, 1-1 Town, and Food Truck)
                Vector3 center = new Vector3(-2.6f, 0.35f, -0.6f);
                float rad = _titleOrbitAngle * Mathf.Deg2Rad;
                Vector3 camPos = center + new Vector3(Mathf.Sin(rad) * 10.5f, 7.2f, -Mathf.Cos(rad) * 10.5f);
                titleCamera.transform.position = camPos;
                titleCamera.transform.LookAt(center + Vector3.up * 0.2f);

                // Keep the physical title sign facing the orbiting camera.
                if (_titleSign != null && _titleSign.activeSelf)
                {
                    Vector3 toCam = titleCamera.transform.position - _titleSign.transform.position;
                    toCam.y = 0f;
                    if (toCam.sqrMagnitude > 0.0001f)
                    {
                        _titleSign.transform.rotation = Quaternion.LookRotation(toCam.normalized, Vector3.up);
                    }
                }
            }

            if (followCamera != null)
            {
                // Offset target slightly south so truck + stage beacon sit cleanly above bottom stage card
                Vector3 targetPos = truckPos + new Vector3(0f, 9.0f, -8.8f);
                Quaternion targetRot = Quaternion.Euler(47f, 0f, 0f);
                if (snap)
                {
                    followCamera.transform.position = targetPos;
                    followCamera.transform.rotation = targetRot;
                }
                else
                {
                    float t = 1f - Mathf.Exp(-8.5f * dt);
                    followCamera.transform.position = Vector3.Lerp(followCamera.transform.position, targetPos, t);
                    followCamera.transform.rotation = targetRot;
                }
            }

            if (overviewCamera != null)
            {
                // The widened view stays centred on the truck being driven:
                // at a 54-degree pitch from 32 m up, the centre ray meets the
                // ground 32 / tan(54) ~ 23.3 m ahead of the camera, so the
                // camera sits that far behind the truck (the same
                // construction the follow camera uses).
                float groundOffset = 32f / Mathf.Tan(54f * Mathf.Deg2Rad);
                Vector3 targetPos = truckPos + new Vector3(0f, 32f, -groundOffset);
                Quaternion targetRot = Quaternion.Euler(54f, 0f, 0f);
                if (snap)
                {
                    overviewCamera.transform.position = targetPos;
                    overviewCamera.transform.rotation = targetRot;
                }
                else
                {
                    float t = 1f - Mathf.Exp(-6.0f * dt);
                    overviewCamera.transform.position = Vector3.Lerp(overviewCamera.transform.position, targetPos, t);
                    overviewCamera.transform.rotation = targetRot;
                }
            }
        }
    }
}
