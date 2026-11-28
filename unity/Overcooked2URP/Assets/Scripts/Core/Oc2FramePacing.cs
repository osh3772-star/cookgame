using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Frame pacing for the standalone player. Both quality levels shipped
    /// with vSyncCount 0 and nothing set Application.targetFrameRate, so the
    /// game rendered as fast as the GPU allowed (hundreds of frames per
    /// second even on the title screen) and kept doing so in the background
    /// because runInBackground is on for online play.
    ///
    /// Focused: v-synced at the display refresh divided down to roughly
    /// 60 fps (60 Hz -> 60, 120 Hz -> 60, 144 Hz -> 72, 240 Hz -> 60), so a
    /// high-refresh monitor does not multiply the CPU/GPU work of a cooking
    /// game. Unfocused or minimised: 30 fps, still enough for an online
    /// session and the music to keep running.
    /// Editor and batch mode (tests) are left untouched.
    /// </summary>
    internal static class Oc2FramePacing
    {
        internal const int FocusedTargetFps = 60;
        internal const int BackgroundTargetFps = 30;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Init()
        {
            if (Application.isEditor || Application.isBatchMode) return;
            Application.focusChanged -= Apply;
            Application.focusChanged += Apply;
            Apply(Application.isFocused);
        }

        private static void Apply(bool focused)
        {
            if (focused)
            {
                QualitySettings.vSyncCount = VSyncDivisor(Screen.currentResolution.refreshRateRatio.value);
                // Ignored while v-sync is on; caps the rate if the driver forces v-sync off.
                Application.targetFrameRate = FocusedTargetFps;
            }
            else
            {
                QualitySettings.vSyncCount = 0;
                Application.targetFrameRate = BackgroundTargetFps;
            }
        }

        /// <summary>Largest refresh divisor that still gives about 60 fps or more (1..4).</summary>
        internal static int VSyncDivisor(double refreshHz)
        {
            if (double.IsNaN(refreshHz) || refreshHz < 1d) return 1;
            return Mathf.Clamp((int)(refreshHz / (FocusedTargetFps - 2)), 1, 4);
        }
    }
}
