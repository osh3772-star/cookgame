using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-5 cross-platform gimmick. Owns the moving cross (deck, brass edge trim, under-keel and rail wheels,
    /// the red / green pressure buttons, the hub indicator and the dock lamps) under one pivot, re-parents the
    /// "s45_x_*" stations onto it and slides it between the west and east docks of <see cref="Story45Geometry"/>.
    /// A chef stepping onto the red button sends the cross west, the green button sends it east (edge-triggered:
    /// standing still on a pad does not re-trigger). While it moves, riding chefs and loose floor items are carried,
    /// and any chef whose floor edge slid away is nudged back onto solid ground.
    /// Works with director / catalog / stations all null (EditMode tests).
    /// </summary>
    public sealed class Story45Rig : MonoBehaviour, IKitchenDynamicRig
    {
        private const int MaxTrackedChefs = 8;
        private const float WheelRadius = 0.06f;

        public float PlatformX { get; private set; } = Story45Geometry.RestX;
        /// <summary>Dock the cross is resting at, or heading to while <see cref="IsMoving"/>.</summary>
        public Story45Geometry.Dock TargetDock { get; private set; } = Story45Geometry.RestDock;
        public bool IsMoving { get; private set; }
        /// <summary>Accepted button presses (each one started a move).</summary>
        public int MoveCount { get; private set; }
        public int ArrivalCount { get; private set; }
        /// <summary>Chefs moved back onto solid floor after the cross slid away under them.</summary>
        public int RelocatedChefCount { get; private set; }
        public bool RedPressed { get; private set; }
        public bool GreenPressed { get; private set; }
        public Transform PlatformPivot => _pivot;
        public IReadOnlyList<KitchenStation> PlatformStations => _platformStations;

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Transform _pivot;
        private List<KitchenStation> _platformStations = new List<KitchenStation>();

        private float _fromX;
        private float _toX;
        private float _moveElapsed;
        private float _moveDuration;
        private float _clock;

        private readonly bool[] _wasOnRed = new bool[MaxTrackedChefs];
        private readonly bool[] _wasOnGreen = new bool[MaxTrackedChefs];

        private Func<float, float, bool> _walkable;
        private Func<Vector3, bool> _riding;

        // visuals
        private Transform _redCap, _greenCap;
        private Renderer _redCapRenderer, _greenCapRenderer, _hubRenderer, _westLamp, _eastLamp;
        private readonly List<Transform> _wheels = new List<Transform>();
        private Material _redArmed, _redIdle, _redPressed, _greenArmed, _greenIdle, _greenPressed;
        private Material _hubRed, _hubGreen, _hubAmber, _hubDark, _lampOn, _lampOff;
        private int _visualKey = int.MinValue;
        private readonly List<Material> _ownedMaterials = new List<Material>();
        private Shader _shader;

        private static readonly Color RedGlow = new Color(1f, 0.18f, 0.14f);
        private static readonly Color GreenGlow = new Color(0.22f, 0.95f, 0.36f);
        private static readonly Color AmberGlow = new Color(1f, 0.70f, 0.16f);

        private Func<float, float, bool> Walkable => _walkable ??= (x, z) => Story45Geometry.IsWalkable(x, z, PlatformX);
        private Func<Vector3, bool> Riding => _riding ??= p => Story45Geometry.IsRiding(p.x, p.z, PlatformX);

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _ = Walkable;
            _ = Riding;
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            if (_shader == null) _shader = Shader.Find("Standard");

            PlatformX = Story45Geometry.RestX;
            TargetDock = Story45Geometry.RestDock;
            IsMoving = false;
            _fromX = _toX = PlatformX;
            _moveElapsed = _moveDuration = 0f;
            _clock = 0f;

            _pivot = new GameObject("S45_CrossPivot").transform;
            _pivot.SetParent(transform, false);
            ApplyPivot();

            BuildMaterials();
            BuildDeck();
            BuildButtons();
            BuildUnderside();

            // Stations are spawned at their rest-pose world positions, so keep world pose while re-parenting.
            _platformStations = World4RigUtil.AttachStations(stations,
                id => id.StartsWith(Story45Geometry.PlatformPrefix, StringComparison.Ordinal), _pivot);

            _visualKey = int.MinValue;
            UpdateVisuals();
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (dt < 0f) dt = 0f;
            _clock += dt;

            DetectButtons(chefs);

            if (IsMoving)
            {
                _moveElapsed += dt;
                float progress = Story45Geometry.Progress(_moveElapsed, _moveDuration);
                float nx = progress >= 1f ? _toX : Story45Geometry.PlatformX(_fromX, _toX, progress);
                float dx = nx - PlatformX;
                if (Mathf.Abs(dx) > 1e-6f)
                {
                    var delta = new Vector3(dx, 0f, 0f);
                    // Riding is evaluated against the old pose, before the pivot moves.
                    World4RigUtil.CarryRiders(chefs, Riding, delta);
                    CarryLooseFloorItems(delta);
                    PlatformX = nx;
                    ApplyPivot();
                    SpinWheels();
                    KeepChefsOnFloor(chefs);
                }
                if (progress >= 1f)
                {
                    IsMoving = false;
                    PlatformX = _toX;
                    ApplyPivot();
                    ArrivalCount++;
                    OnArrived();
                }
            }

            UpdateVisuals();
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius) =>
            World4RigUtil.SlideClamp(prevPos, nextPos, Walkable);

        public bool IsWalkable(Vector3 worldPos) => Story45Geometry.IsWalkable(worldPos.x, worldPos.z, PlatformX);

        public Transform GetSurfaceParent(Vector3 worldPos) =>
            Story45Geometry.IsRiding(worldPos.x, worldPos.z, PlatformX) ? _pivot : null;

        // ------------------------------------------------------------------ gimmick

        /// <summary>
        /// Sends the cross to <paramref name="dock"/> (what the buttons call). Returns false when it is already
        /// resting at, or heading to, that dock. A reversal mid-way starts from the current position.
        /// </summary>
        public bool RequestDock(Story45Geometry.Dock dock)
        {
            if (dock == TargetDock) return false;
            TargetDock = dock;
            _fromX = PlatformX;
            _toX = Story45Geometry.DockX(dock);
            _moveElapsed = 0f;
            _moveDuration = Story45Geometry.TravelDuration(_fromX, _toX);
            MoveCount++;
            if (_moveDuration <= 0f)
            {
                IsMoving = false;
                PlatformX = _toX;
                ApplyPivot();
            }
            else
            {
                IsMoving = true;
            }
            return true;
        }

        private void DetectButtons(IList<ChefController> chefs)
        {
            bool anyRed = false;
            bool anyGreen = false;
            if (chefs != null)
            {
                for (int i = 0; i < chefs.Count; i++)
                {
                    var chef = chefs[i];
                    if (chef == null) continue;
                    Vector3 p = chef.transform.position;
                    bool onRed = Story45Geometry.IsOnButton(p.x, p.z, PlatformX, true);
                    bool onGreen = Story45Geometry.IsOnButton(p.x, p.z, PlatformX, false);
                    anyRed |= onRed;
                    anyGreen |= onGreen;
                    if (i >= MaxTrackedChefs) continue;
                    if (onRed && !_wasOnRed[i]) Press(true);
                    if (onGreen && !_wasOnGreen[i]) Press(false);
                    _wasOnRed[i] = onRed;
                    _wasOnGreen[i] = onGreen;
                }
            }
            RedPressed = anyRed;
            GreenPressed = anyGreen;
        }

        private void Press(bool red)
        {
            bool started = RequestDock(Story45Geometry.ButtonDock(red));
            if (_director == null) return;
            Vector3 at = Story45Geometry.ButtonWorld(red, PlatformX) + Vector3.up * 0.1f;
            if (started)
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.6f, 0.04f);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, at, red ? RedGlow : GreenGlow);
            }
            else
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_click_01", 0.35f, 0.04f);
            }
        }

        private void OnArrived()
        {
            if (_director == null) return;
            Oc2AudioDirector.Instance.PlaySfx("ingredient_place_firm_01", 0.7f, 0.06f);
            bool west = TargetDock == Story45Geometry.Dock.West;
            float endX = west ? PlatformX - Story45Geometry.ArmHalfLength : PlatformX + Story45Geometry.ArmHalfLength;
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, new Vector3(endX, 0.08f, 0f), Oc2Palette.CloudPuffWhite);
        }

        private void CarryLooseFloorItems(Vector3 delta)
        {
            if (_director == null || _pivot == null) return;
            var items = _director.FloorItems;
            for (int i = 0; i < items.Count; i++)
            {
                var fi = items[i];
                if (fi == null) continue;
                var t = fi.transform;
                // Items dropped on the deck are already parented to the pivot (GetSurfaceParent) and move with it.
                if (t.parent == _pivot) continue;
                Vector3 p = t.position;
                if (!Story45Geometry.IsRiding(p.x, p.z, PlatformX)) continue;
                p.x += delta.x;
                p.z += delta.z;
                t.position = p;
                t.SetParent(_pivot, true);
            }
        }

        private void KeepChefsOnFloor(IList<ChefController> chefs)
        {
            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                if (Walkable(p.x, p.z)) continue;
                Vector3 safe = World4RigUtil.NearestWalkable(p, Walkable);
                if ((safe - p).sqrMagnitude < 1e-10f) continue;
                chef.transform.position = safe;
                RelocatedChefCount++;
            }
        }

        private void ApplyPivot()
        {
            if (_pivot != null) _pivot.localPosition = new Vector3(PlatformX, 0f, 0f);
        }

        private void SpinWheels()
        {
            float deg = PlatformX / WheelRadius * Mathf.Rad2Deg;
            var rot = Quaternion.Euler(0f, 0f, -deg) * Quaternion.Euler(90f, 0f, 0f);
            for (int i = 0; i < _wheels.Count; i++)
            {
                if (_wheels[i] != null) _wheels[i].localRotation = rot;
            }
        }

        // ------------------------------------------------------------------ per-frame visuals (no allocations)

        private void UpdateVisuals()
        {
            bool blink = IsMoving && Mathf.Repeat(_clock, 0.4f) < 0.2f;
            bool atWest = !IsMoving && TargetDock == Story45Geometry.Dock.West;
            bool atEast = !IsMoving && TargetDock == Story45Geometry.Dock.East;
            int key = (RedPressed ? 1 : 0) | (GreenPressed ? 2 : 0) | (IsMoving ? 4 : 0) | (blink ? 8 : 0)
                      | (TargetDock == Story45Geometry.Dock.East ? 16 : 0);
            if (key == _visualKey) return;
            _visualKey = key;

            // A button glows when pressing it would move the cross; pressed pads sink and flare.
            bool redArmed = TargetDock != Story45Geometry.Dock.West;
            bool greenArmed = TargetDock != Story45Geometry.Dock.East;
            SetCap(_redCap, _redCapRenderer, RedPressed, RedPressed ? _redPressed : redArmed ? _redArmed : _redIdle);
            SetCap(_greenCap, _greenCapRenderer, GreenPressed, GreenPressed ? _greenPressed : greenArmed ? _greenArmed : _greenIdle);

            Material hub = IsMoving
                ? (blink ? _hubAmber : (TargetDock == Story45Geometry.Dock.West ? _hubRed : _hubGreen))
                : (TargetDock == Story45Geometry.Dock.West ? _hubRed : _hubGreen);
            SetMat(_hubRenderer, hub != null ? hub : _hubDark);
            SetMat(_westLamp, atWest ? _lampOn : _lampOff);
            SetMat(_eastLamp, atEast ? _lampOn : _lampOff);
        }

        private static void SetCap(Transform cap, Renderer r, bool pressed, Material mat)
        {
            if (cap != null)
            {
                Vector3 lp = cap.localPosition;
                lp.y = pressed ? 0.028f : 0.055f;
                cap.localPosition = lp;
            }
            SetMat(r, mat);
        }

        private static void SetMat(Renderer r, Material m)
        {
            if (r != null && m != null && r.sharedMaterial != m) r.sharedMaterial = m;
        }

        // ------------------------------------------------------------------ construction

        private void BuildMaterials()
        {
            _redArmed = Emissive(RedGlow, 1.8f);
            _redIdle = Plain(new Color(0.42f, 0.10f, 0.09f), 0.5f);
            _redPressed = Emissive(new Color(1f, 0.45f, 0.38f), 3.2f);
            _greenArmed = Emissive(GreenGlow, 1.6f);
            _greenIdle = Plain(new Color(0.09f, 0.33f, 0.15f), 0.5f);
            _greenPressed = Emissive(new Color(0.6f, 1f, 0.66f), 3.0f);
            _hubRed = Emissive(RedGlow, 1.1f);
            _hubGreen = Emissive(GreenGlow, 1.0f);
            _hubAmber = Emissive(AmberGlow, 1.6f);
            _hubDark = Plain(new Color(0.2f, 0.21f, 0.24f));
            _lampOn = Emissive(new Color(0.55f, 1f, 0.62f), 2.0f);
            _lampOff = Plain(new Color(0.25f, 0.27f, 0.30f), 0.5f);
        }

        private void BuildDeck()
        {
            const float A = Story45Geometry.ArmHalfLength;   // 2.8
            const float W = Story45Geometry.ArmHalfWidth;    // 0.4
            const float H = Story45Geometry.PitHalfZ;        // 1.8
            const float RI = Story45Geometry.RowInner;       // 0.4
            const float RO = Story45Geometry.RowOuter;       // 1.2

            var baseMat = Plain(new Color(0.17f, 0.18f, 0.21f));
            var tileA = Plain(new Color(0.33f, 0.35f, 0.40f), 0.35f);
            var tileB = Plain(new Color(0.29f, 0.31f, 0.36f), 0.35f);
            var chevron = Plain(new Color(0.42f, 0.45f, 0.51f), 0.4f);
            var wood = _catalog != null && _catalog.counterTimberMat != null ? _catalog.counterTimberMat : Plain(new Color(0.80f, 0.52f, 0.28f), 0.3f);
            var steel = _catalog != null && _catalog.brushedSteelMat != null ? _catalog.brushedSteelMat : Plain(new Color(0.62f, 0.65f, 0.70f), 0.6f);
            var trim = _catalog != null && _catalog.brassGoldMat != null ? _catalog.brassGoldMat : Plain(new Color(0.90f, 0.70f, 0.30f), 0.6f);

            var deck = new GameObject("Deck").transform;
            deck.SetParent(_pivot, false);

            // Base slabs (non-overlapping), top at y = -0.03, tiles sit on them up to y = 0.
            Slab("Base_V", deck, 0f, 0f, 2f * W, 2f * H, baseMat);
            Slab("Base_LaneW", deck, -(A + W) * 0.5f, 0f, A - W, 2f * RI, baseMat);
            Slab("Base_LaneE", deck, (A + W) * 0.5f, 0f, A - W, 2f * RI, baseMat);
            Slab("Base_RowW", deck, -(A + W) * 0.5f, -(RI + RO) * 0.5f, A - W, RO - RI, baseMat);
            Slab("Base_RowE", deck, (A + W) * 0.5f, (RI + RO) * 0.5f, A - W, RO - RI, baseMat);

            // Walk tiles: lane cells, vertical arm cells (the outer ones are 0.6 m long), hub.
            float[] laneX = { -2.4f, -1.6f, -0.8f, 0.8f, 1.6f, 2.4f };
            for (int i = 0; i < laneX.Length; i++)
            {
                Tile(deck, laneX[i], 0f, 0.76f, 0.76f, i % 2 == 0 ? tileA : tileB);
                Chevron(deck, laneX[i], 0f, laneX[i] < 0f ? 180f : 0f, chevron);
            }
            float[] vertZ = { -1.5f, -0.8f, 0.8f, 1.5f };
            float[] vertLen = { 0.56f, 0.76f, 0.76f, 0.56f };
            for (int i = 0; i < vertZ.Length; i++)
            {
                Tile(deck, 0f, vertZ[i], 0.76f, vertLen[i], i % 2 == 0 ? tileB : tileA);
                Chevron(deck, 0f, vertZ[i], vertZ[i] < 0f ? -90f : 90f, chevron);
            }
            Tile(deck, 0f, 0f, 0.76f, 0.76f, tileB);
            var hub = Prim(PrimitiveType.Cube, "HubIndicator", deck, new Vector3(0f, 0.004f, 0f), new Vector3(0.58f, 0.012f, 0.58f), _hubRed);
            _hubRenderer = hub.GetComponent<Renderer>();

            // Button cells: steel plates. Station cells: warm wood like the counter rows in the refs.
            Tile(deck, Story45Geometry.RedButtonLocal.x, Story45Geometry.RedButtonLocal.z, 0.76f, 0.76f, steel);
            Tile(deck, Story45Geometry.GreenButtonLocal.x, Story45Geometry.GreenButtonLocal.z, 0.76f, 0.76f, steel);
            Tile(deck, -1.6f, -0.8f, 0.78f, 0.78f, wood);
            Tile(deck, -2.4f, -0.8f, 0.78f, 0.78f, wood);
            Tile(deck, 1.6f, 0.8f, 0.78f, 0.78f, wood);
            Tile(deck, 2.4f, 0.8f, 0.78f, 0.78f, wood);

            // Brass edge trim along the cross outline (12 segments).
            TrimZ(deck, W, H - 0.3f, 0.6f, -1f, trim);      // north stub, east side (x=0.4, z 1.2..1.8)
            TrimX(deck, 0f, H, 2f * W, -1f, trim);          // north end
            TrimX(deck, (RI + A) * 0.5f, RO, A - RI, -1f, trim);   // east row, north edge
            TrimZ(deck, A, (RO - RI) * 0.5f, RO + RI, -1f, trim);  // east end (lane + row)
            TrimX(deck, (RI + A) * 0.5f, -RI, A - RI, 1f, trim);   // lane south edge, east half
            TrimZ(deck, W, -(H + RI) * 0.5f, H - RI, -1f, trim);   // vertical, east side south half
            TrimX(deck, 0f, -H, 2f * W, 1f, trim);                 // south end
            TrimZ(deck, -W, -(H + RO) * 0.5f, H - RO, 1f, trim);   // south stub, west side
            TrimX(deck, -(RI + A) * 0.5f, -RO, A - RI, 1f, trim);  // west row, south edge
            TrimZ(deck, -A, -(RO - RI) * 0.5f, RO + RI, 1f, trim); // west end (lane + row)
            TrimX(deck, -(RI + A) * 0.5f, RI, A - RI, -1f, trim);  // lane north edge, west half
            TrimZ(deck, -W, (H + RI) * 0.5f, H - RI, 1f, trim);    // vertical, west side north half

            // Dock lamps across both lane ends: lit while that end is docked against a corridor.
            var wl = Prim(PrimitiveType.Cube, "DockLamp_W", deck, new Vector3(-A + 0.09f, 0.012f, 0f), new Vector3(0.05f, 0.02f, 0.62f), _lampOn);
            var el = Prim(PrimitiveType.Cube, "DockLamp_E", deck, new Vector3(A - 0.09f, 0.012f, 0f), new Vector3(0.05f, 0.02f, 0.62f), _lampOff);
            _westLamp = wl.GetComponent<Renderer>();
            _eastLamp = el.GetComponent<Renderer>();
        }

        private void BuildButtons()
        {
            var ring = Plain(new Color(0.13f, 0.14f, 0.16f), 0.5f);
            var steel = _catalog != null && _catalog.brushedSteelMat != null ? _catalog.brushedSteelMat : Plain(new Color(0.62f, 0.65f, 0.70f), 0.6f);
            for (int b = 0; b < 2; b++)
            {
                bool red = b == 0;
                Vector3 local = red ? Story45Geometry.RedButtonLocal : Story45Geometry.GreenButtonLocal;
                var root = new GameObject(red ? "Button_Red" : "Button_Green").transform;
                root.SetParent(_pivot, false);
                root.localPosition = new Vector3(local.x, 0f, local.z);
                Prim(PrimitiveType.Cylinder, "Bezel", root, new Vector3(0f, 0.012f, 0f), new Vector3(0.66f, 0.012f, 0.66f), steel);
                Prim(PrimitiveType.Cylinder, "Well", root, new Vector3(0f, 0.022f, 0f), new Vector3(0.56f, 0.008f, 0.56f), ring);
                var cap = Prim(PrimitiveType.Cylinder, "Cap", root, new Vector3(0f, 0.055f, 0f), new Vector3(0.48f, 0.03f, 0.48f), red ? _redIdle : _greenArmed);
                if (red)
                {
                    _redCap = cap;
                    _redCapRenderer = cap.GetComponent<Renderer>();
                }
                else
                {
                    _greenCap = cap;
                    _greenCapRenderer = cap.GetComponent<Renderer>();
                }
            }
        }

        private void BuildUnderside()
        {
            const float A = Story45Geometry.ArmHalfLength;
            const float H = Story45Geometry.PitHalfZ;
            var keel = Plain(new Color(0.12f, 0.12f, 0.14f));
            var tyre = Plain(new Color(0.10f, 0.10f, 0.11f));
            var under = new GameObject("Underside").transform;
            under.SetParent(_pivot, false);

            Prim(PrimitiveType.Cube, "Keel_Lane", under, new Vector3(0f, -0.17f, 0f), new Vector3(2f * A - 0.3f, 0.26f, 0.36f), keel);
            Prim(PrimitiveType.Cube, "Keel_Vertical", under, new Vector3(0f, -0.17f, 0f), new Vector3(0.36f, 0.26f, 2f * H - 0.3f), keel);
            Prim(PrimitiveType.Cube, "Keel_RowW", under, new Vector3(-1.6f, -0.17f, -0.8f), new Vector3(2.0f, 0.22f, 0.3f), keel);
            Prim(PrimitiveType.Cube, "Keel_RowE", under, new Vector3(1.6f, -0.17f, 0.8f), new Vector3(2.0f, 0.22f, 0.3f), keel);

            // Wheels resting on the gutter rails (lane rails z = ±0.22, arm-end rails z = ±1.5).
            float[,] spots =
            {
                { -A + 0.35f, -0.22f }, { -A + 0.35f, 0.22f }, { A - 0.35f, -0.22f }, { A - 0.35f, 0.22f },
                { -0.22f, -1.5f }, { 0.22f, -1.5f }, { -0.22f, 1.5f }, { 0.22f, 1.5f }
            };
            for (int i = 0; i < spots.GetLength(0); i++)
            {
                var w = Prim(PrimitiveType.Cylinder, "Wheel", under, new Vector3(spots[i, 0], -0.13f, spots[i, 1]),
                    new Vector3(WheelRadius * 2f, 0.025f, WheelRadius * 2f), tyre);
                w.localRotation = Quaternion.Euler(90f, 0f, 0f);
                _wheels.Add(w);
            }
        }

        private void Slab(string name, Transform parent, float x, float z, float w, float d, Material mat) =>
            Prim(PrimitiveType.Cube, name, parent, new Vector3(x, -0.08f, z), new Vector3(w, 0.10f, d), mat);

        private void Tile(Transform parent, float x, float z, float w, float d, Material mat) =>
            Prim(PrimitiveType.Cube, "Tile", parent, new Vector3(x, -0.015f, z), new Vector3(w, 0.03f, d), mat);

        /// <summary>Flush "&gt;" chevron pointing along <paramref name="yawDeg"/> (0 = +X).</summary>
        private void Chevron(Transform parent, float x, float z, float yawDeg, Material mat)
        {
            var root = new GameObject("Chevron").transform;
            root.SetParent(parent, false);
            root.localPosition = new Vector3(x, 0.002f, z);
            root.localRotation = Quaternion.Euler(0f, -yawDeg, 0f);
            var a = Prim(PrimitiveType.Cube, "ChevronA", root, new Vector3(-0.06f, 0f, 0.09f), new Vector3(0.30f, 0.006f, 0.07f), mat);
            a.localRotation = Quaternion.Euler(0f, 40f, 0f);
            var b = Prim(PrimitiveType.Cube, "ChevronB", root, new Vector3(-0.06f, 0f, -0.09f), new Vector3(0.30f, 0.006f, 0.07f), mat);
            b.localRotation = Quaternion.Euler(0f, -40f, 0f);
        }

        /// <summary>Trim strip along X at edge z; <paramref name="inward"/> is the z direction into the deck.</summary>
        private void TrimX(Transform parent, float cx, float z, float len, float inward, Material mat) =>
            Prim(PrimitiveType.Cube, "Trim", parent, new Vector3(cx, 0.006f, z + inward * 0.03f), new Vector3(len, 0.016f, 0.06f), mat);

        /// <summary>Trim strip along Z at edge x; <paramref name="inward"/> is the x direction into the deck.</summary>
        private void TrimZ(Transform parent, float x, float cz, float len, float inward, Material mat) =>
            Prim(PrimitiveType.Cube, "Trim", parent, new Vector3(x + inward * 0.03f, 0.006f, cz), new Vector3(0.06f, 0.016f, len), mat);

        private Transform Prim(PrimitiveType type, string name, Transform parent, Vector3 localPos, Vector3 localScale, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            var col = go.GetComponent<Collider>();
            if (col != null)
            {
                col.enabled = false;
                if (Application.isPlaying) Destroy(col); else DestroyImmediate(col);
            }
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            var r = go.GetComponent<Renderer>();
            if (r != null && mat != null) r.sharedMaterial = mat;
            return go.transform;
        }

        private Material Plain(Color c, float smoothness = 0.3f)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S45Rig_Plain" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", smoothness);
            _ownedMaterials.Add(m);
            return m;
        }

        private Material Emissive(Color c, float intensity)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S45Rig_Glow" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", 0.6f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownedMaterials.Add(m);
            return m;
        }

        private void OnDestroy()
        {
            for (int i = 0; i < _ownedMaterials.Count; i++)
            {
                var m = _ownedMaterials[i];
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _ownedMaterials.Clear();
        }
    }
}
