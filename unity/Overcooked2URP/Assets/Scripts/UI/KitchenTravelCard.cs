using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    // Stage entry and the map use photographs captured with the actual kitchen camera.
    internal sealed class KitchenTravelCard
    {
        private readonly RectTransform _paper;
        private readonly RawImage _photo;
        private readonly TextMeshProUGUI _route, _title, _target, _guide, _percent;
        private readonly RectTransform _fill;

        internal KitchenTravelCard(RectTransform parent, Oc2AssetCatalog catalog)
        {
            var middle = new Vector2(.5f, .5f);
            _paper = Oc2UiFactory.CreatePanel("KitchenTravelCard", parent, catalog,
                Oc2Palette.HudParchment, new Vector2(1392f, 632f), middle, middle, Vector2.zero);
            Oc2UiFactory.SetServicePanel(_paper.GetComponent<Image>(), paper: true);
            var frame = Box("PhotoMount", .027f, .20f, .545f, .86f, "#233D3B");
            _photo = AddPhoto(frame);
            var ink = Oc2Palette.Hex("#233D3B");
            _route = Label("Route", .575f, .724f, .967f, .845f, 25f, Oc2Palette.Hex("#56654F"));
            _title = Label("Course", .575f, .49f, .967f, .723f, 49f, ink);
            _target = Label("ScoreTarget", .575f, .345f, .967f, .47f, 29f, Oc2Palette.Hex("#754528"));
            Box("Divider", .575f, .303f, .962f, .31f, "#B9AA84");
            _percent = Label("Progress", .575f, .19f, .966f, .29f, 26f, ink);
            var rail = Box("ProgressRail", .575f, .15f, .961f, .169f, "#C1B899");
            _fill = Oc2UiFactory.CreatePanel("ProgressValue", rail, null, Oc2Palette.Hex("#34796C"),
                Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);
            _fill.GetComponent<Image>().raycastTarget = false;
            _guide = Label("Controls", .04f, .025f, .55f, .17f, 23f, ink);
            _paper.gameObject.SetActive(false);

            RectTransform Box(string name, float x1, float y1, float x2, float y2, string color)
            {
                var panel = Oc2UiFactory.CreatePanel(name, _paper, null, Oc2Palette.Hex(color), Vector2.zero,
                    new Vector2(x1, y1), new Vector2(x2, y2), Vector2.zero);
                panel.GetComponent<Image>().raycastTarget = false;
                return panel;
            }

            TextMeshProUGUI Label(string name, float x1, float y1, float x2, float y2, float size, Color color)
            {
                var label = Oc2UiFactory.CreateText(name, _paper, catalog, string.Empty, size,
                    color, TextAlignmentOptions.MidlineLeft, false);
                var rt = label.rectTransform;
                rt.anchorMin = new Vector2(x1, y1);
                rt.anchorMax = new Vector2(x2, y2);
                rt.offsetMin = rt.offsetMax = Vector2.zero;
                label.enableAutoSizing = true;
                label.fontSizeMin = size * .72f;
                label.fontSizeMax = size;
                label.raycastTarget = false;
                return label;
            }
        }

        internal static Texture2D Photo(string stageId) =>
            string.IsNullOrEmpty(stageId) ? null : Resources.Load<Texture2D>("StagePostcards/" + stageId);

        internal static RawImage AddPhoto(RectTransform mount)
        {
            var go = new GameObject("KitchenPhotograph", typeof(RectTransform), typeof(RawImage));
            var rt = (RectTransform)go.transform;
            rt.SetParent(mount, false);
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = new Vector2(4f, 4f);
            rt.offsetMax = new Vector2(-4f, -4f);
            var image = go.GetComponent<RawImage>();
            image.raycastTarget = false;
            return image;
        }

        internal bool Show(string stageId, string title, string target, string guide)
        {
            var photo = Photo(stageId);
            if (photo == null) { Hide(); return false; }
            var course = Oc2CourseData.GetCourse(stageId);
            _photo.texture = photo;
            string courseTitle = course?.titleKo ?? title;
            _title.text = Oc2Loc.T(courseTitle);
            _route.text = title == courseTitle ? string.Empty : Oc2Loc.T(title);
            _target.text = target;
            _guide.text = guide;
            _paper.gameObject.SetActive(true);
            return true;
        }

        internal void Progress(float value, string label)
        {
            if (!_paper.gameObject.activeSelf) return;
            _fill.anchorMax = new Vector2(Mathf.Clamp01(value), 1f);
            _percent.text = label;
        }

        internal void Hide()
        {
            _paper.gameObject.SetActive(false);
            _photo.texture = null;
        }
    }
}
