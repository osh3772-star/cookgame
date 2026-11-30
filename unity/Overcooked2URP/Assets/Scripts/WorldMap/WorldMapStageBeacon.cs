using TMPro;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// 3D stage beacon plinth, star indicator, and floating world-space badge on the Onion Kingdom map.
    /// Pulses via Oc2Ease when the food truck enters range.
    /// </summary>
    public sealed class WorldMapStageBeacon : MonoBehaviour
    {
        public string StageId { get; private set; }
        public string Label { get; private set; }
        public string WorldTitle { get; private set; }
        public string StageKind { get; private set; }
        public bool IsHighlightPlayable { get; private set; }
        public bool IsLocked { get; private set; }
        public int BestStars { get; private set; }
        public int BestScore { get; private set; }

        private Transform _crownTransform;
        private Renderer _ringRenderer;
        private SpriteRenderer _caretRenderer;
        private SpriteRenderer _glowRenderer;
        private float _glowBaseScale = 1f;
        private Color _glowColor = Color.white;
        private MaterialPropertyBlock _mpb;
        private bool _focused;
        private float _focusAnim;

        public void Initialize(
            WorldMapStageJson spec,
            Oc2AssetCatalog catalog,
            int bestStars,
            int bestScore,
            bool isLocked = false)
        {
            StageId = spec.id;
            Label = spec.label;
            WorldTitle = spec.world;
            StageKind = spec.kind;
            BestStars = bestStars;
            BestScore = bestScore;
            IsLocked = isLocked;
            IsHighlightPlayable = StageId == "tutorial"
                || StageKind == "winter"
                || (!string.IsNullOrEmpty(StageId) && (StageId.StartsWith("story-1-") || StageId.StartsWith("story-2-") || StageId.StartsWith("story-3-") || StageId.StartsWith("story-4-")));

            _mpb = new MaterialPropertyBlock();

            // Glowing base halo disc anchored slightly above map road surface
            var ringGo = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            ringGo.name = "BeaconRing";
            DestroyImmediate(ringGo.GetComponent<Collider>());
            ringGo.transform.SetParent(transform, false);
            ringGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.105f : 0.07f, 0f);
            ringGo.transform.localScale = IsHighlightPlayable
                ? new Vector3(1.15f, 0.03f, 1.15f)
                : new Vector3(0.86f, 0.025f, 0.86f);

            _ringRenderer = ringGo.GetComponent<Renderer>();
            Color ringColor = IsLocked
                ? Oc2Palette.CounterTopSlate
                : (IsHighlightPlayable
                    ? Oc2Palette.AccentGold
                    : (StageKind == "kevin" ? Oc2Palette.Chef2RingGold : Oc2Palette.Chef1RingCyan));
            if (catalog != null && catalog.ringChef1Mat != null)
            {
                _ringRenderer.sharedMaterial = IsHighlightPlayable ? catalog.ringChef2Mat : catalog.ringChef1Mat;
            }
            _mpb.SetColor("_BaseColor", ringColor * 1.1f);
            _ringRenderer.SetPropertyBlock(_mpb);

            // Stone plinth grounding the beacon on the terrain instead of a
            // bare floating disc. Winter stages already sit on sculpted Blender
            // frosted-slate octagonal plazas, so use a sleek frost-trim inner ring.
            var plinth = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            plinth.name = "BeaconPlinth";
            DestroyImmediate(plinth.GetComponent<Collider>());
            plinth.transform.SetParent(transform, false);
            plinth.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.055f : 0.02f, 0f);
            float plinthRadius = StageKind == "winter" ? 1.24f : (IsHighlightPlayable ? 1.55f : 1.25f);
            plinth.transform.localScale = new Vector3(plinthRadius, 0.035f, plinthRadius);
            var plinthRenderer = plinth.GetComponent<Renderer>();
            if (catalog != null && catalog.crispPlateMat != null)
            {
                plinthRenderer.sharedMaterial = catalog.crispPlateMat;
            }
            var plinthMpb = new MaterialPropertyBlock();
            Color plinthBase = IsLocked
                ? Oc2Palette.HudTextMuted
                : (StageKind == "winter" ? new Color(0.76f, 0.87f, 0.96f) : new Color(0.72f, 0.73f, 0.76f));
            plinthMpb.SetColor("_BaseColor", plinthBase);
            plinthRenderer.SetPropertyBlock(plinthMpb);

            // Soft ground glow in the ring colour (radial ui_circle sprite laid
            // flat just above the plinth); pulses while the beacon is focused.
            var glowSprite = catalog != null ? catalog.GetSprite("ui_circle") : null;
            if (glowSprite != null)
            {
                var glowGo = new GameObject("BeaconGlow");
                glowGo.transform.SetParent(transform, false);
                glowGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.145f : 0.12f, 0f);
                glowGo.transform.localRotation = Quaternion.Euler(-90f, 0f, 0f);
                float glowWidth = Mathf.Max(glowSprite.bounds.size.x, 0.01f);
                _glowBaseScale = (IsHighlightPlayable ? 4.4f : 3.4f) / glowWidth;
                glowGo.transform.localScale = Vector3.one * _glowBaseScale;
                _glowRenderer = glowGo.AddComponent<SpriteRenderer>();
                _glowRenderer.sprite = glowSprite;
                _glowColor = ringColor;
                _glowColor.a = IsLocked ? 0.10f : 0.34f;
                _glowRenderer.color = _glowColor;
            }

            // Floating diamond/flag badge holder
            _crownTransform = new GameObject("Crown").transform;
            _crownTransform.SetParent(transform, false);
            _crownTransform.localPosition = new Vector3(0f, 0.92f, 0f);

            var diamond = GameObject.CreatePrimitive(PrimitiveType.Cube);
            diamond.name = "StarGem";
            DestroyImmediate(diamond.GetComponent<Collider>());
            diamond.transform.SetParent(_crownTransform, false);
            diamond.transform.localRotation = Quaternion.Euler(45f, 45f, 0f);
            diamond.transform.localScale = Vector3.one * (IsHighlightPlayable ? 0.24f : 0.16f);
            var gemRenderer = diamond.GetComponent<Renderer>();
            if (catalog != null && catalog.brassGoldMat != null)
            {
                gemRenderer.sharedMaterial = catalog.brassGoldMat;
            }
            var gemMpb = new MaterialPropertyBlock();
            gemMpb.SetColor("_BaseColor", IsLocked ? Oc2Palette.CounterTopSlate : (bestStars > 0 ? Oc2Palette.StatusEmerald : ringColor));
            gemRenderer.SetPropertyBlock(gemMpb);

            // Pennant flag on a slim pole — the "nodes and flags" marker from the
            // Fubuki UI reference sheet, tinted like the beacon ring.
            var pole = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            pole.name = "FlagPole";
            DestroyImmediate(pole.GetComponent<Collider>());
            pole.transform.SetParent(_crownTransform, false);
            pole.transform.localPosition = new Vector3(0.17f, 0.26f, 0f);
            pole.transform.localScale = new Vector3(0.035f, 0.27f, 0.035f);
            var poleRenderer = pole.GetComponent<Renderer>();
            if (catalog != null && catalog.brassGoldMat != null) poleRenderer.sharedMaterial = catalog.brassGoldMat;

            var flag = GameObject.CreatePrimitive(PrimitiveType.Cube);
            flag.name = "FlagPennant";
            DestroyImmediate(flag.GetComponent<Collider>());
            flag.transform.SetParent(_crownTransform, false);
            flag.transform.localPosition = new Vector3(0.17f + 0.16f, 0.44f, 0f);
            flag.transform.localScale = new Vector3(0.32f, 0.19f, 0.03f);
            var flagRenderer = flag.GetComponent<Renderer>();
            if (catalog != null && catalog.crispPlateMat != null) flagRenderer.sharedMaterial = catalog.crispPlateMat;
            var flagMpb = new MaterialPropertyBlock();
            flagMpb.SetColor("_BaseColor", IsLocked ? Oc2Palette.CounterTopSlate : ringColor);
            flagRenderer.SetPropertyBlock(flagMpb);

            // Selection caret (Fubuki world-map UI art): a downward triangle
            // hovering over the focused stage, like the original game's
            // selected-stage marker. Fades in with the focus animation.
            var caretSprite = catalog != null ? catalog.GetSprite("worldmap_selection_caret") : null;
            if (caretSprite != null)
            {
                var caretGo = new GameObject("SelectionCaret");
                caretGo.transform.SetParent(_crownTransform, false);
                caretGo.transform.localPosition = new Vector3(0f, 1.04f, 0f);
                float spriteWidth = Mathf.Max(caretSprite.bounds.size.x, 0.01f);
                caretGo.transform.localScale = Vector3.one * (0.62f / spriteWidth);
                _caretRenderer = caretGo.AddComponent<SpriteRenderer>();
                _caretRenderer.sprite = caretSprite;
                _caretRenderer.color = new Color(1f, 1f, 1f, 0f);
            }

            // Home pin over the tutorial beacon: the "start here" house marker
            // from the Fubuki world-map art, bobbing with the crown.
            if (StageId == "tutorial" && catalog != null)
            {
                var homeSprite = catalog.GetSprite("home_marker");
                if (homeSprite != null)
                {
                    var homeGo = new GameObject("HomeMarker");
                    homeGo.transform.SetParent(_crownTransform, false);
                    homeGo.transform.localPosition = new Vector3(0f, 1.62f, 0f);
                    float homeWidth = Mathf.Max(homeSprite.bounds.size.x, 0.01f);
                    homeGo.transform.localScale = Vector3.one * (0.85f / homeWidth);
                    var hsr = homeGo.AddComponent<SpriteRenderer>();
                    hsr.sprite = homeSprite;
                }
            }

            // World-space TMP badge facing the 3/4 camera (+50° X, 0° Y)
            var labelGo = new GameObject("BadgeText");
            labelGo.transform.SetParent(_crownTransform, false);
            labelGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.50f : 0.36f, 0f);
            labelGo.transform.localRotation = Quaternion.Euler(42f, 0f, 0f);
            var tmp = labelGo.AddComponent<TextMeshPro>();
            tmp.font = catalog != null ? catalog.malgunFont : null;
            tmp.text = IsLocked ? $"{Label} · 잠김" : Label;
            tmp.fontSize = IsHighlightPlayable ? 4.4f : 3.2f;
            tmp.fontStyle = FontStyles.Bold;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.color = IsLocked ? Oc2Palette.HudTextMuted : (IsHighlightPlayable ? Oc2Palette.AccentGold : Oc2Palette.HudParchment);
            tmp.outlineWidth = StageKind == "winter" ? 0.32f : 0.24f;
            tmp.outlineColor = StageKind == "winter" ? new Color32(18, 30, 52, 255) : Oc2Palette.HudTextEspresso;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            var rt = tmp.rectTransform;
            rt.sizeDelta = new Vector2(3.6f, 1.0f);

            // Star record as sprites above the badge (UI screen pilot),
            // replacing the '★' glyphs the badge text used to carry.
            var earnedSprite = catalog != null ? catalog.GetSprite("rank_star") : null;
            var unearnedSprite = catalog != null ? catalog.GetSprite("stage-rank-star-unearned") : null;
            if (!IsLocked && earnedSprite != null && unearnedSprite != null)
            {
                int slots = StarSlotCount(spec);
                const float starWidth = 0.30f;
                const float starGap = 0.07f;
                float totalWidth = slots * starWidth + (slots - 1) * starGap;
                var rowGo = new GameObject("BadgeStars");
                rowGo.transform.SetParent(_crownTransform, false);
                rowGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.94f : 0.82f, 0f);
                rowGo.transform.localRotation = Quaternion.Euler(42f, 0f, 0f);
                for (int i = 0; i < slots; i++)
                {
                    var starGo = new GameObject($"BadgeStar{i}");
                    starGo.transform.SetParent(rowGo.transform, false);
                    starGo.transform.localPosition = new Vector3(-totalWidth / 2f + starWidth / 2f + i * (starWidth + starGap), 0f, 0f);
                    var renderer = starGo.AddComponent<SpriteRenderer>();
                    renderer.sprite = i < bestStars ? earnedSprite : unearnedSprite;
                    float nativeWidth = Mathf.Max(renderer.sprite.bounds.size.x, 0.01f);
                    starGo.transform.localScale = Vector3.one * (starWidth / nativeWidth);
                }
            }
        }

        private static int StarSlotCount(WorldMapStageJson spec)
        {
            string key = spec != null && !string.IsNullOrEmpty(spec.courseId) ? spec.courseId : spec?.id;
            var course = key != null ? Oc2CourseData.GetCourse(key) : null;
            if (course == null) return 3;
            return course.GetStarThresholds(1).star4 > 0 || course.GetStarThresholds(2).star4 > 0 ? 4 : 3;
        }

        public void SetFocused(bool focused)
        {
            _focused = focused;
        }

        // ~70 beacons tick every frame on the title/world map and at most one
        // is focused. A resting beacon only bobs its crown; its caret, ring,
        // glow and crown scale are written once and then left alone instead
        // of being re-dirtied every frame with identical values.
        private bool _idleApplied;
        private float _idleRingRadius = -1f;

        private void Update()
        {
            if (_crownTransform == null) return;
            float target = _focused ? 1f : 0f;
            _focusAnim = Mathf.MoveTowards(_focusAnim, target, Time.deltaTime * 6f);

            if (!_focused && _focusAnim <= 0f)
            {
                float idleBob = Mathf.Sin(Time.time * 2.6f + transform.position.x * 0.4f) * 0.08f;
                _crownTransform.localPosition = new Vector3(0f, 0.88f + idleBob, 0f);
                float radius = IsHighlightPlayable ? 1.15f : 0.86f;
                if (_idleApplied && radius == _idleRingRadius) return;
                _idleApplied = true;
                _idleRingRadius = radius;
                _crownTransform.localScale = Vector3.one;
                if (_caretRenderer != null)
                {
                    var restCaret = _caretRenderer.color;
                    restCaret.a = 0f;
                    _caretRenderer.color = restCaret;
                }
                if (_ringRenderer != null)
                    _ringRenderer.transform.localScale = new Vector3(radius, 0.03f, radius);
                if (_glowRenderer != null)
                {
                    _glowRenderer.transform.localScale = Vector3.one * _glowBaseScale;
                    var restGlow = _glowColor;
                    restGlow.a = _glowColor.a * 0.85f;
                    _glowRenderer.color = restGlow;
                }
                return;
            }
            _idleApplied = false;
            float ease = Oc2Ease.OutBack(_focusAnim);

            if (_caretRenderer != null)
            {
                var caretColor = _caretRenderer.color;
                caretColor.a = _focusAnim;
                _caretRenderer.color = caretColor;
            }
            float bob = Mathf.Sin(Time.time * 2.6f + transform.position.x * 0.4f) * 0.08f;
            _crownTransform.localPosition = new Vector3(0f, 0.88f + bob + ease * 0.24f, 0f);
            _crownTransform.localScale = Vector3.one * (1f + ease * 0.32f);
            if (_ringRenderer != null)
            {
                float ringPulse = _focused ? 1.18f + 0.08f * Mathf.Sin(Time.time * 6f) : 1f;
                float baseRadius = IsHighlightPlayable ? 1.15f : 0.86f;
                _ringRenderer.transform.localScale = new Vector3(baseRadius * ringPulse, 0.03f, baseRadius * ringPulse);
            }
            if (_glowRenderer != null)
            {
                float glowPulse = _focused ? 1.10f + 0.07f * Mathf.Sin(Time.time * 6f) : 1f;
                _glowRenderer.transform.localScale = Vector3.one * (_glowBaseScale * glowPulse);
                var gc = _glowColor;
                gc.a = _glowColor.a * (0.85f + 0.30f * _focusAnim);
                _glowRenderer.color = gc;
            }
        }
    }
}
