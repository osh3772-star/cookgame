using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    public sealed class OnlineMapFlowPlayModeTests
    {
        [UnityTest]
        public IEnumerator HostAndGuestCanWalkBoardAndDriveWithTheirOwnCameraTarget()
        {
            // Online launches follow the host's unlock state (2026-12-16);
            // this walk-through launches far stages, so open everything.
            using var session = new IsolatedSession(unlockAll: true);
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;

            var world = WorldMapDirector.Instance;
            world.EnterMainMenuState();
            world.EnterOnlineMenuState();
            Assert.That(world.State, Is.EqualTo(WorldMapGameState.OnlineMenu));
            Assert.That(world.Truck.ControlEnabled, Is.False);

            int launches = 0;
            string launchedStage = null;
            world.EnterOnlineMap(KitchenMatchDirector.OnlinePrototypeStage, id => { launches++; launchedStage = id; });
            object map = CreateOnlineMap(world, true);
            Assert.That(GameObject.Find("EnterStageBtn").GetComponent<Button>().interactable, Is.True);
            Assert.That(ReadField(world, "_onlineCameraTarget"), Is.SameAs(world.Truck.transform));
            world.TryLaunchStage("tutorial");
            Assert.That(launches, Is.Zero);
            world.TryLaunchStage();
            Assert.That(launches, Is.EqualTo(1));
            Assert.That(launchedStage, Is.EqualTo(KitchenMatchDirector.OnlinePrototypeStage));

            // Any stage the truck reaches can be launched online, not just
            // the map spawn stage: drive to a winter beacon and launch it.
            world.JumpToStage("xmas-05");
            world.TryLaunchStage();
            Assert.That(launches, Is.EqualTo(2));
            Assert.That(launchedStage, Is.EqualTo("xmas-05"));

            Invoke(map, "ToggleRide", 0);
            Invoke(map, "ToggleRide", 1);
            var host = GameObject.Find("OnlineMapChef1").transform;
            var guest = GameObject.Find("OnlineMapChef2").transform;
            Assert.That(ReadField(world, "_onlineCameraTarget"), Is.SameAs(host));
            Assert.That(host.Find("Visual/ChefPreviewModel_4"), Is.Not.Null);
            Assert.That(guest.Find("Visual/ChefPreviewModel_5"), Is.Not.Null);
            Assert.That(Vector3.Distance(host.position, guest.position), Is.GreaterThan(0.75f));

            Vector3 previousGuestPosition = guest.position;
            Invoke(map, "ReceiveGuestMove", Vector2.up, false);
            Invoke(map, "StepHost", 0.05f, Vector2.up, false);
            Assert.That(guest.position, Is.Not.EqualTo(previousGuestPosition));
            Assert.That((Vector2)ReadField(world.Truck, "_sharedMove"), Is.EqualTo(Vector2.zero));

            Invoke(map, "ToggleRide", 0);
            Invoke(map, "ToggleRide", 1);
            Assert.That(host.gameObject.activeSelf, Is.False);
            Assert.That(guest.gameObject.activeSelf, Is.False);
            Assert.That(ReadField(world, "_onlineCameraTarget"), Is.SameAs(world.Truck.transform));

            Invoke(map, "ReceiveGuestMove", Vector2.right, false);
            Invoke(map, "StepHost", 0.02f, Vector2.zero, false);
            Assert.That((Vector2)ReadField(world.Truck, "_sharedMove"), Is.EqualTo(Vector2.right));
            Invoke(map, "ReceiveGuestMove", Vector2.zero, false);
            Invoke(map, "StepHost", 0.02f, Vector2.up, false);
            Assert.That((Vector2)ReadField(world.Truck, "_sharedMove"), Is.EqualTo(Vector2.up));
            Invoke(map, "ReceiveGuestMove", Vector2.down, false);
            Invoke(map, "StepHost", 0.02f, Vector2.up, false);
            Assert.That((Vector2)ReadField(world.Truck, "_sharedMove"), Is.EqualTo(Vector2.zero));

            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;

            world = WorldMapDirector.Instance;
            world.EnterOnlineMap(KitchenMatchDirector.OnlinePrototypeStage, null);
            map = CreateOnlineMap(world, false);
            Assert.That(world.Truck.ControlEnabled, Is.False);
            Assert.That(GameObject.Find("EnterStageBtn").GetComponent<Button>().interactable, Is.False);
            world.TryLaunchStage();
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"));
            var truckPosition = world.Truck.transform.position;
            object riding = CreateRider(truckPosition, true);
            object walking = CreateRider(truckPosition + Vector3.right, false);

            Invoke(map, "ApplyReplica", truckPosition, 0f, 0f, false, walking, riding, 1f);
            Assert.That(ReadField(world, "_onlineCameraTarget"), Is.SameAs(world.Truck.transform));
            Invoke(map, "ApplyReplica", truckPosition, 0f, 0f, false, riding, walking, 1f);
            Assert.That(ReadField(world, "_onlineCameraTarget"), Is.SameAs(GameObject.Find("OnlineMapChef2").transform));
        }

        [UnityTest]
        public IEnumerator HostCannotLaunchAStageItsOwnSaveKeepsLocked()
        {
            // Empty save, progression on: World 3 is locked for the host, so
            // the shared map refuses it; the tutorial still launches.
            using var session = new IsolatedSession(unlockAll: false);
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;

            var world = WorldMapDirector.Instance;
            world.EnterMainMenuState();
            world.EnterOnlineMenuState();
            int launches = 0;
            string launchedStage = null;
            world.EnterOnlineMap(KitchenMatchDirector.OnlinePrototypeStage, id => { launches++; launchedStage = id; });
            CreateOnlineMap(world, true);

            world.JumpToStage("story-3-1");
            Assert.That(world.IsStageLocked("story-3-1"), Is.True);
            world.TryLaunchStage();
            Assert.That(launches, Is.Zero, "A stage locked in the host's save must not start online.");

            world.JumpToStage("tutorial");
            world.TryLaunchStage();
            Assert.That(launches, Is.EqualTo(1));
            Assert.That(launchedStage, Is.EqualTo("tutorial"));
        }

        [UnityTest]
        public IEnumerator KitchenSpawnsBothSelectedRostersFromRoom()
        {
            int classic = Array.IndexOf(Oc2GameSession.ChefRosterNamesKo, "클래식 셰프");
            Assert.That(classic, Is.GreaterThanOrEqualTo(0));

            void Configure(Scene scene, LoadSceneMode mode)
            {
                if (scene.name != "KitchenStageScene") return;
                UnityEngine.Object.FindFirstObjectByType<KitchenMatchDirector>()
                    .ConfigureOnlinePrototype(false, hostRoster: classic, guestRoster: Oc2GameSession.TripoChefRosterIndex);
            }

            SceneManager.sceneLoaded += Configure;
            try
            {
                yield return SceneManager.LoadSceneAsync("KitchenStageScene");
                yield return null;

                var match = UnityEngine.Object.FindFirstObjectByType<KitchenMatchDirector>();
                Assert.That(match.IsOnlinePrototypeClient, Is.True);
                Assert.That(match.Course.stageId, Is.EqualTo(KitchenMatchDirector.OnlinePrototypeStage));
                Assert.That(match.Chefs[0].GetComponentsInChildren<Transform>(true).Any(t => t.name == $"ChefFkRig_{classic}"));
                Assert.That(match.catalog.tripoChefAnimatorController, Is.Not.Null);
                Assert.That(match.Chefs[1].GetComponentsInChildren<Animator>(true)
                    .Any(animator => animator.runtimeAnimatorController == match.catalog.tripoChefAnimatorController));
            }
            finally
            {
                SceneManager.sceneLoaded -= Configure;
            }
        }

        /// <summary>Empty offline save and a chosen unlock-all flag, restored afterwards.</summary>
        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly bool _unlockAll = Oc2GameSession.PlaytestUnlockAllStages;
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public IsolatedSession(bool unlockAll)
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
                Oc2GameSession.PlaytestUnlockAllStages = unlockAll;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadLocalSave)
                    PlayerPrefs.SetString(SaveKey, _localSave);
                else
                    PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.PlaytestUnlockAllStages = _unlockAll;
                Oc2GameSession.SelectedStageId = _selectedStage;
            }
        }

        // The map presentation lives in the optional network assembly. Exercising it here also
        // checks that entering a world-map scene in the regular player loads that assembly.
        private static object CreateOnlineMap(WorldMapDirector world, bool host) =>
            Activator.CreateInstance(Type.GetType("Overcooked.Oc2OnlineMap, Overcooked.Netcode", true), world, host, 4, 5);

        private static object CreateRider(Vector3 position, bool riding) =>
            Activator.CreateInstance(Type.GetType("Overcooked.Oc2MapRiderPose, Overcooked.Netcode", true), position, 0f, riding);

        private static void Invoke(object instance, string method, params object[] args) =>
            instance.GetType().GetMethod(method).Invoke(instance, args);

        private static object ReadField(object instance, string field) =>
            instance.GetType().GetField(field, BindingFlags.Instance | BindingFlags.NonPublic).GetValue(instance);
    }
}
