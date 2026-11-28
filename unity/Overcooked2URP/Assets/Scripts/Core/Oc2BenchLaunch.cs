using System;
using System.Collections;
using System.Globalization;
using UnityEngine;
using UnityEngine.Profiling;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    /// <summary>
    /// QA / performance hook for the built player. Does nothing unless the
    /// player is started with one of these arguments:
    ///   -oc2stage &lt;stageId&gt;   boot from the world map straight into that stage
    ///   -oc2cycle &lt;seconds&gt;   with -oc2stage: after that many seconds in the
    ///                          kitchen return to the world map and relaunch the
    ///                          stage, forever, logging memory once per cycle
    ///                          ("[Oc2Bench]" lines in Player.log) so growth
    ///                          across stage reloads can be watched on the exe.
    /// </summary>
    internal static class Oc2BenchLaunch
    {
        private const string WorldMapScene = "WorldMapScene";
        private const string KitchenScene = "KitchenStageScene";

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void Init()
        {
            string[] args;
            try { args = Environment.GetCommandLineArgs(); }
            catch { return; }

            int stageIndex = Array.IndexOf(args, "-oc2stage");
            if (stageIndex < 0 || stageIndex + 1 >= args.Length) return;

            float cycleSeconds = 0f;
            int cycleIndex = Array.IndexOf(args, "-oc2cycle");
            if (cycleIndex >= 0 && cycleIndex + 1 < args.Length)
                float.TryParse(args[cycleIndex + 1], NumberStyles.Float, CultureInfo.InvariantCulture, out cycleSeconds);

            var go = new GameObject("Oc2BenchLaunch") { hideFlags = HideFlags.HideAndDontSave };
            UnityEngine.Object.DontDestroyOnLoad(go);
            var runner = go.AddComponent<Runner>();
            runner.StageId = args[stageIndex + 1];
            runner.CycleSeconds = cycleSeconds;
        }

        private sealed class Runner : MonoBehaviour
        {
            internal string StageId;
            internal float CycleSeconds;
            private int _cycle;

            private IEnumerator Start()
            {
                while (true)
                {
                    WorldMapDirector map;
                    while ((map = WorldMapDirector.Instance) == null || SceneManager.GetActiveScene().name != WorldMapScene)
                        yield return null;
                    // Let the director's Start (title / explore setup) run first.
                    yield return null;
                    yield return null;
                    if (map == null) continue;
                    map.EnterExploreState(instant: true);
                    map.JumpToStage(StageId);
                    map.LaunchStage(StageId);

                    while (SceneManager.GetActiveScene().name != KitchenScene)
                        yield return null;
                    Log("kitchen");
                    if (CycleSeconds <= 0f) yield break;

                    yield return new WaitForSecondsRealtime(CycleSeconds);
                    _cycle++;
                    var match = FindAnyObjectByType<KitchenMatchDirector>();
                    if (match != null) match.ReturnToWorldMap();
                    while (SceneManager.GetActiveScene().name != WorldMapScene)
                        yield return null;
                    yield return Resources.UnloadUnusedAssets();
                    GC.Collect();
                    Log("map");
                }
            }

            private void Log(string where)
            {
                Debug.Log(string.Format(CultureInfo.InvariantCulture,
                    "[Oc2Bench] cycle={0} at={1} stage={2} monoMB={3:F1} allocMB={4:F1} reservedMB={5:F1} gfxMB={6:F1} materials={7} meshes={8} textures={9}",
                    _cycle, where, StageId,
                    GC.GetTotalMemory(false) / 1048576.0,
                    Profiler.GetTotalAllocatedMemoryLong() / 1048576.0,
                    Profiler.GetTotalReservedMemoryLong() / 1048576.0,
                    Profiler.GetAllocatedMemoryForGraphicsDriver() / 1048576.0,
                    Resources.FindObjectsOfTypeAll<Material>().Length,
                    Resources.FindObjectsOfTypeAll<Mesh>().Length,
                    Resources.FindObjectsOfTypeAll<Texture>().Length));
            }
        }
    }
}
