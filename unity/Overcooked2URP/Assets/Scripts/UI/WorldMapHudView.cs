using System;
using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.SceneManagement;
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
        private static string TitleStartPrompt => Oc2Loc.T("아무 키를 누르거나 화면을 클릭하세요");

        private WorldMapDirector _director;
        private Oc2AssetCatalog _catalog;

        private GameObject _titleGroup;
        private TextMeshProUGUI _titlePrompt;
        private CanvasGroup _titlePromptGroup;
        private float _shownNeedleYaw = float.NaN;
        private Button _continueBtn;

        private Oc2FrontMenu _mainMenu;
        private Oc2FrontMenu _storyMenu;
        private Button _storyModeButton;
        private Button _storyStageButton;
        private Button _submenuContinueRow;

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
        private RawImage _kitchenPhoto;
        private string _photoStage;
        private TextMeshProUGUI _cardTitle;
        private TextMeshProUGUI _cardMeta;
        private TextMeshProUGUI _cardKindText;
        private Image _cardKindBadgeImg;
        private Image _cardThemeRibbon;
        private GameObject _cardStarTray;
        private readonly Image[] _cardStars = new Image[4];
        private string _cardStageId;
        private Button _enterStageButton;
        private TextMeshProUGUI _enterStageButtonText;
        private bool _cardLocked;
        private bool _cardUnderDevelopment;

        private GameObject _minigameCard;
        private Image _minigameThemeRibbon;
        private Image _minigameKindBadgeImg;
        private TextMeshProUGUI _minigameKindText;
        private Image _minigameTrophyMountImg;
        private Image _minigameTrophyIcon;
        private TextMeshProUGUI _minigameWinLabel;
        private TextMeshProUGUI _minigameTitle;
        private TextMeshProUGUI _minigameRule;
        private TextMeshProUGUI _minigameMeta;
        private Button _enterMinigameButton;
        private TextMeshProUGUI _enterMinigameButtonText;
        private string _minigameCardStageId;
        private bool _minigameCardLocked;
        private bool _minigameCardUnderDevelopment;

        private TextMeshProUGUI _hintLabel;
        private TextMeshProUGUI _closeSettingsLabel;
        private TextMeshProUGUI _lowSpecBtnText;
        private TextMeshProUGUI _screenShakeBtnText;
        private bool _padPromptsSubscribed;
        private Sprite _wmTabIdleSprite;
        private Sprite _wmTabActiveSprite;
        private Sprite _wmTabPressedSprite;
        private Sprite _wmBtnEmeraldSprite;
        private Sprite _wmBtnDisabledSprite;

        private static Sprite LoadWmHudSprite(string name)
            => Resources.Load<Sprite>($"Sprites/WorldMapHud/{name}");

        private static void ApplySlicedSprite(GameObject go, Sprite sprite, Color tint, bool stripOutline = true)
        {
            if (go == null || sprite == null) return;
            var img = go.GetComponent<Image>();
            if (img != null)
            {
                img.sprite = sprite;
                img.type = Image.Type.Sliced;
                img.color = tint;
            }
            if (stripOutline)
            {
                var ol = go.GetComponent<Outline>();
                if (ol != null) DestroyImmediate(ol);
            }
        }

        private static void StyleButtonWithSprite(Button btn, Sprite sprite, Color textColor, bool addTextShadow = true)
        {
            if (btn == null) return;
            if (sprite != null)
            {
                ApplySlicedSprite(btn.gameObject, sprite, Color.white, stripOutline: true);
                var focusArt = btn.transform.Find("FocusArt");
                if (focusArt != null)
                {
                    var fb = btn.GetComponent<Oc2ButtonFeedback>();
                    if (fb != null) fb.SetFocusArt(null);
                    DestroyImmediate(focusArt.gameObject);
                }
                var colors = btn.colors;
                colors.normalColor = Color.white;
                colors.highlightedColor = new Color(1.06f, 1.05f, 1.02f, 1f);
                colors.pressedColor = new Color(0.86f, 0.84f, 0.82f, 1f);
                colors.selectedColor = Color.white;
                colors.disabledColor = new Color(0.85f, 0.85f, 0.85f, 0.92f);
                colors.fadeDuration = 0.08f;
                btn.colors = colors;
                btn.transition = Selectable.Transition.ColorTint;
            }
            var lbl = btn.GetComponentInChildren<TextMeshProUGUI>();
            if (lbl != null)
            {
                lbl.color = textColor;
                lbl.fontStyle = FontStyles.Bold;
                if (addTextShadow && lbl.GetComponent<Shadow>() == null)
                {
                    var sh = lbl.gameObject.AddComponent<Shadow>();
                    sh.effectColor = new Color(0.16f, 0.07f, 0.02f, 0.82f);
                    sh.effectDistance = new Vector2(1.4f, -1.4f);
                }
            }
        }

        private static Color StageKindColor(string kind)
        {
            switch (kind)
            {
                case "winter": return new Color32(29, 138, 224, 255);
                case "beach": return new Color32(14, 158, 154, 255);
                case "kevin": return new Color32(124, 74, 214, 255);
                case "tutorial": return new Color32(52, 162, 78, 255);
                case "finale": return new Color32(204, 52, 52, 255);
                default: return new Color32(220, 108, 28, 255);
            }
        }

        private GameObject _settingsModal;
        private Button _settingsHomeButton;
        private Slider _musicSlider;
        private Slider _sfxSlider;
        private TextMeshProUGUI _musicVolumeValue;
        private TextMeshProUGUI _sfxVolumeValue;
        private Image _fadeOverlay;

        public void Bind(WorldMapDirector director, Oc2AssetCatalog catalog)
        {
            if (director == null) throw new ArgumentNullException(nameof(director));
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

        private static string MapKeyboardGuide() => Oc2Loc.T("<color=#FFD96B><b>{0}</b></color> 트럭 운전  <color=#A48668>·</color>  <color=#FFD96B><b>{1}</b></color> 부스트  <color=#A48668>·</color>  <color=#FFD96B><b>{2}</b></color> 시점 전환  <color=#A48668>·</color>  <color=#7EF2A8><b>{3}</b></color> 스테이지 입장",
            GameKeys.MovementLabel(KeyLayout.Map), GameKeys.Label(KeyLayout.Map, GameAction.Dash),
            GameKeys.Label(KeyLayout.Map, GameAction.Camera), GameKeys.Label(KeyLayout.Map, GameAction.Start));

        private static string EnterStagePromptText()
            => Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad ? Oc2Loc.T("주방 입장 (A)") : Oc2Loc.T("주방 입장 ({0})", GameKeys.Label(KeyLayout.Map, GameAction.Start));

        private static string EnterMinigamePromptText()
            => Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad ? Oc2Loc.T("미니게임 시작 (A)") : Oc2Loc.T("미니게임 시작 ({0})", GameKeys.Label(KeyLayout.Map, GameAction.Start));

        private static string MinigameDifficultyLabel(Minigame.MgDifficulty difficulty)
        {
            switch (difficulty)
            {
                case Minigame.MgDifficulty.Easy: return Oc2Loc.T("하");
                case Minigame.MgDifficulty.Normal: return Oc2Loc.T("중");
                default: return Oc2Loc.T("상");
            }
        }

        /// <summary>
        /// Prompt labels follow the active input family (gamepad Phase A):
        /// keyboard wording by default, Switch letter wording while a pad
        /// is the most recent input device.
        /// </summary>
        public void RefreshPromptLabels()
        {
            bool pad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            if (_titlePrompt != null) _titlePrompt.text = pad ? Oc2Loc.T("A 버튼을 눌러 시작하세요") : TitleStartPrompt;
            if (_hintLabel != null) _hintLabel.text = pad
                ? Oc2Loc.T("<color=#FFD96B><b>스틱</b></color> 트럭 운전  <color=#A48668>·</color>  <color=#FFD96B><b>B</b></color> 부스트  <color=#A48668>·</color>  <color=#FFD96B><b>Y</b></color> 시점 전환  <color=#A48668>·</color>  <color=#7EF2A8><b>A</b></color> 스테이지 입장")
                : MapKeyboardGuide();
            if (_closeSettingsLabel != null) _closeSettingsLabel.text = pad ? Oc2Loc.T("닫기 (B)") : Oc2Loc.T("닫기 (Esc)");
            _mainMenu?.RefreshPrompt();
            _storyMenu?.RefreshPrompt();
            if (_saveSlotPrompt != null) _saveSlotPrompt.text = pad ? Oc2Loc.T("A 불러오기 · B 뒤로") : Oc2Loc.T("ENTER 불러오기 · ESC 뒤로");
            if (_enterStageButtonText != null && _stageCard != null && _stageCard.activeSelf)
            {
                _enterStageButtonText.text = _cardUnderDevelopment ? Oc2Loc.T("개발 중 (진입 불가)")
                    : _cardLocked && _director.State == WorldMapGameState.OnlineMap
                    ? Oc2Loc.T("방장이 시작") : _cardLocked ? Oc2Loc.T("잠김 (진입 불가)") : EnterStagePromptText();
            }
            if (_enterMinigameButtonText != null && _minigameCard != null && _minigameCard.activeSelf)
            {
                _enterMinigameButtonText.text = _minigameCardUnderDevelopment ? Oc2Loc.T("개발 중 (진입 불가)")
                    : _minigameCardLocked && _director.State == WorldMapGameState.OnlineMap
                    ? Oc2Loc.T("방장이 시작") : _minigameCardLocked ? Oc2Loc.T("잠김 (진입 불가)") : EnterMinigamePromptText();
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
            BuildMinigameCard();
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

            // The title is a splash only (logo + press-start prompt). The
            // menu entries that used to sit on a card here live on the main
            // menu layer now (BuildMainMenuLayer) - one screen per job.

            // Brushed-metal continue strip behind the pulsing prompt text.
            var stripImg = CreateSpriteImage("TitleContinueStrip", _titleGroup.transform, "title_continue_strip",
                new Vector2(680f, 74f), new Vector2(0.5f, 0.105f), Vector2.zero);
            if (stripImg != null)
            {
                Oc2UiFactory.SetServicePanel(stripImg);
                stripImg.preserveAspect = false;
                stripImg.rectTransform.sizeDelta = new Vector2(636f, 76f);
            }
            Transform promptParent = stripImg != null ? stripImg.transform : _titleGroup.transform;
            _titlePrompt = Oc2UiFactory.CreateText("PressAnyKeyPrompt", promptParent, _catalog,
                TitleStartPrompt, 28f, Oc2Palette.HudTextLight);
            _titlePrompt.enableAutoSizing = true;
            _titlePrompt.fontSizeMin = 19f;
            _titlePrompt.fontSizeMax = 28f;
            if (stripImg == null)
            {
                _titlePrompt.rectTransform.anchorMin = new Vector2(0.2f, 0.07f);
                _titlePrompt.rectTransform.anchorMax = new Vector2(0.8f, 0.14f);
                _titlePrompt.rectTransform.offsetMin = Vector2.zero;
                _titlePrompt.rectTransform.offsetMax = Vector2.zero;
            }

        }

        private void BuildMainMenuLayer()
        {
            _mainMenu = new Oc2FrontMenu("MainMenuOverlay", transform, _catalog, Oc2Loc.T("메인 메뉴"));
            _continueBtn = _mainMenu.AddAction("ContinueBtn", Oc2Loc.T("이어서 하기"), _director.ContinueGame);
            _storyModeButton = _mainMenu.AddAction("StoryModeBtn", Oc2Loc.T("스토리 모드"), _director.EnterStorySubmenuState);
            if (WorldMapDirector.OnlineMenuAvailable)
                _mainMenu.AddAction("OnlineModeBtn", Oc2Loc.T("온라인 2인"), _director.EnterOnlineMenuState);
            _mainMenu.AddAction("MainMenuSettingsBtn", Oc2Loc.T("설정"), () => _director.ToggleSettings(true));
            _mainMenu.AddAction("MainMenuBackBtn", Oc2Loc.T("타이틀로"), _director.EnterTitleState);
            _mainMenu.AddAction("MainMenuQuitBtn", Oc2Loc.T("게임 종료"), () => StartCoroutine(QuitAfterClickCue()), Oc2Palette.StatusDanger);
        }

        internal void HandleMainMenuInput() => _mainMenu?.HandleInput(_director.EnterTitleState);

        internal void HandleStoryMenuInput() => _storyMenu?.HandleInput(_director.EnterMainMenuState);

        /// <summary>Pins a layout-group child's preferred size.</summary>
        private static void SetLayoutSize(Button button, float width, float height)
        {
            if (button == null) return;
            var le = button.gameObject.AddComponent<LayoutElement>();
            le.preferredWidth = width;
            le.preferredHeight = height;
        }

        private void BuildStorySubmenuLayer()
        {
            _storyMenu = new Oc2FrontMenu("StorySubmenuOverlay", transform, _catalog, Oc2Loc.T("스토리 모드"));
            _submenuContinueRow = _storyMenu.AddAction("ContinueRow", Oc2Loc.T("이어서 하기"), _director.ContinueGame);
            _storyStageButton = _storyMenu.AddAction("StageSelectRow", Oc2Loc.T("스테이지 선택"), () => _director.EnterExploreState());
            _storyMenu.AddAction("ChefSelectRow", Oc2Loc.T("셰프 선택"), _director.EnterCharacterSelectState);
            _storyMenu.AddAction("LoadGameRow", Oc2Loc.T("불러오기"), _director.EnterSaveSlotState);
            _storyMenu.AddAction("QuickPlayBtn", Oc2Loc.T("1-1 바로 시작"),
                () => _director.LaunchStage("story-1-1", Oc2Loc.T("스토리 1-1 · 사시미 비스트로")));
            _storyMenu.AddAction("BackRow", Oc2Loc.T("메인 메뉴로"), _director.EnterMainMenuState);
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

            var headerPlate = Oc2UiFactory.CreatePanel("ArchiveHeader", rootRt, _catalog, Color.white,
                new Vector2(394f, 82f), new Vector2(0.5f, 0.89f), new Vector2(0.5f, 0.89f), Vector2.zero);
            Oc2UiFactory.SetServicePanel(headerPlate.GetComponent<Image>());
            headerPlate.GetComponent<Image>().raycastTarget = false;

            var heading = Oc2UiFactory.CreateText("SaveSlotTitle", _saveSlotGroup.transform, _catalog, Oc2Loc.T("세이브 슬롯"), 42f, Oc2Palette.AccentGold);
            heading.rectTransform.anchorMin = new Vector2(0.3f, 0.855f);
            heading.rectTransform.anchorMax = new Vector2(0.7f, 0.925f);
            heading.rectTransform.offsetMin = Vector2.zero;
            heading.rectTransform.offsetMax = Vector2.zero;

            CreateSaveSlotCard(0, new Vector2(-372f, 0f), true);
            CreateSaveSlotCard(1, new Vector2(0f, 0f), false);
            CreateSaveSlotCard(2, new Vector2(372f, 0f), false);

            var captionPlate = Oc2UiFactory.CreatePanel("ArchiveCaptionPlate", rootRt, _catalog, Color.white,
                new Vector2(980f, 54f), new Vector2(0.5f, 0.265f), new Vector2(0.5f, 0.265f), Vector2.zero);
            Oc2UiFactory.SetServicePanel(captionPlate.GetComponent<Image>());
            captionPlate.GetComponent<Image>().raycastTarget = false;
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

            _slotContinueBtn = Oc2UiFactory.CreateButton("SlotContinueBtn", stripRt, _catalog, Oc2Loc.T("이 세이브로 계속하기"), 23f,
                Oc2Palette.AccentGold, Oc2Palette.HudTextEspresso, new Vector2(320f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.ContinueGame());
            SetLayoutSize(_slotContinueBtn, 320f, 56f);

            SetLayoutSize(Oc2UiFactory.CreateButton("SlotBackBtn", stripRt, _catalog, Oc2Loc.T("뒤로"), 23f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(170f, 56f),
                new Vector2(0.5f, 0.5f), Vector2.zero, () => _director.EnterStorySubmenuState()), 170f, 56f);

            _saveSlotPrompt = Oc2UiFactory.CreateText("SaveSlotPrompt", _saveSlotGroup.transform, _catalog,
                Oc2Loc.T("ENTER 불러오기 · ESC 뒤로"), 20f, Oc2Palette.HudTextLight);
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

            var header = Oc2UiFactory.CreateText("SlotHeader", rt, _catalog, Oc2Loc.T("슬롯 0{0}", index + 1), 30f, Oc2Palette.HudTextLight);
            header.rectTransform.anchorMin = new Vector2(0.06f, 0.76f);
            header.rectTransform.anchorMax = new Vector2(0.94f, 0.93f);
            header.rectTransform.offsetMin = Vector2.zero;
            header.rectTransform.offsetMax = Vector2.zero;

            if (isAutosave)
            {
                var sub = Oc2UiFactory.CreateText("SlotSub", rt, _catalog, Oc2Loc.T("자동 저장"), 16f, Oc2Palette.HudTextLight);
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

                _slot1EmptyText = Oc2UiFactory.CreateText("SlotEmpty", rt, _catalog, Oc2Loc.T("비어 있음"), 26f, Oc2Palette.HudTextMuted);
                _slot1EmptyText.rectTransform.anchorMin = new Vector2(0.08f, 0.25f);
                _slot1EmptyText.rectTransform.anchorMax = new Vector2(0.92f, 0.50f);
                _slot1EmptyText.rectTransform.offsetMin = Vector2.zero;
                _slot1EmptyText.rectTransform.offsetMax = Vector2.zero;
            }
            else
            {
                var empty = Oc2UiFactory.CreateText("SlotEmpty", rt, _catalog, Oc2Loc.T("비어 있음"), 26f, Oc2Palette.HudTextMuted);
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
                    _slot1ClearedText.text = Oc2Loc.T("클리어 {0} / {1} 스테이지", _director.ClearedStageCount(), _director.TotalStageCount);
            }
            if (_slotContinueBtn != null) _slotContinueBtn.gameObject.SetActive(has);
            if (_saveSlotCaption != null)
            {
                _saveSlotCaption.text = has
                    ? (Oc2GameSession.IsLiveOpsEnabled ? Oc2Loc.T("자동 저장 · 클라우드 동기화 켜짐") : Oc2Loc.T("자동 저장 · 로컬 저장 (클라우드 꺼짐)"))
                    : Oc2Loc.T("아직 저장된 진행이 없습니다 — 모험을 시작하면 자동으로 저장됩니다");
            }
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
            Oc2UiFactory.SetServicePanel(titlePlaque.GetComponent<Image>());
            Oc2UiFactory.CreateText("ChefSelectTitle", titlePlaque, _catalog, Oc2Loc.T("셰프 선택"), 46f, Oc2Palette.AccentGold);

            var paperInk = Oc2Palette.HudTextEspresso;
            Color[] playerColors = { Oc2Palette.Chef1Blue, Oc2Palette.Chef2Coral };
            for (int p = 0; p < 2; p++)
            {
                int player = p;
                var cardSize = new Vector2(586f, 748f);
                var cardPosition = new Vector2(p == 0 ? -323f : 323f, 30f);
                var panel = Oc2UiFactory.CreatePanel($"ChefSelectPanel{player + 1}", content.transform, _catalog,
                    Oc2Palette.HudPanelWarmDark, cardSize, center, center, cardPosition);
                Oc2UiFactory.SetServicePanel(panel.GetComponent<Image>());
                var paper = Oc2UiFactory.CreatePanel("ChefCardPaper", panel, _catalog, Oc2Palette.HudParchment,
                    new Vector2(502f, 645f), center, center, Vector2.zero);
                Oc2UiFactory.SetServicePanel(paper.GetComponent<Image>(), paper: true);

                var playerTint = Color.Lerp(playerColors[p], paperInk, 0.25f);
                var badge = Oc2UiFactory.CreatePanel("PlayerBadge", panel, _catalog, playerTint,
                    new Vector2(180f, 54f), center, center, new Vector2(0f, 278f));
                Oc2UiFactory.CreateText($"ChefSelectP{player + 1}Title", badge, _catalog, Oc2Loc.T("{0}P 셰프", player + 1), 28f, Oc2Palette.HudTextLight);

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
            Oc2UiFactory.SetServicePanel(footer.GetComponent<Image>());

            var note = Oc2UiFactory.CreateText("ChefSelectNote", footer, _catalog,
                Oc2GameSession.DedicatedChefModelCount < Oc2GameSession.ChefRosterNamesKo.Length
                    ? Oc2Loc.T("클래식 셰프는 전용 모델 준비 중이라 기본 모델로 표시됩니다")
                    : string.Empty,
                21f, Oc2Palette.HudTextLight);
            PlaceChefSelectElement(note.rectTransform, new Vector2(820f, 30f), new Vector2(0f, 46f));

            Oc2UiFactory.CreateButton("ChefSelectDoneBtn", footer, _catalog, Oc2Loc.T("선택 완료 · 월드맵으로"), 30f,
                new Color32(56, 107, 58, 255), Oc2Palette.HudTextLight, new Vector2(430f, 58f),
                center, Vector2.zero, () => _director.EnterExploreState());

            var prompt = Oc2UiFactory.CreateText("ChefSelectPrompt", footer, _catalog,
                Oc2Loc.T("ENTER 확정 · ESC 취소 · 1P ←→ · 2P A/D"), 21f, Oc2Palette.HudTextLight, TextAlignmentOptions.Center, false);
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
            if (player < 0 || player >= _chefPreviewImages.Length) return;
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
                RefreshChefPreviewModel(p, Oc2GameSession.GetChefRosterIndex(p));
                if (_chefPreviewImages[p] != null) _chefPreviewImages[p].enabled = _chefPreviewModels[p] != null;
            }
        }

        public RenderTexture ShowOnlineChefPreview(int? rosterIndex)
        {
            if (_director.State != WorldMapGameState.OnlineMenu) return null;
            if (!rosterIndex.HasValue)
            {
                if (_chefPreviewCamera != null) _chefPreviewCamera.enabled = false;
                return null;
            }

            EnsureChefPreviewStage();
            RefreshChefPreviewModel(0, rosterIndex.Value);
            _chefPreviewCamera.enabled = _chefPreviewModels[0] != null;
            return _chefPreviewCamera.enabled ? _chefPreviewTexture : null;
        }

        private void RefreshChefPreviewModel(int player, int roster)
        {
            if (_chefPreviewBuiltIndex[player] == roster && _chefPreviewModels[player] != null) return;
            _chefPreviewBuiltIndex[player] = roster;
            if (_chefPreviewModels[player] != null)
            {
                _chefPreviewModels[player].SetActive(false);
                Destroy(_chefPreviewModels[player]);
            }
            _chefPreviewModels[player] = BuildChefModelInstance(_catalog, roster, _chefPreviewPivots[player]);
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

            var woodBarSprite = LoadWmHudSprite("wm_wood_topbar");
            var woodTraySprite = LoadWmHudSprite("wm_wood_tray");
            var starPlaqueSprite = LoadWmHudSprite("wm_star_plaque");
            var accentPillSprite = LoadWmHudSprite("wm_accent_pill");
            var btnSlateSprite = LoadWmHudSprite("wm_btn_slate");
            var btnPillSmSprite = LoadWmHudSprite("wm_btn_pill_sm");
            var btnBlueSprite = LoadWmHudSprite("wm_btn_blue");
            var btnCoralSprite = LoadWmHudSprite("wm_btn_coral");
            _wmTabIdleSprite = LoadWmHudSprite("wm_tab_idle");
            _wmTabActiveSprite = LoadWmHudSprite("wm_tab_active");
            _wmTabPressedSprite = LoadWmHudSprite("wm_tab_pressed");

            // Top Nav Bar: Storybook carved oak wooden plank header with 3 glossy World Tabs + utility controls
            var topBar = Oc2UiFactory.CreatePanel("TopNavBar", _exploreGroup.transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(0f, 74f), new Vector2(0.015f, 1f), new Vector2(0.985f, 1f), new Vector2(0f, -49f));
            if (woodBarSprite != null)
            {
                ApplySlicedSprite(topBar.gameObject, woodBarSprite, Color.white, stripOutline: true);
            }
            else
            {
                topBar.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;
            }

            int beachCount = 0;
            int winterCount = 0;
            var allStages = _director.Sampler.Data.stages;
            for (int s = 0; s < allStages.Length; s++)
            {
                if (allStages[s].kind == "beach") beachCount++;
                else if (allStages[s].kind == "winter") winterCount++;
            }
            int baseCount = allStages.Length - beachCount - winterCount;
            string[] tabLabels = { Oc2Loc.T("본편 월드 · {0}", baseCount), Oc2Loc.T("비치 DLC · {0}", beachCount), Oc2Loc.T("윈터 스페셜 · {0}", winterCount) };
            Color[] tabAccentDots =
            {
                new Color32(255, 214, 78, 255),
                new Color32(52, 232, 216, 255),
                new Color32(126, 218, 255, 255)
            };
            _tabButtons = new Button[3];
            for (int i = 0; i < 3; i++)
            {
                int idx = i;
                var btn = Oc2UiFactory.CreateButton($"Tab_{i}", topBar, _catalog, tabLabels[i], 20f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(262f, 50f),
                    new Vector2(0f, 0.5f), new Vector2(156f + i * 274f, 1f),
                    () => _director.SelectTab((WorldMapTabId)idx));

                var tabSprite = _wmTabIdleSprite != null ? _wmTabIdleSprite : (_catalog != null ? _catalog.GetSprite("ui_tab_default") : null);
                StyleButtonWithSprite(btn, tabSprite, Oc2Palette.HudTextLight, addTextShadow: true);
                var tabLbl = btn.GetComponentInChildren<TextMeshProUGUI>();
                if (tabLbl != null)
                {
                    tabLbl.rectTransform.offsetMin = new Vector2(20f, 2f);
                    tabLbl.rectTransform.offsetMax = new Vector2(-10f, 0f);
                }

                // Crisp colored world accent dot on the left side of each tab
                if (accentPillSprite != null)
                {
                    var dotGo = new GameObject("TabDot");
                    dotGo.transform.SetParent(btn.transform, false);
                    var dotRt = dotGo.AddComponent<RectTransform>();
                    dotRt.anchorMin = new Vector2(0f, 0.5f);
                    dotRt.anchorMax = new Vector2(0f, 0.5f);
                    dotRt.pivot = new Vector2(0.5f, 0.5f);
                    dotRt.sizeDelta = new Vector2(12f, 12f);
                    dotRt.anchoredPosition = new Vector2(24f, 1f);
                    var dotImg = dotGo.AddComponent<Image>();
                    dotImg.sprite = accentPillSprite;
                    dotImg.type = Image.Type.Simple;
                    dotImg.color = tabAccentDots[i];
                    dotImg.raycastTarget = false;
                }

                var pressedSprite = _wmTabPressedSprite != null ? _wmTabPressedSprite : (_catalog != null ? _catalog.GetSprite("ui_tab_pressed") : null);
                var disabledSprite = _catalog != null ? _catalog.GetSprite("ui_tab_disabled") : null;
                if (pressedSprite != null || disabledSprite != null)
                {
                    var stateArt = btn.gameObject.AddComponent<Oc2TabStateArt>();
                    stateArt.Init(btn, pressedSprite, disabledSprite,
                        () => (int)_director.ActiveTab == idx
                            ? (_wmTabActiveSprite != null ? _wmTabActiveSprite : _catalog?.GetSprite("ui_tab_focused"))
                            : (_wmTabIdleSprite != null ? _wmTabIdleSprite : _catalog?.GetSprite("ui_tab_default")));
                }
                _tabButtons[i] = btn;
            }

            var mapListToggle = Oc2UiFactory.CreateButton("MapQuickStagesToggle", topBar, _catalog, Oc2Loc.T("맵 펼치기"), 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(142f, 48f),
                new Vector2(1f, 0.5f), new Vector2(-384f, 1f),
                () => SetMapQuickStageListExpanded(!_mapQuickStageList.activeSelf));
            StyleButtonWithSprite(mapListToggle, btnSlateSprite, Oc2Palette.HudTextLight);
            _mapQuickStageListLabel = mapListToggle.GetComponentInChildren<TextMeshProUGUI>();

            var camBtn = Oc2UiFactory.CreateButton("CamToggleBtn", topBar, _catalog, Oc2Loc.T("{0} 전체시점", GameKeys.Label(KeyLayout.Map, GameAction.Camera)), 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.AccentGold, new Vector2(152f, 48f),
                new Vector2(1f, 0.5f), new Vector2(-224f, 1f), () => _director.ToggleOverviewCamera());
            StyleButtonWithSprite(camBtn, btnSlateSprite, Oc2Palette.AccentGold);
            _camToggleText = camBtn.GetComponentInChildren<TextMeshProUGUI>();

            var settingsBtn = Oc2UiFactory.CreateButton("SettingsBtn", topBar, _catalog, Oc2Loc.T("설정"), 18f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(104f, 48f),
                new Vector2(1f, 0.5f), new Vector2(-82f, 1f), () => _director.ToggleSettings(true));
            StyleButtonWithSprite(settingsBtn, btnSlateSprite, Oc2Palette.HudTextLight);

            // Stars Total Medallion Plaque (Top-left below bar) with real golden rank_star artwork
            var starPill = Oc2UiFactory.CreatePanel("StarsPill", _exploreGroup.transform, _catalog,
                Oc2Palette.HudPanelWarmDark, new Vector2(214f, 54f), new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(138f, -122f));
            ApplySlicedSprite(starPill.gameObject, starPlaqueSprite, Color.white, stripOutline: true);
            var starIcon = CreateSpriteImage("StarsMedalIcon", starPill, "rank_star",
                new Vector2(36f, 36f), new Vector2(0f, 0.5f), new Vector2(32f, 1f));
            if (starIcon != null) starIcon.rectTransform.localRotation = Quaternion.Euler(0f, 0f, 8f);
            _starsText = Oc2UiFactory.CreateText("StarsCount", starPill, _catalog,
                Oc2Loc.T("<color=#FFD859><b>{0}</b></color> <size=16><color=#F7E8CE>별 획득</color></size>", Oc2GameSession.TotalStars()),
                23f, Oc2Palette.AccentGold, TextAlignmentOptions.Left, false);
            _starsText.rectTransform.anchorMin = Vector2.zero;
            _starsText.rectTransform.anchorMax = Vector2.one;
            _starsText.rectTransform.offsetMin = new Vector2(58f, 1f);
            _starsText.rectTransform.offsetMax = new Vector2(-14f, 0f);
            var starsSh = _starsText.gameObject.AddComponent<Shadow>();
            starsSh.effectColor = new Color(0.14f, 0.06f, 0.02f, 0.85f);
            starsSh.effectDistance = new Vector2(1.2f, -1.2f);

            _mapQuickStageList = new GameObject("MapQuickStageList", typeof(RectTransform));
            var quickListRect = (RectTransform)_mapQuickStageList.transform;
            quickListRect.SetParent(rt, false);
            quickListRect.anchorMin = Vector2.zero;
            quickListRect.anchorMax = Vector2.one;
            quickListRect.offsetMin = Vector2.zero;
            quickListRect.offsetMax = Vector2.zero;
            SetMapQuickStageListExpanded(false);

            void AddWorldTag(Transform strip, string tagText, Color tagCol)
            {
                var tagGo = new GameObject("WorldTag", typeof(RectTransform), typeof(Image), typeof(LayoutElement));
                tagGo.transform.SetParent(strip, false);
                var le = tagGo.GetComponent<LayoutElement>();
                le.minWidth = 60f;
                le.preferredWidth = 60f;
                le.flexibleWidth = 0f;
                var img = tagGo.GetComponent<Image>();
                if (accentPillSprite != null)
                {
                    img.sprite = accentPillSprite;
                    img.type = Image.Type.Sliced;
                }
                img.color = tagCol;
                img.raycastTarget = false;
                var t = Oc2UiFactory.CreateText("TagLbl", tagGo.transform, _catalog, tagText, 14f, Color.white);
                t.fontStyle = FontStyles.Bold;
                t.raycastTarget = false;
            }

            void StyleQuickButton(Button b)
            {
                StyleButtonWithSprite(b, btnPillSmSprite, Oc2Palette.HudTextLight);
                var lbl = b.GetComponentInChildren<TextMeshProUGUI>();
                if (lbl != null)
                {
                    lbl.enableAutoSizing = true;
                    lbl.fontSizeMin = 11f;
                    lbl.fontSizeMax = 14f;
                    lbl.textWrappingMode = TextWrappingModes.NoWrap;
                    lbl.overflowMode = TextOverflowModes.Ellipsis;
                    lbl.rectTransform.offsetMin = new Vector2(8f, 2f);
                    lbl.rectTransform.offsetMax = new Vector2(-8f, 0f);
                }
            }

            RectTransform CreateQuickStrip(string name, string tagText, Color tagCol, float width, float yOffset)
            {
                var bar = Oc2UiFactory.CreatePanel(name, quickListRect, _catalog,
                    new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.94f),
                    new Vector2(width, 52f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-width * 0.5f - 28f, yOffset));
                if (woodTraySprite != null)
                    ApplySlicedSprite(bar.gameObject, woodTraySprite, Color.white, stripOutline: true);
                else
                    bar.gameObject.AddComponent<Outline>().effectColor = tagCol;

                var hlg = bar.gameObject.AddComponent<HorizontalLayoutGroup>();
                hlg.padding = new RectOffset(10, 10, 7, 9);
                hlg.spacing = 6f;
                hlg.childControlWidth = true;
                hlg.childControlHeight = true;
                AddWorldTag(bar, tagText, tagCol);
                return bar;
            }

            // Compact World 1 Stage Quick-Select Strip
            var w1Bar = CreateQuickStrip("W1QuickStrip", "W1", new Color32(58, 162, 78, 255), 900f, -122f);
            (string id, string label)[] w1Quick =
            {
                ("tutorial", Oc2Loc.T("튜토리얼")),
                ("story-1-1", Oc2Loc.T("1-1 사시미")),
                ("story-1-2", Oc2Loc.T("1-2 물가초밥")),
                ("story-1-3", Oc2Loc.T("1-3 두구역")),
                ("story-1-4", Oc2Loc.T("1-4 컨베이어")),
                ("story-1-5", Oc2Loc.T("1-5 곤돌라")),
                ("story-1-6", Oc2Loc.T("1-6 열기구"))
            };
            for (int i = 0; i < w1Quick.Length; i++)
            {
                var entry = w1Quick[i];
                var b = Oc2UiFactory.CreateButton($"W1_{entry.id}", w1Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(108f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
                StyleQuickButton(b);
            }

            // Compact World 2 Stage Quick-Select Strip
            var w2Bar = CreateQuickStrip("W2QuickStrip", "W2", new Color32(224, 126, 36, 255), 820f, -176f);
            (string id, string label)[] w2Quick =
            {
                ("story-2-1", Oc2Loc.T("2-1 뗏목")),
                ("story-2-2", Oc2Loc.T("2-2 열기구")),
                ("story-2-3", Oc2Loc.T("2-3 셔틀")),
                ("story-2-4", Oc2Loc.T("2-4 광산")),
                ("story-2-5", Oc2Loc.T("2-5 광차")),
                ("story-2-6", Oc2Loc.T("2-6 회전"))
            };
            for (int i = 0; i < w2Quick.Length; i++)
            {
                var entry = w2Quick[i];
                var b = Oc2UiFactory.CreateButton($"W2_{entry.id}", w2Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
                StyleQuickButton(b);
            }

            // Compact World 3 Stage Quick-Select Strip
            var w3Bar = CreateQuickStrip("W3QuickStrip", "W3", new Color32(26, 158, 134, 255), 820f, -230f);
            (string id, string label)[] w3Quick =
            {
                ("story-3-1", Oc2Loc.T("3-1 성 식당")),
                ("story-3-2", Oc2Loc.T("3-2 성 주방")),
                ("story-3-3", Oc2Loc.T("3-3 이동카운터")),
                ("story-3-4", Oc2Loc.T("3-4 배식해치")),
                ("story-3-5", Oc2Loc.T("3-5 이동뗏목")),
                ("story-3-6", Oc2Loc.T("3-6 해적선"))
            };
            for (int i = 0; i < w3Quick.Length; i++)
            {
                var entry = w3Quick[i];
                var b = Oc2UiFactory.CreateButton($"W3_{entry.id}", w3Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
                StyleQuickButton(b);
            }

            // Compact World 4 Stage Quick-Select Strip
            var w4Bar = CreateQuickStrip("W4QuickStrip", "W4", new Color32(168, 56, 98, 255), 820f, -284f);
            (string id, string label)[] w4Quick =
            {
                ("story-4-1", Oc2Loc.T("4-1 스시거리")),
                ("story-4-2", Oc2Loc.T("4-2 뗏목")),
                ("story-4-3", Oc2Loc.T("4-3 캠프")),
                ("story-4-4", Oc2Loc.T("4-4 늪 강")),
                ("story-4-5", Oc2Loc.T("4-5 스시집")),
                ("story-4-6", Oc2Loc.T("4-6 광산"))
            };
            for (int i = 0; i < w4Quick.Length; i++)
            {
                var entry = w4Quick[i];
                var b = Oc2UiFactory.CreateButton($"W4_{entry.id}", w4Bar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(114f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
                StyleQuickButton(b);
            }

            // Compact Winter Seasonal Quick-Select Strip
            var winterBar = CreateQuickStrip("WinterQuickStrip", Oc2Loc.T("윈터"), new Color32(29, 138, 224, 255), 1012f, -338f);
            (string id, string label)[] winterQuick =
            {
                ("xmas-01", Oc2Loc.T("W1-1 광장")),
                ("xmas-02", Oc2Loc.T("W1-2 눈다리")),
                ("xmas-03", Oc2Loc.T("W1-3 웅덩이")),
                ("xmas-04", Oc2Loc.T("W1-4 분리벽")),
                ("xmas-05", Oc2Loc.T("W1-5 돌풍")),
                ("xmas-06", Oc2Loc.T("W2-1 버튼")),
                ("xmas-08", Oc2Loc.T("W2-2 샬레")),
                ("xmas-10", Oc2Loc.T("W2-3 대포"))
            };
            for (int i = 0; i < winterQuick.Length; i++)
            {
                var entry = winterQuick[i];
                var b = Oc2UiFactory.CreateButton($"Win_{entry.id}", winterBar, _catalog, entry.label, 14f,
                    Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(108f, 36f),
                    new Vector2(0.5f, 0.5f), Vector2.zero, () => { Oc2AudioDirector.Instance.PlaySfx("ui_click_01"); _director.JumpToStage(entry.id); });
                StyleQuickButton(b);
            }

            // Bottom-left Carved Wooden Chef Roster Tray with Glossy 1P/2P Badges
            var chefCard = Oc2UiFactory.CreatePanel("ChefRosterCard", _exploreGroup.transform, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.94f),
                new Vector2(462f, 96f), new Vector2(0f, 0f), new Vector2(0f, 0f), new Vector2(256f, 64f));
            if (woodTraySprite != null)
                ApplySlicedSprite(chefCard.gameObject, woodTraySprite, Color.white, stripOutline: true);
            else
                chefCard.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.AccentGold;

            Button BuildChefRosterBtn(string name, string tag, Color tagTextColor, Sprite bgSprite, float anchorX, int playerIdx)
            {
                var btn = Oc2UiFactory.CreateButton(name, chefCard, _catalog, string.Empty, 17f,
                    playerIdx == 0 ? Oc2Palette.Chef1Blue : Oc2Palette.Chef2Coral, Oc2Palette.HudTextLight,
                    new Vector2(210f, 66f), new Vector2(anchorX, 0.5f), new Vector2(0f, 1f), () =>
                    {
                        Oc2GameSession.CycleChefRoster(playerIdx, 1);
                        Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                        RefreshChefLabels();
                    });
                StyleButtonWithSprite(btn, bgSprite, Color.white, addTextShadow: true);
                var lbl = btn.GetComponentInChildren<TextMeshProUGUI>();
                if (lbl != null)
                {
                    lbl.alignment = TextAlignmentOptions.MidlineLeft;
                    lbl.rectTransform.offsetMin = new Vector2(56f, 2f);
                    lbl.rectTransform.offsetMax = new Vector2(-12f, 0f);
                }

                // Crisp cream 1P / 2P badge pill on left of chef button
                var pillGo = new GameObject($"{tag}TagPill", typeof(RectTransform), typeof(Image));
                pillGo.transform.SetParent(btn.transform, false);
                var pillRt = (RectTransform)pillGo.transform;
                pillRt.anchorMin = new Vector2(0f, 0.5f);
                pillRt.anchorMax = new Vector2(0f, 0.5f);
                pillRt.pivot = new Vector2(0.5f, 0.5f);
                pillRt.sizeDelta = new Vector2(36f, 26f);
                pillRt.anchoredPosition = new Vector2(32f, 1f);
                var pillImg = pillGo.GetComponent<Image>();
                if (accentPillSprite != null)
                {
                    pillImg.sprite = accentPillSprite;
                    pillImg.type = Image.Type.Sliced;
                }
                pillImg.color = new Color32(255, 248, 232, 255);
                pillImg.raycastTarget = false;
                var pillTxt = Oc2UiFactory.CreateText($"{tag}TagText", pillGo.transform, _catalog, tag, 14f, tagTextColor);
                pillTxt.fontStyle = FontStyles.Bold;
                pillTxt.raycastTarget = false;
                return btn;
            }

            var p1Btn = BuildChefRosterBtn("P1ChefBtn", "1P", new Color32(18, 90, 198, 255), btnBlueSprite, 0.265f, 0);
            _p1ChefBtnText = p1Btn.GetComponentInChildren<TextMeshProUGUI>();

            var p2Btn = BuildChefRosterBtn("P2ChefBtn", "2P", new Color32(194, 38, 36, 255), btnCoralSprite, 0.735f, 1);
            _p2ChefBtnText = p2Btn.GetComponentInChildren<TextMeshProUGUI>();

            // Compact bottom-right wooden control guide bar
            var hintPill = Oc2UiFactory.CreatePanel("DriveHintPill", _exploreGroup.transform, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.90f),
                new Vector2(580f, 48f), new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(-316f, 44f));
            ApplySlicedSprite(hintPill.gameObject, woodTraySprite, Color.white, stripOutline: true);
            _hintLabel = Oc2UiFactory.CreateText("HintLabel", hintPill, _catalog,
                MapKeyboardGuide(),
                16f, new Color32(246, 234, 212, 255));
            _hintLabel.rectTransform.offsetMin = new Vector2(14f, 2f);
            _hintLabel.rectTransform.offsetMax = new Vector2(-14f, 0f);

            // Brass compass (Fubuki map UI art) nestled above the wooden hint bar
            var compassBase = CreateSpriteImage("MapCompass", _exploreGroup.transform, "map_compass_base",
                new Vector2(124f, 124f), new Vector2(1f, 0f), new Vector2(-84f, 150f));
            if (compassBase != null)
            {
                var needle = CreateSpriteImage("CompassNeedle", compassBase.transform, "map_compass_needle",
                    new Vector2(108f, 108f), new Vector2(0.5f, 0.5f), Vector2.zero);
                if (needle != null) { _compassNeedle = needle.GetComponent<RectTransform>(); _shownNeedleYaw = float.NaN; }
            }
        }

        private void BuildStageCard()
        {
            var parchmentCardSprite = LoadWmHudSprite("wm_parchment_card");
            var badgeRibbonSprite = LoadWmHudSprite("wm_badge_ribbon");
            var accentPillSprite = LoadWmHudSprite("wm_accent_pill");
            _wmBtnEmeraldSprite = LoadWmHudSprite("wm_btn_emerald");
            _wmBtnDisabledSprite = LoadWmHudSprite("wm_btn_disabled");

            _stageCard = Oc2UiFactory.CreatePanel("StageEntryCard", transform, _catalog,
                Oc2Palette.HudParchment, new Vector2(808f, 164f), new Vector2(0.50f, 0f), new Vector2(0.50f, 0f), new Vector2(0f, 114f)).gameObject;

            if (parchmentCardSprite != null)
            {
                ApplySlicedSprite(_stageCard, parchmentCardSprite, Color.white, stripOutline: true);
            }
            else
            {
                var ol = _stageCard.AddComponent<Outline>();
                ol.effectColor = Oc2Palette.AccentGold;
                ol.effectDistance = new Vector2(3f, -3f);
            }

            var photoMount = Oc2UiFactory.CreatePanel("StagePhotoMount", _stageCard.transform, null,
                Oc2Palette.Hex("#344845"), new Vector2(176f, 99f), new Vector2(0f,.5f),
                new Vector2(0f,.5f), new Vector2(121f, 0f));
            photoMount.GetComponent<Image>().raycastTarget = false;
            _kitchenPhoto = KitchenTravelCard.AddPhoto(photoMount);

            // Left vertical theme color accent bar tucked inside the stitched parchment frame
            var ribbonGo = new GameObject("StageThemeRibbon", typeof(RectTransform), typeof(Image));
            ribbonGo.transform.SetParent(_stageCard.transform, false);
            var ribbonRt = (RectTransform)ribbonGo.transform;
            ribbonRt.anchorMin = new Vector2(0f, 0.5f);
            ribbonRt.anchorMax = new Vector2(0f, 0.5f);
            ribbonRt.pivot = new Vector2(0.5f, 0.5f);
            ribbonRt.sizeDelta = new Vector2(9f, 104f);
            ribbonRt.anchoredPosition = new Vector2(31f, 2f);
            _cardThemeRibbon = ribbonGo.GetComponent<Image>();
            if (accentPillSprite != null)
            {
                _cardThemeRibbon.sprite = accentPillSprite;
                _cardThemeRibbon.type = Image.Type.Sliced;
            }
            _cardThemeRibbon.color = StageKindColor("story");
            _cardThemeRibbon.raycastTarget = false;

            _cardTitle = Oc2UiFactory.CreateText("StageTitle", _stageCard.transform, _catalog, Oc2Loc.T("튜토리얼 · 양파 왕의 성"), 25f, new Color32(54, 27, 13, 255), TextAlignmentOptions.Left, false);
            _cardTitle.fontStyle = FontStyles.Bold;
            _cardTitle.rectTransform.anchorMin = new Vector2(0f, 0.58f);
            _cardTitle.rectTransform.anchorMax = new Vector2(0.62f, 0.87f);
            _cardTitle.rectTransform.offsetMin = new Vector2(226f, 0f);
            _cardTitle.rectTransform.offsetMax = Vector2.zero;

            _cardMeta = Oc2UiFactory.CreateText("StageMeta", _stageCard.transform, _catalog, Oc2Loc.T("미도전 · 새 주방"), 18f, new Color32(124, 76, 40, 255), TextAlignmentOptions.Left, false);
            _cardMeta.rectTransform.anchorMin = new Vector2(0f, 0.40f);
            _cardMeta.rectTransform.anchorMax = new Vector2(0.59f, 0.57f);
            _cardMeta.rectTransform.offsetMin = new Vector2(226f, 0f);
            _cardMeta.rectTransform.offsetMax = Vector2.zero;

            // Subtle warm recessed parchment tray holding earned / unearned star medals
            var starRow = new GameObject("CardStars", typeof(RectTransform), typeof(Image));
            starRow.transform.SetParent(_stageCard.transform, false);
            var starRowRt = (RectTransform)starRow.transform;
            starRowRt.anchorMin = new Vector2(0f, 0f);
            starRowRt.anchorMax = new Vector2(0f, 0f);
            starRowRt.pivot = new Vector2(0f, 0f);
            starRowRt.anchoredPosition = new Vector2(224f, 22f);
            starRowRt.sizeDelta = new Vector2(164f, 40f);
            var starTrayImg = starRow.GetComponent<Image>();
            if (accentPillSprite != null)
            {
                starTrayImg.sprite = accentPillSprite;
                starTrayImg.type = Image.Type.Sliced;
            }
            starTrayImg.color = new Color32(232, 212, 174, 215);
            starTrayImg.raycastTarget = false;
            _cardStarTray = starRow;

            for (int i = 0; i < _cardStars.Length; i++)
            {
                var starGo = new GameObject($"CardStar{i}");
                starGo.transform.SetParent(starRow.transform, false);
                var starRt = starGo.AddComponent<RectTransform>();
                starRt.anchorMin = new Vector2(0f, 0.5f);
                starRt.anchorMax = new Vector2(0f, 0.5f);
                starRt.pivot = new Vector2(0f, 0.5f);
                starRt.anchoredPosition = new Vector2(10f + i * 37f, 0f);
                starRt.sizeDelta = new Vector2(33f, 33f);
                var starImg = starGo.AddComponent<Image>();
                starImg.raycastTarget = false;
                _cardStars[i] = starImg;
            }

            // Glossy 3D Emerald CTA button on bottom-right of the parchment card
            _enterStageButton = Oc2UiFactory.CreateButton("EnterStageBtn", _stageCard.transform, _catalog, Oc2Loc.T("주방 입장 ({0})", GameKeys.Label(KeyLayout.Map, GameAction.Start)), 20f,
                Oc2Palette.StatusEmerald, Color.white, new Vector2(214f, 66f),
                new Vector2(1f, 0f), new Vector2(-132f, 56f), () => _director.TryLaunchStage(_cardStageId));
            StyleButtonWithSprite(_enterStageButton, _wmBtnEmeraldSprite, Color.white, addTextShadow: true);
            _enterStageButtonText = _enterStageButton.GetComponentInChildren<TextMeshProUGUI>();

            // Vibrant solid themed stage-kind badge ribbon on top-right
            var badgeGo = new GameObject("StageKindBadge");
            badgeGo.transform.SetParent(_stageCard.transform, false);
            _cardKindBadgeImg = badgeGo.AddComponent<Image>();
            if (badgeRibbonSprite != null)
            {
                _cardKindBadgeImg.sprite = badgeRibbonSprite;
                _cardKindBadgeImg.type = Image.Type.Sliced;
            }
            else if (accentPillSprite != null)
            {
                _cardKindBadgeImg.sprite = accentPillSprite;
                _cardKindBadgeImg.type = Image.Type.Sliced;
            }
            _cardKindBadgeImg.color = StageKindColor("story");
            _cardKindBadgeImg.raycastTarget = false;
            var brt = badgeGo.GetComponent<RectTransform>();
            brt.anchorMin = new Vector2(1f, 1f);
            brt.anchorMax = new Vector2(1f, 1f);
            brt.pivot = new Vector2(1f, 1f);
            brt.anchoredPosition = new Vector2(-26f, -21f);
            brt.sizeDelta = new Vector2(166f, 34f);
            _cardKindText = Oc2UiFactory.CreateText("StageKindText", badgeGo.transform, _catalog, Oc2Loc.T("스토리"), 15f, Color.white);
            _cardKindText.fontStyle = FontStyles.Bold;
            _cardKindText.rectTransform.offsetMin = new Vector2(6f, 2f);
            _cardKindText.rectTransform.offsetMax = new Vector2(-6f, 0f);
            var kindSh = _cardKindText.gameObject.AddComponent<Shadow>();
            kindSh.effectColor = new Color(0.10f, 0.05f, 0.02f, 0.72f);
            kindSh.effectDistance = new Vector2(1f, -1f);

            _stageCard.SetActive(false);
        }

        /// <summary>
        /// Dedicated minigame satellite entry card (design 2026-12-03 §2-5):
        /// violet-accented parchment card showing game title, one-line rule,
        /// target score, difficulty, saved trophy win mark, and unified start CTA.
        /// </summary>
        private void BuildMinigameCard()
        {
            var parchmentCardSprite = LoadWmHudSprite("wm_parchment_card");
            var badgeRibbonSprite = LoadWmHudSprite("wm_badge_ribbon");
            var accentPillSprite = LoadWmHudSprite("wm_accent_pill");

            _minigameCard = Oc2UiFactory.CreatePanel("MinigameEntryCard", transform, _catalog,
                Oc2Palette.HudParchment, new Vector2(748f, 174f), new Vector2(0.50f, 0f), new Vector2(0.50f, 0f), new Vector2(-60f, 118f)).gameObject;

            if (parchmentCardSprite != null)
            {
                ApplySlicedSprite(_minigameCard, parchmentCardSprite, Color.white, stripOutline: true);
            }
            else
            {
                var ol = _minigameCard.AddComponent<Outline>();
                ol.effectColor = Oc2Palette.MinigameViolet;
                ol.effectDistance = new Vector2(3f, -3f);
            }

            // Left vertical violet theme accent bar
            var ribbonGo = new GameObject("MinigameThemeRibbon", typeof(RectTransform), typeof(Image));
            ribbonGo.transform.SetParent(_minigameCard.transform, false);
            var ribbonRt = (RectTransform)ribbonGo.transform;
            ribbonRt.anchorMin = new Vector2(0f, 0.5f);
            ribbonRt.anchorMax = new Vector2(0f, 0.5f);
            ribbonRt.pivot = new Vector2(0.5f, 0.5f);
            ribbonRt.sizeDelta = new Vector2(9f, 114f);
            ribbonRt.anchoredPosition = new Vector2(31f, 0f);
            _minigameThemeRibbon = ribbonGo.GetComponent<Image>();
            if (accentPillSprite != null)
            {
                _minigameThemeRibbon.sprite = accentPillSprite;
                _minigameThemeRibbon.type = Image.Type.Sliced;
            }
            _minigameThemeRibbon.color = Oc2Palette.MinigameViolet;
            _minigameThemeRibbon.raycastTarget = false;

            // Left recessed violet trophy medallion mount
            var mountGo = new GameObject("MinigameTrophyMount", typeof(RectTransform), typeof(Image));
            mountGo.transform.SetParent(_minigameCard.transform, false);
            var mountRt = (RectTransform)mountGo.transform;
            mountRt.anchorMin = new Vector2(0f, 0.5f);
            mountRt.anchorMax = new Vector2(0f, 0.5f);
            mountRt.pivot = new Vector2(0.5f, 0.5f);
            mountRt.sizeDelta = new Vector2(130f, 116f);
            mountRt.anchoredPosition = new Vector2(107f, 0f);
            _minigameTrophyMountImg = mountGo.GetComponent<Image>();
            if (accentPillSprite != null)
            {
                _minigameTrophyMountImg.sprite = accentPillSprite;
                _minigameTrophyMountImg.type = Image.Type.Sliced;
            }
            _minigameTrophyMountImg.color = Oc2Palette.Hex("#2F1D4A");
            _minigameTrophyMountImg.raycastTarget = false;

            var trophyIconGo = new GameObject("MinigameTrophyIcon", typeof(RectTransform), typeof(Image));
            trophyIconGo.transform.SetParent(mountGo.transform, false);
            var trophyIconRt = (RectTransform)trophyIconGo.transform;
            trophyIconRt.anchorMin = new Vector2(0.5f, 0.5f);
            trophyIconRt.anchorMax = new Vector2(0.5f, 0.5f);
            trophyIconRt.pivot = new Vector2(0.5f, 0.5f);
            trophyIconRt.sizeDelta = new Vector2(74f, 74f);
            trophyIconRt.anchoredPosition = new Vector2(0f, 13f);
            _minigameTrophyIcon = trophyIconGo.GetComponent<Image>();
            _minigameTrophyIcon.preserveAspect = true;
            _minigameTrophyIcon.raycastTarget = false;

            _minigameWinLabel = Oc2UiFactory.CreateText("MinigameWinLabel", mountGo.transform, _catalog,
                Oc2Loc.T("미도전"), 14f, Oc2Palette.HudTextMuted, TextAlignmentOptions.Center, false);
            _minigameWinLabel.fontStyle = FontStyles.Bold;
            _minigameWinLabel.enableAutoSizing = true;
            _minigameWinLabel.fontSizeMin = 10.5f;
            _minigameWinLabel.fontSizeMax = 14f;
            _minigameWinLabel.textWrappingMode = TextWrappingModes.NoWrap;
            _minigameWinLabel.rectTransform.anchorMin = new Vector2(0.04f, 0.04f);
            _minigameWinLabel.rectTransform.anchorMax = new Vector2(0.96f, 0.27f);
            _minigameWinLabel.rectTransform.offsetMin = Vector2.zero;
            _minigameWinLabel.rectTransform.offsetMax = Vector2.zero;

            // Title (game name)
            _minigameTitle = Oc2UiFactory.CreateText("MinigameTitle", _minigameCard.transform, _catalog,
                Oc2Loc.T("미니게임"), 25f, new Color32(54, 27, 13, 255), TextAlignmentOptions.Left, false);
            _minigameTitle.fontStyle = FontStyles.Bold;
            _minigameTitle.enableAutoSizing = true;
            _minigameTitle.fontSizeMin = 18f;
            _minigameTitle.fontSizeMax = 25f;
            _minigameTitle.textWrappingMode = TextWrappingModes.NoWrap;
            _minigameTitle.overflowMode = TextOverflowModes.Ellipsis;
            _minigameTitle.rectTransform.anchorMin = new Vector2(0f, 0.65f);
            _minigameTitle.rectTransform.anchorMax = new Vector2(0.68f, 0.89f);
            _minigameTitle.rectTransform.offsetMin = new Vector2(186f, 0f);
            _minigameTitle.rectTransform.offsetMax = Vector2.zero;

            // One-line rule summary (wraps neatly up to 2 lines without clipping)
            _minigameRule = Oc2UiFactory.CreateText("MinigameRule", _minigameCard.transform, _catalog,
                string.Empty, 15.5f, new Color32(94, 58, 32, 255), TextAlignmentOptions.Left, false);
            _minigameRule.enableAutoSizing = true;
            _minigameRule.fontSizeMin = 11.5f;
            _minigameRule.fontSizeMax = 15.5f;
            _minigameRule.textWrappingMode = TextWrappingModes.Normal;
            _minigameRule.overflowMode = TextOverflowModes.Ellipsis;
            _minigameRule.rectTransform.anchorMin = new Vector2(0f, 0.34f);
            _minigameRule.rectTransform.anchorMax = new Vector2(0.67f, 0.64f);
            _minigameRule.rectTransform.offsetMin = new Vector2(186f, 0f);
            _minigameRule.rectTransform.offsetMax = new Vector2(-6f, 0f);

            // Target score · difficulty · status line
            _minigameMeta = Oc2UiFactory.CreateText("MinigameMeta", _minigameCard.transform, _catalog,
                string.Empty, 15.5f, Oc2Palette.MinigameVioletDeep, TextAlignmentOptions.Left, false);
            _minigameMeta.fontStyle = FontStyles.Bold;
            _minigameMeta.enableAutoSizing = true;
            _minigameMeta.fontSizeMin = 11.5f;
            _minigameMeta.fontSizeMax = 15.5f;
            _minigameMeta.textWrappingMode = TextWrappingModes.NoWrap;
            _minigameMeta.overflowMode = TextOverflowModes.Ellipsis;
            _minigameMeta.rectTransform.anchorMin = new Vector2(0f, 0.11f);
            _minigameMeta.rectTransform.anchorMax = new Vector2(0.67f, 0.33f);
            _minigameMeta.rectTransform.offsetMin = new Vector2(186f, 0f);
            _minigameMeta.rectTransform.offsetMax = new Vector2(-6f, 0f);

            // Start CTA button (unified Enter / Space / Pad A + click)
            _enterMinigameButton = Oc2UiFactory.CreateButton("EnterMinigameBtn", _minigameCard.transform, _catalog,
                Oc2Loc.T("미니게임 시작 ({0})", GameKeys.Label(KeyLayout.Map, GameAction.Start)), 18f, Oc2Palette.StatusEmerald, Color.white, new Vector2(214f, 64f),
                new Vector2(1f, 0f), new Vector2(-130f, 54f), () => _director.TryLaunchMinigame(_minigameCardStageId));
            StyleButtonWithSprite(_enterMinigameButton, _wmBtnEmeraldSprite, Color.white, addTextShadow: true);
            _enterMinigameButtonText = _enterMinigameButton.GetComponentInChildren<TextMeshProUGUI>();
            if (_enterMinigameButtonText != null)
            {
                _enterMinigameButtonText.enableAutoSizing = true;
                _enterMinigameButtonText.fontSizeMin = 13f;
                _enterMinigameButtonText.fontSizeMax = 19f;
                _enterMinigameButtonText.textWrappingMode = TextWrappingModes.NoWrap;
                _enterMinigameButtonText.rectTransform.offsetMin = new Vector2(10f, 2f);
                _enterMinigameButtonText.rectTransform.offsetMax = new Vector2(-10f, 0f);
            }

            // Top-right violet "{label} · 미니게임" badge ribbon
            var badgeGo = new GameObject("MinigameKindBadge");
            badgeGo.transform.SetParent(_minigameCard.transform, false);
            _minigameKindBadgeImg = badgeGo.AddComponent<Image>();
            if (badgeRibbonSprite != null)
            {
                _minigameKindBadgeImg.sprite = badgeRibbonSprite;
                _minigameKindBadgeImg.type = Image.Type.Sliced;
            }
            else if (accentPillSprite != null)
            {
                _minigameKindBadgeImg.sprite = accentPillSprite;
                _minigameKindBadgeImg.type = Image.Type.Sliced;
            }
            _minigameKindBadgeImg.color = Oc2Palette.MinigameVioletDeep;
            _minigameKindBadgeImg.raycastTarget = false;
            var brt = badgeGo.GetComponent<RectTransform>();
            brt.anchorMin = new Vector2(1f, 1f);
            brt.anchorMax = new Vector2(1f, 1f);
            brt.pivot = new Vector2(1f, 1f);
            brt.anchoredPosition = new Vector2(-26f, -20f);
            brt.sizeDelta = new Vector2(204f, 34f);
            _minigameKindText = Oc2UiFactory.CreateText("MinigameKindText", badgeGo.transform, _catalog,
                Oc2Loc.T("미니게임"), 15f, Color.white);
            _minigameKindText.fontStyle = FontStyles.Bold;
            _minigameKindText.enableAutoSizing = true;
            _minigameKindText.fontSizeMin = 11.5f;
            _minigameKindText.fontSizeMax = 15f;
            _minigameKindText.textWrappingMode = TextWrappingModes.NoWrap;
            _minigameKindText.rectTransform.offsetMin = new Vector2(8f, 2f);
            _minigameKindText.rectTransform.offsetMax = new Vector2(-8f, 0f);
            var kindSh = _minigameKindText.gameObject.AddComponent<Shadow>();
            kindSh.effectColor = new Color(0.10f, 0.05f, 0.02f, 0.72f);
            kindSh.effectDistance = new Vector2(1f, -1f);

            _minigameCard.SetActive(false);
        }

        private void SetMapQuickStageListExpanded(bool expanded)
        {
            _mapQuickStageList.SetActive(expanded);
            _mapQuickStageListLabel.text = expanded ? Oc2Loc.T("맵 접기") : Oc2Loc.T("맵 펼치기");
        }

        private void BuildSettingsModal()
        {
            _settingsModal = Oc2UiFactory.CreatePanel("SettingsOverlay", transform, _catalog,
                new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 0.72f),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero).gameObject;

            bool supportsFullscreen = Oc2FullscreenButton.IsSupported;
            var card = Oc2UiFactory.CreatePanel("SettingsCard", _settingsModal.transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(826f, 502f),
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            Oc2UiFactory.SetServicePanel(card.GetComponent<Image>());

            var title = Oc2UiFactory.CreateText("SettingsTitle", card, _catalog, Oc2Loc.T("오디오 · 게임 설정"), 30f, Oc2Palette.AccentGold);
            title.rectTransform.anchorMin = new Vector2(0f, 0.80f);
            title.rectTransform.anchorMax = new Vector2(1f, 0.95f);
            title.rectTransform.offsetMin = Vector2.zero;
            title.rectTransform.offsetMax = Vector2.zero;

            ServiceSettingsStyle.Header(card, title);

            var langLbl = Oc2UiFactory.CreateText("LanguageLbl", card, _catalog, Oc2Loc.T("언어"), 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            langLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.665f);
            langLbl.rectTransform.anchorMax = new Vector2(0.45f, 0.745f);
            langLbl.rectTransform.offsetMin = Vector2.zero;
            langLbl.rectTransform.offsetMax = Vector2.zero;

            var langBtn = Oc2UiFactory.CreateButton("LanguageBtn", card, _catalog,
                LanguageDisplayName(Oc2GameSession.Language), 20f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(200f, 46f),
                new Vector2(1f, 0.705f), new Vector2(-146f, 0f), OnLanguageToggleClicked);
            ConfigureSettingsAction(langBtn, new Vector2(200f, 46f));
            KeyboardSettingsView.Attach(card, _catalog, ControlPage.Map, new Vector2(.5f, .705f), Vector2.zero,
                new Vector2(182f, 46f), () => { RefreshPromptLabels(); RefreshState(); });

            var mLbl = Oc2UiFactory.CreateText("MusicLbl", card, _catalog, Oc2Loc.T("배경 음악"), 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            mLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.51f);
            mLbl.rectTransform.anchorMax = new Vector2(0.92f, 0.59f);
            mLbl.rectTransform.offsetMin = Vector2.zero;
            mLbl.rectTransform.offsetMax = Vector2.zero;

            var mSlider = Oc2UiFactory.CreateSlider("MusicSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.MusicVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(v, Oc2AudioDirector.Instance.SfxVol);
                    ServiceSettingsStyle.SetVolume(_musicVolumeValue, v);
                });
            mSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(28f, 15f);
            _musicSlider = mSlider;
            _musicVolumeValue = ServiceSettingsStyle.VolumeLabel(card, _catalog, .53f);
            ServiceSettingsStyle.SetVolume(_musicVolumeValue, Oc2AudioDirector.Instance.MusicVol);

            var sLbl = Oc2UiFactory.CreateText("SfxLbl", card, _catalog, Oc2Loc.T("효과음"), 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            sLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.335f);
            sLbl.rectTransform.anchorMax = new Vector2(0.92f, 0.415f);
            sLbl.rectTransform.offsetMin = Vector2.zero;
            sLbl.rectTransform.offsetMax = Vector2.zero;

            var sSlider = Oc2UiFactory.CreateSlider("SfxSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.SfxVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(Oc2AudioDirector.Instance.MusicVol, v);
                    ServiceSettingsStyle.SetVolume(_sfxVolumeValue, v);
                });
            sSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(28f, -74f);
            _sfxSlider = sSlider;
            _sfxVolumeValue = ServiceSettingsStyle.VolumeLabel(card, _catalog, .353f);
            ServiceSettingsStyle.SetVolume(_sfxVolumeValue, Oc2AudioDirector.Instance.SfxVol);

            var lowLbl = Oc2UiFactory.CreateText("LowSpecLbl", card, _catalog, Oc2Loc.T("저사양 모드"), 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            lowLbl.rectTransform.anchorMin = new Vector2(0.08f, 0.21f);
            lowLbl.rectTransform.anchorMax = new Vector2(0.26f, 0.29f);
            lowLbl.rectTransform.offsetMin = Vector2.zero;
            lowLbl.rectTransform.offsetMax = Vector2.zero;

            // One row, two toggles (2026-12-16): low-spec graphics on the
            // left, screen shake + pad rumble on the right.
            var toggleSize = new Vector2(150f, 46f);
            var lowBtn = Oc2UiFactory.CreateButton("LowSpecBtn", card, _catalog,
                LowSpecDisplayName(Oc2GameSession.LowSpecMode), 20f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, toggleSize,
                new Vector2(0f, 0.25f), new Vector2(297f, 0f), OnLowSpecToggleClicked);
            ConfigureSettingsAction(lowBtn, toggleSize);
            _lowSpecBtnText = lowBtn.GetComponentInChildren<TextMeshProUGUI>();

            var shakeLbl = Oc2UiFactory.CreateText("ScreenShakeLbl", card, _catalog, Oc2Loc.T("흔들림·진동"), 20f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            shakeLbl.rectTransform.anchorMin = new Vector2(0.49f, 0.21f);
            shakeLbl.rectTransform.anchorMax = new Vector2(0.75f, 0.29f);
            shakeLbl.rectTransform.offsetMin = Vector2.zero;
            shakeLbl.rectTransform.offsetMax = Vector2.zero;

            var shakeBtn = Oc2UiFactory.CreateButton("ScreenShakeBtn", card, _catalog,
                LowSpecDisplayName(Oc2GameSession.ScreenShakeEnabled), 20f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, toggleSize,
                new Vector2(1f, 0.25f), new Vector2(-121f, 0f), OnScreenShakeToggleClicked);
            ConfigureSettingsAction(shakeBtn, toggleSize);
            _screenShakeBtnText = shakeBtn.GetComponentInChildren<TextMeshProUGUI>();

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
            var closeSettingsBtn = Oc2UiFactory.CreateButton("CloseSettingsBtn", actionRow, _catalog, Oc2Loc.T("닫기 (Esc)"), 22f,
                Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, () => _director.ToggleSettings(false));
            _closeSettingsLabel = closeSettingsBtn.GetComponentInChildren<TextMeshProUGUI>();
            ConfigureSettingsAction(closeSettingsBtn, actionSize);

            _settingsHomeButton = Oc2UiFactory.CreateButton("SettingsHomeBtn", actionRow, _catalog, Oc2Loc.T("메인 메뉴"), 22f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, _director.EnterMainMenuState);
            ConfigureSettingsAction(_settingsHomeButton, actionSize);

            if (supportsFullscreen)
            {
                var fullscreenBtn = Oc2FullscreenButton.Create(actionRow, _catalog, actionSize, center, 20f);
                ConfigureSettingsAction(fullscreenBtn, actionSize);
            }

            var quitSettingsBtn = Oc2UiFactory.CreateButton("QuitSettingsBtn", actionRow, _catalog, Oc2Loc.T("게임 종료"), 22f,
                Oc2Palette.StatusDanger, Oc2Palette.HudTextLight, actionSize,
                center, Vector2.zero, Oc2UiFactory.QuitGame);
            ConfigureSettingsAction(quitSettingsBtn, actionSize, danger: true);

            _settingsModal.SetActive(false);
        }

        /// <summary>Language names are shown in their own script, never localized.</summary>
        private static string LanguageDisplayName(Oc2Language language)
        {
            return language == Oc2Language.Japanese ? "日本語" : "한국어";
        }

        private void OnLanguageToggleClicked()
        {
            Oc2GameSession.Language = Oc2GameSession.Language == Oc2Language.Japanese
                ? Oc2Language.Korean
                : Oc2Language.Japanese;
            // Screen text is baked through Oc2Loc when each screen is built,
            // so the reliable way to apply a language change is to rebuild
            // the current scene; the session restores the player's place.
            SceneManager.LoadScene(SceneManager.GetActiveScene().name);
        }

        private static string LowSpecDisplayName(bool on)
        {
            return Oc2Loc.T(on ? "켜짐" : "꺼짐");
        }

        private void OnLowSpecToggleClicked()
        {
            // Applies immediately through Oc2GameSession.LowSpecMode ->
            // Oc2QualityMode.Apply; no scene reload needed, the pipeline
            // values and camera post flags change in place.
            Oc2GameSession.LowSpecMode = !Oc2GameSession.LowSpecMode;
            if (_lowSpecBtnText != null) _lowSpecBtnText.text = LowSpecDisplayName(Oc2GameSession.LowSpecMode);
        }

        private void OnScreenShakeToggleClicked()
        {
            Oc2GameSession.ScreenShakeEnabled = !Oc2GameSession.ScreenShakeEnabled;
            if (_screenShakeBtnText != null) _screenShakeBtnText.text = LowSpecDisplayName(Oc2GameSession.ScreenShakeEnabled);
            // A short buzz confirms it is on (pads only; nothing when off).
            Oc2Haptics.Pulse(0.2f, 0.3f, 0.12f);
        }

        private void ConfigureSettingsAction(Button button, Vector2 size, bool danger = false)
        {
            SetLayoutSize(button, size.x, size.y);
            ServiceSettingsStyle.Action(button, danger ? Oc2Palette.Hex("#9C4D42") : Color.white, darkText: !danger);
        }

        private void RefreshChefLabels()
        {
            if (_p1ChefBtnText != null) _p1ChefBtnText.text = $"{Oc2GameSession.GetChefRosterLabel(0)}  ▶";
            if (_p2ChefBtnText != null) _p2ChefBtnText.text = $"{Oc2GameSession.GetChefRosterLabel(1)}  ▶";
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
            bool hasSave = (isMainMenu || isStorySubmenu) && Oc2GameSession.HasAnyStageRecord();
            if (_continueBtn != null) _continueBtn.gameObject.SetActive(hasSave && isMainMenu);
            if (_submenuContinueRow != null) _submenuContinueRow.gameObject.SetActive(hasSave && isStorySubmenu);
            _mainMenu?.SetVisible(isMainMenu, hasSave ? _continueBtn : _storyModeButton);
            _storyMenu?.SetVisible(isStorySubmenu, hasSave ? _submenuContinueRow : _storyStageButton);
            _mainMenu?.RefreshFocus();
            _storyMenu?.RefreshFocus();
            if (_saveSlotGroup != null) _saveSlotGroup.SetActive(isSaveSlot);
            if (isSaveSlot) RefreshSaveSlotDisplay();
            if (_chefSelectGroup != null) _chefSelectGroup.SetActive(isChefSelect);
            if (_exploreGroup != null) _exploreGroup.SetActive(exploreVisible);
            if (!exploreVisible && _mapQuickStageList != null && _mapQuickStageList.activeSelf)
                SetMapQuickStageListExpanded(false);
            if (isSettings && _settingsHomeButton != null)
                _settingsHomeButton.gameObject.SetActive(_director.SettingsReturnState == WorldMapGameState.Explore);
            if (_settingsModal != null) _settingsModal.SetActive(isSettings);
            if (_lowSpecBtnText != null) _lowSpecBtnText.text = LowSpecDisplayName(Oc2GameSession.LowSpecMode);
            if (_screenShakeBtnText != null) _screenShakeBtnText.text = LowSpecDisplayName(Oc2GameSession.ScreenShakeEnabled);
            if (_musicSlider != null) ServiceSettingsStyle.SetVolume(_musicVolumeValue, _musicSlider.value);
            if (_sfxSlider != null) ServiceSettingsStyle.SetVolume(_sfxVolumeValue, _sfxSlider.value);
            if (_chefPreviewCamera != null) _chefPreviewCamera.enabled = isChefSelect;
            if (isChefSelect) RefreshChefSelectDisplay();

            if (_tabButtons != null)
            {
                for (int i = 0; i < _tabButtons.Length; i++)
                {
                    var img = _tabButtons[i].GetComponent<Image>();
                    bool active = (int)_director.ActiveTab == i;
                    var focused = _wmTabActiveSprite != null ? _wmTabActiveSprite : (_catalog != null ? _catalog.GetSprite("ui_tab_focused") : null);
                    var normal = _wmTabIdleSprite != null ? _wmTabIdleSprite : (_catalog != null ? _catalog.GetSprite("ui_tab_default") : null);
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
                    var lbl = _tabButtons[i].GetComponentInChildren<TextMeshProUGUI>();
                    if (lbl != null)
                    {
                        lbl.color = active ? Color.white : new Color32(236, 222, 198, 255);
                    }
                }
            }
            if (_camToggleText != null) _camToggleText.text = _director.IsOverviewCamera ? Oc2Loc.T("{0} 추적시점", GameKeys.Label(KeyLayout.Map, GameAction.Camera)) : Oc2Loc.T("{0} 전체시점", GameKeys.Label(KeyLayout.Map, GameAction.Camera));
            if (_starsText != null)
            {
                _starsText.text = Oc2Loc.T("<color=#FFD859><b>{0}</b></color> <size=16><color=#F7E8CE>별 획득</color></size>", Oc2GameSession.TotalStars());
            }
            RefreshChefLabels();
            RefreshStageCard(_director.NearestBeacon);
        }

        private static string KindLabel(string kind)
        {
            switch (kind)
            {
                case "tutorial": return Oc2Loc.T("튜토리얼");
                case "kevin": return Oc2Loc.T("케빈 챌린지");
                case "beach": return Oc2Loc.T("비치 DLC");
                case "winter": return Oc2Loc.T("윈터 스페셜");
                case "finale": return Oc2Loc.T("피날레");
                default: return Oc2Loc.T("스토리");
            }
        }

        public void RefreshStageCard(WorldMapStageBeacon beacon)
        {
            if (_stageCard == null) return;
            bool online = _director != null && _director.State == WorldMapGameState.OnlineMap;
            bool inMap = _director != null && (online || _director.State == WorldMapGameState.Explore);
            bool showMinigame = inMap && beacon != null && beacon.IsMinigame;
            bool showCooking = inMap && beacon != null && !beacon.IsMinigame;

            if (_minigameCard != null) _minigameCard.SetActive(showMinigame);
            _stageCard.SetActive(showCooking);

            string photoStage = showCooking ? beacon.StageId : null;
            if (_photoStage != photoStage)
            {
                _photoStage = photoStage;
                _kitchenPhoto.texture = KitchenTravelCard.Photo(photoStage);
                _kitchenPhoto.transform.parent.gameObject.SetActive(_kitchenPhoto.texture != null);
            }

            if (showMinigame)
            {
                RefreshMinigameCard(beacon, online);
                return;
            }
            if (!showCooking) return;

            _cardStageId = beacon.StageId;
            _cardUnderDevelopment = beacon.IsUnderDevelopment;
            // Online: only the host starts, and the host's own unlock state
            // applies (the beacon locks come from the local save).
            bool lockedHere = beacon.IsLocked && (!online || _director.CanLaunchOnlineStage);
            _cardLocked = (online ? !_director.CanLaunchOnlineStage || lockedHere : beacon.IsLocked) || _cardUnderDevelopment;
            if (_cardTitle != null) _cardTitle.text = $"{beacon.WorldTitle} · {beacon.Label}";
            Color themeCol = StageKindColor(beacon.StageKind);
            if (_cardKindText != null) _cardKindText.text = KindLabel(beacon.StageKind);
            if (_cardKindBadgeImg != null) _cardKindBadgeImg.color = themeCol;
            if (_cardThemeRibbon != null) _cardThemeRibbon.color = themeCol;

            int starSlots = 0;
            if (beacon.IsUnderDevelopment)
            {
                if (_cardMeta != null) _cardMeta.text = Oc2Loc.T("개발 중 · 아직 플레이할 수 없습니다");
                SetCardStars(0, 0);
            }
            else if (online && !lockedHere)
            {
                if (_cardMeta != null) _cardMeta.text = Oc2Loc.T("온라인 2인 협동 주방");
                SetCardStars(0, 0);
            }
            else if (beacon.IsLocked)
            {
                if (_cardMeta != null) _cardMeta.text = LockedStageText(beacon.StageId);
                SetCardStars(0, 0);
            }
            else
            {
                if (_cardMeta != null) _cardMeta.text = beacon.BestScore > 0 ? Oc2Loc.T("최고 기록 {0:N0}점", beacon.BestScore) : Oc2Loc.T("미도전 · 새 주방");
                starSlots = StarSlotCount(beacon.StageId);
                SetCardStars(beacon.BestStars, starSlots);
            }
            if (_cardStarTray != null)
            {
                _cardStarTray.SetActive(starSlots > 0);
                var trayRt = (RectTransform)_cardStarTray.transform;
                trayRt.sizeDelta = new Vector2(starSlots >= 4 ? 166f : 130f, 40f);
            }
            if (_enterStageButton != null)
            {
                _enterStageButton.interactable = !_cardLocked;
                var btnImg = _enterStageButton.GetComponent<Image>();
                var targetBtnSprite = _cardLocked ? _wmBtnDisabledSprite : _wmBtnEmeraldSprite;
                if (btnImg != null && targetBtnSprite != null)
                {
                    btnImg.sprite = targetBtnSprite;
                    btnImg.type = Image.Type.Sliced;
                    btnImg.color = Color.white;
                }
            }
            if (_enterStageButtonText != null)
                _enterStageButtonText.text = _cardUnderDevelopment ? Oc2Loc.T("개발 중 (진입 불가)")
                    : online && !_director.CanLaunchOnlineStage ? Oc2Loc.T("방장이 시작")
                    : _cardLocked ? Oc2Loc.T("잠김 (진입 불가)") : EnterStagePromptText();
            StartCoroutine(Oc2Ease.PopTransform(_stageCard.transform, Vector3.one, 1.05f, 0.16f, true));
        }

        private void RefreshMinigameCard(WorldMapStageBeacon beacon, bool online)
        {
            if (_minigameCard == null || beacon == null) return;
            var spec = beacon.MinigameSpec ?? Minigame.MinigameCatalog.Resolve(beacon.StageId);
            if (spec == null)
            {
                _minigameCard.SetActive(false);
                return;
            }

            _minigameCardStageId = beacon.StageId;
            _minigameCardUnderDevelopment = beacon.IsUnderDevelopment;
            // Online: the host's unlock state applies, as for cooking stages.
            bool lockedHere = beacon.IsLocked && (!online || _director.CanLaunchOnlineMinigame);
            _minigameCardLocked = (online ? !_director.CanLaunchOnlineMinigame || lockedHere : beacon.IsLocked) || _minigameCardUnderDevelopment;
            bool visualLocked = beacon.IsUnderDevelopment || lockedHere;
            bool hasWin = !visualLocked && (beacon.HasMinigameWin || Oc2GameSession.HasWonMinigame(beacon.StageId));

            Color accent = visualLocked ? Oc2Palette.CounterTopSlate : Oc2Palette.MinigameViolet;
            Color badgeCol = visualLocked ? Oc2Palette.CounterTopSlate : Oc2Palette.MinigameVioletDeep;
            if (_minigameThemeRibbon != null) _minigameThemeRibbon.color = accent;
            if (_minigameKindBadgeImg != null) _minigameKindBadgeImg.color = badgeCol;
            string themeName = !string.IsNullOrEmpty(beacon.MinigameThemeLabel) ? Oc2Loc.T(beacon.MinigameThemeLabel) : beacon.Label;
            if (_minigameKindText != null) _minigameKindText.text = Oc2Loc.T("{0} · 미니게임", themeName);
            if (_minigameTrophyMountImg != null)
                _minigameTrophyMountImg.color = visualLocked ? Oc2Palette.Hex("#363D49") : Oc2Palette.Hex("#2F1D4A");

            if (_minigameTitle != null) _minigameTitle.text = spec.TitleKo;
            if (_minigameRule != null) _minigameRule.text = Minigame.MinigameHudView.FormatButtons(Minigame.MinigameCatalog.RuleLineKo(spec.family));

            if (_minigameMeta != null)
            {
                if (beacon.IsUnderDevelopment)
                {
                    _minigameMeta.text = Oc2Loc.T("개발 중 · 아직 플레이할 수 없습니다");
                    _minigameMeta.color = Oc2Palette.CounterTopSlate;
                }
                else if (lockedHere)
                {
                    _minigameMeta.text = LockedStageText(beacon.StageId);
                    _minigameMeta.color = Oc2Palette.CounterTopSlate;
                }
                else
                {
                    string targetPart = Oc2Loc.T("목표 {0}점", spec.targetScore);
                    string diffPart = Oc2Loc.T("난이도 {0}", MinigameDifficultyLabel(spec.difficulty));
                    string tail = online
                        ? Oc2Loc.T("온라인 1대1 미니게임")
                        : (hasWin ? Oc2Loc.T("승리 기록 있음") : null);
                    _minigameMeta.text = string.IsNullOrEmpty(tail)
                        ? $"{targetPart}  ·  {diffPart}"
                        : $"{targetPart}  ·  {diffPart}  ·  {tail}";
                    _minigameMeta.color = Oc2Palette.MinigameVioletDeep;
                }
            }

            if (_minigameTrophyIcon != null)
            {
                var wonSprite = _catalog != null ? _catalog.GetSprite("minigame_trophy_won") : Resources.Load<Sprite>("Sprites/minigame_trophy_won");
                var unearnedSprite = _catalog != null ? _catalog.GetSprite("minigame_trophy_unearned") : Resources.Load<Sprite>("Sprites/minigame_trophy_unearned");
                var sprite = hasWin && wonSprite != null ? wonSprite : (unearnedSprite != null ? unearnedSprite : wonSprite);
                _minigameTrophyIcon.sprite = sprite;
                _minigameTrophyIcon.enabled = sprite != null;
                _minigameTrophyIcon.color = visualLocked ? new Color(0.70f, 0.72f, 0.78f, 0.65f) : Color.white;
            }
            if (_minigameWinLabel != null)
            {
                if (beacon.IsUnderDevelopment)
                {
                    _minigameWinLabel.text = Oc2Loc.T("개발 중");
                    _minigameWinLabel.color = Oc2Palette.HudTextMuted;
                }
                else if (lockedHere)
                {
                    _minigameWinLabel.text = Oc2Loc.T("잠김");
                    _minigameWinLabel.color = Oc2Palette.HudTextMuted;
                }
                else if (hasWin)
                {
                    _minigameWinLabel.text = Oc2Loc.T("트로피 획득");
                    _minigameWinLabel.color = Oc2Palette.AccentGold;
                }
                else
                {
                    _minigameWinLabel.text = Oc2Loc.T("미도전");
                    _minigameWinLabel.color = Oc2Palette.HudTextMuted;
                }
            }

            if (_enterMinigameButton != null)
            {
                _enterMinigameButton.interactable = !_minigameCardLocked;
                var btnImg = _enterMinigameButton.GetComponent<Image>();
                var targetBtnSprite = _minigameCardLocked ? _wmBtnDisabledSprite : _wmBtnEmeraldSprite;
                if (btnImg != null && targetBtnSprite != null)
                {
                    btnImg.sprite = targetBtnSprite;
                    btnImg.type = Image.Type.Sliced;
                    btnImg.color = Color.white;
                }
            }
            if (_enterMinigameButtonText != null)
            {
                _enterMinigameButtonText.text = _minigameCardUnderDevelopment ? Oc2Loc.T("개발 중 (진입 불가)")
                    : online && !_director.CanLaunchOnlineMinigame ? Oc2Loc.T("방장이 시작")
                    : _minigameCardLocked ? Oc2Loc.T("잠김 (진입 불가)") : EnterMinigamePromptText();
            }

            StartCoroutine(Oc2Ease.PopTransform(_minigameCard.transform, Vector3.one, 1.05f, 0.16f, true));
        }

        private void SetCardStars(int earned, int slots)
        {
            if (_cardStars == null) return;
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

        /// <summary>Why a stage is locked (Oc2Progression), for the stage and minigame cards.</summary>
        private static string LockedStageText(string stageId)
        {
            var stageLock = Oc2GameSession.GetStageLock(stageId, null);
            return stageLock.Locked
                ? Oc2Progression.LockReasonText(stageLock, Oc2GameSession.TotalStars())
                : Oc2Loc.T("잠김 · 이전 스테이지를 클리어하면 열립니다");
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
                _titlePromptGroup.alpha = 0.86f + 0.14f * Mathf.Sin(Time.unscaledTime * 3.0f);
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
