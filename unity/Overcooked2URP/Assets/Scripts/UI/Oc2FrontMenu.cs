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
        private static readonly Color RowColor = Oc2Palette.Hex("#315555");
        private static readonly Color FocusColor = Oc2Palette.Hex("#477470");

        private readonly Oc2AssetCatalog _catalog;
        private readonly RectTransform _rows;
        private readonly TextMeshProUGUI _prompt;
        private readonly List<Selectable> _controls = new List<Selectable>();
        private readonly List<Color> _rowBaseColors = new List<Color>();
        private readonly List<Color> _rowFocusColors = new List<Color>();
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
                new Vector2(544f, 692f), left, left, new Vector2(72f, 0f));
            pane.pivot = left;
            Oc2UiFactory.SetServicePanel(pane.GetComponent<Image>());
            Oc2UiFactory.AddServiceSeal(pane, Vector2.one, new Vector2(-68f, -71f), 74f);
            pane.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;

            var heading = Oc2UiFactory.CreateText("Heading", pane, catalog, title, 51f,
                Oc2Palette.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            PinRow(heading.rectTransform, 32f, 68f, 39f);
            heading.raycastTarget = false;

            var rule = Oc2UiFactory.CreatePanel("HeadingRule", pane, null, Oc2Palette.AccentGold,
                new Vector2(160f, 3f), new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(119f, -113f));
            rule.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;

            var rowContainer = new GameObject("Actions", typeof(RectTransform), typeof(VerticalLayoutGroup));
            _rows = (RectTransform)rowContainer.transform;
            _rows.SetParent(pane, false);
            PinRow(_rows, 141f, 457f, 38f);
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
            Color baseColor = rowColor ?? RowColor;
            Color focusColor = rowColor.HasValue ? Color.Lerp(rowColor.Value, Color.white, 0.22f) : FocusColor;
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
            rowLabel.rectTransform.offsetMin = new Vector2(24f, 5f);
            rowLabel.rectTransform.offsetMax = new Vector2(-18f, -5f);
            rowLabel.raycastTarget = false;
            Register(button, baseColor, focusColor);
            return button;
        }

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

        private void Register(Selectable control, Color? baseColor = null, Color? focusColor = null)
        {
            control.navigation = new Navigation { mode = Navigation.Mode.None };
            control.transition = Selectable.Transition.None;
            control.gameObject.AddComponent<LayoutElement>().preferredHeight = 60f;
            int index = _controls.Count;
            _controls.Add(control);
            _rowBaseColors.Add(baseColor ?? RowColor);
            _rowFocusColors.Add(focusColor ?? FocusColor);
            var left = new Vector2(0f, 0.5f);
            var marker = Oc2UiFactory.CreatePanel("FocusMarker", control.transform, null,
                Oc2Palette.AccentGold, new Vector2(5f, 32f), left, left, new Vector2(7f, 0f));
            marker.GetComponent<UnityEngine.UI.Image>().raycastTarget = false;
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
                var graphic = _controls[i].targetGraphic;
                if (graphic != null)
                    graphic.color = selected ? _rowFocusColors[i] : IsAvailable(i) ? _rowBaseColors[i] : PanelColor;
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
