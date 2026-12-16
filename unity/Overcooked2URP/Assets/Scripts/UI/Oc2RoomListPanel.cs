using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// 방 목록 한 줄의 표시 데이터. 로비 API에서 가져온 값은 코드팀이 이
    /// 구조체로 변환해 Oc2RoomListPanel.SetRooms에 넘긴다. 패널은 이 값만
    /// 보고 화면을 그린다.
    /// </summary>
    public readonly struct Oc2RoomListEntry
    {
        public readonly string RoomId;
        public readonly string RoomName;
        public readonly string HostName;
        public readonly string StageName;
        public readonly int Players;
        public readonly int MaxPlayers;

        public Oc2RoomListEntry(string roomId, string roomName, string hostName, string stageName, int players, int maxPlayers)
        {
            RoomId = roomId;
            RoomName = roomName;
            HostName = hostName;
            StageName = stageName;
            Players = players;
            MaxPlayers = maxPlayers;
        }
    }

    /// <summary>
    /// 방 목록 로비. 코드 입력 없이 방을 만들거나(왼쪽 패널) 목록에서 방을
    /// 골라 참가(오른쪽 패널 아래 참가 버튼)하는 화면이다.
    /// Oc2FrontMenu를 재사용하지 않는다. 목록과 스크롤이 필요해 그 껍데기와
    /// 포커스·입력 방식을 이 클래스 안에 그대로 재현한다. 로비 API는 모르고
    /// 생성자 콜백만으로 동작한다.
    /// </summary>
    public sealed class Oc2RoomListPanel
    {
        private static readonly Vector2 Top = new Vector2(0.5f, 1f);
        private static readonly Vector2 LeftCenter = new Vector2(0f, 0.5f);

        // 방 행 하나의 참조 묶음. 행은 Content 아래 풀(pool)로 미리 만들어
        // SetRooms가 앞쪽 행부터 켜고 채운다.
        private sealed class RoomRow
        {
            public readonly Button Button;
            public readonly Image Background;
            public readonly TextMeshProUGUI NameText;
            public readonly TextMeshProUGUI PlayersText;
            public readonly TextMeshProUGUI HostText;
            public readonly TextMeshProUGUI StageText;
            public readonly GameObject Marker;
            public int ControlIndex;

            public RoomRow(Button button, TextMeshProUGUI nameText, TextMeshProUGUI playersText,
                TextMeshProUGUI hostText, TextMeshProUGUI stageText, GameObject marker, int controlIndex)
            {
                Button = button;
                Background = button.GetComponent<Image>();
                NameText = nameText;
                PlayersText = playersText;
                HostText = hostText;
                StageText = stageText;
                Marker = marker;
                ControlIndex = controlIndex;
            }
        }

        // 왼쪽 액션 행과 참가 버튼이 Register에 넘길 시각 정보 묶음.
        private sealed class ActionVisual
        {
            public readonly Button Button;
            public readonly TextMeshProUGUI Label;
            public readonly RawImage Icon;
            public readonly Color BaseColor;
            public readonly Color FocusColor;

            public ActionVisual(Button button, TextMeshProUGUI label, RawImage icon, Color baseColor, Color focusColor)
            {
                Button = button;
                Label = label;
                Icon = icon;
                BaseColor = baseColor;
                FocusColor = focusColor;
            }
        }

        private readonly Oc2AssetCatalog _catalog;
        private readonly Action _onCreateRoom;
        private readonly Action _onRefresh;
        private readonly Action<string> _onJoin;
        private readonly Action _onBack;
        private readonly Action<string> _onJoinCode;
        private readonly RectTransform _rows;
        private readonly TextMeshProUGUI _prompt;
        private readonly TextMeshProUGUI _statusLabel;
        // 코드팀 통합: 방 이름 입력란 (작업 지시 "로비 이름 입력 포함").
        private readonly TMP_InputField _nameField;
        private readonly Button _refreshButton;
        // 코드로 참가: 방 코드 입력란과 버튼. 목록에 안 뜨는 방도 코드로 들어갈 수 있다.
        private readonly TMP_InputField _codeField;
        private readonly Button _codeJoinButton;
        private readonly Button _joinButton;
        private readonly RectTransform _listPanel;
        private readonly RectTransform _content;
        private readonly ScrollRect _scrollRect;
        private readonly TextMeshProUGUI _emptyLabel;
        private readonly Texture _iconSheet;
        private readonly List<Selectable> _controls = new List<Selectable>();
        private readonly List<Color> _rowBaseColors = new List<Color>();
        private readonly List<Color> _rowFocusColors = new List<Color>();
        private readonly List<TextMeshProUGUI> _actionLabels = new List<TextMeshProUGUI>();
        private readonly List<RawImage> _actionIcons = new List<RawImage>();
        private readonly List<GameObject> _markers = new List<GameObject>();
        private readonly List<RoomRow> _roomRows = new List<RoomRow>();
        private readonly List<Oc2RoomListEntry> _entries = new List<Oc2RoomListEntry>();
        private int _selection = -1;
        private int _heldDirection;
        private int _openedFrame;
        private int _selectedRoomSlot = -1;
        private bool _padPrompt;
        private bool _loading;
        private string _statusText = string.Empty;

        public GameObject Root { get; }
        public bool Visible => Root.activeSelf;

        // 코드팀 통합: 방 이름 입력란의 현재 텍스트. 비어 있으면 자동으로 이름이 생성된다.
        public string RoomName => _nameField != null ? _nameField.text : string.Empty;

        public Oc2RoomListPanel(Transform parent, Action onCreateRoom, Action onRefresh, Action<string> onJoin, Action onBack,
            Action<string> onJoinCode = null)
        {
            _catalog = Oc2AssetCatalog.LoadDefault();
            _onCreateRoom = onCreateRoom;
            _onRefresh = onRefresh;
            _onJoin = onJoin;
            _onBack = onBack;
            _onJoinCode = onJoinCode;
            _iconSheet = Resources.Load<Texture2D>("Sprites/service_action_icons");
            Root = new GameObject("RoomListMenu", typeof(RectTransform));
            var root = (RectTransform)Root.transform;
            root.SetParent(parent, false);
            root.anchorMin = Vector2.zero;
            root.anchorMax = Vector2.one;
            root.offsetMin = root.offsetMax = Vector2.zero;

            var scrim = Root.AddComponent<Image>();
            scrim.color = Oc2RoomListStyle.ScrimColor;
            scrim.raycastTarget = false;

            RectTransform rows;
            TextMeshProUGUI prompt;
            CreateLeftPanel(root, out rows, out prompt);
            _rows = rows;
            _prompt = prompt;
            var hostVisual = CreateLeftActionVisual("HostRoom", Oc2Loc.T("방 만들기"),
                () => { if (Visible) _onCreateRoom?.Invoke(); });
            // 코드팀 통합: hostVisual 다음, refreshVisual 전에 만들어 시각 순서를
            // 방 만들기 → 방 이름 입력 → 새로고침 → 상태 → 뒤로 가기로 한다.
            _nameField = CreateNameField();
            var refreshVisual = CreateLeftActionVisual("RefreshRoom", Oc2Loc.T("새로고침"),
                () => { if (Visible) _onRefresh?.Invoke(); });
            _refreshButton = refreshVisual.Button;
            _codeField = CreateCodeField();
            var codeJoinVisual = CreateLeftActionVisual("JoinByCode", Oc2Loc.T("코드로 참가"),
                () => { if (Visible) JoinByCode(); });
            _codeJoinButton = codeJoinVisual.Button;
            _codeJoinButton.interactable = false;
            _codeField.onValueChanged.AddListener(_ => RefreshCodeJoinState());
            _codeField.onSubmit.AddListener(_ => { if (Visible) JoinByCode(); });
            bool codeAvailable = _onJoinCode != null;
            _codeField.gameObject.SetActive(codeAvailable);
            _codeJoinButton.gameObject.SetActive(codeAvailable);

            _statusLabel = Oc2UiFactory.CreateText("RoomStatus", _rows, _catalog, string.Empty,
                Oc2RoomListStyle.StatusFontSize, Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, false);
            _statusLabel.textWrappingMode = TextWrappingModes.Normal;
            _statusLabel.raycastTarget = false;
            _statusLabel.gameObject.AddComponent<LayoutElement>().preferredHeight = Oc2RoomListStyle.StatusPreferredHeight;

            // 뒤로 가기는 화면 순서상 세 번째 행이지만 포커스 순서는 목록 뒤에
            // 둔다. 그래서 시각 요소만 먼저 만들고 등록은 마지막에 한다.
            var backVisual = CreateLeftActionVisual("Back", Oc2Loc.T("뒤로 가기"),
                () => { if (Visible) _onBack?.Invoke(); });

            RegisterAction(hostVisual);
            // 코드팀 통합: 방 이름 입력란을 방 만들기 다음, 새로고침 전에 등록한다.
            Register(_nameField, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.FocusColor, null, null, null, Oc2RoomListStyle.ActionRowHeight);
            RegisterAction(refreshVisual);
            Register(_codeField, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.FocusColor, null, null, null, Oc2RoomListStyle.ActionRowHeight);
            RegisterAction(codeJoinVisual);

            RectTransform content;
            ScrollRect scrollRect;
            TextMeshProUGUI emptyLabel;
            var listPanel = CreateListPanel(root, out content, out scrollRect, out emptyLabel);
            _listPanel = listPanel;
            _content = content;
            _scrollRect = scrollRect;
            _emptyLabel = emptyLabel;
            for (int slot = 0; slot < Oc2RoomListStyle.MaxVisibleRooms; slot++)
                CreateRoomRow(slot);

            var joinVisual = CreateJoinButton();
            _joinButton = joinVisual.Button;
            _joinButton.interactable = false;
            RegisterAction(joinVisual);
            RegisterAction(backVisual);
            Root.SetActive(false);
        }

        public void SetVisible(bool visible)
        {
            if (Visible == visible) return;

            Root.SetActive(visible);
            if (!visible) return;

            _openedFrame = Time.frameCount;
            Oc2PadInput.TryReadAnyPad(out var pad);
            _heldDirection = ReadPadDirection(pad.move.y);
            SetFocus(IsAvailable(_selection) ? _selection : FindNext(-1, 1));
            if (TrySlotForControl(_selection, out int slot)) EnsureScrollVisibleForSlot(slot);
            RefreshPrompt();
        }

        public void SetRooms(IReadOnlyList<Oc2RoomListEntry> rooms)
        {
            _entries.Clear();
            int count = rooms == null ? 0 : Mathf.Min(rooms.Count, Oc2RoomListStyle.MaxVisibleRooms);
            for (int i = 0; i < count; i++) _entries.Add(rooms[i]);

            for (int slot = 0; slot < _roomRows.Count; slot++)
            {
                var row = _roomRows[slot];
                if (slot >= count)
                {
                    row.Button.gameObject.SetActive(false);
                    continue;
                }
                var entry = _entries[slot];
                row.Button.gameObject.SetActive(true);
                row.NameText.text = entry.RoomName ?? string.Empty;
                row.PlayersText.text = entry.Players + "/" + entry.MaxPlayers;
                row.HostText.text = entry.HostName ?? string.Empty;
                row.StageText.text = entry.StageName ?? string.Empty;
                row.Button.interactable = !IsFull(entry);
            }

            if (_selectedRoomSlot >= count ||
                (_selectedRoomSlot >= 0 && IsFull(_entries[_selectedRoomSlot])))
                _selectedRoomSlot = -1;
            _emptyLabel.gameObject.SetActive(count == 0 && !_loading);

            if (!Visible) return;
            LayoutRebuilder.ForceRebuildLayoutImmediate(_content);
            RepairFocus();
            if (TrySlotForControl(_selection, out int focusedSlot)) EnsureScrollVisibleForSlot(focusedSlot);
            ApplyFocusVisuals();
        }

        public void SetStatus(string text)
        {
            _statusText = text ?? string.Empty;
            if (!_loading) _statusLabel.text = _statusText;
        }

        public void SetLoading(bool loading)
        {
            _loading = loading;
            _refreshButton.interactable = !loading;
            _statusLabel.text = loading ? Oc2Loc.T("불러오는 중…") : _statusText;
            _emptyLabel.gameObject.SetActive(_entries.Count == 0 && !_loading);
            if (!Visible) return;
            RepairFocus();
            ApplyFocusVisuals();
        }

        public void RefreshPrompt()
        {
            _padPrompt = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            _prompt.text = _padPrompt ? Oc2Loc.T("↑↓ 이동   A 선택   B 뒤로") : Oc2Loc.T("↑↓ 이동   Enter 선택   Esc 뒤로");
        }

        public void HandleInput(Action back)
        {
            if (!Visible || _openedFrame == Time.frameCount) return;
            var keyboard = UnityEngine.InputSystem.Keyboard.current;
            Oc2PadInput.TryReadAnyPad(out var pad);
            bool backwards = pad.backPressed || (keyboard != null && keyboard.escapeKey.wasPressedThisFrame);
            if (backwards)
            {
                if (TryFocusedInputField(out TMP_InputField focused))
                {
                    focused.DeactivateInputField();
                    return;
                }
                back?.Invoke();
                return;
            }

            if (_padPrompt != (Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad))
                RefreshPrompt();

            if (TryFocusedInputField(out _)) return;
            int direction = ReadPadDirection(pad.move.y);
            int step = direction != _heldDirection ? direction : 0;
            _heldDirection = direction;
            if (keyboard != null)
            {
                if (keyboard.upArrowKey.wasPressedThisFrame) step = -1;
                else if (keyboard.downArrowKey.wasPressedThisFrame) step = 1;
            }

            if (step != 0)
            {
                SetFocus(FindNext(_selection, step));
                if (TrySlotForControl(_selection, out int slot)) EnsureScrollVisibleForSlot(slot);
            }
            bool confirm = pad.confirmPressed || (keyboard != null &&
                (keyboard.enterKey.wasPressedThisFrame || keyboard.numpadEnterKey.wasPressedThisFrame ||
                 keyboard.spaceKey.wasPressedThisFrame));
            if (!confirm || !IsAvailable(_selection)) return;
            if (_controls[_selection] is Button button) button.onClick.Invoke();
            else if (_controls[_selection] is TMP_InputField code) code.ActivateInputField();
        }

        // Oc2FrontMenu 생성자의 왼쪽 패널 껍데기를 그대로 재현한다.
        private RectTransform CreateLeftPanel(Transform root, out RectTransform rows, out TextMeshProUGUI prompt)
        {
            var pane = Oc2UiFactory.CreatePanel("MenuPanel", root, _catalog, Oc2RoomListStyle.PanelColor,
                new Vector2(Oc2RoomListStyle.LeftPanelWidth, Oc2RoomListStyle.LeftPanelHeight),
                LeftCenter, LeftCenter, new Vector2(Oc2RoomListStyle.LeftPanelX, 0f));
            pane.pivot = LeftCenter;
            Oc2UiFactory.SetServicePanel(pane.GetComponent<Image>());
            var mast = Oc2UiFactory.CreatePanel("BellMasthead", pane, null, Color.white,
                Vector2.zero, new Vector2(0f, 1f), Vector2.one, Vector2.zero);
            mast.offsetMin = new Vector2(Oc2RoomListStyle.MastheadOffsetMinX, Oc2RoomListStyle.MastheadOffsetMinY);
            mast.offsetMax = new Vector2(Oc2RoomListStyle.MastheadOffsetMaxX, Oc2RoomListStyle.MastheadOffsetMaxY);
            var artwork = mast.GetComponent<Image>();
            artwork.sprite = Resources.Load<Sprite>("Sprites/service_bell_header");
            artwork.type = Image.Type.Simple;
            artwork.raycastTarget = false;
            Oc2PanelEntrance.Attach(pane, new Vector2(-32f, 0f));
            pane.GetComponent<Image>().raycastTarget = false;

            var heading = Oc2UiFactory.CreateText("Heading", pane, _catalog, Oc2Loc.T("방 목록"),
                Oc2RoomListStyle.TitleFontSize, Oc2RoomListStyle.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            PinRow(heading.rectTransform, Oc2RoomListStyle.TitleTop, Oc2RoomListStyle.TitleHeight, Oc2RoomListStyle.TitleInset);
            heading.rectTransform.offsetMax -= new Vector2(Oc2RoomListStyle.TitleRightExtraMargin, 0f);
            heading.enableAutoSizing = true;
            heading.fontSizeMin = Oc2RoomListStyle.TitleFontMin;
            heading.fontSizeMax = Oc2RoomListStyle.TitleFontMax;
            heading.raycastTarget = false;

            var rule = Oc2UiFactory.CreatePanel("HeadingRule", pane, null, Oc2RoomListStyle.AccentGold,
                new Vector2(Oc2RoomListStyle.RuleWidth, Oc2RoomListStyle.RuleHeight),
                new Vector2(0f, 1f), new Vector2(0f, 1f),
                new Vector2(Oc2RoomListStyle.RuleX, Oc2RoomListStyle.RuleY));
            rule.GetComponent<Image>().raycastTarget = false;

            var rowContainer = new GameObject("Actions", typeof(RectTransform), typeof(VerticalLayoutGroup));
            rows = (RectTransform)rowContainer.transform;
            rows.SetParent(pane, false);
            PinRow(rows, Oc2RoomListStyle.RowsTop, Oc2RoomListStyle.RowsHeight, Oc2RoomListStyle.RowsInset);
            var layout = rowContainer.GetComponent<VerticalLayoutGroup>();
            layout.spacing = Oc2RoomListStyle.RowsSpacing;
            layout.childAlignment = TextAnchor.UpperLeft;
            layout.childControlWidth = layout.childControlHeight = true;
            layout.childForceExpandWidth = true;
            layout.childForceExpandHeight = false;

            prompt = Oc2UiFactory.CreateText("Controls", pane, _catalog, string.Empty,
                Oc2RoomListStyle.PromptFontSize, Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, false);
            PinRow(prompt.rectTransform, Oc2RoomListStyle.PromptTop, Oc2RoomListStyle.PromptHeight, Oc2RoomListStyle.PromptInset);
            prompt.raycastTarget = false;
            return pane;
        }

        // Oc2FrontMenu.AddAction의 시각 부분을 그대로 재현한다. 포커스
        // 등록은 RegisterAction이 따로 맡아 등록 순서를 바꿀 수 있게 한다.
        private ActionVisual CreateLeftActionVisual(string name, string label, Action action)
        {
            var button = Oc2UiFactory.CreateButton(name, _rows, _catalog, label,
                Oc2RoomListStyle.ActionFontSize, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.HudTextLight,
                new Vector2(Oc2RoomListStyle.ActionRowWidth, Oc2RoomListStyle.ActionRowHeight), Top, Vector2.zero,
                () => { if (Visible) action(); });
            DisableFactoryFocusArt(button);
            var rowLabel = button.GetComponentInChildren<TextMeshProUGUI>(true);
            rowLabel.alignment = TextAlignmentOptions.MidlineLeft;
            rowLabel.rectTransform.offsetMin = new Vector2(Oc2RoomListStyle.ActionLabelLeftInset, 5f);
            rowLabel.rectTransform.offsetMax = new Vector2(-Oc2RoomListStyle.ActionLabelRightInset, -5f);
            rowLabel.raycastTarget = false;
            var icon = new GameObject("ActionIcon", typeof(RectTransform), typeof(RawImage)).GetComponent<RawImage>();
            icon.rectTransform.SetParent(button.transform, false);
            icon.rectTransform.anchorMin = icon.rectTransform.anchorMax = new Vector2(0f, 0.5f);
            icon.rectTransform.anchoredPosition = new Vector2(Oc2RoomListStyle.ActionIconX, 0f);
            icon.rectTransform.sizeDelta = Vector2.one * Oc2RoomListStyle.ActionIconSize;
            icon.texture = _iconSheet;
            icon.uvRect = new Rect(ActionIcon(name) / (float)Oc2RoomListStyle.IconSheetColumns, 0f,
                1f / Oc2RoomListStyle.IconSheetColumns, 1f);
            icon.raycastTarget = false;
            return new ActionVisual(button, rowLabel, icon, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.FocusColor);
        }

        private void RegisterAction(ActionVisual visual)
        {
            Register(visual.Button, visual.BaseColor, visual.FocusColor, visual.Label, visual.Icon, null,
                Oc2RoomListStyle.ActionRowHeight);
        }

        // 코드팀 통합: 방 이름 입력란. 작업 지시 "로비 이름 입력 포함"에 따른 것으로,
        // 디자인 명세 §8의 "방 이름 지정 UI는 만들지 않는다"와 달리 지시가 우선한다.
        // 생성자 시그니처는 바꾸지 않고, 방 만들기 콜백이 RoomName 프로퍼티로 값을 읽는다.
        private TMP_InputField CreateNameField()
        {
            var row = Oc2UiFactory.CreatePanel("RoomNameInput", _rows, _catalog, Oc2RoomListStyle.RowColor,
                new Vector2(Oc2RoomListStyle.ActionRowWidth, Oc2RoomListStyle.ActionRowHeight), Top, Top, Vector2.zero);
            var input = row.gameObject.AddComponent<TMP_InputField>();
            input.targetGraphic = row.GetComponent<Image>();
            input.textViewport = row;
            input.characterLimit = 24;
            input.contentType = TMP_InputField.ContentType.Standard;
            input.textComponent = CreateFieldLabel(row, "Text", string.Empty, Oc2RoomListStyle.HudTextLight);
            input.placeholder = CreateFieldLabel(row, "Placeholder", Oc2Loc.T("방 이름 입력"), Oc2RoomListStyle.HudTextMuted);
            return input;
        }

        // 방 코드 입력란. 코드는 영문 대문자와 숫자라서, 입력하거나 붙여 넣는
        // 글자를 대문자로 바꾸고 공백과 하이픈은 버린다.
        private TMP_InputField CreateCodeField()
        {
            var row = Oc2UiFactory.CreatePanel("JoinCodeInput", _rows, _catalog, Oc2RoomListStyle.RowColor,
                new Vector2(Oc2RoomListStyle.ActionRowWidth, Oc2RoomListStyle.ActionRowHeight), Top, Top, Vector2.zero);
            var input = row.gameObject.AddComponent<TMP_InputField>();
            input.targetGraphic = row.GetComponent<Image>();
            input.textViewport = row;
            input.characterLimit = 16;
            input.contentType = TMP_InputField.ContentType.Standard;
            input.onValidateInput = (_, _, c) => c < 128 && char.IsLetterOrDigit(c) ? char.ToUpperInvariant(c) : '\0';
            input.textComponent = CreateFieldLabel(row, "Text", string.Empty, Oc2RoomListStyle.HudTextLight);
            input.placeholder = CreateFieldLabel(row, "Placeholder", Oc2Loc.T("방 코드 입력"), Oc2RoomListStyle.HudTextMuted);
            return input;
        }

        private void RefreshCodeJoinState()
        {
            _codeJoinButton.interactable = NormalizeCode(_codeField.text).Length > 0;
            if (!Visible) return;
            RepairFocus();
            ApplyFocusVisuals();
        }

        private void JoinByCode()
        {
            if (_onJoinCode == null) return;
            string code = NormalizeCode(_codeField.text);
            if (code.Length == 0) return;
            _codeField.DeactivateInputField();
            _onJoinCode(code);
        }

        private static string NormalizeCode(string code)
        {
            if (string.IsNullOrEmpty(code)) return string.Empty;
            var chars = new System.Text.StringBuilder(code.Length);
            foreach (char c in code)
                if (c < 128 && char.IsLetterOrDigit(c)) chars.Append(char.ToUpperInvariant(c));
            return chars.ToString();
        }

        private TextMeshProUGUI CreateFieldLabel(RectTransform row, string name, string text, Color color)
        {
            var label = Oc2UiFactory.CreateText(name, row, _catalog, text, 28f, color,
                TextAlignmentOptions.MidlineLeft, false);
            label.rectTransform.offsetMin = new Vector2(24f, 5f);
            label.rectTransform.offsetMax = new Vector2(-18f, -5f);
            label.raycastTarget = false;
            return label;
        }

        // CreateButton이 기본으로 붙이는 포커스 아트와 테두리를 끈다.
        // Oc2FrontMenu.AddAction이 행마다 하는 처리와 같다.
        private static void DisableFactoryFocusArt(Button button)
        {
            button.targetGraphic = button.GetComponent<Image>();
            var feedback = button.GetComponent<Oc2ButtonFeedback>();
            if (feedback != null) feedback.SetFocusArt(null);
            var focusArt = button.transform.Find("FocusArt");
            if (focusArt != null) focusArt.gameObject.SetActive(false);
            var outline = button.GetComponent<Outline>();
            if (outline != null) outline.enabled = false;
        }

        // 오른쪽 목록 패널 껍데기. 참가 버튼은 ScrollRect 밖 아래에 고정한다.
        private RectTransform CreateListPanel(Transform root, out RectTransform content,
            out ScrollRect scrollRect, out TextMeshProUGUI emptyLabel)
        {
            var panel = Oc2UiFactory.CreatePanel("RoomListPanel", root, _catalog, Oc2RoomListStyle.ListPanelColor,
                new Vector2(Oc2RoomListStyle.ListPanelWidth, Oc2RoomListStyle.ListPanelHeight),
                LeftCenter, LeftCenter, new Vector2(Oc2RoomListStyle.ListPanelX, 0f));
            panel.pivot = LeftCenter;
            Oc2PanelEntrance.Attach(panel, new Vector2(32f, 0f));

            var header = Oc2UiFactory.CreatePanel("ColumnHeader", panel, null, Oc2Palette.Hex("#000000", 0f),
                Vector2.zero, new Vector2(0f, 1f), Vector2.one, Vector2.zero);
            header.offsetMin = new Vector2(Oc2RoomListStyle.PanelInset,
                -(Oc2RoomListStyle.HeaderTopInset + Oc2RoomListStyle.HeaderHeight));
            header.offsetMax = new Vector2(-Oc2RoomListStyle.PanelInset, -Oc2RoomListStyle.HeaderTopInset);
            header.GetComponent<Image>().raycastTarget = false;
            CreateColumnText(header, "HeaderRoomName", Oc2Loc.T("방 이름"), Oc2RoomListStyle.HeaderFontSize,
                Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, 0, true, false);
            CreateColumnText(header, "HeaderPlayers", Oc2Loc.T("인원"), Oc2RoomListStyle.HeaderFontSize,
                Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.Center, 1, true, false);
            CreateColumnText(header, "HeaderHost", Oc2Loc.T("호스트"), Oc2RoomListStyle.HeaderFontSize,
                Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, 2, true, false);
            CreateColumnText(header, "HeaderStage", Oc2Loc.T("스테이지"), Oc2RoomListStyle.HeaderFontSize,
                Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, 3, true, false);

            var viewportGo = new GameObject("Viewport", typeof(RectTransform), typeof(Image), typeof(RectMask2D));
            viewportGo.transform.SetParent(panel, false);
            var viewport = (RectTransform)viewportGo.transform;
            viewport.anchorMin = Vector2.zero;
            viewport.anchorMax = Vector2.one;
            viewport.offsetMin = new Vector2(Oc2RoomListStyle.PanelInset, Oc2RoomListStyle.ViewportBottomInset);
            viewport.offsetMax = new Vector2(-Oc2RoomListStyle.PanelInset, -Oc2RoomListStyle.ViewportTopInset);
            var viewportImage = viewportGo.GetComponent<Image>();
            viewportImage.color = Oc2Palette.Hex("#000000", 0f);
            viewportImage.raycastTarget = true;
            scrollRect = viewportGo.AddComponent<ScrollRect>();
            scrollRect.horizontal = false;
            scrollRect.vertical = true;
            scrollRect.movementType = ScrollRect.MovementType.Clamped;
            scrollRect.scrollSensitivity = Oc2RoomListStyle.ScrollSensitivity;
            scrollRect.viewport = viewport;

            var contentGo = new GameObject("Content", typeof(RectTransform),
                typeof(VerticalLayoutGroup), typeof(ContentSizeFitter));
            contentGo.transform.SetParent(viewportGo.transform, false);
            content = (RectTransform)contentGo.transform;
            content.anchorMin = new Vector2(0f, 1f);
            content.anchorMax = new Vector2(1f, 1f);
            content.pivot = new Vector2(0.5f, 1f);
            content.offsetMin = new Vector2(0f, -100f);
            content.offsetMax = Vector2.zero;
            scrollRect.content = content;
            var layout = contentGo.GetComponent<VerticalLayoutGroup>();
            layout.padding = new RectOffset((int)Oc2RoomListStyle.PanelInset,
                (int)Oc2RoomListStyle.PanelInset, 0, 0);
            layout.spacing = Oc2RoomListStyle.RoomRowSpacing;
            layout.childAlignment = TextAnchor.UpperLeft;
            layout.childControlWidth = layout.childControlHeight = true;
            layout.childForceExpandWidth = true;
            layout.childForceExpandHeight = false;
            var fitter = contentGo.GetComponent<ContentSizeFitter>();
            fitter.horizontalFit = ContentSizeFitter.FitMode.Unconstrained;
            fitter.verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            emptyLabel = Oc2UiFactory.CreateText("EmptyRooms", panel, _catalog,
                Oc2Loc.T("방이 없습니다. 새로고침을 눌러 다시 확인하세요."),
                Oc2RoomListStyle.EmptyFontSize, Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.Center, false);
            emptyLabel.rectTransform.offsetMin = new Vector2(Oc2RoomListStyle.PanelInset, Oc2RoomListStyle.ViewportBottomInset);
            emptyLabel.rectTransform.offsetMax = new Vector2(-Oc2RoomListStyle.PanelInset, -Oc2RoomListStyle.ViewportTopInset);
            emptyLabel.raycastTarget = false;
            return panel;
        }

        private ActionVisual CreateJoinButton()
        {
            var button = Oc2UiFactory.CreateButton("JoinRoom", _listPanel, _catalog, Oc2Loc.T("참가"),
                Oc2RoomListStyle.JoinFontSize, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.HudTextLight,
                new Vector2(Oc2RoomListStyle.JoinWidth, Oc2RoomListStyle.JoinHeight), new Vector2(0.5f, 0f),
                new Vector2(0f, Oc2RoomListStyle.JoinBottomInset + Oc2RoomListStyle.JoinHeight * 0.5f),
                () => JoinSelectedRoom());
            DisableFactoryFocusArt(button);
            var label = button.GetComponentInChildren<TextMeshProUGUI>(true);
            label.raycastTarget = false;
            return new ActionVisual(button, label, null, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.FocusColor);
        }

        private void JoinSelectedRoom()
        {
            if (!Visible) return;
            if (_selectedRoomSlot < 0 || _selectedRoomSlot >= _entries.Count) return;
            if (IsFull(_entries[_selectedRoomSlot])) return;
            _onJoin?.Invoke(_entries[_selectedRoomSlot].RoomId);
        }

        private void CreateRoomRow(int slot)
        {
            var button = Oc2UiFactory.CreateButton("RoomRow" + slot, _content, _catalog, string.Empty,
                Oc2RoomListStyle.RoomNameFontSize, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.HudTextLight,
                new Vector2(Oc2RoomListStyle.RoomRowWidth, Oc2RoomListStyle.RoomRowHeight), Top, Vector2.zero, null);
            DisableFactoryFocusArt(button);
            button.onClick.AddListener(() => { if (Visible) OnRoomRowClicked(slot); });
            var factoryLabel = button.transform.Find("Label");
            if (factoryLabel != null) factoryLabel.gameObject.SetActive(false);

            var nameText = CreateColumnText(button.transform, "RoomName", string.Empty,
                Oc2RoomListStyle.RoomNameFontSize, Oc2RoomListStyle.HudParchment, TextAlignmentOptions.MidlineLeft, 0, false, true);
            var playersText = CreateColumnText(button.transform, "Players", string.Empty,
                Oc2RoomListStyle.PlayersFontSize, Oc2RoomListStyle.StatusEmerald, TextAlignmentOptions.Center, 1, false, true);
            var hostText = CreateColumnText(button.transform, "HostName", string.Empty,
                Oc2RoomListStyle.HostFontSize, Oc2RoomListStyle.HudTextMuted, TextAlignmentOptions.MidlineLeft, 2, false, true);
            var stageText = CreateColumnText(button.transform, "StageName", string.Empty,
                Oc2RoomListStyle.StageFontSize, Oc2RoomListStyle.HudParchment, TextAlignmentOptions.MidlineLeft, 3, false, true);

            var marker = CreateDualMarker(button.transform);
            int index = _controls.Count;
            Register(button, Oc2RoomListStyle.RowColor, Oc2RoomListStyle.FocusColor, null, null, marker,
                Oc2RoomListStyle.RoomRowHeight);
            _roomRows.Add(new RoomRow(button, nameText, playersText, hostText, stageText, marker, index));
            button.gameObject.SetActive(false);
        }

        private void OnRoomRowClicked(int slot)
        {
            SelectRoom(slot);
            EnsureScrollVisibleForSlot(slot);
        }

        // 금색 바와 오른쪽 화살표를 함께 켜는 포커스 마커. 기존 메뉴는 아이콘이
        // 있는 행에서 바를 화살표 판으로 바꾸지만, 방 행은 지시대로 둘 다 쓴다.
        private GameObject CreateDualMarker(Transform parent)
        {
            var containerGo = new GameObject("FocusMarker", typeof(RectTransform));
            var container = (RectTransform)containerGo.transform;
            container.SetParent(parent, false);
            container.anchorMin = Vector2.zero;
            container.anchorMax = Vector2.one;
            container.offsetMin = container.offsetMax = Vector2.zero;
            var bar = Oc2UiFactory.CreatePanel("FocusBar", container, null, Oc2RoomListStyle.AccentGold,
                new Vector2(Oc2RoomListStyle.FocusBarWidth, Oc2RoomListStyle.FocusBarHeight),
                LeftCenter, LeftCenter, new Vector2(Oc2RoomListStyle.FocusBarX, 0f));
            bar.GetComponent<Image>().raycastTarget = false;
            var arrow = new GameObject("Arrow", typeof(RectTransform), typeof(RawImage)).GetComponent<RawImage>();
            arrow.rectTransform.SetParent(container, false);
            arrow.rectTransform.anchorMin = arrow.rectTransform.anchorMax = new Vector2(1f, 0.5f);
            arrow.rectTransform.anchoredPosition = new Vector2(Oc2RoomListStyle.FocusArrowX, 0f);
            arrow.rectTransform.sizeDelta = Vector2.one * Oc2RoomListStyle.FocusArrowSize;
            arrow.texture = _iconSheet;
            arrow.uvRect = new Rect(Oc2RoomListStyle.FocusArrowCell / (float)Oc2RoomListStyle.IconSheetColumns, 0f,
                1f / Oc2RoomListStyle.IconSheetColumns, 1f);
            arrow.color = Oc2RoomListStyle.HudTextEspresso;
            arrow.raycastTarget = false;
            Oc2PanelEntrance.Attach(container, Vector2.left * 12f);
            return containerGo;
        }

        // 컬럼: 0 방 이름(왼쪽), 1 인원(가운데), 2 호스트(왼쪽), 3 스테이지(왼쪽).
        private TextMeshProUGUI CreateColumnText(Transform parent, string name, string text, float fontSize,
            Color color, TextAlignmentOptions align, int column, bool header, bool shadow)
        {
            var tmp = Oc2UiFactory.CreateText(name, parent, _catalog, text, fontSize, color, align, shadow);
            SetColumnRect(tmp.rectTransform, column, header);
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.overflowMode = TextOverflowModes.Ellipsis;
            tmp.raycastTarget = false;
            return tmp;
        }

        private static void SetColumnRect(RectTransform rt, int column, bool header)
        {
            float rightInset;
            float minX;
            if (column == 3)
            {
                rightInset = Oc2RoomListStyle.RowTextRightInset;
                minX = Oc2RoomListStyle.RoomRowWidth - rightInset - Oc2RoomListStyle.ColumnStageWidth;
            }
            else if (column == 2)
            {
                rightInset = Oc2RoomListStyle.RowTextRightInset + Oc2RoomListStyle.ColumnStageWidth + Oc2RoomListStyle.ColumnGap;
                minX = Oc2RoomListStyle.RoomRowWidth - rightInset - Oc2RoomListStyle.ColumnHostWidth;
            }
            else if (column == 1)
            {
                rightInset = Oc2RoomListStyle.RowTextRightInset + Oc2RoomListStyle.ColumnStageWidth +
                    Oc2RoomListStyle.ColumnGap + Oc2RoomListStyle.ColumnHostWidth + Oc2RoomListStyle.ColumnGap;
                minX = Oc2RoomListStyle.RoomRowWidth - rightInset - Oc2RoomListStyle.ColumnPlayersWidth;
            }
            else
            {
                rightInset = Oc2RoomListStyle.RowTextRightInset + Oc2RoomListStyle.ColumnStageWidth +
                    Oc2RoomListStyle.ColumnGap + Oc2RoomListStyle.ColumnHostWidth + Oc2RoomListStyle.ColumnGap +
                    Oc2RoomListStyle.ColumnPlayersWidth + Oc2RoomListStyle.ColumnGap;
                minX = Oc2RoomListStyle.RowTextLeftInset;
            }
            // 헤더는 행보다 좌우로 24씩 넓다. 같은 화면 위치가 되도록 보정한다.
            float minAdjust = header ? Oc2RoomListStyle.PanelInset : 0f;
            float maxAdjust = header ? -Oc2RoomListStyle.PanelInset : 0f;
            rt.offsetMin = new Vector2(minX + minAdjust, rt.offsetMin.y);
            rt.offsetMax = new Vector2(-rightInset + maxAdjust, rt.offsetMax.y);
        }

        // Oc2FrontMenu.Register를 그대로 재현한다. 방 행만 마커를 미리 만든
        // 이중 마커로 바꾸고, 행 높이가 64라 preferredHeight만 넘겨 받는다.
        private void Register(Selectable control, Color? baseColor, Color? focusColor,
            TextMeshProUGUI label, RawImage icon, GameObject markerOverride, float preferredHeight)
        {
            control.navigation = new Navigation { mode = Navigation.Mode.None };
            control.transition = Selectable.Transition.None;
            control.gameObject.AddComponent<LayoutElement>().preferredHeight = preferredHeight;
            int index = _controls.Count;
            _controls.Add(control);
            _actionLabels.Add(label);
            _actionIcons.Add(icon);
            _rowBaseColors.Add(baseColor ?? Oc2RoomListStyle.RowColor);
            _rowFocusColors.Add(focusColor ?? Oc2RoomListStyle.FocusColor);
            GameObject markerGo;
            if (markerOverride != null)
            {
                markerGo = markerOverride;
            }
            else
            {
                var marker = Oc2UiFactory.CreatePanel("FocusMarker", control.transform, null,
                    Oc2RoomListStyle.AccentGold, new Vector2(Oc2RoomListStyle.FocusBarWidth, Oc2RoomListStyle.FocusBarHeight),
                    LeftCenter, LeftCenter, new Vector2(Oc2RoomListStyle.FocusBarX, 0f));
                marker.GetComponent<Image>().raycastTarget = false;
                if (icon != null)
                {
                    var right = new Vector2(1f, 0.5f);
                    marker.anchorMin = marker.anchorMax = right;
                    marker.anchoredPosition = new Vector2(Oc2RoomListStyle.FocusArrowX, 0f);
                    marker.sizeDelta = Vector2.one * Oc2RoomListStyle.FocusArrowContainerSize;
                    marker.GetComponent<Image>().enabled = false;
                    var arrow = new GameObject("Arrow", typeof(RectTransform), typeof(RawImage)).GetComponent<RawImage>();
                    arrow.rectTransform.SetParent(marker, false);
                    arrow.rectTransform.sizeDelta = Vector2.one * Oc2RoomListStyle.FocusArrowSize;
                    arrow.texture = _iconSheet;
                    arrow.uvRect = new Rect(Oc2RoomListStyle.FocusArrowCell / (float)Oc2RoomListStyle.IconSheetColumns, 0f,
                        1f / Oc2RoomListStyle.IconSheetColumns, 1f);
                    arrow.color = Oc2RoomListStyle.HudTextEspresso;
                    arrow.raycastTarget = false;
                    Oc2PanelEntrance.Attach(marker, Vector2.left * 12f);
                }
                markerGo = marker.gameObject;
            }
            markerGo.SetActive(false);
            _markers.Add(markerGo);

            var trigger = control.gameObject.AddComponent<UnityEngine.EventSystems.EventTrigger>();
            var entry = new UnityEngine.EventSystems.EventTrigger.Entry
            {
                eventID = UnityEngine.EventSystems.EventTriggerType.PointerEnter
            };
            entry.callback.AddListener(_event =>
            {
                if (TryFocusedInputField(out _)) return;
                if (IsAvailable(index)) SetFocus(index);
            });
            trigger.triggers.Add(entry);

            if (control is TMP_InputField input)
                input.onSelect.AddListener(_ => SetFocus(index));
        }

        private void SetFocus(int selection)
        {
            _selection = selection;
            ApplyFocusVisuals();
            // 방 행에 포커스가 닿으면 그 방이 선택된 방이 된다. 참가 버튼
            // 활성화는 이 선택 상태를 보고 정한다.
            if (TrySlotForControl(_selection, out int slot))
            {
                _selectedRoomSlot = slot;
                RefreshRoomVisuals();
                RefreshJoinState();
            }
        }

        private void ApplyFocusVisuals()
        {
            for (int i = 0; i < _controls.Count; i++)
            {
                bool selected = i == _selection;
                _markers[i].SetActive(selected);
                Color ink = selected ? Oc2RoomListStyle.HudTextEspresso : Oc2RoomListStyle.HudParchment;
                if (_actionLabels[i] != null) _actionLabels[i].color = ink;
                if (_actionIcons[i] != null)
                    _actionIcons[i].color = selected ? Oc2RoomListStyle.IconColorFocus : Oc2RoomListStyle.IconColorNormal;
                var graphic = _controls[i].targetGraphic;
                if (graphic != null)
                    graphic.color = selected && _actionLabels[i] != null ? _rowFocusColors[i] : IsAvailable(i) ? _rowBaseColors[i] : Oc2RoomListStyle.PanelColor;
            }
            RefreshRoomVisuals();
            RefreshJoinState();
        }

        private void RefreshRoomVisuals()
        {
            for (int slot = 0; slot < _roomRows.Count; slot++)
            {
                var row = _roomRows[slot];
                if (!row.Button.gameObject.activeSelf || slot >= _entries.Count) continue;
                var entry = _entries[slot];
                bool full = IsFull(entry);
                bool highlight = !full && (_selection == row.ControlIndex || slot == _selectedRoomSlot);
                row.Background.color = full ? Oc2RoomListStyle.PanelColor
                    : highlight ? Oc2RoomListStyle.FocusColor : Oc2RoomListStyle.RowColor;
                row.Marker.SetActive(highlight);
                if (full)
                {
                    row.NameText.color = Oc2RoomListStyle.HudTextMuted;
                    row.PlayersText.color = Oc2RoomListStyle.StatusDanger;
                    row.HostText.color = Oc2RoomListStyle.HudTextMuted;
                    row.StageText.color = Oc2RoomListStyle.HudTextMuted;
                }
                else if (highlight)
                {
                    row.NameText.color = Oc2RoomListStyle.HudTextEspresso;
                    row.PlayersText.color = Oc2RoomListStyle.HudTextEspresso;
                    row.HostText.color = Oc2RoomListStyle.HudTextEspresso;
                    row.StageText.color = Oc2RoomListStyle.HudTextEspresso;
                }
                else
                {
                    row.NameText.color = Oc2RoomListStyle.HudParchment;
                    row.PlayersText.color = Oc2RoomListStyle.StatusEmerald;
                    row.HostText.color = Oc2RoomListStyle.HudTextMuted;
                    row.StageText.color = Oc2RoomListStyle.HudParchment;
                }
            }
        }

        private void RefreshJoinState()
        {
            bool canJoin = _selectedRoomSlot >= 0 && _selectedRoomSlot < _entries.Count &&
                !IsFull(_entries[_selectedRoomSlot]);
            _joinButton.interactable = canJoin;
        }

        private void SelectRoom(int slot)
        {
            if (slot < 0 || slot >= _entries.Count) return;
            if (IsFull(_entries[slot])) return;
            if (!_roomRows[slot].Button.gameObject.activeInHierarchy) return;
            _selectedRoomSlot = slot;
            RefreshRoomVisuals();
            RefreshJoinState();
        }

        private void RepairFocus()
        {
            if (!IsAvailable(_selection)) SetFocus(FindNext(_selection, 1));
        }

        // 스크롤바 없이 선택 행이 뷰포트 안에 들어오게 한다. 내용 높이는
        // 레이아웃이 아닌 상수로 계산해 목록을 갱신한 직후에도 맞는다.
        private void EnsureScrollVisibleForSlot(int slot)
        {
            if (!Visible || slot < 0 || _entries.Count == 0) return;
            float rowStep = Oc2RoomListStyle.RoomRowHeight + Oc2RoomListStyle.RoomRowSpacing;
            float contentHeight = _entries.Count * Oc2RoomListStyle.RoomRowHeight +
                (_entries.Count - 1) * Oc2RoomListStyle.RoomRowSpacing;
            float maxOffset = Mathf.Max(0f, contentHeight - Oc2RoomListStyle.ViewportHeight);
            if (maxOffset <= 0f)
            {
                _scrollRect.verticalNormalizedPosition = 1f;
                return;
            }
            float offset = (1f - _scrollRect.verticalNormalizedPosition) * maxOffset;
            float rowTop = slot * rowStep;
            float rowBottom = rowTop + Oc2RoomListStyle.RoomRowHeight;
            if (rowTop < offset) offset = rowTop;
            else if (rowBottom > offset + Oc2RoomListStyle.ViewportHeight)
                offset = rowBottom - Oc2RoomListStyle.ViewportHeight;
            offset = Mathf.Clamp(offset, 0f, maxOffset);
            _scrollRect.verticalNormalizedPosition = 1f - offset / maxOffset;
        }

        private static bool IsFull(Oc2RoomListEntry entry)
        {
            return entry.MaxPlayers > 0 && entry.Players >= entry.MaxPlayers;
        }

        private bool TrySlotForControl(int controlIndex, out int slot)
        {
            for (int i = 0; i < _roomRows.Count; i++)
            {
                if (_roomRows[i].ControlIndex == controlIndex)
                {
                    slot = i;
                    return true;
                }
            }
            slot = -1;
            return false;
        }

        private bool TryFocusedInputField(out TMP_InputField field)
        {
            field = null;
            if (IsAvailable(_selection) && _controls[_selection] is TMP_InputField input && input.isFocused)
            {
                field = input;
                return true;
            }
            return false;
        }

        private bool IsAvailable(int index) =>
            index >= 0 && index < _controls.Count &&
            _controls[index].gameObject.activeInHierarchy && _controls[index].IsInteractable();

        private int FindNext(int from, int step)
        {
            int count = _controls.Count;
            if (count == 0) return -1;
            int start = from < 0 && step < 0 ? 0 : from;
            for (int i = 1; i <= count; i++)
            {
                int next = (start + step * i + count) % count;
                if (IsAvailable(next)) return next;
            }
            return -1;
        }

        private static int ReadPadDirection(float stick = 0f)
        {
            var pad = UnityEngine.InputSystem.Gamepad.current;
            float vertical = pad != null && Mathf.Abs(pad.dpad.y.ReadValue()) > 0.5f
                ? pad.dpad.y.ReadValue() : stick;
            return vertical > 0.55f ? -1 : vertical < -0.55f ? 1 : 0;
        }

        private static int ActionIcon(string name) => name switch
        {
            "HostRoom" => 1,
            "Back" => 3,
            "RefreshRoom" => 5,
            _ => 10
        };

        private static void PinRow(RectTransform row, float top, float height, float inset)
        {
            row.anchorMin = new Vector2(0f, 1f);
            row.anchorMax = Vector2.one;
            row.offsetMin = new Vector2(inset, -top - height);
            row.offsetMax = new Vector2(-inset, -top);
        }
    }
}
