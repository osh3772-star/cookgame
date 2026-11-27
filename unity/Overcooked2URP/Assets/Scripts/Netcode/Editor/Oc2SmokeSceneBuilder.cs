using System;
using System.IO;
using System.Reflection;
using Unity.Netcode;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Overcooked.Editor
{
    public static class Oc2SmokeSceneBuilder
    {
        public static void Build()
        {
            string[] args = Environment.GetCommandLineArgs();
            int outputIndex = Array.IndexOf(args, "-oc2-smoke-output") + 1;
            if (outputIndex == 0 || outputIndex >= args.Length)
                throw new ArgumentException("Pass -oc2-smoke-output <build output directory>.");

            string output = Path.GetFullPath(args[outputIndex]);
            string originalProductName = PlayerSettings.productName;
            const string folder = "Assets/Oc2GeneratedRelaySmoke";
            if (Directory.Exists(folder))
                throw new InvalidOperationException("The temporary smoke asset directory already exists.");

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            AssetDatabase.CreateFolder("Assets", "Oc2GeneratedRelaySmoke");
            try
            {
                var source = new GameObject("Oc2 Relay Smoke Probe");
                source.AddComponent<NetworkObject>();
                source.AddComponent<Oc2NetSmokeProbe>();
                string prefabPath = folder + "/Probe.prefab";
                GameObject prefab = PrefabUtility.SaveAsPrefabAsset(source, prefabPath);
                UnityEngine.Object.DestroyImmediate(source);

                if (prefab == null)
                    throw new InvalidOperationException("Could not create the generated smoke prefab.");

                var networkObject = prefab.GetComponent<NetworkObject>();
                if (networkObject.PrefabIdHash == 0)
                {
                    // The first prefab save can validate before Unity assigns a persistent object ID.
                    // Reuse NGO's editor validation now that the asset exists on disk.
                    MethodInfo validate = typeof(NetworkObject).GetMethod("OnValidate",
                        BindingFlags.Instance | BindingFlags.NonPublic)
                        ?? throw new MissingMethodException(nameof(NetworkObject), "OnValidate");
                    validate.Invoke(networkObject, null);
                }

                if (networkObject.PrefabIdHash == 0)
                    throw new InvalidOperationException("NGO did not assign an ID to the smoke prefab.");

                if (PrefabUtility.SavePrefabAsset(prefab).GetComponent<NetworkObject>().PrefabIdHash == 0)
                    throw new InvalidOperationException("The saved smoke prefab is missing its NGO ID.");

                var runner = new GameObject("Oc2 Relay Smoke");
                var smoke = new SerializedObject(runner.AddComponent<Oc2NetSmoke>());
                smoke.FindProperty("probePrefab").objectReferenceValue = prefab;
                smoke.ApplyModifiedPropertiesWithoutUndo();

                string scenePath = folder + "/RelaySmoke.unity";
                if (!EditorSceneManager.SaveScene(scene, scenePath))
                    throw new InvalidOperationException("Could not save the generated smoke scene.");

                // Separate product names isolate Unity Authentication's PlayerPrefs on the same PC.
                BuildPlayer(scenePath, Path.Combine(output, "Host"), "Oc2 Relay Smoke Host");
                BuildPlayer(scenePath, Path.Combine(output, "Client"), "Oc2 Relay Smoke Client");
            }
            finally
            {
                PlayerSettings.productName = originalProductName;
                EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                AssetDatabase.DeleteAsset(folder);
            }
        }

        private static void BuildPlayer(string scenePath, string outputDirectory, string productName)
        {
            Directory.CreateDirectory(outputDirectory);
            PlayerSettings.productName = productName;
            var options = new BuildPlayerOptions
            {
                scenes = new[] { scenePath },
                locationPathName = Path.Combine(outputDirectory, "Oc2RelaySmoke.exe"),
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.Development,
            };

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"{productName} build {report.summary.result}, errors={report.summary.totalErrors}.");
            Debug.Log($"[Oc2Smoke] {productName} build succeeded.");
        }
    }
}
