using System;
using System.Collections;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// "개발 중" stage closure, runtime side (2026-12-01): focusing a closed
    /// world 7/8 beacon shows the 개발 중 card with a disabled entry button,
    /// and TryLaunchStage refuses entry in both single-player (Explore) and
    /// online (OnlineMap) states — the scene never leaves the world map and
    /// the online launch callback never fires.
    /// </summary>
    public sealed class UnderDevelopmentBlockPlayModeTests
    {
        [UnityTest]
        public IEnumerator SinglePlayerEntryIsRefusedAtClosedBeacon()
        {
            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return AwaitSceneReady(() =>
                UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>()?.Sampler != null,
                "The world map did not initialize.");

            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage("story-7-3");
            yield return null;

            var beacon = map.NearestBeacon;
            Assert.That(beacon?.StageId, Is.EqualTo("story-7-3"));
            Assert.That(beacon.IsUnderDevelopment, Is.True, "story-7-3 must be flagged under development");
            Assert.That(beacon.IsLocked, Is.True, "a closed stage must present as locked");
            Assert.That(map.IsStageLocked("story-7-3"), Is.True);

            var enterButton = GameObject.Find("EnterStageBtn")?.GetComponent<Button>();
            Assert.That(enterButton, Is.Not.Null, "stage card entry button missing");
            Assert.That(enterButton.interactable, Is.False, "entry button must be disabled for a closed stage");
            Assert.That(ReadChildTmpText(enterButton.gameObject), Does.Contain("개발 중"),
                "entry button must carry the 개발 중 notice");

            // Take the evidence frame from the follow camera's pose at the
            // closed beacon (the physical camera blends too slowly under
            // batchmode test timing to frame it reliably).
            for (int i = 0; i < 10; i++) yield return null;
            Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("story-7-3"));
            CaptureEvidence(map, "story-7-3-blocked");
            yield return null;

            map.TryLaunchStage();
            for (int i = 0; i < 30; i++) yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"),
                "a closed stage must never leave the world map");
        }

        [UnityTest]
        public IEnumerator OnlineEntryIsRefusedAtClosedBeacon()
        {
            using var session = new IsolatedSession();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return AwaitSceneReady(() =>
                UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>()?.Sampler != null,
                "The world map did not initialize.");

            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);

            int launches = 0;
            map.EnterOnlineMap("story-8-2", _ => launches++);
            yield return null;
            Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("story-8-2"));

            map.TryLaunchStage();
            for (int i = 0; i < 10; i++) yield return null;
            Assert.That(launches, Is.Zero, "the online launch callback must not fire for a closed stage");
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"));
        }

        // The PlayMode test assembly does not reference Unity.TextMeshPro,
        // so the button label is read through reflection.
        private static string ReadChildTmpText(GameObject root)
        {
            foreach (var component in root.GetComponentsInChildren<Component>(true))
            {
                if (component == null || component.GetType().Name != "TextMeshProUGUI") continue;
                var property = component.GetType().GetProperty("text");
                return property?.GetValue(component) as string;
            }
            return null;
        }

        // URP render-request capture (the same mechanism the other QA tests
        // use), but shot from a throwaway camera placed at the follow
        // virtual camera's pose: the beacon's floating "개발 중" badge is
        // world geometry, so the frame shows the closed beacon as the
        // player sees it when the truck is parked on it.
        private static void CaptureEvidence(WorldMapDirector map, string fileStem)
        {
            string dir = Environment.GetEnvironmentVariable("OC2_DEVBLOCK_ARTIFACTS");
            if (string.IsNullOrEmpty(dir)) return;

            // followCamera is a CinemachineCamera, an assembly the test
            // project does not reference — reach it through reflection.
            var followField = map.GetType().GetField("followCamera");
            Assert.That(followField, Is.Not.Null);
            var follow = followField.GetValue(map) as Component;
            Assert.That(follow, Is.Not.Null);
            float fieldOfView = 35f;
            var lensProperty = follow.GetType().GetProperty("Lens");
            var lens = lensProperty?.GetValue(follow);
            var fovField = lens?.GetType().GetField("FieldOfView");
            if (fovField != null) fieldOfView = (float)fovField.GetValue(lens);

            var cameraGo = new GameObject("DevBlockCaptureCamera");
            var camera = cameraGo.AddComponent<Camera>();
            camera.transform.position = follow.transform.position;
            camera.transform.rotation = follow.transform.rotation;
            camera.fieldOfView = fieldOfView;
            camera.nearClipPlane = 0.3f;
            camera.farClipPlane = 200f;

            const int width = 1280;
            const int height = 720;
            var target = RenderTexture.GetTemporary(width, height, 24, RenderTextureFormat.ARGB32);
            var png = new Texture2D(width, height, TextureFormat.RGB24, mipChain: false);
            var previousActive = RenderTexture.active;
            try
            {
                var request = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                Assert.That(RenderPipeline.SupportsRenderRequest(camera, request), Is.True,
                    "The capture requires a graphics-enabled URP editor");
                RenderPipeline.SubmitRenderRequest(camera, request);

                RenderTexture.active = target;
                png.ReadPixels(new Rect(0f, 0f, width, height), 0, 0, recalculateMipMaps: false);
                png.Apply(updateMipmaps: false);
                var center = png.GetPixel(width / 2, height / 2);
                Assert.That(center.maxColorComponent, Is.GreaterThan(0.02f), "The frame appears unrendered");

                Directory.CreateDirectory(dir);
                File.WriteAllBytes(Path.Combine(dir, fileStem + ".png"), png.EncodeToPNG());
            }
            finally
            {
                RenderTexture.active = previousActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(png);
                UnityEngine.Object.Destroy(cameraGo);
            }
        }

        private static IEnumerator AwaitSceneReady(Func<bool> condition, string failure)
        {
            float deadline = Time.realtimeSinceStartup + 20f;
            while (!condition() && Time.realtimeSinceStartup < deadline)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public IsolatedSession()
            {
                var authType = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = authType.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);

                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadLocalSave)
                    PlayerPrefs.SetString(SaveKey, _localSave);
                else
                    PlayerPrefs.DeleteKey(SaveKey);
                Oc2GameSession.SelectedStageId = _selectedStage;
            }
        }
    }
}
