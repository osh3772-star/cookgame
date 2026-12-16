using UnityEngine;
using UnityEngine.InputSystem;

namespace Overcooked
{
    /// <summary>
    /// Short gamepad rumble for kitchen moments (2026-12-16). Every connected
    /// pad gets the same pulse, and a small hidden runner ends it on unscaled
    /// time in any scene (pause or a scene change never leaves a pad
    /// buzzing). Off when Oc2GameSession.ScreenShakeEnabled is off.
    /// </summary>
    public static class Oc2Haptics
    {
        /// <summary>Longest single pulse, so a bad call can never leave a pad running.</summary>
        public const float MaxPulseSeconds = 1f;

        private static float _until;
        private static Runner _runner;

        public static bool IsRumbling { get; private set; }

        /// <summary>Motor speeds 0..1 (low = heavy motor, high = light motor), held for <paramref name="seconds"/>.</summary>
        public static void Pulse(float low, float high, float seconds)
        {
            if (!Oc2GameSession.ScreenShakeEnabled || !(seconds > 0f)) return;
            if (!Application.isPlaying) return;
            low = Mathf.Clamp01(low);
            high = Mathf.Clamp01(high);
            var pads = Gamepad.all;
            if (pads.Count == 0) return;
            for (int i = 0; i < pads.Count; i++)
            {
                if (pads[i] != null) pads[i].SetMotorSpeeds(low, high);
            }
            _until = Mathf.Max(_until, Time.unscaledTime + Mathf.Min(seconds, MaxPulseSeconds));
            IsRumbling = true;
            EnsureRunner();
        }

        /// <summary>Stops the rumble once its time is up.</summary>
        public static void Tick()
        {
            if (IsRumbling && Time.unscaledTime >= _until) StopAll();
        }

        public static void StopAll()
        {
            if (IsRumbling)
            {
                var pads = Gamepad.all;
                for (int i = 0; i < pads.Count; i++)
                {
                    if (pads[i] != null) pads[i].ResetHaptics();
                }
            }
            _until = 0f;
            IsRumbling = false;
        }

        private static void EnsureRunner()
        {
            if (_runner != null) return;
            var go = new GameObject("Oc2Haptics") { hideFlags = HideFlags.HideInHierarchy };
            Object.DontDestroyOnLoad(go);
            _runner = go.AddComponent<Runner>();
        }

        private sealed class Runner : MonoBehaviour
        {
            private void Update() => Tick();
            private void OnApplicationFocus(bool focus) { if (!focus) StopAll(); }
            private void OnApplicationPause(bool paused) { if (paused) StopAll(); }
            private void OnDestroy()
            {
                StopAll();
                if (_runner == this) _runner = null;
            }
        }
    }
}
