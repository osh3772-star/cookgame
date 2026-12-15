using System;
using System.Collections;
using TMPro;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Loading screen for scene transitions (UI pass S6). A persistent
    /// overlay (DontDestroyOnLoad) that fades in over the current scene,
    /// drives a real progress bar from <see cref="SceneManager.LoadSceneAsync"/>,
    /// activates the destination scene, then fades out over the new scene's
    /// own fade-in scrim. All timing runs on unscaled real time so pause
    /// state and test time-capture cannot stall it.
    ///
    /// Art is the Fubuki loading set, resolved through the catalog's
    /// Resources fallback: title ribbon, target-score chip, gold cog
    /// spinner, progress track/fill, and the controller guide panel.
    /// Kitchen entries display a photograph of the selected stage.
    /// </summary>
    public static class Oc2LoadingScreen
    {
        public static bool IsTransitioning { get; private set; }
        public static bool OverlayVisible { get; private set; }
        public static float DisplayedProgress { get; private set; }
        public static string CurrentTargetScene { get; private set; }

        private static Oc2LoadingRunner _runner;
        private static string _pendingScene;
        private static string _pendingTitle;
        private static string _pendingInfo;
        private static Action _pendingOnBegin;

        /// <summary>
        /// Starts an async scene load behind the loading overlay. Only the
        /// latest request is kept while another transition is running.
        /// </summary>
        public static void LoadScene(string sceneName, string title, string infoLine = null, Action onBegin = null)
        {
            if (string.IsNullOrEmpty(sceneName)) return;
            if (IsTransitioning)
            {
                // A caller acting during the previous transition's tail
                // (e.g. a round that ends while the entry fade-out is still
                // lifting) must not lose its navigation: queue the latest
                // request and run it as soon as the current one finishes.
                _pendingScene = sceneName;
                _pendingTitle = title;
                _pendingInfo = infoLine;
                _pendingOnBegin = onBegin;
                return;
            }
            if (_runner == null)
            {
                var host = new GameObject("Oc2LoadingScreen");
                UnityEngine.Object.DontDestroyOnLoad(host);
                _runner = host.AddComponent<Oc2LoadingRunner>();
            }
            IsTransitioning = true;
            CurrentTargetScene = sceneName;
            try
            {
                onBegin?.Invoke();
                _runner.Begin(sceneName, title, infoLine);
            }
            catch
            {
                IsTransitioning = false;
                CurrentTargetScene = null;
                throw;
            }
        }

        internal static void NotifyProgress(float progress) => DisplayedProgress = progress;

        internal static void NotifyVisibility(bool visible) => OverlayVisible = visible;

        internal static void NotifyFinished()
        {
            IsTransitioning = false;
            CurrentTargetScene = null;
            if (_pendingScene != null)
            {
                string scene = _pendingScene, title = _pendingTitle, info = _pendingInfo;
                Action onBegin = _pendingOnBegin;
                _pendingScene = _pendingTitle = _pendingInfo = null;
                _pendingOnBegin = null;
                LoadScene(scene, title, info, onBegin);
            }
        }
    }

    internal sealed class Oc2LoadingRunner : MonoBehaviour
    {
        private const float FadeInSeconds = 0.22f;
        private const float FadeOutSeconds = 0.30f;
        private const float MinShowSeconds = 0.75f;
        private const float CogSpinDegreesPerSecond = 140f;

        private Oc2AssetCatalog _catalog;
        private GameObject _root;
        private CanvasGroup _group;
        private TextMeshProUGUI _titleText;
        private GameObject _chip;
        private TextMeshProUGUI _chipText;
        private RectTransform _cog;
        private TextMeshProUGUI _loadingText;
        private Image _fillImage;
        private TextMeshProUGUI _guideText;
        private bool _built;
        private GameObject _standardContent;
        private KitchenTravelCard _kitchenCard;

        public void Begin(string sceneName, string title, string infoLine)
        {
            StartCoroutine(TransitionRoutine(sceneName, title, infoLine));
        }

        private void Update()
        {
            if (_built && _root != null && _root.activeSelf && _cog != null)
            {
                _cog.Rotate(0f, 0f, -CogSpinDegreesPerSecond * Time.unscaledDeltaTime);
            }
        }

        private IEnumerator TransitionRoutine(string sceneName, string title, string infoLine)
        {
            bool finished = false;
            try
            {
            BuildIfNeeded();
            ApplyContent(title, infoLine);
            bool kitchen = sceneName == "KitchenStageScene" && _kitchenCard.Show(
                Oc2GameSession.SelectedStageId, title, infoLine, _guideText != null ? _guideText.text : string.Empty);
            if (!kitchen) _kitchenCard.Hide();
            _standardContent.SetActive(!kitchen);
            _root.SetActive(true);
            Oc2LoadingScreen.NotifyVisibility(true);
            SetProgress(0f);
            float startedAt = Time.realtimeSinceStartup;

            yield return Oc2Ease.Tween(FadeInSeconds,
                k => { if (_group != null) _group.alpha = k; }, Oc2Ease.OutCubic, true);

            // Let the destination WorldEnv shard preload in the background during the
            // established MinShowSeconds window, then retire the outgoing scene's 3D
            // hierarchy and run UnloadUnusedAssets() right BEFORE LoadSceneAsync so
            // PreloadManager never queues UnloadUnusedAssets behind allowSceneActivation=false.
            float preUnloadTarget = Mathf.Max(FadeInSeconds, MinShowSeconds - 0.12f);
            while (Oc2AssetCatalog.IsShardPreloadInFlight || Time.realtimeSinceStartup - startedAt < preUnloadTarget)
            {
                float t = Mathf.Clamp01((Time.realtimeSinceStartup - startedAt) / Mathf.Max(0.01f, MinShowSeconds));
                SetProgress(0.45f * t);
                yield return null;
            }
            Oc2AssetCatalog.PinCompletedPreload();

            bool preFlushed = false;
            if ((string.Equals(sceneName, "KitchenStageScene", StringComparison.Ordinal)
                 || string.Equals(sceneName, Minigame.MinigameDirector.SceneName, StringComparison.Ordinal)) && WorldMapDirector.Instance != null)
            {
                WorldMapDirector.Instance.ReleaseForStageTransition();
                preFlushed = true;
            }
            if (KitchenMatchDirector.Instance != null)
            {
                KitchenMatchDirector.Instance.ReleaseForSceneTransition(sceneName);
                preFlushed = true;
            }
            if (Minigame.MinigameDirector.Instance != null)
            {
                Minigame.MinigameDirector.Instance.ReleaseForSceneTransition(sceneName);
                preFlushed = true;
            }

            string flushReason = Oc2AssetUnload.ConsumeTransitionReason(sceneName);
            if (preFlushed)
            {
                SetProgress(0.55f);
                yield return Oc2AssetUnload.FlushUnusedCoroutine(flushReason);
            }

            var op = SceneManager.LoadSceneAsync(sceneName);
            if (op == null)
            {
                // Scene missing from the build: fall back to the old sync path
                // rather than stranding the player on the overlay.
                SceneManager.LoadScene(sceneName);
                yield return FinishRoutine();
                yield break;
            }
            op.allowSceneActivation = false;

            while (op.progress < 0.9f || Time.realtimeSinceStartup - startedAt < MinShowSeconds)
            {
                float sceneProg = Mathf.Clamp01(op.progress / 0.9f);
                SetProgress(preFlushed ? (0.60f + 0.40f * sceneProg) : sceneProg);
                yield return null;
            }
            SetProgress(1f);
            op.allowSceneActivation = true;
            while (!op.isDone) yield return null;

            // Let the destination scene build its HUD and start its own
            // fade-in before this overlay lifts.
            yield return null;
            yield return null;
            if (!preFlushed)
            {
                yield return Oc2AssetUnload.FlushUnusedCoroutine(flushReason);
            }
            yield return new WaitForSecondsRealtime(0.10f);

            yield return FinishRoutine();
            finished = true;
            }
            finally
            {
                // An exception (or an early stop) must still hide the overlay
                // and unstick the transition state; on the normal path
                // FinishRoutine already did this, so the flag skips it.
                if (!finished)
                {
                    if (_root != null) _root.SetActive(false);
                    if (_kitchenCard != null) _kitchenCard.Hide();
                    Oc2LoadingScreen.NotifyVisibility(false);
                    Oc2LoadingScreen.NotifyFinished();
                }
            }
        }

        private IEnumerator FinishRoutine()
        {
            yield return Oc2Ease.Tween(FadeOutSeconds,
                k => { if (_group != null) _group.alpha = 1f - k; }, Oc2Ease.OutCubic, true);
            if (_root != null) _root.SetActive(false);
            _kitchenCard.Hide();
            Oc2LoadingScreen.NotifyVisibility(false);
            Oc2LoadingScreen.NotifyFinished();
        }

        private void SetProgress(float progress)
        {
            Oc2LoadingScreen.NotifyProgress(progress);
            if (_fillImage != null) _fillImage.fillAmount = progress;
            var label = Oc2Loc.T("로딩 중... {0}%", Mathf.RoundToInt(progress * 100f));
            if (_loadingText != null) _loadingText.text = label;
            _kitchenCard.Progress(progress, label);
        }

        private void ApplyContent(string title, string infoLine)
        {
            if (_titleText != null) _titleText.text = string.IsNullOrEmpty(title) ? Oc2Loc.T("로딩") : title;
            bool hasInfo = !string.IsNullOrEmpty(infoLine);
            if (_chip != null) _chip.SetActive(hasInfo);
            if (hasInfo && _chipText != null) _chipText.text = infoLine;
            if (_guideText != null)
                _guideText.text = PadGuideSegment(0) + "\n" + PadGuideSegment(1);
        }

        // Mirrors KitchenHudView's bottom-bar guide so the loading screen
        // teaches the same controls the round itself prints.
        private static string PadGuideSegment(int slot)
        {
            if (Oc2PadInput.PadForPlayer(slot) != null)
            {
                return Oc2Loc.T("{0}P 스틱 이동 · A 집기 · Y 썰기 · B 대시", slot + 1);
            }
            return slot == 0
                ? $"1P {Oc2GameSession.KeyboardSchemeGuide(Oc2GameSession.PrimaryKeyboardScheme)}"
                : $"2P {Oc2GameSession.KeyboardSchemeGuide(Oc2GameSession.SecondaryKeyboardScheme)}";
        }

        private void BuildIfNeeded()
        {
            if (_built) return;
            _catalog = Oc2AssetCatalog.LoadDefault();

            Oc2UiFactory.EnsureOverlayCanvas(gameObject, 999);

            var rootGo = new GameObject("LoadingRoot");
            rootGo.transform.SetParent(transform, false);
            var rootRt = rootGo.AddComponent<RectTransform>();
            rootRt.anchorMin = Vector2.zero;
            rootRt.anchorMax = Vector2.one;
            rootRt.offsetMin = Vector2.zero;
            rootRt.offsetMax = Vector2.zero;
            _group = rootGo.AddComponent<CanvasGroup>();
            _group.alpha = 0f;
            _root = rootGo;

            // Full-screen scrim (input-blocking while loading).
            var scrimRt = Oc2UiFactory.CreatePanel("LoadingScrim", rootRt, _catalog,
                Oc2Palette.TransitionScrim, Vector2.zero, Vector2.zero, Vector2.one, Vector2.zero);
            var scrimImg = scrimRt.GetComponent<Image>();
            if (scrimImg != null) scrimImg.raycastTarget = true;

            var standard = CreatePlainRect("StandardContent", rootRt, Vector2.zero, Vector2.zero);
            standard.anchorMin = Vector2.zero;
            standard.anchorMax = Vector2.one;
            _standardContent = standard.gameObject;

            // Title ribbon + stage title.
            var ribbon = CreateSpriteImage("TitleRibbon", standard, "loading_title_ribbon",
                new Vector2(880f, 80f), new Vector2(0f, 300f));
            if (ribbon != null)
            {
                Oc2UiFactory.SetServicePanel(ribbon.GetComponent<Image>());
                Oc2UiFactory.AddServiceSeal(ribbon, new Vector2(0f, 0.5f), new Vector2(48f, 0f), 56f);
                _titleText = Oc2UiFactory.CreateText("TitleText", ribbon, _catalog, Oc2Loc.T("로딩"),
                    30f, Oc2Palette.HudTextLight);
                _titleText.rectTransform.offsetMin = new Vector2(88f, 9f);
                _titleText.rectTransform.offsetMax = new Vector2(-88f, -9f);
                _titleText.enableAutoSizing = true;
                _titleText.fontSizeMin = 18f;
                _titleText.fontSizeMax = 30f;
            }

            // Target-score chip (stage entries only).
            var chip = CreateSpriteImage("TargetChip", standard, "loading_target_chip",
                new Vector2(440f, 122f), new Vector2(0f, 182f));
            _chip = chip != null ? chip.gameObject : null;
            if (chip != null)
            {
                Oc2UiFactory.SetServicePanel(chip.GetComponent<Image>(), paper: true);
                _chipText = Oc2UiFactory.CreateText("TargetChipText", chip, _catalog, string.Empty,
                    23f, Oc2Palette.HudTextEspresso);
            }

            // Gold cog spinner.
            var cog = CreateSpriteImage("LoadingCog", standard, "loading_gold_cog",
                new Vector2(118f, 118f), new Vector2(0f, 44f));
            _cog = cog;

            // Loading label (carries the percentage).
            var labelRect = CreatePlainRect("LoadingLabel", standard, new Vector2(520f, 44f), new Vector2(0f, -34f));
            _loadingText = Oc2UiFactory.CreateText("LoadingText", labelRect, _catalog, Oc2Loc.T("로딩 중..."),
                26f, Oc2Palette.HudTextLight);

            // Progress bar: Fubuki track with the fill clipped by fillAmount.
            CreateSpriteImage("ProgressTrack", standard, "loading_progress_track",
                new Vector2(900f, 30f), new Vector2(0f, -106f));
            var fillRt = CreatePlainRect("ProgressFill", standard, new Vector2(900f, 30f), new Vector2(0f, -106f));
            _fillImage = fillRt.gameObject.AddComponent<Image>();
            var fillSprite = _catalog != null ? _catalog.GetSprite("loading_progress_fill") : null;
            if (fillSprite != null)
            {
                _fillImage.sprite = fillSprite;
            }
            else
            {
                _fillImage.color = Oc2Palette.AccentGold;
            }
            _fillImage.type = Image.Type.Filled;
            _fillImage.fillMethod = Image.FillMethod.Horizontal;
            _fillImage.fillOrigin = (int)Image.OriginHorizontal.Left;
            _fillImage.fillAmount = 0f;
            _fillImage.raycastTarget = false;

            // Controller guide panel along the bottom.
            var panel = CreateSpriteImage("GuidePanel", standard, "loading_controller_panel",
                new Vector2(1020f, 156f), new Vector2(0f, -290f));
            if (panel != null)
            {
                Oc2UiFactory.SetServicePanel(panel.GetComponent<Image>());
                _guideText = Oc2UiFactory.CreateText("GuideText", panel, _catalog, string.Empty,
                    21f, Oc2Palette.HudTextLight);
            }

            _kitchenCard = new KitchenTravelCard(rootRt, _catalog);
            _root.SetActive(false);
            _built = true;
        }

        private RectTransform CreatePlainRect(string name, Transform parent, Vector2 size, Vector2 anchoredPos)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0.5f);
            rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = size;
            rt.anchoredPosition = anchoredPos;
            return rt;
        }

        private RectTransform CreateSpriteImage(string name, Transform parent, string spriteId, Vector2 size, Vector2 anchoredPos)
        {
            var sprite = _catalog != null ? _catalog.GetSprite(spriteId) : null;
            if (sprite == null) return null;
            var rt = CreatePlainRect(name, parent, size, anchoredPos);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = sprite;
            img.type = Image.Type.Simple;
            img.raycastTarget = false;
            return rt;
        }
    }
}
