using UnityEngine;

namespace Overcooked
{
    internal readonly struct Oc2MapRiderPose
    {
        public readonly Vector3 Position;
        public readonly float Yaw;
        public readonly bool Riding;

        public Oc2MapRiderPose(Vector3 position, float yaw, bool riding)
        {
            Position = position;
            Yaw = yaw;
            Riding = riding;
        }

        public Oc2MapRiderPose Interpolate(Oc2MapRiderPose target, float blend) =>
            target.Riding || Riding ? target : new Oc2MapRiderPose(
                Vector3.Lerp(Position, target.Position, blend),
                Mathf.LerpAngle(Yaw, target.Yaw, blend), false);
    }

    internal sealed class Oc2OnlineMap
    {
        private const float WalkSpeed = 3.5f;
        private const float BoardRadius = 2.2f;
        private const float MaxBoardingSpeed = 0.6f;
        private static readonly float[] ExitAngles = { -90f, 90f, 180f, 0f };

        private readonly WorldMapDirector _world;
        private readonly Transform[] _chefs = new Transform[2];
        private readonly ChefProceduralMotion[] _motions = new ChefProceduralMotion[2];
        private readonly Vector3[] _lastPositions = new Vector3[2];
        private readonly Oc2MapRiderPose[] _riders = new Oc2MapRiderPose[2];
        private readonly int _localSlot;
        private Vector2 _guestMove;
        private bool _guestBoost;
        private double _guestMoveAt;

        public WorldMapTruckController Truck => _world.Truck;
        public Oc2MapRiderPose HostRider => _riders[0];
        public Oc2MapRiderPose GuestRider => _riders[1];
        public bool LocalRiding => _riders[_localSlot].Riding;
        public bool CanBoard => LocalRiding || CanBoardTruck(_riders[_localSlot]);
        public bool CanExit => !Truck.OnWaterLane && Truck.Speed <= MaxBoardingSpeed;

        public Oc2OnlineMap(WorldMapDirector world, bool isHost, int hostRoster, int guestRoster)
        {
            _world = world;
            _localSlot = isHost ? 0 : 1;
            var avatars = new GameObject("OnlineMapChefs");
            avatars.transform.SetParent(world.transform, false);
            BuildChef(0, hostRoster, avatars.transform);
            BuildChef(1, guestRoster, avatars.transform);
        }

        private void BuildChef(int slot, int roster, Transform parent)
        {
            var avatar = new GameObject("OnlineMapChef" + (slot + 1)).transform;
            avatar.SetParent(parent, false);
            var visual = new GameObject("Visual").transform;
            visual.SetParent(avatar, false);
            WorldMapHudView.BuildChefModelInstance(_world.catalog, roster, visual);
            _motions[slot] = avatar.gameObject.AddComponent<ChefProceduralMotion>();
            _motions[slot].Bind(visual, null);
            avatar.gameObject.SetActive(false);
            _chefs[slot] = avatar;
            _riders[slot] = new Oc2MapRiderPose(Truck.transform.position, Truck.YawDeg, true);
        }

        public void ReceiveGuestMove(Vector2 move, bool boost)
        {
            if (!float.IsFinite(move.x) || !float.IsFinite(move.y)) return;
            _guestMove = Vector2.ClampMagnitude(move, 1f);
            _guestBoost = boost;
            _guestMoveAt = Time.unscaledTimeAsDouble;
        }

        public void StepHost(float dt, Vector2 hostMove, bool hostBoost)
        {
            bool recent = Time.unscaledTimeAsDouble - _guestMoveAt < 0.25;
            Vector2 guestMove = recent ? _guestMove : Vector2.zero;
            Vector2 drive = Vector2.zero;
            bool boost = false;
            if (HostRider.Riding)
            {
                drive = hostMove;
                boost = hostBoost;
            }
            else Walk(0, hostMove, dt);

            if (GuestRider.Riding)
            {
                drive += guestMove;
                boost |= recent && _guestBoost;
            }
            else Walk(1, guestMove, dt);

            Truck.SetSharedDrivingInput(drive, boost);
        }

        private void Walk(int slot, Vector2 move, float dt)
        {
            if (move.sqrMagnitude < 0.01f) return;
            var current = _riders[slot];
            var target = current.Position + new Vector3(move.x, 0f, move.y) * (WalkSpeed * dt);
            float yaw = Mathf.MoveTowardsAngle(current.Yaw, Mathf.Atan2(move.x, move.y) * Mathf.Rad2Deg, 720f * dt);
            if (!TryGetLandPoint(target, current.Position.y, out var ground))
                ground = current.Position;
            ShowRider(slot, new Oc2MapRiderPose(ground, yaw, false));
        }

        public void ToggleRide(int slot) => SetRiding(slot, !_riders[slot].Riding);

        public void SetRiding(int slot, bool riding)
        {
            if (slot < 0 || slot >= _riders.Length) return;
            var current = _riders[slot];
            if (current.Riding == riding) return;
            if (current.Riding)
            {
                if (!CanExit || !TryGetExit(slot, out var exit)) return;
                ShowRider(slot, new Oc2MapRiderPose(exit, Truck.YawDeg, false));
            }
            else if (CanBoardTruck(current))
            {
                ShowRider(slot, new Oc2MapRiderPose(Truck.transform.position, Truck.YawDeg, true));
            }
        }

        private bool CanBoardTruck(Oc2MapRiderPose rider)
        {
            if (!CanExit) return false;
            Vector3 offset = rider.Position - Truck.transform.position;
            return Mathf.Abs(offset.y) < 1f && offset.x * offset.x + offset.z * offset.z <= BoardRadius * BoardRadius;
        }

        private bool TryGetExit(int slot, out Vector3 exit)
        {
            Vector3 truckPosition = Truck.transform.position;
            foreach (float angle in ExitAngles)
            {
                float side = slot == 0 ? angle : -angle;
                Vector3 offset = Quaternion.Euler(0f, Truck.YawDeg + side, 0f) * Vector3.forward * 1.35f;
                if (!TryGetLandPoint(truckPosition + offset, truckPosition.y, out exit)) continue;
                if ((!HostRider.Riding && (exit - HostRider.Position).sqrMagnitude < 0.75f) ||
                    (!GuestRider.Riding && (exit - GuestRider.Position).sqrMagnitude < 0.75f))
                    continue;
                return true;
            }
            exit = default;
            return false;
        }

        private bool TryGetLandPoint(Vector3 position, float fromHeight, out Vector3 ground)
        {
            var clamped = _world.Sampler.ClampXZ(position.x, position.z);
            var sample = _world.Sampler.Sample(clamped.x, clamped.y);
            ground = new Vector3(clamped.x, sample.heightY, clamped.y);
            return sample.IsDrivable && !sample.IsWaterLane && Mathf.Abs(sample.heightY - fromHeight) < 0.75f;
        }

        private static bool IsFinite(Vector3 v) => float.IsFinite(v.x) && float.IsFinite(v.y) && float.IsFinite(v.z);

        public void ApplyReplica(Vector3 position, float yaw, float speed, bool onWater,
            Oc2MapRiderPose host, Oc2MapRiderPose guest, float blend)
        {
            if (!IsFinite(position) || !float.IsFinite(yaw) || !float.IsFinite(speed) || !float.IsFinite(blend)
                || !IsFinite(host.Position) || !float.IsFinite(host.Yaw)
                || !IsFinite(guest.Position) || !float.IsFinite(guest.Yaw)) return;
            Truck.ApplyOnlinePose(position, yaw, speed, onWater, blend);
            ShowRider(0, HostRider.Interpolate(host, blend));
            ShowRider(1, GuestRider.Interpolate(guest, blend));
        }

        public void AnimateRiders(float dt)
        {
            if (dt <= 0f) return;
            for (int slot = 0; slot < _riders.Length; slot++)
            {
                if (_riders[slot].Riding) continue;
                Vector3 position = _chefs[slot].position;
                Vector3 velocity = (position - _lastPositions[slot]) / dt;
                _motions[slot].UpdateMotion(Mathf.Clamp01(velocity.magnitude / WalkSpeed), velocity, false, false, false, dt);
                _lastPositions[slot] = position;
            }
        }

        private void ShowRider(int slot, Oc2MapRiderPose rider)
        {
            bool changedSeat = rider.Riding != _riders[slot].Riding;
            _riders[slot] = rider;
            var chef = _chefs[slot];
            if (!rider.Riding)
                chef.SetPositionAndRotation(rider.Position, Quaternion.Euler(0f, rider.Yaw, 0f));
            if (!changedSeat) return;

            _lastPositions[slot] = rider.Position;
            chef.gameObject.SetActive(!rider.Riding);
            if (slot == _localSlot)
                _world.SetOnlineCameraTarget(rider.Riding ? Truck.transform : chef);
        }
    }
}
