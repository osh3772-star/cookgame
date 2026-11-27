using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Visual-only lever tilt for StationKind.Joystick stations (B5 follow-up,
    /// 2026-11-27). While a chef works the lever, ChefController routes the
    /// movement input to the course rig (IJoystickRig.DriveJoystick) and also
    /// reports it here via SetDrive; this component eases the lever pivot -
    /// the "JoystickLeverPivot" node, present in both the Tripo arcade-stick
    /// model and the procedural fallback - toward the pushed direction and
    /// back to rest when the input stops. The input arrives in world axes and
    /// is converted into the station's local frame, so the lever tips the way
    /// the platform is being driven regardless of the station's yaw.
    /// No input routing, rig or platform logic lives here.
    /// </summary>
    public sealed class JoystickLeverAnimator : MonoBehaviour
    {
        private const float MaxTiltDeg = 24f;
        private const float InputHoldSeconds = 0.15f;
        private const float EaseRate = 14f;

        private Transform _pivot;
        private Vector2 _driveInput;
        private float _lastDriveTime = -10f;
        private Vector2 _currentTilt;

        /// <summary>The bound lever pivot (null until Bind; exposed for probes/tests).</summary>
        public Transform Pivot => _pivot;

        /// <summary>Current eased tilt in world axes (exposed for probes/tests).</summary>
        public Vector2 CurrentTilt => _currentTilt;

        public void Bind(Transform pivot)
        {
            _pivot = pivot;
        }

        public void SetDrive(Vector2 input)
        {
            _driveInput = Vector2.ClampMagnitude(input, 1f);
            _lastDriveTime = Time.time;
        }

        private void Update()
        {
            if (_pivot == null) return;
            Vector2 target = Time.time - _lastDriveTime <= InputHoldSeconds ? _driveInput : Vector2.zero;
            float k = 1f - Mathf.Exp(-EaseRate * Time.deltaTime);
            _currentTilt += (target - _currentTilt) * k;
            if (_currentTilt.sqrMagnitude < 0.000001f && target == Vector2.zero)
            {
                if (_pivot.localRotation != Quaternion.identity) _pivot.localRotation = Quaternion.identity;
                return;
            }

            // World push direction -> station-local direction (yaw only), so
            // the lever tips toward the world push even on rotated stations.
            var worldDir = new Vector3(_currentTilt.x, 0f, _currentTilt.y);
            var yawOnly = Quaternion.Euler(0f, transform.eulerAngles.y, 0f);
            Vector3 localDir = Quaternion.Inverse(yawOnly) * worldDir;
            _pivot.localRotation = Quaternion.Euler(
                localDir.z * MaxTiltDeg, 0f, -localDir.x * MaxTiltDeg);
        }
    }
}
