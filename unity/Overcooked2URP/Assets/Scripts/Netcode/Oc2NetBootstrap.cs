using System;
using System.Threading.Tasks;
using Unity.Netcode;
using Unity.Netcode.Transports.UTP;
using Unity.Services.Authentication;
using Unity.Services.Core;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Additive online scaffolding (multiplayer phase 0/1). Only ever acts
    /// when <see cref="Oc2OnlineFeature.Enabled"/> is true; it is not
    /// referenced by any local play path and no scene needs a NetworkManager
    /// baked in — the manager is created on demand so the Sessions SDK can
    /// find NetworkManager.Singleton when a session starts.
    /// </summary>
    public static class Oc2NetBootstrap
    {
        private static bool _servicesReady;
        private static NetworkManager _manager;

        public static bool ServicesReady => _servicesReady;
        public static NetworkManager Manager => _manager;

        /// <summary>
        /// Initializes Unity Gaming Services and signs in anonymously.
        /// Returns false (and logs) when the feature is off or UGS fails —
        /// e.g. when Relay/Lobby are not yet enabled for the project in the
        /// Unity Dashboard.
        /// </summary>
        public static async Task<bool> InitializeAsync()
        {
            if (!Oc2OnlineFeature.Enabled) return false;
            EnsureNetworkManager();
            if (_servicesReady) return true;
            try
            {
                await UnityServices.InitializeAsync();
                if (!AuthenticationService.Instance.IsSignedIn)
                {
                    await AuthenticationService.Instance.SignInAnonymouslyAsync();
                }
                _servicesReady = true;
                Debug.Log("[Oc2Net] UGS initialized, signed in anonymously.");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[Oc2Net] UGS initialize failed: {ex.GetType().Name}: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Creates the singleton NetworkManager (with a UnityTransport) if
        /// none exists yet. Returns null when the feature is off.
        /// </summary>
        public static NetworkManager EnsureNetworkManager()
        {
            if (!Oc2OnlineFeature.Enabled) return null;
            if (_manager != null) return _manager;

            var existing = UnityEngine.Object.FindFirstObjectByType<NetworkManager>();
            if (existing != null)
            {
                _manager = existing;
                return _manager;
            }

            var go = new GameObject("Oc2NetworkManager");
            // DontDestroyOnLoad is play-mode only; in editor probes the
            // manager just needs to exist for the Sessions SDK to find it.
            if (Application.isPlaying)
            {
                UnityEngine.Object.DontDestroyOnLoad(go);
            }
            var transport = go.AddComponent<UnityTransport>();
            // A peer that vanishes (crash, cable pulled) is dropped after 10 s instead
            // of the 30 s default, so the other player gets the "left" screen sooner.
            // Heartbeats still go every 0.5 s, so a live but laggy link is not affected.
            transport.DisconnectTimeoutMS = 10000;
            _manager = go.AddComponent<NetworkManager>();
            // A runtime-added NetworkManager has no serialized config yet.
            if (_manager.NetworkConfig == null)
            {
                _manager.NetworkConfig = new NetworkConfig();
            }
            _manager.NetworkConfig.NetworkTransport = transport;
            return _manager;
        }
    }
}
