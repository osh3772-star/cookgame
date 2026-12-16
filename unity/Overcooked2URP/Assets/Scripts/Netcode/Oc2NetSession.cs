using System;
using System.Collections.Generic;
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
            _createTask = CreateHostInnerAsync(null, maxPlayers, true);
            return _createTask;
        }

        /// <summary>
        /// Creates a public Relay session (visible in the room list) under
        /// the given room name and starts hosting. An empty name falls back
        /// to a generated "oc2-xxxxxxxx" name. Returns the join code, or
        /// null on failure (logged). Shares the create guard above.
        /// </summary>
        public static Task<string> CreateHostAsync(string roomName, int maxPlayers = 2)
        {
            if (Current != null) return Task.FromResult(Current.Code);
            if (_createTask is { IsCompleted: false }) return _createTask;
            _createTask = CreateHostInnerAsync(SanitizeRoomName(roomName), maxPlayers, false);
            return _createTask;
        }

        private static async Task<string> CreateHostInnerAsync(string sessionName, int maxPlayers, bool isPrivate)
        {
            if (!await Oc2NetBootstrap.InitializeAsync()) return null;
            try
            {
                var options = new SessionOptions
                {
                    Name = string.IsNullOrEmpty(sessionName)
                        ? "oc2-" + Guid.NewGuid().ToString("N").Substring(0, 8)
                        : sessionName,
                    MaxPlayers = Mathf.Clamp(maxPlayers, 2, 4),
                    IsPrivate = isPrivate,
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

        /// <summary>
        /// Joins a public session by its session id and starts as a client.
        /// Mirrors <see cref="JoinAsync(string)"/>; shares its in-flight guard.
        /// Returns false on failure (logged).
        /// </summary>
        public static Task<bool> JoinByIdAsync(string sessionId)
        {
            if (string.IsNullOrWhiteSpace(sessionId)) return Task.FromResult(false);
            if (Current != null) return Task.FromResult(true);
            if (_joinTask is { IsCompleted: false }) return _joinTask;
            _joinTask = JoinByIdInnerAsync(sessionId.Trim());
            return _joinTask;
        }

        private static async Task<bool> JoinByIdInnerAsync(string sessionId)
        {
            if (!await Oc2NetBootstrap.InitializeAsync()) return false;
            try
            {
                ISession session = await MultiplayerService.Instance.JoinSessionByIdAsync(sessionId);
                Current = session;
                Debug.Log($"[Oc2Net] Joined session {session.Id} as client by id.");
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogError($"[Oc2Net] JoinById failed: {ex.GetType().Name}: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Lists public sessions with a free slot, newest first, mapped to
        /// display entries for the room list panel. Empty on any failure
        /// (logged); never throws.
        /// </summary>
        public static async Task<IReadOnlyList<Oc2RoomListEntry>> QueryRoomsAsync()
        {
            try
            {
                if (!await Oc2NetBootstrap.InitializeAsync()) return Array.Empty<Oc2RoomListEntry>();
                QuerySessionsResults results = await MultiplayerService.Instance.QuerySessionsAsync(
                    new QuerySessionsOptions { Count = 20 });
                IList<ISessionInfo> sessions = results.Sessions;
                if (sessions == null) return Array.Empty<Oc2RoomListEntry>();

                var kept = new List<ISessionInfo>();
                foreach (ISessionInfo session in sessions)
                {
                    if (session != null && !session.IsLocked && session.AvailableSlots > 0)
                        kept.Add(session);
                }
                kept.Sort((a, b) => b.Created.CompareTo(a.Created));

                var entries = new List<Oc2RoomListEntry>(kept.Count);
                foreach (ISessionInfo session in kept) entries.Add(ToEntry(session));
                return entries;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2Net] QueryRooms failed: {ex.GetType().Name}: {ex.Message}");
                return Array.Empty<Oc2RoomListEntry>();
            }
        }

        private static Oc2RoomListEntry ToEntry(ISessionInfo session)
        {
            string stageId = null;
            if (session.Properties != null &&
                session.Properties.TryGetValue("stage", out SessionProperty property))
                stageId = property != null ? property.Value : null;
            return new Oc2RoomListEntry(
                session.Id,
                string.IsNullOrEmpty(session.Name) ? Oc2Loc.T("이름 없는 방") : session.Name,
                ShortHostId(session.HostId),
                StageTitle(stageId),
                session.MaxPlayers - session.AvailableSlots,
                session.MaxPlayers);
        }

        /// <summary>
        /// Publishes the stage the host is about to play so the room list can
        /// show it. Host only, best-effort: failures are logged, never thrown.
        /// </summary>
        public static async Task SetStageAsync(string stageId)
        {
            if (Current == null || !Current.IsHost || string.IsNullOrEmpty(stageId)) return;
            try
            {
                IHostSession hostSession = Current.AsHost();
                hostSession.SetProperty("stage", new SessionProperty(stageId, VisibilityPropertyOptions.Public));
                await hostSession.SavePropertiesAsync();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2Net] SetStage failed: {ex.GetType().Name}: {ex.Message}");
            }
        }

        /// <summary>
        /// Trims and cleans a user-entered room name for use as a session
        /// name: outer whitespace removed, control characters dropped, at
        /// most 24 characters. Null when nothing usable remains.
        /// </summary>
        public static string SanitizeRoomName(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return null;
            string trimmed = name.Trim();
            var kept = new List<char>(trimmed.Length);
            foreach (char c in trimmed)
            {
                if (!char.IsControl(c)) kept.Add(c);
            }
            string cleaned = new string(kept.ToArray()).Trim();
            if (cleaned.Length == 0) return null;
            if (cleaned.Length > 24) cleaned = cleaned.Substring(0, 24).TrimEnd();
            return cleaned.Length == 0 ? null : cleaned;
        }

        /// <summary>First 6 characters of a session host id, or "?" when unknown.</summary>
        public static string ShortHostId(string hostId)
        {
            if (string.IsNullOrEmpty(hostId)) return "?";
            return hostId.Length <= 6 ? hostId : hostId.Substring(0, 6);
        }

        /// <summary>
        /// Display title for a stage id stored on a session, or "미정" when
        /// the id is empty, unknown, or cannot be resolved.
        /// </summary>
        public static string StageTitle(string stageId)
        {
            if (string.IsNullOrWhiteSpace(stageId)) return Oc2Loc.T("미정");
            try
            {
                // GetCourse never returns null for an unknown id:
                // NormalizeCourseKey falls back to "tutorial", so a
                // non-tutorial id that normalizes to "tutorial" is unknown.
                if (Oc2CourseData.NormalizeCourseKey(stageId) == "tutorial" && !IsTutorialStageId(stageId))
                    return Oc2Loc.T("미정");
                var course = Oc2CourseData.GetCourse(stageId);
                if (course != null && !string.IsNullOrEmpty(course.titleKo)) return course.titleKo;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[Oc2Net] StageTitle failed for '{stageId}': {ex.GetType().Name}: {ex.Message}");
            }
            return Oc2Loc.T("미정");
        }

        private static bool IsTutorialStageId(string stageId)
        {
            string s = stageId.Trim().ToLowerInvariant();
            return s == "tutorial" || s == "tut" || s.Contains("tutorial");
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
