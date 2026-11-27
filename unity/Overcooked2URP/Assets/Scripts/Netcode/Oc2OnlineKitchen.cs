using System;
using System.Threading.Tasks;
using Unity.Netcode;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    internal sealed class Oc2OnlineKitchen : MonoBehaviour
    {
        private const string WorldMapScene = "WorldMapScene";
        private const string KitchenScene = "KitchenStageScene";
        private const string ProxyResource = "Oc2OnlineChefProxy";

        private NetworkManager _manager;
        private GameObject _proxyPrefab;
        private Oc2OnlineKitchenProbe _probe;
        private bool _hostRole;
        private bool _roleSelected;
        private bool _working;
        private bool _peerReady;
        private ulong? _guestId;
        private string _hostCode;
        private string _status = "Host a kitchen or enter a join code.";
        private Oc2OnlineKitchenPanel _panel;
        private string _displayedStatus;
        private string _displayedCode;
        private bool _displayedRoleSelected;
        private bool _displayedWorking;
        private bool _displayedConnected;

        internal static Oc2OnlineKitchen Instance { get; private set; }
        internal KitchenMatchDirector Director { get; private set; }
        internal bool ClientJoined { get; private set; }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void Install()
        {
            if (!Oc2OnlineFeature.Enabled || Instance != null) return;

            // Other development players such as the dedicated Relay smoke scene
            // own their own lifecycle.
            string scene = SceneManager.GetActiveScene().name;
            if (scene != WorldMapScene && scene != KitchenScene) return;

            var root = new GameObject("Oc2OnlineKitchen");
            DontDestroyOnLoad(root);
            Instance = root.AddComponent<Oc2OnlineKitchen>();
        }

        private void OnEnable() => SceneManager.sceneLoaded += ConfigureKitchen;
        private void OnDisable() => SceneManager.sceneLoaded -= ConfigureKitchen;

        private void OnDestroy()
        {
            if (_manager != null)
                _manager.OnClientDisconnectCallback -= HandleDisconnect;
            if (Instance == this)
                Instance = null;
        }

        private void Start()
        {
            Application.runInBackground = true;
            _panel = new Oc2OnlineKitchenPanel(transform,
                () => _ = EnterAsync(true, null),
                code => _ = EnterAsync(false, code),
                () => GUIUtility.systemCopyBuffer = _hostCode ?? string.Empty,
                () => _ = ReturnToMenuAsync("Left the online kitchen."));
            string[] args = Environment.GetCommandLineArgs();
            if (Array.IndexOf(args, "-oc2host") >= 0)
            {
                _ = EnterAsync(true, null);
                return;
            }

            int joinIndex = Array.IndexOf(args, "-oc2join");
            if (joinIndex >= 0 && joinIndex + 1 < args.Length && !args[joinIndex + 1].StartsWith("-"))
                _ = EnterAsync(false, args[joinIndex + 1]);
        }

        private async Task EnterAsync(bool host, string joinCode)
        {
            if (_working || _roleSelected || (!host && string.IsNullOrWhiteSpace(joinCode))) return;

            _working = true;
            _roleSelected = true;
            _hostRole = host;
            _hostCode = null;
            _status = "Opening the kitchen…";
            _probe = Oc2OnlineKitchenProbe.TryCreate(host);

            try
            {
                if (!EnsureManager())
                    throw new InvalidOperationException("The two-player kitchen network prefab is unavailable.");

                await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(KitchenScene));
                await Awaitable.NextFrameAsync();
                if (Director == null || Director.Chefs.Count != 2)
                    throw new InvalidOperationException("The online kitchen requires two chef slots.");

                // Wait for the game's automatic sign-in before the session
                // bootstrap tries to use or retry that authentication.
                await PlayerAuthentication.SignedIn;
                if (host)
                {
                    if (_probe != null)
                        Director.SetOnlineHostInputSource(ReadLocalInput);

                    _status = "Creating the Relay session…";
                    _hostCode = await Oc2NetSession.CreateHostAsync(2);
                    if (string.IsNullOrEmpty(_hostCode) || !_manager.IsHost)
                        throw new InvalidOperationException("The Relay session could not be created.");

                    _probe?.WriteJoinCode(_hostCode);
                    _status = "Waiting for the second chef.";
                }
                else
                {
                    _status = "Joining the Relay session…";
                    if (!await Oc2NetSession.JoinAsync(joinCode) || !_manager.IsConnectedClient)
                        throw new InvalidOperationException("Could not join this kitchen. Check the code and try again.");

                    ClientJoined = true;
                    Director.SetOnlinePeerConnected(true);
                    _status = "Chef 2 connected.";
                }
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2OnlineKitchen] {ex.Message}");
                await ReturnToMenuAsync(ex.Message);
            }
            finally
            {
                _working = false;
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

            // Both players load the same fixed scene before starting the session.
            // NGO only spawns the registered chef proxies in this proof of concept.
            _manager.NetworkConfig.EnableSceneManagement = false;
            _manager.AddNetworkPrefab(_proxyPrefab);
            _manager.OnClientDisconnectCallback += HandleDisconnect;
            return true;
        }

        private void ConfigureKitchen(Scene scene, LoadSceneMode mode)
        {
            if (!_roleSelected || scene.name != KitchenScene) return;

            Director = FindFirstObjectByType<KitchenMatchDirector>();
            if (Director != null)
                Director.ConfigureOnlinePrototype(_hostRole);
        }

        private void Update()
        {
            if (_roleSelected && _hostRole && _hostCode != null && !_guestId.HasValue &&
                _manager != null && _manager.IsHost)
            {
                foreach (ulong clientId in _manager.ConnectedClientsIds)
                {
                    if (clientId == NetworkManager.ServerClientId) continue;
                    _guestId = clientId;
                    SpawnChefProxy(0, NetworkManager.ServerClientId);
                    SpawnChefProxy(1, clientId);
                    break;
                }
            }

            bool connected = _hostRole ? _peerReady : ClientJoined;
            _probe?.Tick(Director, connected, _status);
            if (_displayedStatus == _status && _displayedCode == _hostCode &&
                _displayedRoleSelected == _roleSelected && _displayedWorking == _working &&
                _displayedConnected == connected)
                return;

            _displayedStatus = _status;
            _displayedCode = _hostCode;
            _displayedRoleSelected = _roleSelected;
            _displayedWorking = _working;
            _displayedConnected = connected;
            _panel.Refresh(_status, _hostCode, _roleSelected, _working, connected);
        }

        private void SpawnChefProxy(int index, ulong owner)
        {
            var instance = Instantiate(_proxyPrefab);
            var proxy = instance.GetComponent<Oc2ChefNetProxy>();
            proxy.Assign(Director, index);
            proxy.NetworkObject.SpawnWithOwnership(owner);
        }

        internal void OnPeerReady(ulong clientId)
        {
            if (!_hostRole || _peerReady || _guestId != clientId || Director == null) return;

            _peerReady = true;
            Director.SetOnlinePeerConnected(true);
            Director.StartRunImmediately();
            _status = "Two chefs connected.";
        }

        internal ChefPadState ReadLocalInput() =>
            _probe?.ReadInput() ?? ChefController.ReadLocalOnlineInput();

        private void HandleDisconnect(ulong clientId)
        {
            if (_working || !_roleSelected) return;

            if (_hostRole && _guestId != clientId) return;
            _ = ReturnToMenuAsync("The other chef disconnected.");
        }

        private async Task ReturnToMenuAsync(string message)
        {
            _working = true;
            _hostCode = null;
            ClientJoined = false;
            _peerReady = false;
            _guestId = null;
            _status = message;
            Director?.SetOnlinePeerConnected(false);
            _probe?.Tick(Director, false, _status);
            try
            {
                await Oc2NetSession.LeaveAsync();
            }
            finally
            {
                if (_manager != null && _manager.IsListening)
                    _manager.Shutdown();

                while (_manager != null && _manager.ShutdownInProgress)
                    await Awaitable.NextFrameAsync();

                Director = null;
                _roleSelected = false;
                if (SceneManager.GetActiveScene().name != WorldMapScene)
                    await Awaitable.FromAsyncOperation(SceneManager.LoadSceneAsync(WorldMapScene));
                _working = false;
            }
        }
    }
}
