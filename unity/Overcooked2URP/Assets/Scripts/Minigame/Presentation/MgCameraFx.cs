using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Trauma-based camera shake for the arena camera (game-feel: shake = trauma²,
    /// summed sines instead of per-frame noise, decays in real time so pause or
    /// slow motion never freezes it off-centre). Purely visual: it offsets the
    /// camera around the pose the director set and always returns to it.
    /// </summary>
    public sealed class MgCameraFx : MonoBehaviour
    {
        public const float Small = 0.15f, Medium = 0.35f, Large = 0.6f;

        private Vector3 _basePos;
        private Quaternion _baseRot;
        private bool _hasBase;
        private float _trauma, _t;
        private Vector3 _focus;
        private float _focusAmount, _focusEase;

        /// <summary>Player-facing strength, 0..1 (1 = default).</summary>
        public float Strength { get; set; } = 1f;

        public void SetBase()
        {
            _basePos = transform.position;
            _baseRot = transform.rotation;
            _hasBase = true;
            _trauma = 0f;
            ClearFocus();
        }

        /// <summary>Slow push-in toward a point (the winner on the result screen); amount = fraction of the distance.</summary>
        public void Focus(Vector3 target, float amount)
        {
            _focus = target;
            _focusAmount = Mathf.Clamp01(amount);
        }

        public void ClearFocus()
        {
            _focusAmount = 0f;
            _focusEase = 0f;
        }

        /// <summary>Hits add trauma; they never reset it.</summary>
        public void AddTrauma(float amount) => _trauma = Mathf.Clamp01(_trauma + amount);

        private void LateUpdate()
        {
            if (!_hasBase) return;
            float dt = Time.unscaledDeltaTime;
            _trauma = Mathf.Max(0f, _trauma - 1.5f * dt);
            // Focus eases in over ~1.2 s (ease-out) and snaps back when cleared.
            _focusEase = _focusAmount > 0f ? Mathf.MoveTowards(_focusEase, 1f, dt / 1.2f) : 0f;
            Vector3 pos = _basePos;
            Quaternion rot = _baseRot;
            if (_focusEase > 0f)
            {
                float e = 1f - (1f - _focusEase) * (1f - _focusEase);
                // Dolly along the ray to the winner without turning: the winner stays on the
                // same pixel (not pulled toward the centre, behind the result card), the view zooms.
                pos = Vector3.Lerp(_basePos, _focus, _focusAmount * e);
            }
            if (_trauma <= 0f)
            {
                transform.SetPositionAndRotation(pos, rot);
                return;
            }
            float shake = _trauma * _trauma * Strength;
            _t += dt * 30f;
            Vector3 right = rot * Vector3.right, up = rot * Vector3.up;
            Vector3 offset = (right * Mathf.Sin(_t * 1.7f) + up * Mathf.Sin(_t * 2.3f) * 0.7f) * (0.32f * shake);
            transform.SetPositionAndRotation(pos + offset, rot * Quaternion.Euler(0f, 0f, 1.4f * shake * Mathf.Sin(_t * 1.1f)));
        }
    }
}
