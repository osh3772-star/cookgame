using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    internal sealed class Oc2OnlineKitchen : MonoBehaviour
    {
        private const string WorldMapScene = "WorldMapScene";
        private const string KitchenScene = "KitchenStageScene";
        private const string ProxyResource = "Oc2OnlineChefProxy";
        private const double MapSyncInterval = 1.0 / 25.0;
        private static string MenuHint => Oc2Loc.T("방을 만들거나 목록에서 방을 골라 참가하세요.");

        private enum Phase { Menu, Lobby, Map, LoadingKitchen, Kitchen, LoadingMinigame, Minigame }

        private NetworkManager _manager;
        private GameObject _proxyPrefab;
        private Oc2OnlineKitchenProbe _probe;
        private Oc2OnlineRoom _room;
        private Oc2OnlineMap _map;
        private Phase _phase;
        private bool _hostRole;
        private bool _working;
        private bool _leaving;
        private bool _disconnectedWhileWorking;
        private bool _autoReady;
        private bool _directKitchen;
        private string _stageId;
        private string _devStageId;
        private bool _devLaunched;
        private double _devLaunchAt;
        private Oc2OnlineDynamics _dynamics;
        private Oc2OnlineMinigame _minigame;
        private bool _devMinigame;
        private bool _devAutoReturn;
        private double _devEndedAt = -1;
        private bool _returnAfterLoad;
        // Development unlock room (2026-12-16): the host had every stage
        // unlocked (-unlockAllStages or the editor menu). Rounds in such a
        // room save nothing, on either side. The host sets it, the guest
        // reads it from DevRoomBit in the host's signals.
        private bool _devUnlockRoom;
        private const int DevRoomBit = 1 << 16;
        private bool _localReady;
        private bool _otherReady;
        private bool _guestSceneReady;
        private bool _kitchenPeerReady;
        private bool _proxiesSpawned;
        private int _localRoster;
        private int _otherRoster;
        private ulong? _guestId;
        private string _hostCode;
        private string _status = MenuHint;
        private Oc2OnlineKitchenPanel _panel;
        private Transform _panelParent;
        private IReadOnlyList<Oc2RoomListEntry> _rooms = Array.Empty<Oc2RoomListEntry>();
        private bool _roomsLoading;
        private string _roomsStatus = string.Empty;
        private int _roomsVersion;
        private bool _roomsLoadedForMenu;
        private double _nextMapSync;
        private Vector3 _truckPosition;
        private float _truckYaw;
        private float _truckSpeed;
        private bool _truckOnWater;
        private Oc2MapRiderPose _hostRider;
        private Oc2MapRiderPose _guestRider;
        private bool _hasMapSnapshot;

        internal static Oc2OnlineKitchen Instance { get; private set; }
        internal KitchenMatchDirector Director { get; private set; }
        internal bool ClientJoined => _phase == Phase.Kitchen && !_hostRole && _manager != null && _manager.IsConnectedClient;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void RegisterMenu()
        {
            Oc2OnlineFeature.MenuSessionActive = false;
            WorldMapDirector.OnlineMenuOpened += OpenMenu;
        }

        private static void OpenMenu() => EnsureInstance().RefreshPanel();

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void InstallDevelopmentEntry()
        {
            if (!Oc2OnlineFeature.LaunchEnabled) return;

            string scene = SceneManager.GetActiveScene().name;
            if (scene != WorldMapScene && scene != KitchenScene) return;
            var kitchen = EnsureInstance();
            _ = kitchen.EnterDevelopmentSessionAsync();
        }

        private static Oc2OnlineKitchen EnsureInstance()
        {
            if (Instance != null) return Instance;
            var root = new GameObject("Oc2OnlineKitchen");
            DontDestroyOnLoad(root);
            return Instance = root.AddComponent<Oc2OnlineKitchen>();
        }

        private void OnEnable() => SceneManager.sceneLoaded += ConfigureKitchen;
        private void OnDisable() => SceneManager.sceneLoaded -= ConfigureKitchen;

        private void OnDestroy()
        {
            if (_manager != null)
                _manager.OnClientDisconnectCallback -= HandleDisconnect;
            _room?.Dispose();
            if (Instance == this)
            {
                Instance = null;
                Oc2OnlineFeature.MenuSessionActive = false;
            }
        }

        private void EnsurePanel(Transform parent)
        {
            if (_panelParent == parent) return;
            _panelParent = parent;
            _panel = new Oc2OnlineKitchenPanel(parent,
                name => _ = EnterHostWithNameAsync(name),
                id => _ = EnterGuestByIdAsync(id),
                code => _ = EnterAsync(false, code),
                CopyHostCode,
                ChangeRoster, Ready, Back,
                () => _ = RefreshRoomsAsync());
        }

        private void CopyHostCode()
        {
            if (string.IsNullOrEmpty(_hostCode)) return;
            GUIUtility.systemCopyBuffer = _hostCode;
            _status = Oc2Loc.T("방 코드 {0} 복사 완료 · 친구에게 보내 주세요.", _hostCode);
        }

        private async Task EnterDevelopmentSessionAsync()
        {
            string[] args = Environment.GetCommandLineArgs();
            bool host = Array.IndexOf(args, "-oc2host") >= 0;
            int join = Array.IndexOf(args, "-oc2join");
            bool guest = join >= 0 && join + 1 < args.Length && !args[join + 1].StartsWith("-", StringComparison.Ordinal);
            if (!host && !guest) return;

            _autoReady = true;
            _directKitchen = Array.IndexOf(args, "-oc2map") < 0;
            // "-oc2mpreturn": the host presses "공유 맵으로" a few seconds after each kitchen round ends.
            _devAutoReturn = Array.IndexOf(args, "-oc2mpreturn") >= 0;
            // NB: "-oc2mpstage", not "-oc2stage" — the latter already belongs
            // to the Oc2BenchLaunch single-player benchmark runner.
            int stageArg = Array.IndexOf(args, "-oc2mpstage");
            if (stageArg >= 0 && stageArg + 1 < args.Length && !args[stageArg + 1].StartsWith("-", StringComparison.Ordinal))
                _devStageId = args[stageArg + 1];
            // "-oc2mpminigame <stage>": like -oc2mpstage, but the host launches
            // the stage's minigame from the shared map instead of cooking.
            int minigameArg = Array.IndexOf(args, "-oc2mpminigame");
            if (minigameArg >= 0 && minigameArg + 1 < args.Length && !args[minigameArg + 1].StartsWith("-", StringComparison.Ordinal))
            {
                _devStageId = args[minigameArg + 1];
                _devMinigame = true;
                _directKitchen = false;
            }
            await Awaitable.NextFrameAsync();
            await EnterAsync(host, host ? null : args[join + 1]);
        }

        private async Task EnterAsync(bool host, string joinCode)
        {
            if (!host) joinCode = Oc2NetSession.NormalizeJoinCode(joinCode);
            if (_working || _phase != Phase.Menu || (!host && string.IsNullOrWhiteSpace(joinCode))) return;

            await ConnectAndSetupAsync(host, async () =>
            {
                if (host)
                {
                    _hostCode = await Oc2NetSession.CreateHostAsync(2);
                    return !string.IsNullOrEmpty(_hostCode) && _manager.IsHost;
                }
                return await Oc2NetSession.JoinAsync(joinCode) && _manager.IsConnectedClient;
            }, host ? Oc2Loc.T("방을 만들지 못했습니다. 다시 시도해 주세요.")
                : Oc2Loc.T("참가하지 못했습니다. 방 코드와 연결을 확인해 주세요."));
        }

        private async Task EnterHostWithNameAsync(string roomName)
        {
            if (_working || _phase != Phase.Menu) return;

            await ConnectAndSetupAsync(true, async () =>
            {
                _hostCode = await Oc2NetSession.CreateHostAsync(roomName, 2);
                return !string.IsNullOrEmpty(_hostCode) && _manager.IsHost;
            }, Oc2Loc.T("방을 만들지 못했습니다. 다시 시도해 주세요."));
        }

        private async Task EnterGuestByIdAsync(string sessionId)
        {
            if (_working || _phase != Phase.Menu || string.IsNullOrWhiteSpace(sessionId)) return;

            await ConnectAndSetupAsync(false,
                async () => await Oc2NetSession.JoinByIdAsync(sessionId) && _manager.IsConnectedClient,
                Oc2Loc.T("참가하지 못했습니다. 방이 가득 찼거나 사라졌을 수 있습니다."));
        }

        private async Task ConnectAndSetupAsync(bool host, Func<Task<bool>> connect, string failureMessage)
        {
            Application.runInBackground = true;
            _working = true;
            _phase = Phase.Lobby;
            _hostRole = host;
            _localRoster = host ? 0 : 1;
            _otherRoster = host ? 1 : 0;
            SetDevUnlockRoom(false);
            if (host) UpdateHostDevUnlockRoom();
            _status = host ? Oc2Loc.T("방을 만드는 중…") : Oc2Loc.T("방에 참가하는 중…");
            _probe = Oc2OnlineKitchenProbe.TryCreate(host);
            Oc2OnlineFeature.MenuSessionActive = true;

            try
            {
                if (SceneManager.GetActiveScene().name != WorldMapScene)
                {
                    await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(WorldMapScene));
                    await Awaitable.NextFrameAsync();
                }

                WorldMapDirector.Instance.EnterOnlineMenuState();
                if (!EnsureManager()) throw new InvalidOperationException("The kitchen network prefab is unavailable.");

                await PlayerAuthentication.SignedIn;
                if (!await connect())
                    throw new InvalidOperationException(host
                        ? "Relay could not create the session."
                        : "Relay could not join the session.");

                if (_disconnectedWhileWorking)
                    throw new InvalidOperationException("The guest lost its connection during setup.");

                _room = new Oc2OnlineRoom(_manager, this);
                _room.DynamicsHandler = reader => _dynamics?.ReceiveDynamics(reader);
                _room.MatchHudHandler = reader => _dynamics?.ReceiveMatchHud(reader);
                _room.FloorItemsHandler = reader => _dynamics?.ReceiveFloorItems(reader);
                _room.StationProgressHandler = reader => _dynamics?.ReceiveStationProgress(reader);
                _working = false;
                if (host) _probe?.WriteJoinCode(_hostCode);
                else _room.SendSignal(NetworkManager.ServerClientId, Oc2RoomSignal.GuestHello);
                RefreshLobbyStatus();
                if (_autoReady) Ready();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] {ex.Message}");
                await ReturnToMenuAsync(failureMessage);
            }
        }

        private async Task RefreshRoomsAsync()
        {
            if (_phase != Phase.Menu || _roomsLoading) return;

            _roomsLoading = true;
            try
            {
                _rooms = await Oc2NetSession.QueryRoomsAsync();
                _roomsStatus = Oc2Loc.T("방 {0}개 · 새로고침됨", _rooms.Count);
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] RefreshRooms failed: {ex.GetType().Name}: {ex.Message}");
                _rooms = Array.Empty<Oc2RoomListEntry>();
                _roomsStatus = Oc2Loc.T("방 목록을 불러오지 못했습니다.");
            }
            finally
            {
                _roomsLoading = false;
                _roomsVersion++;
            }
        }

        private bool EnsureManager()
        {
            if (_manager != null) return _proxyPrefab != null;

            _proxyPrefab = Resources.Load<GameObject>(ProxyResource);
            if (_proxyPrefab == null ||
                !_proxyPrefab.TryGetComponent(out NetworkObject identity) || identity.PrefabIdHash == 0)
                return false;

            _manager = Oc2NetBootstrap.EnsureNetworkManager();
            if (_manager == null) return false;

            // Both players finish loading the kitchen before the host spawns the chef proxies.
            _manager.NetworkConfig.EnableSceneManagement = false;
            _manager.AddNetworkPrefab(_proxyPrefab);
            _manager.OnClientDisconnectCallback += HandleDisconnect;
            return true;
        }

        private void ChangeRoster(int delta)
        {
            if (_phase != Phase.Lobby || _working || _localReady) return;
            int count = Oc2GameSession.ChefRosterNamesKo.Length;
            _localRoster = (_localRoster + delta + count) % count;
        }

        private void Ready()
        {
            if (_phase != Phase.Lobby || _working || _localReady || _room == null) return;

            _localReady = true;
            RefreshLobbyStatus();
            if (_hostRole)
            {
                UpdateHostDevUnlockRoom();
                if (_guestId.HasValue) _room.SendSignal(_guestId.Value, Oc2RoomSignal.HostReady, DevFlag());
                TryOpenMap();
            }
            else _room.SendSignal(NetworkManager.ServerClientId, Oc2RoomSignal.GuestReady, _localRoster);
        }

        private void RefreshLobbyStatus()
        {
            // While the host waits alone, the room code is the one thing the
            // friend needs, so it leads the status text as well as the copy row.
            bool waitingForGuest = _hostRole && !_guestId.HasValue && !string.IsNullOrEmpty(_hostCode);
            if (_localReady)
                _status = waitingForGuest ? Oc2Loc.T("방 코드 {0} · 친구를 기다리는 중", _hostCode)
                    : _hostRole && !_guestId.HasValue ? Oc2Loc.T("친구가 참가하면 함께 출발합니다.") : Oc2Loc.T("다른 셰프가 준비하기를 기다리는 중");
            else if (waitingForGuest)
                _status = Oc2Loc.T("방 코드 {0} · 친구에게 알려 주세요.", _hostCode);
            else
                _status = _otherReady ? Oc2Loc.T("친구가 준비했습니다.") : Oc2Loc.T("캐릭터를 고른 뒤 준비를 눌러 주세요.");
            _status = WithDevTag(_status);
        }

        /// <summary>
        /// Host only: the room becomes a development unlock room when the host
        /// has every stage unlocked, and stays one for the rest of the room
        /// (turning the flag on later still marks it, so stars earned with an
        /// open map are never saved).
        /// </summary>
        private void UpdateHostDevUnlockRoom()
        {
            if (_hostRole && Oc2GameSession.PlaytestUnlockAllStages) SetDevUnlockRoom(true);
        }

        private void SetDevUnlockRoom(bool on)
        {
            _devUnlockRoom = on;
            Oc2GameSession.OnlineDevUnlockRoom = on;
        }

        private string WithDevTag(string status) =>
            _devUnlockRoom ? Oc2Loc.T("개발 해금 방 · 기록 안 남음") + "\n" + status : status;

        internal void OnGuestSignal(ulong sender, Oc2RoomSignal signal, int value)
        {
            if (_guestId.HasValue && _guestId.Value != sender) return;

            switch (signal)
            {
                case Oc2RoomSignal.GuestHello when _phase == Phase.Lobby:
                    _guestId = sender;
                    UpdateHostDevUnlockRoom();
                    if (_localReady) _room.SendSignal(sender, Oc2RoomSignal.HostReady, DevFlag());
                    RefreshLobbyStatus();
                    break;
                case Oc2RoomSignal.GuestReady when _phase == Phase.Lobby && !_otherReady &&
                    (uint)value < (uint)Oc2GameSession.ChefRosterNamesKo.Length:
                    _guestId = sender;
                    _otherRoster = value;
                    _otherReady = true;
                    RefreshLobbyStatus();
                    TryOpenMap();
                    break;
                case Oc2RoomSignal.KitchenReady when _guestId == sender &&
                    (_phase == Phase.LoadingKitchen || _phase == Phase.Kitchen):
                    _guestSceneReady = true;
                    TrySpawnChefs();
                    break;
                case Oc2RoomSignal.MinigameReady when _guestId == sender &&
                    (_phase == Phase.LoadingMinigame || _phase == Phase.Minigame):
                    _minigame?.MarkPeerReady();
                    break;
                case Oc2RoomSignal.SetRiding when _guestId == sender && _phase == Phase.Map && (uint)value <= 1:
                    _map.SetRiding(1, value == 1);
                    break;
            }
        }

        private int PackRoster() => _localRoster | (_otherRoster << 8) | DevFlag();

        // Normal rooms send exactly what older builds expect (no extra bit).
        private int DevFlag() => _hostRole && _devUnlockRoom ? DevRoomBit : 0;

        internal void OnHostSignal(Oc2RoomSignal signal, int value, string stageId = null)
        {
            if (signal == Oc2RoomSignal.HostReady && _phase == Phase.Lobby)
            {
                _otherReady = true;
                if ((value & DevRoomBit) != 0) SetDevUnlockRoom(true);
                RefreshLobbyStatus();
                return;
            }

            bool devRoom = value >= 0 && (value & DevRoomBit) != 0;
            if (devRoom) value &= ~DevRoomBit;
            if (!_localReady || value < 0 || value > ushort.MaxValue) return;
            int host = value & byte.MaxValue;
            int guest = value >> 8;
            if (host >= Oc2GameSession.ChefRosterNamesKo.Length || guest != _localRoster) return;
            // Every roster signal carries the room's development flag, so the
            // guest knows before a kitchen or minigame loads whether to save.
            SetDevUnlockRoom(devRoom);

            switch (signal)
            {
                case Oc2RoomSignal.OpenMap when _phase == Phase.Lobby:
                    _otherRoster = host;
                    OpenMap();
                    break;
                case Oc2RoomSignal.LoadKitchen when _phase == Phase.Lobby || _phase == Phase.Map:
                    _otherRoster = host;
                    // The stage the host selected travels with the signal;
                    // without it (development entry) the prototype fallback
                    // in KitchenMatchDirector.OnlineStageId applies.
                    _stageId = string.IsNullOrEmpty(stageId) ? null : stageId;
                    _ = LoadKitchenAsync();
                    break;
                case Oc2RoomSignal.LoadMinigame when _phase == Phase.Map:
                    _otherRoster = host;
                    _stageId = string.IsNullOrEmpty(stageId) ? null : stageId;
                    _ = LoadMinigameAsync();
                    break;
                case Oc2RoomSignal.ReturnToMap when _phase == Phase.Kitchen:
                    _ = ReturnToMapAsync();
                    break;
                case Oc2RoomSignal.ReturnToMap when _phase == Phase.Minigame || _phase == Phase.LoadingMinigame:
                    // The host gave up waiting while this guest was still loading:
                    // finish the load, then follow it back to the map.
                    if (_working) _returnAfterLoad = true;
                    else _ = ReturnToMapAsync();
                    break;
            }
        }

        private void TryOpenMap()
        {
            if (!_localReady || !_otherReady || !_guestId.HasValue) return;
            UpdateHostDevUnlockRoom();
            if (_directKitchen)
            {
                StartKitchen(_devStageId);
                return;
            }

            OpenMap();
            _room.SendSignal(_guestId.Value, Oc2RoomSignal.OpenMap, PackRoster());
        }

        private void OpenMap()
        {
            var world = WorldMapDirector.Instance;
            // After a minigame the map reopens at the stage that was played.
            world.EnterOnlineMap(_stageId ?? KitchenMatchDirector.OnlinePrototypeStage,
                _hostRole ? StartKitchen : null, _hostRole ? StartMinigame : null);
            _map = new Oc2OnlineMap(world, _hostRole,
                _hostRole ? _localRoster : _otherRoster, _hostRole ? _otherRoster : _localRoster);
            _phase = Phase.Map;
            _nextMapSync = 0;
            _hasMapSnapshot = false;
            if (_hostRole && _devStageId != null)
            {
                // Development entry: drive to the requested beacon; Update()
                // launches it once the guest is in the map too.
                world.JumpToStage(_devStageId);
                // A dev minigame launches once: coming back from it must leave
                // both players on the map (that return is what the run checks).
                if (!_devMinigame || !_devLaunched)
                {
                    _devLaunched = false;
                    _devLaunchAt = Time.unscaledTimeAsDouble + 2.5;
                }
            }
        }

        /// <summary>
        /// World-map launch callback (host only): the stage id comes from the
        /// beacon the truck is at — the same selection flow as single-player —
        /// and is relayed to the guest inside the LoadKitchen signal so both
        /// sides load the identical course from the shared registry.
        /// </summary>
        private void StartKitchen(string stageId)
        {
            if (!_hostRole || !_guestId.HasValue || _working) return;
            UpdateHostDevUnlockRoom();
            _stageId = string.IsNullOrEmpty(stageId) ? null : stageId;
            if (!string.IsNullOrEmpty(_stageId)) _ = Oc2NetSession.SetStageAsync(_stageId);
            _ = LoadKitchenAsync();
            if (_phase == Phase.LoadingKitchen)
                _room.SendSignal(_guestId.Value, Oc2RoomSignal.LoadKitchen, PackRoster(), _stageId);
        }

        private async Task LoadKitchenAsync()
        {
            _phase = Phase.LoadingKitchen;
            _working = true;
            _status = Oc2Loc.T("주방을 불러오는 중…");
            if (_map?.Truck != null) _map.Truck.ControlEnabled = false;

            try
            {
                await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(KitchenScene));
                await Awaitable.NextFrameAsync();
                if (_disconnectedWhileWorking || Director == null || Director.Chefs.Count != 2)
                    throw new InvalidOperationException("The online kitchen did not finish loading with two players.");

                _map = null;
                _phase = Phase.Kitchen;
                _working = false;
                _dynamics = new Oc2OnlineDynamics(Director, _room,
                    _guestId.GetValueOrDefault(NetworkManager.ServerClientId), _hostRole);
                _status = Oc2Loc.T("두 셰프가 주방에 들어오는 중…");
                if (_hostRole)
                {
                    if (_probe != null) Director.SetOnlineHostInputSource(ReadLocalInput);
                    Director.SetOnlineReturnToMap(HostReturnToMapFromKitchen);
                    TrySpawnChefs();
                    if (_peerReadyPending && _guestId.HasValue)
                    {
                        _peerReadyPending = false;
                        OnPeerReady(_guestId.Value);
                    }
                }
                else
                {
                    Director.SetOnlinePeerConnected(true);
                    _room.SendSignal(NetworkManager.ServerClientId, Oc2RoomSignal.KitchenReady);
                    _status = StageStatus();
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] {ex.Message}");
                await ReturnToMenuAsync(Oc2Loc.T("주방에 들어가지 못했습니다."));
            }
        }

        // ------------------------------------------------------------------
        // Minigame arena (design v3 6-6): host picks it on the shared map,
        // both load MinigameArenaScene, guest reports ready, host simulates.
        // ------------------------------------------------------------------

        private void StartMinigame(string stageId)
        {
            if (!_hostRole || !_guestId.HasValue || _working || _phase != Phase.Map) return;
            UpdateHostDevUnlockRoom();
            _stageId = string.IsNullOrEmpty(stageId) ? null : stageId;
            if (!string.IsNullOrEmpty(_stageId)) _ = Oc2NetSession.SetStageAsync(_stageId);
            _room.SendSignal(_guestId.Value, Oc2RoomSignal.LoadMinigame, PackRoster(), _stageId);
            _ = LoadMinigameAsync();
        }

        private async Task LoadMinigameAsync()
        {
            _phase = Phase.LoadingMinigame;
            _working = true;
            _status = Oc2Loc.T("미니게임 아레나로 이동 중…");
            if (_map != null && _map.Truck != null) _map.Truck.ControlEnabled = false;

            try
            {
                _minigame?.Dispose();
                ulong peer = _hostRole ? _guestId.GetValueOrDefault(NetworkManager.ServerClientId) : NetworkManager.ServerClientId;
                _minigame = new Oc2OnlineMinigame(_manager, _room, this, _hostRole, peer,
                    _hostRole ? _localRoster : _otherRoster, _hostRole ? _otherRoster : _localRoster);
                Oc2GameSession.SelectedStageId = string.IsNullOrEmpty(_stageId) ? "xmas-01" : _stageId;
                Oc2GameSession.SelectedStageTitleOverride = null;
                Minigame.MinigameDirector.PendingLink = _minigame;
                await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(Minigame.MinigameDirector.SceneName));
                await Awaitable.NextFrameAsync();
                if (_disconnectedWhileWorking || Minigame.MinigameDirector.Instance == null)
                    throw new InvalidOperationException("The minigame arena did not finish loading.");

                _map = null;
                _phase = Phase.Minigame;
                _working = false;
                _status = Oc2Loc.T("온라인 1대1 미니게임");
                if (_returnAfterLoad)
                {
                    _returnAfterLoad = false;
                    _ = ReturnToMapAsync();
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] {ex.Message}");
                await ReturnToMenuAsync(Oc2Loc.T("미니게임에 들어가지 못했습니다."));
            }
        }

        /// <summary>Host pressed "공유 맵으로" on the result screen.</summary>
        internal void HostReturnToMapFromMinigame()
        {
            if (!_hostRole || _working || _phase != Phase.Minigame) return;
            if (!_guestId.HasValue)
            {
                Back();
                return;
            }
            _room.SendSignal(_guestId.Value, Oc2RoomSignal.ReturnToMap, PackRoster());
            _ = ReturnToMapAsync();
        }

        /// <summary>
        /// Host pressed "공유 맵으로" on the kitchen result card: the chef proxies are
        /// despawned first (so the guest never destroys spawned objects itself), then
        /// both players reopen the shared map at the stage they just played.
        /// </summary>
        internal void HostReturnToMapFromKitchen()
        {
            if (!_hostRole || _working || _phase != Phase.Kitchen) return;
            if (!_guestId.HasValue)
            {
                Back();
                return;
            }
            foreach (var proxy in FindObjectsByType<Oc2ChefNetProxy>(FindObjectsSortMode.None))
                if (proxy != null && proxy.IsSpawned) proxy.NetworkObject.Despawn(true);
            _room.SendSignal(_guestId.Value, Oc2RoomSignal.ReturnToMap, PackRoster());
            _ = ReturnToMapAsync();
        }

        /// <summary>"방 나가기" inside the arena: leaving the room is a forfeit for the other side.</summary>
        internal void LeaveFromMinigame() => Back();

        private async Task ReturnToMapAsync()
        {
            if (_working || (_phase != Phase.Minigame && _phase != Phase.LoadingMinigame && _phase != Phase.Kitchen)) return;
            _working = true;
            _status = Oc2Loc.T("공유 맵으로 돌아가는 중…");
            try
            {
                if (_phase == Phase.Kitchen)
                {
                    // Leave the kitchen cleanly; a later stage spawns fresh proxies and dynamics.
                    Time.timeScale = 1f;
                    Oc2AudioDirector.Instance.SetPauseDucking(false);
                    Oc2AssetUnload.MarkPendingReturnToWorldMap();
                    _dynamics = null;
                    Director = null;
                    _guestSceneReady = _kitchenPeerReady = _proxiesSpawned = false;
                    _peerReadyPending = false;
                }
                Minigame.MinigameDirector.Instance?.ReleaseForSceneTransition(WorldMapScene);
                _minigame?.Dispose();
                _minigame = null;
                Oc2GameSession.SkipTitleOnWorldMapLoad = true;
                await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(WorldMapScene));
                await Awaitable.NextFrameAsync();
                if (_disconnectedWhileWorking || WorldMapDirector.Instance == null)
                    throw new InvalidOperationException("The shared map did not reopen.");
                _working = false;
                OpenMap();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] {ex.Message}");
                _working = false;
                await ReturnToMenuAsync(Oc2Loc.T("공유 맵으로 돌아가지 못했습니다."));
            }
        }

        private void ConfigureKitchen(Scene scene, LoadSceneMode mode)
        {
            if (_phase != Phase.LoadingKitchen || scene.name != KitchenScene) return;

            Director = FindFirstObjectByType<KitchenMatchDirector>();
            if (Director != null)
                Director.ConfigureOnlinePrototype(_hostRole,
                    _hostRole ? _localRoster : _otherRoster, _hostRole ? _otherRoster : _localRoster,
                    _stageId);
        }

        private void TrySpawnChefs()
        {
            if (_phase != Phase.Kitchen || !_guestSceneReady || _proxiesSpawned || !_guestId.HasValue) return;

            SpawnChefProxy(0, NetworkManager.ServerClientId);
            SpawnChefProxy(1, _guestId.Value);
            _proxiesSpawned = true;
        }

        private void SpawnChefProxy(int index, ulong owner)
        {
            var instance = Instantiate(_proxyPrefab);
            var proxy = instance.GetComponent<Oc2ChefNetProxy>();
            if (proxy == null)
            {
                UnityEngine.Object.Destroy(instance);
                throw new InvalidOperationException("Chef proxy prefab is missing its Oc2ChefNetProxy component.");
            }
            proxy.Assign(Director, index);
            proxy.NetworkObject.SpawnWithOwnership(owner);
        }

        private bool _peerReadyPending;

        internal void OnPeerReady(ulong clientId)
        {
            if (!_hostRole || _kitchenPeerReady || _guestId != clientId) return;
            if (Director == null)
            {
                // Only a guest that is still loading into this kitchen may be
                // remembered: a late signal from a kitchen being torn down
                // would otherwise start the next round before the guest is in.
                if (_phase != Phase.LoadingKitchen) return;
                // The guest signalled ready before the host kitchen exists:
                // remember it and drain it once the kitchen finishes loading,
                // or the run never starts.
                _peerReadyPending = true;
                return;
            }

            _kitchenPeerReady = true;
            Director.SetOnlinePeerConnected(true);
            Director.StartRunImmediately();
            _status = StageStatus();
        }

        private string StageStatus() =>
            Director != null && Director.Course != null
                ? (_devUnlockRoom ? Oc2Loc.T("개발 해금 방 · {0}", Director.Course.titleKo) : Oc2Loc.T("온라인 2인 · {0}", Director.Course.titleKo))
                : Oc2Loc.T("온라인 2인");

        internal ChefPadState ReadLocalInput() =>
            _probe?.ReadInput() ?? ChefController.ReadLocalOnlineInput();

        private void Update()
        {
            _probe?.Tick(Director, _hostRole ? _kitchenPeerReady : ClientJoined, _status);
            if (_phase == Phase.Map && !_working) UpdateMap();
            if (_phase == Phase.Kitchen) _dynamics?.Tick();
            if (_devAutoReturn && _hostRole && _phase == Phase.Kitchen && !_working && Director != null)
            {
                bool ended = Director.State == KitchenMatchState.Won || Director.State == KitchenMatchState.Lost;
                if (!ended) _devEndedAt = -1;
                else if (_devEndedAt < 0) _devEndedAt = Time.unscaledTimeAsDouble;
                else if (Time.unscaledTimeAsDouble - _devEndedAt > 4.0)
                {
                    _devEndedAt = -1;
                    Director.ReturnToWorldMap();   // same path as the result card's button
                }
            }
            // Development entry: once both players are in the map, launch
            // the -oc2mpstage beacon automatically.
            if (_phase == Phase.Map && _hostRole && !_devLaunched && _devStageId != null && _guestId.HasValue
                && Time.unscaledTimeAsDouble >= _devLaunchAt)
            {
                _devLaunched = true;
                if (_devMinigame) WorldMapDirector.Instance?.TryLaunchMinigame(_devStageId);
                else WorldMapDirector.Instance?.TryLaunchStage(_devStageId);
            }
            if (RefreshPanel()) _panel.HandleInput();
        }

        private void LateUpdate()
        {
            _dynamics?.ApplyLive();
        }

        private bool RefreshPanel()
        {
            var world = WorldMapDirector.Instance;
            bool menuVisible = world != null && world.State == WorldMapGameState.OnlineMenu;
            bool inGame = _phase == Phase.Map || _phase == Phase.LoadingKitchen || _phase == Phase.Kitchen;
            if (menuVisible || inGame)
            {
                if (world != null && world.hudView != null) EnsurePanel(world.hudView.transform);
                else if (Director != null && Director.hudView != null) EnsurePanel(Director.hudView.transform);
            }

            if (_panelParent == null) return false;
            bool choosingChef = _phase == Phase.Lobby && _room != null && !_working;
            RenderTexture preview = menuVisible ? world.hudView?.ShowOnlineChefPreview(choosingChef ? _localRoster : null) : null;
            if (!menuVisible) _roomsLoadedForMenu = false;
            else if (!_roomsLoadedForMenu)
            {
                _roomsLoadedForMenu = true;
                _ = RefreshRoomsAsync();
            }
            _panel.Refresh(menuVisible, inGame, _phase == Phase.Map, choosingChef, _working, _localReady, _status,
                _phase == Phase.Lobby && !_guestId.HasValue ? _hostCode : null, _localRoster, preview,
                _rooms, _roomsLoading, _roomsStatus, _roomsVersion);
            return menuVisible;
        }

        private void UpdateMap()
        {
            var keyboard = Keyboard.current;
            Oc2PadInput.TryReadAnyPad(out var pad);
            if (pad.pausePressed || (keyboard != null && keyboard.escapeKey.wasPressedThisFrame))
            {
                Back();
                return;
            }
            if (GameKeys.Pressed(KeyLayout.Map, GameAction.Ride) || pad.swapPressed)
            {
                if (_hostRole) _map.ToggleRide(0);
                else _room.SendSignal(NetworkManager.ServerClientId, Oc2RoomSignal.SetRiding, _map.LocalRiding ? 0 : 1);
            }

            Vector2 move = WorldMapTruckController.ReadPlayerMoveInput(out bool boost);
            bool send = Time.unscaledTimeAsDouble >= _nextMapSync;
            if (send) _nextMapSync = Time.unscaledTimeAsDouble + MapSyncInterval;
            if (_hostRole)
            {
                _map.StepHost(Time.deltaTime, move, boost);
                if (send && _guestId.HasValue) _room.SendPose(_guestId.Value, _map);
            }
            else
            {
                if (send) _room.SendMove(move, boost);
                if (_hasMapSnapshot)
                {
                    float blend = 1f - Mathf.Exp(-22f * Time.unscaledDeltaTime);
                    _map.ApplyReplica(_truckPosition, _truckYaw, _truckSpeed, _truckOnWater, _hostRider, _guestRider, blend);
                }
            }

            _map.AnimateRiders(Time.unscaledDeltaTime);
            _status = WithDevTag(MapPrompt());
        }

        private string MapPrompt()
        {
            bool pad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            string interact = pad ? "X" : GameKeys.Label(KeyLayout.Map, GameAction.Ride);
            string hint = _map.LocalRiding
                ? (_map.CanExit ? Oc2Loc.T("탑승 중  ·  {0} 내리기", interact) : Oc2Loc.T("탑승 중  ·  육지에 정차하면 내릴 수 있습니다"))
                : (_map.CanBoard ? Oc2Loc.T("도보  ·  {0} 타기", interact) : Oc2Loc.T("도보  ·  정차한 키친카에 다가가면 탈 수 있습니다"));
            if (!_hostRole) return hint;
            var beacon = WorldMapDirector.Instance != null ? WorldMapDirector.Instance.NearestBeacon : null;
            string startKey = pad ? "A" : GameKeys.Label(KeyLayout.Map, GameAction.Start);
            if (beacon == null)
                return hint + Oc2Loc.T("\n스테이지 근처에서 시작할 수 있습니다");
            if (beacon.IsMinigame)
            {
                string mgName = beacon.MinigameSpec != null ? beacon.MinigameSpec.TitleKo : beacon.Label;
                return hint + Oc2Loc.T("\n{0} · 미니게임 · {1} 시작", mgName, startKey);
            }
            return hint + Oc2Loc.T("\n{0} · {1} 요리 시작", beacon.Label, startKey);
        }

        internal void OnGuestMove(ulong sender, Vector2 move, bool boost)
        {
            if (_phase == Phase.Map && _guestId == sender)
                _map.ReceiveGuestMove(move, boost);
        }

        internal void OnSharedTruckPose(Vector3 position, float yaw, float speed, bool onWater,
            Oc2MapRiderPose host, Oc2MapRiderPose guest)
        {
            if (_phase != Phase.Map) return;
            _truckPosition = position;
            _truckYaw = yaw;
            _truckSpeed = speed;
            _truckOnWater = onWater;
            _hostRider = host;
            _guestRider = guest;
            _hasMapSnapshot = true;
        }

        private void Back()
        {
            if (_working) return;
            if (_phase == Phase.Menu)
            {
                _status = MenuHint;
                WorldMapDirector.Instance?.EnterMainMenuState();
            }
            else
                _ = ReturnToMenuAsync(Oc2Loc.T("방에서 나왔습니다."));
        }

        private void HandleDisconnect(ulong clientId)
        {
            if (_phase == Phase.Menu || _leaving || (_hostRole && _guestId != clientId)) return;

            // Guest dropped mid-minigame: the host stays in the arena, the
            // match ends as a forfeit win, and the host leaves from the result.
            if (_hostRole && (_phase == Phase.Minigame || _phase == Phase.LoadingMinigame) && _minigame != null)
            {
                _minigame.MarkPeerLeft();
                _guestId = null;
                return;
            }

            if (_working) _disconnectedWhileWorking = true;
            else if (_hostRole && _phase == Phase.Lobby)
            {
                _guestId = null;
                _otherReady = false;
                RefreshLobbyStatus();
            }
            else _ = ReturnToMenuAsync(Oc2Loc.T("친구와 연결이 끊겼습니다."));
        }

        private async Task ReturnToMenuAsync(string message)
        {
            if (_leaving) return;
            _working = _leaving = true;
            bool reloadMap = _map != null || SceneManager.GetActiveScene().name != WorldMapScene;
            if (_map != null && _map.Truck != null) _map.Truck.ControlEnabled = false;
            _phase = Phase.Menu;
            _hostCode = null;
            _status = message;
            Director?.SetOnlinePeerConnected(false);
            try
            {
                _probe?.Tick(Director, false, _status, force: true);
                _probe = null;
                Minigame.MinigameDirector.Instance?.ReleaseForSceneTransition(WorldMapScene);
                _minigame?.Dispose();
                _minigame = null;
                _room?.Dispose();
                _room = null;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] Return-to-menu cleanup failed: {ex.GetType().Name}: {ex.Message}");
            }

            try
            {
                await Oc2NetSession.LeaveAsync();
                if (_manager != null && _manager.IsListening)
                    _manager.Shutdown();

                while (_manager != null && _manager.ShutdownInProgress)
                    await Awaitable.NextFrameAsync();

                if (reloadMap)
                {
                    await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(WorldMapScene));
                    await Awaitable.NextFrameAsync();
                }
                WorldMapDirector.Instance?.EnterOnlineMenuState();
            }
            finally
            {
                Director = null;
                _map = null;
                _dynamics = null;
                _stageId = null;
                _devLaunched = false;
                _guestId = null;
                _localReady = _otherReady = false;
                _guestSceneReady = _kitchenPeerReady = _proxiesSpawned = false;
                _peerReadyPending = false;
                _disconnectedWhileWorking = false;
                _autoReady = _directKitchen = false;
                _devMinigame = false;
                _returnAfterLoad = false;
                SetDevUnlockRoom(false);
                _working = _leaving = false;
                Oc2OnlineFeature.MenuSessionActive = false;
            }
        }
    }
}
