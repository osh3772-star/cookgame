using System;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    internal sealed class Oc2OnlineKitchenPanel
    {
        private readonly RectTransform _panel;
        private readonly TextMeshProUGUI _status;
        private readonly TextMeshProUGUI _hostCode;
        private readonly TMP_InputField _input;
        private readonly Button _host;
        private readonly Button _join;
        private readonly Button _copy;
        private readonly Button _leave;

        public Oc2OnlineKitchenPanel(Transform parent, Action host, Action<string> join, Action copy, Action leave)
        {
            var canvasObject = new GameObject("OnlineKitchenCanvas", typeof(RectTransform),
                typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            canvasObject.transform.SetParent(parent, false);

            var canvas = canvasObject.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 200;
            var scaler = canvasObject.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280f, 720f);
            scaler.matchWidthOrHeight = 0.5f;

            var catalog = Oc2AssetCatalog.LoadDefault();
            _panel = Oc2UiFactory.CreatePanel("OnlineKitchenPanel", canvasObject.transform, catalog,
                Oc2Palette.HudPanelSlate, new Vector2(320, 138), Vector2.one, Vector2.one, Vector2.zero);
            _status = Oc2UiFactory.CreateText("Status", _panel, catalog, string.Empty, 16,
                Oc2Palette.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            SetRow(_status.rectTransform, 8, 40, 0);
            _status.overflowMode = TextOverflowModes.Ellipsis;
            _status.raycastTarget = false;
            _hostCode = Oc2UiFactory.CreateText("JoinCode", _panel, catalog, string.Empty, 19,
                Oc2Palette.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            SetRow(_hostCode.rectTransform, 52, 34, 100);
            _hostCode.raycastTarget = false;

            var inputRect = Oc2UiFactory.CreatePanel("JoinCodeInput", _panel, catalog,
                Oc2Palette.HudPanelNavy, new Vector2(296, 33), new Vector2(0.5f, 1f),
                new Vector2(0.5f, 1f), new Vector2(0, -64));
            _input = inputRect.gameObject.AddComponent<TMP_InputField>();
            _input.targetGraphic = inputRect.GetComponent<Image>();
            _input.textViewport = inputRect;
            _input.textComponent = Oc2UiFactory.CreateText("Code", inputRect, catalog, string.Empty,
                17, Oc2Palette.HudTextLight, TextAlignmentOptions.MidlineLeft, false);
            _input.textComponent.raycastTarget = false;
            var placeholder = Oc2UiFactory.CreateText("Placeholder", inputRect, catalog, "Join code",
                17, new Color(0.76f, 0.81f, 0.87f), TextAlignmentOptions.MidlineLeft, false);
            placeholder.raycastTarget = false;
            _input.placeholder = placeholder;
            _input.characterLimit = 16;

            Vector2 top = new Vector2(0.5f, 1f);
            _host = Oc2UiFactory.CreateButton("HostKitchen", _panel, catalog, "Host kitchen", 15,
                Oc2Palette.AccentOrange, Oc2Palette.HudTextLight, new Vector2(141, 34), top,
                new Vector2(-75, -108), () => host());
            _join = Oc2UiFactory.CreateButton("JoinKitchen", _panel, catalog, "Join kitchen", 15,
                Oc2Palette.StatusEmerald, Oc2Palette.HudPanelNavy, new Vector2(141, 34), top,
                new Vector2(75, -108), () => join(_input.text));
            _leave = Oc2UiFactory.CreateButton("LeaveKitchen", _panel, catalog, "Leave online kitchen", 15,
                Oc2Palette.HudPanelNavy, Oc2Palette.HudTextLight, new Vector2(230, 34), top,
                new Vector2(0, -64), () => leave());
            _copy = Oc2UiFactory.CreateButton("CopyJoinCode", _panel, catalog, "Copy code", 14,
                Oc2Palette.HudPanelNavy, Oc2Palette.HudTextLight, new Vector2(94, 30), top,
                new Vector2(100, -69), () => copy());

            _input.onValueChanged.AddListener(value => _join.interactable = !string.IsNullOrWhiteSpace(value));
            _input.onSubmit.AddListener(value =>
            {
                if (!string.IsNullOrWhiteSpace(value)) join(value);
            });
            _join.interactable = false;
        }

        public void Refresh(string status, string code, bool inKitchen, bool working, bool connected)
        {
            bool showCode = !string.IsNullOrEmpty(code) && !connected;
            _status.text = status;
            _hostCode.text = showCode ? "Join code " + code : string.Empty;
            _hostCode.gameObject.SetActive(showCode);
            _copy.gameObject.SetActive(showCode);
            _input.gameObject.SetActive(!inKitchen);
            _host.gameObject.SetActive(!inKitchen);
            _join.gameObject.SetActive(!inKitchen);
            _leave.gameObject.SetActive(inKitchen && !working);
            _host.interactable = !working;
            _join.interactable = !working && !string.IsNullOrWhiteSpace(_input.text);

            float height = !inKitchen || showCode ? 138 : working ? 52 : 96;
            Vector2 anchor = inKitchen ? new Vector2(1, 0) : Vector2.one;
            _panel.anchorMin = anchor;
            _panel.anchorMax = anchor;
            _panel.pivot = anchor;
            _panel.anchoredPosition = new Vector2(-14, inKitchen ? 84 : -14);
            _panel.sizeDelta = new Vector2(320, height);
            var leaveRect = (RectTransform)_leave.transform;
            leaveRect.anchoredPosition = new Vector2(0, showCode ? -108 : -64);
        }

        private static void SetRow(RectTransform rect, float top, float height, float rightMargin)
        {
            rect.anchorMin = new Vector2(0, 1);
            rect.anchorMax = new Vector2(1, 1);
            rect.offsetMin = new Vector2(12, -top - height);
            rect.offsetMax = new Vector2(-12 - rightMargin, -top);
        }
    }
}
