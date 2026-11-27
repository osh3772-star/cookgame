using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Overcooked.Editor
{
    public static class Oc2KitchenDevelopmentBuild
    {
        public static void Build()
        {
            string[] args = Environment.GetCommandLineArgs();
            int outputIndex = Array.IndexOf(args, "-oc2-kitchen-build-output") + 1;
            if (outputIndex == 0 || outputIndex >= args.Length)
                throw new ArgumentException("Pass -oc2-kitchen-build-output <build directory>.");

            string[] scenes = EditorBuildSettings.scenes
                .Where(scene => scene.enabled)
                .Select(scene => scene.path)
                .ToArray();
            if (scenes.Length == 0 || scenes[0] != "Assets/Scenes/WorldMapScene.unity" ||
                !scenes.Contains("Assets/Scenes/KitchenStageScene.unity"))
            {
                throw new InvalidOperationException("The game build needs WorldMapScene first and KitchenStageScene enabled.");
            }

            bool buildRoles = Array.IndexOf(args, "-oc2-kitchen-role-builds") >= 0;
            string output = Path.GetFullPath(args[outputIndex]);
            string productName = PlayerSettings.productName;
            try
            {
                if (buildRoles)
                {
                    // Role-specific PlayerPrefs keep the local test processes in distinct authentication stores.
                    PlayerSettings.productName = productName + " Phase 1 Host";
                    BuildPlayer(Path.Combine(output, "Host"), scenes);
                    PlayerSettings.productName = productName + " Phase 1 Client";
                    BuildPlayer(Path.Combine(output, "Client"), scenes);
                }
                else
                {
                    BuildPlayer(output, scenes);
                }
            }
            finally
            {
                if (buildRoles)
                    PlayerSettings.productName = productName;
            }
        }

        private static void BuildPlayer(string output, string[] scenes)
        {
            Directory.CreateDirectory(output);
            var options = new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = Path.Combine(output, "Overcooked2URP.exe"),
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.Development,
            };
            BuildSummary summary = BuildPipeline.BuildPlayer(options).summary;
            Debug.Log($"[Oc2KitchenBuild] {summary.result}, errors={summary.totalErrors}, bytes={summary.totalSize}: {output}");
            if (summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"Game build failed: {summary.result}");
        }
    }
}
