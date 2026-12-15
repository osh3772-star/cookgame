using System;
using System.Collections.Generic;
using System.Text;
using Unity.Collections;
using Unity.Netcode;
using UnityEngine;

namespace Overcooked
{
    internal enum Oc2RoomSignal : byte
    {
        GuestHello,
        GuestReady,
        HostReady,
        OpenMap,
        LoadKitchen,
        KitchenReady,
        SetRiding,
        // Minigame arena (design v3 6-6). Appended: values above are unchanged.
        LoadMinigame,     // host -> guest: data = rosters, stageId = stage
        MinigameReady,    // guest -> host: arena built
        ReturnToMap,      // host -> guest: back to the shared world map
    }

    internal sealed class Oc2OnlineRoom : IDisposable
    {
        private const string ControlMessage = "oc2-room-control-v2";
        private const string MoveMessage = "oc2-map-input-v1";
        private const string PoseMessage = "oc2-map-pose-v1";
        private const string DynamicsMessage = "oc2-dynamics-v1";
        private const string FloorItemsMessage = "oc2-floor-items-v1";
        private const string StationProgressMessage = "oc2-station-progress-v1";
        private const string MatchHudMessage = "oc2-match-hud-v1";
        private const int MoveSize = 2 * sizeof(float) + sizeof(byte);
        private const int PoseSize = 13 * sizeof(float) + 3 * sizeof(byte);

        /// <summary>Guest-side sink for host dynamics packets (Oc2OnlineDynamics).</summary>
        public Action<FastBufferReader> DynamicsHandler;

        /// <summary>Guest-side sink for host floor-item snapshots (Oc2OnlineDynamics).</summary>
        public Action<FastBufferReader> FloorItemsHandler;

        /// <summary>Guest-side sink for host station-progress packets (Oc2OnlineDynamics).</summary>
        public Action<FastBufferReader> StationProgressHandler;

        /// <summary>Guest-side sink for the host's orders / score / match state (Oc2OnlineDynamics).</summary>
        public Action<FastBufferReader> MatchHudHandler;

        private readonly NetworkManager _manager;
        private readonly CustomMessagingManager _messages;
        private readonly Oc2OnlineKitchen _kitchen;

        public Oc2OnlineRoom(NetworkManager manager, Oc2OnlineKitchen kitchen)
        {
            _manager = manager;
            _messages = manager.CustomMessagingManager;
            _kitchen = kitchen;
            _messages.RegisterNamedMessageHandler(ControlMessage, ReceiveControl);
            _messages.RegisterNamedMessageHandler(MoveMessage, ReceiveMove);
            _messages.RegisterNamedMessageHandler(PoseMessage, ReceivePose);
            _messages.RegisterNamedMessageHandler(DynamicsMessage, ReceiveDynamics);
            _messages.RegisterNamedMessageHandler(FloorItemsMessage, ReceiveFloorItems);
            _messages.RegisterNamedMessageHandler(StationProgressMessage, ReceiveStationProgress);
            _messages.RegisterNamedMessageHandler(MatchHudMessage, ReceiveMatchHud);
        }

        public void Dispose()
        {
            if (_manager == null || _manager.CustomMessagingManager != _messages) return;
            _messages.UnregisterNamedMessageHandler(ControlMessage);
            _messages.UnregisterNamedMessageHandler(MoveMessage);
            _messages.UnregisterNamedMessageHandler(PoseMessage);
            _messages.UnregisterNamedMessageHandler(DynamicsMessage);
            _messages.UnregisterNamedMessageHandler(FloorItemsMessage);
            _messages.UnregisterNamedMessageHandler(StationProgressMessage);
            _messages.UnregisterNamedMessageHandler(MatchHudMessage);
        }

        /// <summary>
        /// Room control signal. v2 carries an optional stage id (UTF-8) so the
        /// stage the host picked on the world map reaches the guest atomically
        /// with the signal that needs it (LoadKitchen).
        /// </summary>
        public void SendSignal(ulong receiver, Oc2RoomSignal signal, int data = 0, string stageId = null)
        {
            byte[] stageBytes = string.IsNullOrEmpty(stageId) ? Array.Empty<byte>() : Encoding.UTF8.GetBytes(stageId);
            using var writer = new FastBufferWriter(16 + stageBytes.Length, Allocator.Temp);
            writer.WriteValueSafe((byte)signal);
            writer.WriteValueSafe(data);
            writer.WriteValueSafe(stageBytes);
            _messages.SendNamedMessage(ControlMessage, receiver, writer, NetworkDelivery.ReliableSequenced);
        }

        /// <summary>
        /// One dynamics packet: match clock header + the dynamic transforms
        /// that changed on the host. Unreliable-sequenced; the sender keeps
        /// re-sending recent changes so drops self-heal. The caller budgets
        /// the entry list (Oc2OnlineDynamics.MaxDynamicsPacketBytes):
        /// above 1264 bytes SendNamedMessage throws OverflowException and
        /// NGO drops the packet whole.
        /// </summary>
        public void SendDynamics(ulong receiver, byte hostState, float remainingSeconds, List<Oc2DynamicTransform> entries)
        {
            int capacity = 64;
            for (int i = 0; i < entries.Count; i++) capacity += 96 + Encoding.UTF8.GetByteCount(entries[i].Path);
            using var writer = new FastBufferWriter(capacity, Allocator.Temp);
            writer.WriteValueSafe((byte)1);
            writer.WriteValueSafe(hostState);
            writer.WriteValueSafe(remainingSeconds);
            writer.WriteValueSafe((ushort)entries.Count);
            for (int i = 0; i < entries.Count; i++)
            {
                var entry = entries[i];
                writer.WriteValueSafe(Encoding.UTF8.GetBytes(entry.Path));
                writer.WriteValueSafe(entry.Position);
                writer.WriteValueSafe(entry.Rotation);
                writer.WriteValueSafe(entry.Scale);
                writer.WriteValueSafe((byte)(entry.Active ? 1 : 0));
            }
            // Recorded before the send so probe snapshots show the real
            // serialized size even if the send itself is refused.
            Oc2OnlineDynamics.ProbeDynLastPacketBytes = writer.Length;
            _messages.SendNamedMessage(DynamicsMessage, receiver, writer, NetworkDelivery.UnreliableSequenced);
        }

        /// <summary>
        /// One station-progress packet: the stations whose quantized cooking
        /// / overcook progress changed on the host (3 bytes per station).
        /// This rides its own message, NOT the dynamics packet: unreliable
        /// delivery caps a message at ~1.2 KB and the transform stream can
        /// legitimately exceed that on animated stages, which would take
        /// the progress values down with it. Unreliable-sequenced; the
        /// sender re-sends recent changes so drops self-heal.
        /// </summary>
        public void SendStationProgress(ulong receiver, List<Oc2StationProgress> entries)
        {
            using var writer = new FastBufferWriter(8 + entries.Count * 3, Allocator.Temp);
            writer.WriteValueSafe((byte)1);
            writer.WriteValueSafe((ushort)entries.Count);
            for (int i = 0; i < entries.Count; i++)
            {
                var entry = entries[i];
                writer.WriteValueSafe(entry.Index);
                writer.WriteValueSafe(entry.Progress);
                writer.WriteValueSafe(entry.Burn);
            }
            _messages.SendNamedMessage(StationProgressMessage, receiver, writer, NetworkDelivery.UnreliableSequenced);
        }

        /// <summary>Full floor-item snapshot; reliable so reconciles always land.</summary>
        public void SendFloorItems(ulong receiver, List<Oc2FloorItemState> items)
        {
            using var writer = new FastBufferWriter(64 + items.Count * 256, Allocator.Temp);
            writer.WriteValueSafe((byte)1);
            writer.WriteValueSafe((ushort)items.Count);
            for (int i = 0; i < items.Count; i++)
            {
                writer.WriteNetworkSerializable(items[i].Item);
                writer.WriteValueSafe(items[i].Position);
            }
            _messages.SendNamedMessage(FloorItemsMessage, receiver, writer, NetworkDelivery.ReliableSequenced);
        }

        public void SendMove(Vector2 move, bool boost)
        {
            using var writer = new FastBufferWriter(MoveSize, Allocator.Temp);
            writer.WriteValueSafe(move);
            writer.WriteValueSafe((byte)(boost ? 1 : 0));
            _messages.SendNamedMessage(MoveMessage, NetworkManager.ServerClientId, writer, NetworkDelivery.UnreliableSequenced);
        }

        public void SendPose(ulong receiver, Oc2OnlineMap map)
        {
            var truck = map.Truck;
            using var writer = new FastBufferWriter(PoseSize, Allocator.Temp);
            writer.WriteValueSafe(truck.transform.position);
            writer.WriteValueSafe(truck.YawDeg);
            writer.WriteValueSafe(truck.Speed);
            writer.WriteValueSafe((byte)(truck.OnWaterLane ? 1 : 0));
            WriteRider(writer, map.HostRider);
            WriteRider(writer, map.GuestRider);
            _messages.SendNamedMessage(PoseMessage, receiver, writer, NetworkDelivery.UnreliableSequenced);
        }

        private static void WriteRider(FastBufferWriter writer, Oc2MapRiderPose rider)
        {
            writer.WriteValueSafe(rider.Position);
            writer.WriteValueSafe(rider.Yaw);
            writer.WriteValueSafe((byte)(rider.Riding ? 1 : 0));
        }

        private static Oc2MapRiderPose ReadRider(ref FastBufferReader reader)
        {
            reader.ReadValueSafe(out Vector3 position);
            reader.ReadValueSafe(out float yaw);
            reader.ReadValueSafe(out byte riding);
            return new Oc2MapRiderPose(position, yaw, riding != 0);
        }

        private void ReceiveControl(ulong sender, FastBufferReader reader)
        {
            if (reader.Length - reader.Position < sizeof(byte) + sizeof(int)) return;
            reader.ReadValueSafe(out byte value);
            reader.ReadValueSafe(out int data);
            reader.ReadValueSafe(out byte[] stageBytes);
            string stageId = stageBytes == null || stageBytes.Length == 0 ? null : Encoding.UTF8.GetString(stageBytes);
            var signal = (Oc2RoomSignal)value;
            if (_manager.IsHost && sender != NetworkManager.ServerClientId && _manager.ConnectedClients.ContainsKey(sender))
            {
                // Only the signals a guest is allowed to send reach the
                // kitchen: host-only control signals and undefined values
                // are dropped here.
                if (signal is Oc2RoomSignal.GuestHello or Oc2RoomSignal.GuestReady or Oc2RoomSignal.KitchenReady
                    or Oc2RoomSignal.MinigameReady or Oc2RoomSignal.SetRiding)
                    _kitchen.OnGuestSignal(sender, signal, data);
            }
            else if (!_manager.IsHost && sender == NetworkManager.ServerClientId)
                _kitchen.OnHostSignal(signal, data, stageId);
        }

        private void ReceiveDynamics(ulong sender, FastBufferReader reader)
        {
            if (_manager.IsHost || sender != NetworkManager.ServerClientId) return;
            DynamicsHandler?.Invoke(reader);
        }

        private void ReceiveFloorItems(ulong sender, FastBufferReader reader)
        {
            if (_manager.IsHost || sender != NetworkManager.ServerClientId) return;
            FloorItemsHandler?.Invoke(reader);
        }

        /// <summary>Host -> guest, reliable: orders, score ledger and match state (small, sent on change).</summary>
        public void SendMatchHud(ulong receiver, FastBufferWriter writer)
            => _messages.SendNamedMessage(MatchHudMessage, receiver, writer, NetworkDelivery.ReliableSequenced);

        private void ReceiveMatchHud(ulong sender, FastBufferReader reader)
        {
            if (_manager.IsHost || sender != NetworkManager.ServerClientId) return;
            MatchHudHandler?.Invoke(reader);
        }

        private void ReceiveStationProgress(ulong sender, FastBufferReader reader)
        {
            if (_manager.IsHost || sender != NetworkManager.ServerClientId) return;
            StationProgressHandler?.Invoke(reader);
        }

        private void ReceiveMove(ulong sender, FastBufferReader reader)
        {
            if (!_manager.IsHost || reader.Length - reader.Position != MoveSize) return;
            reader.ReadValueSafe(out Vector2 move);
            reader.ReadValueSafe(out byte boost);
            _kitchen.OnGuestMove(sender, move, boost != 0);
        }

        private void ReceivePose(ulong sender, FastBufferReader reader)
        {
            if (_manager.IsHost || sender != NetworkManager.ServerClientId || reader.Length - reader.Position != PoseSize) return;

            reader.ReadValueSafe(out Vector3 position);
            reader.ReadValueSafe(out float yaw);
            reader.ReadValueSafe(out float speed);
            reader.ReadValueSafe(out byte water);
            var host = ReadRider(ref reader);
            var guest = ReadRider(ref reader);
            _kitchen.OnSharedTruckPose(position, yaw, speed, water != 0, host, guest);
        }
    }
}
