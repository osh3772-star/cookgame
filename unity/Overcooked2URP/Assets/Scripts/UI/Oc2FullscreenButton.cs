using TMPro;
using UnityEngine;

namespace Overcooked
{
    [RequireComponent(typeof(UnityEngine.UI.Button))]
    public sealed class Oc2FullscreenButton : MonoBehaviour
    {
        public static bool IsSupported => Application.platform == RuntimePlatform.WindowsPlayer;

        private TextMeshProUGUI _label;

        public static UnityEngine.UI.Button Create(Transform parent, Oc2AssetCatalog catalog, Vector2 size,
            Vector2 anchor, float fontSize)
        {
            var button = Oc2UiFactory.CreateButton("FullscreenBtn", parent, catalog, string.Empty, fontSize,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, size, anchor, Vector2.zero, null);
            button.gameObject.AddComponent<Oc2FullscreenButton>();
            return button;
        }

        private void Awake()
        {
            _label = GetComponentInChildren<TextMeshProUGUI>();
            GetComponent<UnityEngine.UI.Button>().onClick.AddListener(Toggle);
        }

        private void OnEnable() => RefreshLabel();

        private void LateUpdate() => RefreshLabel();

        private void RefreshLabel()
        {
            // Unity applies display changes at the end of the frame. Read the actual mode
            // so the label also tracks the built-in Alt+Enter shortcut while the menu is open.
            string text = Screen.fullScreen ? "전체 화면 켜짐" : "전체 화면 꺼짐";
            if (_label.text != text) _label.text = text;
        }

        private static void Toggle()
        {
            Screen.fullScreenMode = Screen.fullScreen ? FullScreenMode.Windowed : FullScreenMode.FullScreenWindow;
        }
    }
}
