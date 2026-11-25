using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Builds palette-styled ScreenSpaceCamera uGUI elements bound to MalgunGothicBold SDF,
    /// avoiding default Unity uGUI gray skin or untinted white panels anywhere.
    /// </summary>
    public static class Oc2UiFactory
    {
        /// <summary>
        /// Shared quit path for menu buttons (title screen, settings, pause):
        /// stops play mode in the editor, quits the application in player builds.
        /// </summary>
        public static void QuitGame()
        {
#if UNITY_EDITOR
            UnityEditor.EditorApplication.isPlaying = false;
#else
            Application.Quit();
#endif
        }

        public static Canvas EnsureScreenCameraCanvas(GameObject host, Camera cam, int sortingOrder = 10)
        {
            var canvas = host.GetComponent<Canvas>();
            if (canvas == null) canvas = host.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceCamera;
            canvas.worldCamera = cam != null ? cam : Camera.main;
            canvas.planeDistance = 1.0f;
            canvas.sortingOrder = sortingOrder;

            var scaler = host.GetComponent<CanvasScaler>();
            if (scaler == null) scaler = host.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            scaler.matchWidthOrHeight = 0.5f;

            if (host.GetComponent<GraphicRaycaster>() == null) host.AddComponent<GraphicRaycaster>();
            return canvas;
        }

        public static RectTransform CreatePanel(string name, Transform parent, Oc2AssetCatalog catalog, Color color, Vector2 size, Vector2 anchorMin, Vector2 anchorMax, Vector2 anchoredPos)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = anchoredPos;

            var img = go.AddComponent<Image>();
            img.sprite = catalog != null ? catalog.GetSprite("ui_card") : null;
            img.type = img.sprite != null ? Image.Type.Sliced : Image.Type.Simple;
            img.color = color;
            return rt;
        }

        public static TextMeshProUGUI CreateText(string name, Transform parent, Oc2AssetCatalog catalog, string text, float fontSize, Color color,
            TextAlignmentOptions align = TextAlignmentOptions.Center, bool addShadow = true)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = new Vector2(12f, 6f);
            rt.offsetMax = new Vector2(-12f, -6f);

            var tmp = go.AddComponent<TextMeshProUGUI>();
            if (catalog != null && catalog.malgunFont != null) tmp.font = catalog.malgunFont;
            tmp.text = text;
            tmp.fontSize = fontSize;
            tmp.fontStyle = FontStyles.Bold;
            tmp.color = color;
            tmp.alignment = align;
            tmp.enableAutoSizing = false;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;

            if (addShadow)
            {
                var sh = go.AddComponent<Shadow>();
                sh.effectColor = new Color(0.08f, 0.05f, 0.03f, 0.65f);
                sh.effectDistance = new Vector2(1.5f, -1.5f);
            }
            return tmp;
        }

        public static Button CreateButton(string name, Transform parent, Oc2AssetCatalog catalog, string label, float fontSize,
            Color bgColor, Color textColor, Vector2 size, Vector2 anchor, Vector2 anchoredPos, UnityEngine.Events.UnityAction onClick)
        {
            var rt = CreatePanel(name, parent, catalog, bgColor, size, anchor, anchor, anchoredPos);
            var outline = rt.gameObject.AddComponent<Outline>();
            outline.effectColor = Oc2Palette.HudParchmentBorder;
            outline.effectDistance = new Vector2(2f, -2f);

            var btn = rt.gameObject.AddComponent<Button>();
            var cb = btn.colors;
            cb.normalColor = Color.white;
            cb.highlightedColor = new Color(1.08f, 1.08f, 1.08f, 1f);
            cb.pressedColor = new Color(0.88f, 0.88f, 0.88f, 1f);
            btn.colors = cb;

            CreateText("Label", rt, catalog, label, fontSize, textColor);
            if (onClick != null) btn.onClick.AddListener(onClick);
            return btn;
        }

        public static Slider CreateSlider(string name, Transform parent, Oc2AssetCatalog catalog, float min, float max, float value, UnityEngine.Events.UnityAction<float> onChanged)
        {
            var root = new GameObject(name);
            root.transform.SetParent(parent, false);
            var rt = root.AddComponent<RectTransform>();
            rt.sizeDelta = new Vector2(280f, 28f);

            var bg = CreatePanel("Bg", rt, catalog, Oc2Palette.HudPanelNavy, new Vector2(280f, 14f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);
            var fillArea = new GameObject("FillArea");
            fillArea.transform.SetParent(bg, false);
            var faRt = fillArea.AddComponent<RectTransform>();
            faRt.anchorMin = Vector2.zero;
            faRt.anchorMax = Vector2.one;
            faRt.offsetMin = new Vector2(4f, 2f);
            faRt.offsetMax = new Vector2(-4f, -2f);

            var fill = CreatePanel("Fill", fillArea.transform, catalog, Oc2Palette.AccentGold, Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);

            var handleSlideArea = new GameObject("HandleSlideArea");
            handleSlideArea.transform.SetParent(rt, false);
            var hsaRt = handleSlideArea.AddComponent<RectTransform>();
            hsaRt.anchorMin = Vector2.zero;
            hsaRt.anchorMax = Vector2.one;
            hsaRt.offsetMin = new Vector2(8f, 0f);
            hsaRt.offsetMax = new Vector2(-8f, 0f);

            var handle = CreatePanel("Handle", handleSlideArea.transform, catalog, Oc2Palette.HudParchment, new Vector2(24f, 24f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero);

            var slider = root.AddComponent<Slider>();
            slider.minValue = min;
            slider.maxValue = max;
            slider.value = value;
            slider.fillRect = fill;
            slider.handleRect = handle;
            slider.targetGraphic = handle.GetComponent<Image>();
            if (onChanged != null) slider.onValueChanged.AddListener(onChanged);
            return slider;
        }
    }
}
