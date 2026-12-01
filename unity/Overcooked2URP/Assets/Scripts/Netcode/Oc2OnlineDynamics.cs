using System;
using System.Collections.Generic;
using System.Text;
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
        }

        private SentState[] _sent;
        private readonly List<Oc2DynamicTransform> _packet = new List<Oc2DynamicTransform>();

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
            if (_root == null) return;
            ScanRecursive(_root, string.Empty);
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
            if (!_isHost || _root == null || _sent == null) return;
            double now = Time.unscaledTimeAsDouble;
            if (now >= _nextSendAt)
            {
                _nextSendAt = now + SendInterval;
                SendDynamics((float)now);
            }
            if (now >= _nextFloorAt)
            {
                _nextFloorAt = now + FloorInterval;
                SendFloorItems(now);
            }
        }

        private static SentState Capture(Transform node, float changedAt) => new SentState
        {
            Position = node.localPosition,
            Rotation = node.localRotation,
            Scale = node.localScale,
            Active = node.gameObject.activeSelf,
            ChangedAt = changedAt,
        };

        private void SendDynamics(float now)
        {
            _packet.Clear();
            for (int i = 0; i < _nodes.Count && _packet.Count < MaxEntriesPerPacket; i++)
            {
                var node = _nodes[i];
                if (node == null) continue;
                var sent = _sent[i];
                bool changed = (node.localPosition - sent.Position).sqrMagnitude > 1e-8f
                    || Quaternion.Angle(node.localRotation, sent.Rotation) > 0.05f
                    || (node.localScale - sent.Scale).sqrMagnitude > 1e-8f
                    || node.gameObject.activeSelf != sent.Active;
                if (changed)
                {
                    sent = Capture(node, now);
                    _sent[i] = sent;
                }
                // Re-send for a short window after each change: the channel
                // is unreliable-sequenced, and this makes drops self-heal.
                if (changed || now - sent.ChangedAt <= ResendSeconds)
                {
                    _packet.Add(new Oc2DynamicTransform
                    {
                        Path = _paths[i],
                        Position = node.localPosition,
                        Rotation = node.localRotation,
                        Scale = node.localScale,
                        Active = node.gameObject.activeSelf,
                    });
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
            _room.SendDynamics(_guestId, (byte)_director.State, _director.RemainingSeconds, _packet);
        }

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

        public void ReceiveDynamics(FastBufferReader reader)
        {
            if (_isHost) return;
            if (reader.Length - reader.Position < 8) return;
            reader.ReadValueSafe(out byte version);
            if (version != 1) return;
            reader.ReadValueSafe(out byte state);
            reader.ReadValueSafe(out float remaining);
            reader.ReadValueSafe(out ushort count);
            HostState = (KitchenMatchState)state;
            _director.ApplyOnlineMatchClock(remaining);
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
            if (_isHost) return;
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
            if (_isHost) return;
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
