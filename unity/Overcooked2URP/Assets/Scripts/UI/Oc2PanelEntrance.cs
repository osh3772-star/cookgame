using System.Collections;
using UnityEngine;

namespace Overcooked
{
    // Slides a panel from its resting anchor on each open, including while the game is paused.
    internal sealed class Oc2PanelEntrance : MonoBehaviour
    {
        private RectTransform _panel;
        private CanvasGroup _group;
        private Vector2 _rest;
        private Vector2 _offset;

        internal static void Attach(RectTransform panel, Vector2 offset)
        {
            var motion = panel.gameObject.AddComponent<Oc2PanelEntrance>();
            motion._panel = panel;
            motion._rest = panel.anchoredPosition;
            motion._offset = offset;
            motion._group = panel.gameObject.AddComponent<CanvasGroup>();
        }

        private void OnEnable()
        {
            if (_panel != null) StartCoroutine(Arrive());
        }

        private IEnumerator Arrive()
        {
            yield return Oc2Ease.Tween(0.24f, t =>
            {
                _panel.anchoredPosition = _rest + _offset * (1f - t);
                _group.alpha = Mathf.Lerp(0.35f, 1f, t);
            }, Oc2Ease.OutCubic, true);
        }

        private void OnDisable()
        {
            if (_panel == null) return;
            StopAllCoroutines();
            _panel.anchoredPosition = _rest;
            _group.alpha = 1f;
        }
    }
}
