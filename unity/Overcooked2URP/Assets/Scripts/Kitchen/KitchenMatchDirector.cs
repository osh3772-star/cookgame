using System;
using System.Collections;
using System.Collections.Generic;
using Unity.Cinemachine;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    public enum KitchenMatchState
    {
        Ready = 0,
        Playing = 1,
        Paused = 2,
        Won = 3,
        Lost = 4
    }

    /// <summary>
    /// Single authoritative gameplay state machine for a Kitchen stage round:
    /// Ready countdown -> Playing (orders, timer, 2 chefs, return plates) -> Paused -> Won / Lost -> Clean Reload.
    /// </summary>
    public sealed class KitchenMatchDirector : MonoBehaviour
    {
        public const string OnlinePrototypeStage = "story-1-1";

        public static KitchenMatchDirector Instance { get; private set; }

        [Header("Scene Wiring")]
        public Oc2AssetCatalog catalog;
        public CinemachineCamera gameplayCamera;
        public CinemachineImpulseSource impulseSource;
        public Light keyLight;
        public Light fillLight;
        public KitchenHudView hudView;

        public KitchenCourseSpec Course { get; private set; }
        public Oc2RecipeEngine RecipeEngine { get; private set; }

        /// <summary>
        /// Human players in the current match, fixed when the round loads
        /// (2026-12-16): online is always 2 (an online round only starts with
        /// the peer connected); same-PC play uses Oc2GameSession.LocalTwoPlayer
        /// as it stood at LoadCourse. A join request during the round only
        /// changes the next round, so the star thresholds never move
        /// mid-round. This build fields two chefs, so the count is 1 or 2;
        /// the threshold data structure itself supports 1..4.
        /// </summary>
        public int CurrentPlayerCount => IsOnlinePrototype
            ? 2
            : (Chefs.Count > 1 ? _localRoundPlayerCount : 1);

        /// <summary>True when the same-PC count chosen for the next round differs from this round's.</summary>
        public bool LocalPlayerCountChangesNextRound =>
            !IsOnlinePrototype && (Oc2GameSession.LocalTwoPlayer ? 2 : 1) != _localRoundPlayerCount;
        public KitchenMatchState State { get; private set; } = KitchenMatchState.Ready;
        public float RemainingSeconds { get; private set; }
        public bool IsOnlinePrototype { get; private set; }
        public bool IsOnlinePrototypeClient { get; private set; }
        private int _onlineHostRoster;
        private int _onlineGuestRoster = 1;
        private string _onlineStageId;

        /// <summary>
        /// Prep phase (reference D 3.3): true while a HoldUntilFirstServe
        /// course is still waiting for its first accepted delivery. Only the
        /// round clock is held - order tickets, cooking and gimmicks tick on.
        /// </summary>
        // The online guest never serves itself: its first serve is the host's (replicated ledger).
        public bool RoundTimerHeld => Course != null && Course.ShouldHoldRoundTimer(_firstServeDone
            || (IsOnlinePrototypeClient && RecipeEngine != null && RecipeEngine.DeliveredCount > 0));
        public int ActiveChefIndex { get; private set; }
        public Story15GondolaRig GondolaRig { get; private set; }
        public IKitchenDynamicRig ActiveRig { get; private set; }
        public List<KitchenStation> Stations { get; } = new List<KitchenStation>();
        public List<ChefController> Chefs { get; } = new List<ChefController>();
        public List<KitchenFloorItem> FloorItems { get; } = new List<KitchenFloorItem>();
        public List<KitchenThrownItem> ThrownItems { get; } = new List<KitchenThrownItem>();

        private KitchenModelFactory _factory;
        internal KitchenServingMenu ServingMenu => _factory?.ServingMenu;
        private KitchenCourseBuilder _envBuilder;
        private GameObject _levelRoot;
        private World3CastleEnvironment _castleEnvironment;
        private string _loadedWorldKey;
        private bool _releasedForTransition;
        private bool _hurryTriggered;
        private bool _firstServeDone;
        private bool _onlinePeerConnected;
        private int _localRoundPlayerCount = 1;
        private Func<ChefPadState> _onlineHostInputSource;

        // Returned-plate pipeline: a served plate is owed back after a short
        // delay, then lands on any return station that can take it. Owed
        // plates are never dropped when every spot is busy (web reference
        // Story16StateEngine pendingPlateReturns / flushPendingPlateReturns).
        private readonly List<float> _plateReturnTimers = new List<float>();
        private int _pendingReturnedPlates;

        /// <summary>Returned plates still owed to the return stations.</summary>
        public int PendingReturnedPlates => _pendingReturnedPlates;

        // Returned-cup pipeline (step 6): smoothie cups cycle exactly like
        // plates - served cups come back dirty after the same delay and land
        // on the return stations' cup stack. Skewers are consumed on serve
        // and never come back.
        private readonly List<float> _cupReturnTimers = new List<float>();
        private int _pendingReturnedCups;

        /// <summary>Returned cups still owed to the return stations.</summary>
        public int PendingReturnedCups => _pendingReturnedCups;

        public event Action<KitchenMatchState> StateChanged;

        private void Awake()
        {
            Instance = this;
            if (catalog == null) catalog = Oc2AssetCatalog.LoadDefault();
            Application.runInBackground = true;
            Time.timeScale = 1f;
            Oc2GameSession.EnsureLoaded();
            Oc2PadInput.PadDisconnected += OnPadDisconnected;
        }

        internal void ReleaseForSceneTransition(string targetScene)
        {
            if (_releasedForTransition) return;
            _releasedForTransition = true;

            StopAllCoroutines();
            Oc2Haptics.StopAll();
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.StopAllLoops();
            if (_levelRoot != null)
            {
                Destroy(_levelRoot);
                _levelRoot = null;
            }
            GondolaRig = null;
            ActiveRig = null;
            Stations.Clear();
            Chefs.Clear();
            FloorItems.Clear();
            ThrownItems.Clear();
            _factory = null;
            _envBuilder = null;
            _castleEnvironment = null;

            bool keepSameWorldShard = string.Equals(targetScene, "KitchenStageScene", StringComparison.Ordinal)
                && !string.IsNullOrEmpty(_loadedWorldKey)
                && string.Equals(_loadedWorldKey, Oc2AssetUnload.ResolveWorldKey(Oc2GameSession.SelectedStageId), StringComparison.Ordinal);

            _loadedWorldKey = null;
            Oc2SurfaceMats.ReleaseCachedMaterials();
            WinterEnvironment.ReleaseCachedAssets();
            if (!keepSameWorldShard)
            {
                catalog?.ReleaseWorldShard();
            }
        }

        private void OnDestroy()
        {
            Oc2PadInput.PadDisconnected -= OnPadDisconnected;
            Oc2Haptics.StopAll();
            // Cook/mix/fire/tool loops live on the DontDestroyOnLoad audio
            // director; make sure none outlives the kitchen.
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.StopAllLoops();
            _factory = null;
            _envBuilder = null;
            _castleEnvironment = null;
            bool wasActive = Instance == this;
            if (wasActive) Instance = null;
            if (wasActive && !_releasedForTransition)
            {
                Oc2SurfaceMats.ReleaseCachedMaterials();
                WinterEnvironment.ReleaseCachedAssets();
                if (SceneManager.GetActiveScene().name != "KitchenStageScene")
                {
                    catalog?.ReleaseWorldShard();
                }
            }
        }

        private void OnPadDisconnected(int slot)
        {
            // The slot falls back to keyboard-only input immediately; the
            // round's player count is fixed at load, so the star thresholds
            // never change mid-round.
            if (hudView != null && (State == KitchenMatchState.Playing || State == KitchenMatchState.Paused))
            {
                hudView.ShowBanner(Oc2Loc.T("패드 연결이 끊겼어요"), Oc2Palette.StatusDanger, 1.6f);
            }
        }

        private void Start()
        {
            LoadCourse(Oc2GameSession.SelectedStageId, Oc2GameSession.SelectedStageTitleOverride, instantStart: false);
        }

        public void ConfigureOnlinePrototype(bool isHost, int hostRoster = 0, int guestRoster = 1, string stageId = null)
        {
            IsOnlinePrototype = true;
            IsOnlinePrototypeClient = !isHost;
            _onlineHostRoster = hostRoster;
            _onlineGuestRoster = guestRoster;
            _onlineStageId = stageId;
            // Start() already loaded the single-player course; re-apply the
            // host-selected online stage now that the online flags are set.
            if (Course != null && !string.Equals(Course.stageId, OnlineStageId, StringComparison.Ordinal))
                LoadCourse(OnlineStageId);
        }

        /// <summary>
        /// The stage an online session plays: the course the host picked on
        /// the shared world map, resolved through the same registry as
        /// single-player. Falls back to the prototype stage only when the
        /// session was started without a map selection (development entry).
        /// </summary>
        public string OnlineStageId => string.IsNullOrEmpty(_onlineStageId) ? OnlinePrototypeStage : _onlineStageId;

        /// <summary>Course level root, exposed for the online dynamics sync.</summary>
        public Transform LevelRootForOnlineSync => _levelRoot != null ? _levelRoot.transform : null;

        /// <summary>
        /// Guest-side display clock: the host owns the round timer, so the
        /// replicated value is written straight into the HUD-facing field.
        /// The guest director never advances it locally (its Update is inert).
        /// </summary>
        public void ApplyOnlineMatchClock(float remainingSeconds)
        {
            if (!IsOnlinePrototypeClient) return;
            RemainingSeconds = Mathf.Max(0f, remainingSeconds);
            if (!_hurryTriggered && State == KitchenMatchState.Playing && RemainingSeconds <= 30f && RemainingSeconds > 0f)
            {
                _hurryTriggered = true;
                Oc2AudioDirector.Instance.PlaySfx("round_time_warning_01");
                Oc2AudioDirector.Instance.SetKitchenHurry(true);
                if (hudView != null) hudView.ShowBanner(Oc2Loc.T("서두르세요! 30초 남았습니다!"), Oc2Palette.StatusAmber, 1.4f);
            }
        }

        /// <summary>
        /// Guest: the host's match state drives the guest HUD (playing HUD, then the
        /// result card). Pause stays host-side. The round never restarts inside an
        /// online kitchen scene, so once it is over, late packets cannot reopen it.
        /// Apply the host's score snapshot first: the result card reads it here.
        /// </summary>
        public void ApplyOnlineMatchState(KitchenMatchState s)
        {
            if (!IsOnlinePrototypeClient || s == State || s == KitchenMatchState.Paused) return;
            if (State == KitchenMatchState.Won || State == KitchenMatchState.Lost) return;
            if (s == KitchenMatchState.Won || s == KitchenMatchState.Lost)
            {
                bool won = s == KitchenMatchState.Won;
                Oc2AudioDirector.Instance.ResetKitchenHurry();
                Oc2AudioDirector.Instance.StopAllLoops();
                Oc2AudioDirector.Instance.PlaySfx("round_time_up_01");
                Oc2AudioDirector.Instance.PlaySfx(won ? "result_success_01" : "result_failure_01");
                if (won) Oc2AudioDirector.Instance.PlaySfx("result_star_01", 0.85f);
                // The host's score snapshot is already applied: record it in
                // the guest's own save with the same 2P thresholds the host used.
                // A development unlock room (any stage open) saves nothing.
                if (Course != null && RecipeEngine != null && !Oc2GameSession.SkipOnlineRecords(true))
                {
                    int stars = won ? Mathf.Max(1, RecipeEngine.ComputeStars(CurrentPlayerCount)) : 0;
                    Oc2GameSession.RecordStageResult(Course.stageId, stars, RecipeEngine.Score);
                }
            }
            SetState(s);
        }

        internal int GetOnlineChefRosterIndex(int slot) => slot == 0 ? _onlineHostRoster : _onlineGuestRoster;

        public void SetOnlineHostInputSource(Func<ChefPadState> source)
        {
            if (IsOnlinePrototype && !IsOnlinePrototypeClient) _onlineHostInputSource = source;
        }

        internal ChefPadState ReadOnlineHostInput()
            => _onlineHostInputSource?.Invoke() ?? ChefController.ReadLocalOnlineInput();

        public void SetOnlinePeerConnected(bool connected)
        {
            if (!IsOnlinePrototype || _onlinePeerConnected == connected) return;
            _onlinePeerConnected = connected;

            if (!IsOnlinePrototypeClient && Chefs.Count > 1)
            {
                Chefs[1].SetOnlineRemoteInputEnabled(connected);
            }

            if (connected) return;
            if (State == KitchenMatchState.Paused)
            {
                Time.timeScale = 1f;
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.SetPauseDucking(false);
            }
            SetState(KitchenMatchState.Ready);
        }

        public void LoadCourse(string stageOrCourseId, string titleOverride = null, bool instantStart = false)
        {
            if (_levelRoot != null)
            {
                Destroy(_levelRoot);
                _levelRoot = null;
            }
            GondolaRig = null;
            ActiveRig = null;
            Stations.Clear();
            Chefs.Clear();
            FloorItems.Clear();
            ThrownItems.Clear();
            _plateReturnTimers.Clear();
            _pendingReturnedPlates = 0;
            _cupReturnTimers.Clear();
            _pendingReturnedCups = 0;
            _localRoundPlayerCount = Oc2GameSession.LocalTwoPlayer ? 2 : 1;

            if (IsOnlinePrototype)
            {
                // Online plays the stage the host selected on the world map,
                // through the same session slot + registry as single-player,
                // so stages added to the map/registry apply automatically.
                Oc2GameSession.SelectedStageId = OnlineStageId;
                Oc2GameSession.SelectedStageTitleOverride = null;
                Course = Oc2CourseData.GetCourse(OnlineStageId);
            }
            else
            {
                Oc2GameSession.SelectedStageId = string.IsNullOrEmpty(stageOrCourseId) ? "tutorial" : stageOrCourseId;
                Oc2GameSession.SelectedStageTitleOverride = titleOverride;
                Course = Oc2CourseData.GetCourse(Oc2GameSession.SelectedStageId, titleOverride);
            }

            if (Course == null) return;

            string prevWorldKey = _loadedWorldKey;
            string nextWorldKey = Oc2AssetUnload.ResolveWorldKey(Course.stageId);
            bool worldChanged = !string.IsNullOrEmpty(prevWorldKey) &&
                                !string.Equals(prevWorldKey, nextWorldKey, StringComparison.Ordinal);
            if (worldChanged)
            {
                _factory = null;
                _envBuilder = null;
                _castleEnvironment = null;
                Oc2SurfaceMats.ReleaseCachedMaterials();
                if (string.Equals(prevWorldKey, "winter", StringComparison.Ordinal))
                    WinterEnvironment.ReleaseCachedAssets();
            }
            _loadedWorldKey = nextWorldKey;
            _releasedForTransition = false;
            catalog?.ActivateWorldShard(Course.stageId);

            RecipeEngine = new Oc2RecipeEngine(Course);
            RemainingSeconds = Course.roundDurationSeconds;
            _hurryTriggered = false;
            _firstServeDone = false;

            _factory = new KitchenModelFactory(catalog, StageWorkshop.LoadBench(Course), Course);
            _envBuilder = new KitchenCourseBuilder(catalog);

            _levelRoot = new GameObject($"CourseRoot_{Course.stageId}");
            var env = _envBuilder.BuildEnvironment(Course, keyLight, fillLight);
            env.transform.SetParent(_levelRoot.transform, false);
            _castleEnvironment = env.GetComponent<World3CastleEnvironment>();

            var stParent = new GameObject("Stations").transform;
            stParent.SetParent(_levelRoot.transform, false);
            foreach (var stSpec in Course.stations)
            {
                var go = new GameObject(stSpec.stationId);
                go.transform.SetParent(stParent, false);
                var st = go.AddComponent<KitchenStation>();
                st.Initialize(stSpec, _factory, catalog, this);
                Stations.Add(st);
            }

            var chefParent = new GameObject("Chefs").transform;
            chefParent.SetParent(_levelRoot.transform, false);
            for (int i = 0; i < 2; i++)
            {
                var go = new GameObject($"Chef_{i + 1}");
                go.transform.SetParent(chefParent, false);
                var chef = go.AddComponent<ChefController>();
                Vector3 sp = i == 0 ? Course.chef1Spawn : Course.chef2Spawn;
                chef.Initialize(i, sp, this, _factory, catalog);
                if (IsOnlinePrototypeClient) chef.SetExternalControl(true);
                if (IsOnlinePrototype && !IsOnlinePrototypeClient && i == 1)
                    chef.SetOnlineRemoteInputEnabled(_onlinePeerConnected);
                Chefs.Add(chef);
            }

            if (Course.theme == KitchenTheme.Kevin)
            {
                ActiveRig = KevinKitchenRig.Attach(this, env.transform, catalog, keyLight, fillLight);
            }
            else if (ReviewedWorldCourses.IsStage(Course.stageId))
            {
                ActiveRig = ReviewedWorldCourses.Attach(this, env.transform, catalog, keyLight, fillLight);
            }
            else if (Course.theme == KitchenTheme.World6)
            {
                ActiveRig = Course.courseId switch
                {
                    "world6-1" or "world6-4" => World6Air.Attach(this, env.transform, catalog, keyLight, fillLight),
                    "world6-6" => World6Finale.Attach(this, env.transform, keyLight, fillLight),
                    _ => World6Alien.Attach(this, env.transform, catalog, keyLight, fillLight)
                };
            }
            else if (Course.theme == KitchenTheme.World5)
            {
                ActiveRig = Course.courseId switch
                {
                    World5PhaseRig.CourseId => new World5PhaseRig(this, env.transform, keyLight, fillLight),
                    World5SchoolCourses.SchoolId or World5SchoolCourses.MirrorsId
                        => World5Schools.Attach(this, env.transform, catalog, keyLight, fillLight),
                    _ => World5Decks.Attach(this, env.transform, catalog, keyLight, fillLight)
                };
            }
            else if (Course.world3Castle != null)
            {
                ActiveRig = new World3CastleRig(Course, env.transform, Stations);
            }
            else if (Course.theme == KitchenTheme.World3Water)
            {
                var rigGo = new GameObject("World3WaterRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<World3WaterRig>();
                rig.Initialize(Course, Stations);
                ActiveRig = rig;
            }
            else if (Course.cityShuttle != null)
            {
                var shuttleStation = Stations.Find(station => station.Spec.stationId == Course.cityShuttle.stationId);
                ActiveRig = new CityMarketShuttle(Course, shuttleStation);
            }
            else if (Course.usesMovingGondola)
            {
                var gonGo = new GameObject("Story15GondolaRig");
                gonGo.transform.SetParent(_levelRoot.transform, false);
                GondolaRig = gonGo.AddComponent<Story15GondolaRig>();
                GondolaRig.Initialize(catalog, Stations);
                ActiveRig = GondolaRig;
            }
            else if (Course.theme == KitchenTheme.RiverRafts)
            {
                var rigGo = new GameObject("Story21RiverRaftRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<Story21RiverRaftRig>();
                rig.Initialize(catalog, Stations);
                ActiveRig = rig;
            }
            else if (Course.theme == KitchenTheme.SkyGondola22)
            {
                var rigGo = new GameObject("Story22SkyGondolaRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<Story22SkyGondolaRig>();
                rig.Initialize(catalog, Stations);
                ActiveRig = rig;
            }
            else if (Course.theme == KitchenTheme.SkyShuttle23)
            {
                var rigGo = new GameObject("Story23ShuttleRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<Story23ShuttleRig>();
                rig.Initialize(catalog, Stations);
                ActiveRig = rig;
            }
            else if (Course.theme == KitchenTheme.MineChasm)
            {
                var rigGo = new GameObject("Story24MineChasmRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                ActiveRig = rigGo.AddComponent<Story24MineChasmRig>();
            }
            else if (Course.theme == KitchenTheme.CrystalMine)
            {
                var rigGo = new GameObject("Story25MineCartRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<Story25MineCartRig>();
                rig.Initialize(catalog, Stations);
                ActiveRig = rig;
            }
            else if (Course.theme == KitchenTheme.MineTurntable)
            {
                var rigGo = new GameObject("Story26TurntableRig");
                rigGo.transform.SetParent(_levelRoot.transform, false);
                var rig = rigGo.AddComponent<Story26TurntableRig>();
                rig.Initialize(catalog, Stations);
                ActiveRig = rig;
            }
            else if (World4Kit.IsWorld4(Course))
            {
                ActiveRig = World4Kit.CreateRig(Course, _levelRoot.transform, this, catalog, Stations);
            }
            else if (Course.theme == KitchenTheme.Beach)
            {
                // Final QA step 6: blender/BBQ process ticks plus the beach
                // gimmicks (pedestrian parade, reversing belts, wave swaps,
                // floating crates) live on the beach rig.
                ActiveRig = BeachRig.Attach(this, env.transform, catalog);
            }
            else if (WinterCourses.IsWinterTheme(Course.theme))
            {
                ActiveRig = WinterRig.Attach(this, env.transform, catalog);
            }
            else if (World1Progression.IsWorld1Stage(Course.stageId))
            {
                // Final QA step 2: tutorial guide, 1-2 pedestrians, 1-6 storm
                // phase transition. The rigs only steer progression/gimmicks;
                // orders, dishes and the round clock stay with this director.
                ActiveRig = World1Progression.Attach(this, env.transform, catalog, keyLight, fillLight);
            }

            ApplyGlobalBrightnessLift();

            SetActiveChef(IsOnlinePrototypeClient ? 1 : 0);
            FrameGameplayCamera();

            if (hudView == null) hudView = FindAnyObjectByType<KitchenHudView>();
            if (hudView != null) hudView.Bind(this, catalog);

            Oc2AudioDirector.Instance.SetPauseDucking(false);
            Oc2AudioDirector.Instance.PlayCourseBgm(Course);

            if (worldChanged)
            {
                Oc2AssetUnload.FlushUnusedAsync($"loadCourse:{prevWorldKey}->{nextWorldKey}");
            }

            StopAllCoroutines();
            if (IsOnlinePrototype)
            {
                SetState(KitchenMatchState.Ready);
            }
            else if (instantStart)
            {
                SetState(KitchenMatchState.Playing);
            }
            else
            {
                SetState(KitchenMatchState.Ready);
                StartCoroutine(CountdownRoutine());
            }
        }

        // Global readability lift (2026-11-29 brightness pass). Lighting is
        // authored per theme/environment across many builders (course
        // builder, CityMarket, Kevin, World3/4/5/6 environments, reviewed
        // worlds), and every path tuned dim: dark trilight ambient colors,
        // key lights at 1.15-1.48 and ACES tonemapping with almost no
        // exposure compensation (global volume postExposure 0.05) left the
        // faces of stations and props muddy - user playtest report on 8-2.
        // Rather than retuning each authoring site, scale the *result*
        // once here, after BuildEnvironment and every rig attach have set
        // their values, so the lift is uniform across all stages while
        // per-theme hues and mood ratios survive. Scene lights/ambient
        // only: the ScreenSpaceCamera HUD is unlit and unaffected.
        // Idempotent across LoadCourse calls because every authoring path
        // assigns (not accumulates) its values before this runs.
        private void ApplyGlobalBrightnessLift()
        {
            // Pale sand and airborne decks already reflect the sky into their shadow faces.
            bool sunlit = StageWorkshop.HasSunlitBackdrop(Course);
            float ambientLift = sunlit ? 1.06f : 1.30f;
            RenderSettings.ambientSkyColor *= ambientLift;
            RenderSettings.ambientEquatorColor *= ambientLift;
            RenderSettings.ambientGroundColor *= ambientLift;
            if (keyLight != null) keyLight.intensity *= sunlit ? 0.86f : 1.18f;
            if (fillLight != null) fillLight.intensity *= sunlit ? 0.98f : 1.25f;
            if (RenderSettings.fog)
            {
                RenderSettings.fogStartDistance += 6f;
                RenderSettings.fogEndDistance += 10f;
            }
        }

        private void FrameGameplayCamera()
        {
            if (gameplayCamera == null) return;
            gameplayCamera.Lens.FieldOfView = 38f;
            float span = Mathf.Max(Course.halfX * 1.25f, Course.halfZ * 1.85f);
            float camHeight = Mathf.Clamp(span * 1.50f, 10.2f, 16.4f);
            float camSouthBack = camHeight * 0.86f;
            gameplayCamera.transform.position = new Vector3(0f, camHeight, -camSouthBack + 0.35f);
            gameplayCamera.transform.rotation = Quaternion.Euler(49f, 0f, 0f);
            gameplayCamera.Priority.Value = 30;
        }

        public bool IsPositionWalkable(Vector3 worldPos)
        {
            if (Course == null) return false;
            if (ActiveRig != null) return ActiveRig.IsWalkable(worldPos);
            if (Mathf.Abs(worldPos.x) > Course.halfX - 0.15f || Mathf.Abs(worldPos.z) > Course.halfZ - 0.15f)
                return false;
            if (Course.theme == KitchenTheme.ConveyorBistro)
            {
                if (Mathf.Abs(worldPos.x - (-1.70f)) < 0.72f && Mathf.Abs(worldPos.z) < 0.72f) return false;
                if (Mathf.Abs(worldPos.x - 1.70f) < 0.72f && Mathf.Abs(worldPos.z) < 0.72f) return false;
            }
            return true;
        }

        public Transform GetSurfaceParentForPoint(Vector3 worldPos)
        {
            if (ActiveRig != null)
            {
                var p = ActiveRig.GetSurfaceParent(worldPos);
                if (p != null) return p;
            }
            return _levelRoot != null ? _levelRoot.transform : null;
        }

        internal float SurfaceHeight(Vector3 worldPos)
            => ActiveRig is IWorld5Elevation elevation ? elevation.HeightAt(worldPos) : 0f;

        internal bool SameWorkLevel(Vector3 first, Vector3 second)
            => ActiveRig is not IWorld5Elevation || Mathf.Abs(first.y - second.y) < 0.4f;

        public KitchenFloorItem SpawnFloorItem(KitchenItemData data, Vector3 worldPos)
        {
            if (data == null) return null;
            var go = new GameObject($"FloorItem_{data.ingredientId}");
            var parent = GetSurfaceParentForPoint(worldPos);
            if (parent != null) go.transform.SetParent(parent, false);
            go.transform.position = new Vector3(worldPos.x, SurfaceHeight(worldPos) + 0.04f, worldPos.z);
            var fi = go.AddComponent<KitchenFloorItem>();
            fi.Initialize(data, _factory, catalog, this);
            FloorItems.Add(fi);
            return fi;
        }

        public KitchenThrownItem SpawnThrownItem(KitchenItemData data, Vector3 startPos, Vector3 targetPos)
        {
            if (data == null) return null;
            var go = new GameObject($"Thrown_{data.ingredientId}");
            if (_levelRoot != null) go.transform.SetParent(_levelRoot.transform, false);
            var ti = go.AddComponent<KitchenThrownItem>();
            ti.Launch(data, _factory, catalog, this, startPos, targetPos);
            ThrownItems.Add(ti);
            return ti;
        }

        public void RebuildAllChefVisuals()
        {
            for (int i = 0; i < Chefs.Count; i++)
            {
                if (Chefs[i] != null) Chefs[i].RebuildChefVisual();
            }
        }

        private IEnumerator CountdownRoutine()
        {
            Oc2AudioDirector.Instance.PlaySfx("round_countdown_01", 0.85f);
            if (hudView != null) hudView.ShowBanner(Oc2Loc.T("준비... {0}인 기준", CurrentPlayerCount), Oc2Palette.AccentGold, 0.85f);
            yield return new WaitForSeconds(0.95f);
            if (State == KitchenMatchState.Ready)
            {
                Oc2AudioDirector.Instance.PlaySfx("round_go_01", 0.9f);
                if (hudView != null)
                {
                    string openingTip = World3CastleCourses.OpeningTip(Course.courseId)
                        ?? World3WaterCourses.OpeningTip(Course.courseId)
                        ?? CityMarketCourses.OpeningTip(Course.courseId)
                        ?? SwampWorldCourses.OpeningTip(Course.courseId)
                        ?? ReviewedWorldCourses.OpeningTip(Course)
                        ?? World5DeckCourses.OpeningTip(Course.courseId)
                        ?? World5OpeningTip(Course.courseId)
                        ?? World6OpeningTip(Course.courseId)
                        ?? KevinOpeningTip(Course.courseId)
                        ?? BeachCourses.OpeningTip(Course.courseId)
                        ?? WinterCourses.OpeningTip(Course.courseId);
                    hudView.ShowBanner(
                        openingTip ?? Oc2Loc.T("요리 시작!"),
                        openingTip == null ? Oc2Palette.StatusEmerald : Oc2Palette.HudPanelNavy,
                        openingTip == null ? 0.9f : 3.3f);
                }
                SetState(KitchenMatchState.Playing);
            }
        }

        private static string World5OpeningTip(string id) => id switch
        {
            World5SchoolCourses.SchoolId => Oc2Loc.T("책장 거울로 층간 이동"),
            World5SchoolCourses.MirrorsId => Oc2Loc.T("거울로 반대편 주방 이동"),
            World5PhaseRig.CourseId => Oc2Loc.T("주방 이동 후에도 주문 유지"),
            _ => null
        };

        private static string World6OpeningTip(string id) => id switch
        {
            "world6-1" => Oc2Loc.T("화덕이 과열되면 소화기로"),
            "world6-2" => Oc2Loc.T("떠오른 발판으로 이동"),
            "world6-3" => Oc2Loc.T("회전 벨트에서 재료 받기"),
            "world6-4" => Oc2Loc.T("조이스틱으로 재료판을 움직여 재료를 건네기"),
            "world6-5" => Oc2Loc.T("벨트로 재료를 옮기세요"),
            "world6-6" => Oc2Loc.T("세 차례의 연회 주문"),
            _ => null
        };

        private static string KevinOpeningTip(string id) => id switch
        {
            "kevin-1" or "kevin-7" => Oc2Loc.T("패스 카운터로 재료와 접시 전달"),
            "kevin-3" => Oc2Loc.T("계단이나 리프트로 층간 이동"),
            "kevin-4" => Oc2Loc.T("화로가 식으면 중앙 통로 이용"),
            "kevin-5" => Oc2Loc.T("중앙 횡단보도로 이동"),
            "kevin-8" => Oc2Loc.T("벨트에 재료를 올려 보내세요"),
            _ => null
        };

        public void StartRunImmediately()
        {
            if (IsOnlinePrototype && (IsOnlinePrototypeClient || !_onlinePeerConnected)) return;

            StopAllCoroutines();
            SetState(KitchenMatchState.Playing);
        }

        public void SetPaused(bool paused)
        {
            if (IsOnlinePrototypeClient) return;

            if (paused && State == KitchenMatchState.Playing)
            {
                if (IsOnlinePrototype && Chefs.Count > 1 && Chefs[1] != null) Chefs[1].SetOnlineRemoteInputEnabled(_onlinePeerConnected);
                Time.timeScale = 0f;
                Oc2AudioDirector.Instance.SetPauseDucking(true);
                Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                SetState(KitchenMatchState.Paused);
            }
            else if (!paused && State == KitchenMatchState.Paused)
            {
                Time.timeScale = 1f;
                Oc2AudioDirector.Instance.SetPauseDucking(false);
                Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                SetState(KitchenMatchState.Playing);
            }
        }

        public void RestartRound()
        {
            if (IsOnlinePrototype) return;

            Time.timeScale = 1f;
            Oc2AudioDirector.Instance.SetPauseDucking(false);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            var course = Course;
            Oc2LoadingScreen.LoadScene("KitchenStageScene",
                course != null ? course.titleKo : Oc2Loc.T("다시 시작"),
                // The restarted round reads LocalTwoPlayer again, so show the count it will use.
                course != null ? Oc2Loc.T("목표 3★ {0}점 · {1}인", course.GetStarThresholds(NextRoundPlayerCount).star3, NextRoundPlayerCount) : null,
                onBegin: course == null ? null : () => Oc2AudioDirector.Instance.PlayCourseBgm(course));
        }

        private int NextRoundPlayerCount => Chefs.Count > 1 && Oc2GameSession.LocalTwoPlayer ? 2 : 1;

        /// <summary>Pause menu: switch the same-PC player count. Takes effect from the next round.</summary>
        public void ToggleLocalPlayerCount()
        {
            if (IsOnlinePrototype) return;
            Oc2GameSession.LocalTwoPlayer = !Oc2GameSession.LocalTwoPlayer;
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            if (hudView != null) hudView.RefreshState();
        }

        /// <summary>
        /// The second player pressed their interact key / A during a solo
        /// round: book two players for the next round (never this one).
        /// </summary>
        internal void RequestLocalSecondPlayer()
        {
            if (IsOnlinePrototype || _localRoundPlayerCount >= 2 || Oc2GameSession.LocalTwoPlayer || Chefs.Count < 2) return;
            Oc2GameSession.LocalTwoPlayer = true;
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01");
            if (hudView != null)
            {
                hudView.ShowBanner(Oc2Loc.T("2P 참가 · 다음 판부터 2인 기준 (다시 시작하면 바로)"), Oc2Palette.AccentGold, 2.4f);
                hudView.RefreshState();
            }
        }

        private Action _onlineReturnToMap;

        /// <summary>
        /// Online host: "공유 맵으로" on the result card. The online session takes
        /// both players back to the shared map (it owns the network teardown).
        /// </summary>
        public void SetOnlineReturnToMap(Action handler) => _onlineReturnToMap = handler;

        public void ReturnToWorldMap()
        {
            if (IsOnlinePrototype)
            {
                if (!IsOnlinePrototypeClient && (State == KitchenMatchState.Won || State == KitchenMatchState.Lost))
                    _onlineReturnToMap?.Invoke();
                return;
            }

            Time.timeScale = 1f;
            Oc2AudioDirector.Instance.SetPauseDucking(false);
            Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
            Oc2GameSession.SkipTitleOnWorldMapLoad = true;
            Oc2AssetUnload.MarkPendingReturnToWorldMap();
            Oc2LoadingScreen.LoadScene("WorldMapScene", Oc2Loc.T("월드맵"),
                onBegin: () =>
                {
                    Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.WorldMapBgmKey);
                    Oc2AudioDirector.Instance.ReleaseStageBgm();
                });
        }

        public void SwapActiveChef()
        {
            if (IsOnlinePrototype) return;

            SetActiveChef((ActiveChefIndex + 1) % Chefs.Count);
            Oc2AudioDirector.Instance.PlaySfx("ui_hover_01", 0.65f);
            PlayFeel(0.06f, 0f, 0f, 0f);
        }

        // ---- Kitchen feel (2026-12-16) ----
        // A light camera shake and a short pad rumble on the moments that
        // matter: a dish served, a wrong dish, an order running out, a fire
        // starting. Both are off when the player turns off 흔들림·진동 in the
        // settings (Oc2GameSession.ScreenShakeEnabled).
        public const float FireFeelCooldownSeconds = 0.6f;
        private float _lastFireFeelTime = -10f;

        /// <summary>Camera impulse (0 = none) and pad rumble (0 seconds = none), skipped when the setting is off.</summary>
        public void PlayFeel(float impulse, float rumbleLow, float rumbleHigh, float rumbleSeconds)
        {
            if (!Oc2GameSession.ScreenShakeEnabled) return;
            if (impulse > 0f && impulseSource != null) impulseSource.GenerateImpulse(impulse);
            if (rumbleSeconds > 0f) Oc2Haptics.Pulse(rumbleLow, rumbleHigh, rumbleSeconds);
        }

        /// <summary>A fire just started (station or floor). Fires that spread at once share one shake.</summary>
        public void PlayFireFeel()
        {
            if (Time.unscaledTime - _lastFireFeelTime < FireFeelCooldownSeconds) return;
            _lastFireFeelTime = Time.unscaledTime;
            PlayFeel(0.22f, 0.45f, 0.2f, 0.25f);
        }

        private void SetActiveChef(int idx)
        {
            ActiveChefIndex = Mathf.Clamp(idx, 0, Mathf.Max(0, Chefs.Count - 1));
            for (int i = 0; i < Chefs.Count; i++)
            {
                if (Chefs[i] == null) continue;
                Chefs[i].SetFocusedVisual(i == ActiveChefIndex);
            }
        }

        /// <summary>A plate or cup lost off the stage returns dirty like a served one.</summary>
        public void ScheduleVesselReturn(HeldItemKind kind)
        {
            if (kind == HeldItemKind.Plate) _plateReturnTimers.Add(3.2f);
            else if (kind == HeldItemKind.Cup) _cupReturnTimers.Add(3.2f);
        }

        public DeliveryOutcome DeliverPlate(IReadOnlyList<string> platedTokens, Vector3 worldPos)
        {
            var outcome = ServeTokens(platedTokens, worldPos);
            _plateReturnTimers.Add(3.2f);
            if (hudView != null) hudView.RefreshHudNow();
            return outcome;
        }

        /// <summary>
        /// Serves a beach vessel (step 6): a filled smoothie cup or a cooked
        /// kebab skewer. The score/feedback path is the plate path; only the
        /// return cycle differs - a cup comes back dirty like a plate, while
        /// the skewer is consumed and the stand hands out a fresh one.
        /// </summary>
        public DeliveryOutcome DeliverVessel(KitchenItemData vessel, Vector3 worldPos)
        {
            var outcome = ServeTokens(vessel.platedTokens, worldPos);
            // A cup comes back whatever the outcome, like a plate: the
            // chef's held cup is destroyed on every serve, so a rejected
            // drink used to cost the stage a cup for good (beach-12 has one).
            if (vessel.kind == HeldItemKind.Cup)
                _cupReturnTimers.Add(3.2f);
            if (hudView != null) hudView.RefreshHudNow();
            return outcome;
        }

        private DeliveryOutcome ServeTokens(IReadOnlyList<string> platedTokens, Vector3 worldPos)
        {
            int multiplierBefore = RecipeEngine.TipMultiplier;
            var outcome = RecipeEngine.DeliverPlate(platedTokens);
            if (outcome.accepted) _firstServeDone = true;
            if (ActiveRig is World3CastleRig castleRig) castleRig.OnServedAt(worldPos);
            if (outcome.accepted)
            {
                _castleEnvironment?.CelebrateDiners(worldPos);
                Oc2DinerLifeController.CelebrateAll(worldPos);
                Oc2AudioDirector.Instance.PlaySfx("deliver_success_01");
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.DeliveryBurst, worldPos + Vector3.up * 0.9f);
                PlayFeel(0.18f, 0.15f, 0.35f, 0.12f);
                if (hudView != null)
                {
                    // The combo shows on the HUD tip badge; the banner names it
                    // the moment it grows so the player sees what earned it.
                    string text = outcome.newMultiplier > multiplierBefore && outcome.newMultiplier > 1
                        ? Oc2Loc.T("+{0}점! ({1}) · 팁 ×{2}", outcome.pointsAwarded, outcome.matchedRecipeTitleKo, outcome.newMultiplier)
                        : Oc2Loc.T("+{0}점! ({1})", outcome.pointsAwarded, outcome.matchedRecipeTitleKo);
                    hudView.ShowBanner(text, Oc2Palette.StatusEmerald, 1.1f);
                }
            }
            else
            {
                Oc2AudioDirector.Instance.PlaySfx("deliver_reject_01");
                PlayFeel(0.1f, 0.35f, 0.1f, 0.15f);
                if (hudView != null)
                {
                    hudView.ShowBanner(multiplierBefore > 1
                        ? Oc2Loc.T("주문과 다른 요리입니다! 팁 ×1로 돌아갑니다")
                        : Oc2Loc.T("주문과 다른 요리입니다!"), Oc2Palette.StatusDanger, 1.0f);
                }
            }
            return outcome;
        }

        public bool IsServingStationReady(KitchenStation station)
        {
            return ActiveRig is not World3CastleRig castleRig || castleRig.IsServingStationReady(station);
        }

        private void TickPlateReturns(float dt)
        {
            for (int i = _plateReturnTimers.Count - 1; i >= 0; i--)
            {
                _plateReturnTimers[i] -= dt;
                if (_plateReturnTimers[i] <= 0f)
                {
                    _plateReturnTimers.RemoveAt(i);
                    _pendingReturnedPlates++;
                }
            }
            for (int i = _cupReturnTimers.Count - 1; i >= 0; i--)
            {
                _cupReturnTimers[i] -= dt;
                if (_cupReturnTimers[i] <= 0f)
                {
                    _cupReturnTimers.RemoveAt(i);
                    _pendingReturnedCups++;
                }
            }
            if (_pendingReturnedPlates <= 0 && _pendingReturnedCups <= 0) return;

            bool dirty = !Course.autoCleanReturnedPlates;
            for (int i = 0; i < Stations.Count && _pendingReturnedPlates > 0; i++)
            {
                if (Stations[i].Spec.kind != StationKind.PlateReturn) continue;
                if (Stations[i].AddReturnedPlate(dirty))
                {
                    _pendingReturnedPlates--;
                    Oc2AudioDirector.Instance.PlaySfx(Stations[i].PlateStackTotal > 1 ? "plate_stack_01" : "plate_return_01", 0.7f);
                }
            }
            for (int i = 0; i < Stations.Count && _pendingReturnedCups > 0; i++)
            {
                if (Stations[i].Spec.kind != StationKind.PlateReturn) continue;
                if (Stations[i].AddReturnedCup(dirty))
                {
                    _pendingReturnedCups--;
                    Oc2AudioDirector.Instance.PlaySfx("plate_return_01", 0.7f);
                }
            }
        }

        public void ForceFinishRound(bool win)
        {
            if (IsOnlinePrototypeClient) return;
            if (State == KitchenMatchState.Won || State == KitchenMatchState.Lost) return;
            RemainingSeconds = 0f;
            FinishMatch(forceWinScore: win);
        }

        private void FinishMatch(bool? forceWinScore = null)
        {
            int stars = RecipeEngine.ComputeStars(CurrentPlayerCount);
            if (forceWinScore == true && stars == 0) stars = 2;
            if (forceWinScore == false) stars = 0;

            bool won = stars > 0;
            // Online rounds count too (2026-12-16): the host records here, the
            // guest records the same score in ApplyOnlineMatchState. Each
            // player keeps it in their own save, judged on the 2P thresholds.
            // A development unlock room (host had every stage open) saves nothing.
            if (Course != null && !Oc2GameSession.SkipOnlineRecords(IsOnlinePrototype))
                Oc2GameSession.RecordStageResult(Course.stageId, stars, RecipeEngine.Score);
            // Match over: reset the hurry flag so the next match can trigger the
            // 30-second hurry switch again, and silence any cooking/fire loops.
            Oc2AudioDirector.Instance.ResetKitchenHurry();
            Oc2AudioDirector.Instance.StopAllLoops();
            Oc2AudioDirector.Instance.PlaySfx(won ? "result_success_01" : "result_failure_01");
            if (won) Oc2AudioDirector.Instance.PlaySfx("result_star_01", 0.85f);
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.DeliveryBurst, Vector3.up * 1.2f);
            SetState(won ? KitchenMatchState.Won : KitchenMatchState.Lost);
        }

        private void SetState(KitchenMatchState s)
        {
            State = s;
            StateChanged?.Invoke(s);
            if (hudView != null) hudView.RefreshState();
        }

        private void Update()
        {
            if (_releasedForTransition) return;
            _envBuilder?.TickAmbient(Time.deltaTime);
            if (IsOnlinePrototypeClient) return;

            var kb = Keyboard.current;
            if (KeyboardSettingsView.TakesInput && State == KitchenMatchState.Paused) return;
            bool pausePressed = kb != null && kb.escapeKey.wasPressedThisFrame;
            if (IsOnlinePrototype && Oc2PadInput.TryReadChef(0, out var pad))
            {
                pausePressed |= pad.pausePressed || (State == KitchenMatchState.Paused && pad.backPressed);
            }
            if (pausePressed)
            {
                if (State == KitchenMatchState.Playing) SetPaused(true);
                else if (State == KitchenMatchState.Paused) SetPaused(false);
            }

            // Gamepad (Phase A): + on any assigned pad toggles pause exactly
            // like Esc; while paused, B resumes as well (design doc 3-1).
            if (!IsOnlinePrototype && Oc2PadInput.TryReadAnyPad(out var anyPad))
            {
                if (State == KitchenMatchState.Playing && anyPad.pausePressed) SetPaused(true);
                else if (State == KitchenMatchState.Paused && (anyPad.pausePressed || anyPad.backPressed)) SetPaused(false);
            }

            if (State != KitchenMatchState.Playing) return;

            if (kb != null && !IsOnlinePrototype)
            {
                if (GameKeys.Pressed(KeyLayout.KitchenShared, GameAction.Swap)) SwapActiveChef();
                if (GameKeys.Pressed(KeyLayout.KitchenShared, GameAction.PartnerAI))
                {
                    Oc2GameSession.PartnerAiEnabled = !Oc2GameSession.PartnerAiEnabled;
                    if (hudView != null) hudView.ShowBanner(Oc2GameSession.PartnerAiEnabled ? Oc2Loc.T("파트너 AI 켜짐") : Oc2Loc.T("파트너 AI 꺼짐"), Oc2Palette.AccentGold, 1.0f);
                }
            }

            // Gamepad chef swap: X on the P1 slot's pad only, mirroring the
            // global Tab/Q keys (a P2 pad press must not swap the focus).
            if (!IsOnlinePrototype && Oc2PadInput.TryReadChef(0, out var p1Pad) && p1Pad.swapPressed) SwapActiveChef();

            float dt = Time.deltaTime;
            if (ActiveRig != null) ActiveRig.Step(dt, Chefs);
            else if (GondolaRig != null) GondolaRig.Step(dt, Chefs);
            if (State != KitchenMatchState.Playing) return;
            if (!RoundTimerHeld)
                RemainingSeconds = Mathf.Max(0f, RemainingSeconds - dt);
            int multiplierBeforeTick = RecipeEngine.TipMultiplier;
            RecipeEngine.Tick(dt, out bool spawned, out bool expired);
            TickPlateReturns(dt);
            if (spawned) Oc2AudioDirector.Instance.PlaySfx("order_new_01", 0.7f);
            if (expired)
            {
                Oc2AudioDirector.Instance.PlaySfx("order_expired_01", 0.8f);
                PlayFeel(0.08f, 0.25f, 0f, 0.18f);
                if (hudView != null)
                {
                    hudView.ShowBanner(multiplierBeforeTick > 1
                        ? Oc2Loc.T("주문 시간 초과! 팁 ×1로 돌아갑니다")
                        : Oc2Loc.T("주문 시간 초과! -{0}점", Oc2RecipeEngine.ExpiryPenaltyPoints), Oc2Palette.StatusDanger, 1.0f);
                }
            }

            if (!_hurryTriggered && RemainingSeconds <= 30f && RemainingSeconds > 0f)
            {
                _hurryTriggered = true;
                Oc2AudioDirector.Instance.PlaySfx("round_time_warning_01");
                Oc2AudioDirector.Instance.SetKitchenHurry(true);
                if (hudView != null) hudView.ShowBanner(Oc2Loc.T("서두르세요! 30초 남았습니다!"), Oc2Palette.StatusAmber, 1.4f);
            }

            if (RemainingSeconds <= 0f)
            {
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("round_time_up_01");
                FinishMatch();
            }
        }
    }
}
