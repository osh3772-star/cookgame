using System;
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
        public bool IsUnderDevelopment { get; private set; }
        public bool IsMinigame { get; private set; }
        public bool HasMinigameWin { get; private set; }
        public Minigame.MinigameSpec MinigameSpec { get; private set; }
        public string MinigameThemeLabel { get; private set; }
        public int BestStars { get; private set; }
        public int BestScore { get; private set; }

        private Transform _crownTransform;
        private Renderer _ringRenderer;
        private SpriteRenderer _caretRenderer;
        private SpriteRenderer _glowRenderer;
        private SpriteRenderer _trophyRenderer;
        private float _glowBaseScale = 1f;
        private float _baseRingRadius = 0.86f;
        private float _baseRingHeight = 0.03f;
        private float _crownBaseY = 0.88f;
        private Color _glowColor = Color.white;
        private MaterialPropertyBlock _mpb;
        private bool _focused;
        private float _focusAnim;

        public void Initialize(
            WorldMapStageJson spec,
            Oc2AssetCatalog catalog,
            int bestStars,
            int bestScore,
            bool isLocked = false,
            bool isUnderDevelopment = false)
        {
            if (spec == null) throw new ArgumentNullException(nameof(spec));
            IsMinigame = false;
            HasMinigameWin = false;
            MinigameSpec = null;
            StageId = spec.id;
            Label = spec.label;
            WorldTitle = spec.world;
            StageKind = spec.kind;
            BestStars = bestStars;
            BestScore = bestScore;
            IsUnderDevelopment = isUnderDevelopment;
            IsLocked = isLocked || isUnderDevelopment;
            IsHighlightPlayable = StageId == "tutorial"
                || StageKind == "winter"
                || (!string.IsNullOrEmpty(StageId) && (StageId.StartsWith("story-1-") || StageId.StartsWith("story-2-") || StageId.StartsWith("story-3-") || StageId.StartsWith("story-4-")));
            _baseRingRadius = IsHighlightPlayable ? 1.15f : 0.86f;
            _baseRingHeight = IsHighlightPlayable ? 0.03f : 0.025f;
            _crownBaseY = 0.88f;

            _mpb = new MaterialPropertyBlock();

            // Glowing base halo disc anchored slightly above map road surface
            var ringGo = StageWorkshop.Spawn(StageWorkshop.Load("RouteSignalRing"), transform, Vector3.zero, Vector3.one);
            ringGo.name = "BeaconRing";
            ringGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.105f : 0.07f, 0f);
            ringGo.transform.localScale = new Vector3(_baseRingRadius, _baseRingHeight, _baseRingRadius);

            _ringRenderer = ringGo.GetComponent<Renderer>();
            Color ringColor = IsLocked
                ? Oc2Palette.CounterTopSlate
                : (IsHighlightPlayable
                    ? Oc2Palette.AccentGold
                    : (StageKind == "kevin" ? Oc2Palette.Chef2RingGold : Oc2Palette.Chef1RingCyan));
            if (_ringRenderer != null && catalog != null && catalog.ringChef1Mat != null)
            {
                _ringRenderer.sharedMaterial = IsHighlightPlayable ? catalog.ringChef2Mat : catalog.ringChef1Mat;
            }
            _mpb.SetColor("_BaseColor", ringColor * 1.1f);
            if (_ringRenderer != null) _ringRenderer.SetPropertyBlock(_mpb);

            float plinthWidth = StageKind == "winter" ? 1.24f : (IsHighlightPlayable ? 1.55f : 1.25f);
            float plinthY = StageKind == "winter" ? 0.004f : -0.035f;
            PlaceMarker("WayfinderDial", "BeaconPlinth", transform, Vector3.up * plinthY,
                new Vector3(plinthWidth, 1f, plinthWidth), IsLocked ? Oc2Palette.HudTextMuted : Color.white);

            PlaceMarker("RouteEnamelSeal", "RouteSeal", transform,
                Vector3.up * (StageKind == "winter" ? 0.116f : 0.081f),
                Vector3.one * (IsHighlightPlayable ? 0.95f : 0.71f), IsLocked ? Oc2Palette.HudTextMuted : Color.white);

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
                _glowColor.a = IsLocked ? 0.045f : 0.12f;
                _glowRenderer.color = _glowColor;
            }

            // Floating diamond/flag badge holder
            _crownTransform = new GameObject("Crown").transform;
            _crownTransform.SetParent(transform, false);
            _crownTransform.localPosition = new Vector3(0f, 0.92f, 0f);

            Color enamel = IsLocked ? Oc2Palette.HudTextMuted
                : (bestStars > 0 ? Color.Lerp(Color.white, Oc2Palette.StatusEmerald, 0.30f) : Color.white);
            PlaceMarker("ToqueCrest", "StarGem", _crownTransform, new Vector3(-0.88f, 0.44f, -0.066f),
                Vector3.one * 0.63f, enamel);

            // Pennant flag on a slim pole — the "nodes and flags" marker from the
            // Fubuki UI reference sheet, tinted like the beacon ring.
            var pole = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            pole.name = "FlagPole";
            DestroyImmediate(pole.GetComponent<Collider>());
            pole.transform.SetParent(_crownTransform, false);
            pole.transform.localPosition = new Vector3(-0.66f, 0.26f, 0f);
            pole.transform.localScale = new Vector3(0.035f, 0.27f, 0.035f);
            var poleRenderer = pole.GetComponent<Renderer>();
            if (catalog != null && catalog.brassGoldMat != null) poleRenderer.sharedMaterial = catalog.brassGoldMat;

            PlaceMarker("Swallowtail", "FlagPennant", _crownTransform, new Vector3(-0.66f, 0.45f, 0f),
                Vector3.one * 0.94f, IsLocked ? Oc2Palette.CounterTopSlate : ringColor);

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
            tmp.text = IsUnderDevelopment ? Oc2Loc.T("{0} · 개발 중", Label) : IsLocked ? Oc2Loc.T("{0} · 잠김", Label) : Label;
            tmp.fontSize = IsHighlightPlayable ? 4.4f : 3.2f;
            tmp.fontStyle = FontStyles.Bold;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.color = IsLocked ? Oc2Palette.HudTextMuted : (IsHighlightPlayable ? Oc2Palette.AccentGold : Oc2Palette.HudParchment);
            tmp.outlineWidth = StageKind == "winter" ? 0.32f : 0.24f;
            tmp.outlineColor = StageKind == "winter" ? new Color32(18, 30, 52, 255) : Oc2Palette.HudTextEspresso;
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            var rt = tmp.rectTransform;
            rt.sizeDelta = new Vector2(3.6f, 1.0f);

            var plaque = new GameObject("EnamelBadge", typeof(SpriteRenderer));
            plaque.transform.SetParent(labelGo.transform, false);
            plaque.transform.localPosition = Vector3.forward * 0.05f;
            var backing = plaque.GetComponent<SpriteRenderer>();
            backing.sprite = Resources.Load<Sprite>("Sprites/service_enamel");
            backing.drawMode = SpriteDrawMode.Sliced;
            backing.size = new Vector2(Mathf.Max(0.92f, tmp.preferredWidth + 0.30f), IsHighlightPlayable ? 0.53f : 0.44f);
            backing.sortingOrder = -1;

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

        /// <summary>
        /// Initializes a dedicated themed violet minigame beacon placed naturally inside
        /// its matching world-map biome: compact violet ring/glow/pennant, the minigame's
        /// localized title on the enamel plaque, and a trophy symbol (golden filled when
        /// won, slate unfilled otherwise; greyed when locked/dev).
        /// </summary>
        public void InitializeMinigame(
            WorldMapStageJson spec,
            Minigame.MinigameSpec minigameSpec,
            Oc2AssetCatalog catalog,
            bool hasWin,
            bool isLocked = false,
            bool isUnderDevelopment = false,
            string themeLabelKo = null)
        {
            if (spec == null) throw new ArgumentNullException(nameof(spec));
            IsMinigame = true;
            MinigameSpec = minigameSpec;
            MinigameThemeLabel = !string.IsNullOrEmpty(themeLabelKo) ? themeLabelKo : spec.world;
            StageId = spec.id;
            Label = spec.label;
            WorldTitle = spec.world;
            StageKind = spec.kind;
            BestStars = 0;
            BestScore = 0;
            HasMinigameWin = hasWin;
            IsUnderDevelopment = isUnderDevelopment;
            IsLocked = isLocked || isUnderDevelopment;
            IsHighlightPlayable = false;

            _baseRingRadius = WorldMapSatelliteLayout.RingScale;
            _baseRingHeight = 0.025f;
            _crownBaseY = 1.16f;
            _mpb = new MaterialPropertyBlock();

            Color ringColor = IsLocked ? Oc2Palette.CounterTopSlate : Oc2Palette.MinigameViolet;

            // Distinctive violet halo ring (0.78 scale for standalone themed minigame stages)
            var ringGo = StageWorkshop.Spawn(StageWorkshop.Load("RouteSignalRing"), transform, Vector3.zero, Vector3.one);
            ringGo.name = "BeaconRing";
            ringGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.088f : 0.056f, 0f);
            ringGo.transform.localScale = new Vector3(_baseRingRadius, _baseRingHeight, _baseRingRadius);

            _ringRenderer = ringGo.GetComponent<Renderer>();
            if (_ringRenderer != null && catalog != null && catalog.ringChef1Mat != null)
            {
                _ringRenderer.sharedMaterial = catalog.ringChef1Mat;
            }
            _mpb.SetColor("_BaseColor", ringColor * 1.18f);
            _mpb.SetColor("_Color", ringColor * 1.18f);
            if (_ringRenderer != null) _ringRenderer.SetPropertyBlock(_mpb);

            // Compact themed minigame plinth and enamel seal
            float plinthWidth = 0.94f;
            float plinthHeight = 0.72f;
            float plinthY = StageKind == "winter" ? 0.002f : -0.022f;
            Color plinthTint = IsLocked ? Oc2Palette.HudTextMuted : Color.Lerp(Color.white, Oc2Palette.MinigameVioletSoft, 0.25f);
            PlaceMarker("WayfinderDial", "BeaconPlinth", transform, Vector3.up * plinthY,
                new Vector3(plinthWidth, plinthHeight, plinthWidth), plinthTint);

            PlaceMarker("RouteEnamelSeal", "RouteSeal", transform,
                Vector3.up * (StageKind == "winter" ? 0.096f : 0.066f),
                Vector3.one * 0.58f, IsLocked ? Oc2Palette.HudTextMuted : Oc2Palette.MinigameVioletSoft);

            // Soft violet ground glow matching the ring
            var glowSprite = catalog != null ? catalog.GetSprite("ui_circle") : null;
            if (glowSprite != null)
            {
                var glowGo = new GameObject("BeaconGlow");
                glowGo.transform.SetParent(transform, false);
                glowGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.125f : 0.10f, 0f);
                glowGo.transform.localRotation = Quaternion.Euler(-90f, 0f, 0f);
                float glowWidth = Mathf.Max(glowSprite.bounds.size.x, 0.01f);
                _glowBaseScale = 2.55f / glowWidth;
                glowGo.transform.localScale = Vector3.one * _glowBaseScale;
                _glowRenderer = glowGo.AddComponent<SpriteRenderer>();
                _glowRenderer.sprite = glowSprite;
                _glowColor = ringColor;
                _glowColor.a = IsLocked ? 0.045f : 0.18f;
                _glowRenderer.color = _glowColor;
            }

            // Compact floating crown (high enough to stay clear of the food truck's roof hat)
            _crownTransform = new GameObject("Crown").transform;
            _crownTransform.SetParent(transform, false);
            _crownTransform.localPosition = new Vector3(0f, _crownBaseY, 0f);

            // World-space TMP badge: minigame title (+ locked/dev suffix matching cooking grammar)
            var labelGo = new GameObject("BadgeText");
            labelGo.transform.SetParent(_crownTransform, false);
            labelGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.34f : 0.26f, 0f);
            labelGo.transform.localRotation = Quaternion.Euler(42f, 0f, 0f);
            var tmp = labelGo.AddComponent<TextMeshPro>();
            tmp.font = catalog != null ? catalog.malgunFont : null;
            string minigameLabel = minigameSpec != null ? minigameSpec.TitleKo : Oc2Loc.T("{0} · 미니게임", Label);
            tmp.text = IsUnderDevelopment ? Oc2Loc.T("{0} · 개발 중", minigameLabel)
                : IsLocked ? Oc2Loc.T("{0} · 잠김", minigameLabel)
                : minigameLabel;
            tmp.fontSize = 2.15f;
            tmp.fontStyle = FontStyles.Bold;
            tmp.alignment = TextAlignmentOptions.Center;
            tmp.color = IsLocked ? Oc2Palette.HudTextMuted : Oc2Palette.MinigameVioletSoft;
            if (Application.isPlaying)
            {
                tmp.outlineWidth = 0.26f;
                tmp.outlineColor = new Color32(28, 14, 52, 255);
            }
            tmp.textWrappingMode = TextWrappingModes.NoWrap;
            tmp.sortingOrder = 2;
            var rt = tmp.rectTransform;
            rt.sizeDelta = new Vector2(5.2f, 0.72f);

            float plaqueWidth = Mathf.Max(0.95f, tmp.preferredWidth + 0.24f);
            var plaque = new GameObject("EnamelBadge", typeof(SpriteRenderer));
            plaque.transform.SetParent(labelGo.transform, false);
            plaque.transform.localPosition = Vector3.forward * 0.05f;
            var backing = plaque.GetComponent<SpriteRenderer>();
            backing.sprite = Resources.Load<Sprite>("Sprites/service_enamel");
            backing.drawMode = SpriteDrawMode.Sliced;
            backing.color = IsLocked ? new Color32(110, 118, 130, 255) : new Color32(98, 52, 168, 255);
            backing.size = new Vector2(plaqueWidth, 0.33f);
            backing.sortingOrder = 1;

            // Slim violet pennant placed cleanly left of the plaque so it never overlaps text
            float poleX = -(plaqueWidth * 0.5f + 0.16f);
            var pole = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            pole.name = "FlagPole";
            DestroyImmediate(pole.GetComponent<Collider>());
            pole.transform.SetParent(_crownTransform, false);
            pole.transform.localPosition = new Vector3(poleX, 0.18f, 0f);
            pole.transform.localScale = new Vector3(0.022f, 0.18f, 0.022f);
            var poleRenderer = pole.GetComponent<Renderer>();
            if (catalog != null && catalog.brassGoldMat != null) poleRenderer.sharedMaterial = catalog.brassGoldMat;

            PlaceMarker("Swallowtail", "FlagPennant", _crownTransform, new Vector3(poleX, 0.31f, 0f),
                Vector3.one * 0.56f, IsLocked ? Oc2Palette.CounterTopSlate : ringColor);

            // Selection caret above the trophy when focused
            var caretSprite = catalog != null ? catalog.GetSprite("worldmap_selection_caret") : null;
            if (caretSprite != null)
            {
                var caretGo = new GameObject("SelectionCaret");
                caretGo.transform.SetParent(_crownTransform, false);
                caretGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 1.12f : 1.04f, 0f);
                float spriteWidth = Mathf.Max(caretSprite.bounds.size.x, 0.01f);
                caretGo.transform.localScale = Vector3.one * (0.46f / spriteWidth);
                _caretRenderer = caretGo.AddComponent<SpriteRenderer>();
                _caretRenderer.sprite = caretSprite;
                _caretRenderer.color = new Color(1f, 1f, 1f, 0f);
                _caretRenderer.sortingOrder = 3;
            }

            // Trophy badge above the plaque (filled gold when won, slate unfilled otherwise)
            var wonSprite = catalog != null ? catalog.GetSprite("minigame_trophy_won") : Resources.Load<Sprite>("Sprites/minigame_trophy_won");
            var unearnedSprite = catalog != null ? catalog.GetSprite("minigame_trophy_unearned") : Resources.Load<Sprite>("Sprites/minigame_trophy_unearned");
            var trophySprite = (!IsLocked && HasMinigameWin && wonSprite != null) ? wonSprite : (unearnedSprite != null ? unearnedSprite : wonSprite);
            if (trophySprite != null)
            {
                const float trophyWidth = 0.42f;
                var trophyGo = new GameObject("BadgeTrophy");
                trophyGo.transform.SetParent(_crownTransform, false);
                trophyGo.transform.localPosition = new Vector3(0f, StageKind == "winter" ? 0.76f : 0.66f, 0f);
                trophyGo.transform.localRotation = Quaternion.Euler(42f, 0f, 0f);
                _trophyRenderer = trophyGo.AddComponent<SpriteRenderer>();
                _trophyRenderer.sprite = trophySprite;
                _trophyRenderer.color = IsLocked ? new Color(0.65f, 0.68f, 0.74f, 0.75f) : Color.white;
                _trophyRenderer.sortingOrder = 2;
                float nativeWidth = Mathf.Max(trophySprite.bounds.size.x, 0.01f);
                trophyGo.transform.localScale = Vector3.one * (trophyWidth / nativeWidth);
            }
        }

        internal void ShowNavigation(bool visible)
        {
            if (_crownTransform != null && _crownTransform.gameObject.activeSelf == visible) return;
            for (int i = 0; i < transform.childCount; i++)
                transform.GetChild(i).gameObject.SetActive(visible);
        }

        private static void PlaceMarker(string model, string label, Transform parent, Vector3 position,
            Vector3 scale, Color tint)
        {
            var marker = StageWorkshop.Spawn(StageWorkshop.Load(model), parent, position, scale, tint: tint);
            if (marker != null) marker.name = label;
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

        // ~150 beacons tick every frame on the title/world map and at most one
        // is focused. A resting beacon only bobs its crown; its caret, ring,
        // glow and crown scale are written once and then left alone instead
        // of being re-dirtied every frame with identical values.
        private bool _idleApplied;
        private float _idleRingRadius = -1f;

        private void Update()
        {
            if (_crownTransform == null || !_crownTransform.gameObject.activeSelf) return;
            float target = _focused ? 1f : 0f;
            _focusAnim = Mathf.MoveTowards(_focusAnim, target, Time.deltaTime * 6f);

            if (!_focused && _focusAnim <= 0f)
            {
                float idleBob = Mathf.Sin(Time.time * 2.6f + transform.position.x * 0.4f) * (IsMinigame ? 0.06f : 0.08f);
                _crownTransform.localPosition = new Vector3(0f, _crownBaseY + idleBob, 0f);
                float radius = _baseRingRadius;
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
                    _ringRenderer.transform.localScale = new Vector3(radius, _baseRingHeight, radius);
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
            float bob = Mathf.Sin(Time.time * 2.6f + transform.position.x * 0.4f) * (IsMinigame ? 0.06f : 0.08f);
            _crownTransform.localPosition = new Vector3(0f, _crownBaseY + bob + ease * (IsMinigame ? 0.18f : 0.24f), 0f);
            _crownTransform.localScale = Vector3.one * (1f + ease * (IsMinigame ? 0.24f : 0.32f));
            if (_ringRenderer != null)
            {
                float ringPulse = _focused ? 1.18f + 0.08f * Mathf.Sin(Time.time * 6f) : 1f;
                _ringRenderer.transform.localScale = new Vector3(_baseRingRadius * ringPulse, _baseRingHeight, _baseRingRadius * ringPulse);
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
