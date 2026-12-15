using System;
using System.Collections.Generic;
using System.Text;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace Overcooked
{
    internal struct Oc2DynamicTransform
    {
        public string Path;
        public Vector3 Position;
        public Quaternion Rotation;
        public Vector3 Scale;
        public bool Active;
    }

    internal struct Oc2FloorItemState
    {
        public Oc2OnlineItem Item;
        public Vector3 Position;
    }

    /// <summary>
    /// One station's cooking / overcook progress, quantized to a byte each.
    /// The index is the station's position in KitchenMatchDirector.Stations,
    /// which both sides build identically from the same course registry.
    /// </summary>
    internal struct Oc2StationProgress
    {
        public byte Index;
        public byte Progress;
        public byte Burn;
    }

    /// <summary>
    /// Online gimmick replication. The host runs the full simulation (every
    /// stage rig included) and the guest runs presentation only, so all a
    /// gimmick needs to read correctly on the guest is the motion of the
    /// course's dynamic transforms — tidal decks, gondolas, moving platforms,
    /// turntables, shuttles, winter gusts — plus the match clock.
    ///
    /// The host diffs every transform under the course level root at 12 Hz
    /// and streams the changed ones, keyed by a hierarchy path that both
    /// sides can resolve because both build the identical hierarchy from the
    /// same course registry. Interactions stay on the existing channels
    /// (chef poses, station items, held items); this channel carries only
    /// the rig-driven visuals those channels cannot express, plus a clock
    /// header (host match state + remaining seconds) so guest HUD elements
    /// that read the director timer follow the host.
    ///
    /// Station progress rides a sibling packet at the same cadence: the
    /// host simulates every station — including the ones the guest's chef
    /// works, whose input is simulated host-side — while the guest never
    /// ticks progress locally, so each station's cooking progress01 and
    /// overcook burn progress are diffed here (quantized to a byte) and
    /// applied presentation-only on the guest. This is deliberately NOT
    /// part of Oc2OnlineItem: that struct rides the station NetworkList,
    /// whose change events rebuild the guest's item view via SetItemData,
    /// so a value changing 12+ times a second would churn item views
    /// non-stop. It is also NOT inside the dynamics packet: unreliable
    /// delivery caps a message at ~1.2 KB and the transform stream can
    /// exceed that on animated stages, which would silently drop the
    /// progress values along with the transforms.
    ///
    /// The transform packet itself is budgeted for the same cap: NGO
    /// throws OverflowException for an over-limit UnreliableSequenced
    /// message and drops the WHOLE packet, so on stages whose animated
    /// transforms diff to 2–4 KB per tick (story-1-2) an uncapped stream
    /// silently kills this entire channel — gimmicks AND the clock header
    /// riding in it. The host therefore fills each tick's packet up to a
    /// byte budget (see MaxDynamicsPacketBytes): transforms that changed
    /// this tick go first, everything else still owed a send round-robins
    /// through the remaining budget, and a change that did not fit stays
    /// owed until it has actually been sent, so every transform is
    /// guaranteed to land within a few ticks. The wire format is
    /// unchanged (same version byte, same fields — a packet simply
    /// carries fewer entries), so this needs no version bump; online play
    /// already pairs identical builds.
    ///
    /// Floor items are not part of the station item list, so they ride a
    /// separate reliable snapshot channel (full list on change + heartbeat)
    /// that the guest reconciles against local presentation objects.
    ///
    /// Rig-agnostic by construction: a stage or gimmick added later is
    /// covered automatically — no per-stage or per-gimmick code exists here.
    /// </summary>
    internal sealed class Oc2OnlineDynamics
    {
        private const double SendInterval = 1.0 / 12.0;
        private const double FloorInterval = 0.25;
        private const double FloorHeartbeatSeconds = 1.0;
        private const float ResendSeconds = 0.6f;
        private const float LiveSeconds = 0.5f;
        private const int MaxEntriesPerPacket = 256;
        private const int MaxFloorItems = 64;

        // Byte budget for one dynamics packet. NGO's hard cap for an
        // UnreliableSequenced named message is 1264 bytes (it throws
        // OverflowException above that); 1150 leaves framing headroom.
        // Entry cost model (must match Oc2OnlineRoom.SendDynamics):
        // 4-byte path length prefix + UTF-8 path + Vector3 + Quaternion
        // + Vector3 + 1 active byte = path bytes + 45.
        private const int MaxDynamicsPacketBytes = 1150;
        private const int DynamicsHeaderBytes = 8; // version + state + clock + count

        private readonly KitchenMatchDirector _director;
        private readonly Oc2OnlineRoom _room;
        private readonly ulong _guestId;
        private readonly bool _isHost;
        private readonly Transform _root;

        // Hierarchy scan shared by both roles (host diffs it, guest resolves it).
        private readonly List<Transform> _nodes = new List<Transform>();
        private readonly List<string> _paths = new List<string>();
        private readonly Dictionary<string, Transform> _byPath = new Dictionary<string, Transform>(StringComparer.Ordinal);

        // Host diff state.
        private struct SentState
        {
            public Vector3 Position;
            public Quaternion Rotation;
            public Vector3 Scale;
            public bool Active;
            public float ChangedAt;

            // Last tick this node's current state was actually put on the
            // wire. A change whose LastSentAt still predates ChangedAt is
            // "owed" a send and stays a round-robin candidate until sent.
            public float LastSentAt;
        }

        private SentState[] _sent;
        private readonly List<Oc2DynamicTransform> _packet = new List<Oc2DynamicTransform>();

        // Host packet-budget state: UTF-8 path sizes (parallel to _paths),
        // per-tick scratch flags, and the two round-robin cursors (fresh
        // changes first, then everything else still owed).
        private int[] _pathBytes = Array.Empty<int>();
        private bool[] _changedNow = Array.Empty<bool>();
        private bool[] _inPacket = Array.Empty<bool>();
        private int _hotCursor;
        private int _rrCursor;
        private float _nextSendFailureLogAt;

        // Host station-progress diff state (quantized bytes per station).
        private byte[] _sentProgress;
        private byte[] _sentBurn;
        private float[] _progressChangedAt;
        private readonly List<Oc2StationProgress> _stationPacket = new List<Oc2StationProgress>();
        private double _nextSendAt;
        private double _nextFloorAt;
        private double _lastFloorSentAt = double.NegativeInfinity;
        private int _floorSignature;
        private bool _floorPrimed;

        // Guest live state.
        private struct LiveState
        {
            public Transform Node;
            public Vector3 Position;
            public Quaternion Rotation;
            public Vector3 Scale;
            public bool Active;
            public float ReceivedAt;
        }

        private readonly List<LiveState> _live = new List<LiveState>();
        private readonly List<KitchenFloorItem> _floorPresentation = new List<KitchenFloorItem>();
        private float _nextPathRebuildAt;

        /// <summary>Latest host match state seen by the guest (diagnostics/probes).</summary>
        public KitchenMatchState HostState { get; private set; } = KitchenMatchState.Ready;

        // Probe diagnostics: per-process station-progress counters the
        // development probe snapshots, so a two-instance run can see where
        // the progress stream is flowing and where it stops.
        internal static int ProbePacketsSent;
        internal static int ProbeLastSentStationCount;
        internal static int ProbePacketsReceived;
        internal static int ProbeLastStationCount;
        internal static float ProbeLastAppliedProgress = -1f;
        internal static float ProbeLastAppliedBurn = -1f;
        internal static int ProbeCollectStationCount = -1;
        internal static int ProbeCollectMaxProgress;
        internal static int ProbeCollectMaxBurn;
        internal static int ProbeCollectPacketCount;

        // Probe diagnostics for the transform packet itself: how many
        // packets went out, the largest serialized size seen (recorded by
        // Oc2OnlineRoom from the real writer), send failures caught, and
        // packets the guest accepted.
        internal static int ProbeDynPacketsSent;
        internal static int ProbeDynLastEntryCount;
        internal static int ProbeDynLastPacketBytes;
        internal static int ProbeDynMaxPacketBytes;
        internal static int ProbeDynSendFailures;
        internal static int ProbeDynPacketsReceived;

        public Oc2OnlineDynamics(KitchenMatchDirector director, Oc2OnlineRoom room, ulong guestId, bool isHost)
        {
            _director = director;
            _room = room;
            _guestId = guestId;
            _isHost = isHost;
            _root = director.LevelRootForOnlineSync;
            BuildScan();
            if (_isHost && _root != null)
            {
                _sent = new SentState[_nodes.Count];
                _changedNow = new bool[_nodes.Count];
                _inPacket = new bool[_nodes.Count];
                for (int i = 0; i < _nodes.Count; i++)
                    _sent[i] = Capture(_nodes[i], float.NegativeInfinity);
            }
        }

        // ------------------------------------------------------------------
        // Hierarchy scan
        // ------------------------------------------------------------------

        private void BuildScan()
        {
            _nodes.Clear();
            _paths.Clear();
            _byPath.Clear();
            _pathBytes = Array.Empty<int>();
            if (_root == null) return;
            ScanRecursive(_root, string.Empty);
            _pathBytes = new int[_paths.Count];
            for (int i = 0; i < _paths.Count; i++)
                _pathBytes[i] = Encoding.UTF8.GetByteCount(_paths[i]);
        }

        private void ScanRecursive(Transform parent, string parentPath)
        {
            for (int i = 0; i < parent.childCount; i++)
            {
                var child = parent.GetChild(i);
                // Chef visuals are replicated by Oc2ChefNetProxy; floor and
                // thrown items have their own channels. None of them belong
                // to the rig transform stream.
                if (parent == _root && child.name == "Chefs") continue;
                if (child.name.StartsWith("FloorItem_", StringComparison.Ordinal)) continue;
                if (child.name.StartsWith("Thrown_", StringComparison.Ordinal)) continue;
                string path = parentPath.Length == 0 ? Segment(child) : parentPath + "/" + Segment(child);
                _nodes.Add(child);
                _paths.Add(path);
                _byPath[path] = child;
                ScanRecursive(child, path);
            }
        }

        private static string Segment(Transform node)
        {
            int occurrence = 0;
            var parent = node.parent;
            if (parent != null)
            {
                for (int i = 0; i < parent.childCount; i++)
                {
                    var sibling = parent.GetChild(i);
                    if (sibling == node) break;
                    if (sibling.name == node.name) occurrence++;
                }
            }
            return node.name + "#" + occurrence;
        }

        // ------------------------------------------------------------------
        // Host
        // ------------------------------------------------------------------

        public void Tick()
        {
            if (!_isHost) return;
            SendMatchHudIfDue(Time.unscaledTimeAsDouble);
            if (_root == null || _sent == null) return;
            double now = Time.unscaledTimeAsDouble;
            if (now >= _nextSendAt)
            {
                _nextSendAt = now + SendInterval;
                SendDynamics((float)now);
            }
            if (now >= _nextFloorAt)
            {
                _nextFloorAt = now + FloorInterval;
                try
                {
                    SendFloorItems(now);
                }
                catch (Exception exception)
                {
                    // One channel's failure must not break this tick's
                    // remaining work or any later tick.
                    ReportSendFailure("floor items", exception, (float)now);
                }
            }
        }

        private void ReportSendFailure(string channel, Exception exception, float now)
        {
            if (now < _nextSendFailureLogAt) return;
            _nextSendFailureLogAt = now + 5f;
            Debug.LogWarning("[Oc2OnlineDynamics] " + channel + " send failed: "
                + exception.GetType().Name + ": " + exception.Message);
        }

        private static SentState Capture(Transform node, float changedAt) => new SentState
        {
            Position = node.localPosition,
            Rotation = node.localRotation,
            Scale = node.localScale,
            Active = node.gameObject.activeSelf,
            ChangedAt = changedAt,
            LastSentAt = float.NegativeInfinity,
        };

        private void SendDynamics(float now)
        {
            // Diff the whole scan first. A detected change re-captures the
            // sent state, which also marks the change as not-yet-sent
            // (Capture resets LastSentAt), so it stays owed until a packet
            // actually carries it.
            for (int i = 0; i < _nodes.Count; i++)
            {
                _changedNow[i] = false;
                var node = _nodes[i];
                if (node == null) continue;
                var sent = _sent[i];
                bool changed = (node.localPosition - sent.Position).sqrMagnitude > 1e-8f
                    || Quaternion.Angle(node.localRotation, sent.Rotation) > 0.05f
                    || (node.localScale - sent.Scale).sqrMagnitude > 1e-8f
                    || node.gameObject.activeSelf != sent.Active;
                if (changed)
                {
                    _sent[i] = Capture(node, now);
                    _changedNow[i] = true;
                }
            }
            // Station progress goes FIRST: on stages whose animated
            // transform traffic overflows the ~1.2 KB unreliable message
            // cap, SendNamedMessage for the dynamics packet throws (every
            // such packet is dropped by NGO) — the tiny progress packet
            // must already be on the wire before that can happen.
            CollectStationProgress(now);
            if (_stationPacket.Count > 0)
            {
                ProbePacketsSent++;
                ProbeLastSentStationCount = _stationPacket.Count;
                _room.SendStationProgress(_guestId, _stationPacket);
            }
            BuildDynamicsPacket(now);
            try
            {
                _room.SendDynamics(_guestId, (byte)_director.State, _director.RemainingSeconds, _packet);
                // Only a packet that actually went out counts as sent: a
                // failed send leaves LastSentAt untouched so the entries
                // stay owed and re-serve on later ticks.
                for (int i = 0; i < _nodes.Count; i++)
                {
                    if (!_inPacket[i]) continue;
                    var sent = _sent[i];
                    sent.LastSentAt = now;
                    _sent[i] = sent;
                }
                ProbeDynPacketsSent++;
                ProbeDynLastEntryCount = _packet.Count;
                if (ProbeDynLastPacketBytes > ProbeDynMaxPacketBytes)
                    ProbeDynMaxPacketBytes = ProbeDynLastPacketBytes;
            }
            catch (Exception exception)
            {
                // Defense in depth: the byte budget makes an overflow
                // unreachable, but if a send ever fails it must cost one
                // packet, not the channel — the entries it carried stay
                // inside the resend window, so later ticks re-serve them
                // and the stream self-heals.
                ProbeDynSendFailures++;
                ReportSendFailure("dynamics", exception, now);
            }
        }

        /// <summary>
        /// Fills this tick's transform packet up to the byte budget.
        /// Fresh changes are served first, then everything else still
        /// owed a send (an unsent change, or a change inside the short
        /// resend window that makes unreliable drops self-heal) in
        /// round-robin order. Both passes rotate their cursor past what
        /// they served, so no node can starve: on a stage that diffs
        /// more than one packet per tick, every owed transform lands
        /// within a few ticks.
        /// </summary>
        private void BuildDynamicsPacket(float now)
        {
            _packet.Clear();
            for (int i = 0; i < _inPacket.Length; i++) _inPacket[i] = false;
            int budget = MaxDynamicsPacketBytes - DynamicsHeaderBytes;
            int used = 0;
            _hotCursor = FillPacket(now, hotOnly: true, _hotCursor, budget, ref used);
            _rrCursor = FillPacket(now, hotOnly: false, _rrCursor, budget, ref used);
            // LastSentAt is advanced by the caller after SendDynamics
            // succeeds, so a failed send keeps the entries owed.
        }

        private int FillPacket(float now, bool hotOnly, int cursor, int budget, ref int used)
        {
            int count = _nodes.Count;
            if (count == 0) return cursor;
            int lastIncluded = -1;
            for (int k = 0; k < count; k++)
            {
                if (_packet.Count >= MaxEntriesPerPacket) break;
                int i = cursor + k;
                if (i >= count) i -= count;
                if (_inPacket[i] || _changedNow[i] != hotOnly) continue;
                if (!IsOwed(i, now)) continue;
                var node = _nodes[i];
                if (node == null) continue;
                int cost = EntryBytes(i);
                // Keep packing smaller later entries when one does not
                // fit; a lone entry is always allowed so nothing can
                // stall forever (paths are short — this never triggers
                // in practice, and the send is exception-guarded anyway).
                if (used + cost > budget && _packet.Count > 0) continue;
                _inPacket[i] = true;
                used += cost;
                lastIncluded = i;
                _packet.Add(new Oc2DynamicTransform
                {
                    Path = _paths[i],
                    Position = node.localPosition,
                    Rotation = node.localRotation,
                    Scale = node.localScale,
                    Active = node.gameObject.activeSelf,
                });
            }
            return lastIncluded >= 0 ? (lastIncluded + 1) % count : cursor;
        }

        private bool IsOwed(int i, float now)
        {
            var sent = _sent[i];
            return _changedNow[i]
                || sent.LastSentAt < sent.ChangedAt
                || now - sent.ChangedAt <= ResendSeconds;
        }

        // Serialized size of one packet entry; must match the writer in
        // Oc2OnlineRoom.SendDynamics (4-byte path length prefix + path +
        // Vector3 + Quaternion + Vector3 + active byte).
        private int EntryBytes(int i) => _pathBytes[i] + 45;

        private static byte QuantizeProgress(float value) =>
            (byte)Mathf.RoundToInt(Mathf.Clamp01(value) * 255f);

        /// <summary>
        /// Diffs every station's quantized cooking / burn progress into the
        /// outgoing progress packet, with the same short resend window as
        /// transforms so a dropped packet self-heals within a few ticks.
        /// </summary>
        private void CollectStationProgress(float now)
        {
            _stationPacket.Clear();
            var stations = _director.Stations;
            ProbeCollectStationCount = stations.Count;
            if (_sentProgress == null || _sentProgress.Length != stations.Count)
            {
                _sentProgress = new byte[stations.Count];
                _sentBurn = new byte[stations.Count];
                _progressChangedAt = new float[stations.Count];
                for (int i = 0; i < _progressChangedAt.Length; i++)
                    _progressChangedAt[i] = float.NegativeInfinity;
            }
            int count = Mathf.Min(stations.Count, byte.MaxValue + 1);
            for (int i = 0; i < count; i++)
            {
                var station = stations[i];
                if (station == null) continue;
                var item = station.Item;
                byte progress = QuantizeProgress(item != null ? item.progress01 : 0f);
                byte burn = QuantizeProgress(station.OnlineBurnProgress);
                if (progress > ProbeCollectMaxProgress) ProbeCollectMaxProgress = progress;
                if (burn > ProbeCollectMaxBurn) ProbeCollectMaxBurn = burn;
                bool changed = progress != _sentProgress[i] || burn != _sentBurn[i];
                if (changed)
                {
                    _sentProgress[i] = progress;
                    _sentBurn[i] = burn;
                    _progressChangedAt[i] = now;
                }
                if (changed || now - _progressChangedAt[i] <= ResendSeconds)
                {
                    _stationPacket.Add(new Oc2StationProgress
                    {
                        Index = (byte)i,
                        Progress = progress,
                        Burn = burn,
                    });
                }
            }
            ProbeCollectPacketCount = _stationPacket.Count;
        }

        private void SendFloorItems(double now)
        {
            var items = _director.FloorItems;
            int signature = items.Count;
            for (int i = 0; i < items.Count; i++)
            {
                var floorItem = items[i];
                if (floorItem == null) continue;
                var p = floorItem.transform.position;
                signature = signature * 31
                    + (floorItem.Data.ingredientId != null ? floorItem.Data.ingredientId.GetHashCode() : 0)
                    + (int)floorItem.Data.prepState * 83492791
                    + ((int)(p.x * 20f) * 73856093 ^ (int)(p.z * 20f) * 19349663);
            }
            bool heartbeat = now - _lastFloorSentAt >= FloorHeartbeatSeconds;
            if (_floorPrimed && signature == _floorSignature && !heartbeat) return;
            _floorPrimed = true;
            _floorSignature = signature;
            _lastFloorSentAt = now;

            var snapshot = new List<Oc2FloorItemState>();
            for (int i = 0; i < items.Count && snapshot.Count < MaxFloorItems; i++)
            {
                var floorItem = items[i];
                if (floorItem == null) continue;
                snapshot.Add(new Oc2FloorItemState
                {
                    Item = Oc2OnlineItem.FromItem(floorItem.Data),
                    Position = floorItem.transform.position,
                });
            }
            _room.SendFloorItems(_guestId, snapshot);
        }

        // ------------------------------------------------------------------
        // Guest
        // ------------------------------------------------------------------

        // ------------------------------------------------------------------
        // Match HUD: orders, score ledger and match state (host -> guest, reliable)
        // ------------------------------------------------------------------

        public static int ProbeHudPacketsSent, ProbeHudPacketsReceived;
        private const double HudRefreshSeconds = 1.0;
        private double _nextHudAt;
        private int _lastHudSignature = int.MinValue;
        private readonly List<(int ticketId, string recipeId, float remaining, float max)> _hudOrders =
            new List<(int, string, float, float)>();

        /// <summary>
        /// The guest's HUD shows the same orders, timer, score and result as the host.
        /// Sent whenever the board or ledger changes, plus once a second so order
        /// timers that the guest runs down locally stay corrected.
        /// </summary>
        private void SendMatchHudIfDue(double now)
        {
            var eng = _director != null ? _director.RecipeEngine : null;
            if (eng == null) return;
            var orders = eng.ActiveOrders;
            unchecked
            {
                int sig = 17;
                sig = sig * 31 + (int)_director.State;
                sig = sig * 31 + eng.BaseScoreEarned;
                sig = sig * 31 + eng.TipScoreEarned;
                sig = sig * 31 + eng.ExpiryDeductions;
                sig = sig * 31 + eng.ConsecutiveInOrderServes;
                sig = sig * 31 + eng.DeliveredCount;
                sig = sig * 31 + eng.ExpiredCount;
                for (int i = 0; i < orders.Count; i++) sig = sig * 31 + orders[i].ticketId;
                if (sig == _lastHudSignature && now < _nextHudAt) return;
                _lastHudSignature = sig;
            }
            _nextHudAt = now + HudRefreshSeconds;

            int capacity = 64;
            for (int i = 0; i < orders.Count; i++)
                capacity += 16 + 4 + 2 * (orders[i].recipe?.recipeId?.Length ?? 0);
            using var writer = new FastBufferWriter(capacity, Allocator.Temp);
            writer.WriteValueSafe((byte)1);
            writer.WriteValueSafe((byte)_director.State);
            writer.WriteValueSafe(_director.RemainingSeconds);
            writer.WriteValueSafe(eng.BaseScoreEarned);
            writer.WriteValueSafe(eng.TipScoreEarned);
            writer.WriteValueSafe(eng.ExpiryDeductions);
            writer.WriteValueSafe(eng.ConsecutiveInOrderServes);
            writer.WriteValueSafe(eng.DeliveredCount);
            writer.WriteValueSafe(eng.ExpiredCount);
            int count = Math.Min(orders.Count, 255);
            writer.WriteValueSafe((byte)count);
            for (int i = 0; i < count; i++)
            {
                var o = orders[i];
                writer.WriteValueSafe(o.ticketId);
                writer.WriteValueSafe(o.recipe?.recipeId ?? string.Empty);
                writer.WriteValueSafe(o.remainingSeconds);
                writer.WriteValueSafe(o.maxSeconds);
            }
            try
            {
                _room.SendMatchHud(_guestId, writer);
                ProbeHudPacketsSent++;
            }
            catch (Exception exception)
            {
                ReportSendFailure("match HUD", exception, (float)now);
            }
        }

        public void ReceiveMatchHud(FastBufferReader reader)
        {
            if (_isHost || _director == null) return;
            // Fixed header: version + state + remaining + 6 ints + count = 31 bytes.
            // A truncated packet is dropped before any value can be applied.
            if (reader.Length - reader.Position < 31) return;
            reader.ReadValueSafe(out byte version);
            if (version != 1) return;
            reader.ReadValueSafe(out byte state);
            reader.ReadValueSafe(out float remaining);
            reader.ReadValueSafe(out int baseScore);
            reader.ReadValueSafe(out int tipScore);
            reader.ReadValueSafe(out int expiry);
            reader.ReadValueSafe(out int consecutive);
            reader.ReadValueSafe(out int delivered);
            reader.ReadValueSafe(out int expired);
            reader.ReadValueSafe(out byte count);
            _hudOrders.Clear();
            for (int i = 0; i < count; i++)
            {
                // Minimum per order: ticketId + string length + orderRemaining + orderMax.
                if (reader.Length - reader.Position < 16) return;
                reader.ReadValueSafe(out int ticketId);
                reader.ReadValueSafe(out string recipeId);
                reader.ReadValueSafe(out float orderRemaining);
                reader.ReadValueSafe(out float orderMax);
                _hudOrders.Add((ticketId, recipeId, orderRemaining, orderMax));
            }
            ProbeHudPacketsReceived++;
            _director.RecipeEngine?.ApplyOnlineSnapshot(baseScore, tipScore, expiry, consecutive, delivered, expired, _hudOrders);
            _director.ApplyOnlineMatchClock(remaining);
            _director.ApplyOnlineMatchState((KitchenMatchState)state);
        }

        public void ReceiveDynamics(FastBufferReader reader)
        {
            if (_isHost || _director == null) return;
            if (reader.Length - reader.Position < 8) return;
            reader.ReadValueSafe(out byte version);
            if (version != 1) return;
            ProbeDynPacketsReceived++;
            reader.ReadValueSafe(out byte state);
            reader.ReadValueSafe(out float remaining);
            reader.ReadValueSafe(out ushort count);
            HostState = (KitchenMatchState)state;
            _director.ApplyOnlineMatchClock(remaining);
            // Only the start rides this unreliable channel; the end comes with the
            // final score on the reliable match HUD message.
            if (HostState == KitchenMatchState.Playing) _director.ApplyOnlineMatchState(HostState);
            float now = Time.unscaledTime;
            for (int i = 0; i < count; i++)
            {
                reader.ReadValueSafe(out byte[] pathBytes);
                reader.ReadValueSafe(out Vector3 position);
                reader.ReadValueSafe(out Quaternion rotation);
                reader.ReadValueSafe(out Vector3 scale);
                reader.ReadValueSafe(out byte active);
                string path = pathBytes == null || pathBytes.Length == 0 ? null : Encoding.UTF8.GetString(pathBytes);
                if (path == null) continue;
                var node = Resolve(path, now);
                if (node == null) continue;
                UpsertLive(node, position, rotation, scale, active != 0, now);
            }
        }

        /// <summary>
        /// Guest side of the station-progress stream: apply the host's
        /// quantized values presentation-only; the guest's own stations
        /// never advance these values locally.
        /// </summary>
        public void ReceiveStationProgress(FastBufferReader reader)
        {
            if (_isHost || _director == null) return;
            if (reader.Length - reader.Position < 3) return;
            reader.ReadValueSafe(out byte version);
            if (version != 1) return;
            ProbePacketsReceived++;
            reader.ReadValueSafe(out ushort stationCount);
            ProbeLastStationCount = stationCount;
            var stations = _director.Stations;
            for (int i = 0; i < stationCount; i++)
            {
                reader.ReadValueSafe(out byte index);
                reader.ReadValueSafe(out byte progress);
                reader.ReadValueSafe(out byte burn);
                if (index >= stations.Count) continue;
                var station = stations[index];
                if (station == null) continue;
                ProbeLastAppliedProgress = progress / 255f;
                ProbeLastAppliedBurn = burn / 255f;
                station.ApplyOnlineProgress(progress / 255f, burn / 255f);
            }
        }

        public void ReceiveFloorItems(FastBufferReader reader)
        {
            if (_isHost || _director == null) return;
            if (reader.Length - reader.Position < 3) return;
            reader.ReadValueSafe(out byte version);
            if (version != 1) return;
            reader.ReadValueSafe(out ushort count);
            var snapshot = new List<Oc2FloorItemState>();
            for (int i = 0; i < count; i++)
            {
                reader.ReadNetworkSerializable(out Oc2OnlineItem item);
                reader.ReadValueSafe(out Vector3 position);
                snapshot.Add(new Oc2FloorItemState { Item = item, Position = position });
            }
            ApplyFloorSnapshot(snapshot);
        }

        private Transform Resolve(string path, float now)
        {
            Transform node = null;
            if (!_byPath.TryGetValue(path, out node) || node == null)
            {
                if (now < _nextPathRebuildAt) return null;
                _nextPathRebuildAt = now + 1f;
                BuildScan();
                if (!_byPath.TryGetValue(path, out node) || node == null) return null;
            }
            // Guard against hierarchy drift: the final segment's name must
            // match the resolved node, otherwise the path meant something else.
            int slash = path.LastIndexOf('/');
            int hash = path.LastIndexOf('#');
            if (slash >= 0 && hash > slash)
            {
                string leafName = path.Substring(slash + 1, hash - slash - 1);
                if (node.name != leafName) return null;
            }
            return node;
        }

        private void UpsertLive(Transform node, Vector3 position, Quaternion rotation, Vector3 scale, bool active, float now)
        {
            var entry = new LiveState
            {
                Node = node,
                Position = position,
                Rotation = rotation,
                Scale = scale,
                Active = active,
                ReceivedAt = now,
            };
            for (int i = 0; i < _live.Count; i++)
            {
                if (_live[i].Node == node)
                {
                    _live[i] = entry;
                    return;
                }
            }
            _live.Add(entry);
        }

        /// <summary>
        /// Re-applies the freshest replicated transforms after all gameplay
        /// updates ran, so guest-side rig visuals track the host even though
        /// the guest's own rig Step never advances them.
        /// </summary>
        public void ApplyLive()
        {
            if (_isHost) return;
            if (_director != null && _director.State == KitchenMatchState.Playing)
                _director.RecipeEngine?.AdvanceOnlineOrderTimers(Time.deltaTime);
            float now = Time.unscaledTime;
            for (int i = _live.Count - 1; i >= 0; i--)
            {
                var entry = _live[i];
                if (entry.Node == null || now - entry.ReceivedAt > LiveSeconds)
                {
                    _live.RemoveAt(i);
                    continue;
                }
                entry.Node.localPosition = entry.Position;
                entry.Node.localRotation = entry.Rotation;
                entry.Node.localScale = entry.Scale;
                if (entry.Node.gameObject.activeSelf != entry.Active)
                    entry.Node.gameObject.SetActive(entry.Active);
            }
        }

        private void ApplyFloorSnapshot(List<Oc2FloorItemState> snapshot)
        {
            for (int i = _floorPresentation.Count - 1; i >= 0; i--)
                if (_floorPresentation[i] == null) _floorPresentation.RemoveAt(i);

            var kept = new List<KitchenFloorItem>();
            foreach (var entry in snapshot)
            {
                KitchenFloorItem match = null;
                float bestDistance = 1.0f;
                for (int i = 0; i < _floorPresentation.Count; i++)
                {
                    var candidate = _floorPresentation[i];
                    if (kept.Contains(candidate)) continue;
                    if (!Oc2OnlineItem.FromItem(candidate.Data).Equals(entry.Item)) continue;
                    float distance = Vector3.Distance(candidate.transform.position, entry.Position);
                    if (distance < bestDistance)
                    {
                        bestDistance = distance;
                        match = candidate;
                    }
                }
                if (match != null)
                {
                    if (Vector3.Distance(match.transform.position, entry.Position) > 0.02f)
                        match.transform.position = entry.Position;
                    kept.Add(match);
                }
                else
                {
                    var spawned = _director.SpawnFloorItem(entry.Item.ToItem(), entry.Position);
                    if (spawned != null) kept.Add(spawned);
                }
            }
            for (int i = 0; i < _floorPresentation.Count; i++)
            {
                var stale = _floorPresentation[i];
                if (!kept.Contains(stale) && stale != null) stale.TakeViewAndDestroy();
            }
            _floorPresentation.Clear();
            _floorPresentation.AddRange(kept);
        }
    }
}
