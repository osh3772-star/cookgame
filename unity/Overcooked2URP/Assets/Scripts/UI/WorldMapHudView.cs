using System;
using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Screen overlay HUD for the Title overlay, Main Menu overlay, Story Submenu
    /// and Save Slot overlays, 3-Tab Overworld bar,
    /// World 1 stage quick-strip, P1/P2 canonical FK Chef roster selector, Stage Entry card,
    /// Settings modal, and 0.25s transition fade scrim.
    /// </summary>
    public sealed class WorldMapHudView : MonoBehaviour
    {
        private const string TitleStartPrompt = "아무 키를 누르거나 화면을 클릭하세요";

        private WorldMapDirector _director;
        private Oc2AssetCatalog _catalog;

        private GameObject _titleGroup;
        private TextMeshProUGUI _titlePrompt;
        private CanvasGroup _titlePromptGroup;
        private float _shownNeedleYaw = float.NaN;
        private Button _continueBtn;

        private GameObject _mainMenuGroup;
        private TextMeshProUGUI _mainMenuPrompt;

        private GameObject _storySubmenuGroup;
        private TextMeshProUGUI _storySubmenuPrompt;
        private Button _submenuContinueRow;
        private Oc2SubmenuRowArt _submenuContinueArt;

        private GameObject _saveSlotGroup;
        private TextMeshProUGUI _saveSlotPrompt;
        private TextMeshProUGUI _slot1StageText;
        private TextMeshProUGUI _slot1StageSubText;
        private TextMeshProUGUI _slot1StarsText;
        private Image _slot1StarIcon;
        private TextMeshProUGUI _slot1ClearedText;
        private TextMeshProUGUI _slot1EmptyText;
        private Button _slotContinueBtn;
        private TextMeshProUGUI _saveSlotCaption;

        private GameObject _chefSelectGroup;
        private RectTransform _chefSelectContent;
        private readonly TextMeshProUGUI[] _chefNameTexts = new TextMeshProUGUI[2];
        private readonly TextMeshProUGUI[] _chefIndexTexts = new TextMeshProUGUI[2];
        // Live 3D chef previews for the carousel: an off-stage pair of pedestals
        // rendered by a dedicated camera into a shared RenderTexture (left half
        // = 1P, right half = 2P). The models are rebuilt whenever a player's
        // roster pick changes, so the carousel shows the actual chef model.
        private readonly RawImage[] _chefPreviewImages = new RawImage[2];
        private readonly GameObject[] _chefPreviewModels = new GameObject[2];
        private readonly int[] _chefPreviewBuiltIndex = { -1, -1 };
        private readonly Transform[] _chefPreviewPivots = new Transform[2];
        private RenderTexture _chefPreviewTexture;
        private Camera _chefPreviewCamera;
        private Transform _chefPreviewStage;

        private GameObject _exploreGroup;
        private GameObject _mapQuickStageList;
        private TextMeshProUGUI _mapQuickStageListLabel;
        private Button[] _tabButtons;
        private RectTransform _compassNeedle;
        private TextMeshProUGUI _starsText;
        private TextMeshProUGUI _camToggleText;
        private TextMeshProUGUI _p1ChefBtnText;
        private TextMeshProUGUI _p2ChefBtnText;

        private GameObject _stageCard;
        private TextMeshProUGUI _cardTitle;
        private TextMeshProUGUI _cardMeta;
        private TextMeshProUGUI _cardKindText;
        private readonly Image[] _cardStars = new Image[4];
        private string _cardStageId;
        private Button _enterStageButton;
        private TextMeshProUGUI _enterStageButtonText;
        private bool _cardLocked;
        private TextMeshProUGUI _hintLabel;
        private TextMeshProUGUI _closeSettingsLabel;
        private bool _padPromptsSubscribed;

        private GameObject _settingsModal;
        private Button _settingsHomeButton;
        private Slider _musicSlider;
        private Slider _sfxSlider;
        private readonly Image[] _musicVolumePips = new Image[10];
        private readonly Image[] _sfxVolumePips = new Image[10];
        private Image _fadeOverlay;

        public void Bind(WorldMapDirector director, Oc2AssetCatalog catalog)
        {
            _director = director;
            _catalog = catalog;
            BuildUi();
            RefreshState();
            RefreshPromptLabels();
            if (!_padPromptsSubscribed)
            {
                Oc2PadInput.AssignmentsChanged += RefreshPromptLabels;
                _padPromptsSubscribed = true;
            }
            StartCoroutine(FadeInRoutine());
        }

        private static string EnterStagePromptText()
            => Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad ? "주방 입장 (A)" : "주방 입장 (Enter)";

        /// <summary>
        /// Prompt labels follow the active input family (gamepad Phase A):
        /// keyboard wording by default, Switch letter wording while a pad
        /// is the most recent input device.
        /// </summary>
        public void RefreshPromptLabels()
        {
            bool pad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            if (_titlePrompt != null) _titlePrompt.text = pad ? "A 버튼을 눌러 시작하세요" : TitleStartPrompt;
            if (_hintLabel != null) _hintLabel.text = pad
                ? "스틱 트럭 운전 · B 부스트 · Y 시점 전환 · A 스테이지 입장"
                : "WASD 트럭 운전 · Shift 부스트 · C 시점 전환 · Enter 스테이지 입장";
            if (_closeSettingsLabel != null) _closeSettingsLabel.text = pad ? "닫기 (B)" : "닫기 (Esc)";
            if (_mainMenuPrompt != null) _mainMenuPrompt.text = pad ? "A 선택 · B 타이틀로 돌아가기" : "ENTER 선택 · ESC 타이틀로 돌아가기";
            if (_storySubmenuPrompt != null) _storySubmenuPrompt.text = pad ? "A 선택 · B 메인 메뉴로" : "ENTER 선택 · ESC 메인 메뉴로";
            if (_saveSlotPrompt != null) _saveSlotPrompt.text = pad ? "A 불러오기 · B 뒤로" : "ENTER 불러오기 · ESC 뒤로";
            if (_enterStageButtonText != null && _stageCard != null && _stageCard.activeSelf)
            {
                _enterStageButtonText.text = _cardLocked ? "잠김 (진입 불가)" : EnterStagePromptText();
            }
        }

        private void BuildUi()
        {
            for (int i = transform.childCount - 1; i >= 0; i--) DestroyImmediate(transform.GetChild(i).gameObject);

            Oc2UiFactory.EnsureOverlayCanvas(gameObject, 20);
            BuildTitleLayer();
            BuildMainMenuLayer();
            BuildStorySubmenuLayer();
            BuildSaveSlotLayer();
            BuildChefSelectLayer();
            BuildExploreLayer();
            BuildStageCard();
            BuildSettingsModal();

            var fadeRt = Oc2UiFactory.CreatePanel("FadeScrim", transform, _catalog, Oc2Palette.TransitionScrim,
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);
            _fadeOverlay = fadeRt.GetComponent<Image>();
            _fadeOverlay.raycastTarget = false;
            _fadeOverlay.color = new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 1f);
        }

        /// <summary>Creates a plain sprite image (Fubuki production UI art) anchored in a parent rect.</summary>
        private Image CreateSpriteImage(string name, Transform parent, string spriteId, Vector2 size, Vector2 anchor, Vector2 anchoredPos)
        {
            var sprite = _catalog != null ? _catalog.GetSprite(spriteId) : null;
            if (sprite == null) return null;
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = anchoredPos;
            var img = go.AddComponent<Image>();
            img.sprite = sprite;
            img.preserveAspect = true;
            img.raycastTarget = false;
            return img;
        }

        private void BuildTitleLayer()
        {
            _titleGroup = new GameObject("TitleOverlay");
            _titleGroup.transform.SetParent(transform, false);
            var rootRt = _titleGroup.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;

            // The title logo is no longer a UI sprite. The old "title_logo"
            // image was a reference title-screen picture (planks, logo and
            // decorations baked into one flat image) pasted onto the canvas;
            // it has been retired. The logo now lives in the world as the
            // physical wooden sign built by TitleSignBuilder (planks, posts,
            // raised plaque, our own extruded Jua lettering), which
            // WorldMapDirector shows only in the Title state - the same
            // visibility this overlay group gets in RefreshState.

            var sub = Oc2UiFactory.CreateText("Subtitle", _titleGroup.transform, _catalog, "어니언 킹덤 · Unity 6.3 URP 3D 에디션", 24f, Oc2Palette.HudParchment);
            sub.rectTransform.anchorMin = new Vector2(0.2f, 0.615f);
            sub.rectTransform.anchorMax = new Vector2(0.8f, 0.665f);
            sub.rectTransform.offsetMin = Vector2.zero;
            sub.rectTransform.offsetMax = Vector2.zero;

            // The title is a splash only (logo + press-start prompt). The
            // menu entries that used to sit on a card here live on the main
            // menu layer now (BuildMainMenuLayer) - one screen per job.

            // Brushed-metal continue strip behind the pulsing prompt text.
            var stripImg = CreateSpriteImage("TitleContinueStrip", _titleGroup.transform, "title_continue_strip",
                new Vector2(680f, 74f), new Vector2(0.5f, 0.105f), Vector2.zero);
            Transform promptParent = stripImg != null ? stripImg.transform : _titleGroup.transform;
            _titlePrompt = Oc2UiFactory.CreateText("PressAnyKeyPrompt", promptParent, _catalog,
                TitleStartPrompt, 24f, Oc2Palette.HudTextLight);
            if (stripImg == null)
            {
                _titlePrompt.rectTransform.anchorMin = new Vector2(0.2f, 0.07f);
                _titlePrompt.rectTransform.anchorMax = new Vector2(0.8f, 0.14f);
                _titlePrompt.rectTransform.offsetMin = Vector2.zero;
                _titlePrompt.rectTransform.offsetMax = Vector2.zero;
            }

        }

        /// <summary>
        /// Main menu (UI main-menu pass): a screen of its own between the
        /// title splash and character select - until now the title card
        /// doubled as the menu, and the mode-select screen the audit calls
        /// S2 did not exist. The story entry is a real mode card built on
        /// the Fubuki game-mode card faces (blue default / orange focused,
        /// swapped on hover or selection by Oc2ModeCardArt); the remaining
        /// entries keep the factory button treatment in a strip under the
        /// card. This game has exactly one mode, so there is exactly one
        /// card - no placeholder Practice/Survival cards for modes that do
        /// not exist.
        /// </summary>
        private void BuildMainMenuLayer()
        {
            _mainMenuGroup = new GameObject("MainMenuOverlay");
            _mainMenuGroup.transform.SetParent(transform, false);
            var rootRt = _mainMenuGroup.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;

            var heading = Oc2UiFactory.CreateText("MainMenuTitle", _mainMenuGroup.transform, _catalog, "메인 메뉴", 42f, Oc2Palette.AccentGold);
            heading.rectTransform.anchorMin = new Vector2(0.3f, 0.855f);
            heading.rectTransform.anchorMax = new Vector2(0.7f, 0.925f);
            heading.rectTransform.offsetMin = Vector2.zero;
            heading.rectTransform.offsetMax = Vector2.zero;

            var storyCard = CreateModeCard("StoryModeCard", _mainMenuGroup.transform,
                "스토리 모드", "시간 안에 주문을 완성하고\n별을 모아 킹덤을 구하자!",
                new Vector2(336f, 405f), new Vector2(0.5f, 0.475f),
                () => _director.EnterStorySubmenuState());
            if (storyCard == null)
            {
                // Card faces not imported: keep the entry as a factory button.
                Oc2UiFactory.CreateButton("StoryModeBtn", _mainMenuGroup.transform, _catalog, "스토리 모드", 27f,
                    Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight, new Vector2(360f, 60f),
                    new Vector2(0.5f, 0.475f), Vector2.zero, () => _director.EnterStorySubmenuState());
            }

            var stripRt = Oc2UiFactory.CreatePanel("MainMenuStrip", _mainMenuGroup.transform, _catalog,
                Oc2Palette.HudParchment, new Vector2(1180f, 92f), new Vector2(0.5f, 0.135f), new Vector2(0.5f, 0.135f), Vector2.zero);
            var stripOl = stripRt.gameObject.AddComponent<Outline>();
            stripOl.effectColor = Oc2Palette.AccentGold;
            stripOl.effectDistance = new Vector2(3f, -3f);
            var stripHlg = stripRt.gameObject.AddComponent<HorizontalLayoutGroup>();
            stripHlg.padding = new RectOffset(14, 14, 16, 16);
            stripHlg.spacing = 12f;
            stripHlg.childControlWidth = true;
            stripHlg.childControlHeight = true;
            stripHlg.childAlignment = TextAnchor.MiddleCenter;

            // Explicit continue entry - only visible when a save with recorded progress exists.
            _continueBtn = Oc2UiFactory.CreateButton("ContinueBtn", stripRt, _catalog, "계속하기 · 이어서 플레이", 23f,
                Oc2Palette.AccentGold, Oc2Palette.HudTextEspresso, new Vector2(320f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.ContinueGame());
            _continueBtn.gameObject.SetActive(false);
            SetLayoutSize(_continueBtn, 320f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("QuickPlayBtn", stripRt, _catalog, "바로 1-1 요리!", 23f,
                Oc2Palette.AccentOrange, Oc2Palette.HudTextLight, new Vector2(240f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.LaunchStage("story-1-1", "스토리 1-1 · 사시미 비스트로")), 240f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("MainMenuSettingsBtn", stripRt, _catalog, "설정", 23f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(160f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.ToggleSettings(true)), 160f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("MainMenuBackBtn", stripRt, _catalog, "타이틀로", 23f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(170f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.EnterTitleState()), 170f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("MainMenuQuitBtn", stripRt, _catalog, "게임 종료", 23f,
                Oc2Palette.StatusDanger, Oc2Palette.HudTextLight, new Vector2(170f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => StartCoroutine(QuitAfterClickCue())), 170f, 56f);

            _mainMenuPrompt = Oc2UiFactory.CreateText("MainMenuPrompt", _mainMenuGroup.transform, _catalog,
                "ENTER 선택 · ESC 타이틀로 돌아가기", 20f, Oc2Palette.HudTextLight);
            _mainMenuPrompt.rectTransform.anchorMin = new Vector2(0.2f, 0.028f);
            _mainMenuPrompt.rectTransform.anchorMax = new Vector2(0.8f, 0.068f);
            _mainMenuPrompt.rectTransform.offsetMin = Vector2.zero;
            _mainMenuPrompt.rectTransform.offsetMax = Vector2.zero;

            _mainMenuGroup.SetActive(false);
        }

        /// <summary>Pins a layout-group child's preferred size (the main menu strip buttons).</summary>
        private static void SetLayoutSize(Button button, float width, float height)
        {
            if (button == null) return;
            var le = button.gameObject.AddComponent<LayoutElement>();
            le.preferredWidth = width;
            le.preferredHeight = height;
        }

        /// <summary>
        /// One game-mode card for the main menu: the Fubuki card face is the
        /// button's graphic itself (no panel tint, no factory focus overlay -
        /// the face ships with a focused variant, swapped by Oc2ModeCardArt),
        /// with the mode name and a short description laid over it, mirroring
        /// the reference mode-select layout (title at the top, blurb at the
        /// bottom). Hover sound and the press pop come from the shared
        /// Oc2ButtonFeedback, as on every other button. Returns null when the
        /// card faces are not imported, so the caller can fall back to a
        /// factory button and the menu still works.
        /// </summary>
        private Button CreateModeCard(string name, Transform parent, string title, string description,
            Vector2 size, Vector2 anchor, UnityEngine.Events.UnityAction onClick)
        {
            var defaultSprite = _catalog != null ? _catalog.GetSprite("game_mode_card_default") : null;
            var focusedSprite = _catalog != null ? _catalog.GetSprite("game_mode_card_focused") : null;
            if (defaultSprite == null) return null;

            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = Vector2.zero;

            var img = go.AddComponent<Image>();
            img.sprite = defaultSprite;
            img.type = Image.Type.Simple;
            img.color = Color.white;

            go.AddComponent<Oc2ButtonFeedback>();

            var btn = go.AddComponent<Button>();
            // No selection on click: a selected widget would also receive gameplay
            // Enter / pad A as UI Submit (pausing on a 1P grab, re-cycling chefs).
            btn.navigation = new Navigation { mode = Navigation.Mode.None };
            btn.targetGraphic = img;
            btn.transition = Selectable.Transition.None;
            if (onClick != null) btn.onClick.AddListener(onClick);

            var art = go.AddComponent<Oc2ModeCardArt>();
            art.Init(img, defaultSprite, focusedSprite);

            var titleText = Oc2UiFactory.CreateText("ModeTitle", rt, _catalog, title, 38f, Oc2Palette.HudTextLight);
            titleText.rectTransform.anchorMin = new Vector2(0.06f, 0.79f);
            titleText.rectTransform.anchorMax = new Vector2(0.94f, 0.92f);
            titleText.rectTransform.offsetMin = Vector2.zero;
            titleText.rectTransform.offsetMax = Vector2.zero;

            var descText = Oc2UiFactory.CreateText("ModeDesc", rt, _catalog, description, 18f, Oc2Palette.HudTextLight);
            descText.textWrappingMode = TextWrappingModes.Normal;
            descText.rectTransform.anchorMin = new Vector2(0.08f, 0.07f);
            descText.rectTransform.anchorMax = new Vector2(0.92f, 0.30f);
            descText.rectTransform.offsetMin = Vector2.zero;
            descText.rectTransform.offsetMax = Vector2.zero;
            return btn;
        }

        /// <summary>Paper-blue ink for submenu row labels (the reference rows are steel blue on the light paper).</summary>
        private static readonly Color SubmenuInkColor = Oc2Palette.Hex("#2E5A7B");
        /// <summary>Muted ink for a submenu row that is currently unavailable (continue with no save).</summary>
        private static readonly Color SubmenuMutedInkColor = Oc2Palette.Hex("#84A9C2");

        /// <summary>
        /// Story submenu (UI save/submenu pass): the paper hub the story
        /// mode card opens into, composed after the Fubuki reference layout
        /// (main-story-submenu capture): text rows on the story paper, the
        /// orange brush row behind the hovered/selected row, dashed
        /// dividers between rows. The rows lead only to entries this build
        /// really has - continue (greyed out while no save exists), chef
        /// select, stage select (the world map) and load game (the save
        /// slot screen). The reference's NEW GAME and EXTRAS rows are not
        /// built: there is no progress reset and no extras content to
        /// point them at, and a row that does nothing would be a lie.
        /// </summary>
        private void BuildStorySubmenuLayer()
        {
            _storySubmenuGroup = new GameObject("StorySubmenuOverlay");
            _storySubmenuGroup.transform.SetParent(transform, false);
            var rootRt = _storySubmenuGroup.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;

            var heading = Oc2UiFactory.CreateText("StorySubmenuTitle", _storySubmenuGroup.transform, _catalog, "스토리 모드", 42f, Oc2Palette.AccentGold);
            heading.rectTransform.anchorMin = new Vector2(0.3f, 0.855f);
            heading.rectTransform.anchorMax = new Vector2(0.7f, 0.925f);
            heading.rectTransform.offsetMin = Vector2.zero;
            heading.rectTransform.offsetMax = Vector2.zero;

            RectTransform sheet;
            var paperImg = CreateSpriteImage("SubmenuPaper", _storySubmenuGroup.transform, "story_submenu_paper",
                new Vector2(600f, 740f), new Vector2(0.5f, 0.47f), Vector2.zero);
            if (paperImg != null)
            {
                sheet = paperImg.rectTransform;
            }
            else
            {
                sheet = Oc2UiFactory.CreatePanel("SubmenuSheetFallback", _storySubmenuGroup.transform, _catalog,
                    Oc2Palette.HudPanelNavy, new Vector2(600f, 740f), new Vector2(0.5f, 0.47f), new Vector2(0.5f, 0.47f), Vector2.zero);
            }

            _submenuContinueRow = CreateSubmenuRow("ContinueRow", sheet, "이어하기", 215f,
                () => _director.ContinueGame());
            _submenuContinueArt = _submenuContinueRow.GetComponent<Oc2SubmenuRowArt>();
            CreateSubmenuRow("ChefSelectRow", sheet, "셰프 선택", 110f,
                () => _director.EnterCharacterSelectState());
            CreateSubmenuRow("StageSelectRow", sheet, "스테이지 선택", 5f,
                () => _director.EnterExploreState());
            CreateSubmenuRow("LoadGameRow", sheet, "불러오기", -100f,
                () => _director.EnterSaveSlotState());
            CreateSubmenuRow("BackRow", sheet, "뒤로 가기", -215f,
                () => _director.EnterMainMenuState());

            CreateSubmenuDivider(sheet, 162f);
            CreateSubmenuDivider(sheet, 57f);
            CreateSubmenuDivider(sheet, -48f);
            CreateSubmenuDivider(sheet, -158f);

            _storySubmenuPrompt = Oc2UiFactory.CreateText("StorySubmenuPrompt", _storySubmenuGroup.transform, _catalog,
                "ENTER 선택 · ESC 메인 메뉴로", 20f, Oc2Palette.HudTextLight);
            _storySubmenuPrompt.rectTransform.anchorMin = new Vector2(0.2f, 0.028f);
            _storySubmenuPrompt.rectTransform.anchorMax = new Vector2(0.8f, 0.068f);
            _storySubmenuPrompt.rectTransform.offsetMin = Vector2.zero;
            _storySubmenuPrompt.rectTransform.offsetMax = Vector2.zero;

            _storySubmenuGroup.SetActive(false);
        }

        /// <summary>
        /// One story submenu row: an invisible-faced button whose label sits
        /// on the paper; the Fubuki brush-stroke row (Oc2SubmenuRowArt)
        /// appears behind the label while the row is hovered or selected,
        /// flipping the ink to white so it stays readable on the orange.
        /// Hover sound and the press pop come from the shared
        /// Oc2ButtonFeedback, as on every other button.
        /// </summary>
        private Button CreateSubmenuRow(string name, Transform parent, string label, float y, UnityEngine.Events.UnityAction onClick)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0.5f);
            rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(480f, 76f);
            rt.anchoredPosition = new Vector2(0f, y);

            var hlSprite = _catalog != null ? _catalog.GetSprite("story_submenu_row") : null;
            Image hl = null;
            if (hlSprite != null)
            {
                var hlGo = new GameObject("RowHighlight");
                hlGo.transform.SetParent(rt, false);
                var hlRt = hlGo.AddComponent<RectTransform>();
                hlRt.anchorMin = new Vector2(0.5f, 0.5f);
                hlRt.anchorMax = new Vector2(0.5f, 0.5f);
                hlRt.pivot = new Vector2(0.5f, 0.5f);
                hlRt.sizeDelta = new Vector2(500f, 92f);
                hlRt.anchoredPosition = Vector2.zero;
                hl = hlGo.AddComponent<Image>();
                hl.sprite = hlSprite;
                hl.type = Image.Type.Simple;
                hl.color = Color.white;
                hl.raycastTarget = false;
                hlGo.SetActive(false);
            }

            var face = go.AddComponent<Image>();
            face.color = new Color(1f, 1f, 1f, 0f);
            face.raycastTarget = true;

            go.AddComponent<Oc2ButtonFeedback>();
            var btn = go.AddComponent<Button>();
            // No selection on click: a selected widget would also receive gameplay
            // Enter / pad A as UI Submit (pausing on a 1P grab, re-cycling chefs).
            btn.navigation = new Navigation { mode = Navigation.Mode.None };
            btn.targetGraphic = face;
            btn.transition = Selectable.Transition.None;
            if (onClick != null) btn.onClick.AddListener(onClick);

            var labelTmp = Oc2UiFactory.CreateText("Label", rt, _catalog, label, 34f, SubmenuInkColor);
            var art = go.AddComponent<Oc2SubmenuRowArt>();
            art.Init(hl, labelTmp);
            return btn;
        }

        /// <summary>Dashed separator between submenu rows (raycasts off, display only).</summary>
        private void CreateSubmenuDivider(Transform parent, float y)
        {
            var img = CreateSpriteImage("SubmenuDivider", parent, "story_submenu_divider",
                new Vector2(440f, 10f), new Vector2(0.5f, 0.5f), new Vector2(0f, y));
            if (img != null) img.preserveAspect = false;
        }

        /// <summary>
        /// Save slot screen (UI save/submenu pass). The save structure is a
        /// single autosave (Oc2SavePayload: last stage, per-stage best
        /// stars/scores, chef picks, volumes) in PlayerPrefs with a UGS
        /// cloud merge - there are no multiple slots and this screen does
        /// not invent any: slot 1 is the real autosave (Fubuki slot face,
        /// focused face on hover/select, click loads it via ContinueGame)
        /// and slots 2-3 are shown empty and inert, exactly as they are.
        /// Everything printed on slot 1 comes from the live payload -
        /// last played stage, total stars, cleared stage count.
        /// </summary>
        private void BuildSaveSlotLayer()
        {
            _saveSlotGroup = new GameObject("SaveSlotOverlay");
            _saveSlotGroup.transform.SetParent(transform, false);
            var rootRt = _saveSlotGroup.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;

            var heading = Oc2UiFactory.CreateText("SaveSlotTitle", _saveSlotGroup.transform, _catalog, "세이브 슬롯", 42f, Oc2Palette.AccentGold);
            heading.rectTransform.anchorMin = new Vector2(0.3f, 0.855f);
            heading.rectTransform.anchorMax = new Vector2(0.7f, 0.925f);
            heading.rectTransform.offsetMin = Vector2.zero;
            heading.rectTransform.offsetMax = Vector2.zero;

            CreateSaveSlotCard(0, new Vector2(-372f, 0f), true);
            CreateSaveSlotCard(1, new Vector2(0f, 0f), false);
            CreateSaveSlotCard(2, new Vector2(372f, 0f), false);

            _saveSlotCaption = Oc2UiFactory.CreateText("SaveSlotCaption", _saveSlotGroup.transform, _catalog,
                string.Empty, 20f, Oc2Palette.HudTextLight);
            _saveSlotCaption.rectTransform.anchorMin = new Vector2(0.15f, 0.245f);
            _saveSlotCaption.rectTransform.anchorMax = new Vector2(0.85f, 0.285f);
            _saveSlotCaption.rectTransform.offsetMin = Vector2.zero;
            _saveSlotCaption.rectTransform.offsetMax = Vector2.zero;

            var stripRt = Oc2UiFactory.CreatePanel("SaveSlotStrip", _saveSlotGroup.transform, _catalog,
                Oc2Palette.HudParchment, new Vector2(760f, 92f), new Vector2(0.5f, 0.16f), new Vector2(0.5f, 0.16f), Vector2.zero);
            var stripOl = stripRt.gameObject.AddComponent<Outline>();
            stripOl.effectColor = Oc2Palette.AccentGold;
            stripOl.effectDistance = new Vector2(3f, -3f);
            var stripHlg = stripRt.gameObject.AddComponent<HorizontalLayoutGroup>();
            stripHlg.padding = new RectOffset(14, 14, 16, 16);
            stripHlg.spacing = 12f;
            stripHlg.childControlWidth = true;
            stripHlg.childControlHeight = true;
            stripHlg.childAlignment = TextAnchor.MiddleCenter;

            _slotContinueBtn = Oc2UiFactory.CreateButton("SlotContinueBtn", stripRt, _catalog, "이 세이브로 계속하기", 23f,
                Oc2Palette.AccentGold, Oc2Palette.HudTextEspresso, new Vector2(320f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.ContinueGame());
            SetLayoutSize(_slotContinueBtn, 320f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("SlotBackBtn", stripRt, _catalog, "뒤로", 23f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(170f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.EnterStorySubmenuState()), 170f, 56f);

            _saveSlotPrompt = Oc2UiFactory.CreateText("SaveSlotPrompt", _saveSlotGroup.transform, _catalog,
                "ENTER 불러오기 · ESC 뒤로", 20f, Oc2Palette.HudTextLight);
            _saveSlotPrompt.rectTransform.anchorMin = new Vector2(0.2f, 0.028f);
            _saveSlotPrompt.rectTransform.anchorMax = new Vector2(0.8f, 0.068f);
            _saveSlotPrompt.rectTransform.offsetMin = Vector2.zero;
            _saveSlotPrompt.rectTransform.offsetMax = Vector2.zero;

            _saveSlotGroup.SetActive(false);
        }

        /// <summary>
        /// One save slot card on the Fubuki slot face (header band on top,
        /// dark info panel below - the layout the states sheet shows).
        /// Only slot 1 is a button: it is the autosave. Its face swaps to
        /// the focused artwork on hover/select (Oc2ModeCardArt), and the
        /// shared feedback gives it the hover sound and press pop. Slots
        /// 2-3 are inert empty faces. Without the slot sprites the card
        /// falls back to a tinted panel so the screen still works.
        /// </summary>
        private void CreateSaveSlotCard(int index, Vector2 center, bool isAutosave)
        {
            var go = new GameObject($"SaveSlot{index + 1}");
            go.transform.SetParent(_saveSlotGroup.transform, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0.54f);
            rt.anchorMax = new Vector2(0.5f, 0.54f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(340f, 342f);
            rt.anchoredPosition = center;

            var face = go.AddComponent<Image>();
            var defSprite = _catalog != null ? _catalog.GetSprite("save_slot_default") : null;
            var focSprite = _catalog != null ? _catalog.GetSprite("save_slot_focused") : null;
            if (defSprite != null)
            {
                face.sprite = defSprite;
                face.type = Image.Type.Simple;
                face.color = Color.white;
            }
            else
            {
                face.sprite = _catalog != null ? _catalog.GetSprite("ui_card") : null;
                face.type = face.sprite != null ? Image.Type.Sliced : Image.Type.Simple;
                face.color = Oc2Palette.StylizedWaterDeep;
            }

            var header = Oc2UiFactory.CreateText("SlotHeader", rt, _catalog, $"슬롯 0{index + 1}", 30f, Oc2Palette.HudTextLight);
            header.rectTransform.anchorMin = new Vector2(0.06f, 0.76f);
            header.rectTransform.anchorMax = new Vector2(0.94f, 0.93f);
            header.rectTransform.offsetMin = Vector2.zero;
            header.rectTransform.offsetMax = Vector2.zero;

            if (isAutosave)
            {
                var sub = Oc2UiFactory.CreateText("SlotSub", rt, _catalog, "자동 저장", 16f, Oc2Palette.HudTextLight);
                sub.rectTransform.anchorMin = new Vector2(0.06f, 0.665f);
                sub.rectTransform.anchorMax = new Vector2(0.94f, 0.755f);
                sub.rectTransform.offsetMin = Vector2.zero;
                sub.rectTransform.offsetMax = Vector2.zero;

                go.AddComponent<Oc2ButtonFeedback>();
                var btn = go.AddComponent<Button>();
                // No selection on click: a selected widget would also receive gameplay
                // Enter / pad A as UI Submit (pausing on a 1P grab, re-cycling chefs).
                btn.navigation = new Navigation { mode = Navigation.Mode.None };
                btn.targetGraphic = face;
                btn.transition = Selectable.Transition.None;
                btn.onClick.AddListener(() =>
                {
                    if (Oc2GameSession.HasAnyStageRecord()) _director.ContinueGame();
                    else Oc2AudioDirector.Instance.PlaySfx("ui_back_01");
                });
                if (defSprite != null && focSprite != null)
                {
                    var art = go.AddComponent<Oc2ModeCardArt>();
                    art.Init(face, defSprite, focSprite);
                }

                // The last-stage line stacks two rows inside the panel:
                // "스토리 1-5" over the course name - the full title on one
                // line at a readable size is wider than the card.
                _slot1StageText = Oc2UiFactory.CreateText("SlotStage", rt, _catalog, string.Empty, 23f, Oc2Palette.HudTextLight);
                _slot1StageText.rectTransform.anchorMin = new Vector2(0.05f, 0.49f);
                _slot1StageText.rectTransform.anchorMax = new Vector2(0.95f, 0.585f);
                _slot1StageText.rectTransform.offsetMin = Vector2.zero;
                _slot1StageText.rectTransform.offsetMax = Vector2.zero;
                _slot1StageSubText = Oc2UiFactory.CreateText("SlotStageSub", rt, _catalog, string.Empty, 20f, Oc2Palette.HudTextLight);
                _slot1StageSubText.rectTransform.anchorMin = new Vector2(0.05f, 0.40f);
                _slot1StageSubText.rectTransform.anchorMax = new Vector2(0.95f, 0.485f);
                _slot1StageSubText.rectTransform.offsetMin = Vector2.zero;
                _slot1StageSubText.rectTransform.offsetMax = Vector2.zero;

                _slot1StarIcon = CreateSpriteImage("SlotStarIcon", rt, "rank_star",
                    new Vector2(30f, 30f), new Vector2(0.36f, 0.345f), Vector2.zero);
                _slot1StarsText = Oc2UiFactory.CreateText("SlotStars", rt, _catalog, string.Empty, 26f, Oc2Palette.HudTextLight,
                    TextAlignmentOptions.Left);
                _slot1StarsText.rectTransform.anchorMin = new Vector2(0.44f, 0.27f);
                _slot1StarsText.rectTransform.anchorMax = new Vector2(0.92f, 0.41f);
                _slot1StarsText.rectTransform.offsetMin = Vector2.zero;
                _slot1StarsText.rectTransform.offsetMax = Vector2.zero;

                _slot1ClearedText = Oc2UiFactory.CreateText("SlotCleared", rt, _catalog, string.Empty, 18f, Oc2Palette.HudTextMuted);
                _slot1ClearedText.rectTransform.anchorMin = new Vector2(0.08f, 0.13f);
                _slot1ClearedText.rectTransform.anchorMax = new Vector2(0.92f, 0.25f);
                _slot1ClearedText.rectTransform.offsetMin = Vector2.zero;
                _slot1ClearedText.rectTransform.offsetMax = Vector2.zero;

                _slot1EmptyText = Oc2UiFactory.CreateText("SlotEmpty", rt, _catalog, "비어 있음", 26f, Oc2Palette.HudTextMuted);
                _slot1EmptyText.rectTransform.anchorMin = new Vector2(0.08f, 0.25f);
                _slot1EmptyText.rectTransform.anchorMax = new Vector2(0.92f, 0.50f);
                _slot1EmptyText.rectTransform.offsetMin = Vector2.zero;
                _slot1EmptyText.rectTransform.offsetMax = Vector2.zero;
            }
            else
            {
                var empty = Oc2UiFactory.CreateText("SlotEmpty", rt, _catalog, "비어 있음", 26f, Oc2Palette.HudTextMuted);
                empty.rectTransform.anchorMin = new Vector2(0.08f, 0.25f);
                empty.rectTransform.anchorMax = new Vector2(0.92f, 0.50f);
                empty.rectTransform.offsetMin = Vector2.zero;
                empty.rectTransform.offsetMax = Vector2.zero;
            }
        }

        /// <summary>
        /// Re-reads the live save payload into the slot screen (called when
        /// the screen opens): slot 1 shows either the autosave's real
        /// progress or its empty state, the continue button follows, and
        /// the caption reports the actual sync mode. Nothing here writes
        /// to the save - display only.
        /// </summary>
        private void RefreshSaveSlotDisplay()
        {
            bool has = Oc2GameSession.HasAnyStageRecord();
            if (_slot1EmptyText != null) _slot1EmptyText.gameObject.SetActive(!has);
            if (_slot1StageText != null)
            {
                _slot1StageText.gameObject.SetActive(has);
                if (_slot1StageSubText != null) _slot1StageSubText.gameObject.SetActive(false);
                if (has)
                {
                    string lastId = Oc2GameSession.LastWorldMapStageId;
                    var beacon = _director != null ? _director.FindBeacon(lastId) : null;
                    var course = Oc2CourseData.GetCourse(lastId);
                    string title;
                    if (beacon != null && course != null && !string.IsNullOrEmpty(course.titleKo))
                        // titleKo already carries the stage label ("스토리 1-5 · ...").
                        title = course.titleKo;
                    else if (beacon != null)
                        title = $"{beacon.WorldTitle} · {beacon.Label}";
                    else
                        title = lastId;
                    // Stack the title's two halves: stage part on the first
                    // row, course name under it (see the creation note).
                    int sep = title.IndexOf(" · ", System.StringComparison.Ordinal);
                    if (sep > 0 && _slot1StageSubText != null)
                    {
                        _slot1StageText.text = title.Substring(0, sep);
                        _slot1StageSubText.text = title.Substring(sep + 3);
                        _slot1StageSubText.gameObject.SetActive(true);
                    }
                    else
                    {
                        _slot1StageText.text = title;
                    }
                }
            }
            if (_slot1StarIcon != null) _slot1StarIcon.gameObject.SetActive(has);
            if (_slot1StarsText != null)
            {
                _slot1StarsText.gameObject.SetActive(has);
                if (has) _slot1StarsText.text = Oc2GameSession.TotalStars().ToString();
            }
            if (_slot1ClearedText != null)
            {
                _slot1ClearedText.gameObject.SetActive(has);
                if (has && _director != null)
                    _slot1ClearedText.text = $"클리어 {_director.ClearedStageCount()} / {_director.TotalStageCount} 스테이지";
            }
            if (_slotContinueBtn != null) _slotContinueBtn.gameObject.SetActive(has);
            if (_saveSlotCaption != null)
            {
                _saveSlotCaption.text = has
                    ? (Oc2GameSession.IsLiveOpsEnabled ? "자동 저장 · 클라우드 동기화 켜짐" : "자동 저장 · 로컬 저장 (클라우드 꺼짐)")
                    : "아직 저장된 진행이 없습니다 — 모험을 시작하면 자동으로 저장됩니다";
            }
        }

        /// <summary>Continue is only a real entry while a save with progress exists; otherwise the row greys out.</summary>
        private void RefreshSubmenuContinue()
        {
            if (_submenuContinueRow == null) return;
            bool has = Oc2GameSession.HasAnyStageRecord();
            _submenuContinueRow.interactable = has;
            if (_submenuContinueArt != null)
                _submenuContinueArt.SetInkColor(has ? SubmenuInkColor : SubmenuMutedInkColor);
        }

        private void BuildChefSelectLayer()
        {
            _chefSelectGroup = new GameObject("ChefSelectOverlay");
            _chefSelectGroup.transform.SetParent(transform, false);
            var rootRt = _chefSelectGroup.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;

            Oc2UiFactory.CreatePanel("ChefSelectScrim", _chefSelectGroup.transform, _catalog,
                new Color(0.15f, 0.10f, 0.07f, 0.42f),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);

            var content = new GameObject("ChefSelectContent", typeof(RectTransform));
            _chefSelectContent = content.GetComponent<RectTransform>();
            _chefSelectContent.SetParent(rootRt, false);
            PlaceChefSelectElement(_chefSelectContent, new Vector2(1300f, 1020f), Vector2.zero);
            FitChefSelectContent();

            var center = new Vector2(0.5f, 0.5f);
            var titlePlaque = Oc2UiFactory.CreatePanel("ChefSelectTitlePlaque", content.transform, _catalog,
                Oc2Palette.HudPanelWarmDark, new Vector2(400f, 82f), center, center, new Vector2(0f, 460f));
            titlePlaque.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;
            Oc2UiFactory.CreateText("ChefSelectTitle", titlePlaque, _catalog, "셰프 선택", 46f, Oc2Palette.AccentGold);

            var paperInk = Oc2Palette.HudTextEspresso;
            Color[] playerColors = { Oc2Palette.Chef1Blue, Oc2Palette.Chef2Coral };
            for (int p = 0; p < 2; p++)
            {
                int player = p;
                var cardSize = new Vector2(586f, 748f);
                var cardPosition = new Vector2(p == 0 ? -323f : 323f, 30f);
                var panel = Oc2UiFactory.CreatePanel($"ChefSelectPanel{player + 1}", content.transform, _catalog,
                    Oc2Palette.HudPanelWarmDark, cardSize, center, center, cardPosition);
                Oc2UiFactory.CreatePanel("ChefCardPaper", panel, _catalog, Oc2Palette.HudParchment,
                    new Vector2(502f, 645f), center, center, Vector2.zero);
                CreateSpriteImage("ChefCardWoodFrame", panel, "pause_wood_frame", cardSize, center, Vector2.zero);

                var playerTint = Color.Lerp(playerColors[p], paperInk, 0.25f);
                var badge = Oc2UiFactory.CreatePanel("PlayerBadge", panel, _catalog, playerTint,
                    new Vector2(180f, 54f), center, center, new Vector2(0f, 278f));
                Oc2UiFactory.CreateText($"ChefSelectP{player + 1}Title", badge, _catalog, $"{player + 1}P 셰프", 28f, Oc2Palette.HudTextLight);

                // Each half of the shared render texture is square. Keep the display
                // square as well so the model keeps its proportions at every resolution.
                var portrait = Oc2UiFactory.CreatePanel("ChefPortraitFrame", panel, _catalog, Oc2Palette.HudParchmentBorder,
                    new Vector2(344f, 344f), center, center, new Vector2(0f, 58f));
                var previewGo = new GameObject($"ChefPreview{player + 1}");
                previewGo.transform.SetParent(portrait, false);
                var previewRt = previewGo.AddComponent<RectTransform>();
                PlaceChefSelectElement(previewRt, new Vector2(328f, 328f), Vector2.zero);
                var previewImg = previewGo.AddComponent<RawImage>();
                previewImg.uvRect = new Rect(player * 0.5f, 0f, 0.5f, 1f);
                previewImg.raycastTarget = false;
                _chefPreviewImages[player] = previewImg;

                // The currently picked chef's name, beneath the model preview.
                var nameText = Oc2UiFactory.CreateText($"ChefCarouselName{player + 1}", panel, _catalog,
                    Oc2GameSession.ChefRosterNamesKo[Oc2GameSession.GetChefRosterIndex(player)], 46f, paperInk,
                    TextAlignmentOptions.Center, false);
                PlaceChefSelectElement(nameText.rectTransform, new Vector2(452f, 60f), new Vector2(0f, -152f));
                _chefNameTexts[player] = nameText;

                var indexText = Oc2UiFactory.CreateText($"ChefCarouselIndex{player + 1}", panel, _catalog,
                    $"{Oc2GameSession.GetChefRosterIndex(player) + 1} / {Oc2GameSession.ChefRosterNamesKo.Length}",
                    25f, new Color32(114, 77, 47, 255), TextAlignmentOptions.Center, false);
                PlaceChefSelectElement(indexText.rectTransform, new Vector2(250f, 38f), new Vector2(0f, -204f));
                _chefIndexTexts[player] = indexText;

                var prevBtn = Oc2UiFactory.CreateButton($"ChefPrev{player + 1}", panel, _catalog, "◀", 32f,
                    Oc2Palette.HudCardCream, playerTint, new Vector2(112f, 66f),
                    center, new Vector2(-74f, -278f), () => CycleChef(player, -1));
                var nextBtn = Oc2UiFactory.CreateButton($"ChefNext{player + 1}", panel, _catalog, "▶", 32f,
                    Oc2Palette.HudCardCream, playerTint, new Vector2(112f, 66f),
                    center, new Vector2(74f, -278f), () => CycleChef(player, 1));
                string prevSpriteId = player == 0 ? "chef_arrow_prev" : "chef_arrow_red_prev";
                string nextSpriteId = player == 0 ? "chef_arrow_next" : "chef_arrow_red_next";
                if (CreateSpriteImage("ArrowArt", prevBtn.transform, prevSpriteId, new Vector2(84f, 84f), center, Vector2.zero) != null)
                {
                    var lbl = prevBtn.GetComponentInChildren<TextMeshProUGUI>();
                    if (lbl != null) lbl.text = string.Empty;
                }
                if (CreateSpriteImage("ArrowArt", nextBtn.transform, nextSpriteId, new Vector2(84f, 84f), center, Vector2.zero) != null)
                {
                    var lbl = nextBtn.GetComponentInChildren<TextMeshProUGUI>();
                    if (lbl != null) lbl.text = string.Empty;
                }
            }

            var footer = Oc2UiFactory.CreatePanel("ChefSelectFooter", content.transform, _catalog,
                Oc2Palette.HudPanelWarmDark, new Vector2(880f, 144f), center, center, new Vector2(0f, -430f));
            footer.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;

            var note = Oc2UiFactory.CreateText("ChefSelectNote", footer, _catalog,
                Oc2GameSession.DedicatedChefModelCount < Oc2GameSession.ChefRosterNamesKo.Length
                    ? "클래식 셰프는 전용 모델 준비 중이라 기본 모델로 표시됩니다"
                    : string.Empty,
                21f, Oc2Palette.HudTextLight);
            PlaceChefSelectElement(note.rectTransform, new Vector2(820f, 30f), new Vector2(0f, 46f));

            Oc2UiFactory.CreateButton("ChefSelectDoneBtn", footer, _catalog, "선택 완료 · 월드맵으로", 30f,
                new Color32(56, 107, 58, 255), Oc2Palette.HudTextLight, new Vector2(430f, 58f),
                center, Vector2.zero, () => _director.EnterExploreState());

            var prompt = Oc2UiFactory.CreateText("ChefSelectPrompt", footer, _catalog,
                "ENTER 확정 · ESC 취소 · 1P ←→ · 2P A/D", 21f, Oc2Palette.HudTextLight, TextAlignmentOptions.Center, false);
            PlaceChefSelectElement(prompt.rectTransform, new Vector2(820f, 28f), new Vector2(0f, -47f));

            EnsureChefPreviewStage();
            RefreshChefPreviewModels();

            _chefSelectGroup.SetActive(false);
        }

        private static void PlaceChefSelectElement(RectTransform element, Vector2 size, Vector2 position)
        {
            element.anchorMin = element.anchorMax = new Vector2(0.5f, 0.5f);
            element.sizeDelta = size;
            element.anchoredPosition = position;
        }

        private void OnRectTransformDimensionsChange() => FitChefSelectContent();

        private void FitChefSelectContent()
        {
            if (_chefSelectContent == null || _chefSelectContent.parent is not RectTransform viewport) return;
            Vector2 size = _chefSelectContent.sizeDelta;
            Vector2 available = viewport.rect.size * 0.94f;
            float scale = Mathf.Min(1f, Mathf.Min(available.x / size.x, available.y / size.y));
            if (scale > 0f) _chefSelectContent.localScale = Vector3.one * scale;
        }

        /// <summary>Carousel step: cycle one player's chef by delta (wraps), persist, and resync this layer and the explore roster card.</summary>
        private void CycleChef(int player, int delta)
        {
            Oc2GameSession.CycleChefRoster(player, delta);
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            RefreshChefSelectDisplay();
            RefreshChefLabels();
            AnimateChefCycle(player, delta);
        }

        /// <summary>
        /// The quit button was the one silent menu button (it called
        /// QuitGame directly). Give it the standard click cue and a beat
        /// to hear it before the process actually exits.
        /// </summary>
        private IEnumerator QuitAfterClickCue()
        {
            Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
            yield return new WaitForSecondsRealtime(0.18f);
            Oc2UiFactory.QuitGame();
        }

        /// <summary>
        /// Carousel transition (feedback pass): the preview model used to
        /// swap instantly with only a click sound. The cycled player's
        /// preview and name pop, and the 3D preview pivot swings in from the
        /// cycle direction.
        /// </summary>
        private void AnimateChefCycle(int player, int delta)
        {
            var img = _chefPreviewImages[player];
            if (img != null) StartCoroutine(Oc2Ease.PopTransform(img.transform, Vector3.one, 1.1f, 0.22f, true));
            var name = _chefNameTexts[player];
            if (name != null) StartCoroutine(Oc2Ease.PopTransform(name.transform, Vector3.one, 1.14f, 0.22f, true));
            var pivot = _chefPreviewPivots[player];
            if (pivot != null) StartCoroutine(ChefPivotSwingRoutine(pivot, delta));
        }

        private IEnumerator ChefPivotSwingRoutine(Transform pivot, int delta)
        {
            float startYaw = 180f + 55f * (delta < 0 ? -1f : 1f);
            yield return Oc2Ease.Tween(0.3f, k =>
            {
                if (pivot != null) pivot.localRotation = Quaternion.Euler(0f, Mathf.Lerp(startYaw, 180f, k), 0f);
            }, Oc2Ease.OutBack, true);
            if (pivot != null) pivot.localRotation = Quaternion.Euler(0f, 180f, 0f);
        }

        /// <summary>Keyboard entry point used by WorldMapDirector while the CharacterSelect state is active.</summary>
        public void CycleChefFromInput(int player, int delta)
        {
            if (_chefSelectGroup == null || !_chefSelectGroup.activeSelf) return;
            CycleChef(player, delta);
        }

        private void RefreshChefSelectDisplay()
        {
            for (int p = 0; p < 2; p++)
            {
                int selected = Oc2GameSession.GetChefRosterIndex(p);
                if (_chefNameTexts[p] != null) _chefNameTexts[p].text = Oc2GameSession.ChefRosterNamesKo[selected];
                if (_chefIndexTexts[p] != null) _chefIndexTexts[p].text = $"{selected + 1} / {Oc2GameSession.ChefRosterNamesKo.Length}";
            }
            RefreshChefPreviewModels();
        }

        private void EnsureChefPreviewStage()
        {
            if (_chefPreviewStage != null) return;
            var stageGo = new GameObject("ChefPreviewStage");
            stageGo.transform.position = new Vector3(0f, -400f, 0f);
            _chefPreviewStage = stageGo.transform;

            _chefPreviewTexture = new RenderTexture(1024, 512, 16, RenderTextureFormat.ARGB32);
            _chefPreviewTexture.Create();

            var camGo = new GameObject("ChefPreviewCamera");
            camGo.transform.SetParent(_chefPreviewStage, false);
            camGo.transform.localPosition = new Vector3(0f, 1.02f, -4.6f);
            camGo.transform.LookAt(_chefPreviewStage.TransformPoint(new Vector3(0f, 0.72f, 0f)));
            _chefPreviewCamera = camGo.AddComponent<Camera>();
            _chefPreviewCamera.targetTexture = _chefPreviewTexture;
            _chefPreviewCamera.clearFlags = CameraClearFlags.SolidColor;
            _chefPreviewCamera.backgroundColor = new Color32(138, 105, 72, 255);
            _chefPreviewCamera.fieldOfView = 22f;
            _chefPreviewCamera.aspect = 2f;
            _chefPreviewCamera.nearClipPlane = 0.1f;
            _chefPreviewCamera.farClipPlane = 30f;
            _chefPreviewCamera.enabled = false;

            for (int p = 0; p < 2; p++)
            {
                var pivot = new GameObject($"ChefPreviewPivot{p + 1}").transform;
                pivot.SetParent(_chefPreviewStage, false);
                pivot.localPosition = new Vector3(p == 0 ? -0.90f : 0.90f, 0f, 0f);
                // Same facing as a freshly spawned kitchen chef (yaw 180: front toward the southern camera).
                pivot.localRotation = Quaternion.Euler(0f, 180f, 0f);
                _chefPreviewPivots[p] = pivot;

                var stand = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                stand.name = $"ChefPreviewStand{p + 1}";
                DestroyImmediate(stand.GetComponent<Collider>());
                stand.transform.SetParent(_chefPreviewStage, false);
                stand.transform.localPosition = pivot.localPosition + new Vector3(0f, 0.03f, 0f);
                stand.transform.localScale = new Vector3(0.95f, 0.06f, 0.95f);
                var standRen = stand.GetComponent<Renderer>();
                if (_catalog != null && _catalog.crispPlateMat != null) standRen.sharedMaterial = _catalog.crispPlateMat;
                var mpb = new MaterialPropertyBlock();
                mpb.SetColor("_BaseColor", p == 0 ? Oc2Palette.Chef1Blue : Oc2Palette.Chef2Coral);
                standRen.SetPropertyBlock(mpb);
            }
        }

        /// <summary>Rebuilds a player's preview model when their roster pick changed, so the carousel shows the actual chef model for the current index.</summary>
        private void RefreshChefPreviewModels()
        {
            EnsureChefPreviewStage();
            for (int p = 0; p < 2; p++)
            {
                if (_chefPreviewImages[p] != null) _chefPreviewImages[p].texture = _chefPreviewTexture;
                int rosterIdx = Oc2GameSession.GetChefRosterIndex(p);
                if (_chefPreviewBuiltIndex[p] == rosterIdx && _chefPreviewModels[p] != null) continue;
                _chefPreviewBuiltIndex[p] = rosterIdx;
                if (_chefPreviewModels[p] != null)
                {
                    Destroy(_chefPreviewModels[p]);
                    _chefPreviewModels[p] = null;
                }
                var inst = BuildChefModelInstance(_catalog, rosterIdx, _chefPreviewPivots[p]);
                _chefPreviewModels[p] = inst;
                if (_chefPreviewImages[p] != null) _chefPreviewImages[p].enabled = inst != null;
            }
        }

        /// <summary>
        /// Instantiates the roster model for a carousel preview (dedicated
        /// Tripo slot first, then the FK roster, the animated house chef as
        /// fallback), normalized to stand on the pivot
        /// at a fixed display height. Mirrors ChefController's in-kitchen visual
        /// selection so the preview matches the chef that spawns in a match.
        /// </summary>
        public static GameObject BuildChefModelInstance(Oc2AssetCatalog catalog, int rosterIndex, Transform parent)
        {
            if (catalog == null || parent == null) return null;
            GameObject prefab = null;
            if (rosterIndex == Oc2GameSession.TripoChefRosterIndex && catalog.tripoChefFbx != null)
            {
                // Dedicated Tripo slot (11): wired explicitly, never reached
                // only through the generic fallback below.
                prefab = catalog.tripoChefFbx;
            }
            else if (catalog.fkChefRosterFbxs != null && rosterIndex >= 0 && rosterIndex < catalog.fkChefRosterFbxs.Length)
            {
                prefab = catalog.fkChefRosterFbxs[rosterIndex];
            }
            if (prefab == null) prefab = catalog.chefAnimatedFbx;
            if (prefab == null) return null;

            var inst = Instantiate(prefab, parent);
            inst.name = $"ChefPreviewModel_{rosterIndex}";
            foreach (var c in inst.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
            NormalizeChefModelInstance(catalog, inst, parent);
            return inst;
        }

        private static void NormalizeChefModelInstance(Oc2AssetCatalog catalog, GameObject inst, Transform pivot)
        {
            // URP material fix-up mirroring ChefController so FBX materials render in URP.
            Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
            if (urpLit != null)
            {
                foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
                {
                    var mats = r.sharedMaterials;
                    bool changed = false;
                    for (int i = 0; i < mats.Length; i++)
                    {
                        var m = mats[i];
                        if (m == null)
                        {
                            mats[i] = catalog != null && catalog.crispPlateMat != null ? catalog.crispPlateMat : m;
                            changed = true;
                        }
                        else if (m.shader != null && !m.shader.name.Contains("Universal Render Pipeline"))
                        {
                            Color prev = m.HasProperty("_Color") ? m.GetColor("_Color") : Oc2Palette.HudParchment;
                            var instMat = new Material(urpLit) { name = m.name + "_URP" };
                            instMat.SetColor("_BaseColor", prev);
                            instMat.SetFloat("_Smoothness", 0.35f);
                            mats[i] = instMat;
                            changed = true;
                        }
                    }
                    if (changed) r.sharedMaterials = mats;
                }
            }

            Bounds bounds = default;
            bool has = false;
            foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
            {
                if (!has) { bounds = r.bounds; has = true; }
                else bounds.Encapsulate(r.bounds);
            }
            if (!has || bounds.size.y <= 0.1f) return;
            float scale = 1.5f / bounds.size.y;
            float localMinY = pivot.InverseTransformPoint(bounds.min).y;
            inst.transform.localScale = Vector3.one * scale;
            inst.transform.localPosition = new Vector3(0f, -localMinY * scale, 0f);
        }

        private void OnDestroy()
        {
            if (_padPromptsSubscribed)
            {
                Oc2PadInput.AssignmentsChanged -= RefreshPromptLabels;
                _padPromptsSubscribed = false;
            }
            if (_chefPreviewStage != null) Destroy(_chefPreviewStage.gameObject);
            if (_chefPreviewTexture != null)
            {
                _chefPreviewTexture.Release();
                Destroy(_chefPreviewTexture);
            }
        }

        private void BuildExploreLayer()
        {
            _exploreGroup = new GameObject("ExploreHud");
            _exploreGroup.transform.SetParent(transform, false);
            var rt = _exploreGroup.AddComponent<RectTransform>();
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;

            // Top Nav Bar: 3 clean Atlas Tabs + Camera Toggle + Settings
            var topBar = Oc2UiFactory.CreatePanel("TopNavBar", _exploreGroup.transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(0f, 62f), new Vector2(0.02f, 1f), new Vector2(0.98f, 1f), new Vector2(0f, -46f));
            topBar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;

            string[] tabLabels = { $"본편 월드 ({_director.Sampler.Data.stages.Length}스테이지)", "DLC (33스테이지)", "엑스트라 (62스테이지)" };
            _tabButtons = new Button[3];
            for (int i = 0; i < 3; i++)
            {
                int idx = i;
                var btn = Oc2UiFactory.CreateButton($"Tab_{i}", topBar, _catalog, tabLabels[i], 19f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(262f, 46f),
                    new Vector2(0f, 0.5f), new Vector2(146f + i * 274f, 0f),
                    () => _director.SelectTab((WorldMapTabId)idx));
                // Fubuki atlas tab artwork (default/focused) replaces the flat slate fill.
                var tabImg = btn.GetComponent<Image>();
                var tabSprite = _catalog != null ? _catalog.GetSprite("ui_tab_default") : null;
                if (tabImg != null && tabSprite != null)
                {
                    tabImg.sprite = tabSprite;
                    tabImg.type = Image.Type.Sliced;
                    tabImg.color = Color.white;
                    var ol = btn.GetComponent<Outline>();
                    if (ol != null) DestroyImmediate(ol);

                    // Tabs carry their own state artwork, so the factory's
                    // generic focus overlay would double up — remove it.
                    var focusArt = btn.transform.Find("FocusArt");
                    if (focusArt != null)
                    {
                        var fb = btn.GetComponent<Oc2ButtonFeedback>();
                        if (fb != null) fb.SetFocusArt(null);
                        DestroyImmediate(focusArt.gameObject);
                    }

                    // Pressed/disabled tab artwork (UI screen pilot): the
                    // pressed sprite was catalogued but never connected, the
                    // disabled sprite is newly imported. RefreshState keeps
                    // owning the base sprite (default vs active-focused).
                    var pressedSprite = _catalog.GetSprite("ui_tab_pressed");
                    var disabledSprite = _catalog.GetSprite("ui_tab_disabled");
                    if (pressedSprite != null || disabledSprite != null)
                    {
                        var stateArt = btn.gameObject.AddComponent<Oc2TabStateArt>();
                        stateArt.Init(btn, pressedSprite, disabledSprite,
                            () => (int)_director.ActiveTab == idx
                                ? _catalog.GetSprite("ui_tab_focused")
                                : _catalog.GetSprite("ui_tab_default"));
                    }
                }
                _tabButtons[i] = btn;
            }

            var mapListToggle = Oc2UiFactory.CreateButton("MapQuickStagesToggle", topBar, _catalog, "맵 펼치기", 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(136f, 44f),
                new Vector2(1f, 0.5f), new Vector2(-366f, 0f),
                () => SetMapQuickStageListExpanded(!_mapQuickStageList.activeSelf));
            _mapQuickStageListLabel = mapListToggle.GetComponentInChildren<TextMeshProUGUI>();

            var camBtn = Oc2UiFactory.CreateButton("CamToggleBtn", topBar, _catalog, "C 전체시점", 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.AccentGold, new Vector2(146f, 44f),
                new Vector2(1f, 0.5f), new Vector2(-212f, 0f), () => _director.ToggleOverviewCamera());
            _camToggleText = camBtn.GetComponentInChildren<TextMeshProUGUI>();

            Oc2UiFactory.CreateButton("SettingsBtn", topBar, _catalog, "설정", 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(96f, 44f),
                new Vector2(1f, 0.5f), new Vector2(-74f, 0f), () => _director.ToggleSettings(true));

            // Stars Total Pill (Top-left below bar)
            var starPill = Oc2UiFactory.CreatePanel("StarsPill", _exploreGroup.transform, _catalog,
                Oc2Palette.HudPanelWarmDark, new Vector2(170f, 44f), new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(124f, -108f));
            _starsText = Oc2UiFactory.CreateText("StarsCount", starPill, _catalog, $"★ {Oc2GameSession.TotalStars()} 획득", 20f, Oc2Palette.AccentGold);

            _mapQuickStageList = new GameObject("MapQuickStageList", typeof(RectTransform));
            var quickListRect = (RectTransform)_mapQuickStageList.transform;
            quickListRect.SetParent(rt, false);
            quickListRect.anchorMin = Vector2.zero;
            quickListRect.anchorMax = Vector2.one;
            quickListRect.offsetMin = Vector2.zero;
            quickListRect.offsetMax = Vector2.zero;
            SetMapQuickStageListExpanded(false);

            // Compact World 1 Stage Quick-Select Strip (Top-right below TopNavBar)
            var w1Bar = Oc2UiFactory.CreatePanel("W1QuickStrip", quickListRect, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.90f),
                new Vector2(820f, 46f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-446f, -108f));
            w1Bar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;

            var stripHlg = w1Bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            stripHlg.padding = new RectOffset(8, 8, 5, 5);
            stripHlg.spacing = 6f;
            stripHlg.childControlWidth = true;
            stripHlg.childControlHeight = true;

            (string id, string label, Color col)[] w1Quick =
            {
                ("tutorial", "튜토리얼", Oc2Palette.CounterSageBody),
                ("story-1-1", "1-1 사시미", Oc2Palette.BistroWineAwning),
                ("story-1-2", "1-2 물가초밥", Oc2Palette.StylizedWaterDeep),
                ("story-1-3", "1-3 두구역", Oc2Palette.HudPanelSlate),
                ("story-1-4", "1-4 컨베이어", Oc2Palette.RoyalRunnerRed),
                ("story-1-5", "1-5 곤돌라", Oc2Palette.CounterTimberBody),
                ("story-1-6", "1-6 열기구", Oc2Palette.SkyHorizonTop)
            };
            for (int i = 0; i < w1Quick.Length; i++)
            {
                var entry = w1Quick[i];
                Oc2UiFactory.CreateButton($"W1_{entry.id}", w1Bar, _catalog, entry.label, 15f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(108f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
            }

            // Compact World 2 Stage Quick-Select Strip directly below W1QuickStrip
            var w2Bar = Oc2UiFactory.CreatePanel("W2QuickStrip", quickListRect, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.90f),
                new Vector2(740f, 42f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-406f, -156f));
            w2Bar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.AccentOrange;

            var strip2Hlg = w2Bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            strip2Hlg.padding = new RectOffset(8, 8, 4, 4);
            strip2Hlg.spacing = 6f;
            strip2Hlg.childControlWidth = true;
            strip2Hlg.childControlHeight = true;

            (string id, string label, Color col)[] w2Quick =
            {
                ("story-2-1", "2-1 뗏목", Oc2Palette.StylizedWaterDeep),
                ("story-2-2", "2-2 열기구", Oc2Palette.SkyHorizonTop),
                ("story-2-3", "2-3 셔틀", Oc2Palette.Chef1Blue),
                ("story-2-4", "2-4 광산", Oc2Palette.CounterTimberBody),
                ("story-2-5", "2-5 광차", Oc2Palette.StatusEmerald),
                ("story-2-6", "2-6 회전", Oc2Palette.AccentOrange)
            };
            for (int i = 0; i < w2Quick.Length; i++)
            {
                var entry = w2Quick[i];
                Oc2UiFactory.CreateButton($"W2_{entry.id}", w2Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 32f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
            }

            // Compact World 3 Stage Quick-Select Strip directly below W2QuickStrip
            var w3Bar = Oc2UiFactory.CreatePanel("W3QuickStrip", quickListRect, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.90f),
                new Vector2(740f, 40f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-406f, -200f));
            w3Bar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.StatusEmerald;

            var strip3Hlg = w3Bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            strip3Hlg.padding = new RectOffset(8, 8, 4, 4);
            strip3Hlg.spacing = 6f;
            strip3Hlg.childControlWidth = true;
            strip3Hlg.childControlHeight = true;

            (string id, string label, Color col)[] w3Quick =
            {
                ("story-3-1", "3-1 성 식당", Oc2Palette.AccentOrange),
                ("story-3-2", "3-2 성 주방", Oc2Palette.SkyHorizonTop),
                ("story-3-3", "3-3 이동 카운터", Oc2Palette.StatusEmerald),
                ("story-3-4", "3-4 배식 해치", Oc2Palette.CounterSageBody),
                ("story-3-5", "3-5 이동 뗏목", Oc2Palette.Chef1Blue),
                ("story-3-6", "3-6 해적선", Oc2Palette.RoyalRunnerRed)
            };
            for (int i = 0; i < w3Quick.Length; i++)
            {
                var entry = w3Quick[i];
                Oc2UiFactory.CreateButton($"W3_{entry.id}", w3Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 30f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
            }

            // Compact World 4 Stage Quick-Select Strip directly below W3QuickStrip
            var w4Bar = Oc2UiFactory.CreatePanel("W4QuickStrip", quickListRect, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.90f),
                new Vector2(740f, 40f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-406f, -244f));
            w4Bar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.BistroWineAwning;

            var strip4Hlg = w4Bar.gameObject.AddComponent<HorizontalLayoutGroup>();
            strip4Hlg.padding = new RectOffset(8, 8, 4, 4);
            strip4Hlg.spacing = 6f;
            strip4Hlg.childControlWidth = true;
            strip4Hlg.childControlHeight = true;

            (string id, string label, Color col)[] w4Quick =
            {
                ("story-4-1", "4-1 스시 거리", Oc2Palette.BistroWineAwning),
                ("story-4-2", "4-2 뗏목", Oc2Palette.StylizedWaterDeep),
                ("story-4-3", "4-3 캠프", Oc2Palette.CounterSageBody),
                ("story-4-4", "4-4 늪 강", Oc2Palette.StatusEmerald),
                ("story-4-5", "4-5 스시집", Oc2Palette.RoyalRunnerRed),
                ("story-4-6", "4-6 광산", Oc2Palette.CounterTimberBody)
            };
            for (int i = 0; i < w4Quick.Length; i++)
            {
                var entry = w4Quick[i];
                Oc2UiFactory.CreateButton($"W4_{entry.id}", w4Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 30f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
            }

            // Bottom-left Canonical 10-Chef FK Roster Selector Card
            var chefCard = Oc2UiFactory.CreatePanel("ChefRosterCard", _exploreGroup.transform, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.92f),
                new Vector2(440f, 88f), new Vector2(0f, 0f), new Vector2(0f, 0f), new Vector2(252f, 62f));
            chefCard.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.AccentGold;

            var p1Btn = Oc2UiFactory.CreateButton("P1ChefBtn", chefCard, _catalog, string.Empty, 16f,
                Oc2Palette.Chef1Blue, Oc2Palette.HudTextLight, new Vector2(204f, 62f),
                new Vector2(0.27f, 0.5f), Vector2.zero, () =>
                {
                    Oc2GameSession.CycleChefRoster(0, 1);
                    Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                    RefreshChefLabels();
                });
            _p1ChefBtnText = p1Btn.GetComponentInChildren<TextMeshProUGUI>();

            var p2Btn = Oc2UiFactory.CreateButton("P2ChefBtn", chefCard, _catalog, string.Empty, 16f,
                Oc2Palette.Chef2Coral, Oc2Palette.HudTextLight, new Vector2(204f, 62f),
                new Vector2(0.73f, 0.5f), Vector2.zero, () =>
                {
                    Oc2GameSession.CycleChefRoster(1, 1);
                    Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                    RefreshChefLabels();
                });
            _p2ChefBtnText = p2Btn.GetComponentInChildren<TextMeshProUGUI>();

            // Compact bottom-right control guide
            var hintPill = Oc2UiFactory.CreatePanel("DriveHintPill", _exploreGroup.transform, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.85f),
                new Vector2(540f, 42f), new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(-310f, 40f));
            _hintLabel = Oc2UiFactory.CreateText("HintLabel", hintPill, _catalog, "WASD 트럭 운전 · Shift 부스트 · C 시점 전환 · Enter 스테이지 입장", 16f, Oc2Palette.HudTextMuted);

            // Brass compass (Fubuki map UI art) above the hint pill: the needle
            // tracks the truck's heading while exploring.
            var compassBase = CreateSpriteImage("MapCompass", _exploreGroup.transform, "map_compass_base",
                new Vector2(124f, 124f), new Vector2(1f, 0f), new Vector2(-84f, 148f));
            if (compassBase != null)
            {
                var needle = CreateSpriteImage("CompassNeedle", compassBase.transform, "map_compass_needle",
                    new Vector2(108f, 108f), new Vector2(0.5f, 0.5f), Vector2.zero);
                if (needle != null) { _compassNeedle = needle.GetComponent<RectTransform>(); _shownNeedleYaw = float.NaN; }
            }
        }

        private void BuildStageCard()
        {
            _stageCard = Oc2UiFactory.CreatePanel("StageEntryCard", _exploreGroup.transform, _catalog,
                Oc2Palette.HudParchment, new Vector2(520f, 134f), new Vector2(0.56f, 0f), new Vector2(0.56f, 0f), new Vector2(0f, 118f)).gameObject;
            var ol = _stageCard.AddComponent<Outline>();
            ol.effectColor = Oc2Palette.AccentGold;
            ol.effectDistance = new Vector2(3f, -3f);

            // Fubuki course-paper backing instead of the flat parchment fill.
            var paperSprite = _catalog != null ? _catalog.GetSprite("worldmap_course_paper") : null;
            if (paperSprite != null)
            {
                var cardImage = _stageCard.GetComponent<Image>();
                if (cardImage != null)
                {
                    cardImage.sprite = paperSprite;
                    cardImage.type = Image.Type.Sliced;
                    cardImage.color = Color.white;
                }
            }

            _cardTitle = Oc2UiFactory.CreateText("StageTitle", _stageCard.transform, _catalog, "튜토리얼 · 양파 왕의 성", 24f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Left, false);
            _cardTitle.rectTransform.anchorMin = new Vector2(0f, 0.52f);
            _cardTitle.rectTransform.anchorMax = new Vector2(0.59f, 0.92f);
            _cardTitle.rectTransform.offsetMin = new Vector2(22f, 0f);
            _cardTitle.rectTransform.offsetMax = Vector2.zero;

            _cardMeta = Oc2UiFactory.CreateText("StageMeta", _stageCard.transform, _catalog, "최고 기록: 0점 · 미도전", 19f, Oc2Palette.CounterTimberBody, TextAlignmentOptions.Left, false);
            _cardMeta.rectTransform.anchorMin = new Vector2(0f, 0.33f);
            _cardMeta.rectTransform.anchorMax = new Vector2(0.59f, 0.50f);
            _cardMeta.rectTransform.offsetMin = new Vector2(22f, 0f);
            _cardMeta.rectTransform.offsetMax = Vector2.zero;

            // Star record as sprites (UI screen pilot): a row of earned /
            // unearned star artwork under the meta line, replacing the
            // '★' glyphs the meta line used to carry.
            var starRow = new GameObject("CardStars");
            starRow.transform.SetParent(_stageCard.transform, false);
            var starRowRt = starRow.AddComponent<RectTransform>();
            starRowRt.anchorMin = new Vector2(0f, 0f);
            starRowRt.anchorMax = new Vector2(0f, 0f);
            starRowRt.pivot = new Vector2(0f, 0f);
            starRowRt.anchoredPosition = new Vector2(22f, 8f);
            starRowRt.sizeDelta = new Vector2(140f, 32f);
            for (int i = 0; i < _cardStars.Length; i++)
            {
                var starGo = new GameObject($"CardStar{i}");
                starGo.transform.SetParent(starRow.transform, false);
                var starRt = starGo.AddComponent<RectTransform>();
                starRt.anchorMin = new Vector2(0f, 0.5f);
                starRt.anchorMax = new Vector2(0f, 0.5f);
                starRt.pivot = new Vector2(0f, 0.5f);
                starRt.anchoredPosition = new Vector2(i * 35f, 0f);
                starRt.sizeDelta = new Vector2(32f, 32f);
                var starImg = starGo.AddComponent<Image>();
                starImg.raycastTarget = false;
                _cardStars[i] = starImg;
            }

            _enterStageButton = Oc2UiFactory.CreateButton("EnterStageBtn", _stageCard.transform, _catalog, "주방 입장 (Enter)", 20f,
                Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight, new Vector2(204f, 62f),
                new Vector2(0.79f, 0.44f), Vector2.zero, () => _director.TryLaunchStage(_cardStageId));
            _enterStageButtonText = _enterStageButton.GetComponentInChildren<TextMeshProUGUI>();

            // Kind badge: blue mode plate (Fubuki world-map art) at the card's
            // top-right, naming the stage kind (스토리/케빈/비치…).
            var badgeSprite = _catalog != null ? _catalog.GetSprite("worldmap_mode_badge") : null;
            if (badgeSprite != null)
            {
                var badgeGo = new GameObject("StageKindBadge");
                badgeGo.transform.SetParent(_stageCard.transform, false);
                var badgeImage = badgeGo.AddComponent<Image>();
                badgeImage.sprite = badgeSprite;
                badgeImage.type = Image.Type.Sliced;
                badgeImage.color = Color.white;
                badgeImage.raycastTarget = false;
                var brt = badgeGo.GetComponent<RectTransform>();
                brt.anchorMin = new Vector2(1f, 1f);
                brt.anchorMax = new Vector2(1f, 1f);
                brt.pivot = new Vector2(1f, 1f);
                brt.anchoredPosition = new Vector2(-16f, -10f);
                brt.sizeDelta = new Vector2(150f, 28f);
                _cardKindText = Oc2UiFactory.CreateText("StageKindText", badgeGo.transform, _catalog, "스토리", 15f, Oc2Palette.HudTextLight);
            }

            _stageCard.SetActive(false);
        }

        private void SetMapQuickStageListExpanded(bool expanded)
        {
            _mapQuickStageList.SetActive(expanded);
            _mapQuickStageListLabel.text = expanded ? "맵 접기" : "맵 펼치기";
        }

        private void BuildSettingsModal()
        {
            _settingsModal = Oc2UiFactory.CreatePanel("SettingsOverlay", transform, _catalog,
                new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 0.72f),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero).gameObject;

            bool supportsFullscreen = Oc2FullscreenButton.IsSupported;
            var card = Oc2UiFactory.CreatePanel("SettingsCard", _settingsModal.transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(supportsFullscreen ? 750f : 570f, 340f),
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            card.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.AccentGold;

            var title = Oc2UiFactory.CreateText("SettingsTitle", card, _catalog, "오디오 · 게임 설정", 30f, Oc2Palette.AccentGold);
            title.rectTransform.anchorMin = new Vector2(0f, 0.76f);
            title.rectTransform.anchorMax = new Vector2(1f, 0.94f);
            title.rectTransform.offsetMin = Vector2.zero;
            title.rectTransform.offsetMax = Vector2.zero;

            var mLbl = Oc2UiFactory.CreateText("MusicLbl", card, _catalog, "배경 음악 (MusicVol)", 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            mLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.56f);
            mLbl.rectTransform.anchorMax = new Vector2(0.92f, 0.68f);
            mLbl.rectTransform.offsetMin = Vector2.zero;
            mLbl.rectTransform.offsetMax = Vector2.zero;

            var mSlider = Oc2UiFactory.CreateSlider("MusicSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.MusicVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(v, Oc2AudioDirector.Instance.SfxVol);
                    RefreshVolumePips(_musicVolumePips, v);
                });
            mSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(0f, 22f);
            _musicSlider = mSlider;
            BuildVolumePips("MusicVolumePips", card, _musicVolumePips, new Vector2(0f, -4f));
            RefreshVolumePips(_musicVolumePips, Oc2AudioDirector.Instance.MusicVol);

            var sLbl = Oc2UiFactory.CreateText("SfxLbl", card, _catalog, "효과음 (SFXVol)", 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            sLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.34f);
            sLbl.rectTransform.anchorMax = new Vector2(0.92f, 0.46f);
            sLbl.rectTransform.offsetMin = Vector2.zero;
            sLbl.rectTransform.offsetMax = Vector2.zero;

            var sSlider = Oc2UiFactory.CreateSlider("SfxSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.SfxVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(Oc2AudioDirector.Instance.MusicVol, v);
                    RefreshVolumePips(_sfxVolumePips, v);
                });
            sSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(0f, -50f);
            _sfxSlider = sSlider;
            BuildVolumePips("SfxVolumePips", card, _sfxVolumePips, new Vector2(0f, -76f));
            RefreshVolumePips(_sfxVolumePips, Oc2AudioDirector.Instance.SfxVol);

            var actions = new GameObject("SettingsActions", typeof(RectTransform), typeof(HorizontalLayoutGroup));
            var actionRow = (RectTransform)actions.transform;
            actionRow.SetParent(card, false);
            actionRow.anchorMin = new Vector2(0f, 0f);
            actionRow.anchorMax = new Vector2(1f, 0f);
            actionRow.sizeDelta = new Vector2(0f, 52f);
            actionRow.anchoredPosition = new Vector2(0f, 48f);
            var actionLayout = actions.GetComponent<HorizontalLayoutGroup>();
            actionLayout.childAlignment = TextAnchor.MiddleCenter;
            actionLayout.spacing = 14f;
            actionLayout.childControlWidth = true;
            actionLayout.childControlHeight = true;
            actionLayout.childForceExpandWidth = false;
            actionLayout.childForceExpandHeight = false;

            var actionSize = new Vector2(170f, 52f);
            var center = new Vector2(0.5f, 0.5f);
            var closeSettingsBtn = Oc2UiFactory.CreateButton("CloseSettingsBtn", actionRow, _catalog, "닫기 (Esc)", 22f,
                Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, () => _director.ToggleSettings(false));
            _closeSettingsLabel = closeSettingsBtn.GetComponentInChildren<TextMeshProUGUI>();
            ConfigureSettingsAction(closeSettingsBtn, actionSize);

            _settingsHomeButton = Oc2UiFactory.CreateButton("SettingsHomeBtn", actionRow, _catalog, "메인 메뉴", 22f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, _director.EnterMainMenuState);
            ConfigureSettingsAction(_settingsHomeButton, actionSize);

            if (supportsFullscreen)
            {
                var fullscreenBtn = Oc2FullscreenButton.Create(actionRow, _catalog, actionSize, center, 20f);
                ConfigureSettingsAction(fullscreenBtn, actionSize);
            }

            var quitSettingsBtn = Oc2UiFactory.CreateButton("QuitSettingsBtn", actionRow, _catalog, "게임 종료", 22f,
                Oc2Palette.StatusDanger, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, Oc2UiFactory.QuitGame);
            ConfigureSettingsAction(quitSettingsBtn, actionSize);

            _settingsModal.SetActive(false);
        }

        private void ConfigureSettingsAction(Button button, Vector2 size)
        {
            SetLayoutSize(button, size.x, size.y);
            ApplySettingsButtonFace(button);
        }

        /// <summary>
        /// Settings action artwork (UI settings pass): the Fubuki settings
        /// button plate becomes the face of the settings modal's own buttons.
        /// The plate carries its own cream border and drop shadow, so the
        /// factory parchment outline is removed and the emerald/danger panel
        /// tints are dropped — the art is the face now, and the labels still
        /// tell the two buttons apart. The plate is drawn whole (Simple),
        /// like the pilot's focus art: its baked border is far thicker than
        /// a 9-slice border budget for a 170x52 face, so slicing would
        /// collapse the blue centre. Hover sound, press pop and the factory
        /// focus-art overlay live on separate components and keep working.
        /// Without the sprite the buttons keep their tinted panel.
        /// </summary>
        private void ApplySettingsButtonFace(Button button)
        {
            if (button == null || _catalog == null) return;
            var face = _catalog.GetSprite("settings_action_button");
            if (face == null) return;
            var img = button.GetComponent<Image>();
            if (img == null) return;
            img.sprite = face;
            img.type = Image.Type.Simple;
            img.color = Color.white;
            var outline = button.GetComponent<Outline>();
            if (outline != null) Destroy(outline);
        }

        /// <summary>
        /// Volume pip strip (UI settings pass): ten Fubuki volume segments
        /// under a settings slider, mirroring its value as a segmented
        /// readout alongside the continuous slider bar. Purely a display —
        /// raycasts off, and the slider keeps owning the value, its drag
        /// handling and the audio apply path, so volume behaviour is
        /// unchanged. Without either sprite the strip is skipped and the
        /// slider stands alone exactly as before.
        /// </summary>
        private void BuildVolumePips(string name, RectTransform card, Image[] pips, Vector2 center)
        {
            if (_catalog == null) return;
            if (_catalog.GetSprite("settings_volume_pip_filled") == null) return;
            if (_catalog.GetSprite("settings_volume_pip_empty") == null) return;
            var row = new GameObject(name);
            row.transform.SetParent(card, false);
            var rowRt = row.AddComponent<RectTransform>();
            rowRt.anchorMin = new Vector2(0.5f, 0.5f);
            rowRt.anchorMax = new Vector2(0.5f, 0.5f);
            rowRt.pivot = new Vector2(0.5f, 0.5f);
            rowRt.anchoredPosition = center;
            const float pipWidth = 11f;
            const float pipHeight = 18f;
            const float gap = 3f;
            float total = pips.Length * pipWidth + (pips.Length - 1) * gap;
            rowRt.sizeDelta = new Vector2(total, pipHeight);
            for (int i = 0; i < pips.Length; i++)
            {
                var pipGo = new GameObject($"Pip{i}");
                pipGo.transform.SetParent(row.transform, false);
                var pipRt = pipGo.AddComponent<RectTransform>();
                pipRt.anchorMin = new Vector2(0.5f, 0.5f);
                pipRt.anchorMax = new Vector2(0.5f, 0.5f);
                pipRt.pivot = new Vector2(0.5f, 0.5f);
                pipRt.sizeDelta = new Vector2(pipWidth, pipHeight);
                pipRt.anchoredPosition = new Vector2(-total / 2f + pipWidth / 2f + i * (pipWidth + gap), 0f);
                var pipImg = pipGo.AddComponent<Image>();
                pipImg.raycastTarget = false;
                pips[i] = pipImg;
            }
        }

        private void RefreshVolumePips(Image[] pips, float db)
        {
            if (_catalog == null) return;
            var filled = _catalog.GetSprite("settings_volume_pip_filled");
            var empty = _catalog.GetSprite("settings_volume_pip_empty");
            if (filled == null || empty == null) return;
            int lit = Mathf.RoundToInt(Mathf.Clamp01((db + 80f) / 80f) * pips.Length);
            for (int i = 0; i < pips.Length; i++)
            {
                if (pips[i] != null) pips[i].sprite = i < lit ? filled : empty;
            }
        }

        private void RefreshChefLabels()
        {
            if (_p1ChefBtnText != null) _p1ChefBtnText.text = $"1P: {Oc2GameSession.GetChefRosterLabel(0)} ▶";
            if (_p2ChefBtnText != null) _p2ChefBtnText.text = $"2P: {Oc2GameSession.GetChefRosterLabel(1)} ▶";
        }

        public void RefreshState()
        {
            if (_director == null) return;
            bool isTitle = _director.State == WorldMapGameState.Title;
            bool isMainMenu = _director.State == WorldMapGameState.MainMenu;
            bool isStorySubmenu = _director.State == WorldMapGameState.StorySubmenu;
            bool isSaveSlot = _director.State == WorldMapGameState.SaveSlot;
            bool isSettings = _director.State == WorldMapGameState.Settings;
            bool isChefSelect = _director.State == WorldMapGameState.CharacterSelect;
            // The explore HUD stays up behind the settings modal only when
            // the modal was opened from Explore; opened from the main menu,
            // the menu is what sits behind it (and the modal covers it).
            bool exploreVisible = _director.State == WorldMapGameState.Explore
                || (isSettings && _director.SettingsReturnState == WorldMapGameState.Explore);
            if (_titleGroup != null) _titleGroup.SetActive(isTitle);
            if (_mainMenuGroup != null) _mainMenuGroup.SetActive(isMainMenu);
            if (_storySubmenuGroup != null) _storySubmenuGroup.SetActive(isStorySubmenu);
            if (_saveSlotGroup != null) _saveSlotGroup.SetActive(isSaveSlot);
            if (isStorySubmenu) RefreshSubmenuContinue();
            if (isSaveSlot) RefreshSaveSlotDisplay();
            if (_chefSelectGroup != null) _chefSelectGroup.SetActive(isChefSelect);
            if (_exploreGroup != null) _exploreGroup.SetActive(exploreVisible);
            if (!exploreVisible && _mapQuickStageList != null && _mapQuickStageList.activeSelf)
                SetMapQuickStageListExpanded(false);
            if (isSettings && _settingsHomeButton != null)
                _settingsHomeButton.gameObject.SetActive(_director.SettingsReturnState == WorldMapGameState.Explore);
            if (_settingsModal != null) _settingsModal.SetActive(isSettings);
            if (_musicSlider != null) RefreshVolumePips(_musicVolumePips, _musicSlider.value);
            if (_sfxSlider != null) RefreshVolumePips(_sfxVolumePips, _sfxSlider.value);
            if (_continueBtn != null) _continueBtn.gameObject.SetActive(isMainMenu && Oc2GameSession.HasAnyStageRecord());
            if (_chefPreviewCamera != null) _chefPreviewCamera.enabled = isChefSelect;
            if (isChefSelect) RefreshChefSelectDisplay();

            if (_tabButtons != null)
            {
                for (int i = 0; i < _tabButtons.Length; i++)
                {
                    var img = _tabButtons[i].GetComponent<Image>();
                    bool active = (int)_director.ActiveTab == i;
                    var focused = _catalog != null ? _catalog.GetSprite("ui_tab_focused") : null;
                    var normal = _catalog != null ? _catalog.GetSprite("ui_tab_default") : null;
                    if (img != null && normal != null)
                    {
                        img.sprite = active && focused != null ? focused : normal;
                        img.type = Image.Type.Sliced;
                        img.color = Color.white;
                    }
                    else if (img != null)
                    {
                        img.color = active ? Oc2Palette.AccentOrange : Oc2Palette.HudPanelSlate;
                    }
                }
            }
            if (_camToggleText != null) _camToggleText.text = _director.IsOverviewCamera ? "C 추적시점" : "C 전체시점";
            if (_starsText != null) _starsText.text = $"★ {Oc2GameSession.TotalStars()} 획득";
            RefreshChefLabels();
            RefreshStageCard(_director.NearestBeacon);
        }

        private static string KindLabel(string kind)
        {
            switch (kind)
            {
                case "tutorial": return "튜토리얼";
                case "kevin": return "케빈 챌린지";
                case "beach": return "비치 DLC";
                case "finale": return "피날레";
                default: return "스토리";
            }
        }

        public void RefreshStageCard(WorldMapStageBeacon beacon)
        {
            if (_stageCard == null) return;
            bool show = _director != null && _director.State == WorldMapGameState.Explore && beacon != null;
            _stageCard.SetActive(show);
            if (!show) return;

            _cardStageId = beacon.StageId;
            _cardLocked = beacon.IsLocked;
            _cardTitle.text = $"{beacon.WorldTitle} · {beacon.Label}";
            if (_cardKindText != null) _cardKindText.text = KindLabel(beacon.StageKind);
            if (beacon.IsLocked)
            {
                _cardMeta.text = "잠김 · 이전 스테이지를 클리어하면 열립니다";
                SetCardStars(0, 0);
            }
            else
            {
                _cardMeta.text = beacon.BestScore > 0 ? $"최고 {beacon.BestScore}점" : "미도전";
                SetCardStars(beacon.BestStars, StarSlotCount(beacon.StageId));
            }
            if (_enterStageButton != null) _enterStageButton.interactable = !beacon.IsLocked;
            if (_enterStageButtonText != null) _enterStageButtonText.text = beacon.IsLocked ? "잠김 (진입 불가)" : EnterStagePromptText();
            StartCoroutine(Oc2Ease.PopTransform(_stageCard.transform, Vector3.one, 1.07f, 0.16f, true));
        }

        private void SetCardStars(int earned, int slots)
        {
            var earnedSprite = _catalog != null ? _catalog.GetSprite("rank_star") : null;
            var unearnedSprite = _catalog != null ? _catalog.GetSprite("stage-rank-star-unearned") : null;
            for (int i = 0; i < _cardStars.Length; i++)
            {
                var img = _cardStars[i];
                if (img == null) continue;
                var sprite = i < earned ? earnedSprite : unearnedSprite;
                bool show = i < slots && sprite != null;
                img.gameObject.SetActive(show);
                if (show) img.sprite = sprite;
            }
        }

        private static int StarSlotCount(string stageId)
        {
            var course = Oc2CourseData.GetCourse(stageId);
            if (course == null) return 3;
            return course.GetStarThresholds(1).star4 > 0 || course.GetStarThresholds(2).star4 > 0 ? 4 : 3;
        }

        public IEnumerator FadeOutAndRun(Action onDone)
        {
            if (_fadeOverlay != null)
            {
                yield return Oc2Ease.Tween(0.24f, k =>
                {
                    var c = Oc2Palette.TransitionScrim;
                    c.a = k;
                    _fadeOverlay.color = c;
                }, Oc2Ease.OutCubic, true);
            }
            onDone?.Invoke();
        }

        private IEnumerator FadeInRoutine()
        {
            if (_fadeOverlay == null) yield break;
            yield return Oc2Ease.Tween(0.30f, k =>
            {
                var c = Oc2Palette.TransitionScrim;
                c.a = 1f - k;
                _fadeOverlay.color = c;
            }, Oc2Ease.OutCubic, true);
        }

        private void Update()
        {
            if (_titleGroup != null && _titleGroup.activeSelf && _titlePrompt != null)
            {
                // Pulse through a CanvasGroup: setting TMP color every frame
                // re-parses and re-meshes the whole prompt; group alpha only
                // scales vertex alpha. Same visible result (text alpha 1 x pulse).
                if (_titlePromptGroup == null)
                {
                    _titlePromptGroup = _titlePrompt.gameObject.AddComponent<CanvasGroup>();
                    _titlePromptGroup.interactable = false;
                    _titlePromptGroup.blocksRaycasts = false;
                    _titlePrompt.color = Oc2Palette.HudTextLight;
                }
                _titlePromptGroup.alpha = 0.55f + 0.45f * Mathf.Sin(Time.unscaledTime * 3.8f);
            }

            if (_compassNeedle != null && _exploreGroup != null && _exploreGroup.activeSelf
                && _director != null && _director.Truck != null)
            {
                // The needle points along the truck's heading: yaw 0 faces map-north
                // (screen up under the follow camera); uGUI Z rotation is CCW, so negate.
                // Only re-dirty the explore canvas when the heading changed.
                float yaw = _director.Truck.YawDeg;
                if (yaw != _shownNeedleYaw)
                {
                    _shownNeedleYaw = yaw;
                    _compassNeedle.localRotation = Quaternion.Euler(0f, 0f, -yaw);
                }
            }
        }
    }

    /// <summary>
    /// Pressed/disabled artwork for the world-map tab buttons (UI screen
    /// pilot). RefreshState owns the base sprite (default vs focused for
    /// the active tab); this component only layers the transient states on
    /// top: the pressed sprite while the pointer is held down, and the
    /// disabled sprite whenever the button is not interactable.
    /// </summary>
    public sealed class Oc2TabStateArt : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
    {
        private Button _button;
        private Image _image;
        private Sprite _pressedSprite;
        private Sprite _disabledSprite;
        private Func<Sprite> _baseSpriteProvider;
        private bool _pressing;
        private bool _wasInteractable = true;

        public void Init(Button button, Sprite pressedSprite, Sprite disabledSprite, Func<Sprite> baseSpriteProvider)
        {
            _button = button;
            _image = button != null ? button.GetComponent<Image>() : null;
            _pressedSprite = pressedSprite;
            _disabledSprite = disabledSprite;
            _baseSpriteProvider = baseSpriteProvider;
            _wasInteractable = button == null || button.interactable;
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            if (_button == null || _image == null || !_button.interactable) return;
            if (_pressedSprite == null) return;
            _pressing = true;
            _image.sprite = _pressedSprite;
        }

        public void OnPointerUp(PointerEventData eventData) => EndPress();

        public void OnPointerExit(PointerEventData eventData) => EndPress();

        private void EndPress()
        {
            if (!_pressing) return;
            _pressing = false;
            RestoreBase();
        }

        private void Update()
        {
            if (_button == null || _image == null) return;
            if (_button.interactable == _wasInteractable) return;
            _wasInteractable = _button.interactable;
            _pressing = false;
            if (!_button.interactable && _disabledSprite != null)
                _image.sprite = _disabledSprite;
            else
                RestoreBase();
        }

        private void RestoreBase()
        {
            var sprite = _baseSpriteProvider != null ? _baseSpriteProvider() : null;
            if (sprite != null) _image.sprite = sprite;
        }
    }

    /// <summary>
    /// Focused-face swap for the main-menu mode cards (UI main-menu pass):
    /// the card face ships in a default and a focused variant, so instead
    /// of an overlay this swaps the button's own sprite while the pointer
    /// hovers the card or the card holds EventSystem selection, and back
    /// when both end. Hover sound and the press pop stay with
    /// Oc2ButtonFeedback; the swap is purely the artwork state.
    /// </summary>
    /// <summary>
    /// Story submenu row highlight: the Fubuki brush-stroke row shows
    /// behind the label while the row is hovered or selected, and the
    /// label ink flips from paper blue to white so it stays readable on
    /// the orange stroke - the Oc2ModeCardArt swap pattern, applied to a
    /// child highlight instead of the face itself. A disabled row (the
    /// continue row with no save) never lights up.
    /// </summary>
    public sealed class Oc2SubmenuRowArt : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler, ISelectHandler, IDeselectHandler
    {
        private Image _highlight;
        private TextMeshProUGUI _label;
        private Color _inkColor;
        private bool _pointerInside;
        private bool _selected;

        public void Init(Image highlight, TextMeshProUGUI label)
        {
            _highlight = highlight;
            _label = label;
            if (label != null) _inkColor = label.color;
            Refresh();
        }

        /// <summary>Lets the owner restyle the resting ink (the continue row greys out while no save exists).</summary>
        public void SetInkColor(Color color)
        {
            _inkColor = color;
            Refresh();
        }

        private void OnDisable()
        {
            _pointerInside = false;
            _selected = false;
            Refresh();
        }

        public void OnPointerEnter(PointerEventData eventData)
        {
            _pointerInside = true;
            Refresh();
        }

        public void OnPointerExit(PointerEventData eventData)
        {
            _pointerInside = false;
            Refresh();
        }

        public void OnSelect(BaseEventData eventData)
        {
            _selected = true;
            Refresh();
        }

        public void OnDeselect(BaseEventData eventData)
        {
            _selected = false;
            Refresh();
        }

        private void Refresh()
        {
            var btn = GetComponent<Button>();
            bool active = (_pointerInside || _selected) && (btn == null || btn.interactable);
            if (_highlight != null && _highlight.gameObject.activeSelf != active)
                _highlight.gameObject.SetActive(active);
            if (_label != null) _label.color = active ? Oc2Palette.HudTextLight : _inkColor;
        }
    }

    public sealed class Oc2ModeCardArt : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler, ISelectHandler, IDeselectHandler
    {
        private Image _image;
        private Sprite _defaultSprite;
        private Sprite _focusedSprite;
        private bool _pointerInside;
        private bool _selected;

        public void Init(Image image, Sprite defaultSprite, Sprite focusedSprite)
        {
            _image = image;
            _defaultSprite = defaultSprite;
            _focusedSprite = focusedSprite;
            Refresh();
        }

        private void OnDisable()
        {
            _pointerInside = false;
            _selected = false;
            Refresh();
        }

        public void OnPointerEnter(PointerEventData eventData)
        {
            _pointerInside = true;
            Refresh();
        }

        public void OnPointerExit(PointerEventData eventData)
        {
            _pointerInside = false;
            Refresh();
        }

        public void OnSelect(BaseEventData eventData)
        {
            _selected = true;
            Refresh();
        }

        public void OnDeselect(BaseEventData eventData)
        {
            _selected = false;
            Refresh();
        }

        private void Refresh()
        {
            if (_image == null || _defaultSprite == null) return;
            var target = (_pointerInside || _selected) && _focusedSprite != null ? _focusedSprite : _defaultSprite;
            if (_image.sprite != target) _image.sprite = target;
        }
    }
}
