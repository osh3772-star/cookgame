using TMPro;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Builds palette-styled uGUI elements bound to MalgunGothicBold SDF,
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

        public static void EnsureOverlayCanvas(GameObject host, int sortingOrder)
        {
            var canvas = host.GetComponent<Canvas>();
            if (canvas == null) canvas = host.AddComponent<Canvas>();
            // Draw screen UI outside the scene camera's depth and post-processing.
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.worldCamera = null;
            canvas.sortingOrder = sortingOrder;

            var scaler = host.GetComponent<CanvasScaler>();
            if (scaler == null) scaler = host.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            scaler.matchWidthOrHeight = 0.5f;

            if (host.GetComponent<GraphicRaycaster>() == null) host.AddComponent<GraphicRaycaster>();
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

        internal static void SetServicePanel(Image image, bool paper = false)
        {
            image.sprite = Resources.Load<Sprite>(paper ? "Sprites/service_receipt" : "Sprites/service_enamel");
            image.type = Image.Type.Sliced;
            image.color = Color.white;
        }

        internal static void AddServiceSeal(RectTransform parent, Vector2 anchor, Vector2 position, float size)
        {
            var image = new GameObject("ServiceSeal", typeof(RectTransform), typeof(Image)).GetComponent<Image>();
            image.rectTransform.SetParent(parent, false);
            image.rectTransform.anchorMin = image.rectTransform.anchorMax = anchor;
            image.rectTransform.sizeDelta = Vector2.one * size;
            image.rectTransform.anchoredPosition = position;
            image.sprite = Resources.Load<Sprite>("Sprites/service_cloche");
            image.preserveAspect = true;
            image.raycastTarget = false;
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

            var feedback = rt.gameObject.AddComponent<Oc2ButtonFeedback>();

            // Focus artwork (UI screen pilot): the Fubuki confirm-action
            // button face, shown as an overlay while the button is hovered
            // or selected. Wiring it here, in the one factory every screen
            // builds its buttons through, restyles all screens at once. The
            // overlay is added before the label so the label stays on top,
            // and it never intercepts raycasts. Screens with their own
            // state artwork (world-map tabs) remove it again.
            var focusSprite = catalog != null ? catalog.GetSprite("ui_button_focused") : null;
            if (focusSprite != null)
            {
                var focusGo = new GameObject("FocusArt");
                focusGo.transform.SetParent(rt, false);
                var focusRt = focusGo.AddComponent<RectTransform>();
                focusRt.anchorMin = Vector2.zero;
                focusRt.anchorMax = Vector2.one;
                focusRt.offsetMin = new Vector2(-5f, -5f);
                focusRt.offsetMax = new Vector2(5f, 5f);
                var focusImg = focusGo.AddComponent<Image>();
                focusImg.sprite = focusSprite;
                focusImg.type = Image.Type.Simple;
                focusImg.color = Color.white;
                focusImg.raycastTarget = false;
                focusGo.SetActive(false);
                feedback.SetFocusArt(focusImg);
            }

            var btn = rt.gameObject.AddComponent<Button>();
            // No selection on click: a selected widget would also receive gameplay
            // Enter / pad A as UI Submit (pausing on a 1P grab, re-cycling chefs).
            btn.navigation = new Navigation { mode = Navigation.Mode.None };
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
            // No selection on click: a selected widget would also receive gameplay
            // Enter / pad A as UI Submit (pausing on a 1P grab, re-cycling chefs).
            slider.navigation = new Navigation { mode = Navigation.Mode.None };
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

    /// <summary>
    /// Pointer feedback shared by every factory-built button (feedback pass):
    /// a hover cue on pointer enter and a scale pop on pointer down. Before
    /// this, no button anywhere had a hover hook (IPointerEnter appeared zero
    /// times in the codebase) and press feedback was the shared ColorBlock
    /// tint alone. The UI screen pilot layers the focus-art overlay on top:
    /// the overlay (wired by CreateButton via SetFocusArt) is visible while
    /// the pointer hovers the button or the button holds EventSystem
    /// selection, so the focused state is real artwork, not just a tint.
    /// </summary>
    public sealed class Oc2ButtonFeedback : MonoBehaviour, IPointerEnterHandler, IPointerExitHandler, IPointerDownHandler, ISelectHandler, IDeselectHandler
    {
        private RectTransform _rt;
        private Vector3 _baseScale = Vector3.one;
        private Coroutine _popCo;
        private Image _focusArt;
        private bool _pointerInside;
        private bool _selected;

        private void Awake()
        {
            _rt = transform as RectTransform;
            if (_rt != null) _baseScale = _rt.localScale;
        }

        private void OnEnable()
        {
            // A press pop interrupted by the host modal closing must not
            // leave the button stuck at a mid-pop scale.
            if (_rt != null) _rt.localScale = _baseScale;
            _pointerInside = false;
            _selected = false;
            RefreshFocusArt();
        }

        private void OnDisable()
        {
            _pointerInside = false;
            _selected = false;
            RefreshFocusArt();
        }

        public void SetFocusArt(Image art)
        {
            _focusArt = art;
            RefreshFocusArt();
        }

        private void RefreshFocusArt()
        {
            if (_focusArt == null) return;
            var btn = GetComponent<Button>();
            bool show = (_pointerInside || _selected) && (btn == null || btn.interactable);
            if (_focusArt.gameObject.activeSelf != show)
                _focusArt.gameObject.SetActive(show);
        }

        public void OnPointerEnter(PointerEventData eventData)
        {
            Oc2AudioDirector.Instance.PlaySfx("ui_hover_01", 0.35f);
            _pointerInside = true;
            RefreshFocusArt();
        }

        public void OnPointerExit(PointerEventData eventData)
        {
            _pointerInside = false;
            RefreshFocusArt();
        }

        public void OnSelect(BaseEventData eventData)
        {
            _selected = true;
            RefreshFocusArt();
        }

        public void OnDeselect(BaseEventData eventData)
        {
            _selected = false;
            RefreshFocusArt();
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            if (_rt == null) return;
            if (_popCo != null) StopCoroutine(_popCo);
            _rt.localScale = _baseScale;
            _popCo = StartCoroutine(Oc2Ease.PopTransform(_rt, _baseScale, 0.9f, 0.16f, true));
        }
    }
}
