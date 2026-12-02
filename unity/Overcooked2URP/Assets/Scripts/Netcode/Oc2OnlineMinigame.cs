using System;
using Overcooked.Minigame;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Online transport for the minigame arena (design v3 §6-3). Three named
    /// messages, separate from the kitchen channels:
    ///   oc2-mg-frame-v1  host → guest  UnreliableSequenced  full snapshot (≤ 634 B)
    ///   oc2-mg-event-v1  host → guest  ReliableSequenced    feedback events
    ///   oc2-mg-input-v1  guest → host  UnreliableSequenced  input + press counters
    /// Room flow (load, ready barrier, return to map, leave) rides the
    /// existing room control channel through Oc2OnlineKitchen. No
    /// NetworkObject is spawned — the arena is built locally on both sides
    /// from the same stage id and only state travels.
    /// </summary>
    internal sealed class Oc2OnlineMinigame : IMinigameNetLink, IDisposable
    {
        private const string FrameMessage = "oc2-mg-frame-v1";
        private const string EventMessage = "oc2-mg-event-v1";
        private const string InputMessage = "oc2-mg-input-v1";
        private const int MaxPayload = 1200;

        private readonly NetworkManager _manager;
        private readonly CustomMessagingManager _messages;
        private readonly Oc2OnlineRoom _room;
        private readonly Oc2OnlineKitchen _owner;
        private readonly ulong _peer;
        private byte[] _rx = new byte[MaxPayload];
        private bool _disposed;

        public bool IsHost { get; }
        public int LocalSlot => IsHost ? 0 : 1;
        public int HostRoster { get; }
        public int GuestRoster { get; }
        public bool PeerReady { get; private set; }
        public bool PeerPresent { get; private set; } = true;

        public event Action<byte[], int> FrameReceived;
        public event Action<byte[], int> EventsReceived;
        public event Action<byte[], int> InputReceived;
        public event Action PeerLeft;

        public Oc2OnlineMinigame(NetworkManager manager, Oc2OnlineRoom room, Oc2OnlineKitchen owner, bool isHost, ulong peer,
            int hostRoster, int guestRoster)
        {
            _manager = manager;
            _messages = manager.CustomMessagingManager;
            _room = room;
            _owner = owner;
            _peer = peer;
            IsHost = isHost;
            HostRoster = hostRoster;
            GuestRoster = guestRoster;
            _messages.RegisterNamedMessageHandler(FrameMessage, OnFrame);
            _messages.RegisterNamedMessageHandler(EventMessage, OnEvents);
            _messages.RegisterNamedMessageHandler(InputMessage, OnInput);
        }

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            FrameReceived = null;
            EventsReceived = null;
            InputReceived = null;
            PeerLeft = null;
            if (_manager == null || _manager.CustomMessagingManager != _messages) return;
            _messages.UnregisterNamedMessageHandler(FrameMessage);
            _messages.UnregisterNamedMessageHandler(EventMessage);
            _messages.UnregisterNamedMessageHandler(InputMessage);
        }

        // ---- sending ---------------------------------------------------------

        public void SendFrame(byte[] data, int length)
        {
            if (IsHost) Send(FrameMessage, _peer, data, length, NetworkDelivery.UnreliableSequenced);
        }

        public void SendEvents(byte[] data, int length)
        {
            if (IsHost) Send(EventMessage, _peer, data, length, NetworkDelivery.ReliableSequenced);
        }

        public void SendInput(byte[] data, int length)
        {
            if (!IsHost) Send(InputMessage, NetworkManager.ServerClientId, data, length, NetworkDelivery.UnreliableSequenced);
        }

        private void Send(string name, ulong to, byte[] data, int length, NetworkDelivery delivery)
        {
            if (_disposed || !PeerPresent || _manager == null || !_manager.IsListening || length <= 0 || length > MaxPayload) return;
            try
            {
                using var writer = new FastBufferWriter(length + 8, Allocator.Temp);
                writer.WriteValueSafe((ushort)length);
                writer.WriteBytesSafe(data, length);
                _messages.SendNamedMessage(name, to, writer, delivery);
            }
            catch (Exception ex)
            {
                // A send must never take the match down (e.g. the peer dropped this frame).
                Debug.LogWarning($"[Oc2OnlineMinigame] {name} send failed: {ex.GetType().Name}: {ex.Message}");
            }
        }

        // ---- receiving -------------------------------------------------------

        private bool ReadPayload(FastBufferReader reader, out int length)
        {
            length = 0;
            if (reader.Length - reader.Position < sizeof(ushort)) return false;
            reader.ReadValueSafe(out ushort len);
            if (len == 0 || len > MaxPayload || reader.Length - reader.Position < len) return false;
            reader.ReadBytesSafe(ref _rx, len);
            length = len;
            return true;
        }

        private void OnFrame(ulong sender, FastBufferReader reader)
        {
            if (IsHost || sender != NetworkManager.ServerClientId || !ReadPayload(reader, out int len)) return;
            FrameReceived?.Invoke(_rx, len);
        }

        private void OnEvents(ulong sender, FastBufferReader reader)
        {
            if (IsHost || sender != NetworkManager.ServerClientId || !ReadPayload(reader, out int len)) return;
            EventsReceived?.Invoke(_rx, len);
        }

        private void OnInput(ulong sender, FastBufferReader reader)
        {
            if (!IsHost || sender != _peer || !ReadPayload(reader, out int len)) return;
            InputReceived?.Invoke(_rx, len);
        }

        // ---- room flow -------------------------------------------------------

        public void ReportReady()
        {
            if (!IsHost && !_disposed) _room.SendSignal(NetworkManager.ServerClientId, Oc2RoomSignal.MinigameReady);
        }

        public void RequestReturnToMap()
        {
            if (IsHost) _owner.HostReturnToMapFromMinigame();
        }

        public void Leave() => _owner.LeaveFromMinigame();

        internal void MarkPeerReady() => PeerReady = true;

        internal void MarkPeerLeft()
        {
            if (!PeerPresent) return;
            PeerPresent = false;
            PeerLeft?.Invoke();
        }
    }
}
