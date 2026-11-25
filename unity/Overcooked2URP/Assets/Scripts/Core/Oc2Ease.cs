using System;
using System.Collections;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Minimal easing curves and unscaled/scaled coroutine tween helpers for responsive UI and gameplay motion.
    /// </summary>
    public static class Oc2Ease
    {
        public static float OutCubic(float t)
        {
            t = Mathf.Clamp01(t);
            float inv = 1f - t;
            return 1f - inv * inv * inv;
        }

        public static float OutBack(float t)
        {
            t = Mathf.Clamp01(t);
            const float c1 = 1.70158f;
            const float c3 = c1 + 1f;
            float u = t - 1f;
            return 1f + c3 * u * u * u + c1 * u * u;
        }

        public static float OutElastic(float t)
        {
            t = Mathf.Clamp01(t);
            if (t <= 0f) return 0f;
            if (t >= 1f) return 1f;
            const float c4 = (2f * Mathf.PI) / 3f;
            return Mathf.Pow(2f, -10f * t) * Mathf.Sin((t * 10f - 0.75f) * c4) + 1f;
        }

        public static IEnumerator Tween(float duration, Action<float> apply, Func<float, float> ease, bool unscaled = true)
        {
            float safeDuration = Mathf.Max(0.001f, duration);
            for (float t = 0f; t < 1f; t += (unscaled ? Time.unscaledDeltaTime : Time.deltaTime) / safeDuration)
            {
                apply?.Invoke(ease != null ? ease(t) : t);
                yield return null;
            }
            apply?.Invoke(1f);
        }

        public static IEnumerator PopTransform(Transform target, Vector3 baseScale, float peakMultiplier = 1.24f, float duration = 0.2f, bool unscaled = false)
        {
            if (target == null) yield break;
            float half = duration * 0.45f;
            yield return Tween(half, k =>
            {
                if (target != null) target.localScale = Vector3.LerpUnclamped(baseScale, baseScale * peakMultiplier, k);
            }, OutCubic, unscaled);
            yield return Tween(duration - half, k =>
            {
                if (target != null) target.localScale = Vector3.LerpUnclamped(baseScale * peakMultiplier, baseScale, k);
            }, OutBack, unscaled);
            if (target != null) target.localScale = baseScale;
        }
    }
}
