using System;
using System.Collections;
using TMPro;
using UnityEngine;

namespace Overcooked
{
    [RequireComponent(typeof(UnityEngine.UI.Button))]
    public sealed class Oc2FullscreenButton : MonoBehaviour
    {
        // v2: the v1 hook only switched the fullscreen mode before the splash
        // screen and never set a resolution. A stale small persisted size
        // (Screenmanager Resolution 800x450 with "Use Native" off, left behind
        // by an old build or a test run) then survived as a borderless window
        // at that small size even though the mode said fullscreen. v2 applies
        // the display's native resolution once, after the first frame, so the
        // persisted Screenmanager state has already been applied by then.
        private const string DisplayInitializedKey = "oc2_windows_display_initialized_v2";

        public static bool IsSupported => Application.platform == RuntimePlatform.WindowsPlayer;

        private TextMeshProUGUI _label;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void ApplyFirstLaunchDisplay()
        {
            if (!IsSupported || Application.isBatchMode || PlayerPrefs.HasKey(DisplayInitializedKey)) return;

            // Honor explicit Unity window overrides and leave the normal first launch pending.
            if (HasExplicitDisplayOverride()) return;

            var runner = new GameObject("Oc2DisplayInit");
            runner.AddComponent<DisplayInitRunner>();
        }

        private static bool HasExplicitDisplayOverride()
        {
            return Array.Exists(Environment.GetCommandLineArgs(), arg =>
                string.Equals(arg, "-screen-fullscreen", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(arg, "-screen-width", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(arg, "-screen-height", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(arg, "-window-mode", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(arg, "-popupwindow", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(arg, "-parentHWND", StringComparison.OrdinalIgnoreCase));
        }

        private static Vector2Int NativeDisplaySize()
        {
            Resolution native = Screen.currentResolution;
            int width = native.width > 0 ? native.width : Display.main.systemWidth;
            int height = native.height > 0 ? native.height : Display.main.systemHeight;
            return new Vector2Int(width, height);
        }

        private static void ApplyFirstLaunchDefault()
        {
            // Respect a mode the user deliberately picked: only repair the size
            // when a fullscreen-family mode is already active (the broken state
            // is fullscreen mode + a small persisted size). A windowed mode was
            // chosen through the toggle or Alt+Enter and is left untouched.
            if (Screen.fullScreen)
            {
                Vector2Int size = NativeDisplaySize();
                if (size.x > 0 && size.y > 0 &&
                    (Screen.width != size.x || Screen.height != size.y))
                {
                    Screen.SetResolution(size.x, size.y, Screen.fullScreenMode);
                }
            }

            PlayerPrefs.SetInt(DisplayInitializedKey, 1);
            PlayerPrefs.Save();
        }

        private sealed class DisplayInitRunner : MonoBehaviour
        {
            private IEnumerator Start()
            {
                // Unity applies display changes at the end of the frame. Wait one
                // frame so the persisted Screenmanager state is in effect before
                // the one-time default overrides it.
                yield return null;
                ApplyFirstLaunchDefault();
                Destroy(gameObject);
            }
        }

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
            string text = Screen.fullScreen ? Oc2Loc.T("전체 화면 켜짐") : Oc2Loc.T("전체 화면 꺼짐");
            if (_label != null && _label.text != text) _label.text = text;
        }

        private static void Toggle()
        {
            if (Screen.fullScreen)
            {
                Screen.fullScreenMode = FullScreenMode.Windowed;
                return;
            }

            // Enter fullscreen at the display's native resolution, not at whatever
            // window size happens to be persisted.
            Vector2Int size = NativeDisplaySize();
            if (size.x > 0 && size.y > 0)
                Screen.SetResolution(size.x, size.y, FullScreenMode.FullScreenWindow);
            else
                Screen.fullScreenMode = FullScreenMode.FullScreenWindow;
        }
    }
}
