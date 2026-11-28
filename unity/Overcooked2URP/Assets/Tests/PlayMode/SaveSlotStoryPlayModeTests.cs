using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>Checks the story submenu and the single autosave slot.</summary>
    public sealed class SaveSlotStoryPlayModeTests
    {
        private WorldMapDirector _director;
        private WorldMapHudView _hud;

        private IEnumerator LoadWorldMap()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            _director = Object.FindAnyObjectByType<WorldMapDirector>();
            _hud = Object.FindAnyObjectByType<WorldMapHudView>();
            Assert.That(_director, Is.Not.Null, "world map director exists");
            Assert.That(_hud, Is.Not.Null, "world map HUD exists");
            yield return null;
        }

        private Transform Layer(string name) => _hud.transform.Find(name);

        // The test assembly does not reference TextMeshPro, so TMP label
        // state is read through reflection on the live components.
        private static readonly System.Type TmpType =
            System.Type.GetType("TMPro.TextMeshProUGUI, Unity.TextMeshPro");

        private static string TmpText(Transform node) =>
            (string)TmpType.GetProperty("text").GetValue(node.GetComponent(TmpType));

        [UnityTest]
        public IEnumerator StorySubmenuShowsActionsAndContinueGate()
        {
            yield return LoadWorldMap();
            _director.EnterStorySubmenuState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.StorySubmenu));
            Assert.That(Layer("StorySubmenuOverlay").gameObject.activeSelf, Is.True, "story submenu shows");
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.False, "main menu hides behind the submenu");

            string[] rows = { "ContinueRow", "ChefSelectRow", "StageSelectRow", "LoadGameRow", "QuickPlayBtn", "BackRow" };
            foreach (var row in rows)
            {
                var found = Layer($"StorySubmenuOverlay/MenuPanel/Actions/{row}");
                Assert.That(found, Is.Not.Null, $"submenu row {row} exists");
                Assert.That(found.GetComponent<Button>(), Is.Not.Null, $"submenu row {row} is a button");
                Assert.That(found.GetComponent<Oc2ButtonFeedback>(), Is.Not.Null, $"submenu row {row} has hover/press feedback");
            }

            var continueBtn = Layer("StorySubmenuOverlay/MenuPanel/Actions/ContinueRow").GetComponent<Button>();
            Assert.That(continueBtn.gameObject.activeSelf, Is.EqualTo(Oc2GameSession.HasAnyStageRecord()),
                "continue is only a real entry while a save with progress exists");
        }

        [UnityTest]
        public IEnumerator SubmenuPointerMovesFocusMarker()
        {
            yield return LoadWorldMap();
            _director.EnterStorySubmenuState();
            yield return null;
            var row = Layer("StorySubmenuOverlay/MenuPanel/Actions/ChefSelectRow");
            var highlight = row.Find("FocusMarker");
            Assert.That(highlight, Is.Not.Null, "row carries a focus marker");
            Assert.That(highlight.gameObject.activeSelf, Is.False, "highlight starts hidden");

            var data = new PointerEventData(EventSystem.current);
            ExecuteEvents.Execute(row.gameObject, data, ExecuteEvents.pointerEnterHandler);
            Assert.That(highlight.gameObject.activeSelf, Is.True, "hover focuses the chef select row");
            var stage = Layer("StorySubmenuOverlay/MenuPanel/Actions/StageSelectRow");
            ExecuteEvents.Execute(stage.gameObject, data, ExecuteEvents.pointerEnterHandler);
            Assert.That(highlight.gameObject.activeSelf, Is.False);
            Assert.That(stage.Find("FocusMarker").gameObject.activeSelf, Is.True);
        }

        [UnityTest]
        public IEnumerator SubmenuRowsNavigate()
        {
            yield return LoadWorldMap();
            _director.EnterStorySubmenuState();
            yield return null;

            Layer("StorySubmenuOverlay/MenuPanel/Actions/LoadGameRow").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.SaveSlot), "load game row opens the save slot screen");
            Assert.That(Layer("SaveSlotOverlay").gameObject.activeSelf, Is.True);

            Layer("SaveSlotOverlay/SaveSlotStrip/SlotBackBtn").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.StorySubmenu), "slot back returns to the submenu");

            Layer("StorySubmenuOverlay/MenuPanel/Actions/BackRow").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.MainMenu), "submenu back returns to the main menu");

            _director.EnterStorySubmenuState();
            yield return null;
            Layer("StorySubmenuOverlay/MenuPanel/Actions/ChefSelectRow").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.CharacterSelect),
                "chef select row reaches character select");

            _director.EnterStorySubmenuState();
            yield return null;
            Layer("StorySubmenuOverlay/MenuPanel/Actions/StageSelectRow").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Explore), "stage select row enters the world map");
        }

        [UnityTest]
        public IEnumerator SaveSlotShowsRealAutosaveData()
        {
            yield return LoadWorldMap();
            _director.EnterSaveSlotState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.SaveSlot));
            Assert.That(Layer("SaveSlotOverlay").gameObject.activeSelf, Is.True, "save slot screen shows");

            var catalog = Oc2AssetCatalog.LoadDefault();
            var slot1 = Layer("SaveSlotOverlay/SaveSlot1");
            Assert.That(slot1, Is.Not.Null, "slot 1 exists");
            var face = slot1.GetComponent<Image>();
            Assert.That(face.sprite, Is.SameAs(catalog.GetSprite("save_slot_default")),
                "slot 1 wears the Fubuki default slot face");
            Assert.That(slot1.GetComponent<Button>(), Is.Not.Null, "slot 1 (the autosave) is a button");
            Assert.That(slot1.GetComponent<Oc2ButtonFeedback>(), Is.Not.Null, "slot 1 has hover/press feedback");

            // Hover swaps the face to the focused artwork; leaving restores it.
            var data = new PointerEventData(EventSystem.current);
            ExecuteEvents.Execute(slot1.gameObject, data, ExecuteEvents.pointerEnterHandler);
            Assert.That(face.sprite, Is.SameAs(catalog.GetSprite("save_slot_focused")),
                "hover shows the focused slot face");
            ExecuteEvents.Execute(slot1.gameObject, data, ExecuteEvents.pointerExitHandler);
            Assert.That(face.sprite, Is.SameAs(catalog.GetSprite("save_slot_default")),
                "pointer exit restores the default slot face");

            foreach (var other in new[] { "SaveSlot2", "SaveSlot3" })
            {
                var slot = Layer($"SaveSlotOverlay/{other}");
                Assert.That(slot, Is.Not.Null, $"{other} exists");
                Assert.That(slot.GetComponent<Button>(), Is.Null, $"{other} is empty and inert - no fake slot behaviour");
                Assert.That(slot.Find("SlotEmpty").gameObject.activeSelf, Is.True, $"{other} reads empty");
            }

            bool has = Oc2GameSession.HasAnyStageRecord();
            var stage = slot1.Find("SlotStage");
            var stars = slot1.Find("SlotStars");
            var empty = slot1.Find("SlotEmpty");
            var continueBtn = Layer("SaveSlotOverlay/SaveSlotStrip/SlotContinueBtn");
            if (has)
            {
                Assert.That(empty.gameObject.activeSelf, Is.False, "slot 1 is not empty while a save exists");
                Assert.That(stage.gameObject.activeSelf, Is.True, "last played stage shows");
                Assert.That(TmpText(stage), Is.Not.Empty,
                    "the stage line prints the real last stage");
                Assert.That(stars.gameObject.activeSelf, Is.True, "star total shows");
                Assert.That(TmpText(stars),
                    Is.EqualTo(Oc2GameSession.TotalStars().ToString()),
                    "the star total is the live payload's total, not a made-up number");
                Assert.That(continueBtn.gameObject.activeSelf, Is.True, "continue is offered while a save exists");
            }
            else
            {
                Assert.That(empty.gameObject.activeSelf, Is.True, "slot 1 reads empty while no save exists");
                Assert.That(stage.gameObject.activeSelf, Is.False, "no stage line without a save");
                Assert.That(continueBtn.gameObject.activeSelf, Is.False, "no continue without a save");
            }
        }

        [UnityTest]
        public IEnumerator SaveSlotContinueLoadsIntoExplore()
        {
            if (!Oc2GameSession.HasAnyStageRecord())
                Assert.Ignore("no save with progress in this environment - the load path needs one");
            yield return LoadWorldMap();
            _director.EnterSaveSlotState();
            yield return null;
            Layer("SaveSlotOverlay/SaveSlotStrip/SlotContinueBtn").GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Explore),
                "loading the autosave lands on the world map, like the menu continue");
        }
    }
}
