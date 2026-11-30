using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Overcooked
{
    /// <summary>
    /// 8-way Overcooked! 2 food truck controller with FixedUpdate Rigidbody propulsion,
    /// spinning wheels, automatic water-lane pontoons from WorldMapTerrainSampler,
    /// and deterministic automation hooks for Play Mode verification.
    /// </summary>
    [RequireComponent(typeof(Rigidbody))]
    public sealed class WorldMapTruckController : MonoBehaviour
    {
        public float Speed { get; private set; }
        public float YawDeg { get; private set; }
        public bool OnWaterLane { get; private set; }
        public bool ControlEnabled { get; set; } = true;
        public bool ExternalControl { get; private set; }

        private Rigidbody _rb;
        private WorldMapTerrainSampler _sampler;
        private GameObject _pontoonGroup;
        private Transform _visualRoot;
        private readonly List<Transform> _wheels = new List<Transform>();
        private Vector2 _externalMoveInput;
        private bool _externalBoost;
        private bool _sharedDriving;
        private Vector2 _sharedMove;
        private bool _sharedBoost;
        private float _wheelAngle;
        private float _stepDustTimer;
        private float _prevSpeed;
        private float _prevYawDeg;
        private float _visualPitch;
        private float _visualRoll;

        public void Initialize(WorldMapTerrainSampler sampler, Oc2AssetCatalog catalog)
        {
            _sampler = sampler;
            _rb = GetComponent<Rigidbody>();
            _rb.useGravity = false;
            // Kinematic + MovePosition so Interpolate actually smooths the
            // 50 Hz physics steps; the truck was teleported every fixed step
            // (transform/rb.position writes), which cancels interpolation and
            // made it move in visible 20 ms steps on 60+ Hz displays.
            _rb.isKinematic = true;
            _rb.interpolation = RigidbodyInterpolation.Interpolate;
            _rb.constraints = RigidbodyConstraints.FreezeRotationX | RigidbodyConstraints.FreezeRotationZ;
            _rb.linearDamping = 6f;

            var col = GetComponent<CapsuleCollider>();
            if (col == null) col = gameObject.AddComponent<CapsuleCollider>();
            col.radius = 0.42f;
            col.height = 0.8f;
            col.center = new Vector3(0f, 0.4f, 0f);

            // Visual pivot rotated 180° around Y so windshield (-Z in FBX) aligns with +Z forward
            var visualRoot = new GameObject("TruckVisualPivot");
            visualRoot.transform.SetParent(transform, false);
            visualRoot.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
            visualRoot.transform.localScale = Vector3.one * 1.18f;
            _visualRoot = visualRoot.transform;

            if (catalog != null && catalog.foodTruckFbx != null)
            {
                var inst = Instantiate(catalog.foodTruckFbx, visualRoot.transform);
                inst.name = "FoodTruckMesh";
                Oc2MaterialStyler.StyleWorldMapMaterials(inst);
                bool hasRemasteredWheels = false;
                foreach (var t in inst.GetComponentsInChildren<Transform>(true))
                {
                    if (t.name == "TruckBodyHero") hasRemasteredWheels = true;
                    if (t.name.StartsWith("Wheel_")) _wheels.Add(t);
                }
                // Only apply legacy primitive-cylinder patch if loading the old broken half-disc FBX
                if (!hasRemasteredWheels) ReplaceWheelsWithFullWheels(catalog);
            }

            BuildPontoons(catalog);

            Vector3 spawn = _sampler.GetSpawnUnityPos();
            var sample = _sampler.Sample(spawn.x, spawn.z);
            transform.position = new Vector3(spawn.x, sample.heightY, spawn.z);
            YawDeg = 0f;
            transform.rotation = Quaternion.Euler(0f, YawDeg, 0f);
        }

        /// <summary>
        /// The truck FBX ships with half-disc wheel meshes that read as semicircles
        /// in game (playtest defect #6). Hide those meshes and bolt complete
        /// procedural wheels (tire + hub + axle cap) onto the same Wheel_* pivots,
        /// sized from each original wheel's bounds, so the existing spin animation
        /// in StepPhysics drives full round wheels.
        /// </summary>
        private void ReplaceWheelsWithFullWheels(Oc2AssetCatalog catalog)
        {
            for (int i = 0; i < _wheels.Count; i++)
            {
                var wheel = _wheels[i];
                if (wheel == null) continue;

                Renderer source = null;
                foreach (var r in wheel.GetComponentsInChildren<Renderer>(true))
                {
                    if (source == null) source = r;
                    r.enabled = false;
                }
                if (source == null) continue;

                Vector3 lossy = wheel.lossyScale;
                float radius = Mathf.Max(0.05f, source.bounds.size.y * 0.5f / Mathf.Max(0.0001f, Mathf.Abs(lossy.y)));
                float thickness = Mathf.Clamp(
                    source.bounds.size.x / Mathf.Max(0.0001f, Mathf.Abs(lossy.x)),
                    radius * 0.35f, radius * 0.95f);
                Vector3 centerLocal = wheel.InverseTransformPoint(source.bounds.center);

                var group = new GameObject("FullWheel");
                group.transform.SetParent(wheel, false);
                group.transform.localPosition = centerLocal;

                MakeWheelPart(group.transform, "Tire", radius, thickness * 0.92f, new Color(0.10f, 0.11f, 0.13f), catalog);
                MakeWheelPart(group.transform, "Hub", radius * 0.58f, thickness * 1.05f, new Color(0.78f, 0.80f, 0.83f), catalog);
                MakeWheelPart(group.transform, "AxleCap", radius * 0.24f, thickness * 1.2f, Oc2Palette.AccentGold, catalog);
            }
        }

        private static void MakeWheelPart(Transform parent, string name, float radius, float thickness, Color color, Oc2AssetCatalog catalog)
        {
            var part = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            part.name = name;
            Destroy(part.GetComponent<Collider>());
            part.transform.SetParent(parent, false);
            // The cylinder's axis is +Y; rotate so it lies along the wheel axle (local +X).
            // The primitive is 1 unit in diameter and 2 units tall, hence the halved Y scale.
            part.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            part.transform.localScale = new Vector3(radius * 2f, thickness * 0.5f, radius * 2f);
            var renderer = part.GetComponent<Renderer>();
            if (catalog != null && catalog.crispPlateMat != null) renderer.sharedMaterial = catalog.crispPlateMat;
            var mpb = new MaterialPropertyBlock();
            mpb.SetColor("_BaseColor", color);
            renderer.SetPropertyBlock(mpb);
        }

        private void BuildPontoons(Oc2AssetCatalog catalog)
        {
            _pontoonGroup = new GameObject("PontoonsGroup");
            _pontoonGroup.transform.SetParent(transform, false);

            if (catalog != null && catalog.truckPontoonsFbx != null)
            {
                int sideIdx = 0;
                foreach (var r in catalog.truckPontoonsFbx.GetComponentsInChildren<Renderer>(true))
                {
                    var mf = r.GetComponent<MeshFilter>();
                    bool isRemasteredPontoon = r.name.Contains("flotation pontoon") && mf != null && mf.sharedMesh != null && mf.sharedMesh.vertexCount >= 200;
                    float sideX = sideIdx == 0 ? -0.62f : 0.62f;
                    if (isRemasteredPontoon)
                    {
                        // Wrap in slot pivot so FBX child keeps its exact centimeter->meter import localScale & rotation!
                        var slot = new GameObject($"PontoonSlot_{sideIdx}");
                        slot.transform.SetParent(_pontoonGroup.transform, false);
                        slot.transform.localPosition = new Vector3(sideX, 0.15f, -0.02f);
                        slot.transform.localRotation = Quaternion.identity;
                        slot.transform.localScale = Vector3.one * 1.12f;

                        var clone = Instantiate(r.gameObject, slot.transform);
                        clone.name = $"Pontoon_{sideIdx}";
                        clone.transform.localPosition = Vector3.zero;
                        Oc2MaterialStyler.StyleWorldMapMaterials(clone);
                    }
                    else
                    {
                        var clone = Instantiate(r.gameObject, _pontoonGroup.transform);
                        clone.name = $"Pontoon_{sideIdx}";
                        Oc2MaterialStyler.StyleWorldMapMaterials(clone);
                        Vector3 offset = mf != null && mf.sharedMesh != null ? mf.sharedMesh.bounds.center : Vector3.zero;
                        clone.transform.localPosition = new Vector3((sideIdx == 0 ? -0.49f : 0.49f) - offset.x, 0.05f - offset.y, -offset.z);
                        clone.transform.localScale = Vector3.one * 1.05f;
                    }
                    sideIdx++;
                    if (sideIdx >= 2) break;
                }
            }
            _pontoonGroup.SetActive(false);
        }

        public void SetExternalControl(bool enabled)
        {
            ExternalControl = enabled;
            if (!enabled)
            {
                _externalMoveInput = Vector2.zero;
                _externalBoost = false;
            }
        }

        public void EvalStepTowards(Vector3 targetWorldPos, float dt, bool boost = false)
        {
            ExternalControl = true;
            Vector3 to = targetWorldPos - transform.position;
            to.y = 0f;
            _externalMoveInput = to.sqrMagnitude > 0.02f ? new Vector2(to.x, to.z).normalized : Vector2.zero;
            _externalBoost = boost;
            StepPhysics(dt, _externalMoveInput, boost);
        }

        public void TeleportToPosition(Vector3 worldPos, float yawDeg = 0f)
        {
            if (_sampler == null) return;
            var clamped = _sampler.ClampXZ(worldPos.x, worldPos.z);
            var s = _sampler.Sample(clamped.x, clamped.y);
            Vector3 p = new Vector3(clamped.x, s.heightY, clamped.y);
            var rot = Quaternion.Euler(0f, yawDeg, 0f);
            if (_rb != null)
            {
                // Briefly reset interpolation so Unity snaps immediately instead of
                // blending visuals across the map between the previous and new spot.
                var prevInterp = _rb.interpolation;
                _rb.interpolation = RigidbodyInterpolation.None;
                _rb.position = p;
                _rb.rotation = rot;
                transform.SetPositionAndRotation(p, rot);
                Physics.SyncTransforms();
                _rb.interpolation = prevInterp;
            }
            else
            {
                transform.SetPositionAndRotation(p, rot);
            }
            Speed = 0f;
            YawDeg = yawDeg;
            UpdateWaterState(s);
        }

        public void SetSharedDrivingInput(Vector2 move, bool boost)
        {
            _sharedDriving = true;
            _sharedMove = Vector2.ClampMagnitude(move, 1f);
            _sharedBoost = boost;
        }

        public void EnableOnlineReplica()
        {
            ControlEnabled = false;
            if (_rb != null) _rb.interpolation = RigidbodyInterpolation.None;
        }

        public void ApplyOnlinePose(Vector3 position, float yaw, float speed, bool onWaterLane, float blend)
        {
            var shownPosition = Vector3.Lerp(transform.position, position, blend);
            YawDeg = Mathf.LerpAngle(YawDeg, yaw, blend);
            var rotation = Quaternion.Euler(0f, YawDeg, 0f);
            if (_rb != null)
            {
                _rb.position = shownPosition;
                _rb.rotation = rotation;
            }
            transform.SetPositionAndRotation(shownPosition, rotation);
            Speed = speed;
            SetWaterLane(onWaterLane);
            if (Speed > 0.1f) SpinWheels(Time.unscaledDeltaTime);
        }

        private void FixedUpdate()
        {
            if (!ControlEnabled || ExternalControl || _sampler == null) return;

            bool boost = _sharedBoost;
            Vector2 input = _sharedDriving ? _sharedMove : ReadPlayerMoveInput(out boost);
            StepPhysics(Time.fixedDeltaTime, input, boost, interpolated: true);
        }

        private void StepPhysics(float dt, Vector2 input, bool boost, bool interpolated = false)
        {
            // Player driving runs in FixedUpdate through the interpolated body;
            // automation (EvalStepTowards) keeps snapping the transform.
            bool viaBody = interpolated && _rb != null;
            if (_sampler == null || dt <= 0f) return;

            float maxSpeed = (_sampler.Data.topSpeed > 1f ? _sampler.Data.topSpeed : 7.4f) * (boost ? 1.48f : 1f);
            Vector2 dir = input.sqrMagnitude > 0.01f ? input.normalized : Vector2.zero;
            float targetSpeed = dir.sqrMagnitude > 0f ? maxSpeed * Mathf.Clamp01(input.magnitude) : 0f;
            float accel = dir.sqrMagnitude > 0f ? 28f : 22f;
            Speed = Mathf.MoveTowards(Speed, targetSpeed, accel * dt);

            if (dir.sqrMagnitude > 0.01f)
            {
                float targetYaw = Mathf.Atan2(dir.x, dir.y) * Mathf.Rad2Deg;
                YawDeg = Mathf.MoveTowardsAngle(YawDeg, targetYaw, 540f * dt);
            }

            Vector3 fwd = Quaternion.Euler(0f, YawDeg, 0f) * Vector3.forward;
            Vector3 cur = viaBody ? _rb.position : transform.position;
            Vector3 next = cur + fwd * (Speed * dt);
            var clamped = _sampler.ClampXZ(next.x, next.z);
            var s = _sampler.Sample(clamped.x, clamped.y);

            // Prevent driving off into void (kind == 0) by sliding along valid terrain
            if (!s.IsDrivable)
            {
                var sx = _sampler.Sample(clamped.x, cur.z);
                var sz = _sampler.Sample(cur.x, clamped.y);
                if (sx.IsDrivable)
                {
                    next = new Vector3(clamped.x, sx.heightY, cur.z);
                    s = sx;
                }
                else if (sz.IsDrivable)
                {
                    next = new Vector3(cur.x, sz.heightY, clamped.y);
                    s = sz;
                }
                else
                {
                    var curSample = _sampler.Sample(cur.x, cur.z);
                    next = new Vector3(cur.x, curSample.heightY, cur.z);
                    s = curSample;
                    Speed *= 0.4f;
                }
            }
            else
            {
                next = new Vector3(clamped.x, s.heightY, clamped.y);
            }

            float waterBob = s.IsWaterLane ? Mathf.Sin(Time.time * 4.5f) * 0.045f : 0f;
            float targetY = next.y + waterBob;
            // Smooth vertical transition when driving off raised shores/cliffs onto open ocean
            next.y = viaBody ? Mathf.Lerp(cur.y, targetY, Mathf.Clamp01(dt * 14f)) : targetY;

            if (viaBody)
            {
                _rb.MovePosition(next);
                _rb.MoveRotation(Quaternion.Euler(0f, YawDeg, 0f));
            }
            else
            {
                transform.position = next;
                transform.rotation = Quaternion.Euler(0f, YawDeg, 0f);
                if (_rb != null) _rb.position = next;
            }

            UpdateWaterState(s);

            if (Speed > 0.1f)
            {
                SpinWheels(dt);

                _stepDustTimer -= dt;
                if (_stepDustTimer <= 0f)
                {
                    _stepDustTimer = s.IsWaterLane ? 0.14f : (boost ? 0.11f : 0.22f);
                    var vfx = Oc2VfxDirector.Instance;
                    if (vfx != null)
                    {
                        vfx.SpawnBurst(
                            Oc2VfxKind.StepDust,
                            transform.position - fwd * 0.45f + Vector3.up * 0.1f,
                            s.IsWaterLane ? Oc2Palette.Chef1RingCyan : (boost ? Oc2Palette.AccentGold : Oc2Palette.CloudPuffWhite));
                    }
                }
            }

            // Subtle tactile toy-truck suspension tilt & idle bounce (visual only, physics untouched)
            if (_visualRoot != null)
            {
                float accelRate = (Speed - _prevSpeed) / Mathf.Max(dt, 0.005f);
                float yawRate = Mathf.DeltaAngle(_prevYawDeg, YawDeg) / Mathf.Max(dt, 0.005f);
                float targetPitch = Mathf.Clamp(accelRate * 0.28f, -5.5f, 5.5f) + (Speed > 0.2f ? Mathf.Sin(Time.time * 18f) * 1.1f : 0f);
                float targetRoll = Mathf.Clamp(-yawRate * 0.025f, -7.5f, 7.5f);
                _visualPitch = Mathf.Lerp(_visualPitch, targetPitch, Mathf.Clamp01(dt * 12f));
                _visualRoll = Mathf.Lerp(_visualRoll, targetRoll, Mathf.Clamp01(dt * 12f));
                _visualRoot.localRotation = Quaternion.Euler(_visualPitch, 180f, _visualRoll);
            }
            _prevSpeed = Speed;
            _prevYawDeg = YawDeg;
        }

        private void SpinWheels(float dt)
        {
            _wheelAngle = (_wheelAngle + Speed * dt * 210f) % 360f;
            var rotation = Quaternion.Euler(-_wheelAngle, 0f, 0f);
            for (int i = 0; i < _wheels.Count; i++)
            {
                if (_wheels[i] != null) _wheels[i].localRotation = rotation;
            }
        }

        private void UpdateWaterState(WorldMapTerrainSample sample) => SetWaterLane(sample.IsWaterLane);

        private void SetWaterLane(bool onWaterLane)
        {
            OnWaterLane = onWaterLane;
            if (_pontoonGroup != null && _pontoonGroup.activeSelf != OnWaterLane)
            {
                _pontoonGroup.SetActive(OnWaterLane);
            }
        }

        public static Vector2 ReadPlayerMoveInput(out bool boost)
        {
            boost = false;
            Vector2 move = Vector2.zero;
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (kb.aKey.isPressed || kb.leftArrowKey.isPressed) move.x -= 1f;
                if (kb.dKey.isPressed || kb.rightArrowKey.isPressed) move.x += 1f;
                if (kb.wKey.isPressed || kb.upArrowKey.isPressed) move.y += 1f;
                if (kb.sKey.isPressed || kb.downArrowKey.isPressed) move.y -= 1f;
                boost = kb.leftShiftKey.isPressed || kb.rightShiftKey.isPressed;
            }
            // Gamepad (Phase A): the truck is a single-driver vehicle, so
            // any assigned pad may drive it (merged read via Oc2PadInput).
            // Boost is B (buttonSouth), unified with the kitchen dash - the
            // old buttonEast boost collided with A = confirm at beacons -
            // and the left trigger stays on as an auxiliary boost.
            if (Oc2PadInput.TryReadAnyPad(out var pad))
            {
                if (pad.move != Vector2.zero) move = pad.move;
                boost |= pad.dashHeld || pad.boostHeld;
            }
            return Vector2.ClampMagnitude(move, 1f);
        }
    }
}
