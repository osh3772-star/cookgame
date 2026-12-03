using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    internal static class ServiceSettingsStyle
    {
        internal static void Header(RectTransform card, TextMeshProUGUI title)
        {
            var panel = Oc2UiFactory.CreatePanel("MenuHeader", card, null, Oc2Palette.Hex("#172F31"),
                Vector2.zero, new Vector2(.017f,.807f), new Vector2(.983f,.978f), Vector2.zero);
            panel.GetComponent<Image>().raycastTarget = false;
            panel.SetAsFirstSibling();
            title.alignment = TextAlignmentOptions.MidlineLeft;
            title.fontSize = 34f;
            title.color = Oc2Palette.HudParchment;
            title.rectTransform.anchorMin = new Vector2(.065f,.807f);
            title.rectTransform.anchorMax = new Vector2(.83f,.978f);
            Oc2UiFactory.AddServiceSeal(card, new Vector2(.92f,.891f), Vector2.zero, 49f);
            Oc2PanelEntrance.Attach(card, Vector2.down * 20f);
        }

        internal static void Action(Button control, Color tint, bool darkText = false)
        {
            var image = control.GetComponent<Image>();
            Oc2UiFactory.SetServicePanel(image, paper: true);
            image.color = tint;
            var outline = control.GetComponent<Outline>();
            if (outline != null) outline.enabled = false;
            var label = control.GetComponentInChildren<TextMeshProUGUI>();
            if (label != null)
            {
                label.color = darkText ? Oc2Palette.Hex("#182F30") : Color.white;
                label.enableAutoSizing = true;
                label.fontSizeMin = Mathf.Min(16f, label.fontSize);
                label.fontSizeMax = label.fontSize;
            }
        }

        internal static TextMeshProUGUI VolumeLabel(RectTransform card, Oc2AssetCatalog catalog, float row)
        {
            var label = Oc2UiFactory.CreateText("VolumeValue", card, catalog, string.Empty, 20f,
                Oc2Palette.HudParchment, TextAlignmentOptions.MidlineRight, false);
            var rt = label.rectTransform;
            rt.anchorMin = new Vector2(.77f, row-.04f);
            rt.anchorMax = new Vector2(.925f, row+.04f);
            rt.offsetMin = rt.offsetMax = Vector2.zero;
            label.raycastTarget = false;
            return label;
        }

        internal static void SetVolume(TextMeshProUGUI label, float db)
        {
            if (label != null) label.text = db <= -79f ? "OFF" : $"{db:0.#} dB";
        }
    }
}