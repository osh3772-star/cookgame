using System;
using System.Threading.Tasks;
using Unity.Services.Multiplayer;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Host/client session entry points on UGS Sessions + Relay (multiplayer
    /// phase 0/1 scaffolding). Inert unless
    /// <see cref="Oc2OnlineFeature.Enabled"/>. Creating or joining a session
    /// makes the Sessions SDK configure the UnityTransport with Relay data
    /// and start the NetworkManager itself (host on create, client on join),
    /// so NAT traversal is handled entirely by the Relay — no port forwarding
    /// and no server to run.
    /// </summary>
    public static class Oc2NetSession
    {
        public static ISession Current { get; private set; }

        /// <summary>Join code of the current session, if any.</summary>
        public static string JoinCode => Current != null ? Current.Code : null;

        public static bool IsInSession => Current != null;

        /// <summary>
        /// Creates a private Relay session and starts hosting. Returns the
        /// join code, or null on failure (logged).
        /// </summary>
        private static Task<string> _createTask;
        private static Task<bool> _joinTask;

        public static Task<string> CreateHostAsync(int maxPlayers = 4)
        {
            // A second create while one is already running (or a session
            // already exists) must not overwrite Current and leak the first.
            if (Current != null) return Task.FromResult(Current.Code);
            if (_createTask is { IsCompleted: false }) return _createTask;
            _createTask = CreateHostInnerAsync(maxPlayers);
            return _createTask;
        }

        private static async Task<string> CreateHostInnerAsync(int maxPlayers)
        {
            if (!await Oc2NetBootstrap.InitializeAsync()) return null;
            try
            {
                var options = new SessionOptions
                {
                    Name = "oc2-" + Guid.NewGuid().ToString("N").Substring(0, 8),
                    MaxPlayers = Mathf.Clamp(maxPlayers, 2, 4),
                    IsPrivate = true,
                }.WithRelayNetwork();

                IHostSession host = await MultiplayerService.Instance.CreateSessionAsync(options);
                Current = host;
                Debug.Log($"[Oc2Net] Host session created. Join code: {host.Code}");
                return host.Code;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[Oc2Net] CreateHost failed: {ex.GetType().Name}: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Joins a session by its join code and starts as a client.
        /// Returns false on failure (logged).
        /// </summary>
        public static Task<bool> JoinAsync(string joinCode)
        {
            joinCode = NormalizeJoinCode(joinCode);
            if (joinCode.Length == 0) return Task.FromResult(false);
            if (Current != null) return Task.FromResult(true);
            if (_joinTask is { IsCompleted: false }) return _joinTask;
            _joinTask = JoinInnerAsync(joinCode);
            return _joinTask;
        }

        private static async Task<bool> JoinInnerAsync(string joinCode)
        {
            if (!await Oc2NetBootstrap.InitializeAsync()) return false;
            try
            {
                ISession session = await MultiplayerService.Instance.JoinSessionByCodeAsync(joinCode);
                Current = session;
                Debug.Log($"[Oc2Net] Joined session {session.Id} as client.");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[Oc2Net] Join failed: {ex.GetType().Name}: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Puts a typed or pasted room code into the form the service issues:
        /// session codes are upper-case letters and digits, so a code typed in
        /// lower case, or pasted with spaces or a dash, still finds the room.
        /// </summary>
        public static string NormalizeJoinCode(string joinCode)
        {
            if (string.IsNullOrEmpty(joinCode)) return string.Empty;
            var chars = new System.Text.StringBuilder(joinCode.Length);
            foreach (char c in joinCode)
            {
                if (c < 128 && char.IsLetterOrDigit(c)) chars.Append(char.ToUpperInvariant(c));
            }
            return chars.ToString();
        }

        /// <summary>Leaves the current session, if any.</summary>
        public static async Task LeaveAsync()
        {
            // Wait out any in-flight create/join first: otherwise it can
            // complete after Current is cleared and resurrect a session
            // that Leave just tore down.
            if (_createTask is { IsCompleted: false }) await _createTask;
            if (_joinTask is { IsCompleted: false }) await _joinTask;
            ISession session = Current;
            Current = null;
            if (session == null) return;
            try
            {
                await session.LeaveAsync();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2Net] Leave failed: {ex.GetType().Name}: {ex.Message}");
            }
        }
    }
}
