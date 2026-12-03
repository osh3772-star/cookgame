using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace Overcooked
{
    public enum ControlPage { Kitchen, Minigame, Map }

    [DefaultExecutionOrder(-200)]
    public sealed class KeyboardSettingsView : MonoBehaviour
    {
        private static readonly Vector2 Center = new(.5f, .5f);
        private static KeyboardSettingsView _active;
        private static int _closedFrame = -1;
        public static bool TakesInput => _active != null || _closedFrame == Time.frameCount;

        private Oc2AssetCatalog _catalog;
        private RectTransform _card;
        private Button _entry, _player, _reset;
        private readonly List<Button> _tabs = new();
        private readonly List<RectTransform> _rows = new();
        private readonly List<Button> _keys = new();
        private readonly List<GameKeyBinding> _bindings = new();
        private TextMeshProUGUI _hint;
        private ControlPage _page;
        private int _slot;
        private int _listening = -1, _startFrame, _restoreNavigationFrame = -1;
        private bool _confirmReset, _navigationWasEnabled;
        private EventSystem _mutedEvents;
        private Action _refresh;

        public static void Attach(RectTransform owner, Oc2AssetCatalog catalog, ControlPage page, Vector2 anchor,
            Vector2 offset, Vector2 size, Action refresh = null)
        {
            var card = Oc2UiFactory.CreatePanel("KeyboardSettings", owner, catalog, Color.white,
                new Vector2(990f, 624f), Center, Center, Vector2.zero);
            card.gameObject.SetActive(false);
            var view = card.gameObject.AddComponent<KeyboardSettingsView>();
            view._card = card;
            view._catalog = catalog;
            view._refresh = refresh;
            view._entry = Oc2UiFactory.CreateButton("KeyboardSettingsBtn", owner, catalog, Oc2Loc.T("키 설정 (Tab)"), 19f,
                Color.white, Color.white, size, anchor, offset, () => view.Open(page));
            view._entry.gameObject.AddComponent<KeyboardSettingsShortcut>().Entry = view._entry;
            ServiceSettingsStyle.Action(view._entry, Oc2Palette.Hex("#3C8073"));
        }

        private Button Button(string name, string text, float x, float y, float width, float height, Action click)
        {
            var button = Oc2UiFactory.CreateButton(name, _card, _catalog, text, 20f, Color.white, Color.white,
                new Vector2(width, height), Center, new Vector2(x, y), () => click());
            ServiceSettingsStyle.Action(button, Color.white, true);
            button.navigation = new Navigation { mode = Navigation.Mode.Automatic };
            return button;
        }

        private TextMeshProUGUI Text(string name, Transform parent, string text, Vector2 at, Vector2 size, float font, TextAlignmentOptions align)
        {
            var label = Oc2UiFactory.CreateText(name, parent, _catalog, text, font, Oc2Palette.HudParchment, align, false);
            var rt = label.rectTransform;
            rt.anchorMin = rt.anchorMax = Center;
            rt.sizeDelta = size;
            rt.anchoredPosition = at;
            label.raycastTarget = false;
            return label;
        }

        private void Open(ControlPage page)
        {
            _active = this;
            _page = page;
            _slot = 0;
            gameObject.SetActive(true);
            transform.SetAsLastSibling();
            if (_hint == null) Build();
            ShowPage();
            EventSystem.current?.SetSelectedGameObject(_tabs[(int)page].gameObject);
        }

        private void Build()
        {
            Oc2UiFactory.SetServicePanel(_card.GetComponent<Image>());
            var title = Oc2UiFactory.CreateText("Title", _card, _catalog, Oc2Loc.T("키 설정"), 34f, Color.white);
            ServiceSettingsStyle.Header(_card, title);
            var pages = new[] { "주방", "미니게임", "월드맵" };
            foreach (ControlPage page in Enum.GetValues(typeof(ControlPage)))
            {
                _tabs.Add(Button(page + "Tab", Oc2Loc.T(pages[(int)page]), -362f + 178f * (int)page, 154f,
                    166f, 51f, () =>
                    {
                        _page = page;
                        ShowPage();
                        _tabs[(int)page].Select();
                    }));
            }
            _player = Button("PlayerSlot", "", 332f, 154f, 222f, 51f, () => { _slot = 1 - _slot; ShowPage(); });

            for (int i = 0; i < 12; i++)
            {
                int index = i;
                float x = i < 6 ? -225f : 225f;
                float y = 85f - (i % 6) * 47f;
                var row = Oc2UiFactory.CreatePanel("ActionRow" + i, _card, null, Oc2Palette.Hex("#213B3C"),
                    new Vector2(438f, 43f), Center, Center, new Vector2(x, y));
                _rows.Add(row);
                var action = Text("Action", row, "", new Vector2(-90f, 0f), new Vector2(230f, 42f), 19f, TextAlignmentOptions.MidlineLeft);
                action.enableAutoSizing = true;
                action.fontSizeMin = 15f;
                action.fontSizeMax = 19f;
                action.textWrappingMode = TextWrappingModes.NoWrap;
                var key = Button("Bind" + i, "", 0, 0, 183f, 40f, () => Listen(index));
                key.transform.SetParent(row, false);
                key.GetComponent<RectTransform>().anchoredPosition = new Vector2(121f, 0f);
                _keys.Add(key);
            }
            _hint = Text("BindingHint", _card, "", new Vector2(0, -192f), new Vector2(890f, 48f), 20f, TextAlignmentOptions.Center);
            _reset = Button("ResetKeys", Oc2Loc.T("기본값 복원"), -322f, -252f, 240f, 50f, ResetClicked);
            var close = Button("BackToSettings", Oc2Loc.T("뒤로 (Esc)"), 323f, -252f, 240f, 50f, Close);
            ServiceSettingsStyle.Action(close, Oc2Palette.Hex("#3C8073"));
        }

        private void ShowPage()
        {
            EndListening();
            _confirmReset = false;
            _bindings.Clear();
            var scheme = _slot == 0 ? Oc2GameSession.PrimaryKeyboardScheme : Oc2GameSession.SecondaryKeyboardScheme;
            var layout = _page == ControlPage.Map ? KeyLayout.Map : GameKeys.PlayerLayout(scheme, _page == ControlPage.Minigame);
            foreach (var binding in GameKeys.All)
                if (binding.Layout == layout || (_page == ControlPage.Kitchen && binding.Layout == KeyLayout.KitchenShared))
                    _bindings.Add(binding);

            for (int i = 0; i < _rows.Count; i++)
            {
                bool visible = i < _bindings.Count;
                _rows[i].gameObject.SetActive(visible);
                if (!visible) continue;
                // Two balanced columns keep related controls together even on shorter pages.
                int split = (_bindings.Count + 1) / 2;
                _rows[i].anchoredPosition = new Vector2(i < split ? -225f : 225f, 85f - (i % split) * 47f);
                _rows[i].Find("Action").GetComponent<TextMeshProUGUI>().text = Oc2Loc.T(_bindings[i].Label);
                SetLabel(_keys[i], _bindings[i].Display(true));
            }
            for (int i = 0; i < _tabs.Count; i++)
                ServiceSettingsStyle.Action(_tabs[i], i == (int)_page ? Oc2Palette.Hex("#3C8073") : Color.white, i != (int)_page);
            _player.gameObject.SetActive(_page != ControlPage.Map);
            SetLabel(_player, _slot == 0 ? "◀   1P   ▶" : "◀   2P   ▶");
            SetLabel(_reset, Oc2Loc.T("기본값 복원"));
            _hint.text = Oc2Loc.T("바꿀 키를 선택하세요.");
        }

        private static void SetLabel(Button btn, string value) =>
            btn.GetComponentInChildren<TextMeshProUGUI>(true).text = value;

        private void Listen(int index)
        {
            EndListening();
            RestoreNavigation();
            _confirmReset = false;
            SetLabel(_reset, Oc2Loc.T("기본값 복원"));
            _listening = index;
            _startFrame = Time.frameCount;
            _mutedEvents = EventSystem.current;
            if (_mutedEvents != null)
            {
                _navigationWasEnabled = _mutedEvents.sendNavigationEvents;
                _mutedEvents.sendNavigationEvents = false;
            }
            SetLabel(_keys[index], "…");
            _hint.text = Oc2Loc.T("새 키를 누르세요. Esc로 취소합니다.");
        }

        private void Update()
        {
            if (_restoreNavigationFrame >= 0 && Time.frameCount > _restoreNavigationFrame) RestoreNavigation();
            var keyboard = Keyboard.current;
            bool back = keyboard != null && keyboard.escapeKey.wasPressedThisFrame;
            if (Oc2PadInput.TryReadAnyPad(out var pad)) back |= pad.backPressed;
            if (back)
            {
                if (_listening >= 0 || _confirmReset) ShowPage();
                else Close();
                return;
            }
            if (_listening < 0 || _startFrame == Time.frameCount || keyboard == null) return;
            foreach (var control in keyboard.allKeys)
            {
                if (!control.wasPressedThisFrame) continue;
                var binding = _bindings[_listening];
                if (!GameKeys.TryBind(binding, control.keyCode, out var conflict))
                {
                    _hint.text = conflict == null ? Oc2Loc.T("다른 키를 선택하세요.") :
                        Oc2Loc.T("{0}에서 사용 중입니다. 다른 키를 누르세요.", Owner(conflict) + Oc2Loc.T(conflict.Label));
                    return;
                }
                ShowPage();
                _hint.text = Oc2Loc.T("{0} 키로 저장했습니다.", binding.Display());
                _refresh?.Invoke();
                return;
            }
        }

        private static string Owner(GameKeyBinding binding)
        {
            if (binding.Layout == KeyLayout.Map || binding.Layout == KeyLayout.KitchenShared) return "";
            bool mini = binding.Layout == KeyLayout.MiniLeft || binding.Layout == KeyLayout.MiniRight;
            return GameKeys.PlayerLayout(Oc2GameSession.PrimaryKeyboardScheme, mini) == binding.Layout ? "1P · " : "2P · ";
        }

        private void EndListening()
        {
            if (_listening < 0) return;
            SetLabel(_keys[_listening], _bindings[_listening].Display(true));
            _listening = -1;
            _restoreNavigationFrame = Time.frameCount;
        }

        private void RestoreNavigation()
        {
            if (_mutedEvents != null) _mutedEvents.sendNavigationEvents = _navigationWasEnabled;
            _mutedEvents = null;
            _restoreNavigationFrame = -1;
        }

        private void ResetClicked()
        {
            EndListening();
            if (_confirmReset)
            {
                GameKeys.ResetAll();
                ShowPage();
                _refresh?.Invoke();
                return;
            }
            _confirmReset = true;
            SetLabel(_reset, Oc2Loc.T("전체 복원 확인"));
            _hint.text = Oc2Loc.T("모든 플레이어와 모드의 키를 복원합니다. 다시 눌러 확인하세요.");
        }

        private void Close()
        {
            gameObject.SetActive(false);
            EventSystem.current?.SetSelectedGameObject(null);
            _refresh?.Invoke();
        }

        private void OnDisable()
        {
            if (_active != this) return;
            EndListening();
            RestoreNavigation();
            _active = null;
            _closedFrame = Time.frameCount;
        }
    }
    internal sealed class KeyboardSettingsShortcut : MonoBehaviour
    {
        internal Button Entry;
        private void Update()
        {
            if (!KeyboardSettingsView.TakesInput && Keyboard.current != null && Keyboard.current.tabKey.wasPressedThisFrame)
                Entry.onClick.Invoke();
        }
    }

}
