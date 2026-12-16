using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Gamepad Phase A (design doc 2026-11-26) end-to-end verification with
    /// virtual gamepads: Switch letter layout in the kitchen (A = interact,
    /// B = dash, Y = work, X = swap, + = pause), press-to-join slot
    /// assignment with a real second pad for player 2, disconnect fallback,
    /// and the world map flow (A confirms/enters, B is back/boost, the
    /// truck boost moved from A to B). Keyboard control must keep working
    /// alongside a connected pad.
    /// </summary>
    public sealed class GamepadInputPlayModeTests : InputTestFixture
    {
        private KitchenMatchDirector _match;

        private static void ResetLoadedInputActionAssets()
        {
            foreach (var es in UnityEngine.Object.FindObjectsByType<UnityEngine.EventSystems.EventSystem>(FindObjectsSortMode.None))
            {
                if (es != null) UnityEngine.Object.DestroyImmediate(es.gameObject);
            }
            InputSystem.DisableAllEnabledActions();

            var stateField = typeof(InputActionAsset).GetField("m_SharedStateForAllMaps", BindingFlags.Instance | BindingFlags.NonPublic);
            var mapStateField = typeof(InputActionMap).GetField("m_State", BindingFlags.Instance | BindingFlags.NonPublic);
            foreach (var asset in Resources.FindObjectsOfTypeAll<InputActionAsset>())
            {
                if (asset == null) continue;
                asset.Disable();
                if (stateField?.GetValue(asset) is IDisposable sharedState)
                {
                    sharedState.Dispose();
                    stateField.SetValue(asset, null);
                }
                foreach (var map in asset.actionMaps)
                {
                    mapStateField?.SetValue(map, null);
                }
            }
        }

        public override void Setup()
        {
            // Dispose cached m_SharedStateForAllMaps on loaded InputActionAssets
            // BEFORE InputTestFixture.SaveAndReset swaps InputSystem.manager.
            ResetLoadedInputActionAssets();
            base.Setup();
            Oc2PadInput.ResetAll();
        }

        public override void TearDown()
        {
            ResetLoadedInputActionAssets();
            Oc2PadInput.ResetAll();
            base.TearDown();
        }

        private sealed class SavedKeys : IDisposable
        {
            private readonly System.Collections.Generic.Dictionary<string, int> _previous = new();
            public SavedKeys()
            {
                foreach (var binding in GameKeys.All)
                {
                    string pref = $"oc2.keys.v1.{binding.Layout}.{binding.Action}";
                    if (PlayerPrefs.HasKey(pref)) _previous[pref] = PlayerPrefs.GetInt(pref);
                }
                GameKeys.ResetAll();
            }

            public void Dispose()
            {
                GameKeys.ResetAll();
                foreach (var pair in _previous) PlayerPrefs.SetInt(pair.Key, pair.Value);
                PlayerPrefs.Save();
                GameKeys.Reload();
            }
        }

        [Test]
        public void RemappedWorkAndMiniHoldsUseIndependentPlayerKeys()
        {
            using var keys = new SavedKeys();
            var kb = InputSystem.AddDevice<Keyboard>();
            var work = GameKeys.Get(KeyLayout.KitchenLeft, GameAction.Work);
            var mini = GameKeys.Get(KeyLayout.MiniLeft, GameAction.Work);
            Assert.That(GameKeys.TryBind(work, Key.Enter, out var conflict), Is.False);
            Assert.That(conflict.Layout, Is.EqualTo(KeyLayout.KitchenRight));
            Assert.That(GameKeys.TryBind(work, Key.Escape, out _), Is.False);
            Assert.That(GameKeys.TryBind(work, Key.Tab, out _), Is.False);
            Assert.That(GameKeys.TryBind(work, Key.J, out _), Is.True);
            Assert.That(GameKeys.TryBind(mini, Key.K, out _), Is.True);
            Assert.That(GameKeys.TryBind(GameKeys.Get(KeyLayout.MiniLeft, GameAction.Dash), Key.J, out _), Is.True);
            GameKeys.Reload();
            Assert.That(work.Primary, Is.EqualTo(Key.J));
            Assert.That(mini.Primary, Is.EqualTo(Key.K));
            InputSystem.QueueStateEvent(kb, new KeyboardState(Key.F, Key.C, Key.LeftCtrl));
            InputSystem.Update();
            Assert.That(ChefController.ReadSchemeInput(Oc2KeyboardScheme.Wasd, 0).workHeld, Is.False);
            var player = new Minigame.MgLocalInput(() => ChefController.ReadMiniInput(Oc2KeyboardScheme.Wasd, 0));
            InputSystem.QueueStateEvent(kb, new KeyboardState(Key.J, Key.K));
            InputSystem.Update();
            Assert.That(ChefController.ReadSchemeInput(Oc2KeyboardScheme.Wasd, 0).workPressed, Is.True);
            Assert.That(ChefController.ReadSchemeInput(Oc2KeyboardScheme.Arrows, 1).workHeld, Is.False);
            Assert.That(ChefController.ReadLocalOnlineInput().workHeld, Is.True);
            player.Poll();
            var first = player.Sample(0);
            Assert.That(first.pressY, Is.EqualTo(1));
            Assert.That(first.pressB, Is.EqualTo(1));
            Assert.That(first.IsHeld(Minigame.MgInput.HeldY | Minigame.MgInput.HeldB), Is.True);
            InputSystem.Update();
            player.Poll();
            var held = player.Sample(1);
            Assert.That(held.pressY, Is.EqualTo(1));
            Assert.That(held.IsHeld(Minigame.MgInput.HeldB), Is.True);
            InputSystem.QueueStateEvent(kb, new KeyboardState());
            InputSystem.Update();
            player.Poll();
            Assert.That(player.Sample(2).held, Is.Zero);
            GameKeys.ResetAll();
            Assert.That(work.Primary, Is.EqualTo(Key.F));
        }

        [UnityTest]
        public IEnumerator SettingsCaptureUpdatesRealTruckInputAndKeepsEscapeInsideThePage()
        {
            using var session = new IsolatedSession();
            using var keys = new SavedKeys();
            var kb = InputSystem.AddDevice<Keyboard>();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return Frames(3);
            var world = WorldMapDirector.Instance;
            world.EnterExploreState(true);
            world.ToggleSettings(true);
            void Click(string id) => GameObject.Find(id).GetComponent<UnityEngine.UI.Button>().onClick.Invoke();
            Click("KeyboardSettingsBtn");
            yield return Frames(2);
            // Find the ride row by its action label, independent of the visual column order.
            var ride = GameKeys.Get(KeyLayout.Map, GameAction.Ride);
            string Caption(Component t) => t.GetType().GetProperty("text")?.GetValue(t) as string;
            var label = GameObject.Find("KeyboardSettings").GetComponentsInChildren<Component>()
                .Single(t => t.name == "Action" && Caption(t) == Oc2Loc.T(ride.Label));
            var button = label.transform.parent.GetComponentInChildren<UnityEngine.UI.Button>();
            button.onClick.Invoke();
            yield return Frames(2);
            Press(kb.escapeKey);
            yield return Frames(2);
            Assert.That(ride.Primary, Is.EqualTo(Key.E));
            Assert.That(world.State, Is.EqualTo(WorldMapGameState.Settings));
            Assert.That(KeyboardSettingsView.TakesInput, Is.True);
            Release(kb.escapeKey);
            yield return Frames(2);
            button.onClick.Invoke();
            yield return Frames(2);
            Press(kb.oKey);
            yield return Frames(2);
            Assert.That(ride.Primary, Is.EqualTo(Key.O));
            Assert.That(Caption(button.GetComponentsInChildren<Component>().Single(t => t.GetType().Name == "TextMeshProUGUI")), Is.EqualTo("O"));
            Release(kb.oKey);
            Click("BackToSettings");
            yield return Frames(2);
            world.ToggleSettings(false);
            world.EnterOnlineMap(KitchenMatchDirector.OnlinePrototypeStage, _ => { });
            world.JumpToStage("xmas-05"); // Park on the accessible land used by the online-map flow test.
            var mapType = Type.GetType("Overcooked.Oc2OnlineMap, Overcooked.Netcode", true);
            var map = Activator.CreateInstance(mapType, world, true, 4, 5);
            var peerType = Type.GetType("Overcooked.Oc2OnlineKitchen, Overcooked.Netcode", true);
            var host = new GameObject("Test map input");
            host.SetActive(false);
            try
            {
                var peer = host.AddComponent(peerType);
                const BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
                peerType.GetField("_map", flags).SetValue(peer, map);
                peerType.GetField("_hostRole", flags).SetValue(peer, true);
                void Tick() => peerType.GetMethod("UpdateMap", flags).Invoke(peer, null);
                bool Riding() => (bool)mapType.GetProperty("LocalRiding").GetValue(map);
                void Input(params Key[] pressed)
                {
                    InputSystem.QueueStateEvent(kb, new KeyboardState(pressed));
                    InputSystem.Update();
                }

                Assert.That(Riding(), Is.True);
                Assert.That(mapType.GetProperty("CanExit").GetValue(map), Is.True, "The truck must be parked on land.");
                Input(Key.E);
                Tick();
                Assert.That(Riding(), Is.True, "The former key must leave the player on board.");
                Input(Key.O);
                Assert.That(GameKeys.Pressed(KeyLayout.Map, GameAction.Ride), Is.True, "The new ride edge must reach the map.");
                Tick();
                Assert.That(Riding(), Is.False, "The new key must disembark the host.");
                Input();
                Input(Key.O);
                Tick();
                Assert.That(Riding(), Is.True, "The same key must board the parked truck.");
                Assert.That(GameKeys.TryBind(GameKeys.Get(KeyLayout.Map, GameAction.Up), Key.I, out _), Is.True);
                Assert.That(GameKeys.TryBind(GameKeys.Get(KeyLayout.Map, GameAction.Dash), Key.P, out _), Is.True);
                InputSystem.QueueStateEvent(kb, new KeyboardState(Key.I, Key.P));
                InputSystem.Update();
                Assert.That(WorldMapTruckController.ReadPlayerMoveInput(out var boost), Is.EqualTo(Vector2.up));
                Assert.That(boost, Is.True);
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(host);
            }
        }


        [UnityTest]
        public IEnumerator TitleStartsWithAnyKeyClickOrPadConfirm()
        {
            using var session = new IsolatedSession();
            var keyboard = InputSystem.AddDevice<Keyboard>();
            var mouse = InputSystem.AddDevice<Mouse>();
            var pad = InputSystem.AddDevice<Gamepad>();
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return Frames(3);
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.Title));

            Press(keyboard.zKey);
            yield return Frames(3);
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.MainMenu));
            Release(keyboard.zKey);
            yield return Frames(2);

            Press(keyboard.escapeKey);
            yield return Frames(3);
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.Title));
            Release(keyboard.escapeKey);
            yield return Frames(2);

            // The pointer is over the story card that will appear on the next screen.
            Set(mouse.position, new Vector2(Screen.width * 0.5f, Screen.height * 0.5f));
            yield return Frames(2);
            Press(mouse.leftButton);
            yield return Frames(2);
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.Title));
            Release(mouse.leftButton);
            yield return Frames(3);
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.MainMenu), "The click must stop at the title.");

            map.EnterTitleState();
            Press(pad.buttonEast);
            yield return Frames(3);
            Assert.That(map.State, Is.EqualTo(WorldMapGameState.MainMenu));
        }

        // Case 1: A interacts; B does not (the pre-Phase-A layout had them swapped).
        [UnityTest]
        public IEnumerator PadAInteracts_PadBDoesNotInteract()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("tutorial");
                var pad = InputSystem.AddDevice<Gamepad>();
                var chef = _match.Chefs[0];
                FaceStation(_match, chef, Station(_match, "tut_crate_lettuce"));

                Press(pad.buttonSouth);
                yield return Frames(3);
                Release(pad.buttonSouth);
                yield return Frames(2);
                Assert.That(chef.HeldData, Is.Null, "B (south) must not interact - it is the dash button now.");
                Assert.That(Oc2PadInput.PadForPlayer(0), Is.SameAs(pad), "The first pad input must claim slot 0.");

                Press(pad.buttonEast);
                yield return Frames(3);
                Release(pad.buttonEast);
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("lettuce"), "A (east) must pick up from the faced crate.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 2: B dashes.
        [UnityTest]
        public IEnumerator PadBDashes()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("tutorial");
                var pad = InputSystem.AddDevice<Gamepad>();
                var chef = _match.Chefs[0];

                Set(pad.leftStick, new Vector2(1f, 0f));
                Press(pad.buttonSouth);
                bool dashed = false;
                for (int i = 0; i < 15 && !dashed; i++)
                {
                    yield return null;
                    dashed = chef.IsDashing;
                }
                Release(pad.buttonSouth);
                Set(pad.leftStick, Vector2.zero);
                Assert.That(dashed, Is.True, "B (south) while moving must trigger the dash burst.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 3: Y held performs work (chopping) through the real input path.
        [UnityTest]
        public IEnumerator PadYWorkHeldChops()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("tutorial");
                var pad = InputSystem.AddDevice<Gamepad>();
                var chef = _match.Chefs[0];

                FaceStation(_match, chef, Station(_match, "tut_crate_lettuce"));
                Press(pad.buttonEast);
                yield return Frames(3);
                Release(pad.buttonEast);
                Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("lettuce"));

                var board = Station(_match, "tut_board_1");
                FaceStation(_match, chef, board);
                Press(pad.buttonEast);
                yield return Frames(3);
                Release(pad.buttonEast);
                Assert.That(board.Item, Is.Not.Null, "A must place the held ingredient on the board.");
                Assert.That(chef.HeldData, Is.Null);

                // Let the release land in its own input update before the
                // next press: queueing a release and another button's press
                // back-to-back makes the fixture's delta-event snapshot
                // resurrect the released button as a fresh press (the chef
                // would pick the item straight back up). A real pad sends
                // separate reports, so this is test-side sequencing only.
                yield return Frames(2);
                Press(pad.buttonWest);
                bool sawChopping = false;
                for (int i = 0; i < 300 && board.Item != null && board.Item.prepState != IngredientPrepState.Chopped; i++)
                {
                    yield return null;
                    sawChopping |= chef.IsChopping;
                }
                Release(pad.buttonWest);
                Assert.That(sawChopping, Is.True, "Holding Y must keep the chef chopping.");
                Assert.That(board.Item?.prepState, Is.EqualTo(IngredientPrepState.Chopped),
                    "Holding Y must finish the chop through the real input path.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 4 (2026-12-16 explicit 2P): in a solo round the second pad's A
        // only books two players for the next round; the count of the running
        // round never changes. The next round loads as 2P and pad 2 drives chef 2.
        [UnityTest]
        public IEnumerator SecondPadJoinsPlayer2()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("story-1-1");
                var pad1 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad1);
                Assert.That(Oc2PadInput.PadForPlayer(0), Is.SameAs(pad1));
                Assert.That(_match.Chefs[1].WasHumanDriven, Is.False);
                Assert.That(_match.CurrentPlayerCount, Is.EqualTo(1));

                var pad2 = InputSystem.AddDevice<Gamepad>();
                Press(pad2.buttonEast);
                yield return Await(() => Oc2GameSession.LocalTwoPlayer, 60,
                    "The second pad's A never asked to join.");
                Release(pad2.buttonEast);
                Assert.That(Oc2PadInput.PadForPlayer(1), Is.SameAs(pad2));
                Assert.That(_match.Chefs[1].WasHumanDriven, Is.False, "A solo round must not hand chef 2 to player 2.");
                Assert.That(_match.CurrentPlayerCount, Is.EqualTo(1),
                    "Joining must not change the running round's player count.");
                Assert.That(_match.LocalPlayerCountChangesNextRound, Is.True);

                yield return LoadKitchen("story-1-1");
                Assert.That(_match.CurrentPlayerCount, Is.EqualTo(2), "The next round must load for two players.");
                Press(pad2.buttonEast);
                yield return Await(() => _match.Chefs[1].WasHumanDriven, 60,
                    "In a 2P round the second pad never drove chef 2.");
                Release(pad2.buttonEast);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 5: two pads drive separate chefs; slots never cross.
        [UnityTest]
        public IEnumerator TwoPadsDriveSeparateChefs()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                Oc2GameSession.LocalTwoPlayer = true;
                yield return LoadKitchen("story-1-1");
                var pad1 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad1);
                var pad2 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad2);
                Assert.That(Oc2PadInput.PadForPlayer(1), Is.SameAs(pad2));

                Vector3 chef1Start = _match.Chefs[0].transform.position;
                Vector3 chef2Start = _match.Chefs[1].transform.position;
                Set(pad2.leftStick, new Vector2(0f, 1f));
                yield return Frames(25);
                Set(pad2.leftStick, Vector2.zero);

                float chef1Move = Vector3.Distance(chef1Start, _match.Chefs[0].transform.position);
                float chef2Move = Vector3.Distance(chef2Start, _match.Chefs[1].transform.position);
                Assert.That(chef2Move, Is.GreaterThan(0.4f), "Pad 2's stick must move chef 2.");
                Assert.That(chef1Move, Is.LessThan(0.05f), "Pad 2's stick must never move chef 1.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 6: + toggles pause from a pad, both ways.
        [UnityTest]
        public IEnumerator PadStartTogglesPause()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("tutorial");
                var pad = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad);

                Press(pad.startButton);
                yield return Await(() => _match.State == KitchenMatchState.Paused, 60,
                    "+ (start) never paused the match.");
                Release(pad.startButton);
                yield return Frames(2);

                Press(pad.startButton);
                yield return Await(() => _match.State == KitchenMatchState.Playing, 60,
                    "+ (start) never resumed the match.");
                Release(pad.startButton);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 7: X swaps the focused chef only from the P1 slot's pad.
        [UnityTest]
        public IEnumerator PadXSwapsOnlyFromPlayer1Pad()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return LoadKitchen("tutorial");
                var pad1 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad1);
                var pad2 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad2);
                Assert.That(_match.ActiveChefIndex, Is.EqualTo(0));

                Press(pad2.buttonNorth);
                yield return Frames(4);
                Release(pad2.buttonNorth);
                Assert.That(_match.ActiveChefIndex, Is.EqualTo(0), "X on the P2 pad must not swap the focus.");

                Press(pad1.buttonNorth);
                yield return Await(() => _match.ActiveChefIndex == 1, 60,
                    "X on the P1 pad never swapped the focused chef.");
                Release(pad1.buttonNorth);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 8: removing the P2 pad frees the slot; the 2P round stays 2P.
        [UnityTest]
        public IEnumerator PadDisconnectFallsBackKeepsLatch()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                Oc2GameSession.LocalTwoPlayer = true;
                yield return LoadKitchen("story-1-1");
                var pad1 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad1);
                var pad2 = InputSystem.AddDevice<Gamepad>();
                Press(pad2.buttonEast);
                yield return Await(() => _match.Chefs[1].WasHumanDriven, 60,
                    "The second pad never joined.");
                Release(pad2.buttonEast);
                Assert.That(_match.CurrentPlayerCount, Is.EqualTo(2));

                InputSystem.RemoveDevice(pad2);
                yield return Await(() => Oc2PadInput.PadForPlayer(1) == null, 60,
                    "The removed pad kept its slot.");
                Assert.That(_match.Chefs[1].WasHumanDriven, Is.True,
                    "The WasHumanDriven latch must survive a mid-round disconnect.");
                Assert.That(_match.CurrentPlayerCount, Is.EqualTo(2),
                    "The player count must not change mid-round when a pad drops.");
                Assert.That(Oc2PadInput.PadForPlayer(0), Is.SameAs(pad1), "Pad 1 must keep slot 0.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 9: at a beacon, A enters the stage and B does not.
        [UnityTest]
        public IEnumerator WorldMapPadAEntersStage_PadBDoesNot()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage("tutorial");
                Assert.That(map.NearestBeacon?.StageId, Is.EqualTo("tutorial"));

                var pad = InputSystem.AddDevice<Gamepad>();
                Press(pad.buttonSouth);
                yield return Frames(5);
                Release(pad.buttonSouth);
                Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo("WorldMapScene"),
                    "B (south) must not enter a stage - the old buttonSouth entry is gone.");
                // B in Explore is the truck boost (held); it must not open
                // settings either - the design table gives B only "back"
                // roles (close settings, leave character select).
                Assert.That(map.State, Is.EqualTo(WorldMapGameState.Explore),
                    "B in Explore must stay in Explore (no stage entry, no settings).");

                Press(pad.buttonEast);
                yield return AwaitSceneRealtime("KitchenStageScene",
                    "A (east) at a beacon never entered the kitchen.");
                Release(pad.buttonEast);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 10: in character select, the second pad claims slot 1 by cycling the 2P carousel.
        [UnityTest]
        public IEnumerator CharacterSelectSecondPadCyclesSecondCarousel()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                // Let the title screen render a few frames first: entering
                // character select on the very first rendered frame of a
                // cold URP pipeline fails RenderTexture creation under the
                // batchmode null graphics device.
                yield return Frames(5);
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterCharacterSelectState();
                yield return null;

                var pad1 = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad1);
                Assert.That(Oc2PadInput.PadForPlayer(0), Is.SameAs(pad1));

                int roster0Before = Oc2GameSession.GetChefRosterIndex(0);
                int roster1Before = Oc2GameSession.GetChefRosterIndex(1);
                var pad2 = InputSystem.AddDevice<Gamepad>();
                Set(pad2.leftStick, new Vector2(1f, 0f));
                yield return Await(() => Oc2GameSession.GetChefRosterIndex(1) != roster1Before, 60,
                    "The second pad's carousel input never cycled the 2P carousel.");
                Set(pad2.leftStick, Vector2.zero);
                Assert.That(Oc2PadInput.PadForPlayer(1), Is.SameAs(pad2),
                    "Cycling the 2P carousel must claim slot 1 for that pad.");
                Assert.That(Oc2GameSession.GetChefRosterIndex(0), Is.EqualTo(roster0Before),
                    "The second pad must not touch the 1P carousel.");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 11: the truck boost is B now; A no longer boosts.
        [UnityTest]
        public IEnumerator TruckBoostIsOnB_NotOnA()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
                Assert.That(map, Is.Not.Null);
                map.EnterExploreState(instant: true);
                map.JumpToStage("tutorial");
                var truck = map.Truck;
                Assert.That(truck, Is.Not.Null);

                var pad = InputSystem.AddDevice<Gamepad>();

                // Phase A: stick alone settles at the unboosted top speed.
                Set(pad.leftStick, new Vector2(0f, 1f));
                yield return Frames(40);
                float cruising = truck.Speed;
                Assert.That(cruising, Is.GreaterThan(3f), "The truck never reached cruising speed on the stick alone.");
                yield return StopTruck(map, pad);

                // Phase B: holding A must not raise the top speed.
                Set(pad.leftStick, new Vector2(1f, 0f));
                Press(pad.buttonEast);
                yield return Frames(40);
                float withEast = truck.Speed;
                Release(pad.buttonEast);
                Assert.That(withEast, Is.LessThan(cruising * 1.12f),
                    "A (east) must not boost - it collided with beacon entry and moved to B.");
                yield return StopTruck(map, pad);

                // Phase C: holding B boosts, unified with the kitchen dash.
                Set(pad.leftStick, new Vector2(0f, -1f));
                Press(pad.buttonSouth);
                yield return Frames(40);
                float withSouth = truck.Speed;
                Release(pad.buttonSouth);
                Set(pad.leftStick, Vector2.zero);
                Assert.That(withSouth, Is.GreaterThan(cruising * 1.25f),
                    "B (south) must boost the truck (1.48x top speed).");
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        // Case 12: the keyboard sets keep working while a pad is connected.
        [Test]
        public void OnlineKeyboardReadsWasdAndArrowKeys()
        {
            var keyboard = InputSystem.AddDevice<Keyboard>();
            InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.W, Key.D));
            InputSystem.Update();
            Assert.That(ChefController.ReadLocalOnlineInput().move, Is.EqualTo(new Vector2(1f, 1f).normalized));

            InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.A, Key.S));
            InputSystem.Update();
            Assert.That(ChefController.ReadLocalOnlineInput().move, Is.EqualTo(new Vector2(-1f, -1f).normalized));

            InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.UpArrow));
            InputSystem.Update();
            Assert.That(ChefController.ReadLocalOnlineInput().move, Is.EqualTo(Vector2.up));
        }

        [Test]
        public void OnlineKeyboardReadsSharedActionKeys()
        {
            var keyboard = InputSystem.AddDevice<Keyboard>();
            Press(keyboard.eKey);
            Assert.That(ChefController.ReadLocalOnlineInput().interactPressed, Is.True);
            Release(keyboard.eKey);
            Press(keyboard.spaceKey);
            Assert.That(ChefController.ReadLocalOnlineInput().interactPressed, Is.True);
            Release(keyboard.spaceKey);

            Press(keyboard.fKey);
            var work = ChefController.ReadLocalOnlineInput();
            Assert.That(work.workPressed, Is.True);
            Assert.That(work.workHeld, Is.True);
            Release(keyboard.fKey);
            Assert.That(ChefController.ReadLocalOnlineInput().workHeld, Is.False);

            Press(keyboard.leftShiftKey);
            Assert.That(ChefController.ReadLocalOnlineInput().dashPressed, Is.True);
            Release(keyboard.leftShiftKey);
        }

        [UnityTest]
        public IEnumerator KeyboardStillWorksWithPadConnected()
        {
            using var session = new IsolatedSession();
            float prevCapture = Time.captureDeltaTime;
            float prevScale = Time.timeScale;
            Time.captureDeltaTime = 0.04f;
            Time.timeScale = 1f;
            try
            {
                Oc2GameSession.PrimaryKeyboardScheme = Oc2KeyboardScheme.Arrows;
                Oc2GameSession.LocalTwoPlayer = true;
                yield return LoadKitchen("story-1-1");
                var pad = InputSystem.AddDevice<Gamepad>();
                yield return ClaimPad(pad);
                var kb = InputSystem.AddDevice<Keyboard>();

                var chef1 = _match.Chefs[0];
                Vector3 start = chef1.transform.position;
                Press(kb.rightArrowKey);
                yield return Frames(25);
                Release(kb.rightArrowKey);
                Assert.That(Vector3.Distance(start, chef1.transform.position), Is.GreaterThan(0.5f),
                    "The P1 arrow set must still drive the focused chef with a pad connected.");

                Press(kb.wKey);
                yield return Await(() => _match.Chefs[1].WasHumanDriven, 60,
                    "The P2 WASD set must still wake chef 2 with a pad connected.");
                Release(kb.wKey);
            }
            finally
            {
                Time.captureDeltaTime = prevCapture;
                Time.timeScale = prevScale;
            }
        }

        [UnityTest]
        public IEnumerator WashingMovesTheApronClothAndLeavesTheKnifeStowed()
        {
            using var session = new IsolatedSession();
            float previous = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            var baked = new Mesh();
            try
            {
                yield return LoadKitchen("story-1-3");
                var chef = _match.Chefs[0];
                var sink = _match.Stations.First(st => st.Spec.kind == StationKind.Sink);
                var joints = chef.GetComponentsInChildren<Transform>(true);
                var knife = joints.First(t => t.name == "KnifeSocket_R");
                var elbow = joints.First(t => t.name == "forearm_R");
                var cloth = chef.GetComponentsInChildren<SkinnedMeshRenderer>().First(r => r.name == "WovenServiceTowel");
                Assert.That(cloth.bones.Select(bone => bone.name), Is.EquivalentTo(new[] { "TowelPin", "TowelFold", "TowelHem" }));
                sink.SetItemData(KitchenItemData.CreatePlate(dirty: true));
                FaceStation(_match, chef, sink);
                var rest = elbow.localRotation;
                cloth.BakeMesh(baked, true);
                var vertices = baked.vertices;
                var pad = InputSystem.AddDevice<Gamepad>();
                Press(pad.buttonWest);
                yield return Frames(4);
                Assert.IsTrue(chef.IsWashing);
                Assert.Greater(sink.Item.progress01, 0f);
                Assert.IsFalse(knife.gameObject.activeSelf);
                Assert.Greater(Quaternion.Angle(elbow.localRotation, rest), 10f);
                cloth.BakeMesh(baked, true);
                var maxDeflection = baked.vertices.Zip(vertices, Vector3.Distance).Max();
                Assert.Greater(maxDeflection, 0.001f, "The skinned hem must move with the wash stroke.");
                Release(pad.buttonWest);
                yield return Frames(8);
                Assert.IsFalse(chef.IsWashing);
                Assert.Less(Quaternion.Angle(elbow.localRotation, rest), 0.1f);
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(baked);
                Time.captureDeltaTime = previous;
            }
        }

        [UnityTest]
        public IEnumerator RunningTapTracksTheDishForBothChefRigs()
        {
            using var session = new IsolatedSession();
            float previous = Time.captureDeltaTime;
            Time.captureDeltaTime = 1f / 60f;
            var pad = InputSystem.AddDevice<Gamepad>();
            try
            {
                foreach (int slot in new[] { 0, Oc2GameSession.TripoChefRosterIndex })
                {
                    Oc2GameSession.SetChefRosterIndex(0, slot);
                    yield return LoadKitchen("story-1-3");
                    var chef = _match.Chefs[0];
                    var sink = _match.Stations.First(st => st.Spec.kind == StationKind.Sink);
                    var jet = sink.GetComponentsInChildren<Transform>(true).First(t => t.name == "WaterJet");
                    var splash = sink.GetComponentsInChildren<Transform>(true).First(t => t.name == "WaterImpact");
                    var wrists = chef.GetComponentsInChildren<Transform>(true);
                    var grip = wrists.First(t => t.name == "hand_L" || t.name == "hand.L");
                    var scrub = wrists.First(t => t.name == "hand_R" || t.name == "hand.R");
                    Assert.IsFalse(jet.gameObject.activeSelf);
                    Assert.IsTrue(jet.GetComponent<MeshRenderer>().sharedMaterial.shader.isSupported);

                    foreach (bool cup in new[] { false, true })
                    {
                        sink.SetItemData(cup ? KitchenItemData.CreateCup(true) : KitchenItemData.CreatePlate(true));
                        FaceStation(_match, chef, sink);
                        yield return Frames(12);
                        var dish = sink.ItemView.transform;
                        var idle = dish.position;
                        Press(pad.buttonWest);
                        yield return Frames(18);
                        yield return new WaitForFixedUpdate();
                        Assert.IsTrue(chef.IsWashing);
                        Assert.Greater(sink.Item.progress01, 0f);
                        Assert.IsTrue(jet.gameObject.activeInHierarchy);
                        Assert.Less(Vector3.Distance(jet.TransformPoint(Vector3.down), splash.position), 0.008f);
                        Assert.Greater(jet.position.y, splash.position.y + 0.045f);
                        Assert.Less(Vector3.ProjectOnPlane(jet.position - splash.position, Vector3.up).magnitude, 0.085f);
                        if (!cup)
                        {
                            var basinLip = sink.GetComponentsInChildren<Transform>(true).Single(t => t.name == "BasinLip");
                            var porcelain = dish.GetComponentsInChildren<MeshRenderer>().Single(r => r.name.StartsWith("SculleryPlate"));
                            for (int stroke = 0; stroke < 4; stroke++)
                            {
                                Assert.Greater(porcelain.bounds.min.y, basinLip.position.y,
                                    "The plate must clear the enamel lip while being scrubbed.");
                                var rim = dish.TransformPoint(new Vector3(-0.19f, 0.043f, 0f));
                                Assert.Less(Vector3.Distance(grip.position, rim), 0.06f);
                                var local = dish.InverseTransformPoint(scrub.position);
                                Assert.Less(new Vector2(local.x, local.z).magnitude, 0.19f);
                                Assert.Less(Mathf.Abs(local.y - 0.045f), 0.09f);
                                var wetSpot = dish.InverseTransformPoint(splash.position);
                                Assert.Less(new Vector2(wetSpot.x, wetSpot.z).magnitude, 0.19f);
                                Assert.That(wetSpot.y, Is.InRange(0.035f, 0.08f));
                                yield return Frames(4);
                                yield return new WaitForFixedUpdate();
                            }
                        }
                        yield return null;
                        Release(pad.buttonWest);
                        yield return Frames(5);
                        Assert.IsFalse(jet.gameObject.activeSelf);
                        Assert.IsFalse(splash.gameObject.activeSelf);
                        Assert.Less(Vector3.Distance(dish.position, idle), 0.001f);

                        Press(pad.buttonWest);
                        yield return Frames(92);
                        Assert.IsFalse(sink.Item.isDirty);
                        Assert.IsFalse(jet.gameObject.activeSelf);
                        Release(pad.buttonWest);
                        yield return Frames(3);
                    }
                }
            }
            finally { Time.captureDeltaTime = previous; }
        }

        [UnityTest]
        public IEnumerator ChopReachesTheBoardAndLiftsClearBetweenStrokes()
        {
            using var session = new IsolatedSession();
            float previous = Time.captureDeltaTime;
            Time.captureDeltaTime = 1f / 60f;
            var pad = InputSystem.AddDevice<Gamepad>();
            try
            {
                foreach (int slot in new[] { 0, Oc2GameSession.TripoChefRosterIndex })
                {
                    Oc2GameSession.SetChefRosterIndex(0, slot);
                    yield return LoadKitchen("story-1-1");
                    var chef = _match.Chefs[0];
                    var board = _match.Stations.First(st => st.Spec.kind == StationKind.ChoppingBoard);
                    board.SetItemData(KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole));
                    FaceStation(_match, chef, board);
                    var edge = chef.GetComponentsInChildren<MeshFilter>(true).First(f => f.name == "ChefKnife").transform;
                    var surface = board.GetComponentsInChildren<MeshRenderer>().First(r => r.name == "anchor_station_chopping_board_surface");
                    Press(pad.buttonWest);
                    yield return Frames(12);
                    int contacts = 0;
                    bool above = true;
                    float clearance = 0f;
                    bool sawContactBurst = false;
                    var boardUi = board.transform.Find("StationWorldCanvas");
                    for (int i = 0; i < 42; i++)
                    {
                        yield return new WaitForFixedUpdate();
                        Vector3 tip = edge.TransformPoint(new Vector3(0f, -0.075f, 0.29f));
                        float height = tip.y - surface.bounds.max.y;
                        Assert.Greater(height, -0.02f, "The cutting edge must stay at the board surface.");
                        clearance = Mathf.Max(clearance, height);
                        if (height < 0.055f && above)
                        {
                            var food = board.ItemView.GetComponentInChildren<MeshRenderer>().bounds;
                            Assert.Less(Vector3.ProjectOnPlane(tip - food.center, Vector3.up).magnitude, 0.18f);
                            Assert.Greater(Vector3.ProjectOnPlane(boardUi.position - board.transform.position, Vector3.up).magnitude, .4f,
                                "The progress bar must move out of the working chef's silhouette.");
                            if (!sawContactBurst)
                            {
                                var tint = (Color32)KitchenModelFactory.ColorForIngredient("fish", IngredientPrepState.Chopped);
                                foreach (var effect in Oc2VfxDirector.Instance.GetComponentsInChildren<ParticleSystem>())
                                {
                                    if (!((Color32)effect.main.startColor.color).Equals(tint)) continue;
                                    if (Vector3.Distance(effect.transform.position, tip) < .13f) sawContactBurst = true;
                                }
                            }
                            contacts++;
                            above = false;
                        }
                        if (height > 0.12f) above = true;
                    }
                    Assert.GreaterOrEqual(contacts, 2, "Successive cutting strokes must return to the food.");
                    Assert.Greater(clearance, 0.18f);
                    Assert.IsTrue(sawContactBurst, "Chopping fish must emit food-coloured fragments at the blade.");
                    Assert.IsTrue(chef.IsChopping);
                    yield return null;
                    Release(pad.buttonWest);
                    yield return Frames(4);
                    Assert.IsFalse(edge.gameObject.activeInHierarchy);
                }
            }
            finally { Time.captureDeltaTime = previous; }
        }

        // ---------------------------------------------------------------
        // Helpers
        // ---------------------------------------------------------------

        private IEnumerator LoadKitchen(string stageId)
        {
            while (Oc2LoadingScreen.IsTransitioning) yield return null;
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            _match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(_match, Is.Not.Null);
            yield return Await(() => _match.State == KitchenMatchState.Playing, 300, "The round did not start.");
            Assert.That(_match.Course.stageId, Is.EqualTo(stageId));
        }

        /// <summary>
        /// Claims a pad's slot with a firm stick push: join-level input that
        /// carries no button side effects. 0.6 stays under the 0.6 carousel
        /// threshold, so claiming never cycles a menu by accident.
        /// </summary>
        private IEnumerator ClaimPad(Gamepad pad)
        {
            Set(pad.leftStick, new Vector2(0.6f, 0f));
            yield return Frames(3);
            Set(pad.leftStick, Vector2.zero);
            yield return Frames(1);
        }

        private IEnumerator StopTruck(WorldMapDirector map, Gamepad pad)
        {
            Set(pad.leftStick, Vector2.zero);
            for (int i = 0; i < 120 && map.Truck.Speed > 0.15f; i++) yield return null;
            Assert.That(map.Truck.Speed, Is.LessThanOrEqualTo(0.15f), "The truck never stopped between boost phases.");
        }

        private static IEnumerator Frames(int count)
        {
            for (int i = 0; i < count; i++) yield return null;
        }

        private static IEnumerator Await(Func<bool> condition, int frames, string failure)
        {
            for (int i = 0; i < frames && !condition(); i++) yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            float start = Time.realtimeSinceStartup;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartup - start < 20f)
            {
                yield return null;
            }
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private static KitchenStation Station(KitchenMatchDirector match, string stationId)
            => match.Stations.First(s => s.Spec.stationId == stationId);

        // Same approach-position search the World1 step-2 suite uses: find a
        // walkable, non-overlapping spot around the station and face it, so
        // the chef's own UpdateTargetStation locks onto the station.
        private static void FaceStation(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 0.94f, 1.12f, 0.76f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    if (!match.IsPositionWalkable(approach))
                        continue;

                    float halfStation = match.Course.gridStep * 0.44f;
                    bool overlapsStation = match.Stations.Any(other =>
                    {
                        Vector3 delta = approach - other.transform.position;
                        float dx = Mathf.Max(0f, Mathf.Abs(delta.x) - halfStation);
                        float dz = Mathf.Max(0f, Mathf.Abs(delta.z) - halfStation);
                        return Mathf.Abs(delta.y) < 0.5f && dx * dx + dz * dz < 0.28f * 0.28f;
                    });
                    if (overlapsStation)
                        continue;

                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station)
                        return;
                }
            }
            Assert.Fail($"No playable interaction position around {station.Spec.stationId} at {center}.");
        }

        // Mirrors the save-isolation helper used by the other PlayMode suites:
        // rounds exercise normal progress recording while keeping the active
        // user's save and cloud profile isolated.
        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly bool _localTwoPlayer = Oc2GameSession.LocalTwoPlayer;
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
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
                Oc2GameSession.LocalTwoPlayer = false;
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
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
                Oc2GameSession.LocalTwoPlayer = _localTwoPlayer;
            }
        }
    }
}
