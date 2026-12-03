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
    /// </summary>
    public sealed class MinigameHudView : MonoBehaviour
    {
        public enum ResultRole { Local, Host, Guest, HostAlone }

        private Oc2AssetCatalog _catalog;
        private MinigameSpec _spec;

        private bool Mirrored => _spec != null && _spec.variant == MgVariant.MirrorInput;

        // The mirror kitchen (story-5-5/7-5) flips left/right for everyone: say so, or the controls feel broken.
        private string RuleLine() => Mirrored
            ? MinigameCatalog.RuleLineKo(_spec.family) + "\n" + Oc2Loc.T("거울 주방: 좌우 조작이 반대예요!")
            : MinigameCatalog.RuleLineKo(_spec.family);

        private string MirrorPrefix() => Mirrored ? Oc2Loc.T("[좌우 반대] ") : "";
        private TextMeshProUGUI _timer, _target, _banner, _hint, _net;
        private readonly TextMeshProUGUI[] _names = new TextMeshProUGUI[2];
        private readonly TextMeshProUGUI[] _scores = new TextMeshProUGUI[2];
        private readonly RectTransform[] _bars = new RectTransform[2];
        private RectTransform _intro, _result, _pause, _bannerRoot;
        private TextMeshProUGUI _introJoin, _resultTitle, _resultScores, _resultHint;
        private Button _resultPrimary, _resultSecondary;
        private TextMeshProUGUI _resultPrimaryLabel, _resultSecondaryLabel;
        private Action _onPrimary, _onSecondary, _onResume, _onQuit;
        private float _bannerUntil;
        private int _lastCountdown = -1;
        private readonly List<(TextMeshProUGUI text, Vector3 world, float born)> _popups = new List<(TextMeshProUGUI, Vector3, float)>();
        private Camera _camera;

        public static MinigameHudView Create(Oc2AssetCatalog catalog, MinigameSpec spec, Camera cam)
        {
            var go = new GameObject("MinigameHud");
            Oc2UiFactory.EnsureOverlayCanvas(go, 40);
            var hud = go.AddComponent<MinigameHudView>();
            hud._catalog = catalog;
            hud._spec = spec;
            hud._camera = cam;
            hud.Build();
            return hud;
        }

        private void Build()
        {
            var root = transform;
            var top = Oc2UiFactory.CreatePanel("TimerPanel", root, _catalog, Oc2Palette.HudPanelNavy, new Vector2(260f, 110f), new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -70f));
            _timer = Oc2UiFactory.CreateText("Timer", top, _catalog, "3:00", 54f, Oc2Palette.HudTextLight);
            _timer.rectTransform.offsetMin = new Vector2(8f, 26f);
            _target = Oc2UiFactory.CreateText("Target", top, _catalog, Oc2Loc.T("목표 {0}점", _spec.targetScore), 22f, Oc2Palette.HudTextMuted);
            _target.rectTransform.offsetMax = new Vector2(-8f, -72f);

            for (int s = 0; s < 2; s++)
            {
                float sx = s == 0 ? 1f : -1f;
                var anchor = new Vector2(s == 0 ? 0f : 1f, 1f);
                var chip = Oc2UiFactory.CreatePanel($"Chip_P{s + 1}", root, _catalog, Oc2Palette.HudPanelSlate, new Vector2(420f, 120f), anchor, anchor, new Vector2(sx * 240f, -80f));
                var stripe = Oc2UiFactory.CreatePanel("Stripe", chip, null, MgVisuals.SlotColors[s], new Vector2(14f, 100f), new Vector2(s == 0 ? 0f : 1f, 0.5f), new Vector2(s == 0 ? 0f : 1f, 0.5f), new Vector2(sx * 16f, 0f));
                stripe.GetComponent<Image>().sprite = null;
                _names[s] = Oc2UiFactory.CreateText("Name", chip, _catalog, $"P{s + 1}", 24f, Oc2Palette.HudTextLight, s == 0 ? TextAlignmentOptions.TopLeft : TextAlignmentOptions.TopRight);
                _names[s].rectTransform.offsetMin = new Vector2(36f, 8f);
                _names[s].rectTransform.offsetMax = new Vector2(-36f, -10f);
                _scores[s] = Oc2UiFactory.CreateText("Score", chip, _catalog, "0", 52f, Oc2Palette.HudTextLight, s == 0 ? TextAlignmentOptions.BottomLeft : TextAlignmentOptions.BottomRight);
                _scores[s].rectTransform.offsetMin = new Vector2(36f, 18f);
                _scores[s].rectTransform.offsetMax = new Vector2(-36f, -10f);
                var barBg = Oc2UiFactory.CreatePanel("BarBg", chip, null, new Color(0f, 0f, 0f, 0.35f), new Vector2(360f, 10f), new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 12f));
                barBg.GetComponent<Image>().sprite = null;
                _bars[s] = Oc2UiFactory.CreatePanel("Bar", barBg, null, MgVisuals.SlotColors[s], new Vector2(0f, 10f), new Vector2(s == 0 ? 0f : 1f, 0.5f), new Vector2(s == 0 ? 0f : 1f, 0.5f), Vector2.zero);
                _bars[s].pivot = new Vector2(s == 0 ? 0f : 1f, 0.5f);
                _bars[s].GetComponent<Image>().sprite = null;
            }

            _bannerRoot = Oc2UiFactory.CreatePanel("Banner", root, null, new Color(0f, 0f, 0f, 0f), new Vector2(1200f, 220f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 120f));
            _banner = Oc2UiFactory.CreateText("BannerText", _bannerRoot, _catalog, "", 110f, Oc2Palette.HudParchment);
            _bannerRoot.gameObject.SetActive(false);

            var hintPanel = Oc2UiFactory.CreatePanel("HintPanel", root, _catalog, Oc2Palette.HudPanelWarmDark, new Vector2(1100f, 64f), new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 56f));
            _hint = Oc2UiFactory.CreateText("Hint", hintPanel, _catalog, "", 26f, Oc2Palette.HudTextLight);

            var netPanel = Oc2UiFactory.CreatePanel("NetPanel", root, null, new Color(0f, 0f, 0f, 0.35f), new Vector2(300f, 40f), new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(-170f, 30f));
            netPanel.GetComponent<Image>().sprite = null;
            _net = Oc2UiFactory.CreateText("Net", netPanel, _catalog, "", 20f, Oc2Palette.HudTextMuted, TextAlignmentOptions.Right, false);
            netPanel.gameObject.SetActive(false);

            BuildIntro(root);
            BuildResult(root);
            BuildPause(root);
        }

        private void BuildIntro(Transform root)
        {
            _intro = Oc2UiFactory.CreatePanel("Intro", root, _catalog, Oc2Palette.HudCardCream, new Vector2(980f, 470f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -10f));
            var title = Oc2UiFactory.CreateText("Title", _intro, _catalog, _spec.TitleKo, 58f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Top, false);
            title.rectTransform.offsetMax = new Vector2(-20f, -26f);
            var rule = Oc2UiFactory.CreateText("Rule", _intro, _catalog, RuleLine(), 30f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Top, false);
            rule.rectTransform.offsetMax = new Vector2(-20f, -120f);
            rule.textWrappingMode = TextWrappingModes.Normal;
            var controls = _introControls = Oc2UiFactory.CreateText("Controls", _intro, _catalog, "", 26f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Center, false);
            controls.rectTransform.offsetMin = new Vector2(20f, 120f);
            controls.rectTransform.offsetMax = new Vector2(-20f, -230f);
            controls.textWrappingMode = TextWrappingModes.Normal;
            string diff = _spec.difficulty switch { MgDifficulty.Easy => Oc2Loc.T("하"), MgDifficulty.Normal => Oc2Loc.T("중"), _ => Oc2Loc.T("상") };
            var rules = Oc2UiFactory.CreateText("Frame", _intro, _catalog, Oc2Loc.T("3분 · 목표 {0}점에 먼저 닿으면 즉시 승리 · AI 난이도 {1}", _spec.targetScore, diff), 24f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Bottom, false);
            rules.rectTransform.offsetMin = new Vector2(20f, 72f);
            _introJoin = Oc2UiFactory.CreateText("Join", _intro, _catalog, "", 24f, Oc2Palette.StatusEmerald, TextAlignmentOptions.Bottom, false);
            _introJoin.rectTransform.offsetMin = new Vector2(20f, 26f);
            _intro.gameObject.SetActive(false);
        }

        private TextMeshProUGUI _introControls;
        private bool _showJoin;
        private bool _padGuide;
        private int _keysVersion = -1;
        private string _sourceHint, _displayHint;

        public void ShowJoinLine() { _showJoin = true; RefreshControls(); }

        private void RefreshControls()
        {
            _keysVersion = GameKeys.Version;
            _padGuide = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            _sourceHint = null;
            var layout = GameKeys.PlayerLayout(Oc2GameSession.PrimaryKeyboardScheme, true);
            var (a, y, b) = MinigameCatalog.ControlsKo(_spec.family);
            var parts = new List<string> { _padGuide ? Oc2Loc.T("스틱 이동") : Oc2Loc.T("{0} 이동", GameKeys.MovementLabel(layout)) };
            if (a != null) parts.Add("A " + a);
            if (y != null) parts.Add("Y " + y);
            if (b != null) parts.Add("B " + b);
            // Only replace the authored button tokens, never a player's chosen key a second time.
            for (int i = 1; i < parts.Count; i++) parts[i] = FormatButtons(parts[i]);
            _introControls.text = string.Join("   ·   ", parts);
            _intro.Find("Rule").GetComponent<TextMeshProUGUI>().text = FormatButtons(RuleLine());
            if (_showJoin) _introJoin.text = Oc2Loc.T("2P 참가: {0} 또는 두 번째 패드의 A",
                GameKeys.Label(GameKeys.PlayerLayout(Oc2GameSession.SecondaryKeyboardScheme, true), GameAction.Interact));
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
            _result = Oc2UiFactory.CreatePanel("Result", root, _catalog, Oc2Palette.HudCardCream, new Vector2(860f, 470f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            _resultTitle = Oc2UiFactory.CreateText("Title", _result, _catalog, "", 62f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Top, false);
            _resultTitle.rectTransform.offsetMax = new Vector2(-20f, -30f);
            _resultScores = Oc2UiFactory.CreateText("Scores", _result, _catalog, "", 40f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Center, false);
            _resultScores.rectTransform.offsetMin = new Vector2(20f, 150f);
            _resultScores.rectTransform.offsetMax = new Vector2(-20f, -130f);
            _resultScores.richText = true;
            _resultPrimary = Oc2UiFactory.CreateButton("Primary", _result, _catalog, Oc2Loc.T("한 판 더"), 30f, Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight,
                new Vector2(300f, 76f), new Vector2(0.5f, 0f), new Vector2(-170f, 92f), () => _onPrimary?.Invoke());
            _resultSecondary = Oc2UiFactory.CreateButton("Secondary", _result, _catalog, Oc2Loc.T("월드맵으로"), 30f, Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight,
                new Vector2(300f, 76f), new Vector2(0.5f, 0f), new Vector2(170f, 92f), () => _onSecondary?.Invoke());
            _resultPrimaryLabel = _resultPrimary.GetComponentInChildren<TextMeshProUGUI>();
            _resultSecondaryLabel = _resultSecondary.GetComponentInChildren<TextMeshProUGUI>();
            _resultHint = Oc2UiFactory.CreateText("Hint", _result, _catalog, "", 20f, Oc2Palette.HudTextEspresso, TextAlignmentOptions.Bottom, false);
            _resultHint.rectTransform.offsetMin = new Vector2(20f, 14f);
            _result.gameObject.SetActive(false);
        }

        private void BuildPause(Transform root)
        {
            _pause = Oc2UiFactory.CreatePanel("Pause", root, _catalog, Oc2Palette.HudPanelNavy, new Vector2(740f, 410f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            var t = Oc2UiFactory.CreateText("Title", _pause, _catalog, Oc2Loc.T("일시정지"), 48f, Oc2Palette.HudTextLight, TextAlignmentOptions.Top, false);
            t.rectTransform.offsetMax = new Vector2(-20f, -30f);
            Oc2UiFactory.CreateButton("Resume", _pause, _catalog, Oc2Loc.T("계속하기"), 30f, Oc2Palette.StatusEmerald, Oc2Palette.HudTextLight,
                new Vector2(380f, 76f), new Vector2(0.5f, 0.5f), new Vector2(0f, 35f), () => _onResume?.Invoke());
            Oc2UiFactory.CreateButton("Quit", _pause, _catalog, Oc2Loc.T("미니게임 나가기"), 30f, Oc2Palette.StatusDanger, Oc2Palette.HudTextLight,
                new Vector2(380f, 76f), new Vector2(0.5f, 0.5f), new Vector2(0f, -131f), () => _onQuit?.Invoke());
            KeyboardSettingsView.Attach(_pause, _catalog, ControlPage.Minigame, new Vector2(.5f, .5f),
                new Vector2(0f, -48f), new Vector2(380f, 66f), RefreshControls);
            _pause.gameObject.SetActive(false);
        }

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

        public void ShowBanner(string text, Color color, float seconds)
        {
            _banner.text = text;
            _banner.color = color;
            _bannerRoot.gameObject.SetActive(true);
            _bannerUntil = Time.unscaledTime + seconds;
        }

        public void Popup(string text, Vector3 world, Color color)
        {
            if (_camera == null) return;
            var t = Oc2UiFactory.CreateText("Popup", transform, _catalog, text, 40f, color);
            var rt = t.rectTransform;
            rt.anchorMin = rt.anchorMax = Vector2.zero;
            rt.sizeDelta = new Vector2(240f, 60f);
            _popups.Add((t, world, Time.unscaledTime));
        }

        /// <summary>Per-frame refresh from the frame being shown.</summary>
        public void Render(MgFrame f, MgGame game, int localSlot, ResultRole role, Action primary, Action secondary)
        {
            if (_keysVersion != GameKeys.Version || _padGuide != (Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad)) RefreshControls();
            int ticks = f.phaseTicksLeft;
            bool playing = f.phase == MgPhase.Playing || f.phase == MgPhase.SuddenDeath;
            if (playing || f.phase == MgPhase.Result)
            {
                int secs = Mathf.CeilToInt(ticks / (float)MgRules.TickRate);
                _timer.text = f.phase == MgPhase.Result ? Oc2Loc.T("끝") : $"{secs / 60}:{secs % 60:00}";
                _timer.color = f.phase == MgPhase.SuddenDeath ? Oc2Palette.StatusAmber : secs <= 10 && playing ? Oc2Palette.StatusDanger : Oc2Palette.HudTextLight;
                _target.text = f.phase == MgPhase.SuddenDeath ? Oc2Loc.T("연장 — 먼저 득점하면 승리") : Oc2Loc.T("목표 {0}점", _spec.targetScore);
            }
            else
            {
                _timer.text = "3:00";
                _timer.color = Oc2Palette.HudTextLight;
            }
            for (int s = 0; s < 2; s++)
            {
                _scores[s].text = f.score[s].ToString();
                float k = Mathf.Clamp01(f.score[s] / (float)Mathf.Max(1, _spec.targetScore));
                _bars[s].sizeDelta = new Vector2(360f * k, 10f);
            }

            _intro.gameObject.SetActive(f.phase == MgPhase.Intro);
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
            else if (f.phase == MgPhase.Intro) _lastCountdown = -1;

            string sourceHint = playing ? MirrorPrefix() + (game.HudHint(f, localSlot) ?? "") : f.phase == MgPhase.Result ? "" : RuleLine();
            if (_sourceHint != sourceHint)
            {
                _sourceHint = sourceHint;
                _displayHint = FormatButtons(sourceHint);
            }
            _hint.text = _displayHint;

            bool showResult = f.phase == MgPhase.Result;
            if (showResult && !_result.gameObject.activeSelf) FillResult(f, localSlot, role);
            _result.gameObject.SetActive(showResult);
            _onPrimary = primary;
            _onSecondary = secondary;

            if (_bannerRoot.gameObject.activeSelf && Time.unscaledTime > _bannerUntil) _bannerRoot.gameObject.SetActive(false);
            UpdatePopups();
        }

        public void RefreshResultRole(MgFrame f, int localSlot, ResultRole role) => FillResult(f, localSlot, role);

        private void FillResult(MgFrame f, int localSlot, ResultRole role)
        {
            string who(int s) => _names[s].text;
            switch (f.outcome)
            {
                case MgOutcome.Draw: _resultTitle.text = Oc2Loc.T("무승부!"); break;
                case MgOutcome.Forfeit: _resultTitle.text = Oc2Loc.T("{0} 기권승", who(f.winner)); break;
                default:
                    _resultTitle.text = f.winner == localSlot && role != ResultRole.Local ? Oc2Loc.T("승리!") : Oc2Loc.T("{0} 승리!", who(Mathf.Max(0, (int)f.winner)));
                    break;
            }
            string c0 = ColorUtility.ToHtmlStringRGB(MgVisuals.SlotColors[0]), c1 = ColorUtility.ToHtmlStringRGB(MgVisuals.SlotColors[1]);
            string crown0 = f.winner == 0 ? "★ " : "", crown1 = f.winner == 1 ? "★ " : "";
            _resultScores.text = $"<color=#{c0}>{crown0}{who(0)}  {f.score[0]}</color>\n<color=#{c1}>{crown1}{who(1)}  {f.score[1]}</color>";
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
        }

        private void UpdatePopups()
        {
            for (int i = _popups.Count - 1; i >= 0; i--)
            {
                var (t, world, born) = _popups[i];
                float age = Time.unscaledTime - born;
                if (t == null || age > 1.1f)
                {
                    if (t != null) Destroy(t.gameObject);
                    _popups.RemoveAt(i);
                    continue;
                }
                Vector3 sp = _camera.WorldToScreenPoint(world + Vector3.up * (1.6f + age * 1.2f));
                var canvasScale = transform.localScale.x;
                t.rectTransform.anchoredPosition = new Vector2(sp.x, sp.y) / Mathf.Max(0.01f, canvasScale);
                var c = t.color;
                c.a = 1f - Mathf.Clamp01((age - 0.6f) / 0.5f);
                t.color = c;
            }
        }

        private static void PlaySfx(string key)
        {
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx(key);
        }
    }
}
