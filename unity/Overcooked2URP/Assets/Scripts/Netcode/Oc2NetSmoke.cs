#if UNITY_EDITOR || DEVELOPMENT_BUILD
using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using Unity.Netcode;
using Unity.Services.Authentication;
using Unity.Services.Core;
using UnityEngine;
using Debug = UnityEngine.Debug;

namespace Overcooked
{
    public sealed class Oc2NetSmoke : MonoBehaviour
    {
        private const string JoinCodeFile = "join-code.txt";
        private const string ClientReadyFile = "client-ready.txt";
        private const string HostReadyFile = "host-ready.txt";
        private const string HostResultFile = "host-result.txt";
        private const string ClientResultFile = "client-result.txt";
        private const string HostSuccess = "PASS connectedClients=2 clientJoinConfirmed=true";
        private const int ExpectedProbe = 42;
        private const string ClientSuccess = "PASS join=true connected=true probe=";

        [SerializeField] private GameObject probePrefab;

        private string _directory;

        private async void Start()
        {
            string[] args = Environment.GetCommandLineArgs();
            bool host = Array.IndexOf(args, "-oc2-smoke-host") >= 0;
            bool client = Array.IndexOf(args, "-oc2-smoke-client") >= 0;
            int directoryIndex = Array.IndexOf(args, "-oc2-smoke-dir") + 1;
            if (!Oc2OnlineFeature.Enabled || host == client || directoryIndex == 0 || directoryIndex >= args.Length)
            {
                Debug.LogError("[Oc2Smoke] Set -oc2online, one smoke role and -oc2-smoke-dir <new run directory>.");
                Application.Quit(2);
                return;
            }

            Application.runInBackground = true;
            bool passed = false;
            bool ownsResult = false;
            string resultFile = host ? HostResultFile : ClientResultFile;
            try
            {
                _directory = Path.GetFullPath(args[directoryIndex]);
                Directory.CreateDirectory(_directory);
                if (Exists(resultFile) || (host && Exists(JoinCodeFile)) ||
                    Exists(ClientReadyFile) || Exists(HostReadyFile))
                {
                    throw new InvalidOperationException("Use a fresh directory for each smoke run.");
                }

                ownsResult = true;
                // PlayerAuthentication starts anonymous sign-in before the scene loads.
                await UnityServices.InitializeAsync();
                await WaitUntilAsync(() => AuthenticationService.Instance.IsSignedIn, 30,
                    "The development player did not finish its anonymous sign-in.");

                NetworkManager manager = Oc2NetBootstrap.EnsureNetworkManager();
                manager.AddNetworkPrefab(probePrefab);
                if (host)
                    await RunHostAsync(manager);
                else
                    await RunClientAsync(manager);

                passed = true;
            }
            catch (Exception exception)
            {
                Debug.LogError($"[Oc2Smoke] {exception.GetType().Name}: {exception.Message}");
                if (ownsResult && !Exists(resultFile))
                    Write(resultFile, "FAIL " + exception.GetType().Name + ": " + exception.Message);
            }
            finally
            {
                try { await Oc2NetSession.LeaveAsync(); }
                catch (Exception leaveEx) { Debug.LogWarning($"[Oc2Smoke] Leave failed: {leaveEx.GetType().Name}: {leaveEx.Message}"); }
                Application.Quit(passed ? 0 : 1);
            }
        }

        private async Task RunHostAsync(NetworkManager manager)
        {
            string code = await Oc2NetSession.CreateHostAsync(2);
            if (string.IsNullOrWhiteSpace(code) || Oc2NetSession.Current == null || !manager.IsHost)
                throw new InvalidOperationException("The session did not start as a Relay host.");

            var probe = Instantiate(probePrefab).GetComponent<Oc2NetSmokeProbe>();
            probe.NetworkObject.Spawn();
            if (!probe.IsSpawned)
                throw new InvalidOperationException("The registered NGO smoke prefab could not be spawned.");
            probe.Value.Value = ExpectedProbe;
            Write(JoinCodeFile, code);

            // NGO registers the remote client before MPS finishes its own join check.
            await WaitUntilAsync(() => Exists(ClientReadyFile) || Exists(ClientResultFile),
                120, "Client did not complete the session join and replicated probe.");
            if (!Exists(ClientReadyFile) || !manager.IsHost || manager.ConnectedClients.Count != 2)
                throw new InvalidOperationException("The client did not acknowledge the join while connected.");

            Write(HostReadyFile, HostSuccess);
            await WaitUntilAsync(() => Exists(ClientResultFile), 20, "Client did not acknowledge the host.");
            if (Read(ClientResultFile) != ClientSuccess + ExpectedProbe)
                throw new InvalidOperationException("The client failed after acknowledging its join.");

            Write(HostResultFile, HostSuccess);
            Debug.Log("[Oc2Smoke] Host confirmed two connected clients and the replicated probe.");
        }

        private async Task RunClientAsync(NetworkManager manager)
        {
            await WaitUntilAsync(() => Exists(JoinCodeFile) || Exists(HostResultFile),
                90, "Host did not supply a session join code.");
            if (!Exists(JoinCodeFile))
                throw new InvalidOperationException("The host exited before providing a join code.");
            string code = Read(JoinCodeFile).Trim();
            bool joined = await Oc2NetSession.JoinAsync(code);
            if (!joined || Oc2NetSession.Current == null || !manager.IsConnectedClient || manager.IsHost)
                throw new InvalidOperationException("JoinAsync did not complete with a connected client session.");

            await WaitUntilAsync(() => manager.IsConnectedClient &&
                Oc2NetSmokeProbe.Instance != null && Oc2NetSmokeProbe.Instance.Value.Value == ExpectedProbe,
                10, "The registered network prefab and its server-written value were not replicated.");
            Write(ClientReadyFile, "joined=true connected=true probe=" + ExpectedProbe);

            await WaitUntilAsync(() => Exists(HostReadyFile) || Exists(HostResultFile),
                15, "Host did not confirm the client.");
            if (!manager.IsConnectedClient ||
                !Exists(HostReadyFile) || Read(HostReadyFile) != HostSuccess)
            {
                throw new InvalidOperationException("Host confirmation failed.");
            }

            Write(ClientResultFile, ClientSuccess + ExpectedProbe);
            Debug.Log("[Oc2Smoke] Client session joined and read the replicated probe.");
        }

        private bool Exists(string name) => File.Exists(Path.Combine(_directory, name));

        private string Read(string name) => File.ReadAllText(Path.Combine(_directory, name));

        private void Write(string name, string content)
        {
            string target = Path.Combine(_directory, name);
            string pending = target + ".pending";
            File.WriteAllText(pending, content);
            File.Move(pending, target);
        }

        private static async Task WaitUntilAsync(Func<bool> condition, int seconds, string failure)
        {
            var elapsed = Stopwatch.StartNew();
            while (!condition())
            {
                if (elapsed.Elapsed.TotalSeconds >= seconds)
                    throw new TimeoutException(failure);
                await Task.Delay(100);
            }
        }
    }
}
#endif
