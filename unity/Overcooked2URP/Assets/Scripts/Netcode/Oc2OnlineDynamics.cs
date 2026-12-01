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
            _room.SendDynamics(_guestId, (byte)_director.State, _director.RemainingSeconds, _packet);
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
