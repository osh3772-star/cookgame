using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>Left-aligned front-end menu with consistent keyboard, pad and mouse focus.</summary>
    public sealed class Oc2FrontMenu
    {
        private static readonly Vector2 Top = new Vector2(0.5f, 1f);
        private static readonly Color PanelColor = Oc2Palette.Hex("#173b3d", 0.97f);
        private static readonly Color RowColor = Oc2Palette.Hex("#2C5554");
        private static readonly Color FocusColor = Oc2Palette.Hex("#F4DBA8");

        private readonly Oc2AssetCatalog _catalog;
        private readonly RectTransform _rows;
        private readonly TextMeshProUGUI _prompt;
        private readonly List<Selectable> _controls = new List<Selectable>();
        private readonly List<Color> _rowBaseColors = new List<Color>();
        private readonly List<Color> _rowFocusColors = new List<Color>();
        private readonly List<TextMeshProUGUI> _actionLabels = new List<TextMeshProUGUI>();
        private readonly List<RawImage> _actionIcons = new List<RawImage>();
        private readonly Texture _iconSheet;
        private readonly List<GameObject> _markers = new List<GameObject>();
        private int _selection = -1;
        private int _heldDirection;
        private int _openedFrame;
        private bool _padPrompt;

        public GameObject Root { get; }
        public bool Visible => Root.activeSelf;

        public Oc2FrontMenu(string name, Transform parent, Oc2AssetCatalog catalog, string title)
        {
            _catalog = catalog;
            _iconSheet = Resources.Load<Texture2D>("Sprites/service_action_icons");
            Root = new GameObject(name, typeof(RectTransform));
            var root = (RectTransform)Root.transform;
            root.SetParent(parent, false);
            root.anchorMin = Vector2.zero;
            root.anchorMax = Vector2.one;
            root.offsetMin = root.offsetMax = Vector2.zero;

            var scrim = Root.AddComponent<UnityEngine.UI.Image>();
            scrim.color = new Color(0.04f, 0.08f, 0.13f, 0.23f);
            scrim.raycastTarget = false;

            var left = new Vector2(0f, 0.5f);
            var pane = Oc2UiFactory.CreatePanel("MenuPanel", root, catalog, PanelColor,
                new Vector2(584f, 692f), left, left, new Vector2(72f, 0f));
            pane.pivot = left;
            Oc2UiFactory.SetServicePanel(pane.GetComponent<Image>());
            var mast = Oc2UiFactory.CreatePanel("BellMasthead", pane, null, Color.white,
                Vector2.zero, new Vector2(0f, 1f), Vector2.one, Vector2.zero);
            mast.offsetMin = new Vector2(11f, -143f);
            mast.offsetMax = new Vector2(-11f, -11f);
            var artwork = mast.GetComponent<Image>();
            artwork.sprite = Resources.Load<Sprite>("Sprites/service_bell_header");
            artwork.type = Image.Type.Simple;
            artwork.raycastTarget = false;
            Oc2PanelEntrance.Attach(pane, new Vector2(-32f, 0f));
            pane.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;

            var heading = Oc2UiFactory.CreateText("Heading", pane, catalog, title, 51f,
                Oc2Palette.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            PinRow(heading.rectTransform, 43f, 67f, 35f);
            heading.rectTransform.offsetMax -= new Vector2(106f, 0f);
            heading.enableAutoSizing = true;
            heading.fontSizeMin = 23f;
            heading.fontSizeMax = 48f;
            heading.raycastTarget = false;

            var rule = Oc2UiFactory.CreatePanel("HeadingRule", pane, null, Oc2Palette.AccentGold,
                new Vector2(160f, 3f), new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(116f, -117f));
            rule.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;

            var rowContainer = new GameObject("Actions", typeof(RectTransform), typeof(VerticalLayoutGroup));
            _rows = (RectTransform)rowContainer.transform;
            _rows.SetParent(pane, false);
            PinRow(_rows, 157f, 453f, 26f);
            var layout = rowContainer.GetComponent<VerticalLayoutGroup>();
            layout.spacing = 9f;
            layout.childAlignment = TextAnchor.UpperLeft;
            layout.childControlWidth = layout.childControlHeight = true;
            layout.childForceExpandWidth = true;
            layout.childForceExpandHeight = false;

            _prompt = Oc2UiFactory.CreateText("Controls", pane, catalog, string.Empty, 18f,
                Oc2Palette.HudTextMuted, TextAlignmentOptions.MidlineLeft, false);
            PinRow(_prompt.rectTransform, 624f, 36f, 39f);
            _prompt.raycastTarget = false;
            Root.SetActive(false);
        }

        public UnityEngine.UI.Button AddAction(string name, string label, Action action, Color? rowColor = null)
        {
            // A row may carry its own base colour (the main menu's quit row
            // is StatusDanger red); its focus shade is the same colour
            // lightened toward white, mirroring how the default focus
            // colour lightens the default row colour.
            Color baseColor = rowColor.HasValue ? Color.Lerp(PanelColor, rowColor.Value, 0.34f) : RowColor;
            Color focusColor = rowColor.HasValue ? Oc2Palette.Hex("#F4BEA5") : FocusColor;
            var button = Oc2UiFactory.CreateButton(name, _rows, _catalog, label, 30f,
                baseColor, Oc2Palette.HudTextLight, new Vector2(468f, 60f), Top, Vector2.zero,
                () => { if (Visible) action(); });
            button.targetGraphic = button.GetComponent<Image>();
            var feedback = button.GetComponent<Oc2ButtonFeedback>();
            if (feedback != null) feedback.SetFocusArt(null);
            var focusArt = button.transform.Find("FocusArt");
            if (focusArt != null) focusArt.gameObject.SetActive(false);
            var outline = button.GetComponent<Outline>();
            if (outline != null) outline.enabled = false;
            var rowLabel = button.GetComponentInChildren<TextMeshProUGUI>(true);
            rowLabel.alignment = TextAlignmentOptions.MidlineLeft;
            rowLabel.rectTransform.offsetMin = new Vector2(72f, 5f);
            rowLabel.rectTransform.offsetMax = new Vector2(-18f, -5f);
            rowLabel.raycastTarget = false;
            var icon = new GameObject("ActionIcon", typeof(RectTransform), typeof(RawImage)).GetComponent<RawImage>();
            icon.rectTransform.SetParent(button.transform, false);
            icon.rectTransform.anchorMin = icon.rectTransform.anchorMax = new Vector2(0f, 0.5f);
            icon.rectTransform.anchoredPosition = new Vector2(39f, 0f);
            icon.rectTransform.sizeDelta = Vector2.one * 39f;
            icon.texture = _iconSheet;
            icon.uvRect = new Rect(ActionIcon(name) / 12f, 0f, 1f / 12f, 1f);
            icon.raycastTarget = false;
            Register(button, baseColor, focusColor, rowLabel, icon);
            return button;
        }

        private static int ActionIcon(string name) => name switch
        {
            "StoryModeBtn" => 0,
            "OnlineModeBtn" or "HostRoom" or "JoinRoom" => 1,
            "MainMenuSettingsBtn" => 2,
            "MainMenuBackBtn" or "BackRow" or "Back" or "PreviousChef" => 3,
            "MainMenuQuitBtn" => 4,
            "ContinueBtn" or "ContinueRow" or "QuickPlayBtn" => 5,
            "StageSelectRow" => 6,
            "ChefSelectRow" => 7,
            "LoadGameRow" => 8,
            "Ready" => 9,
            "CopyJoinCode" => 11,
            _ => 10
        };

        public TMP_InputField AddCodeField(string name, string hint)
        {
            var row = Oc2UiFactory.CreatePanel(name, _rows, _catalog, RowColor,
                new Vector2(468f, 60f), Top, Top, Vector2.zero);
            var input = row.gameObject.AddComponent<TMP_InputField>();
            input.targetGraphic = row.GetComponent<UnityEngine.UI.Image>();
            input.textViewport = row;
            input.characterLimit = 16;
            input.contentType = TMP_InputField.ContentType.Alphanumeric;
            input.textComponent = CreateFieldLabel(row, "Text", string.Empty, Oc2Palette.HudTextLight);
            input.placeholder = CreateFieldLabel(row, "Placeholder", hint, Oc2Palette.HudTextMuted);
            Register(input);
            return input;
        }

        public TextMeshProUGUI AddStatus(string name, string text)
        {
            var label = Oc2UiFactory.CreateText(name, _rows, _catalog, text, 23f,
                Oc2Palette.HudTextMuted, TextAlignmentOptions.MidlineLeft, false);
            label.textWrappingMode = TextWrappingModes.Normal;
            label.raycastTarget = false;
            label.gameObject.AddComponent<LayoutElement>().preferredHeight = 72f;
            return label;
        }

        public void SetVisible(bool visible, Selectable initial = null)
        {
            if (Visible == visible) return;

            Root.SetActive(visible);
            if (!visible) return;

            _openedFrame = Time.frameCount;
            Oc2PadInput.TryReadAnyPad(out var pad);
            _heldDirection = ReadPadDirection(pad.move.y);
            int preferred = initial != null ? _controls.IndexOf(initial) : _selection;
            SetFocus(IsAvailable(preferred) ? preferred : FindNext(-1, 1));
            RefreshPrompt();
        }

        public void RefreshPrompt()
        {
            _padPrompt = Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad;
            _prompt.text = _padPrompt ? Oc2Loc.T("↑↓ 이동   A 선택   B 뒤로") : Oc2Loc.T("↑↓ 이동   Enter 선택   Esc 뒤로");
        }

        public void RefreshFocus(Selectable preferred = null)
        {
            if (!Visible) return;
            int selection = preferred != null ? _controls.IndexOf(preferred) : _selection;
            SetFocus(IsAvailable(selection) ? selection : FindNext(-1, 1));
        }

        public void HandleInput(Action back)
        {
            if (!Visible || _openedFrame == Time.frameCount) return;
            var keyboard = Keyboard.current;
            Oc2PadInput.TryReadAnyPad(out var pad);
            bool backwards = pad.backPressed || (keyboard != null && keyboard.escapeKey.wasPressedThisFrame);
            if (backwards)
            {
                if (IsAvailable(_selection) && _controls[_selection] is TMP_InputField input && input.isFocused)
                {
                    input.DeactivateInputField();
                    return;
                }
                back?.Invoke();
                return;
            }

            if (_padPrompt != (Oc2PadInput.CurrentPromptMode == PromptMode.SwitchPad))
                RefreshPrompt();

            if (IsAvailable(_selection) && _controls[_selection] is TMP_InputField field && field.isFocused) return;
            int direction = ReadPadDirection(pad.move.y);
            int step = direction != _heldDirection ? direction : 0;
            _heldDirection = direction;
            if (keyboard != null)
            {
                if (keyboard.upArrowKey.wasPressedThisFrame) step = -1;
                else if (keyboard.downArrowKey.wasPressedThisFrame) step = 1;
            }

            if (step != 0) SetFocus(FindNext(_selection, step));
            bool confirm = pad.confirmPressed || (keyboard != null &&
                (keyboard.enterKey.wasPressedThisFrame || keyboard.numpadEnterKey.wasPressedThisFrame ||
                 keyboard.spaceKey.wasPressedThisFrame));
            if (!confirm || !IsAvailable(_selection)) return;
            if (_controls[_selection] is UnityEngine.UI.Button button) button.onClick.Invoke();
            else if (_controls[_selection] is TMP_InputField code) code.ActivateInputField();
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

        private void Register(Selectable control, Color? baseColor = null, Color? focusColor = null,
            TextMeshProUGUI label = null, RawImage icon = null)
        {
            control.navigation = new Navigation { mode = Navigation.Mode.None };
            control.transition = Selectable.Transition.None;
            control.gameObject.AddComponent<LayoutElement>().preferredHeight = 60f;
            int index = _controls.Count;
            _controls.Add(control);
            _actionLabels.Add(label);
            _actionIcons.Add(icon);
            _rowBaseColors.Add(baseColor ?? RowColor);
            _rowFocusColors.Add(focusColor ?? FocusColor);
            var left = new Vector2(0f, 0.5f);
            var marker = Oc2UiFactory.CreatePanel("FocusMarker", control.transform, null,
                Oc2Palette.AccentGold, new Vector2(5f, 32f), left, left, new Vector2(7f, 0f));
            marker.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;
            if (icon != null)
            {
                var right = new Vector2(1f, .5f);
                marker.anchorMin = marker.anchorMax = right;
                marker.anchoredPosition = new Vector2(-28f, 0f);
                marker.sizeDelta = Vector2.one * 28f;
                marker.GetComponent<Image>().enabled = false;
                var arrow = new GameObject("Arrow", typeof(RectTransform), typeof(RawImage)).GetComponent<RawImage>();
                arrow.rectTransform.SetParent(marker, false);
                arrow.rectTransform.sizeDelta = Vector2.one * 27f;
                arrow.texture = _iconSheet;
                arrow.uvRect = new Rect(10f / 12f, 0f, 1f / 12f, 1f);
                arrow.color = Oc2Palette.HudTextEspresso;
                arrow.raycastTarget = false;
                Oc2PanelEntrance.Attach(marker, Vector2.left * 12f);
            }
            marker.gameObject.SetActive(false);
            _markers.Add(marker.gameObject);

            var trigger = control.gameObject.AddComponent<EventTrigger>();
            var entry = new EventTrigger.Entry { eventID = EventTriggerType.PointerEnter };
            entry.callback.AddListener(_ =>
            {
                if (IsAvailable(_selection) && _controls[_selection] is TMP_InputField field && field.isFocused) return;
                if (IsAvailable(index)) SetFocus(index);
            });
            trigger.triggers.Add(entry);

            if (control is TMP_InputField input)
                input.onSelect.AddListener(_ => SetFocus(index));
        }

        private void SetFocus(int selection)
        {
            _selection = selection;
            for (int i = 0; i < _controls.Count; i++)
            {
                bool selected = i == selection;
                _markers[i].SetActive(selected);
                Color ink = selected ? Oc2Palette.HudTextEspresso : Oc2Palette.HudParchment;
                if (_actionLabels[i] != null) _actionLabels[i].color = ink;
                if (_actionIcons[i] != null) _actionIcons[i].color = selected ? Oc2Palette.Hex("#66472F") : Oc2Palette.Hex("#E5C38C");
                var graphic = _controls[i].targetGraphic;
                if (graphic != null)
                    graphic.color = selected && _actionLabels[i] != null ? _rowFocusColors[i] : IsAvailable(i) ? _rowBaseColors[i] : PanelColor;
            }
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
            var pad = Gamepad.current;
            float vertical = pad != null && Mathf.Abs(pad.dpad.y.ReadValue()) > 0.5f
                ? pad.dpad.y.ReadValue() : stick;
            return vertical > 0.55f ? -1 : vertical < -0.55f ? 1 : 0;
        }

        private static void PinRow(RectTransform row, float top, float height, float inset)
        {
            row.anchorMin = new Vector2(0f, 1f);
            row.anchorMax = Vector2.one;
            row.offsetMin = new Vector2(inset, -top - height);
            row.offsetMax = new Vector2(-inset, -top);
        }
    }
}
