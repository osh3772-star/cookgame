using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Screen overlay Kitchen HUD aligned with hires UI/HUD references:
    /// Animated Order Tickets with Ingredient + Cook-Method Step sub-badges,
    /// Score / Tip ×1..×4 / Star Gauge / Match Countdown, Control Bar with active FK Chef name,
    /// Pause Modal (P1/P2 FK Chef live swap, partner-AI toggle, volume sliders), and 3-Star Receipt Result Modal.
    /// </summary>
    public sealed class KitchenHudView : MonoBehaviour
    {
        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;

        private RectTransform _ordersRow;
        private RectTransform _scoreCluster;
        private float _orderWidth;
        private bool _scoreDocked;
        private Vector2 BannerRest => new Vector2(_scoreDocked ? 300f : 0f, 111f);
        private readonly List<GameObject> _orderCards = new List<GameObject>();
        private readonly Dictionary<int, GameObject> _cardsByTicket = new Dictionary<int, GameObject>();
        private int _lastOrderHash = -1;

        private TextMeshProUGUI _stageTitleText;
        private TextMeshProUGUI _scoreText;
        private TextMeshProUGUI _tipText;
        private TextMeshProUGUI _timerText;
        private Image _starGaugeFill;
        private TextMeshProUGUI _starThresholdsText;
        private TextMeshProUGUI _activeChefText;

        private GameObject _bannerCard;
        private TextMeshProUGUI _bannerText;
        private Image _bannerBg;
        private Coroutine _bannerCo;

        private GameObject _pauseModal;
        private readonly Image[] _musicVolumePips = new Image[10];
        private readonly Image[] _sfxVolumePips = new Image[10];
        private TextMeshProUGUI _aiToggleLabel;
        private GameObject _aiCheckmark;
        private TextMeshProUGUI _schemeToggleLabel;
        private TextMeshProUGUI _p1SwapLabel;
        private TextMeshProUGUI _p2SwapLabel;
        private TextMeshProUGUI _pauseBtnLabel;
        private TextMeshProUGUI _resumeBtnLabel;
        private bool _padPromptsSubscribed;

        private GameObject _resultModal;
        private TextMeshProUGUI _resultCourse;
        private TextMeshProUGUI _resultHeadline;
        private TextMeshProUGUI _resultStars;
        private TextMeshProUGUI _resultDetails;
        private TextMeshProUGUI _receiptScore;
        private TextMeshProUGUI _receiptTargets;
        private readonly TextMeshProUGUI[] _receiptValues = new TextMeshProUGUI[3];
        private GameObject _resultStarRow;
        private readonly Image[] _resultStarIcons = new Image[4];
        private Coroutine _resultRevealCo;
        private readonly Image[] _awardRays = new Image[4];
        private string _resultRevealKey;

        private Image _fadeOverlay;
        private float _displayedScore;

        public void Bind(KitchenMatchDirector director, Oc2AssetCatalog catalog)
        {
            _director = director;
            _catalog = catalog;
            _lastOrderHash = -1;
            _displayedScore = 0f;
            BuildUi();
            RefreshState();
            RefreshHudNow();
            RefreshPromptLabels();
            if (!_padPromptsSubscribed)
            {
                Oc2PadInput.AssignmentsChanged += RefreshPromptLabels;
                _padPromptsSubscribed = true;
            }
            StartCoroutine(FadeInRoutine());
        }

        private void OnDestroy()
        {
            if (_padPromptsSubscribed)
            {
                Oc2PadInput.AssignmentsChanged -= RefreshPromptLabels;
                _padPromptsSubscribed = false;
            }
        }

        /// <summary>
        /// Static prompt labels follow the active input family (gamepad
        /// Phase A): keyboard wording by default, Switch letter wording
        /// (A/B/Y/X/+) while a pad is the most recent input device. The
        /// per-frame control guide in Update branches at its set site.
        /// </summary>
        public void RefreshPromptLabels()
        {
            bool pad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            if (_pauseBtnLabel != null) _pauseBtnLabel.text = pad ? Oc2Loc.T("메뉴 (+)") : Oc2Loc.T("메뉴 (Esc)");
            if (_resumeBtnLabel != null) _resumeBtnLabel.text = pad ? Oc2Loc.T("계속하기 (+)") : Oc2Loc.T("계속하기 (Esc)");
        }

        private static string PadGuideSegment(int slot)
        {
            if (Oc2PadInput.PadForPlayer(slot) != null)
            {
                return Oc2Loc.T("{0}P 스틱 이동 · A 집기 · Y 썰기 · B 대시", slot + 1);
            }
            // Keyboard guides follow the player's scheme setting: slot 0 is
            // the primary (focused) player, slot 1 the secondary set.
            return slot == 0
                ? $"1P {Oc2GameSession.KeyboardSchemeGuide(Oc2GameSession.PrimaryKeyboardScheme)}"
                : $"2P {Oc2GameSession.KeyboardSchemeGuide(Oc2GameSession.SecondaryKeyboardScheme)}";
        }

        private void BuildUi()
        {
            for (int i = transform.childCount - 1; i >= 0; i--) DestroyImmediate(transform.GetChild(i).gameObject);
            _orderWidth = 0f;
            _orderCards.Clear();
            _cardsByTicket.Clear();
            _ticketFillCache.Clear();
            _exitingCards.Clear();

            Oc2UiFactory.EnsureOverlayCanvas(gameObject, 25);

            // Top-Left Order Tickets Row
            var ordersGo = new GameObject("OrdersRow");
            ordersGo.transform.SetParent(transform, false);
            _ordersRow = ordersGo.AddComponent<RectTransform>();
            _ordersRow.anchorMin = new Vector2(0f, 1f);
            _ordersRow.anchorMax = new Vector2(0f, 1f);
            _ordersRow.pivot = new Vector2(0f, 1f);
            _ordersRow.anchoredPosition = new Vector2(26f, -20f);
            _ordersRow.sizeDelta = new Vector2(920f, 216f);

            var hlg = ordersGo.AddComponent<HorizontalLayoutGroup>();
            hlg.spacing = 12f;
            hlg.childForceExpandWidth = false;
            hlg.childForceExpandHeight = false;
            hlg.childControlWidth = false;
            hlg.childControlHeight = false;
            hlg.childAlignment = TextAnchor.UpperLeft;

            // Top-Right HUD Cluster
            var rightCluster = Oc2UiFactory.CreatePanel("TopRightCluster", transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(610f, 137f), new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-330f, -87f));
            Oc2UiFactory.SetServicePanel(rightCluster.GetComponent<Image>());
            _scoreCluster = rightCluster;

            _stageTitleText = PanelText("StageTitle", rightCluster, _director.Course.titleKo, 24f, Oc2Palette.HudParchment,
                new Vector2(.045f,.625f), new Vector2(.645f,.94f));
            _scoreText = PanelText("ScoreVal", rightCluster, Oc2Loc.T("0점"), 40f, Color.white,
                new Vector2(.045f,.20f), new Vector2(.32f,.66f));
            _tipText = PanelText("TipVal", rightCluster, Oc2Loc.T("팁 ×1"), 23f, Oc2Palette.AccentGold,
                new Vector2(.34f,.31f), new Vector2(.625f,.59f), TextAlignmentOptions.MidlineRight);
            _starThresholdsText = PanelText("StarTarget", rightCluster,
                Oc2Loc.T("목표 3★ {0}점", _director.Course.GetStarThresholds(_director.CurrentPlayerCount).star3), 18f, Oc2Palette.HudParchment,
                new Vector2(.35f,.085f), new Vector2(.625f,.32f), TextAlignmentOptions.MidlineRight);
            var gauge = Oc2UiFactory.CreatePanel("StarGaugeBg", rightCluster, null, Oc2Palette.Hex("#172F31"),
                Vector2.zero, new Vector2(.05f,.14f), new Vector2(.32f,.21f), Vector2.zero);
            _starGaugeFill = Oc2UiFactory.CreatePanel("Fill", gauge, null, Oc2Palette.AccentGold, Vector2.zero,
                Vector2.zero, Vector2.one, Vector2.zero).GetComponent<Image>();
            _starGaugeFill.sprite = _catalog != null ? _catalog.GetSprite("ui_solid") : null;
            _starGaugeFill.type = Image.Type.Filled;
            _starGaugeFill.fillMethod = Image.FillMethod.Horizontal;
            _starGaugeFill.fillAmount = 0f;
            var clockFace = Oc2UiFactory.CreatePanel("ClockFace", rightCluster, _catalog, Oc2Palette.Hex("#172F31"),
                Vector2.zero, new Vector2(.664f,.105f), new Vector2(.966f,.90f), Vector2.zero);
            clockFace.GetComponent<Image>().raycastTarget = false;
            _timerText = PanelText("TimerVal", rightCluster, "03:00", 35f, Oc2Palette.HudParchment,
                new Vector2(.675f,.48f), new Vector2(.957f,.875f), TextAlignmentOptions.Center);
            var pauseBtn = Oc2UiFactory.CreateButton("PauseBtn", rightCluster, _catalog, Oc2Loc.T("메뉴 (Esc)"), 16f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(118f, 36f),
                new Vector2(0.812f, 0.288f), Vector2.zero, () => _director.SetPaused(true));
            _pauseBtnLabel = pauseBtn.GetComponentInChildren<TextMeshProUGUI>();
            if (_director.IsOnlinePrototypeClient)
            {
                ordersGo.SetActive(false);
                rightCluster.gameObject.SetActive(false);
            }

            // Bottom Control & Active Chef Bar
            var bottomBar = Oc2UiFactory.CreatePanel("BottomControlBar", transform, _catalog,
                new Color(Oc2Palette.HudPanelNavy.r, Oc2Palette.HudPanelNavy.g, Oc2Palette.HudPanelNavy.b, 0.88f),
                new Vector2(0f, 44f), new Vector2(0.05f, 0f), new Vector2(0.95f, 0f), new Vector2(0f, 32f));
            _activeChefText = Oc2UiFactory.CreateText("ControlGuideText", bottomBar, _catalog, string.Empty, 17f, Oc2Palette.HudTextLight);
            _activeChefText.enableAutoSizing = true;
            _activeChefText.fontSizeMin = 12f;
            _activeChefText.fontSizeMax = 17f;

            _bannerCard = Oc2UiFactory.CreatePanel("BannerCard", transform, _catalog,
                Oc2Palette.StatusEmerald, new Vector2(540f, 60f), new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 111f)).gameObject;
            Oc2UiFactory.SetServicePanel(_bannerCard.GetComponent<Image>());
            Oc2UiFactory.AddServiceSeal((RectTransform)_bannerCard.transform, new Vector2(0f, 0.5f), new Vector2(35f, 0f), 42f);
            _bannerBg = _bannerCard.GetComponent<Image>();
            _bannerText = Oc2UiFactory.CreateText("BannerLabel", _bannerCard.transform, _catalog, string.Empty, 28f, Oc2Palette.HudTextLight);
            _bannerText.enableAutoSizing = true;
            _bannerText.fontSizeMin = 17f;
            _bannerText.fontSizeMax = 28f;
            _bannerText.rectTransform.offsetMin = new Vector2(63f, 4f);
            _bannerText.rectTransform.offsetMax = new Vector2(-20f, -4f);
            _bannerCard.SetActive(false);

            BuildPauseModal();
            BuildResultModal();

            var fadeRt = Oc2UiFactory.CreatePanel("FadeScrim", transform, _catalog, Oc2Palette.TransitionScrim,
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);
            _fadeOverlay = fadeRt.GetComponent<Image>();
            _fadeOverlay.raycastTarget = false;
            _fadeOverlay.color = new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 1f);
        }

        private void BuildPauseModal()
        {
            _pauseModal = Oc2UiFactory.CreatePanel("PauseOverlay", transform, _catalog,
                new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 0.72f),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero).gameObject;

            // Fubuki pause wood frame (UI pause art pass): a sliced wooden
            // frame rings the navy card. Without the sprite the card keeps
            // its gold outline exactly as before.
            var pauseFrameSprite = _catalog != null ? _catalog.GetSprite("pause_wood_frame") : null;
            if (pauseFrameSprite != null)
            {
                var frame = Oc2UiFactory.CreatePanel("PauseFrame", _pauseModal.transform, _catalog,
                    Color.white, new Vector2(740f, 560f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
                var frameImg = frame.GetComponent<Image>();
                if (frameImg != null)
                {
                    frameImg.sprite = pauseFrameSprite;
                    frameImg.type = Image.Type.Sliced;
                    frameImg.color = Color.white;
                }
            }

            var card = Oc2UiFactory.CreatePanel("PauseCard", _pauseModal.transform, _catalog,
                Oc2Palette.HudPanelNavy, new Vector2(660f, 480f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            Oc2UiFactory.SetServicePanel(card.GetComponent<Image>());

            var title = Oc2UiFactory.CreateText("PauseTitle", card, _catalog, Oc2Loc.T("일시 정지 · 주방 & 캐릭터 설정"), 30f, Oc2Palette.AccentGold);
            title.rectTransform.anchorMin = new Vector2(0f, 0.85f);
            title.rectTransform.anchorMax = new Vector2(1f, 0.965f);
            title.rectTransform.offsetMin = Vector2.zero;
            title.rectTransform.offsetMax = Vector2.zero;

            var resumeBtn = Oc2UiFactory.CreateButton("ResumeBtn", card, _catalog, Oc2Loc.T("계속하기 (Esc)"), 20f,
                Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight, new Vector2(240f, 48f),
                new Vector2(0.30f, 0.74f), Vector2.zero, () => _director.SetPaused(false));
            _resumeBtnLabel = resumeBtn.GetComponentInChildren<TextMeshProUGUI>();

            var restartBtn = Oc2UiFactory.CreateButton("RestartBtn", card, _catalog, Oc2Loc.T("다시 시작"), 20f,
                Oc2Palette.AccentOrange, Oc2Palette.HudTextLight, new Vector2(240f, 48f),
                new Vector2(0.70f, 0.74f), Vector2.zero, () => _director.RestartRound());

            // Course switcher chips removed (user direction 2026-11-26): stage jumps
            // belong on the world map, not in the pause menu. KitchenMatchDirector.LoadCourse stays.

            // Live P1/P2 Canonical FK Chef Switch Buttons
            var p1Swap = Oc2UiFactory.CreateButton("SwapP1Chef", card, _catalog, string.Empty, 17f,
                Oc2Palette.Chef1Blue, Oc2Palette.HudTextLight, new Vector2(260f, 44f),
                new Vector2(0.29f, 0.615f), Vector2.zero, () =>
                {
                    Oc2GameSession.CycleChefRoster(0, 1);
                    Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                    _director.RebuildAllChefVisuals();
                    RefreshState();
                });
            _p1SwapLabel = p1Swap.GetComponentInChildren<TextMeshProUGUI>();

            var p2Swap = Oc2UiFactory.CreateButton("SwapP2Chef", card, _catalog, string.Empty, 17f,
                Oc2Palette.Chef2Coral, Oc2Palette.HudTextLight, new Vector2(260f, 44f),
                new Vector2(0.71f, 0.615f), Vector2.zero, () =>
                {
                    Oc2GameSession.CycleChefRoster(1, 1);
                    Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                    _director.RebuildAllChefVisuals();
                    RefreshState();
                });
            _p2SwapLabel = p2Swap.GetComponentInChildren<TextMeshProUGUI>();

            var aiBtn = Oc2UiFactory.CreateButton("AiToggleBtn", card, _catalog, Oc2Loc.T("파트너 AI: 켜짐 (H)"), 16f,
                Oc2Palette.HudPanelSlate, Oc2Palette.AccentGold, new Vector2(264f, 42f),
                new Vector2(0.26f, 0.49f), Vector2.zero, () =>
                {
                    Oc2GameSession.PartnerAiEnabled = !Oc2GameSession.PartnerAiEnabled;
                    RefreshState();
                });
            _aiToggleLabel = aiBtn.GetComponentInChildren<TextMeshProUGUI>();
            BuildAiToggleCheckbox(aiBtn);

            // Primary keyboard scheme (2026-12-01): sits next to the partner
            // AI toggle because the two are one topic — which keys drive the
            // focused chef decides whether the partner is left to the AI.
            var schemeBtn = Oc2UiFactory.CreateButton("SchemeToggleBtn", card, _catalog, Oc2Loc.T("1P 조작: WASD"), 16f,
                Oc2Palette.HudPanelSlate, Oc2Palette.AccentGold, new Vector2(264f, 42f),
                new Vector2(0.74f, 0.49f), Vector2.zero, () =>
                {
                    Oc2GameSession.PrimaryKeyboardScheme = Oc2GameSession.SecondaryKeyboardScheme;
                    Oc2AudioDirector.Instance.PlaySfx("ui_click_01");
                    RefreshState();
                });
            _schemeToggleLabel = schemeBtn.GetComponentInChildren<TextMeshProUGUI>();

            var mLbl = Oc2UiFactory.CreateText("MusicLbl", card, _catalog, Oc2Loc.T("배경 음악"), 18f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            mLbl.rectTransform.anchorMin = new Vector2(0.10f, 0.335f);
            mLbl.rectTransform.anchorMax = new Vector2(0.32f, 0.415f);
            mLbl.rectTransform.offsetMin = Vector2.zero;
            mLbl.rectTransform.offsetMax = Vector2.zero;
            var mSlider = Oc2UiFactory.CreateSlider("MusicSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.MusicVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(v, Oc2AudioDirector.Instance.SfxVol);
                    RefreshVolumePips(_musicVolumePips, v);
                });
            mSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(74f, -60f);
            BuildVolumePips("MusicVolumePips", card, _musicVolumePips, new Vector2(74f, -87f));
            RefreshVolumePips(_musicVolumePips, Oc2AudioDirector.Instance.MusicVol);

            var sLbl = Oc2UiFactory.CreateText("SfxLbl", card, _catalog, Oc2Loc.T("효과음"), 18f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left);
            sLbl.rectTransform.anchorMin = new Vector2(0.10f, 0.205f);
            sLbl.rectTransform.anchorMax = new Vector2(0.32f, 0.285f);
            sLbl.rectTransform.offsetMin = Vector2.zero;
            sLbl.rectTransform.offsetMax = Vector2.zero;
            var sSlider = Oc2UiFactory.CreateSlider("SfxSlider", card, _catalog, -80f, 0f, Oc2AudioDirector.Instance.SfxVol,
                v =>
                {
                    Oc2AudioDirector.Instance.SetVolumesDb(Oc2AudioDirector.Instance.MusicVol, v);
                    RefreshVolumePips(_sfxVolumePips, v);
                });
            sSlider.GetComponent<RectTransform>().anchoredPosition = new Vector2(74f, -122f);
            BuildVolumePips("SfxVolumePips", card, _sfxVolumePips, new Vector2(74f, -149f));
            RefreshVolumePips(_sfxVolumePips, Oc2AudioDirector.Instance.SfxVol);

            bool supportsFullscreen = Oc2FullscreenButton.IsSupported;
            float actionInset = supportsFullscreen ? 0.18f : 0.28f;
            var actionSize = new Vector2(supportsFullscreen ? 194f : 250f, 46f);
            var worldMapBtn = Oc2UiFactory.CreateButton("WorldMapBtn", card, _catalog, Oc2Loc.T("월드맵으로 나가기"), 20f,
                Oc2Palette.HudPanelWarmDark, Oc2Palette.HudTextLight, actionSize,
                new Vector2(actionInset, 0.095f), Vector2.zero, () => _director.ReturnToWorldMap());
            ApplySettingsButtonFace(worldMapBtn);
            if (_director.IsOnlinePrototype)
            {
                restartBtn.gameObject.SetActive(false);
                p1Swap.gameObject.SetActive(false);
                p2Swap.gameObject.SetActive(false);
                aiBtn.gameObject.SetActive(false);
                schemeBtn.gameObject.SetActive(false);
                worldMapBtn.gameObject.SetActive(false);
            }

            if (supportsFullscreen)
            {
                var fullscreenBtn = Oc2FullscreenButton.Create(card, _catalog, actionSize, new Vector2(0.5f, 0.095f), 20f);
                ApplySettingsButtonFace(fullscreenBtn);
            }

            var quitBtn = Oc2UiFactory.CreateButton("QuitBtn", card, _catalog, Oc2Loc.T("게임 종료"), 20f,
                Oc2Palette.StatusDanger, Oc2Palette.HudTextLight, actionSize,
                new Vector2(1f - actionInset, 0.095f), Vector2.zero, () => Oc2UiFactory.QuitGame());
            ApplySettingsButtonFace(quitBtn, danger: true);

            _pauseModal.SetActive(false);
        }

        /// <summary>
        /// Settings checkbox artwork (UI settings pass): the pause modal's
        /// partner-AI toggle is the one checkbox-style control among the
        /// settings controls, so it gets the Fubuki settings checkbox — a
        /// backing box pinned to the button's left edge with the checkmark
        /// shown while the AI is enabled. The button itself (factory hover
        /// sound, press pop, focus art, click handling) is untouched; the
        /// checkbox is a passive readout whose state RefreshState syncs
        /// from the same session flag the label reads. Without either
        /// sprite the toggle keeps its plain panel face.
        /// </summary>
        /// <summary>
        /// Settings action artwork (UI pause art pass, mirroring the settings
        /// modal): the Fubuki settings button plate becomes the face of the
        /// pause modal's bottom action buttons. The plate carries its own
        /// cream border and drop shadow, so the factory parchment outline is
        /// removed and the panel tints are dropped — the art is the face now,
        /// and the labels still tell the two buttons apart. The plate is
        /// drawn whole (Simple), like the settings modal: its baked border
        /// is far thicker than a 9-slice budget for these faces. Hover sound,
        /// press pop and the factory focus-art overlay live on separate
        /// components and keep working. Without the sprite the buttons keep
        /// their tinted panel. The quit button passes danger: it takes the
        /// red colour variant of the same plate (settings_action_button_
        /// danger), so it reads red like its StatusDanger panel tint did,
        /// and if that sprite is ever missing it keeps the red tinted panel
        /// instead of falling back to the blue plate.
        /// </summary>
        private void ApplySettingsButtonFace(Button button, bool danger = false)
        {
            if (button == null || _catalog == null) return;
            var face = _catalog.GetSprite(danger ? "settings_action_button_danger" : "settings_action_button");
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
        /// Volume pip strip (UI pause art pass, mirroring the settings
        /// modal): ten Fubuki volume segments under a pause slider, mirroring
        /// its value as a segmented readout alongside the continuous slider
        /// bar. Purely a display — raycasts off, and the slider keeps owning
        /// the value, its drag handling and the audio apply path, so volume
        /// behaviour is unchanged. Without either sprite the strip is
        /// skipped and the slider stands alone exactly as before.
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

        private void BuildAiToggleCheckbox(Button aiBtn)
        {
            if (aiBtn == null || _catalog == null) return;
            var backing = _catalog.GetSprite("settings_checkbox_backing");
            var checkmark = _catalog.GetSprite("settings_checkbox_checkmark");
            if (backing == null || checkmark == null) return;

            var boxGo = new GameObject("AiCheckbox");
            boxGo.transform.SetParent(aiBtn.transform, false);
            var boxRt = boxGo.AddComponent<RectTransform>();
            boxRt.anchorMin = new Vector2(0f, 0.5f);
            boxRt.anchorMax = new Vector2(0f, 0.5f);
            boxRt.pivot = new Vector2(0.5f, 0.5f);
            boxRt.sizeDelta = new Vector2(30f, 30f);
            boxRt.anchoredPosition = new Vector2(27f, 0f);
            var boxImg = boxGo.AddComponent<Image>();
            boxImg.sprite = backing;
            boxImg.type = Image.Type.Simple;
            boxImg.color = Color.white;
            boxImg.raycastTarget = false;

            var markGo = new GameObject("AiCheckboxMark");
            markGo.transform.SetParent(boxGo.transform, false);
            var markRt = markGo.AddComponent<RectTransform>();
            markRt.anchorMin = new Vector2(0.5f, 0.5f);
            markRt.anchorMax = new Vector2(0.5f, 0.5f);
            markRt.pivot = new Vector2(0.5f, 0.5f);
            markRt.sizeDelta = new Vector2(27f, 23f);
            var markImg = markGo.AddComponent<Image>();
            markImg.sprite = checkmark;
            markImg.type = Image.Type.Simple;
            markImg.color = Color.white;
            markImg.raycastTarget = false;
            _aiCheckmark = markGo;
            _aiCheckmark.SetActive(Oc2GameSession.PartnerAiEnabled);
        }

        private void BuildResultModal()
        {
            _resultModal = Oc2UiFactory.CreatePanel("ResultOverlay", transform, _catalog,
                new Color(Oc2Palette.TransitionScrim.r, Oc2Palette.TransitionScrim.g, Oc2Palette.TransitionScrim.b, 0.78f),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero).gameObject;

            var card = Oc2UiFactory.CreatePanel("ResultCard", _resultModal.transform, _catalog,
                Color.white, new Vector2(824f, 570f), Vector2.one * 0.5f, Vector2.one * 0.5f, Vector2.zero);
            Oc2UiFactory.SetServicePanel(card.GetComponent<Image>(), paper: true);
            Oc2PanelEntrance.Attach(card, Vector2.down * 32f);
            var header = Oc2UiFactory.CreatePanel("ReceiptHeader", card, null, Oc2Palette.Hex("#204B47"),
                Vector2.zero, new Vector2(0f, 0.78f), Vector2.one, Vector2.zero);
            header.offsetMin = new Vector2(10f, 0f);
            header.offsetMax = new Vector2(-10f, -10f);
            header.GetComponent<Image>().raycastTarget = false;
            Oc2UiFactory.AddServiceSeal(card, Vector2.one, new Vector2(-95f, -65f), 82f);
            _resultCourse = PanelText("ResultCourse", card, "", 21f, Oc2Palette.Hex("#E4C492"),
                new Vector2(.07f,.90f), new Vector2(.78f,.967f));
            _resultHeadline = PanelText("Headline", card, "", 44f, Oc2Palette.HudParchment,
                new Vector2(.07f,.787f), new Vector2(.80f,.902f));
            _resultStars = Oc2UiFactory.CreateText("StarsBig", card, _catalog, "★★★", 64f, Oc2Palette.AccentGold);
            _resultStars.rectTransform.anchorMin = new Vector2(0f, 0.58f);
            _resultStars.rectTransform.anchorMax = new Vector2(1f, 0.775f);
            _resultStars.rectTransform.offsetMin = Vector2.zero;
            _resultStars.rectTransform.offsetMax = Vector2.zero;

            // Star row as sprites (UI results pass): the earned / unearned
            // star artwork replaces the TMP star glyphs in the same band.
            // The TMP text stays as the fallback for when either sprite is
            // missing; SetResultStars picks one path or the other.
            var starRow = new GameObject("ResultStars");
            starRow.transform.SetParent(card, false);
            var starRowRt = starRow.AddComponent<RectTransform>();
            starRowRt.anchorMin = new Vector2(0f, 0.58f);
            starRowRt.anchorMax = new Vector2(1f, 0.775f);
            starRowRt.offsetMin = Vector2.zero;
            starRowRt.offsetMax = Vector2.zero;
            for (int i = 0; i < _resultStarIcons.Length; i++)
            {
                var starGo = new GameObject($"ResultStar{i}");
                starGo.transform.SetParent(starRow.transform, false);
                var starRt = starGo.AddComponent<RectTransform>();
                starRt.anchorMin = new Vector2(0.5f, 0.5f);
                starRt.anchorMax = new Vector2(0.5f, 0.5f);
                starRt.pivot = new Vector2(0.5f, 0.5f);
                starRt.sizeDelta = new Vector2(76f, 76f);
                var starImg = starGo.AddComponent<Image>();
                starImg.raycastTarget = false;
                starImg.preserveAspect = true;
                starImg.color = Color.white;
                _resultStarIcons[i] = starImg;
                var rays = Oc2UiFactory.CreatePanel("AwardRays", starRt, null, Color.white,
                    Vector2.one * 108f, Vector2.one * .5f, Vector2.one * .5f, Vector2.zero).GetComponent<Image>();
                rays.sprite = Resources.Load<Sprite>("Sprites/service_award_rays");
                rays.raycastTarget = false;
                if (rays != null) rays.enabled = false;
                _awardRays[i] = rays;
            }
            _resultStarRow = starRow;

            Color ink = Oc2Palette.Hex("#473328");
            Color teal = Oc2Palette.Hex("#245951");
            PanelText("ScoreCaption", card, Oc2Loc.T("최종 점수"), 23f, teal,
                new Vector2(.085f,.496f), new Vector2(.45f,.575f));
            _receiptScore = PanelText("FinalScore", card, "", 57f, ink,
                new Vector2(.08f,.342f), new Vector2(.48f,.51f));
            var seam = Oc2UiFactory.CreatePanel("LedgerRule", card, null, Oc2Palette.Hex("#B79F7B"),
                new Vector2(2f, 120f), Vector2.one * .5f, Vector2.one * .5f, new Vector2(-6f,-25f));
            seam.GetComponent<Image>().raycastTarget = false;
            string[] captions = { "배달 완료", "놓친 주문", "팁 배수" };
            for (int i = 0; i < captions.Length; i++)
            {
                float y = .51f - .078f * i;
                PanelText("StatLabel" + i, card, Oc2Loc.T(captions[i]), 22f, ink,
                    new Vector2(.545f,y), new Vector2(.78f,y+.07f));
                _receiptValues[i] = PanelText("StatValue" + i, card, "", 25f, teal,
                    new Vector2(.79f,y), new Vector2(.92f,y+.07f), TextAlignmentOptions.MidlineRight);
            }
            _receiptTargets = PanelText("StarTargets", card, "", 20f, ink,
                new Vector2(.07f,.255f), new Vector2(.93f,.33f), TextAlignmentOptions.Center);
            _resultDetails = PanelText("ResultDetails", card, "", 18f, ink,
                new Vector2(.065f,.185f), new Vector2(.935f,.256f), TextAlignmentOptions.Center);

            var retryBtn = Oc2UiFactory.CreateButton("RetryBtn", card, _catalog, Oc2Loc.T("다시 도전"), 22f,
                Oc2Palette.Hex("#22645B"), Oc2Palette.HudTextLight, new Vector2(230f, 56f),
                new Vector2(0.28f, 0.13f), Vector2.zero, () => _director.RestartRound());

            var resultMapBtn = Oc2UiFactory.CreateButton("ResultMapBtn", card, _catalog, Oc2Loc.T("월드맵으로"), 22f,
                Oc2Palette.HudPanelNavy, Oc2Palette.HudTextLight, new Vector2(230f, 56f),
                new Vector2(0.72f, 0.13f), Vector2.zero, () => _director.ReturnToWorldMap());
            if (_director.IsOnlinePrototype)
            {
                retryBtn.gameObject.SetActive(false);
                resultMapBtn.gameObject.SetActive(false);
            }

            _resultModal.SetActive(false);
        }

        private TextMeshProUGUI PanelText(string name, RectTransform card, string text, float size, Color color,
            Vector2 min, Vector2 max, TextAlignmentOptions align = TextAlignmentOptions.MidlineLeft)
        {
            var label = Oc2UiFactory.CreateText(name, card, _catalog, text, size, color, align, false);
            var rt = label.rectTransform;
            rt.anchorMin = min;
            rt.anchorMax = max;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
            label.enableAutoSizing = true;
            label.fontSizeMin = size * .68f;
            label.fontSizeMax = size;
            label.raycastTarget = false;
            return label;
        }

        /// <summary>
        /// Points the result star row at the earned / unearned star artwork
        /// (the TMP glyphs remain only as a fallback when a sprite is
        /// missing). Layout is recomputed per call because the slot count
        /// changes with the course (3 vs 4 with an NG+ threshold); scale is
        /// deliberately untouched here so a reveal in flight is not snapped.
        /// </summary>
        private void SetResultStars(int earned, int maxStars)
        {
            var earnedSprite = _catalog != null ? _catalog.GetSprite("star_earned") : null;
            var unearnedSprite = _catalog != null ? _catalog.GetSprite("results_star_unearned") : null;
            bool useSprites = earnedSprite != null && unearnedSprite != null && _resultStarRow != null;
            if (_resultStarRow != null) _resultStarRow.SetActive(useSprites);
            if (_resultStars != null) _resultStars.gameObject.SetActive(!useSprites);
            if (!useSprites)
            {
                if (_resultStars != null)
                {
                    _resultStars.text = new string('★', earned) + new string('☆', maxStars - earned);
                    _resultStars.color = earned > 0 ? Oc2Palette.AccentGold : Oc2Palette.HudTextMuted;
                }
                return;
            }

            const float size = 76f;
            const float gap = 12f;
            float total = maxStars * size + (maxStars - 1) * gap;
            for (int i = 0; i < _resultStarIcons.Length; i++)
            {
                var icon = _resultStarIcons[i];
                if (icon == null) continue;
                bool inRow = i < maxStars;
                icon.gameObject.SetActive(inRow);
                if (!inRow) continue;
                icon.sprite = i < earned ? earnedSprite : unearnedSprite;
                icon.rectTransform.anchoredPosition = new Vector2(-total / 2f + size / 2f + i * (size + gap), 0f);
            }
        }

        /// <summary>
        /// Earned stars land one by one after the card pop: each starts at
        /// scale zero, chimes with the dedicated result-star clip, and pops
        /// in with an OutBack overshoot. Unearned slots are already in place
        /// (they are the dim backdrop, not a reward). Runs once per distinct
        /// result via the RefreshState reveal key; in TMP fallback mode
        /// there is nothing to animate and it exits immediately.
        /// </summary>
        private IEnumerator ResultStarRevealRoutine(int earned, int score)
        {
            _receiptScore.text = Oc2Loc.T("0점");
            for (int i = 0; i < _awardRays.Length; i++)
                if (_awardRays[i] != null) _awardRays[i].enabled = false;
            for (int i = 0; i < earned && i < _resultStarIcons.Length; i++)
            {
                if (_resultStarIcons[i] != null) _resultStarIcons[i].rectTransform.localScale = Vector3.zero;
            }
            yield return Oc2Ease.Tween(.38f, t =>
            {
                if (_receiptScore != null)
                    _receiptScore.text = Oc2Loc.T("{0:N0}점", Mathf.RoundToInt(Mathf.Lerp(0, score, t)));
            }, Oc2Ease.OutCubic, true);
            if (_resultStarRow == null || !_resultStarRow.activeSelf) yield break;
            for (int i = 0; i < earned && i < _resultStarIcons.Length; i++)
            {
                var icon = _resultStarIcons[i];
                if (icon == null) continue;
                var rt = icon.rectTransform;
                Oc2AudioDirector.Instance.PlaySfx("result_star_01", 0.9f);
                var rays = _awardRays[i];
                rays.enabled = true;
                yield return Oc2Ease.Tween(.28f, t =>
                {
                    if (rt == null || rays == null) return;
                    rt.localScale = Vector3.one * Oc2Ease.OutBack(t);
                    rt.localRotation = Quaternion.Euler(0, 0, -14f * (1f - t));
                    rays.rectTransform.localScale = Vector3.one * Mathf.Lerp(.72f, 1.22f, t);
                    rays.color = new Color(1f, 1f, 1f, 1f - t);
                }, null, true);
                if (rays != null) rays.enabled = false;
                yield return new WaitForSecondsRealtime(0.08f);
            }
            _resultRevealCo = null;
        }

        public void ShowBanner(string text, Color bgColor, float holdSeconds)
        {
            if (_bannerCard == null) return;
            if (_bannerCo != null) StopCoroutine(_bannerCo);
            _bannerCo = StartCoroutine(BannerRoutine(text, bgColor, holdSeconds));
        }

        private IEnumerator BannerRoutine(string text, Color bgColor, float hold)
        {
            _bannerCard.SetActive(true);
            _bannerBg.color = Color.Lerp(Color.white, bgColor, 0.45f);
            var rt = (RectTransform)_bannerCard.transform;
            rt.localScale = Vector3.one;
            _bannerText.text = text;
            yield return Oc2Ease.Tween(0.21f, k =>
            {
                if (rt != null) rt.anchoredPosition = BannerRest + Vector2.down * ((1f - k) * 25f);
            }, Oc2Ease.OutBack, true);
            yield return new WaitForSecondsRealtime(hold);
            yield return Oc2Ease.Tween(0.15f, k =>
            {
                if (rt != null) rt.anchoredPosition = BannerRest + Vector2.down * (k * 22f);
            }, Oc2Ease.OutCubic, true);
            if (rt != null) rt.gameObject.SetActive(false);
            _bannerCo = null;
        }

        public void RefreshState()
        {
            if (_director == null) return;
            bool paused = _director.State == KitchenMatchState.Paused;
            bool ended = _director.State == KitchenMatchState.Won || _director.State == KitchenMatchState.Lost;
            bool playingHud = !paused && !ended;
            if (_ordersRow != null) _ordersRow.gameObject.SetActive(playingHud && !_director.IsOnlinePrototypeClient);
            if (_stageTitleText != null) _stageTitleText.transform.parent.gameObject.SetActive(playingHud && !_director.IsOnlinePrototypeClient);
            if (_activeChefText != null) _activeChefText.transform.parent.gameObject.SetActive(playingHud);
            if (!playingHud && _bannerCard != null) _bannerCard.SetActive(false);
            if (_pauseModal != null) _pauseModal.SetActive(paused);
            if (_aiToggleLabel != null)
            {
                _aiToggleLabel.text = Oc2GameSession.PartnerAiEnabled ? Oc2Loc.T("파트너 AI: 켜짐 (H)") : Oc2Loc.T("파트너 AI: 꺼짐 (H)");
            }
            if (_schemeToggleLabel != null)
            {
                _schemeToggleLabel.text = Oc2GameSession.PrimaryKeyboardScheme == Oc2KeyboardScheme.Wasd ? Oc2Loc.T("1P 조작: WASD") : Oc2Loc.T("1P 조작: 방향키");
            }
            if (_aiCheckmark != null) _aiCheckmark.SetActive(Oc2GameSession.PartnerAiEnabled);
            if (paused)
            {
                RefreshVolumePips(_musicVolumePips, Oc2AudioDirector.Instance.MusicVol);
                RefreshVolumePips(_sfxVolumePips, Oc2AudioDirector.Instance.SfxVol);
            }
            if (_p1SwapLabel != null) _p1SwapLabel.text = $"1P: {Oc2GameSession.GetChefRosterLabel(0)} ↔";
            if (_p2SwapLabel != null) _p2SwapLabel.text = $"2P: {Oc2GameSession.GetChefRosterLabel(1)} ↔";

            if (_resultModal != null)
            {
                _resultModal.SetActive(ended);
                if (!ended)
                {
                    _resultRevealKey = null;
                    if (_resultRevealCo != null)
                    {
                        StopCoroutine(_resultRevealCo);
                        _resultRevealCo = null;
                    }
                }
                if (ended)
                {
                    var c = _director.Course;
                    var eng = _director.RecipeEngine;
                    int playerCount = _director.CurrentPlayerCount;
                    var th = c.GetStarThresholds(playerCount);
                    int stars = _director.State == KitchenMatchState.Won ? Mathf.Max(1, eng.ComputeStars(playerCount)) : 0;
                    _resultCourse.text = c.titleKo;
                    _resultHeadline.text = _director.State == KitchenMatchState.Won ? Oc2Loc.T("영업 대성공!") : Oc2Loc.T("시간 종료 · 재도전!");
                    int maxStars = th.star4 > 0 ? 4 : 3;
                    SetResultStars(stars, maxStars);
                    string revealKey = $"{c.stageId}|{_director.State}|{stars}|{eng.Score}";
                    if (_resultRevealKey != revealKey)
                    {
                        _resultRevealKey = revealKey;
                        if (_resultRevealCo != null) StopCoroutine(_resultRevealCo);
                        _resultRevealCo = StartCoroutine(ResultStarRevealRoutine(stars, eng.Score));
                    }
                    var rec = Oc2GameSession.GetStageRecord(c.stageId);
                    string targets = $"1★ {th.star1} / 2★ {th.star2} / 3★ {th.star3}";
                    if (maxStars == 4) targets += $" / 4★ {th.star4}";
                    string bestStars = rec.bestStars > 0 ? new string('★', rec.bestStars) : Oc2Loc.T("별 없음");
                    _receiptValues[0].text = Oc2Loc.T("{0}건", eng.DeliveredCount);
                    _receiptValues[1].text = Oc2Loc.T("{0}건", eng.ExpiredCount);
                    _receiptValues[2].text = $"×{eng.TipMultiplier}";
                    _receiptTargets.text = targets;
                    _resultDetails.text = Oc2Loc.T("최고 {0:N0}점 ({1})   ·   {2} / {3}",
                        rec.bestScore, bestStars, Oc2GameSession.GetChefRosterLabel(0), Oc2GameSession.GetChefRosterLabel(1));
                }
            }
        }

        public void RefreshHudNow()
        {
            if (_director == null || _director.RecipeEngine == null) return;
            RebuildOrdersIfChanged();
            UpdateTicketBars();
        }

        private void Update()
        {
            if (_director == null || _director.RecipeEngine == null) return;

            // Texts are rebuilt only when what they show changes: formatting
            // them every frame allocated several strings per frame for the
            // whole round, and TMP compares the full string before skipping.
            _displayedScore = Mathf.MoveTowards(_displayedScore, _director.RecipeEngine.Score, Time.unscaledDeltaTime * 360f);
            int shownScore = Mathf.RoundToInt(_displayedScore);
            if (shownScore != _shownScore || _shownScoreText != _scoreText)
            {
                _shownScore = shownScore;
                _shownScoreText = _scoreText;
                _scoreText.text = Oc2Loc.T("{0}점", shownScore);
            }
            int tip = _director.RecipeEngine.TipMultiplier;
            if (tip != _shownTip || _shownTipText != _tipText)
            {
                _shownTip = tip;
                _shownTipText = _tipText;
                _tipText.text = Oc2Loc.T("팁 ×{0}", tip);
                _tipText.color = tip >= 3 ? Oc2Palette.AccentGold : Oc2Palette.AccentOrange;
            }

            var gaugeTh = _director.Course.GetStarThresholds(_director.CurrentPlayerCount);
            if (_starGaugeFill != null && gaugeTh.star3 > 0)
            {
                float targetFill = Mathf.Clamp01(_director.RecipeEngine.Score / (float)gaugeTh.star3);
                _starGaugeFill.fillAmount = Mathf.MoveTowards(_starGaugeFill.fillAmount, targetFill, Time.unscaledDeltaTime * 1.6f);
            }

            int secTotal = Mathf.CeilToInt(_director.RemainingSeconds);
            bool timerHeld = _director.RoundTimerHeld;
            if (secTotal != _shownSec || timerHeld != _shownTimerHeld || _shownTimerText != _timerText)
            {
                _shownSec = secTotal;
                _shownTimerHeld = timerHeld;
                _shownTimerText = _timerText;
                _timerText.text = timerHeld
                    ? Oc2Loc.T("준비 {0:00}:{1:00}", secTotal / 60, secTotal % 60)
                    : $"{secTotal / 60:00}:{secTotal % 60:00}";
                _timerText.color = timerHeld ? Oc2Palette.AccentGold
                    : secTotal <= 30 ? Oc2Palette.StatusDanger : Oc2Palette.HudParchment;
            }

            if (_activeChefText != null)
            {
                int activeIdx = _director.ActiveChefIndex;
                bool usingPad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
                var guideChef = (_director.Chefs != null && activeIdx >= 0 && activeIdx < _director.Chefs.Count)
                    ? _director.Chefs[activeIdx] : null;
                bool joyEngaged = guideChef != null && guideChef.IsOperatingJoystick;
                bool joyTargeted = !joyEngaged && guideChef != null && guideChef.TargetStation != null
                    && guideChef.TargetStation.Spec != null
                    && guideChef.TargetStation.Spec.kind == StationKind.Joystick;
                int guideKey = (activeIdx & 0xF)
                    | (usingPad ? 0x10 : 0)
                    | (_director.IsOnlinePrototype ? 0x20 : 0)
                    | ((int)Oc2GameSession.PrimaryKeyboardScheme << 24)
                    | (usingPad && Oc2PadInput.PadForPlayer(0) != null ? 0x40 : 0)
                    | (usingPad && Oc2PadInput.PadForPlayer(1) != null ? 0x80 : 0)
                    | ((Oc2GameSession.GetChefRosterIndex(activeIdx) & 0xFFFF) << 8)
                    | (joyEngaged ? 0x2000000 : 0)
                    | (joyTargeted ? 0x4000000 : 0);
                if (guideKey == _shownGuideKey && _shownGuideText == _activeChefText) { }
                else if (_director.IsOnlinePrototype)
                {
                    string guide = usingPad
                        ? Oc2Loc.T("스틱 이동 · A 집기/놓기 · Y 썰기 · B 대시")
                        : Oc2Loc.T("WASD 이동 · E 집기/놓기 · F 썰기 · Shift 대시");
                    _activeChefText.text = Oc2Loc.T("셰프 {0} 조종  |  {1}", activeIdx + 1, guide);
                }
                else
                {
                    string activeLabel = Oc2GameSession.GetChefRosterLabel(activeIdx);
                    _activeChefText.text = usingPad
                        ? Oc2Loc.T("셰프 {0} ({1}) 조종  |  {2}  |  {3}  |  X 교체 · + 메뉴 · H AI", activeIdx + 1, activeLabel, PadGuideSegment(0), PadGuideSegment(1))
                        : Oc2Loc.T("셰프 {0} ({1}) 조종  |  {2}  |  {3}  |  Tab 교체 · H AI", activeIdx + 1, activeLabel, PadGuideSegment(0), PadGuideSegment(1));
                }
                if (guideKey != _shownGuideKey && (joyEngaged || joyTargeted))
                {
                    // Contextual joystick hint on the standing control
                    // guide: the work key (F / Y) grabs and releases.
                    _activeChefText.text += joyEngaged
                        ? Oc2Loc.T("  |  조이스틱 조작 중 - 작업 키로 놓기")
                        : Oc2Loc.T("  |  조이스틱 - 작업 키로 잡기");
                }
                _shownGuideKey = guideKey;
                _shownGuideText = _activeChefText;
            }

            RebuildOrdersIfChanged();
            UpdateTicketBars();
        }

        private string ResolveStepMethodSprite(string token)
        {
            // Fubuki production step icons (large, legible artwork) for pot / skillet /
            // oven; the older small icons remain for the fryer basket and the knife.
            if (string.IsNullOrEmpty(token)) return null;
            string low = token.ToLowerInvariant();
            if (low.StartsWith("rice:cooked") || low.StartsWith("pasta:cooked")) return "oc2-hud-order-pot-step-icon-v01";
            if (low.StartsWith("potato:cooked")) return "step_fryer";
            if (low.StartsWith("chicken:cooked"))
            {
                bool hasFryer = _director?.Course?.stations != null
                    && System.Array.Exists(_director.Course.stations, s => s.kind == StationKind.Fryer);
                return hasFryer ? "step_fryer" : "oc2-hud-order-skillet-step-icon-v01";
            }
            if (low.StartsWith("tomato:cooked") || low.StartsWith("beef:cooked") || low.StartsWith("mushroom:cooked") || low.StartsWith("shrimp:cooked") || low.StartsWith("fish:cooked"))
                return "oc2-hud-order-skillet-step-icon-v01";
            if (low.EndsWith(":chopped")) return "knife";
            if (low.EndsWith(":blended")) return "step_blender";
            if (_director.Course.theme == KitchenTheme.Kevin && low.EndsWith(":steamed", System.StringComparison.Ordinal))
                return low.StartsWith(Oc2RecipeEngine.MixedDoughPrefix, System.StringComparison.Ordinal)
                    ? "kevin_mixer" : "kevin_steamer";
            // Batter dishes (reviewed World 5/6 cake + pancake stages):
            // pancakes fry in the pan, cakes bake in the oven. Without these
            // the dish-token cells rendered no method glyph at all.
            if (low.StartsWith("pancake")) return "oc2-hud-order-skillet-step-icon-v01";
            if (low.StartsWith("cake_") || low.StartsWith("xmas_cookie") || low.StartsWith("xmas_pudding"))
                return "oc2-hud-order-oven-step-icon-v01";
            if (low.StartsWith("hot_chocolate"))
                return "oc2-hud-order-pot-step-icon-v01";
            return null;
        }

        private void RebuildOrdersIfChanged()
        {
            var orders = _director.RecipeEngine.ActiveOrders;
            int hash = 17;
            for (int i = 0; i < orders.Count; i++) hash = hash * 31 + orders[i].ticketId;
            if (hash == _lastOrderHash) return;
            _lastOrderHash = hash;

            var activeIds = new HashSet<int>();
            for (int i = 0; i < orders.Count; i++) activeIds.Add(orders[i].ticketId);

            // Tickets that left the board (delivered / expired) shrink-fade
            // out instead of vanishing instantly (feedback pass). Content and
            // board order logic are unchanged: surviving cards are kept and
            // re-indexed, only their appearance/disappearance is animated.
            var leaving = new List<int>();
            foreach (var kv in _cardsByTicket) if (!activeIds.Contains(kv.Key)) leaving.Add(kv.Key);
            for (int i = 0; i < leaving.Count; i++)
            {
                var card = _cardsByTicket[leaving[i]];
                _cardsByTicket.Remove(leaving[i]);
                if (card != null)
                {
                    _exitingCards.Add(card);
                    _ticketFillCache.Remove(card);
                    card.AddComponent<LayoutElement>().ignoreLayout = true;
                    StartCoroutine(TicketExitRoutine(card));
                }
            }

            _orderWidth = 0f;
            _orderCards.Clear();
            for (int i = 0; i < orders.Count; i++)
            {
                var ord = orders[i];
                if (!_cardsByTicket.TryGetValue(ord.ticketId, out var card) || card == null)
                {
                    card = BuildOrderCard(ord);
                    _cardsByTicket[ord.ticketId] = card;
                    StartCoroutine(TicketEnterRoutine(card));
                }
                card.transform.SetSiblingIndex(i);
                _orderCards.Add(card);
                _orderWidth += ((RectTransform)card.transform).rect.width + (i == 0 ? 0f : 12f);
            }
            FitServiceRail();
        }

        private void OnRectTransformDimensionsChange() => FitServiceRail();

        private void FitServiceRail()
        {
            if (_ordersRow == null || _scoreCluster == null || _orderWidth <= 0f) return;
            float width = ((RectTransform)transform).rect.width;
            if (width <= 0f) return;
            float space = width - 690f;
            bool separate = _orderWidth * .78f > space;
            _scoreDocked = separate;
            if (_bannerCard != null)
            {
                var banner = (RectTransform)_bannerCard.transform;
                banner.anchorMin = banner.anchorMax = new Vector2(separate ? 0f : .5f, 0f);
                banner.anchoredPosition = BannerRest;
            }
            var anchor = new Vector2(1f, separate ? 0f : 1f);
            _scoreCluster.anchorMin = _scoreCluster.anchorMax = anchor;
            _scoreCluster.anchoredPosition = new Vector2(-330f, separate ? 147f : -87f);
            _ordersRow.localScale = Vector3.one * Mathf.Min(1f, (separate ? width - 54f : space) / _orderWidth);
        }

        private readonly HashSet<GameObject> _exitingCards = new HashSet<GameObject>();

        private IEnumerator TicketEnterRoutine(GameObject card)
        {
            if (card == null) yield break;
            var rt = card.transform as RectTransform;
            var group = card.GetComponent<CanvasGroup>();
            if (group != null) group.alpha = 0f;
            if (rt != null) rt.localScale = Vector3.one * 0.78f;
            yield return Oc2Ease.Tween(0.26f, k =>
            {
                if (card == null || _exitingCards.Contains(card)) return;
                if (group != null) group.alpha = Mathf.Clamp01(k);
                if (rt != null)
                {
                    rt.localScale = Vector3.one * Mathf.LerpUnclamped(0.78f, 1f, k);
                    rt.localRotation = Quaternion.Euler(0f, 0f, Mathf.LerpUnclamped(-8f, 0f, k));
                }
            }, Oc2Ease.OutBack, true);
            if (card != null && !_exitingCards.Contains(card))
            {
                if (group != null) group.alpha = 1f;
                if (rt != null) rt.localScale = Vector3.one;
            }
        }

        private IEnumerator TicketExitRoutine(GameObject card)
        {
            var rt = card != null ? card.transform as RectTransform : null;
            var group = card != null ? card.GetComponent<CanvasGroup>() : null;
            Vector2 origin = rt != null ? rt.anchoredPosition : Vector2.zero;
            float startAlpha = group != null ? group.alpha : 1f;
            float startScale = rt != null ? rt.localScale.x : 1f;
            yield return Oc2Ease.Tween(0.2f, k =>
            {
                if (card == null) return;
                if (group != null) group.alpha = startAlpha * (1f - k);
                if (rt != null)
                {
                    rt.anchoredPosition = origin + Vector2.up * (55f * k);
                    rt.localScale = Vector3.one * Mathf.Lerp(startScale, .88f, k);
                    rt.localRotation = Quaternion.Euler(0f, 0f, 6f * k);
                }
            }, Oc2Ease.OutCubic, true);
            _exitingCards.Remove(card);
            if (card != null) Destroy(card);
        }

        private GameObject BuildOrderCard(ActiveOrderTicket ord)
        {
            int nIcons = ord.recipe.iconIds != null ? ord.recipe.iconIds.Length : 1;
            float cardW = Mathf.Max(176f, nIcons * 64f + 28f);
            const float cardH = 206f;

            // Original-game ticket structure (playtest defect #13): the finished
            // dish sits large on a plate at the top, each ingredient gets its own
            // separated cell below, and the cook-method icon inside the cell is
            // at least half the ingredient icon's size so it reads at a glance.
            // Defect #13 follow-up: the step sprites' artwork filled only
            // 33-55% of their canvas (ingredient icons fill ~99%), so the
            // visible glyph rendered at ~0.38x the ingredient size despite the
            // 30px box. The step/plate sprites are now trimmed to their
            // artwork (~90% fill) and the step box is 36px, putting the
            // visible ratio at ~0.8x.
            var cardRt = Oc2UiFactory.CreatePanel($"Order_{ord.ticketId}", _ordersRow, _catalog,
                Oc2Palette.HudParchment, new Vector2(cardW, cardH), new Vector2(0f, 1f), new Vector2(0f, 1f), Vector2.zero);
            cardRt.gameObject.AddComponent<CanvasGroup>();
            var cardImg = cardRt.GetComponent<Image>();
            var paperSprite = _catalog != null ? _catalog.GetSprite("ticket_paper") : null;
            if (paperSprite != null && cardImg != null)
            {
                // Fubuki production ticket paper replaces the flat parchment fill.
                cardImg.sprite = paperSprite;
                cardImg.type = Image.Type.Simple;
                cardImg.color = Color.white;
            }
            else
            {
                cardRt.gameObject.AddComponent<Outline>().effectColor = Oc2Palette.HudParchmentBorder;
            }

            var heading = Oc2UiFactory.CreatePanel("TicketHeading", cardRt, null, Oc2Palette.Hex("#24514D"),
                Vector2.zero, new Vector2(0f, .809f), new Vector2(1f, .993f), Vector2.zero);
            heading.offsetMin = new Vector2(3f, 0f);
            heading.offsetMax = new Vector2(-3f, 0f);
            heading.GetComponent<Image>().raycastTarget = false;

            var barBg = Oc2UiFactory.CreatePanel("TimerBarBg", cardRt, _catalog,
                Oc2Palette.HudPanelWarmDark, new Vector2(cardW - 22f, 8f), new Vector2(0.5f, 0.10f), new Vector2(0.5f, 0.10f), Vector2.zero);
            var fillGo = new GameObject("Fill");
            fillGo.transform.SetParent(barBg, false);
            var fRt = fillGo.AddComponent<RectTransform>();
            fRt.anchorMin = Vector2.zero;
            fRt.anchorMax = Vector2.one;
            fRt.offsetMin = Vector2.zero;
            fRt.offsetMax = Vector2.zero;
            var fillImg = fillGo.AddComponent<Image>();
            fillImg.sprite = _catalog != null ? _catalog.GetSprite("ui_solid") : null;
            fillImg.type = Image.Type.Filled;
            fillImg.fillMethod = Image.FillMethod.Horizontal;
            fillImg.color = Oc2Palette.StatusEmerald;

            // Dish-on-a-plate zone: big plate with the dish's ingredient icons
            // composed on top of it, like the reference ticket header.
            var plateGo = new GameObject("DishPlate");
            plateGo.transform.SetParent(cardRt, false);
            var plateRt = plateGo.AddComponent<RectTransform>();
            plateRt.anchorMin = new Vector2(0.5f, 0.66f);
            plateRt.anchorMax = new Vector2(0.5f, 0.66f);
            plateRt.sizeDelta = new Vector2(68f, 68f);
            var plateImg = plateGo.AddComponent<Image>();
            bool isHotChocoOrder = WinterProcessRules.IsHotChocolateRecipe(ord.recipe);
            bool isWinterCookie = string.Equals(ord.recipe.recipeId, WinterProcessRules.CookieResultId, System.StringComparison.Ordinal);
            bool isWinterPudding = string.Equals(ord.recipe.recipeId, WinterProcessRules.PuddingResultId, System.StringComparison.Ordinal);
            string headerVesselSprite = isHotChocoOrder ? "hot_chocolate" : "plate";
            plateImg.sprite = _catalog != null
                ? (_catalog.GetSprite(headerVesselSprite) ?? _catalog.GetSprite(isHotChocoOrder ? "mug" : "plate") ?? _catalog.GetSprite("plate"))
                : null;
            plateImg.color = Color.white;
            plateImg.preserveAspect = true;
            plateImg.raycastTarget = false;

            var dishRow = new GameObject("DishIcons");
            dishRow.transform.SetParent(cardRt, false);
            var drRt = dishRow.AddComponent<RectTransform>();
            drRt.anchorMin = isHotChocoOrder ? new Vector2(0.12f, 0.62f) : new Vector2(0.10f, 0.51f);
            drRt.anchorMax = isHotChocoOrder ? new Vector2(0.88f, 0.81f) : new Vector2(0.90f, 0.805f);
            drRt.offsetMin = Vector2.zero;
            drRt.offsetMax = Vector2.zero;
            var dh = dishRow.AddComponent<HorizontalLayoutGroup>();
            dh.spacing = 2f;
            dh.childAlignment = TextAnchor.MiddleCenter;
            dh.childControlWidth = false;
            dh.childControlHeight = false;
            if (isHotChocoOrder)
            {
                // Steaming cocoa mug is already the header vessel; float only optional topping badges cleanly on top!
                for (int k = 0; k < nIcons; k++)
                {
                    string sid = ord.recipe.iconIds[k];
                    if (sid != "whipped_cream" && sid != "marshmallow") continue;
                    var dGo = new GameObject($"DishTop_{k}");
                    dGo.transform.SetParent(dishRow.transform, false);
                    var dImg = dGo.AddComponent<Image>();
                    dImg.sprite = _catalog != null ? _catalog.GetSprite(sid) : null;
                    dImg.color = Color.white;
                    dImg.preserveAspect = true;
                    dImg.raycastTarget = false;
                    dGo.GetComponent<RectTransform>().sizeDelta = new Vector2(30f, 30f);
                }
            }
            else if (isWinterCookie || isWinterPudding)
            {
                // Show the finished baked dessert icon centered cleanly on the plate header!
                var dGo = new GameObject("DishDessert");
                dGo.transform.SetParent(dishRow.transform, false);
                var dImg = dGo.AddComponent<Image>();
                string dessertSprite = isWinterPudding ? "xmas_pudding" : "xmas_cookie";
                dImg.sprite = _catalog != null ? (_catalog.GetSprite(dessertSprite) ?? _catalog.GetSprite("plate")) : null;
                dImg.color = Color.white;
                dImg.preserveAspect = true;
                dImg.raycastTarget = false;
                dGo.GetComponent<RectTransform>().sizeDelta = new Vector2(52f, 52f);
            }
            else
            {
                int dishIcons = Mathf.Min(nIcons, 4);
                float dishIconSize = dishIcons > 3 ? 28f : 32f;
                for (int k = 0; k < dishIcons; k++)
                {
                    var dGo = new GameObject($"DishIng_{k}");
                    dGo.transform.SetParent(dishRow.transform, false);
                    var dImg = dGo.AddComponent<Image>();
                    string sid = ord.recipe.iconIds[k];
                    dImg.sprite = _catalog != null ? (_catalog.GetSprite(sid) ?? _catalog.GetSprite("plate")) : null;
                    dImg.color = Color.white;
                    dImg.preserveAspect = true;
                    dImg.raycastTarget = false;
                    dGo.GetComponent<RectTransform>().sizeDelta = new Vector2(dishIconSize, dishIconSize);
                }
            }

            // Separated ingredient cells: one framed cell per ingredient, with
            // the ingredient icon on top and its cook-method icon large below.
            var cellRow = new GameObject("CellRow");
            cellRow.transform.SetParent(cardRt, false);
            var crRt = cellRow.AddComponent<RectTransform>();
            crRt.anchorMin = new Vector2(0.04f, 0.151f);
            crRt.anchorMax = new Vector2(0.96f, 0.50f);
            crRt.offsetMin = Vector2.zero;
            crRt.offsetMax = Vector2.zero;
            var ch = cellRow.AddComponent<HorizontalLayoutGroup>();
            ch.spacing = 6f;
            ch.childAlignment = TextAnchor.MiddleCenter;
            ch.childControlWidth = false;
            ch.childControlHeight = false;

            for (int k = 0; k < nIcons; k++)
            {
                var cellRt = Oc2UiFactory.CreatePanel($"Cell_{k}", cellRow.transform, _catalog,
                    Oc2Palette.Hex("#DAD7B9"), new Vector2(58f, 74f),
                    new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), Vector2.zero);

                var iconGo = new GameObject("IngIcon");
                iconGo.transform.SetParent(cellRt, false);
                var iRt = iconGo.AddComponent<RectTransform>();
                iRt.anchorMin = new Vector2(0.5f, 0.70f);
                iRt.anchorMax = new Vector2(0.5f, 0.70f);
                iRt.sizeDelta = new Vector2(38f, 38f);
                var img = iconGo.AddComponent<Image>();
                string sid = ord.recipe.iconIds[k];
                img.sprite = _catalog != null ? (_catalog.GetSprite(sid) ?? _catalog.GetSprite("plate")) : null;
                img.color = Color.white;
                img.preserveAspect = true;
                img.raycastTarget = false;

                string tok = (ord.recipe.requiredTokens != null && k < ord.recipe.requiredTokens.Length)
                    ? ord.recipe.requiredTokens[k]
                    : null;
                // Smoothies carry a single served token for several fruit
                // cells (quantity-based recipes): every cell shares the one
                // blend step instead of showing no method glyph at all.
                if (tok == null && ord.recipe.ingredientCounts != null
                    && ord.recipe.requiredTokens != null && ord.recipe.requiredTokens.Length == 1)
                    tok = ord.recipe.requiredTokens[0];
                string stepSpriteId = tok == Oc2RecipeEngine.BakedPizzaBase ? "oc2-hud-order-oven-step-icon-v01" : ResolveStepMethodSprite(tok);
                if (isHotChocoOrder)
                {
                    stepSpriteId = sid switch
                    {
                        "milk" => "oc2-hud-order-pot-step-icon-v01",
                        "chocolate" => "knife",
                        _ => null
                    };
                }
                else if (isWinterCookie || isWinterPudding)
                {
                    stepSpriteId = sid switch
                    {
                        "dried_fruit" or "orange" => "knife",
                        "flour" => "kevin_mixer",
                        "egg" => "oc2-hud-order-oven-step-icon-v01",
                        _ => "oc2-hud-order-oven-step-icon-v01"
                    };
                }
                var stepGo = new GameObject("StepIcon");
                stepGo.transform.SetParent(cellRt, false);
                var sRt = stepGo.AddComponent<RectTransform>();
                sRt.anchorMin = new Vector2(0.5f, 0.25f);
                sRt.anchorMax = new Vector2(0.5f, 0.25f);
                sRt.sizeDelta = new Vector2(36f, 36f);
                var sImg = stepGo.AddComponent<Image>();
                var sp = !string.IsNullOrEmpty(stepSpriteId) && _catalog != null ? _catalog.GetSprite(stepSpriteId) : null;
                sImg.sprite = sp;
                sImg.color = sp != null ? Color.white : new Color(0f, 0f, 0f, 0f);
                sImg.preserveAspect = true;
                sImg.raycastTarget = false;
            }

            var nameTmp = Oc2UiFactory.CreateText("DishTitle", heading, _catalog, ord.recipe.titleKo,
                24f, Oc2Palette.HudParchment, TextAlignmentOptions.Center, false);
            nameTmp.enableAutoSizing = true;
            nameTmp.fontSizeMin = 14f;
            nameTmp.fontSizeMax = 24f;
            nameTmp.rectTransform.offsetMin = new Vector2(6f, 1f);
            nameTmp.rectTransform.offsetMax = new Vector2(-6f, -1f);
            nameTmp.raycastTarget = false;
            return cardRt.gameObject;
        }

        private void UpdateTicketBars()
        {
            var orders = _director.RecipeEngine.ActiveOrders;
            int count = Mathf.Min(orders.Count, _orderCards.Count);
            for (int i = 0; i < count; i++)
            {
                var card = _orderCards[i];
                if (card == null) continue;
                // Cached per card: Transform.Find + GetComponent ran for every
                // ticket every frame.
                if (!_ticketFillCache.TryGetValue(card, out var img) || img == null)
                {
                    var fillT = card.transform.Find("TimerBarBg/Fill");
                    img = fillT != null ? fillT.GetComponent<Image>() : null;
                    _ticketFillCache[card] = img;
                }
                if (img == null) continue;
                float r = orders[i].Ratio;
                // Each fill write re-batches the HUD canvas; skip sub-pixel changes.
                if (Mathf.Abs(img.fillAmount - r) >= TicketFillStep || (r <= 0f && img.fillAmount > 0f))
                    img.fillAmount = r;
                img.color = r > 0.5f ? Oc2Palette.StatusEmerald : (r > 0.25f ? Oc2Palette.StatusAmber : Oc2Palette.StatusDanger);
            }
        }

        private const float TicketFillStep = 1f / 512f;
        private readonly Dictionary<GameObject, Image> _ticketFillCache = new Dictionary<GameObject, Image>();
        private int _shownScore = int.MinValue;
        private int _shownTip = int.MinValue;
        private int _shownSec = int.MinValue;
        private bool _shownTimerHeld;
        private int _shownGuideKey = int.MinValue;
        private TMPro.TMP_Text _shownScoreText, _shownTipText, _shownTimerText, _shownGuideText;

        private IEnumerator FadeInRoutine()
        {
            if (_fadeOverlay == null) yield break;
            yield return Oc2Ease.Tween(0.28f, k =>
            {
                var c = Oc2Palette.TransitionScrim;
                c.a = 1f - k;
                _fadeOverlay.color = c;
            }, Oc2Ease.OutCubic, true);
        }
    }
}
