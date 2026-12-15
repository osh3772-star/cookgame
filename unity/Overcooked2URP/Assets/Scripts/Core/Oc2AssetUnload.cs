using System;
using System.Collections;
using System.Globalization;
using UnityEngine;
using UnityEngine.Profiling;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    /// <summary>
    /// Shared async asset-unload coordinator (RAM On-Demand Unit 2).
    /// Runs Resources.UnloadUnusedAssets() across scene transitions, map returns,
    /// and cross-world LoadCourse switches after waiting a frame for pending
    /// Object.Destroy calls to retire their scene references.
    /// Emits "[Oc2Unload]" log lines distinct from the benchmark-only "[Oc2Bench]" hook.
    /// </summary>
    public static class Oc2AssetUnload
    {
        public static int FlushCount { get; private set; }
        public static string LastFlushReason { get; private set; }
        public static bool IsFlushing { get; private set; }

        private static Oc2UnloadRunner _runner;
        private static bool _pendingReturnToWorldMap;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStatics()
        {
            FlushCount = 0;
            LastFlushReason = null;
            IsFlushing = false;
            _runner = null;
            _pendingReturnToWorldMap = false;
        }

        /// <summary>
        /// Maps any stage or course identifier (including aliases) to its canonical
        /// world shard key: "story-1".."story-8", "kevin", "beach", or "winter".
        /// Tutorial shares "story-1" (Castle theme).
        /// </summary>
        public static string ResolveWorldKey(string stageOrCourseId)
        {
            if (string.IsNullOrEmpty(stageOrCourseId)) return "story-1";
            string norm = Oc2CourseData.NormalizeCourseKey(stageOrCourseId);
            if (string.IsNullOrEmpty(norm) || string.Equals(norm, "tutorial", StringComparison.OrdinalIgnoreCase))
                return "story-1";

            if (norm.StartsWith("xmas-", StringComparison.OrdinalIgnoreCase) || WinterCourses.IsWinterStageId(norm))
                return "winter";
            if (norm.StartsWith("beach-", StringComparison.OrdinalIgnoreCase))
                return "beach";
            if (norm.StartsWith("kevin-", StringComparison.OrdinalIgnoreCase))
                return "kevin";
            if (norm.StartsWith("city-market-", StringComparison.OrdinalIgnoreCase))
                return "story-3";

            if (norm.StartsWith("story-", StringComparison.OrdinalIgnoreCase) && norm.Length >= 7 && char.IsDigit(norm[6]))
            {
                return "story-" + norm[6];
            }
            return "story-1";
        }

        public static void MarkPendingReturnToWorldMap()
        {
            _pendingReturnToWorldMap = true;
        }

        public static string ConsumeTransitionReason(string targetScene)
        {
            if (_pendingReturnToWorldMap && string.Equals(targetScene, "WorldMapScene", StringComparison.Ordinal))
            {
                _pendingReturnToWorldMap = false;
                return "returnToWorldMap";
            }
            return "transition:" + targetScene;
        }

        /// <summary>
        /// Schedules an asynchronous Resources.UnloadUnusedAssets() pass after one frame
        /// so any end-of-frame Object.Destroy objects are retired first.
        /// </summary>
        public static void FlushUnusedAsync(string reason)
        {
            EnsureRunner().Schedule(string.IsNullOrEmpty(reason) ? "manual" : reason);
        }

        /// <summary>
        /// Coroutine variant awaited directly by Oc2LoadingScreen.TransitionRoutine.
        /// </summary>
        public static IEnumerator FlushUnusedCoroutine(string reason)
        {
            string tag = string.IsNullOrEmpty(reason) ? "transition" : reason;
            // Wait one frame so destroyed scene / course GameObjects release their
            // component & renderer references before UnloadUnusedAssets scans.
            yield return null;
            while (IsFlushing) yield return null;

            IsFlushing = true;
            try
            {
                AsyncOperation op = Resources.UnloadUnusedAssets();
                if (op != null)
                {
                    while (!op.isDone) yield return null;
                }
                FlushCount++;
                LastFlushReason = tag;
            }
            finally
            {
                IsFlushing = false;
            }
            LogFlush(tag);
        }

        private static void LogFlush(string reason)
        {
            Debug.Log(string.Format(CultureInfo.InvariantCulture,
                "[Oc2Unload] flush={0} reason={1} scene={2} allocMB={3:F1} reservedMB={4:F1} materials={5} meshes={6} textures={7}",
                FlushCount,
                reason,
                SceneManager.GetActiveScene().name,
                Profiler.GetTotalAllocatedMemoryLong() / 1048576.0,
                Profiler.GetTotalReservedMemoryLong() / 1048576.0,
                Resources.FindObjectsOfTypeAll<Material>().Length,
                Resources.FindObjectsOfTypeAll<Mesh>().Length,
                Resources.FindObjectsOfTypeAll<Texture>().Length));
        }

        private static Oc2UnloadRunner EnsureRunner()
        {
            if (_runner == null)
            {
                var go = new GameObject("Oc2AssetUnload") { hideFlags = HideFlags.HideAndDontSave };
                UnityEngine.Object.DontDestroyOnLoad(go);
                _runner = go.AddComponent<Oc2UnloadRunner>();
            }
            return _runner;
        }

        private sealed class Oc2UnloadRunner : MonoBehaviour
        {
            public void Schedule(string reason)
            {
                StartCoroutine(FlushUnusedCoroutine(reason));
            }
        }
    }
}
