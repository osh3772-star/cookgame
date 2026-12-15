using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Minigame HUD. Reads frames only, so host and guest show the same
    /// scores and clock (unlike the kitchen HUD, nothing here is host-only).
    ///
    /// Look: the kitchen's service style (enamel panels, paper cards, the
    /// loading ribbon). Feel (game-feel tiers): score pops and gold flashes,
    /// eased banners, a pulsing last-10-seconds clock, a dimmed backdrop and
    /// trophy rays on the result. Everything animates on unscaled time so a
    /// paused or slowed game never freezes the UI.
    /// </summary>
    public sealed class MinigameHudView : MonoBehaviour
    {
        public enum ResultRole { Local, Host, Guest, HostAlone }

        private Oc2AssetCatalog _catalog;
        private MinigameSpec _spec;

        private bool Mirrored => _spec != null && _spec.variant == MgVariant.MirrorInput;

        // The mirror kitchen (story-5-5/7-5) flips left/right for everyone: say so, or the controls feel broken.
        private string RuleLine()
        {
            if (_spec == null) return string.Empty;
            return Mirrored
                ? MinigameCatalog.RuleLineKo(_spec.family) + "\n" + Oc2Loc.T("거울 주방: 좌우 조작이 반대예요!")
                : MinigameCatalog.RuleLineKo(_spec.family);
        }

        private string MirrorPrefix() => Mirrored ? Oc2Loc.T("[좌우 반대] ") : "";

        private static readonly Color Ink = Oc2Palette.Hex("#1B1310");
        private static readonly Color Backdrop = new Color(0.03f, 0.04f, 0.07f, 0.58f);

        private TextMeshProUGUI _timer, _target, _banner, _hint, _net;
        private RectTransform _timerPanel, _hintPanel;
        private readonly TextMeshProUGUI[] _names = new TextMeshProUGUI[2];
        private readonly TextMeshProUGUI[] _scores = new TextMeshProUGUI[2];
        private readonly TextMeshProUGUI[] _crowns = new TextMeshProUGUI[2];
        private readonly RectTransform[] _bars = new RectTransform[2];
        private readonly RectTransform[] _chips = new RectTransform[2];
        private readonly int[] _shownScore = { -1, -1 };
        private readonly float[] _scorePopAt = { -10f, -10f };
        private readonly float[] _barFill = new float[2];
        private RectTransform _intro, _introCard, _introBar, _result, _resultCard, _pause, _bannerRoot, _controlsRow, _rays;
        private TextMeshProUGUI _introJoin, _resultTitle, _resultHint;
        private readonly TextMeshProUGUI[] _rowName = new TextMeshProUGUI[2], _rowScore = new TextMeshProUGUI[2];
        private readonly Image[] _rowBg = new Image[2];
        private Image _trophy;
        private Button _resultPrimary, _resultSecondary;
        private TextMeshProUGUI _resultPrimaryLabel, _resultSecondaryLabel;
        private Action _onPrimary, _onSecondary, _onResume, _onQuit;
        private float _bannerBorn, _bannerUntil, _bannerPop;
        private float _introShownAt = -1f, _resultShownAt = -1f, _hintChangedAt;
        private int _lastCountdown = -1, _lastPulseSecond = -1;
        private float _timerPulseAt = -10f;
        private readonly List<(TextMeshProUGUI text, Vector3 world, float born)> _popups = new List<(TextMeshProUGUI, Vector3, float)>();
        private Camera _camera;

        public static MinigameHudView Create(Oc2AssetCatalog catalog, MinigameSpec spec, Camera cam)
        {
            if (spec == null) throw new ArgumentNullException(nameof(spec));
            var go = new GameObject("MinigameHud");
            Oc2UiFactory.EnsureOverlayCanvas(go, 40);
            var hud = go.AddComponent<MinigameHudView>();
            hud._catalog = catalog;
            hud._spec = spec;
            hud._camera = cam;
            hud.Build();
            return hud;
        }

        // ------------------------------------------------------------------
        // Build helpers
        // ------------------------------------------------------------------

        private RectTransform Panel(string name, Transform parent, Color color, Vector2 size, Vector2 anchor, Vector2 pos, bool sprite = false)
        {
            var rt = Oc2UiFactory.CreatePanel(name, parent, sprite ? _catalog : null, color, size, anchor, anchor, pos);
            var img = rt.GetComponent<Image>();
            if (!sprite) img.sprite = null;
            img.raycastTarget = false;
            return rt;
        }

        private RectTransform Stretch(string name, Transform parent, Color color)
        {
            var rt = Panel(name, parent, color, Vector2.zero, new Vector2(0.5f, 0.5f), Vector2.zero);
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
            return rt;
        }

        private TextMeshProUGUI Text(string name, Transform parent, string text, float size, Color color,
            TextAlignmentOptions align = TextAlignmentOptions.Center, float outline = 0f, Color? outlineColor = null)
        {
            var t = Oc2UiFactory.CreateText(name, parent, _catalog, text, size, color, align, outline <= 0f);
            t.raycastTarget = false;
            if (outline > 0f)
            {
                t.outlineWidth = outline;
                t.outlineColor = outlineColor ?? Ink;
            }
            return t;
        }

        private static Image Enamel(RectTransform rt)
        {
            var img = rt.GetComponent<Image>();
            Oc2UiFactory.SetServicePanel(img);
            img.raycastTarget = false;
            return img;
        }

        private static Image Paper(RectTransform rt)
        {
            var img = rt.GetComponent<Image>();
            Oc2UiFactory.SetServicePanel(img, paper: true);
            return img;
        }

        private static Image SpriteImage(string name, Transform parent, string resource, Vector2 size, Vector2 anchor, Vector2 pos, Color? tint = null)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image));
            var rt = (RectTransform)go.transform;
            rt.SetParent(parent, false);
            rt.anchorMin = rt.anchorMax = anchor;
            rt.sizeDelta = size;
            rt.anchoredPosition = pos;
            var img = go.GetComponent<Image>();
            img.sprite = Resources.Load<Sprite>(resource);
            img.preserveAspect = true;
            img.raycastTarget = false;
            img.color = tint ?? Color.white;
            img.enabled = img.sprite != null;
            return img;
        }

        private static float EaseOutBack(float t)
        {
            t = Mathf.Clamp01(t);
            const float c1 = 1.70158f, c3 = c1 + 1f;
            float u = t - 1f;
            return 1f + c3 * u * u * u + c1 * u * u;
        }

        private static float EaseOutCubic(float t)
        {
            t = Mathf.Clamp01(t);
            float u = 1f - t;
            return 1f - u * u * u;
        }

        private void Build()
        {
            var root = transform;

            // Clock: enamel plate, big digits, target line underneath.
            _timerPanel = Panel("TimerPanel", root, Color.white, new Vector2(280f, 124f), new Vector2(0.5f, 1f), new Vector2(0f, -74f));
            Enamel(_timerPanel);
            _timer = Text("Timer", _timerPanel, "3:00", 58f, Oc2Palette.HudTextLight, TextAlignmentOptions.Center, 0.18f);
            _timer.rectTransform.offsetMin = new Vector2(10f, 34f);
            _timer.rectTransform.offsetMax = new Vector2(-10f, -8f);
            _target = Text("Target", _timerPanel, Oc2Loc.T("목표 {0}점", _spec.targetScore), 22f, Oc2Palette.AccentGold);
            _target.rectTransform.offsetMin = new Vector2(10f, 10f);
            _target.rectTransform.offsetMax = new Vector2(-10f, -82f);

            for (int s = 0; s < 2; s++) BuildChip(root, s);

            _bannerRoot = Panel("Banner", root, new Color(0f, 0f, 0f, 0f), new Vector2(1400f, 260f), new Vector2(0.5f, 0.5f), new Vector2(0f, 110f));
            _banner = Text("BannerText", _bannerRoot, "", 150f, Oc2Palette.HudParchment, TextAlignmentOptions.Center, 0.22f);
            _bannerRoot.gameObject.SetActive(false);

            // Hint strip: sized to its text, hidden when there is nothing to say.
            _hintPanel = Panel("HintPanel", root, Color.white, new Vector2(900f, 66f), new Vector2(0.5f, 0f), new Vector2(0f, 54f));
            Enamel(_hintPanel);
            _hint = Text("Hint", _hintPanel, "", 27f, Oc2Palette.HudTextLight, TextAlignmentOptions.Center, 0.12f);
            _hintPanel.gameObject.SetActive(false);

            var netPanel = Panel("NetPanel", root, new Color(0f, 0f, 0f, 0.45f), new Vector2(320f, 40f), new Vector2(1f, 0f), new Vector2(-180f, 30f));
            _net = Text("Net", netPanel, "", 20f, Oc2Palette.HudTextMuted, TextAlignmentOptions.Right);
            netPanel.gameObject.SetActive(false);

            BuildIntro(root);
            BuildResult(root);
            BuildPause(root);
        }

        private const float ChipBarW = 250f;

        /// <summary>
        /// Score chip: slot band on the outer edge, name and progress bar stacked on the
        /// outer side, the big score on the inner side (toward the clock) so the score
        /// pop never runs into the name.
        /// </summary>
        private void BuildChip(Transform root, int s)
        {
            float sx = s == 0 ? 1f : -1f;
            var anchor = new Vector2(s == 0 ? 0f : 1f, 1f);
            var chip = _chips[s] = Panel($"Chip_P{s + 1}", root, Color.white, new Vector2(440f, 116f), anchor, new Vector2(sx * 244f, -74f));
            Enamel(chip);
            var outer = s == 0 ? TextAlignmentOptions.TopLeft : TextAlignmentOptions.TopRight;
            var band = Panel("Band", chip, MgVisuals.SlotColors[s], new Vector2(16f, 80f), new Vector2(s == 0 ? 0f : 1f, 0.5f), new Vector2(sx * 26f, 0f));
            band.pivot = new Vector2(0.5f, 0.5f);

            _names[s] = Text("Name", chip, $"P{s + 1}", 24f, Oc2Palette.HudTextLight, outer, 0.12f);
            _names[s].textWrappingMode = TextWrappingModes.NoWrap;
            _names[s].overflowMode = TextOverflowModes.Ellipsis;
            _names[s].rectTransform.offsetMin = s == 0 ? new Vector2(46f, 50f) : new Vector2(132f, 50f);
            _names[s].rectTransform.offsetMax = s == 0 ? new Vector2(-132f, -18f) : new Vector2(-46f, -18f);

            var barBg = Panel("BarBg", chip, new Color(0f, 0f, 0f, 0.45f), new Vector2(ChipBarW, 14f), new Vector2(s == 0 ? 0f : 1f, 0f), new Vector2(sx * (46f + ChipBarW * 0.5f), 34f));
            _bars[s] = Panel("Bar", barBg, MgVisuals.SlotColors[s], new Vector2(0f, 14f), new Vector2(s == 0 ? 0f : 1f, 0.5f), Vector2.zero);
            _bars[s].pivot = new Vector2(s == 0 ? 0f : 1f, 0.5f);
            // A gold notch at the far end marks the target.
            Panel("Goal", barBg, Oc2Palette.AccentGold, new Vector2(5f, 22f), new Vector2(s == 0 ? 1f : 0f, 0.5f), Vector2.zero);

            // Big score on the inner side; pivot at the digits' centre so the pop grows in place.
            var inner = s == 0 ? TextAlignmentOptions.Right : TextAlignmentOptions.Left;
            _scores[s] = Text("Score", chip, "0", 66f, Oc2Palette.HudTextLight, inner, 0.18f);
            _scores[s].textWrappingMode = TextWrappingModes.NoWrap;
            // Pivot near the digits' top inner edge: the pop grows down and toward the clock, away from the star.
            _scores[s].rectTransform.pivot = new Vector2(s == 0 ? 1f : 0f, 0.85f);
            _scores[s].rectTransform.offsetMin = s == 0 ? new Vector2(290f, 2f) : new Vector2(30f, 2f);
            _scores[s].rectTransform.offsetMax = s == 0 ? new Vector2(-30f, -32f) : new Vector2(-290f, -32f);

            // Leader star in the inner top corner, above the score digits.
            _crowns[s] = Text("Lead", chip, "★", 26f, Oc2Palette.AccentGold, s == 0 ? TextAlignmentOptions.TopRight : TextAlignmentOptions.TopLeft, 0.15f);
            _crowns[s].rectTransform.offsetMin = new Vector2(14f, 6f);
            _crowns[s].rectTransform.offsetMax = new Vector2(-14f, -2f);
            _crowns[s].gameObject.SetActive(false);
        }

        private void BuildIntro(Transform root)
        {
            _intro = Stretch("Intro", root, Backdrop);
            _introCard = Panel("Card", _intro, Color.white, new Vector2(1040f, 560f), new Vector2(0.5f, 0.5f), new Vector2(0f, -10f));
            Paper(_introCard);
            var ribbon = SpriteImage("Ribbon", _introCard, "Sprites/loading_title_ribbon", new Vector2(900f, 92f), new Vector2(0.5f, 1f), new Vector2(0f, -12f));
            ribbon.preserveAspect = false;
            var title = Text("Title", ribbon.transform, _spec.TitleKo, 54f, Oc2Palette.HudTextLight, TextAlignmentOptions.Center, 0.2f, Oc2Palette.Hex("#0B4A5A"));
            title.rectTransform.offsetMin = new Vector2(40f, 14f);
            title.rectTransform.offsetMax = new Vector2(-60f, -6f);
            var rule = Text("Rule", _introCard, RuleLine(), 32f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Top);
            rule.rectTransform.offsetMin = new Vector2(50f, 20f);
            rule.rectTransform.offsetMax = new Vector2(-50f, -132f);
            rule.textWrappingMode = TextWrappingModes.Normal;
            _controlsRow = Panel("Controls", _introCard, new Color(0f, 0f, 0f, 0f), new Vector2(980f, 64f), new Vector2(0.5f, 0.5f), new Vector2(0f, -22f));
            string diff = _spec.difficulty switch { MgDifficulty.Easy => Oc2Loc.T("하"), MgDifficulty.Normal => Oc2Loc.T("중"), _ => Oc2Loc.T("상") };
            var rules = Text("Frame", _introCard, Oc2Loc.T("3분 · 목표 {0}점에 먼저 닿으면 즉시 승리 · AI 난이도 {1}", _spec.targetScore, diff), 25f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Bottom);
            rules.rectTransform.offsetMin = new Vector2(30f, 104f);
            _introJoin = Text("Join", _introCard, "", 26f, Oc2Palette.StatusEmerald, TextAlignmentOptions.Bottom, 0.1f, Oc2Palette.Hex("#0D3B1C"));
            _introJoin.rectTransform.offsetMin = new Vector2(30f, 58f);
            // Time left before the match starts.
            var barBg = Panel("StartBarBg", _introCard, new Color(0f, 0f, 0f, 0.18f), new Vector2(760f, 12f), new Vector2(0.5f, 0f), new Vector2(0f, 34f));
            _introBar = Panel("StartBar", barBg, Oc2Palette.StatusEmerald, new Vector2(760f, 12f), new Vector2(0f, 0.5f), Vector2.zero);
            _introBar.pivot = new Vector2(0f, 0.5f);
            _intro.gameObject.SetActive(false);
        }

        private bool _showJoin;
        private bool _padGuide;
        private int _keysVersion = -1;
        private string _sourceHint, _displayHint;

        public void ShowJoinLine() { _showJoin = true; RefreshControls(); }

        private void RefreshControls()
        {
            if (_spec == null) return;
            _keysVersion = GameKeys.Version;
            _padGuide = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            _sourceHint = null;
            var layout = GameKeys.PlayerLayout(Oc2GameSession.PrimaryKeyboardScheme, true);
            var (a, y, b) = MinigameCatalog.ControlsKo(_spec.family);
            var chips = new List<(string key, string label)>
            {
                (null, _padGuide ? Oc2Loc.T("스틱 이동") : Oc2Loc.T("{0} 이동", GameKeys.MovementLabel(layout))),
            };
            string Key(string pad, GameAction action) => _padGuide ? pad : GameKeys.Label(layout, action);
            if (a != null) chips.Add((Key("A", GameAction.Interact), FormatButtons(a)));
            if (y != null) chips.Add((Key("Y", GameAction.Work), FormatButtons(y)));
            if (b != null) chips.Add((Key("B", GameAction.Dash), FormatButtons(b)));
            BuildControlChips(chips);
            _introCard.Find("Rule").GetComponent<TextMeshProUGUI>().text = FormatButtons(RuleLine());
            if (_showJoin) _introJoin.text = Oc2Loc.T("2P 참가: {0} 또는 두 번째 패드의 A",
                GameKeys.Label(GameKeys.PlayerLayout(Oc2GameSession.SecondaryKeyboardScheme, true), GameAction.Interact));
        }

        /// <summary>
        /// Controls as key-cap chips: a dark key with its label, centred in one
        /// row. Sizes come from Unity's layout system (TMP preferred sizes), so
        /// long keys ("L Shift") and long labels never overlap.
        /// </summary>
        private void BuildControlChips(List<(string key, string label)> chips)
        {
            for (int i = _controlsRow.childCount - 1; i >= 0; i--) DestroyImmediate(_controlsRow.GetChild(i).gameObject);
            var row = _controlsRow.GetComponent<HorizontalLayoutGroup>();
            if (row == null)
            {
                row = _controlsRow.gameObject.AddComponent<HorizontalLayoutGroup>();
                row.spacing = 16f;
                row.childAlignment = TextAnchor.MiddleCenter;
                row.childControlWidth = row.childControlHeight = true;
                row.childForceExpandWidth = row.childForceExpandHeight = false;
            }
            foreach (var (key, label) in chips)
            {
                var chip = Panel("Chip", _controlsRow, new Color(1f, 1f, 1f, 0.6f), new Vector2(10f, 56f), new Vector2(0.5f, 0.5f), Vector2.zero, sprite: true);
                var h = chip.gameObject.AddComponent<HorizontalLayoutGroup>();
                h.padding = new RectOffset(12, 18, 7, 7);
                h.spacing = 10f;
                h.childAlignment = TextAnchor.MiddleLeft;
                h.childControlWidth = h.childControlHeight = true;
                h.childForceExpandWidth = h.childForceExpandHeight = false;
                if (key != null)
                {
                    var cap = Panel("Key", chip, Oc2Palette.Hex("#2A2733"), new Vector2(10f, 42f), new Vector2(0.5f, 0.5f), Vector2.zero, sprite: true);
                    var ch = cap.gameObject.AddComponent<HorizontalLayoutGroup>();
                    ch.padding = new RectOffset(13, 13, 4, 4);
                    ch.childAlignment = TextAnchor.MiddleCenter;
                    ch.childControlWidth = ch.childControlHeight = true;
                    ch.childForceExpandWidth = ch.childForceExpandHeight = false;
                    cap.gameObject.AddComponent<LayoutElement>().minWidth = 46f;
                    Text("KeyText", cap, key, 24f, Oc2Palette.HudTextLight);
                }
                Text("Label", chip, label, 25f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Left);
            }
            LayoutRebuilder.ForceRebuildLayoutImmediate(_controlsRow);
        }

        private static readonly System.Text.RegularExpressions.Regex ButtonTokens = new(@"(?<![A-Za-z0-9])[AYB](?![A-Za-z0-9])");
        internal static string FormatButtons(string text)
        {
            if (Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad || string.IsNullOrEmpty(text)) return text;
            var layout = GameKeys.PlayerLayout(Oc2GameSession.PrimaryKeyboardScheme, true);
            return ButtonTokens.Replace(text, m => GameKeys.Label(layout,
                m.Value == "A" ? GameAction.Interact : m.Value == "Y" ? GameAction.Work : GameAction.Dash));
        }

        private void BuildResult(Transform root)
        {
            _result = Stretch("Result", root, Backdrop);
            _resultCard = Panel("Card", _result, Color.white, new Vector2(900f, 600f), new Vector2(0.5f, 0.5f), new Vector2(0f, -30f));
            Paper(_resultCard);
            _rays = SpriteImage("Rays", _resultCard, "Sprites/service_award_rays", new Vector2(330f, 330f), new Vector2(0.5f, 1f), new Vector2(0f, 26f), new Color(1f, 0.86f, 0.4f, 0.9f)).rectTransform;
            _trophy = SpriteImage("Trophy", _resultCard, "Sprites/minigame_trophy_won", new Vector2(170f, 170f), new Vector2(0.5f, 1f), new Vector2(0f, 30f));
            _resultTitle = Text("Title", _resultCard, "", 64f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Top, 0.08f, Oc2Palette.HudCardCream);
            _resultTitle.rectTransform.offsetMax = new Vector2(-20f, -118f);
            for (int s = 0; s < 2; s++)
            {
                var row = Panel($"Row_P{s + 1}", _resultCard, MgVisuals.SlotColors[s], new Vector2(640f, 66f), new Vector2(0.5f, 0.5f), new Vector2(0f, 46f - s * 80f), sprite: true);
                _rowBg[s] = row.GetComponent<Image>();
                _rowName[s] = Text("Name", row, "", 30f, Oc2Palette.HudTextLight, TextAlignmentOptions.Left, 0.15f);
                _rowName[s].rectTransform.offsetMin = new Vector2(28f, 0f);
                _rowScore[s] = Text("Score", row, "", 40f, Oc2Palette.HudTextLight, TextAlignmentOptions.Right, 0.18f);
                _rowScore[s].rectTransform.offsetMax = new Vector2(-28f, 0f);
            }
            _resultPrimary = Oc2UiFactory.CreateButton("Primary", _resultCard, _catalog, Oc2Loc.T("한 판 더"), 30f, Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight,
                new Vector2(300f, 76f), new Vector2(0.5f, 0f), new Vector2(-170f, 104f), () => _onPrimary?.Invoke());
            _resultSecondary = Oc2UiFactory.CreateButton("Secondary", _resultCard, _catalog, Oc2Loc.T("월드맵으로"), 30f, Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight,
                new Vector2(300f, 76f), new Vector2(0.5f, 0f), new Vector2(170f, 104f), () => _onSecondary?.Invoke());
            _resultPrimaryLabel = _resultPrimary.GetComponentInChildren<TextMeshProUGUI>();
            _resultSecondaryLabel = _resultSecondary.GetComponentInChildren<TextMeshProUGUI>();
            _resultHint = Text("Hint", _resultCard, "", 22f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Bottom);
            _resultHint.rectTransform.offsetMin = new Vector2(20f, 28f);
            _result.gameObject.SetActive(false);
        }

        private void BuildPause(Transform root)
        {
            _pause = Oc2UiFactory.CreatePanel("Pause", root, _catalog, Oc2Palette.HudPanelNavy, new Vector2(740f, 410f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            Enamel(_pause).raycastTarget = true;
            var t = Text("Title", _pause, Oc2Loc.T("일시정지"), 48f, Oc2Palette.HudTextLight, TextAlignmentOptions.Top, 0.15f);
            t.rectTransform.offsetMax = new Vector2(-20f, -30f);
            Oc2UiFactory.CreateButton("Resume", _pause, _catalog, Oc2Loc.T("계속하기"), 30f, Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight,
                new Vector2(380f, 76f), new Vector2(0.5f, 0.5f), new Vector2(0f, 35f), () => _onResume?.Invoke());
            Oc2UiFactory.CreateButton("Quit", _pause, _catalog, Oc2Loc.T("미니게임 나가기"), 30f, Oc2Palette.StatusDanger, Oc2Palette.HudTextLight,
                new Vector2(380f, 76f), new Vector2(0.5f, 0.5f), new Vector2(0f, -131f), () => _onQuit?.Invoke());
            KeyboardSettingsView.Attach(_pause, _catalog, ControlPage.Minigame, new Vector2(.5f, .5f),
                new Vector2(0f, -48f), new Vector2(380f, 66f), RefreshControls);
            _pause.gameObject.SetActive(false);
        }

        // ------------------------------------------------------------------
        // API used by the director
        // ------------------------------------------------------------------

        public void SetNames(string p1, string p2)
        {
            _names[0].text = p1;
            _names[1].text = p2;
        }

        public void SetJoinLine(string text) { _showJoin = false; _introJoin.text = text ?? ""; }

        public void SetNetStatus(string text)
        {
            bool on = !string.IsNullOrEmpty(text);
            _net.transform.parent.gameObject.SetActive(on);
            if (on) _net.text = text;
        }

        public void ShowPause(bool on, Action resume, Action quit, string quitLabel = null)
        {
            _onResume = resume;
            _onQuit = quit;
            _pause.gameObject.SetActive(on);
            if (quitLabel != null) _pause.Find("Quit").GetComponentInChildren<TextMeshProUGUI>().text = quitLabel;
        }

        public bool PauseVisible => _pause.gameObject.activeSelf;
        public bool ResultVisible => _result.gameObject.activeSelf;

        /// <summary>Big centred call-out ("3", "시작!", "연장전!") that pops in with overshoot and fades.</summary>
        public void ShowBanner(string text, Color color, float seconds)
        {
            _banner.text = text;
            _banner.color = color;
            _bannerRoot.gameObject.SetActive(true);
            _bannerBorn = Time.unscaledTime;
            _bannerUntil = _bannerBorn + seconds;
            _bannerPop = text.Length <= 2 ? 1.7f : 1.35f;
        }

        public void Popup(string text, Vector3 world, Color color)
        {
            if (_camera == null) return;
            var t = Text("Popup", transform, text, 46f, color, TextAlignmentOptions.Center, 0.2f);
            var rt = t.rectTransform;
            rt.anchorMin = rt.anchorMax = Vector2.zero;
            rt.sizeDelta = new Vector2(320f, 70f);
            _popups.Add((t, world, Time.unscaledTime));
        }

        /// <summary>Score pop for a slot's chip (called on the Score event; the number itself comes from frames).</summary>
        public void PulseScore(int slot)
        {
            if ((uint)slot < 2) _scorePopAt[slot] = Time.unscaledTime;
        }

        // ------------------------------------------------------------------
        // Per-frame
        // ------------------------------------------------------------------

        /// <summary>Per-frame refresh from the frame being shown.</summary>
        public void Render(MgFrame f, MgGame game, int localSlot, ResultRole role, Action primary, Action secondary)
        {
            if (_keysVersion != GameKeys.Version || _padGuide != (Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad)) RefreshControls();
            float now = Time.unscaledTime;
            float dt = Time.unscaledDeltaTime;
            int ticks = f.phaseTicksLeft;
            bool playing = f.phase == MgPhase.Playing || f.phase == MgPhase.SuddenDeath;
            RenderClock(f, ticks, playing, now);
            RenderChips(f, now, dt);

            bool intro = f.phase == MgPhase.Intro;
            if (intro && !_intro.gameObject.activeSelf) _introShownAt = now;
            _intro.gameObject.SetActive(intro);
            if (intro)
            {
                float k = EaseOutBack((now - _introShownAt) / 0.35f);
                _introCard.localScale = Vector3.one * Mathf.LerpUnclamped(0.85f, 1f, k);
                float left = Mathf.Clamp01(ticks / (float)MgRules.IntroTicks);
                _introBar.sizeDelta = new Vector2(760f * left, 12f);
            }

            if (f.phase == MgPhase.Countdown)
            {
                int n = Mathf.CeilToInt(ticks / (float)MgRules.TickRate);
                if (n != _lastCountdown && n > 0)
                {
                    _lastCountdown = n;
                    ShowBanner(n.ToString(), Oc2Palette.HudParchment, 0.9f);
                    PlaySfx("round_countdown_01");
                }
            }
            else if (_lastCountdown > 0 && f.phase == MgPhase.Playing)
            {
                _lastCountdown = 0;
                ShowBanner(Oc2Loc.T("시작!"), Oc2Palette.StatusEmerald, 0.9f);
                PlaySfx("round_go_01");
            }
            else if (intro) _lastCountdown = -1;

            // The rules card already shows the rule line: the strip only speaks during play.
            string sourceHint = playing ? MirrorPrefix() + (game.HudHint(f, localSlot) ?? "") : "";
            if (_sourceHint != sourceHint)
            {
                _sourceHint = sourceHint;
                _displayHint = FormatButtons(sourceHint);
                _hint.text = _displayHint;
                _hintChangedAt = now;
                bool on = !string.IsNullOrEmpty(_sourceHint);
                _hintPanel.gameObject.SetActive(on);
                if (on) _hintPanel.sizeDelta = new Vector2(Mathf.Clamp(_hint.GetPreferredValues(_displayHint).x + 90f, 360f, 1500f), 66f);
            }
            if (_hintPanel.gameObject.activeSelf)
            {
                float k = EaseOutCubic((now - _hintChangedAt) / 0.25f);
                _hintPanel.anchoredPosition = new Vector2(0f, Mathf.Lerp(30f, 54f, k));
                _hint.alpha = k;
            }

            bool showResult = f.phase == MgPhase.Result;
            if (showResult && !_result.gameObject.activeSelf) { FillResult(f, localSlot, role); _resultShownAt = now; }
            _result.gameObject.SetActive(showResult);
            if (showResult)
            {
                float k = EaseOutBack((now - _resultShownAt) / 0.45f);
                _resultCard.localScale = Vector3.one * Mathf.LerpUnclamped(0.7f, 1f, k);
                _rays.localRotation = Quaternion.Euler(0f, 0f, now * 25f);
                float bob = Mathf.Sin(now * 3f) * 6f;
                _trophy.rectTransform.anchoredPosition = new Vector2(0f, 30f + bob);
            }
            _onPrimary = primary;
            _onSecondary = secondary;

            RenderBanner(now);
            UpdatePopups(now);
        }

        private void RenderClock(MgFrame f, int ticks, bool playing, float now)
        {
            if (playing || f.phase == MgPhase.Result)
            {
                int secs = Mathf.CeilToInt(ticks / (float)MgRules.TickRate);
                _timer.text = f.phase == MgPhase.Result ? Oc2Loc.T("끝") : $"{secs / 60}:{secs % 60:00}";
                bool hurry = secs <= 10 && playing;
                _timer.color = f.phase == MgPhase.SuddenDeath ? Oc2Palette.StatusAmber : hurry ? Oc2Palette.StatusDanger : Oc2Palette.HudTextLight;
                _target.text = f.phase == MgPhase.SuddenDeath ? Oc2Loc.T("연장 — 먼저 득점하면 승리") : Oc2Loc.T("목표 {0}점", _spec.targetScore);
                // Last ten seconds: the clock thumps once per second.
                if (hurry && secs != _lastPulseSecond) { _lastPulseSecond = secs; _timerPulseAt = now; }
            }
            else
            {
                _timer.text = "3:00";
                _timer.color = Oc2Palette.HudTextLight;
            }
            float p = 1f - Mathf.Clamp01((now - _timerPulseAt) / 0.35f);
            _timerPanel.localScale = Vector3.one * (1f + 0.12f * p * p);
        }

        private void RenderChips(MgFrame f, float now, float dt)
        {
            int lead = f.score[0] == f.score[1] ? -1 : f.score[0] > f.score[1] ? 0 : 1;
            for (int s = 0; s < 2; s++)
            {
                int score = f.score[s];
                if (score != _shownScore[s])
                {
                    if (_shownScore[s] >= 0 && score > _shownScore[s]) _scorePopAt[s] = now;
                    _shownScore[s] = score;
                    _scores[s].text = score.ToString();
                }
                // Pop: overshoot scale + a gold flash that fades back to cream.
                float age = now - _scorePopAt[s];
                float pop = age < 0.4f ? 1f - EaseOutCubic(age / 0.4f) : 0f;
                _scores[s].rectTransform.localScale = Vector3.one * (1f + 0.22f * pop);
                _scores[s].color = Color.Lerp(Oc2Palette.HudTextLight, Oc2Palette.AccentGold, pop);
                _chips[s].localScale = Vector3.one * (1f + 0.05f * pop);

                float target = Mathf.Clamp01(score / (float)Mathf.Max(1, _spec.targetScore));
                _barFill[s] = Mathf.MoveTowards(_barFill[s], target, dt * 1.6f);
                _bars[s].sizeDelta = new Vector2(ChipBarW * _barFill[s], 14f);
                _crowns[s].gameObject.SetActive(lead == s);
            }
        }

        private void RenderBanner(float now)
        {
            if (!_bannerRoot.gameObject.activeSelf) return;
            if (now > _bannerUntil) { _bannerRoot.gameObject.SetActive(false); return; }
            float age = now - _bannerBorn, life = Mathf.Max(0.01f, _bannerUntil - _bannerBorn);
            float k = EaseOutBack(age / 0.28f);
            _bannerRoot.localScale = Vector3.one * Mathf.LerpUnclamped(_bannerPop, 1f, k);
            _banner.alpha = 1f - Mathf.Clamp01((age - life * 0.65f) / (life * 0.35f));
        }

        public void RefreshResultRole(MgFrame f, int localSlot, ResultRole role) => FillResult(f, localSlot, role);

        private void FillResult(MgFrame f, int localSlot, ResultRole role)
        {
            string who(int s) => s >= 0 && s < _names.Length ? _names[s].text : Oc2Loc.T("상대");
            bool draw = f.outcome == MgOutcome.Draw;
            switch (f.outcome)
            {
                case MgOutcome.Draw: _resultTitle.text = Oc2Loc.T("무승부!"); break;
                case MgOutcome.Forfeit: _resultTitle.text = Oc2Loc.T("{0} 기권승", who(f.winner)); break;
                default:
                    _resultTitle.text = f.winner == localSlot && role != ResultRole.Local ? Oc2Loc.T("승리!") : Oc2Loc.T("{0} 승리!", who(Mathf.Max(0, (int)f.winner)));
                    break;
            }
            int winner = draw ? -1 : f.winner;
            _resultTitle.color = winner >= 0 && winner < MgVisuals.SlotColors.Length ? Color.Lerp(MgVisuals.SlotColors[winner], Ink, 0.25f) : Oc2Palette.HudTextEspresso;
            _trophy.sprite = Resources.Load<Sprite>(winner >= 0 ? "Sprites/minigame_trophy_won" : "Sprites/minigame_trophy_unearned");
            _trophy.enabled = _trophy.sprite != null;
            _rays.gameObject.SetActive(winner >= 0);
            for (int s = 0; s < 2; s++)
            {
                _rowName[s].text = (winner == s ? "★ " : "") + who(s);
                _rowScore[s].text = f.score[s].ToString();
                // Winner's row in full slot colour, the other one muted.
                _rowBg[s].color = winner < 0 || winner == s ? MgVisuals.SlotColors[s] : Color.Lerp(MgVisuals.SlotColors[s], Color.gray, 0.65f);
            }
            bool pad = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            switch (role)
            {
                case ResultRole.Local:
                    _resultPrimaryLabel.text = Oc2Loc.T("한 판 더"); _resultSecondaryLabel.text = Oc2Loc.T("월드맵으로");
                    _resultPrimary.gameObject.SetActive(true); _resultSecondary.gameObject.SetActive(true);
                    _resultHint.text = pad ? Oc2Loc.T("A 한 판 더 · B 월드맵") : Oc2Loc.T("Enter 한 판 더 · Esc 월드맵");
                    break;
                case ResultRole.Host:
                    _resultPrimaryLabel.text = Oc2Loc.T("한 판 더"); _resultSecondaryLabel.text = Oc2Loc.T("공유 맵으로");
                    _resultPrimary.gameObject.SetActive(true); _resultSecondary.gameObject.SetActive(true);
                    _resultHint.text = Oc2Loc.T("방장이 다음 진행을 고릅니다");
                    break;
                case ResultRole.HostAlone:
                    _resultSecondaryLabel.text = Oc2Loc.T("온라인 메뉴로");
                    _resultPrimary.gameObject.SetActive(false); _resultSecondary.gameObject.SetActive(true);
                    _resultHint.text = Oc2Loc.T("상대가 방을 나갔습니다");
                    break;
                default:
                    _resultSecondaryLabel.text = Oc2Loc.T("방 나가기");
                    _resultPrimary.gameObject.SetActive(false); _resultSecondary.gameObject.SetActive(true);
                    _resultHint.text = Oc2Loc.T("방장이 한 판 더 / 맵 복귀를 고르는 중…");
                    break;
            }
            // A lone button sits in the middle.
            var sec = (RectTransform)_resultSecondary.transform;
            sec.anchoredPosition = new Vector2(_resultPrimary.gameObject.activeSelf ? 170f : 0f, 104f);
        }

        private void UpdatePopups(float now)
        {
            float canvasScale = Mathf.Max(0.01f, transform.localScale.x);
            for (int i = _popups.Count - 1; i >= 0; i--)
            {
                var (t, world, born) = _popups[i];
                float age = now - born;
                if (t == null || age > 1.1f)
                {
                    if (t != null) Destroy(t.gameObject);
                    _popups.RemoveAt(i);
                    continue;
                }
                Vector3 sp = _camera.WorldToScreenPoint(world + Vector3.up * (1.6f + EaseOutCubic(age / 1.1f) * 1.3f));
                t.rectTransform.anchoredPosition = new Vector2(sp.x, sp.y) / canvasScale;
                t.rectTransform.localScale = Vector3.one * Mathf.LerpUnclamped(1.8f, 1f, EaseOutBack(age / 0.25f));
                t.alpha = 1f - Mathf.Clamp01((age - 0.65f) / 0.45f);
            }
        }

        private static void PlaySfx(string key)
        {
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx(key);
        }
    }
}
