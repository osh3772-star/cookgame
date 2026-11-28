using System.Collections;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace Overcooked.Tests
{
    /// <summary>
    /// Main menu screen (UI main-menu pass): the title is a splash and the
    /// menu is its own screen/state between Title and CharacterSelect.
    /// Probes cover the layer visibility per state, the story mode card
    /// (Fubuki card faces, focused swap on hover), the card click-through
    /// into the story submenu, back-navigation to the title, and the
    /// settings modal returning to whichever screen opened it.
    /// </summary>
    public sealed class MainMenuPlayModeTests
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

        private static void AssertButtonReceivesPointer(Button button)
        {
            Canvas.ForceUpdateCanvases();
            var rect = (RectTransform)button.transform;
            var eventSystem = EventSystem.current;
            var pointer = new PointerEventData(eventSystem)
            {
                position = RectTransformUtility.WorldToScreenPoint(null, rect.TransformPoint(rect.rect.center))
            };
            var hits = new List<RaycastResult>();
            eventSystem.RaycastAll(pointer, hits);
            Assert.That(hits, Is.Not.Empty, button.name);
            Assert.That(ExecuteEvents.GetEventHandler<IPointerClickHandler>(hits[0].gameObject),
                Is.SameAs(button.gameObject), button.name);
        }

        [UnityTest]
        public IEnumerator WorldMapHudDrawsAfterScenePostProcessing()
        {
            yield return LoadWorldMap();
            Assert.That(Camera.main.GetComponent<UniversalAdditionalCameraData>().renderPostProcessing, Is.True);
            Assert.That(_hud.GetComponent<Canvas>().renderMode, Is.EqualTo(RenderMode.ScreenSpaceOverlay));
        }

        [UnityTest]
        public IEnumerator MapQuickStageListIsCollapsedByDefaultAndCanBeToggled()
        {
            yield return LoadWorldMap();
            _director.EnterExploreState(instant: true);
            var list = Layer("ExploreHud/MapQuickStageList");
            var toggle = Layer("ExploreHud/TopNavBar/MapQuickStagesToggle").GetComponent<Button>();
            Assert.That(list.gameObject.activeInHierarchy, Is.False);
            yield return null;
            AssertButtonReceivesPointer(toggle);

            toggle.onClick.Invoke();
            Assert.That(list.Find("W1QuickStrip").gameObject.activeInHierarchy, Is.True);
            Assert.That(list.Find("W4QuickStrip").gameObject.activeInHierarchy, Is.True);
            var tutorial = list.Find("W1QuickStrip/W1_tutorial").GetComponent<Button>();
            yield return null;
            AssertButtonReceivesPointer(tutorial);
            tutorial.onClick.Invoke();
            Assert.That(_director.NearestBeacon?.StageId, Is.EqualTo("tutorial"));

            toggle.onClick.Invoke();
            Assert.That(list.gameObject.activeInHierarchy, Is.False);

            toggle.onClick.Invoke();
            _director.EnterMainMenuState();
            _director.EnterExploreState(instant: true);
            Assert.That(list.gameObject.activeInHierarchy, Is.False, "Re-entering the map starts collapsed.");
        }

        [UnityTest]
        public IEnumerator WorldMapSettingsCanReturnToTheMainMenu()
        {
            yield return LoadWorldMap();
            _director.EnterExploreState(instant: true);
            Layer("ExploreHud/TopNavBar/SettingsBtn").GetComponent<Button>().onClick.Invoke();
            var home = Layer("SettingsOverlay/SettingsCard/SettingsActions/SettingsHomeBtn").GetComponent<Button>();
            Assert.That(home.gameObject.activeInHierarchy, Is.True);
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Settings));
            yield return null;
            AssertButtonReceivesPointer(home);

            home.onClick.Invoke();
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.MainMenu));
            Assert.That(Layer("SettingsOverlay").gameObject.activeInHierarchy, Is.False);
            Assert.That(Layer("MainMenuOverlay").gameObject.activeInHierarchy, Is.True);
            Assert.That(_director.Truck.ControlEnabled, Is.False);

            _director.ToggleSettings(true);
            Assert.That(home.gameObject.activeInHierarchy, Is.False, "The main menu already is home.");
        }

        [UnityTest]
        public IEnumerator TitleIsSplashOnly_MenuHidden()
        {
            yield return LoadWorldMap();
            _director.EnterTitleState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Title));
            Assert.That(Layer("TitleOverlay").gameObject.activeSelf, Is.True, "title splash shows");
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.False, "main menu hidden on the title");
            Assert.That(Layer("TitleOverlay/TitleMenuCard"), Is.Null, "the old title menu card is gone - the title no longer doubles as the menu");
        }

        [UnityTest]
        public IEnumerator MainMenuShowsStoryCardWithFubukiFaces()
        {
            yield return LoadWorldMap();
            _director.EnterMainMenuState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.MainMenu));
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.True, "main menu shows");
            Assert.That(Layer("TitleOverlay").gameObject.activeSelf, Is.False, "title splash hides behind the menu");

            var catalog = Oc2AssetCatalog.LoadDefault();
            var card = Layer("MainMenuOverlay/StoryModeCard");
            Assert.That(card, Is.Not.Null, "story mode card exists");
            var img = card.GetComponent<Image>();
            Assert.That(img, Is.Not.Null);
            Assert.That(img.sprite, Is.SameAs(catalog.GetSprite("game_mode_card_default")),
                "the card face is the Fubuki default game-mode card");
            Assert.That(card.GetComponent<Button>(), Is.Not.Null, "the card is a button");
            Assert.That(card.GetComponent<Oc2ButtonFeedback>(), Is.Not.Null, "hover sound / press pop feedback is wired");

            // Hover swaps the face to the focused variant; leaving restores it.
            var data = new PointerEventData(EventSystem.current);
            ExecuteEvents.Execute(card.gameObject, data, ExecuteEvents.pointerEnterHandler);
            Assert.That(img.sprite, Is.SameAs(catalog.GetSprite("game_mode_card_focused")),
                "hover shows the focused card face");
            ExecuteEvents.Execute(card.gameObject, data, ExecuteEvents.pointerExitHandler);
            Assert.That(img.sprite, Is.SameAs(catalog.GetSprite("game_mode_card_default")),
                "pointer exit restores the default card face");

            var continueBtn = Layer("MainMenuOverlay/MainMenuStrip/ContinueBtn");
            Assert.That(continueBtn, Is.Not.Null, "continue entry lives on the main menu now");
            Assert.That(continueBtn.gameObject.activeSelf, Is.EqualTo(Oc2GameSession.HasAnyStageRecord()),
                "continue is only offered when a save with progress exists");
        }

        [UnityTest]
        public IEnumerator StoryCardClickOpensStorySubmenu()
        {
            yield return LoadWorldMap();
            _director.EnterMainMenuState();
            yield return null;
            var card = Layer("MainMenuOverlay/StoryModeCard");
            card.GetComponent<Button>().onClick.Invoke();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.StorySubmenu),
                "the story card opens the story submenu now; character select is one row deeper");
            Assert.That(Layer("StorySubmenuOverlay").gameObject.activeSelf, Is.True);
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.False);
        }

        [UnityTest]
        public IEnumerator SettingsFromMainMenuReturnsToMainMenu()
        {
            yield return LoadWorldMap();
            _director.EnterMainMenuState();
            yield return null;
            _director.ToggleSettings(true);
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Settings));
            Assert.That(_director.SettingsReturnState, Is.EqualTo(WorldMapGameState.MainMenu));
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.False, "menu hides while settings are open");
            _director.ToggleSettings(false);
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.MainMenu),
                "closing settings opened from the menu returns to the menu, not to Explore");
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.True);
        }

        [UnityTest]
        public IEnumerator SettingsFromExploreStillReturnsToExplore()
        {
            yield return LoadWorldMap();
            _director.EnterExploreState(instant: true);
            yield return null;
            _director.ToggleSettings(true);
            yield return null;
            Assert.That(_director.SettingsReturnState, Is.EqualTo(WorldMapGameState.Explore));
            _director.ToggleSettings(false);
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Explore),
                "the pre-existing explore settings round trip is unchanged");
        }

        [UnityTest]
        public IEnumerator ChefSelectPortraitsMatchTheirTextureSlices()
        {
            yield return LoadWorldMap();
            _director.EnterMainMenuState();
            _director.EnterCharacterSelectState();
            yield return null;

            for (int player = 1; player <= 2; player++)
            {
                var portrait = Layer($"ChefSelectOverlay/ChefSelectContent/ChefSelectPanel{player}/ChefPortraitFrame/ChefPreview{player}");
                Assert.That(portrait, Is.Not.Null, $"player {player} portrait exists");
                var image = portrait.GetComponent<RawImage>();
                Assert.That(image.texture, Is.Not.Null);
                var viewport = image.rectTransform.rect;
                float textureAspect = image.texture.width * image.uvRect.width / (image.texture.height * image.uvRect.height);
                Assert.That(viewport.width / viewport.height, Is.EqualTo(textureAspect).Within(0.001f),
                    $"player {player} portrait displays its texture slice without stretching");
            }
        }

        [UnityTest]
        public IEnumerator BackFromMenuAndChefSelectChain()
        {
            yield return LoadWorldMap();
            _director.EnterMainMenuState();
            yield return null;
            _director.EnterTitleState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.Title), "menu back lands on the title splash");
            // Character select's back target is the main menu now (it is the
            // screen that led into it), exercised through the state methods
            // the input handlers call.
            _director.EnterMainMenuState();
            _director.EnterCharacterSelectState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.CharacterSelect));
            _director.EnterMainMenuState();
            yield return null;
            Assert.That(_director.State, Is.EqualTo(WorldMapGameState.MainMenu));
            Assert.That(Layer("MainMenuOverlay").gameObject.activeSelf, Is.True);
        }
    }
}
