using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using NUnit.Framework;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.Profiling;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Measurement-only pass (explicit: never part of the normal suite).
    /// Launches a spread of stages through the world map like a player,
    /// then records per-frame managed allocations and main-thread time
    /// while the round runs, and finally cycles one stage several times to
    /// show whether runtime-created assets (materials, meshes, textures)
    /// pile up across stage reloads. Results go to Player/Editor log lines
    /// prefixed "[Oc2Perf]" and to the file named by OC2_PERF_OUT
    /// (default: persistentDataPath/oc2-perf.txt).
    /// Run: -runTests -testPlatform PlayMode -testFilter Overcooked.Tests.PerfBudgetPlayModeTests
    /// </summary>
    [Explicit("Measurement pass; run on demand with -testFilter.")]
    [Category("Perf")]
    public sealed class PerfBudgetPlayModeTests
    {
        private static readonly string[] Stages =
        {
            "tutorial", "story-1-3", "story-2-4", "story-3-5", "story-4-4", "story-5-6",
            "story-6-4", "kevin-3", "story-7-4", "story-8-6", "beach-06",
        };

        private const int WarmupFrames = 30;
        private const int MeasuredFrames = 240;
        private const string CycleStage = "story-1-3";
        private const int Cycles = 3;

        private readonly StringBuilder _report = new StringBuilder();
        private IsolatedSave _save;

        [UnityTest, Timeout(1800000)]
        public IEnumerator MeasureStagesAndReloadGrowth()
        {
            _save = new IsolatedSave();
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            yield return null;

            Line("stage,gcBytesPerFrameAvg,gcBytesPerFrameMax,gcAllocsPerFrameAvg,mainMsAvg,mainMsP95,monoMB,allocatedMB,materials,meshes,textures,gameObjects");
            foreach (string stage in Stages)
            {
                yield return Launch(stage);
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                if (match == null || match.State != KitchenMatchState.Playing)
                {
                    Line($"{stage},launch-failed");
                    if (match != null) yield return BackToMap(match);
                    continue;
                }
                for (int i = 0; i < WarmupFrames; i++) yield return null;

                using var gcBytes = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocated In Frame");
                using var gcCount = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocation In Frame Count");
                using var mainThread = ProfilerRecorder.StartNew(ProfilerCategory.Internal, "Main Thread", MeasuredFrames + 4);
                yield return null;
                long bytesSum = 0, bytesMax = 0, countSum = 0;
                var frameNs = new List<long>(MeasuredFrames);
                for (int i = 0; i < MeasuredFrames; i++)
                {
                    yield return null;
                    long b = gcBytes.LastValue;
                    bytesSum += b;
                    if (b > bytesMax) bytesMax = b;
                    countSum += gcCount.LastValue;
                    if (mainThread.Valid) frameNs.Add(mainThread.LastValue);
                }
                frameNs.Sort();
                double avgMs = frameNs.Count > 0 ? frameNs.Average() / 1e6 : -1;
                double p95Ms = frameNs.Count > 0 ? frameNs[(int)(frameNs.Count * 0.95)] / 1e6 : -1;
                Line(string.Format(CultureInfo.InvariantCulture,
                    "{0},{1:F0},{2},{3:F1},{4:F2},{5:F2},{6:F1},{7:F1},{8},{9},{10},{11}",
                    stage, bytesSum / (double)MeasuredFrames, bytesMax, countSum / (double)MeasuredFrames,
                    avgMs, p95Ms, GC.GetTotalMemory(false) / 1048576.0, Profiler.GetTotalAllocatedMemoryLong() / 1048576.0,
                    Count<Material>(), Count<Mesh>(), Count<Texture>(), Count<GameObject>()));
                yield return BackToMap(match);
            }

            Line("cycle,stage,monoMB,allocatedMB,materials,meshes,textures,gameObjects (world map, after UnloadUnusedAssets+GC)");
            yield return Settle();
            Line(MapSnapshot("start", CycleStage));
            for (int c = 1; c <= Cycles; c++)
            {
                yield return Launch(CycleStage);
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                for (int i = 0; i < WarmupFrames; i++) yield return null;
                if (match != null) yield return BackToMap(match);
                yield return Settle();
                Line(MapSnapshot(c.ToString(CultureInfo.InvariantCulture), CycleStage));
            }

            string path = Environment.GetEnvironmentVariable("OC2_PERF_OUT");
            if (string.IsNullOrEmpty(path)) path = Path.Combine(Application.persistentDataPath, "oc2-perf.txt");
            File.WriteAllText(path, _report.ToString());
            Debug.Log("[Oc2Perf] written " + path);
        }

        [TearDown]
        public void Restore()
        {
            Time.captureDeltaTime = 0f;
            _save?.Dispose();
            _save = null;
        }

        private IEnumerator Launch(string stageId)
        {
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null, "World map director missing.");
            map.EnterExploreState(instant: true);
            map.JumpToStage(stageId);
            map.LaunchStage(stageId);
            yield return AwaitScene("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            double deadline = Time.realtimeSinceStartupAsDouble + 30d;
            while (match != null && match.State != KitchenMatchState.Playing && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
        }

        private static IEnumerator BackToMap(KitchenMatchDirector match)
        {
            match.ReturnToWorldMap();
            yield return AwaitScene("WorldMapScene");
            yield return null;
            yield return null;
        }

        private static IEnumerator Settle()
        {
            yield return Resources.UnloadUnusedAssets();
            GC.Collect();
            GC.WaitForPendingFinalizers();
            GC.Collect();
            yield return null;
        }

        private static IEnumerator AwaitScene(string sceneName)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 30d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), "Scene did not load: " + sceneName);
            yield return null;
        }

        private static string MapSnapshot(string cycle, string stage) => string.Format(CultureInfo.InvariantCulture,
            "{0},{1},{2:F1},{3:F1},{4},{5},{6},{7}", cycle, stage, GC.GetTotalMemory(false) / 1048576.0,
            Profiler.GetTotalAllocatedMemoryLong() / 1048576.0, Count<Material>(), Count<Mesh>(), Count<Texture>(), Count<GameObject>());

        private static int Count<T>() where T : UnityEngine.Object => Resources.FindObjectsOfTypeAll<T>().Length;

        private void Line(string line)
        {
            _report.AppendLine(line);
            Debug.Log("[Oc2Perf] " + line);
        }

        /// <summary>Keeps the developer's save and sign-in state out of the run.</summary>
        private sealed class IsolatedSave : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            internal IsolatedSave()
            {
                var auth = AppDomain.CurrentDomain.GetAssemblies().Select(a => a.GetType("PlayerAuthentication"))
                    .First(t => t != null);
                _authField = auth.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadSave) PlayerPrefs.SetString(SaveKey, _localSave);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
