using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// Interactive kitchen station (Counter, Crate, ChoppingBoard, StovePot, ServingPass,
    /// PlateReturn, Sink, TrashBin) with URP highlight feedback, world-space gauges, and fire/overcook state.
    /// </summary>
    public sealed class KitchenStation : MonoBehaviour
    {
        public CourseStationSpec Spec { get; private set; }

        /// <summary>
        /// Optional rig hook invoked when a chef interacts with this station
        /// empty-handed (final QA step 4: the 6-3 / 8-3 belt direction button).
        /// When set, the hook consumes the interaction.
        /// </summary>
        public System.Action<ChefController> InteractHook;

        /// <summary>
        /// Optional rig hook invoked when a chef interacts with this station
        /// regardless of whether their hands are empty or full (Winter expansion:
        /// xmas-10 ChefCannon loading while carrying items, xmas-06/10 WinterButton,
        /// xmas-08 BackpackStand). Returns true when consumed.
        /// </summary>
        public System.Func<ChefController, bool> AnyHandInteractHook;
        public Vector3 SurfaceLocalPos { get; private set; }
        public KitchenItemView ItemView { get; private set; }
        public KitchenItemData Item => ItemView != null ? ItemView.Data : null;
        public bool IsOnFire { get; private set; }
        internal bool IsHazardFire { get; private set; }

        private Oc2AssetCatalog _catalog;
        private KitchenModelFactory _factory;
        private KitchenMatchDirector _director;
        private GameObject _visualRoot;
        private List<GameObject> _boardKnifeNodes;
        private int _boardKnifeHideCount;
        private Transform _itemMount;
        private Image _progressFill;
        private Transform _worldUi;
        private static readonly Vector3 RestGaugePosition = new Vector3(0f, 1.32f, 0f);

        internal void PositionWorkGauge(Vector3 toward)
        {
            if (_worldUi == null) return;
            if (toward == Vector3.zero)
            {
                _worldUi.localPosition = RestGaugePosition;
                return;
            }
            // World-space HUDs face the fixed kitchen camera. Use the outer corner so the
            // gauge clears the cutting line even when the chef works straight toward the camera.
            float side = toward.x < -.15f ? -1f : 1f;
            var corner = new Vector3(side * .73f, 0f, toward.z * .39f);
            _worldUi.position = transform.position + corner + Vector3.up * 1.03f;
        }
        private Image _operationIcon;
        private string _operationSprite;
        private GameObject _progressPanel;
        private Image _warningBadge;
        private GameObject _fireLoop;
        private bool _cookLoopActive;
        private bool _mixLoopActive;
        private float _mixAnimTime;
        private bool _mixWobbleActive;
        private bool _fireLoopSfxActive;
        private float _burnProgress;
        // Seconds a Cooked item can sit on the heat before it burns
        // (the warning badge/chime fires at 45% of this).
        private const float BurnSeconds = 5.25f;
        // Returned plates stacked behind the visible one (FIFO of dirty flags).
        // A return is only ever consumed into this stack or as the visible plate;
        // when the station is blocked the caller keeps the plate owed instead.
        private readonly Queue<bool> _plateStackQueue = new Queue<bool>();
        private bool _wasCookReadyChimed;
        private bool _wasWarnChimed;
        private Transform _exchangeDetail;
        private Vector3 _exchangeRestPosition;
        private Quaternion _exchangeRestRotation;
        private Coroutine _exchangeAnimation;
        private bool _highlighted;
        private MaterialPropertyBlock _highlightMpb;

        public void Initialize(CourseStationSpec spec, KitchenModelFactory factory, Oc2AssetCatalog catalog, KitchenMatchDirector director)
        {
            if (spec == null) return;
            Spec = spec;
            _factory = factory;
            _catalog = catalog;
            _director = director;
            _highlightMpb = new MaterialPropertyBlock();

            transform.position = spec.position;
            transform.rotation = Quaternion.Euler(0f, spec.yawDeg, 0f);

            var col = gameObject.AddComponent<BoxCollider>();
            float w = director?.Course != null ? director.Course.gridStep * 0.94f : 0.80f;
            col.center = new Vector3(0f, 0.44f, 0f);
            col.size = new Vector3(w, 0.88f, w);

            KitchenTheme theme = director?.Course != null ? director.Course.theme : KitchenTheme.Castle;
            _visualRoot = _factory != null ? _factory.SpawnStationVisual(spec.kind, theme, w, transform) : null;
            if (spec.kind == StationKind.ChoppingBoard) CollectBoardKnifeNodes();

            float surfaceY = spec.kind is StationKind.ServingPass or StationKind.PizzaOven ? 0.86f : 0.81f;
            if (_visualRoot != null && (spec.kind == StationKind.Counter
                    || spec.kind == StationKind.StovePot || spec.kind == StationKind.StovePan))
            {
                // The FBX anchor models are uniformly scaled to the course grid
                // step, so on compact stages (story-1-5 gridStep 0.60) their
                // tops land well below the fixed surface height and items float
                // (measured gap 0.36 there vs 0.21 at gridStep 0.80). Seat items
                // on the spawned visual's real top instead; never raise above
                // the default, and ignore implausible bounds.
                float visualTop = float.MinValue;
                foreach (var r in _visualRoot.GetComponentsInChildren<Renderer>())
                    if (r.enabled && r.bounds.max.y > visualTop) visualTop = r.bounds.max.y;
                if (visualTop != float.MinValue)
                {
                    float localTop = visualTop - transform.position.y;
                    if (localTop > 0.40f && localTop < surfaceY) surfaceY = localTop;
                }
            }
            var jet = spec.kind == StationKind.Sink ? _visualRoot?.transform.Find("WaterJet") : null;
            SurfaceLocalPos = new Vector3(0f, surfaceY, 0f);

            var mountGo = new GameObject("SurfaceMount");
            mountGo.transform.SetParent(transform, false);
            mountGo.transform.localPosition = SurfaceLocalPos;
            _itemMount = mountGo.transform;
            if (jet != null || spec.kind == StationKind.ChoppingBoard)
            {
                if (jet != null) _itemMount.localPosition = Vector3.up * 0.50f;
                else if (_visualRoot != null)
                {
                    foreach (var surface in _visualRoot.GetComponentsInChildren<MeshRenderer>())
                    {
                        if (surface.name != "anchor_station_chopping_board_surface") continue;
                        _itemMount.position = new Vector3(transform.position.x, surface.bounds.max.y, transform.position.z);
                        break;
                    }
                }
                gameObject.AddComponent<KitchenWorkSurface>().Initialize(this, director, _itemMount, w, jet,
                    jet != null ? _visualRoot.transform.Find("WaterImpact") : null);
            }

            BuildWorldUiOverlays();

            if ((spec.kind == StationKind.Crate || spec.kind == StationKind.ToppingStation) && !string.IsNullOrEmpty(spec.crateIngredient))
            {
                BuildCrateIngredientDisplay(spec.crateIngredient);
            }
            if (spec.kind == StationKind.ServingPass && _visualRoot != null)
                _exchangeDetail = _visualRoot.transform.Find("OrderTicket");
            else if (spec.kind == StationKind.TrashBin && _visualRoot != null)
                _exchangeDetail = _visualRoot.transform.Find("BinLid");

            if (_exchangeDetail != null)
            {
                _exchangeRestPosition = _exchangeDetail.localPosition;
                _exchangeRestRotation = _exchangeDetail.localRotation;
            }

            if (spec.startsWithPlate) SetItemData(KitchenItemData.CreatePlate(false));
            else if (spec.startsWithPot) SetItemData(KitchenItemData.CreatePot());
            else if (spec.startsWithPan) SetItemData(KitchenItemData.CreatePan());
            else if (spec.startsWithFryBasket) SetItemData(KitchenItemData.CreateFryBasket());
            else if (spec.startsWithExtinguisher) SetItemData(KitchenItemData.CreateExtinguisher());
            else if (spec.startsWithMixingBowl) SetItemData(KitchenItemData.CreateMixingBowl());
            else if (spec.startsWithSteamerBasket) SetItemData(KitchenItemData.CreateSteamerBasket());
            else if (spec.startsWithCup) SetItemData(KitchenItemData.CreateCup());
            else if (spec.startsWithBlenderJug) SetItemData(KitchenItemData.CreateBlenderJug());
            else if (spec.startsWithWaterGun) SetItemData(KitchenItemData.CreateWaterGun());
            else if (spec.startsWithBellows) SetItemData(KitchenItemData.CreateBellows());
        }

        /// <summary>
        /// The chopping-board visual carries its own resting knife (the
        /// BoardKnifeRest node of the Fubuki assembly, or the procedural
        /// ChoppingKnife fallback). While a chef chops at this board that
        /// resting knife is hidden so the board never shows two knives;
        /// ChefController acquires/releases the hide around its chop.
        /// </summary>
        private void CollectBoardKnifeNodes()
        {
            _boardKnifeNodes = new List<GameObject>();
            foreach (var t in GetComponentsInChildren<Transform>(true))
            {
                if (t == transform) continue;
                if (t.name == "BoardKnifeRest" || t.name == "ChoppingKnife")
                    _boardKnifeNodes.Add(t.gameObject);
            }
        }

        public void AcquireBoardKnifeHide()
        {
            _boardKnifeHideCount++;
            ApplyBoardKnifeVisibility();
        }

        public void ReleaseBoardKnifeHide()
        {
            if (_boardKnifeHideCount > 0) _boardKnifeHideCount--;
            ApplyBoardKnifeVisibility();
        }

        /// <summary>
        /// Bookkeeping-only release for teardown paths (chef OnDestroy):
        /// adjusting counts is safe while the scene is being destroyed,
        /// but SetActive on the knife nodes is not.
        /// </summary>
        public void ReleaseBoardKnifeHideSilent()
        {
            if (_boardKnifeHideCount > 0) _boardKnifeHideCount--;
        }

        private void ApplyBoardKnifeVisibility()
        {
            if (_boardKnifeNodes == null) return;
            bool visible = _boardKnifeHideCount == 0;
            for (int i = 0; i < _boardKnifeNodes.Count; i++)
            {
                var node = _boardKnifeNodes[i];
                if (node != null && node.activeSelf != visible) node.SetActive(visible);
            }
        }

        private void BuildOperationBadge()
        {
            var pRt = (RectTransform)_progressPanel.transform;
            var badge = Oc2UiFactory.CreatePanel("OperationBadge", pRt, _catalog, Oc2Palette.Hex("#F5E6C7"),
                Vector2.one * 29f, new Vector2(0f, .5f), new Vector2(0f, .5f), new Vector2(9f, 0f));
            badge.GetComponent<Image>().raycastTarget = false;
            _operationIcon = Oc2UiFactory.CreatePanel("Operation", badge, null, Color.white,
                Vector2.one * 23f, Vector2.one * .5f, Vector2.one * .5f, Vector2.zero).GetComponent<Image>();
            _operationIcon.preserveAspect = true;
            _operationIcon.raycastTarget = false;
            for (int n = 1; n < 4; n++)
            {
                var anchor = new Vector2(Mathf.Lerp(.24f, .95f, n / 4f), .5f);
                var tick = Oc2UiFactory.CreatePanel("Division" + n, pRt, null, Oc2Palette.Hex("#193D3E"), new Vector2(1.8f, 12f),
                    anchor, anchor, Vector2.zero);
                tick.GetComponent<Image>().raycastTarget = false;
            }
        }

        private void BuildWorldUiOverlays()
        {
            if (_catalog == null) return;
            var uiGo = new GameObject("StationWorldCanvas");
            uiGo.transform.SetParent(transform, false);
            uiGo.transform.localPosition = RestGaugePosition;
            uiGo.transform.rotation = Quaternion.Euler(48f, 0f, 0f);
            uiGo.transform.localScale = Vector3.one * 0.0082f;

            var canvas = uiGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            var rootRt = canvas.GetComponent<RectTransform>();
            _worldUi = rootRt;
            rootRt.sizeDelta = new Vector2(96f, 44f);

            // Progress Bar
            _progressPanel = new GameObject("ProgressPanel");
            _progressPanel.transform.SetParent(uiGo.transform, false);
            var pRt = _progressPanel.AddComponent<RectTransform>();
            pRt.sizeDelta = new Vector2(112f, 25f);
            var pBg = _progressPanel.AddComponent<Image>();
            pBg.sprite = _catalog.GetSprite("ui_card");
            pBg.type = Image.Type.Sliced;
            pBg.color = Oc2Palette.Hex("#193D3E");
            pBg.raycastTarget = false;
            var fillGo = new GameObject("Fill");
            fillGo.transform.SetParent(_progressPanel.transform, false);
            var fRt = fillGo.AddComponent<RectTransform>();
            fRt.anchorMin = new Vector2(0.24f, 0.27f);
            fRt.anchorMax = new Vector2(0.95f, 0.73f);
            fRt.offsetMin = Vector2.zero;
            fRt.offsetMax = Vector2.zero;
            _progressFill = fillGo.AddComponent<Image>();
            _progressFill.sprite = _catalog.GetSprite("ui_solid");
            _progressFill.type = Image.Type.Filled;
            _progressFill.fillMethod = Image.FillMethod.Horizontal;
            _progressFill.color = Oc2Palette.StatusEmerald;
            _progressFill.fillAmount = 0f;
            _progressPanel.SetActive(false);

            // Fire / Burn Warning Icon
            var warnGo = new GameObject("WarnIcon");
            warnGo.transform.SetParent(uiGo.transform, false);
            var wRt = warnGo.AddComponent<RectTransform>();
            wRt.anchoredPosition = new Vector2(0f, 28f);
            wRt.sizeDelta = new Vector2(40f, 40f);
            _warningBadge = warnGo.AddComponent<Image>();
            _warningBadge.sprite = _catalog.GetSprite("warn_fire") ?? _catalog.GetSprite("ui_circle");
            _warningBadge.color = Color.white;
            _warningBadge.preserveAspect = true;
            _warningBadge.gameObject.SetActive(false);
        }

        /// <summary>
        /// The crate's identity marker: the actual 3D ingredient model the crate
        /// dispenses (whole state), seated on the crate lid. This replaces the old
        /// flat WorldSpace pictogram badge (playtest defect #8 — the ingredient on
        /// the crate read as a 2D picture instead of an object). The model comes
        /// from the same factory path that builds held/counter ingredient visuals.
        /// </summary>
        private void BuildCrateIngredientDisplay(string ingId)
        {
            if (_factory == null || _visualRoot == null) return;
            var crateRenderer = _visualRoot.GetComponentInChildren<Renderer>();
            float crateTop = crateRenderer != null ? crateRenderer.bounds.max.y - transform.position.y : 0.8f;

            var mount = new GameObject($"CrateDisplay_{ingId}");
            mount.transform.SetParent(transform, false);
            // The ingredient sits on the inner slats, below the handle openings.
            bool openCrate = Spec.kind == StationKind.Crate && _catalog?.ingredientCrateFbx != null;
            float shelf = openCrate ? crateTop * (0.6655f / 0.80f) : crateTop;
            mount.transform.localPosition = new Vector3(0f, shelf + 0.005f, 0f);
            if (openCrate) _exchangeDetail = mount.transform;
            mount.transform.localRotation = Quaternion.Euler(0f, 24f, 0f);

            var mesh = _factory.SpawnIngredientMesh(ingId, IngredientPrepState.Whole, mount.transform);
            if (mesh == null) return;

            // Clamp an oversized display piece to the crate footprint; the spawned
            // wrapper is already base-aligned and centered by the factory.
            Bounds world = default;
            bool haveBounds = false;
            foreach (var r in mesh.GetComponentsInChildren<Renderer>(true))
            {
                if (!haveBounds) { world = r.bounds; haveBounds = true; }
                else world.Encapsulate(r.bounds);
            }
            if (haveBounds)
            {
                float footprint = Mathf.Max(world.size.x, world.size.z);
                if (footprint > 0.62f && footprint > 0.01f)
                {
                    mesh.transform.localScale *= 0.62f / footprint;
                }
            }
        }

        internal void PlayExchangeFeedback()
        {
            if (_exchangeDetail == null || !isActiveAndEnabled) return;
            if (_exchangeAnimation != null) StopCoroutine(_exchangeAnimation);
            _exchangeAnimation = StartCoroutine(AnimateExchange());
        }

        private IEnumerator AnimateExchange()
        {
            bool isBin = Spec.kind == StationKind.TrashBin;
            float duration = isBin ? 0.48f : 0.32f;
            const float lidTravel = 68f;
            float startAngle = isBin ? Quaternion.Angle(_exchangeRestRotation, _exchangeDetail.localRotation) : 0f;
            for (float elapsed = 0f; elapsed < duration; elapsed += Time.deltaTime)
            {
                float t = elapsed / duration;
                float lift = Mathf.Sin(Mathf.PI * t) * (1f - t);
                if (isBin)
                {
                    float angle = t < 0.30f
                        ? Mathf.SmoothStep(startAngle, lidTravel, t / 0.30f)
                        : Mathf.SmoothStep(lidTravel, 0f, (t - 0.30f) / 0.70f);
                    _exchangeDetail.localRotation = Quaternion.AngleAxis(-angle, Vector3.right) * _exchangeRestRotation;
                }
                else if (Spec.kind == StationKind.ServingPass)
                    _exchangeDetail.localRotation = _exchangeRestRotation * Quaternion.Euler(-48f * lift, 0f, 0f);
                else
                    _exchangeDetail.localPosition = _exchangeRestPosition + Vector3.up * (0.16f * lift);
                yield return null;
            }
            ResetExchangeDetail();
        }

        private void OnDisable()
        {
            if (_exchangeAnimation == null) return;
            StopCoroutine(_exchangeAnimation);
            ResetExchangeDetail();
        }

        private void ResetExchangeDetail()
        {
            if (_exchangeDetail != null)
            {
                _exchangeDetail.localPosition = _exchangeRestPosition;
                _exchangeDetail.localRotation = _exchangeRestRotation;
            }
            _exchangeAnimation = null;
        }

        public void SetHighlighted(bool on)
        {
            if (_highlighted == on || _visualRoot == null) return;
            _highlighted = on;
            Color emission = on ? Oc2Palette.AccentGold * 0.42f : Color.black;
            foreach (var r in _visualRoot.GetComponentsInChildren<Renderer>(true))
            {
                r.GetPropertyBlock(_highlightMpb);
                _highlightMpb.SetColor("_EmissionColor", emission);
                r.SetPropertyBlock(_highlightMpb);
                if (on && r.sharedMaterial != null) r.sharedMaterial.EnableKeyword("_EMISSION");
            }
        }

        public KitchenItemView TakeItemView()
        {
            var view = ItemView;
            if (view != null && Spec.kind == StationKind.ChoppingBoard) view.SetOnPrepBoard(false);
            ItemView = null;
            if (Spec.kind == StationKind.PizzaOven) ResetCookAlerts();
            UpdateProgressUi();
            // The next stacked returned plate becomes visible the moment the
            // top plate is taken, so stacked plates keep circulating instead
            // of stranding invisibly at the station.
            if (view != null && view.Data != null && view.Data.kind == HeldItemKind.Plate)
            {
                if (_plateStackQueue.Count > 0)
                    SetItemData(KitchenItemData.CreatePlate(_plateStackQueue.Dequeue()));
                else if (_cupStackQueue.Count > 0)
                    SetItemData(KitchenItemData.CreateCup(_cupStackQueue.Dequeue()));
            }
            // Same circulation for returned cups: surface next stacked cup, or a queued plate on mixed stages.
            if (view != null && view.Data != null && view.Data.kind == HeldItemKind.Cup)
            {
                if (_cupStackQueue.Count > 0)
                    SetItemData(KitchenItemData.CreateCup(_cupStackQueue.Dequeue()));
                else if (_plateStackQueue.Count > 0)
                    SetItemData(KitchenItemData.CreatePlate(_plateStackQueue.Dequeue()));
            }
            return view;
        }

        internal Vector3 ExchangePosition => _itemMount.position;

        public void PlaceItemView(KitchenItemView view)
        {
            ItemView = view;
            if (Spec.kind == StationKind.PizzaOven) ResetCookAlerts();
            if (view != null)
            {
                Vector3? from = view.transform.parent != null ? view.VisiblePosition : (Vector3?)null;
                view.transform.SetParent(_itemMount, false);
                if (Spec.kind == StationKind.ChoppingBoard) view.SetOnPrepBoard(true);
                view.transform.localPosition = Vector3.zero;
                view.transform.localRotation = Quaternion.identity;
                view.transform.localScale = Vector3.one;
                view.ArriveFrom(from);
            }
            UpdateProgressUi();
        }

        public void SetItemData(KitchenItemData data)
        {
            if (ItemView != null)
            {
                Destroy(ItemView.gameObject);
                ItemView = null;
            }
            if (data == null) return;

            var go = new GameObject($"Item_{data.kind}");
            var view = go.AddComponent<KitchenItemView>();
            view.Initialize(data, _factory, _catalog);
            PlaceItemView(view);
        }

        /// <summary>Total plates held here: the visible plate plus every stacked return behind it.</summary>
        public int PlateStackTotal => (Item != null && Item.kind == HeldItemKind.Plate ? 1 : 0) + _plateStackQueue.Count;

        /// <summary>
        /// Accepts one returned plate: it becomes the visible plate, or stacks
        /// behind an empty visible plate. Returns false (the plate is NOT
        /// consumed) when the station is blocked by a non-plate item or a
        /// plated dish, so the caller keeps the plate owed and retries once a
        /// spot frees up — a returned plate is never silently dropped (web
        /// reference Story16StateEngine flushPendingPlateReturns).
        /// </summary>
        public bool AddReturnedPlate(bool dirty)
        {
            if (Item == null)
            {
                SetItemData(KitchenItemData.CreatePlate(dirty));
                return true;
            }
            if ((Item.kind == HeldItemKind.Plate || Item.kind == HeldItemKind.Cup) && Item.platedTokens.Count == 0)
            {
                _plateStackQueue.Enqueue(dirty);
                return true;
            }
            return false;
        }

        private readonly Queue<bool> _cupStackQueue = new Queue<bool>();

        /// <summary>Total cups held here: the visible cup plus every stacked return behind it.</summary>
        public int CupStackTotal => (Item != null && Item.kind == HeldItemKind.Cup ? 1 : 0) + _cupStackQueue.Count;

        /// <summary>
        /// Accepts one returned cup (smoothie / hot-chocolate): visible cup first,
        /// then stacked behind an empty visible cup or plate on mixed stages so cups
        /// and plates never deadlock each other at the return station.
        /// </summary>
        public bool AddReturnedCup(bool dirty)
        {
            if (Item == null)
            {
                SetItemData(KitchenItemData.CreateCup(dirty));
                return true;
            }
            if ((Item.kind == HeldItemKind.Cup || Item.kind == HeldItemKind.Plate) && Item.platedTokens.Count == 0)
            {
                _cupStackQueue.Enqueue(dirty);
                return true;
            }
            return false;
        }

        public bool StepWork(float dt, bool isPlayerChoppingOrWashing)
        {
            if (Item == null) return false;

            if (Spec.kind == StationKind.ChoppingBoard && isPlayerChoppingOrWashing && Item != null &&
                Item.kind == HeldItemKind.Ingredient && Oc2RecipeEngine.CanChop(Item.ingredientId, Item.prepState))
            {
                Item.progress01 += dt / 1.45f; // Crisp 1.45s chop time
                if (Item.progress01 >= 1f)
                {
                    // Reset like every other step completion: a chopped item
                    // arriving with progress01 == 1 would finish the next
                    // timer step (pan / fryer / steamer) on its first tick.
                    Item.progress01 = 0f;
                    Item.prepState = IngredientPrepState.Chopped;
                    ItemView.Rebuild();
                    StartCoroutine(Oc2Ease.PopTransform(ItemView.transform, Vector3.one, 1.26f, 0.2f));
                    Oc2AudioDirector.Instance.PlaySfx("chop_complete_01");
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.ChopSlice, _itemMount.position, KitchenModelFactory.ColorForIngredient(Item.ingredientId, Item.prepState));
                    UpdateProgressUi();
                    return true;
                }
                UpdateProgressUi();
                return true;
            }

            if (Spec.kind == StationKind.Sink && isPlayerChoppingOrWashing)
            {
                if (Item != null && (Item.kind == HeldItemKind.Plate || Item.kind == HeldItemKind.Cup) && Item.isDirty)
                {
                    Item.progress01 += dt / 1.35f;
                    if (Item.progress01 >= 1f)
                    {
                        Item.progress01 = 0f;
                        Item.isDirty = false;
                        ItemView.Rebuild();
                        Oc2AudioDirector.Instance.PlaySfx("wash_complete_01");
                        Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.WashBubbles, _itemMount.position);
                    }
                    UpdateProgressUi();
                    return true;
                }
            }
            return false;
        }

        private float _foamFxCooldown;

        public void ExtinguishStep(float dt)
        {
            if (!IsOnFire) return;
            _burnProgress -= dt * 1.4f;
            // One foam burst per 1/60 s instead of per rendered frame: same
            // look at 60 fps, no extra particle systems at higher rates.
            _foamFxCooldown -= dt;
            if (_foamFxCooldown <= 0f)
            {
                _foamFxCooldown = 1f / 60f;
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.ExtinguishFoam, _itemMount.position);
            }
            if (_burnProgress <= 0f)
            {
                SetFireActive(false);
                Oc2AudioDirector.Instance.PlaySfx("fire_extinguished_01");
            }
        }

        private void StopCookLoop()
        {
            if (!_cookLoopActive) return;
            _cookLoopActive = false;
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.StopLoop(CookLoopId);
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing || IsHazardFire)
            {
                StopCookLoop();
                return;
            }

            if (Spec.kind == StationKind.ServingPass && _warningBadge != null && _warningBadge.gameObject.activeSelf)
            {
                _warningBadge.gameObject.SetActive(false);
            }

            if (Spec.kind == StationKind.PizzaOven)
            {
                TickOven(Time.deltaTime);
                return;
            }

            if (Spec.kind == StationKind.Mixer)
            {
                TickMixer(Time.deltaTime);
                return;
            }

            if (Spec.kind == StationKind.Steamer)
            {
                TickSteamer(Time.deltaTime);
                return;
            }

            // Beach processes (step 6): the blender and BBQ ticks live on
            // their rig-attached components; the station only mirrors the
            // progress UI here.
            if (Spec.kind == StationKind.Blender || Spec.kind == StationKind.Barbecue)
            {
                UpdateProgressUi();
                return;
            }

            // Cooking loop SFX: boiling for pots, frying for pans/baskets, for as long
            // as an ingredient sits on the heat (stops when served, removed, or burnt).
            bool isStoveKind = Spec.kind == StationKind.StovePot || Spec.kind == StationKind.StovePan || Spec.kind == StationKind.Fryer;
            bool cookLoopWanted = isStoveKind && Item != null && Item.IsCookware
                && !string.IsNullOrEmpty(Item.ingredientId)
                && Item.prepState != IngredientPrepState.Burnt;
            if (cookLoopWanted && !_cookLoopActive)
            {
                _cookLoopActive = true;
                Oc2AudioDirector.Instance.PlayLoop(CookLoopId, Item.kind == HeldItemKind.Pot ? "cook_boil_loop_01" : "cook_fry_loop_01", 0.5f);
            }
            else if (!cookLoopWanted)
            {
                StopCookLoop();
            }

            // Pot/Pan/FryBasket autonomous cooking & overcook timeline
            bool isStove = Spec.kind == StationKind.StovePot || Spec.kind == StationKind.StovePan || Spec.kind == StationKind.Fryer;
            if (isStove && Item != null && Item.IsCookware && !string.IsNullOrEmpty(Item.ingredientId))
            {
                bool isRawStage = (Item.kind == HeldItemKind.Pot && Item.prepState == IngredientPrepState.Whole)
                    || ((Item.kind == HeldItemKind.Pan || Item.kind == HeldItemKind.FryBasket) && Item.prepState == IngredientPrepState.Chopped)
                    // Pancake batter fries from the Mixed state and renames to
                    // the finished pancake when the fry completes (step 4).
                    || (Item.kind == HeldItemKind.Pan && Oc2RecipeEngine.IsPanBatter(Item.ingredientId, Item.prepState));
                if (isRawStage)
                {
                    float cookSeconds = Item.kind == HeldItemKind.FryBasket ? 3.5f : (Item.kind == HeldItemKind.Pan ? 3.6f : 4.2f);
                    Item.progress01 += Time.deltaTime / cookSeconds;
                    if (Item.progress01 >= 1f)
                    {
                        Item.progress01 = 1f;
                        if (Item.kind == HeldItemKind.Pan && Item.prepState == IngredientPrepState.Mixed)
                            Item.ingredientId = Oc2RecipeEngine.PanResultForBatter(Item.ingredientId);
                        Item.prepState = IngredientPrepState.Cooked;
                        ItemView.Rebuild();
                        if (!_wasCookReadyChimed)
                        {
                            _wasCookReadyChimed = true;
                            Oc2AudioDirector.Instance.PlaySfx("cook_ready_01");
                            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, _itemMount.position);
                        }
                    }
                    UpdateProgressUi();
                }
                else if (Item.prepState == IngredientPrepState.Cooked)
                {
                    // Pause overcook/burn escalation while a reserve stove is stowed off-stage
                    // inside the xmas-06 Snow Bunker (cooking finishes cleanly without invisible fires).
                    bool parkedOffStage = _director != null && _director.Course != null
                        && Mathf.Abs(transform.position.z) > _director.Course.halfZ + 0.5f;
                    if (parkedOffStage) return;

                    _burnProgress += Time.deltaTime / BurnSeconds;
                    if (_burnProgress >= 0.45f && _warningBadge != null)
                    {
                        _warningBadge.gameObject.SetActive(true);
                        float pulse = 1f + 0.18f * Mathf.Sin(Time.time * 12f);
                        _warningBadge.transform.localScale = Vector3.one * pulse;
                        if (!_wasWarnChimed)
                        {
                            _wasWarnChimed = true;
                            Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
                        }
                    }
                    if (_burnProgress >= 1f)
                    {
                        Item.prepState = IngredientPrepState.Burnt;
                        Item.isBurning = true;
                        ItemView.Rebuild();
                        SetFireActive(true);
                        Oc2AudioDirector.Instance.PlaySfx("cook_ruined_01");
                        Oc2AudioDirector.Instance.PlaySfx("fire_ignite_01");
                    }
                    UpdateProgressUi();
                }
            }
            else if (Item == null || !Item.IsCookware)
            {
                _burnProgress = 0f;
                _wasCookReadyChimed = false;
                _wasWarnChimed = false;
                if (_warningBadge != null && !IsOnFire) _warningBadge.gameObject.SetActive(false);
            }
        }

        private void TickMixer(float dt)
        {
            var bowl = Item;
            bool mixing = bowl != null && bowl.kind == HeldItemKind.MixingBowl
                && !bowl.HasMixedDough && Oc2RecipeEngine.IsMixComplete(bowl);
            if (!mixing)
            {
                if (_mixLoopActive)
                {
                    _mixLoopActive = false;
                    Oc2AudioDirector.Instance.StopLoop(MixLoopId);
                }
                if (_mixWobbleActive)
                {
                    _mixWobbleActive = false;
                    _mixAnimTime = 0f;
                    ResetWorkWobble(ItemView != null ? ItemView.transform : null);
                }
                return;
            }

            if (!_mixLoopActive)
            {
                _mixLoopActive = true;
                Oc2AudioDirector.Instance.PlaySfx("station_mixer_start_01", 0.7f);
                Oc2AudioDirector.Instance.PlayLoop(MixLoopId, "station_mixer_loop_01", 0.55f);
            }

            // The bowl visibly works while it mixes: a small rotational
            // wobble + bob on the bowl view. The mixer used to sit perfectly
            // still while its full start/loop/stop sound set played.
            _mixAnimTime += dt;
            _mixWobbleActive = true;
            if (ItemView != null) ApplyWorkWobble(ItemView.transform, _mixAnimTime, 3.4f, 0.014f);

            bowl.progress01 += dt / 4.5f; // Mixer run time
            if (bowl.progress01 >= 1f)
            {
                string doughId = Oc2RecipeEngine.MixedResultIngredientId(bowl);
                bowl.contentTokens.Clear();
                bowl.ingredientId = doughId;
                bowl.prepState = IngredientPrepState.Mixed;
                bowl.progress01 = 0f;
                _mixLoopActive = false;
                Oc2AudioDirector.Instance.StopLoop(MixLoopId);
                Oc2AudioDirector.Instance.PlaySfx("station_mixer_stop_01", 0.7f);
                Oc2AudioDirector.Instance.PlaySfx("station_mix_complete_01");
                _mixWobbleActive = false;
                _mixAnimTime = 0f;
                ResetWorkWobble(ItemView.transform);
                ItemView.Rebuild();
                StartCoroutine(Oc2Ease.PopTransform(ItemView.transform, Vector3.one, 1.22f, 0.18f));
            }
            UpdateProgressUi();
        }

        /// <summary>
        /// Procedural "machine is working" motion for a station's item view:
        /// a quick rotational wobble with a small vertical bob. The rest pose
        /// is the mount identity set by PlaceItemView, restored by
        /// ResetWorkWobble when the work stops.
        /// </summary>
        private static void ApplyWorkWobble(Transform view, float time, float rotDeg, float bobMeters)
        {
            if (view == null) return;
            view.localRotation = Quaternion.Euler(
                Mathf.Sin(time * 27f) * rotDeg, 0f, Mathf.Cos(time * 23f) * rotDeg);
            view.localPosition = new Vector3(0f, Mathf.Abs(Mathf.Sin(time * 31f)) * bobMeters, 0f);
        }

        private static void ResetWorkWobble(Transform view)
        {
            if (view == null) return;
            view.localRotation = Quaternion.identity;
            view.localPosition = Vector3.zero;
        }

        internal float InitialSteamProgress => _director?.Course?.theme == KitchenTheme.Kevin ? 0f : 0.05f;

        private void TickSteamer(float dt)
        {
            var basket = Item;
            if (basket == null || basket.kind != HeldItemKind.SteamerBasket || string.IsNullOrEmpty(basket.ingredientId)) return;
            if (basket.prepState != IngredientPrepState.Chopped && basket.prepState != IngredientPrepState.Mixed) return;

            basket.progress01 += dt / 5.0f; // Steam time; steamer contents do not burn (R2.11 has no burn rule)
            if (basket.progress01 >= 1f)
            {
                basket.progress01 = 0f;
                basket.prepState = IngredientPrepState.Steamed;
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("cook_ready_01");
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, _itemMount.position);
            }
            UpdateProgressUi();
        }

        private void TickOven(float dt)
        {
            // Cake batter bakes as a loose load, not on a plate (step 4): the
            // mixed batter goes in, the finished cake comes out and is plated
            // by hand. Plain pancake batter is refused at the door (FOOD-013),
            // so only chocolate / honey / carrot batters ever reach this tick.
            if (Item != null && Item.kind == HeldItemKind.Ingredient)
            {
                if (Oc2RecipeEngine.IsOvenBatter(Item.ingredientId, Item.prepState))
                {
                    Item.progress01 = Mathf.Min(1f, Item.progress01 + dt / 5.5f);
                    if (Item.progress01 >= 1f)
                    {
                        Item.ingredientId = Oc2RecipeEngine.OvenResultForBatter(Item.ingredientId);
                        Item.prepState = IngredientPrepState.Cooked;
                        Item.progress01 = 0f;
                        ItemView.Rebuild();
                        Oc2AudioDirector.Instance.PlaySfx("cook_ready_01");
                        Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, _itemMount.position);
                    }
                    UpdateProgressUi();
                    return;
                }
                if (Item.prepState == IngredientPrepState.Cooked &&
                    Oc2RecipeEngine.IsBakedOvenDessert(Item.ingredientId))
                {
                    _burnProgress += dt / BurnSeconds;
                    if (_burnProgress >= 0.45f && !_wasWarnChimed)
                    {
                        _wasWarnChimed = true;
                        _warningBadge?.gameObject.SetActive(true);
                        Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
                    }
                    if (_burnProgress >= 1f)
                    {
                        Item.prepState = IngredientPrepState.Burnt;
                        Item.isBurning = true;
                        ItemView.Rebuild();
                        SetFireActive(true);
                        Oc2AudioDirector.Instance.PlaySfx("fire_ignite_01");
                    }
                    UpdateProgressUi();
                }
                return;
            }

            var plate = Item;
            if (plate == null || !plate.HasFoodOnPlate) return;
            int rawIndex = plate.platedTokens.FindIndex(token => Oc2RecipeEngine.BakedOvenToken(token) != null);
            if (rawIndex >= 0)
            {
                plate.progress01 = Mathf.Min(1f, plate.progress01 + dt / 5.5f);
                if (plate.progress01 >= 1f)
                {
                    plate.platedTokens[rawIndex] = Oc2RecipeEngine.BakedOvenToken(plate.platedTokens[rawIndex]);
                    plate.platedTokens.Sort(System.StringComparer.Ordinal);
                    plate.progress01 = 0f;
                    ItemView.Rebuild();
                    Oc2AudioDirector.Instance.PlaySfx("cook_ready_01");
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, _itemMount.position);
                }
                UpdateProgressUi();
                return;
            }

            int bakedIndex = plate.platedTokens.FindIndex(token => Oc2RecipeEngine.BurntOvenToken(token) != null);
            if (bakedIndex < 0) return;
            _burnProgress += dt / BurnSeconds;
            if (_burnProgress >= 0.45f && !_wasWarnChimed)
            {
                _wasWarnChimed = true;
                _warningBadge?.gameObject.SetActive(true);
                Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
            }
            UpdateProgressUi();
            if (_burnProgress < 1f) return;
            plate.platedTokens[bakedIndex] = Oc2RecipeEngine.BurntOvenToken(plate.platedTokens[bakedIndex]);
            ItemView.Rebuild();
            SetFireActive(true);
            Oc2AudioDirector.Instance.PlaySfx("fire_ignite_01");
            UpdateProgressUi();
        }

        internal bool IgniteBurner()
        {
            if (IsOnFire || Spec.kind is not (StationKind.StovePot or StationKind.StovePan or StationKind.Fryer)) return false;
            _burnProgress = 1f;
            IsHazardFire = true;
            var cookware = Item;
            if (cookware != null && cookware.IsCookware && !string.IsNullOrEmpty(cookware.ingredientId))
            {
                cookware.prepState = IngredientPrepState.Burnt;
                cookware.isBurning = true;
                ItemView.Rebuild();
            }
            SetFireActive(true);
            UpdateProgressUi();
            Oc2AudioDirector.Instance.PlaySfx("fire_ignite_01");
            return true;
        }

        internal bool IgniteWorld6Burner()
        {
            if (Spec.kind != StationKind.PizzaOven) return IgniteBurner();
            if (IsOnFire) return false;

            _burnProgress = 1f;
            IsHazardFire = true;
            var plate = Item;
            if (plate != null && plate.HasFoodOnPlate)
            {
                for (int i = 0; i < plate.platedTokens.Count; i++)
                {
                    string token = plate.platedTokens[i];
                    plate.platedTokens[i] = Oc2RecipeEngine.BurntOvenToken(Oc2RecipeEngine.BakedOvenToken(token) ?? token) ?? token;
                }
                plate.progress01 = 0f;
                ItemView.Rebuild();
            }
            SetFireActive(true);
            UpdateProgressUi();
            Oc2AudioDirector.Instance.PlaySfx("fire_ignite_01");
            return true;
        }

        private void SetFireActive(bool active)
        {
            bool started = active && !IsOnFire;
            IsOnFire = active;
            if (started && _director != null) _director.PlayFireFeel();
            if (!active)
            {
                if (IsHazardFire && Item != null && Item.IsCookware && Item.isBurning)
                {
                    Item.isBurning = false;
                    ItemView.Rebuild();
                }
                IsHazardFire = false;
            }
            if (active && _fireLoop == null)
            {
                _fireLoop = Oc2VfxDirector.Instance.AttachFireEffect(_itemMount, new Vector3(0f, 0.14f, 0f), 0.30f);
            }
            else if (!active && _fireLoop != null)
            {
                Destroy(_fireLoop);
                _fireLoop = null;
            }
            if (active && !_fireLoopSfxActive)
            {
                _fireLoopSfxActive = true;
                Oc2AudioDirector.Instance.PlayLoop(FireLoopId, "fire_loop_01", 0.75f);
            }
            else if (!active && _fireLoopSfxActive)
            {
                _fireLoopSfxActive = false;
                Oc2AudioDirector.Instance.StopLoop(FireLoopId);
            }
            if (_warningBadge != null) _warningBadge.gameObject.SetActive(active);
        }

        private string CookLoopId => $"station{GetInstanceID()}:cook";
        private string FireLoopId => $"station{GetInstanceID()}:fire";
        private string MixLoopId => $"station{GetInstanceID()}:mix";

        private void OnDestroy()
        {
            // Loop sources live on the persistent audio director: release ours so a
            // destroyed station never leaves a boil/fry/fire loop playing.
            if (!Oc2AudioDirector.HasInstance) return;
            if (_cookLoopActive) Oc2AudioDirector.Instance.StopLoop(CookLoopId);
            if (_mixLoopActive) Oc2AudioDirector.Instance.StopLoop(MixLoopId);
            if (_fireLoopSfxActive) Oc2AudioDirector.Instance.StopLoop(FireLoopId);
        }

        public void ResetCookAlerts()
        {
            _burnProgress = 0f;
            _wasCookReadyChimed = false;
            _wasWarnChimed = false;
            if (_warningBadge != null && !IsOnFire) _warningBadge.gameObject.SetActive(false);
        }

        /// <summary>Overcook (burn) progress, read by the online progress stream on the host.</summary>
        public float OnlineBurnProgress => _burnProgress;

        /// <summary>
        /// Online guest presentation: the host simulates every station, so a
        /// guest station never ticks progress locally (its director Update is
        /// inert). The host streams both progress values at 12 Hz instead;
        /// they are written straight into the fields the progress UI reads,
        /// and the warning badge follows the same 45% threshold — and the
        /// same one-shot warning chime — the host tick uses, so the guest's
        /// warning lands when the host's does. Never called outside the
        /// online guest path: single-player and local co-op are untouched.
        /// </summary>
        public void ApplyOnlineProgress(float progress01, float burnProgress)
        {
            if (Item != null) Item.progress01 = progress01;
            _burnProgress = burnProgress;

            bool burning = IsOnFire || (Item != null && Item.isBurning);
            bool warn = burnProgress >= 0.45f && Item != null
                && Item.prepState != IngredientPrepState.Burnt && !burning;
            if (_warningBadge != null)
            {
                if (warn)
                {
                    _warningBadge.gameObject.SetActive(true);
                    if (!_wasWarnChimed)
                    {
                        _wasWarnChimed = true;
                        Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
                    }
                }
                else
                {
                    if (burnProgress <= 0f) _wasWarnChimed = false;
                    if (!burning) _warningBadge.gameObject.SetActive(false);
                }
            }
            UpdateProgressUi();
        }

        public bool TryAcceptThrownIngredient(KitchenItemData ing)
        {
            if (ing == null || ing.kind != HeldItemKind.Ingredient || IsOnFire) return false;
            if (Spec.kind == StationKind.TrashBin)
            {
                Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                return true;
            }
            if (Item == null)
            {
                if (Spec.kind == StationKind.Counter || Spec.kind == StationKind.ChoppingBoard)
                {
                    SetItemData(ing);
                    Oc2AudioDirector.Instance.PlayItemPlacement(ing);
                    return true;
                }
                if (Spec.kind == StationKind.PizzaOven && Oc2RecipeEngine.IsOvenBatter(ing.ingredientId, ing.prepState))
                {
                    SetItemData(ing);
                    ResetCookAlerts();
                    Oc2AudioDirector.Instance.PlayItemPlacement(ing);
                    return true;
                }
                return false;
            }
            if (Item.kind == HeldItemKind.Plate && _director?.RecipeEngine != null)
            {
                if (_director.RecipeEngine.TryAddIngredientToPlate(Item, ing))
                {
                    ItemView.Rebuild();
                    StartCoroutine(Oc2Ease.PopTransform(ItemView.transform, Vector3.one, 1.22f, 0.16f));
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                    return true;
                }
                return false;
            }
            if (Item.IsEmptyPot && Oc2RecipeEngine.NeedsPotCooking(ing.ingredientId, ing.prepState))
            {
                Item.ingredientId = ing.ingredientId;
                Item.prepState = IngredientPrepState.Whole;
                Item.progress01 = 0.05f;
                ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlayIngredientInsert(ing.ingredientId);
                return true;
            }
            if (Item.kind == HeldItemKind.Pot && WinterProcessRules.TryAddToHotChocolatePot(Item, ing, out bool hcReady))
            {
                if (hcReady) ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlayIngredientInsert(ing.ingredientId);
                return true;
            }
            if (Item.kind == HeldItemKind.Cup && _director?.Course != null
                && WinterProcessRules.TryAddToppingToCup(_director.Course, Item, ing.ingredientId))
            {
                ItemView.Rebuild();
                StartCoroutine(Oc2Ease.PopTransform(ItemView.transform, Vector3.one, 1.22f, 0.16f));
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                return true;
            }
            if (Item.IsEmptyPan && Oc2RecipeEngine.NeedsPanCooking(ing.ingredientId, ing.prepState))
            {
                Item.ingredientId = ing.ingredientId;
                Item.prepState = IngredientPrepState.Chopped;
                Item.progress01 = 0.05f;
                ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return true;
            }
            if (Item.IsEmptyPan && Oc2RecipeEngine.IsPanBatter(ing.ingredientId, ing.prepState))
            {
                Item.ingredientId = ing.ingredientId;
                Item.prepState = IngredientPrepState.Mixed;
                Item.progress01 = 0.05f;
                ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return true;
            }
            if (Item.IsEmptyFryBasket && Oc2RecipeEngine.NeedsFryerCooking(ing.ingredientId, ing.prepState))
            {
                Item.ingredientId = ing.ingredientId;
                Item.prepState = IngredientPrepState.Chopped;
                Item.progress01 = 0.05f;
                ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return true;
            }
            if (Item.kind == HeldItemKind.MixingBowl && Oc2RecipeEngine.TryAddToMixingBowl(Item, ing))
            {
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlayIngredientInsert(ing.ingredientId);
                return true;
            }
            if (Item.kind == HeldItemKind.BlenderJug && _director != null
                && BeachProcessRules.TryAddToBlenderJug(_director.Course, Item, ing))
            {
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("ingredient_insert_wet_01");
                return true;
            }
            if (Item.kind == HeldItemKind.Skewer && _director != null
                && BeachProcessRules.TryAddToSkewer(_director.Course, Item, ing))
            {
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                return true;
            }
            if (Item.IsEmptySteamerBasket && Oc2RecipeEngine.NeedsSteaming(ing.ingredientId, ing.prepState))
            {
                Item.ingredientId = ing.ingredientId;
                Item.prepState = ing.prepState;
                Item.progress01 = InitialSteamProgress;
                ResetCookAlerts();
                ItemView.Rebuild();
                Oc2AudioDirector.Instance.PlayIngredientInsert(ing.ingredientId);
                return true;
            }
            return false;
        }

        private void UpdateProgressUi()
        {
            if (_progressPanel == null || _progressFill == null) return;
            bool show = false;
            float val = 0f;
            Color col = Oc2Palette.StatusEmerald;

            if (Item != null && Item.kind == HeldItemKind.Ingredient && Oc2RecipeEngine.CanChop(Item.ingredientId, Item.prepState) && Item.progress01 > 0.01f)
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.StatusEmerald;
            }
            else if (Item != null && Item.kind == HeldItemKind.MixingBowl && !Item.HasMixedDough && Oc2RecipeEngine.IsMixComplete(Item))
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.StatusAmber;
            }
            else if (Item != null && Item.IsCookware && !string.IsNullOrEmpty(Item.ingredientId) && Item.prepState != IngredientPrepState.Cooked && Item.prepState != IngredientPrepState.Burnt && Item.prepState != IngredientPrepState.Steamed)
            {
                show = true;
                val = Item.progress01;
                col = Item.progress01 >= 0.85f ? Oc2Palette.AccentGold : Oc2Palette.StatusAmber;
            }
            else if (_burnProgress > 0f && Item != null && Item.prepState != IngredientPrepState.Burnt &&
                (Item.prepState == IngredientPrepState.Cooked ||
                 (Spec.kind == StationKind.PizzaOven && Item.platedTokens.Exists(token => Oc2RecipeEngine.BurntOvenToken(token) != null))))
            {
                // Show the safe serving window shrinking as the cooked dish approaches burning.
                show = true;
                val = 1f - _burnProgress;
                col = _burnProgress < .45f ? Oc2Palette.StatusEmerald :
                    Color.Lerp(Oc2Palette.StatusAmber, Oc2Palette.StatusDanger, _burnProgress);
            }
            else if (Spec.kind == StationKind.Sink && Item != null && (Item.kind == HeldItemKind.Plate || Item.kind == HeldItemKind.Cup) && Item.isDirty && Item.progress01 > 0.01f)
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.Chef1RingCyan;
            }
            else if (Spec.kind == StationKind.Blender && Item != null && Item.kind == HeldItemKind.BlenderJug
                && (Item.contentTokens.Count > 0 || Item.HasBlendedDrink))
            {
                // Filling / blending progress (the component drives
                // progress01 while blending; a full-but-unblended jug shows
                // a partial fill bar).
                show = true;
                val = Item.HasBlendedDrink ? 1f : Item.progress01;
                col = Oc2Palette.StatusAmber;
            }
            else if (Spec.kind == StationKind.Barbecue && Item != null && Item.kind == HeldItemKind.Skewer
                && Item.platedTokens.Count > 0 && !BeachProcessRules.IsSkewerCooked(Item))
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.AccentGold;
            }
            else if (Spec.kind == StationKind.PizzaOven && Item != null &&
                Item.platedTokens.Exists(token => Oc2RecipeEngine.BakedOvenToken(token) != null))
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.StatusAmber;
            }
            else if (Spec.kind == StationKind.PizzaOven && Item != null && Item.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.IsOvenBatter(Item.ingredientId, Item.prepState))
            {
                show = true;
                val = Item.progress01;
                col = Oc2Palette.StatusAmber;
            }

            _progressPanel.SetActive(show);
            if (show)
            {
                if (_operationIcon == null) BuildOperationBadge();
                string operation = _burnProgress > 0f ? (_burnProgress >= .45f ? "warn_fire" : "plate") : Spec.kind switch
                {
                    StationKind.Sink => Item.kind == HeldItemKind.Cup ? "mug" : "plate",
                    StationKind.ChoppingBoard => "knife",
                    StationKind.Blender => "step_blender",
                    StationKind.Mixer => "kevin_mixer",
                    StationKind.Steamer => "kevin_steamer",
                    StationKind.PizzaOven => "oc2-hud-order-oven-step-icon-v01",
                    StationKind.Barbecue => "service_grill",
                    StationKind.StovePan => "oc2-hud-order-skillet-step-icon-v01",
                    StationKind.Fryer => "step_fryer",
                    _ => Item.kind == HeldItemKind.Ingredient ? "knife" : "oc2-hud-order-pot-step-icon-v01"
                };
                if (_operationSprite != operation)
                {
                    _operationSprite = operation;
                    _operationIcon.sprite = _catalog.GetSprite(operation) ?? _catalog.GetSprite("plate");
                }
                _progressFill.fillAmount = Mathf.Clamp01(val);
                _progressFill.color = col;
            }
        }
    }
}
