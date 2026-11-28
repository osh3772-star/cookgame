using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Procedural gait bob, idle breathing, turn lean, dash stretch, chop bounce, and limb swing
    /// layered cleanly on top of either the rigged ChefAnimated Animator OR canonical FK chef bones.
    /// </summary>
    public sealed class ChefProceduralMotion : MonoBehaviour
    {
        public float bobAmp = 0.048f;
        public float stepFreq = 2.8f;
        public float leanAngle = 8.5f;

        private Transform _visualPivot;
        private Animator _animator;
        private float _phase;
        private float _blendWeight;

        private struct BoneRest
        {
            public Transform t;
            public Quaternion restRot;
        }

        private BoneRest _armL;
        private BoneRest _armR;
        private BoneRest _thighL;
        private BoneRest _thighR;
        private BoneRest _spine;

        public void Bind(Transform visualPivot, Animator animator)
        {
            _visualPivot = visualPivot;
            _animator = animator;
            _armL = _armR = _thighL = _thighR = _spine = default;

            if (_visualPivot != null)
            {
                var all = _visualPivot.GetComponentsInChildren<Transform>(true);
                for (int i = 0; i < all.Length; i++)
                {
                    var tr = all[i];
                    string n = tr.name.ToLowerInvariant();
                    if (n == "upper_arm_l") _armL = new BoneRest { t = tr, restRot = tr.localRotation };
                    else if (n == "upper_arm_r") _armR = new BoneRest { t = tr, restRot = tr.localRotation };
                    else if (n == "thigh_l") _thighL = new BoneRest { t = tr, restRot = tr.localRotation };
                    else if (n == "thigh_r") _thighR = new BoneRest { t = tr, restRot = tr.localRotation };
                    else if (n == "spine" || n == "chest") _spine = new BoneRest { t = tr, restRot = tr.localRotation };
                }
            }
        }

        public void UpdateMotion(float speedNormalized, Vector3 velocity, bool isCarrying, bool isChopping, bool isDashing, float dt, bool isUsingTool = false, ChefToolPose toolPose = ChefToolPose.None, bool isWashing = false)
        {
            if (_animator != null && _animator.runtimeAnimatorController != null)
            {
                _animator.SetFloat("Speed", speedNormalized * 5f, 0.08f, dt);
                _animator.SetBool("IsCarrying", isCarrying);
                _animator.SetBool("IsChopping", isChopping);
                _animator.SetBool("IsUsingTool", isUsingTool);
                // Split tool/wash params exist only on the Tripo chef
                // controller; the legacy controller never declared them,
                // so probe once per controller instead of warning per frame.
                if (AnimatorHasParam("ToolKind")) _animator.SetInteger("ToolKind", (int)toolPose);
                if (AnimatorHasParam("IsWashing")) _animator.SetBool("IsWashing", isWashing);
            }

            if (_visualPivot == null) return;

            bool moving = speedNormalized > 0.08f;
            float targetBlend = moving ? 1f : 0f;
            _blendWeight = Mathf.MoveTowards(_blendWeight, targetBlend, dt / 0.24f);

            if (moving)
            {
                _phase += dt * stepFreq * Mathf.PI * 2f * Mathf.Clamp(speedNormalized, 0.45f, 1.5f);
            }

            float idleBreathe = Mathf.Sin(Time.time * Mathf.PI) * 0.014f;
            float gaitBob = Mathf.Abs(Mathf.Sin(_phase)) * bobAmp * _blendWeight;
            float chopBounce = isChopping ? Mathf.Abs(Mathf.Sin(Time.time * 18f)) * 0.035f : 0f;
            // Spray recoil: a fine high-frequency tremor while a hand tool
            // is discharging, so even the Animator-driven chef (whose bone
            // layer below is skipped) does not stand statue-still.
            float toolTremor = isUsingTool ? Mathf.Sin(Time.time * 34f) * 0.007f : 0f;
            _visualPivot.localPosition = new Vector3(0f, idleBreathe + gaitBob + chopBounce + toolTremor, 0f);

            float roll = Mathf.Sin(_phase * 0.5f) * 2.5f * _blendWeight;
            float pitch = _blendWeight * leanAngle * (isDashing ? 1.55f : 1f) + (isChopping ? 7f : 0f) + (isUsingTool ? 4.5f : 0f);
            _visualPivot.localRotation = Quaternion.Euler(pitch, 0f, roll);

            Vector3 targetScale = isDashing ? new Vector3(0.92f, 1.12f, 0.92f) : Vector3.one;
            _visualPivot.localScale = Vector3.Lerp(_visualPivot.localScale, targetScale, 1f - Mathf.Exp(-14f * dt));

            // Procedural FK bone swing when driving canonical FK rigs without legacy Animator clip overrides
            if (_animator == null || _animator.runtimeAnimatorController == null)
            {
                float walkSwing = Mathf.Sin(_phase) * 28f * _blendWeight;
                float carryRaise = isCarrying ? -48f : 0f;
                float chopArm = isChopping ? (Mathf.Sin(Time.time * 20f) * 28f - 36f) : 0f;
                // Two-handed tool pose: both arms pushed forward at the
                // target with a discharge tremor - distinct from the
                // one-arm chop cycle and from the static carry raise.
                float toolArm = -44f + Mathf.Sin(Time.time * 30f) * 3.5f;

                if (_thighL.t != null) _thighL.t.localRotation = _thighL.restRot * Quaternion.Euler(walkSwing, 0f, 0f);
                if (_thighR.t != null) _thighR.t.localRotation = _thighR.restRot * Quaternion.Euler(-walkSwing, 0f, 0f);
                if (_armL.t != null) _armL.t.localRotation = _armL.restRot * Quaternion.Euler(isUsingTool ? toolArm : (isCarrying ? carryRaise : -walkSwing * 0.85f), 0f, 0f);
                if (_armR.t != null) _armR.t.localRotation = _armR.restRot * Quaternion.Euler(isChopping ? chopArm : (isUsingTool ? toolArm : (isCarrying ? carryRaise : walkSwing * 0.85f)), 0f, 0f);
                if (_spine.t != null) _spine.t.localRotation = _spine.restRot * Quaternion.Euler(isChopping ? 8f : (isUsingTool ? 5f : 0f), 0f, roll * 0.5f);
            }
        }

        private RuntimeAnimatorController _paramCheckedController;
        private bool _hasToolKindParam;
        private bool _hasIsWashingParam;

        private bool AnimatorHasParam(string paramName)
        {
            var ctrl = _animator != null ? _animator.runtimeAnimatorController : null;
            if (ctrl == null) return false;
            if (!ReferenceEquals(ctrl, _paramCheckedController))
            {
                _paramCheckedController = ctrl;
                _hasToolKindParam = false;
                _hasIsWashingParam = false;
                foreach (var p in _animator.parameters)
                {
                    if (p.name == "ToolKind") _hasToolKindParam = true;
                    else if (p.name == "IsWashing") _hasIsWashingParam = true;
                }
            }
            return paramName == "ToolKind" ? _hasToolKindParam : _hasIsWashingParam;
        }

        public void TriggerClip(string triggerName)
        {
            if (_animator != null && _animator.runtimeAnimatorController != null)
            {
                _animator.SetTrigger(triggerName);
            }
        }
    }
}
