using System;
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
    }

    internal sealed class Oc2OnlineRoom : IDisposable
    {
        private const string ControlMessage = "oc2-room-control-v1";
        private const string MoveMessage = "oc2-map-input-v1";
        private const string PoseMessage = "oc2-map-pose-v1";
        private const int SignalSize = sizeof(byte) + sizeof(int);
        private const int MoveSize = 2 * sizeof(float) + sizeof(byte);
        private const int PoseSize = 13 * sizeof(float) + 3 * sizeof(byte);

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
        }

        public void Dispose()
        {
            if (_manager == null || _manager.CustomMessagingManager != _messages) return;
            _messages.UnregisterNamedMessageHandler(ControlMessage);
            _messages.UnregisterNamedMessageHandler(MoveMessage);
            _messages.UnregisterNamedMessageHandler(PoseMessage);
        }

        public void SendSignal(ulong receiver, Oc2RoomSignal signal, int data = 0)
        {
            using var writer = new FastBufferWriter(SignalSize, Allocator.Temp);
            writer.WriteValueSafe((byte)signal);
            writer.WriteValueSafe(data);
            _messages.SendNamedMessage(ControlMessage, receiver, writer, NetworkDelivery.ReliableSequenced);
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
            if (reader.Length - reader.Position != SignalSize) return;
            reader.ReadValueSafe(out byte value);
            reader.ReadValueSafe(out int data);
            var signal = (Oc2RoomSignal)value;
            if (_manager.IsHost && sender != NetworkManager.ServerClientId && _manager.ConnectedClients.ContainsKey(sender))
                _kitchen.OnGuestSignal(sender, signal, data);
            else if (!_manager.IsHost && sender == NetworkManager.ServerClientId)
                _kitchen.OnHostSignal(signal, data);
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
