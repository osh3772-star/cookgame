using UnityEditor;

namespace Overcooked.Editor
{
    /// <summary>
    /// Editor-only switch for Oc2GameSession.PlaytestUnlockAllStages.
    /// The game ships with progression locks on (flag false); tick
    /// "Overcooked/개발/전 스테이지 열기" to open every stage while working in
    /// the editor. The choice is stored per machine in EditorPrefs and
    /// re-applied after every script reload and when entering Play Mode.
    /// Player builds can use the -unlockAllStages command-line argument.
    /// </summary>
    [InitializeOnLoad]
    public static class Oc2DevUnlockMenu
    {
        private const string MenuPath = "Overcooked/개발/전 스테이지 열기";
        private const string PrefKey = "Overcooked.Dev.UnlockAllStages";

        static Oc2DevUnlockMenu()
        {
            Apply();
            EditorApplication.playModeStateChanged += state =>
            {
                if (state == PlayModeStateChange.ExitingEditMode || state == PlayModeStateChange.EnteredPlayMode)
                    Apply();
            };
        }

        private static bool Enabled
        {
            get => EditorPrefs.GetBool(PrefKey, false);
            set => EditorPrefs.SetBool(PrefKey, value);
        }

        private static void Apply()
        {
            // Only turn the flag on; never force it off over a -unlockAllStages run or a test that set it.
            if (Enabled) Oc2GameSession.PlaytestUnlockAllStages = true;
        }

        [MenuItem(MenuPath, false, 2000)]
        private static void Toggle()
        {
            Enabled = !Enabled;
            Oc2GameSession.PlaytestUnlockAllStages = Enabled;
            UnityEngine.Debug.Log(Enabled
                ? "[Overcooked] 개발용: 전 스테이지 열림 (월드맵을 다시 열면 반영)"
                : "[Overcooked] 개발용 전체 열기 끔: 누적 별 해금 규칙 적용");
        }

        [MenuItem(MenuPath, true)]
        private static bool ToggleValidate()
        {
            Menu.SetChecked(MenuPath, Enabled);
            return true;
        }
    }
}
