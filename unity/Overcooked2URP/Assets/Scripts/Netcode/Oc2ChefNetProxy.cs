using System;
using Unity.Netcode;
using UnityEngine;

namespace Overcooked
{
    [RequireComponent(typeof(NetworkObject))]
    public sealed class Oc2ChefNetProxy : NetworkBehaviour
    {
        private const double InputInterval = 1.0 / 30.0;
        private const double InputTimeout = 0.25;
        private readonly NetworkVariable<int> _chefIndex = new NetworkVariable<int>(-1);
        private readonly NetworkVariable<ChefState> _state = new NetworkVariable<ChefState>();
        private NetworkList<Oc2OnlineItem> _stations;

        private KitchenMatchDirector _director;
        private ChefController _chef;
        private int _serverChefIndex = -1;
        private double _nextInputTime;
        private double _lastMotionTime = double.NegativeInfinity;
        private uint _outgoingSequence;
        private uint _latestMotionSequence;
        private ChefPadState _motion;
        private bool _readySent;
        private bool _initialPose;
        private Oc2OnlineItem _appliedHeld;
        private Oc2OnlineItem[] _appliedStations;

        [Flags]
        private enum Buttons : byte
        {
            None = 0,
            DashHeld = 1,
            WorkHeld = 2,
            Dash = 4,
            Interact = 8,
            Work = 16,
        }

        private void Awake()
        {
            _stations = new NetworkList<Oc2OnlineItem>();
        }

        internal void Assign(KitchenMatchDirector director, int chefIndex)
        {
            if (director == null) throw new ArgumentNullException(nameof(director));
            if (director.Chefs == null || chefIndex < 0 || chefIndex >= director.Chefs.Count) throw new ArgumentOutOfRangeException(nameof(chefIndex));
            _director = director;
            _serverChefIndex = chefIndex;
            _chef = director.Chefs[chefIndex];
        }

        public override void OnNetworkSpawn()
        {
            if (!IsServer) return;

            // A new session restarts the client's motion sequence: stale state
            // from the previous session would reject the new client's packets.
            _latestMotionSequence = 0;
            _chefIndex.Value = _serverChefIndex;
            PublishState();
        }

        private void LateUpdate()
        {
            if (!IsSpawned || _chefIndex.Value < 0) return;

            if (IsServer)
            {
                PublishState();
                return;
            }

            var kitchen = Oc2OnlineKitchen.Instance;
            if (kitchen == null || !BindClientChef(kitchen.Director)) return;

            ApplyPresentation();
            if (IsOwner && _chefIndex.Value == 1 && kitchen.ClientJoined)
                SendLocalInput(kitchen);
        }

        private bool BindClientChef(KitchenMatchDirector director)
        {
            if (_chef != null) return true;
            if (director == null || _chefIndex.Value >= director.Chefs.Count) return false;

            _director = director;
            _chef = director.Chefs[_chefIndex.Value];
            return _chef != null;
        }

        private void PublishState()
        {
            if (_chef == null) return;

            var pose = _chef.transform;
            _state.Value = new ChefState
            {
                Position = pose.position,
                Yaw = pose.eulerAngles.y,
                Held = Oc2OnlineItem.FromItem(_chef.HeldData),
            };

            if (_serverChefIndex != 0) return;

            for (int i = 0; i < _director.Stations.Count; i++)
            {
                var next = Oc2OnlineItem.FromItem(_director.Stations[i].Item);
                if (i == _stations.Count)
                    _stations.Add(next);
                else if (!_stations[i].Equals(next))
                    _stations[i] = next;
            }
        }

        private void ApplyPresentation()
        {
            ChefState state = _state.Value;
            Transform display = _chef.transform;
            float t = _initialPose ? 1f - Mathf.Exp(-24f * Time.unscaledDeltaTime) : 1f;
            _chef.ApplyOnlinePose(Vector3.Lerp(display.position, state.Position, t),
                Mathf.LerpAngle(display.eulerAngles.y, state.Yaw, t));
            if (!_initialPose || !_appliedHeld.Equals(state.Held))
            {
                _chef.ApplyOnlineHeldItem(state.Held.ToItem());
                _appliedHeld = state.Held;
                _initialPose = true;
            }

            if (_chefIndex.Value != 0 || _stations.Count != _director.Stations.Count) return;

            if (_appliedStations == null || _appliedStations.Length != _stations.Count)
            {
                _appliedStations = new Oc2OnlineItem[_stations.Count];
                for (int i = 0; i < _stations.Count; i++)
                    ApplyStationItem(i, _stations[i]);
                return;
            }

            for (int i = 0; i < _stations.Count; i++)
            {
                var item = _stations[i];
                if (!_appliedStations[i].Equals(item))
                    ApplyStationItem(i, item);
            }
        }

        private void ApplyStationItem(int index, Oc2OnlineItem item)
        {
            _director.Stations[index].SetItemData(item.ToItem());
            _appliedStations[index] = item;
        }

        private void SendLocalInput(Oc2OnlineKitchen kitchen)
        {
            if (!_readySent)
            {
                ReadyRpc();
                _readySent = true;
            }

            ChefPadState input = kitchen.ReadLocalInput();
            double now = Time.unscaledTimeAsDouble;
            if (now >= _nextInputTime)
            {
                _nextInputTime = now + InputInterval;
                Buttons held = Buttons.None;
                if (input.dashHeld) held |= Buttons.DashHeld;
                if (input.workHeld) held |= Buttons.WorkHeld;
                SubmitMotionRpc(input.move, held, ++_outgoingSequence);
            }

            Buttons pressed = Buttons.None;
            if (input.dashPressed) pressed |= Buttons.Dash;
            if (input.interactPressed) pressed |= Buttons.Interact;
            if (input.workPressed) pressed |= Buttons.Work;
            if (pressed != Buttons.None) SubmitActionsRpc(pressed);
        }

        [Rpc(SendTo.Server, InvokePermission = RpcInvokePermission.Owner)]
        private void ReadyRpc(RpcParams rpcParams = default)
        {
            if (IsRemoteChefOwner(rpcParams))
                Oc2OnlineKitchen.Instance?.OnPeerReady(rpcParams.Receive.SenderClientId);
        }

        [Rpc(SendTo.Server, InvokePermission = RpcInvokePermission.Owner, Delivery = RpcDelivery.Unreliable)]
        private void SubmitMotionRpc(Vector2 move, Buttons held, uint sequence, RpcParams rpcParams = default)
        {
            if (!IsRemoteChefOwner(rpcParams) || unchecked((int)(sequence - _latestMotionSequence)) <= 0)
                return;
            if (!float.IsFinite(move.x) || !float.IsFinite(move.y)) return;

            _latestMotionSequence = sequence;
            _lastMotionTime = Time.unscaledTimeAsDouble;
            _motion = new ChefPadState
            {
                move = Vector2.ClampMagnitude(move, 1f),
                dashHeld = (held & Buttons.DashHeld) != 0,
                workHeld = (held & Buttons.WorkHeld) != 0,
            };
            _chef.PushOnlineRemoteInput(_motion);
        }

        [Rpc(SendTo.Server, InvokePermission = RpcInvokePermission.Owner)]
        private void SubmitActionsRpc(Buttons pressed, RpcParams rpcParams = default)
        {
            if (!IsRemoteChefOwner(rpcParams)) return;

            ChefPadState input = Time.unscaledTimeAsDouble - _lastMotionTime <= InputTimeout
                ? _motion : default;
            input.dashPressed = (pressed & Buttons.Dash) != 0;
            input.interactPressed = (pressed & Buttons.Interact) != 0;
            input.workPressed = (pressed & Buttons.Work) != 0;
            _chef.PushOnlineRemoteInput(input);
        }

        private bool IsRemoteChefOwner(RpcParams rpcParams)
        {
            return IsServer && _chef != null && _serverChefIndex == 1 &&
                rpcParams.Receive.SenderClientId == OwnerClientId && OwnerClientId != Unity.Netcode.NetworkManager.ServerClientId;
        }

        private struct ChefState : INetworkSerializable, IEquatable<ChefState>
        {
            public Vector3 Position;
            public float Yaw;
            public Oc2OnlineItem Held;

            public bool Equals(ChefState other) =>
                Position.Equals(other.Position) && Yaw.Equals(other.Yaw) && Held.Equals(other.Held);

            public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
            {
                serializer.SerializeValue(ref Position);
                serializer.SerializeValue(ref Yaw);
                serializer.SerializeValue(ref Held);
            }
        }
    }
}
