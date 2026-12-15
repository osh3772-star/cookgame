using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Story 4-6 mine-diner gimmicks, driven by the pure timeline in <see cref="Story46Geometry"/>:
    /// <list type="bullet">
    /// <item>a mine-cart counter ("s46_cart_*") shuttling over the chasm on the north rail between the west and east docks
    /// (4.5 s dwell, 2.5 s smoothstep travel) and carrying whatever sits on it;</item>
    /// <item>a two-wagon supply train ("s46_supply_*" crates) on the west rail that shifts between stop A and stop B
    /// (12 s dwell, 3 s travel).</item>
    /// </list>
    /// Owns every moving visual (cart tub, wagons, wheels, dock signals, wagon lamps) plus the rails, ties and the
    /// trestle under the cross-chasm rail. Both rail beds are outside the walkable floor, so a moving station never
    /// overlaps a chef; <see cref="Step"/> still pushes out / relocates any chef found overlapping or off the floor.
    /// Rest pose = t = 0 (cart docked west, train at stop A). Works with director / catalog / stations all null.
    /// </summary>
    public sealed class Story46Rig : MonoBehaviour, IKitchenDynamicRig
    {
        public float Elapsed { get; private set; }
        public float CartX { get; private set; } = Story46Geometry.CartWestDockX;
        public float SupplyOffset { get; private set; }
        /// <summary>-1 docked west, +1 docked east, 0 travelling.</summary>
        public int CartDock { get; private set; } = -1;
        /// <summary>0 stop A, 1 stop B, -1 moving.</summary>
        public int SupplyStop { get; private set; }
        public int CartDepartures { get; private set; }
        public int CartArrivals { get; private set; }
        public int SupplyDepartures { get; private set; }
        public int SupplyArrivals { get; private set; }
        /// <summary>How many times a chef had to be pushed out of a moving station or back onto the floor.</summary>
        public int ChefRescueCount { get; private set; }
        /// <summary>Current wheel roll angle of the cart (degrees, telemetry / tests).</summary>
        public float CartWheelSpinDeg { get; private set; }
        public float SupplyWheelSpinDeg { get; private set; }

        public Transform CartPivot => _cartPivot;
        public Transform SupplyPivot => _supplyPivot;
        public int CartStationCount => _cartStations.Count;
        public int SupplyStationCount => _supplyStations.Count;

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Func<float, float, bool> _walkable;
        private Shader _shader;
        private Transform _cartPivot;
        private Transform _supplyPivot;
        private List<KitchenStation> _cartStations = new List<KitchenStation>();
        private List<KitchenStation> _supplyStations = new List<KitchenStation>();
        private readonly List<Transform> _cartWheels = new List<Transform>();
        private readonly List<Transform> _supplyWheels = new List<Transform>();
        private readonly List<Material> _ownedMaterials = new List<Material>();

        private Renderer _westLamp, _eastLamp;
        private Light _westLight, _eastLight;
        private readonly Renderer[] _wagonLamps = new Renderer[2];
        private Light _wagonLight;
        private int _westKey = -1, _eastKey = -1, _wagonKey = -1;
        private bool _bannerShown;

        private Material _steel, _iron, _timber, _tub, _brass, _tie, _bufferRed, _bufferCream;
        private Material _lampGreen, _lampAmber, _lampRed, _lampOff;

        private static readonly Color GreenLamp = new Color(0.25f, 0.95f, 0.45f);
        private static readonly Color AmberLamp = new Color(1f, 0.68f, 0.14f);
        private static readonly Color RedLamp = new Color(1f, 0.2f, 0.14f);

        private Func<float, float, bool> Walkable
        {
            get
            {
                if (_walkable == null) _walkable = Story46Geometry.IsWalkable;
                return _walkable;
            }
        }

        public static bool IsCartStationId(string id) => id != null && id.StartsWith("s46_cart_", StringComparison.Ordinal);
        public static bool IsSupplyStationId(string id) => id != null && id.StartsWith("s46_supply_", StringComparison.Ordinal);

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _walkable = Story46Geometry.IsWalkable;
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            if (_shader == null) _shader = Shader.Find("Standard");

            BuildMaterials();

            _cartPivot = new GameObject("S46_CartPivot").transform;
            _cartPivot.SetParent(transform, false);
            _supplyPivot = new GameObject("S46_SupplyPivot").transform;
            _supplyPivot.SetParent(transform, false);

            BuildCartRail();
            BuildSupplyRail();
            BuildDockSignals();
            BuildCart();
            BuildSupplyTrain();

            _cartStations = World4RigUtil.AttachStations(stations, IsCartStationId, _cartPivot);
            _supplyStations = World4RigUtil.AttachStations(stations, IsSupplyStationId, _supplyPivot);

            Elapsed = 0f;
            CartDock = Story46Geometry.CartDock(0f);
            SupplyStop = Story46Geometry.SupplyStop(0f);
            CartDepartures = CartArrivals = SupplyDepartures = SupplyArrivals = ChefRescueCount = 0;
            _westKey = _eastKey = _wagonKey = -1;
            _bannerShown = false;
            ApplyPose(0f);
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (dt > 0f) Elapsed += dt;

            int dock = Story46Geometry.CartDock(Elapsed);
            int stop = Story46Geometry.SupplyStop(Elapsed);
            ApplyPose(Elapsed);

            if (dock != CartDock)
            {
                int from = CartDock;
                CartDock = dock;
                OnCartDockChanged(from, dock);
            }
            if (stop != SupplyStop)
            {
                int from = SupplyStop;
                SupplyStop = stop;
                OnSupplyStopChanged(from, stop);
            }

            KeepChefsSafe(chefs);
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius) =>
            World4RigUtil.SlideClamp(prevPos, nextPos, Walkable);

        public bool IsWalkable(Vector3 worldPos) => Story46Geometry.IsWalkable(worldPos.x, worldPos.z);

        public Transform GetSurfaceParent(Vector3 worldPos)
        {
            if (_cartPivot != null && Story46Geometry.IsOnCart(worldPos.x, worldPos.z, CartX)) return _cartPivot;
            if (_supplyPivot != null && Story46Geometry.IsOnSupplyTrain(worldPos.x, worldPos.z, SupplyOffset)) return _supplyPivot;
            return null;
        }

        // ------------------------------------------------------------------ timeline

        private void ApplyPose(float t)
        {
            CartX = Story46Geometry.CartX(t);
            SupplyOffset = Story46Geometry.SupplyOffsetZ(t);
            if (_cartPivot != null) _cartPivot.localPosition = new Vector3(CartX - Story46Geometry.CartWestDockX, 0f, 0f);
            if (_supplyPivot != null) _supplyPivot.localPosition = new Vector3(0f, 0f, SupplyOffset);

            // Rolling wheels: cart rolls along +X (spin about Z), wagons roll along Z (spin about X).
            CartWheelSpinDeg = (CartX - Story46Geometry.CartWestDockX) / Story46Geometry.WheelRadius * Mathf.Rad2Deg;
            SupplyWheelSpinDeg = SupplyOffset / Story46Geometry.WheelRadius * Mathf.Rad2Deg;
            var cartRot = Quaternion.Euler(0f, 0f, -CartWheelSpinDeg) * Quaternion.Euler(90f, 0f, 0f);
            for (int i = 0; i < _cartWheels.Count; i++)
            {
                if (_cartWheels[i] != null) _cartWheels[i].localRotation = cartRot;
            }
            var wagonRot = Quaternion.Euler(SupplyWheelSpinDeg, 0f, 0f) * Quaternion.Euler(0f, 0f, 90f);
            for (int i = 0; i < _supplyWheels.Count; i++)
            {
                if (_supplyWheels[i] != null) _supplyWheels[i].localRotation = wagonRot;
            }

            UpdateSignals(t);
        }

        private void UpdateSignals(float t)
        {
            bool blink = Story46Geometry.BlinkOn(t);
            int westState = Story46Geometry.DockSignal(-1, t);
            int eastState = Story46Geometry.DockSignal(1, t);
            int wagonState = Story46Geometry.SupplyLamp(t);
            // Only blinking states fold the blink phase into the cache key, so steady lamps are not re-applied.
            int west = westState == 2 ? (blink ? 5 : 4) : westState;
            int east = eastState == 2 ? (blink ? 5 : 4) : eastState;
            int wagon = wagonState == 1 ? (blink ? 4 : 3) : wagonState;
            if (west != _westKey)
            {
                _westKey = west;
                ApplyDockLamp(_westLamp, _westLight, westState, blink);
            }
            if (east != _eastKey)
            {
                _eastKey = east;
                ApplyDockLamp(_eastLamp, _eastLight, eastState, blink);
            }
            if (wagon != _wagonKey)
            {
                _wagonKey = wagon;
                int state = wagonState;
                bool lit = state != 1 || blink;
                var mat = !lit ? _lampOff : state == 0 ? _lampGreen : _lampAmber;
                for (int i = 0; i < _wagonLamps.Length; i++)
                {
                    if (_wagonLamps[i] != null && mat != null) _wagonLamps[i].sharedMaterial = mat;
                }
                if (_wagonLight != null)
                {
                    _wagonLight.enabled = lit;
                    _wagonLight.color = state == 0 ? GreenLamp : AmberLamp;
                    _wagonLight.intensity = state == 0 ? 0.6f : 1.3f;
                }
            }
        }

        private void ApplyDockLamp(Renderer lamp, Light light, int state, bool blink)
        {
            // state: 0 = cart away (red), 1 = docked here (green), 2 = leaving soon (blinking amber)
            bool lit = state != 2 || blink;
            var mat = !lit ? _lampOff : state == 1 ? _lampGreen : state == 2 ? _lampAmber : _lampRed;
            if (lamp != null && mat != null) lamp.sharedMaterial = mat;
            if (light == null) return;
            light.enabled = lit;
            light.color = state == 1 ? GreenLamp : state == 2 ? AmberLamp : RedLamp;
            light.intensity = state == 0 ? 0.55f : 1.1f;
        }

        private void OnCartDockChanged(int from, int to)
        {
            if (to == 0) CartDepartures++;
            else CartArrivals++;
            if (_director == null) return;

            var at = new Vector3(CartX, 0.12f, Story46Geometry.RailZ);
            if (to == 0)
            {
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("player_dash_01", 0.32f, 0.1f);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, at + new Vector3(from * -0.3f, 0f, 0f), Oc2Palette.CloudPuffWhite);
            }
            else
            {
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("ingredient_place_firm_01", 0.5f, 0.08f);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, at, Oc2Palette.CloudPuffWhite);
            }
        }

        private void OnSupplyStopChanged(int from, int to)
        {
            if (to < 0) SupplyDepartures++;
            else SupplyArrivals++;
            if (_director == null) return;

            if (to < 0)
            {
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("player_dash_01", 0.28f, 0.1f);
                if (!_bannerShown && _director.hudView != null)
                {
                    _bannerShown = true;
                    _director.hudView.ShowBanner(Oc2Loc.T("재료 광차가 이동해요 · 상자 위치를 확인하세요"), Oc2Palette.StatusAmber, 1.6f);
                }
            }
            else
            {
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx("ingredient_place_firm_01", 0.42f, 0.08f);
                for (int w = 0; w < 2; w++)
                {
                    float z = Story46Geometry.SupplyWagonZ(w, Elapsed);
                    Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, new Vector3(Story46Geometry.SupplyRailX + 0.45f, 0.1f, z), Oc2Palette.CloudPuffWhite);
                }
            }
        }

        /// <summary>
        /// Safety net (normally a no-op): pushes chefs out of the cart / supply crates and puts any chef that ended up
        /// off the floor (station push-out at a rim corner, external teleport) back on the nearest walkable spot.
        /// </summary>
        private void KeepChefsSafe(IList<ChefController> chefs)
        {
            if (chefs == null) return;
            var walkable = Walkable;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                var q = new Vector2(p.x, p.z);
                q = Story46Geometry.PushOutOfCart(q, CartX);
                for (int c = 0; c < Story46Geometry.SupplyRestZ.Length; c++)
                {
                    q = Story46Geometry.PushOutOfSupplyCrate(q, Story46Geometry.SupplyRestZ[c] + SupplyOffset);
                }
                if (!walkable(q.x, q.y))
                {
                    var n = World4RigUtil.NearestWalkable(new Vector3(q.x, p.y, q.y), walkable);
                    q = new Vector2(n.x, n.z);
                }
                if ((q.x - p.x) * (q.x - p.x) + (q.y - p.z) * (q.y - p.z) < 1e-8f) continue;
                chef.transform.position = new Vector3(q.x, p.y, q.y);
                ChefRescueCount++;
            }
        }

        // ------------------------------------------------------------------ construction

        private void BuildMaterials()
        {
            _steel = _catalog != null && _catalog.brushedSteelMat != null ? _catalog.brushedSteelMat : Plain(new Color(0.55f, 0.57f, 0.6f), 0.6f);
            _brass = _catalog != null && _catalog.brassGoldMat != null ? _catalog.brassGoldMat : Plain(new Color(0.80f, 0.63f, 0.25f), 0.6f);
            _timber = _catalog != null && _catalog.counterTimberMat != null ? _catalog.counterTimberMat : Plain(new Color(0.45f, 0.29f, 0.16f));
            _iron = Plain(new Color(0.20f, 0.20f, 0.22f), 0.45f);
            _tub = Plain(new Color(0.47f, 0.30f, 0.17f), 0.25f);
            _tie = Plain(new Color(0.30f, 0.20f, 0.13f), 0.15f);
            _bufferRed = Plain(new Color(0.74f, 0.18f, 0.14f), 0.35f);
            _bufferCream = Plain(new Color(0.93f, 0.88f, 0.76f), 0.35f);
            _lampGreen = Emissive(GreenLamp, 2.2f);
            _lampAmber = Emissive(AmberLamp, 2.3f);
            _lampRed = Emissive(RedLamp, 1.8f);
            _lampOff = Plain(new Color(0.18f, 0.17f, 0.16f), 0.5f);
        }

        private void BuildCartRail()
        {
            var root = Group("S46_CartRail", transform, new Vector3(0f, 0f, Story46Geometry.RailZ));
            float half = Story46Geometry.CartRailStripHalfX + 0.05f;
            float g = Story46Geometry.RailHalfGauge;

            // Two steel rails on timber ties, running dock to dock over the chasm.
            for (int s = -1; s <= 1; s += 2)
            {
                Prim(PrimitiveType.Cube, "Rail", root, new Vector3(0f, 0.075f, s * g), new Vector3(half * 2f, 0.05f, 0.05f), _steel, false);
                Prim(PrimitiveType.Cube, "RailFoot", root, new Vector3(0f, 0.045f, s * g), new Vector3(half * 2f, 0.015f, 0.09f), _iron, false);
            }
            int ties = Mathf.RoundToInt(half * 2f / 0.3f);
            for (int i = 0; i <= ties; i++)
            {
                float x = -half + i * (half * 2f / ties);
                Prim(PrimitiveType.Cube, "Tie", root, new Vector3(x, 0.02f, 0f), new Vector3(0.14f, 0.04f, g * 2f + 0.18f), _tie, false);
            }

            // Timber trestle carrying the track across the open chasm.
            float span = Story46Geometry.ChasmHalfWidth + 0.15f;
            for (int s = -1; s <= 1; s += 2)
            {
                Prim(PrimitiveType.Cube, "Stringer", root, new Vector3(0f, -0.1f, s * g), new Vector3(span * 2f, 0.16f, 0.16f), _timber, true);
                for (int k = -1; k <= 1; k += 2)
                {
                    float px = k * 0.42f;
                    Prim(PrimitiveType.Cube, "TrestlePost", root, new Vector3(px, -1.6f, s * g), new Vector3(0.14f, 3.0f, 0.14f), _timber, true);
                }
                var brace = Prim(PrimitiveType.Cube, "TrestleBrace", root, new Vector3(0f, -0.75f, s * g), new Vector3(0.08f, 1.45f, 0.06f), _timber, false);
                brace.localRotation = Quaternion.Euler(0f, 0f, 30f);
                var brace2 = Prim(PrimitiveType.Cube, "TrestleBrace", root, new Vector3(0f, -0.75f, s * g), new Vector3(0.08f, 1.45f, 0.06f), _timber, false);
                brace2.localRotation = Quaternion.Euler(0f, 0f, -30f);
            }
            for (int k = -1; k <= 1; k += 2)
            {
                Prim(PrimitiveType.Cube, "TrestleCap", root, new Vector3(k * 0.42f, -0.2f, 0f), new Vector3(0.16f, 0.12f, g * 2f + 0.3f), _timber, false);
            }

            // Rail-end buffers just past each dock.
            for (int s = -1; s <= 1; s += 2)
            {
                float bx = s * (Story46Geometry.CartRailStripHalfX - 0.06f);
                Prim(PrimitiveType.Cube, "Buffer", root, new Vector3(bx, 0.16f, 0f), new Vector3(0.12f, 0.26f, g * 2f + 0.1f), _timber, true);
                Prim(PrimitiveType.Cube, "BufferPlate", root, new Vector3(bx - s * 0.07f, 0.18f, 0f), new Vector3(0.03f, 0.12f, g * 2f - 0.1f), _bufferRed, false);
            }
        }

        private void BuildSupplyRail()
        {
            var root = Group("S46_SupplyRail", transform, new Vector3(Story46Geometry.SupplyRailX, 0f, 0f));
            float g = Story46Geometry.RailHalfGauge;
            float len = Story46Geometry.HalfZ * 2f - 0.1f;
            for (int s = -1; s <= 1; s += 2)
            {
                Prim(PrimitiveType.Cube, "Rail", root, new Vector3(s * g, 0.075f, 0f), new Vector3(0.05f, 0.05f, len), _steel, false);
                Prim(PrimitiveType.Cube, "RailFoot", root, new Vector3(s * g, 0.045f, 0f), new Vector3(0.09f, 0.015f, len), _iron, false);
            }
            int ties = Mathf.RoundToInt(len / 0.34f);
            for (int i = 0; i <= ties; i++)
            {
                float z = -len * 0.5f + i * (len / ties);
                Prim(PrimitiveType.Cube, "Tie", root, new Vector3(0f, 0.02f, z), new Vector3(g * 2f + 0.18f, 0.04f, 0.14f), _tie, false);
            }
            // Striped buffer stops at both ends of the run.
            for (int s = -1; s <= 1; s += 2)
            {
                float bz = s * Story46Geometry.SupplyBufferZ;
                Prim(PrimitiveType.Cube, "BufferBeam", root, new Vector3(0f, 0.22f, bz), new Vector3(g * 2f + 0.2f, 0.18f, 0.14f), _bufferCream, true);
                for (int k = -1; k <= 1; k += 2)
                {
                    Prim(PrimitiveType.Cube, "BufferStripe", root, new Vector3(k * 0.22f, 0.22f, bz - s * 0.072f), new Vector3(0.16f, 0.185f, 0.01f), _bufferRed, false);
                    Prim(PrimitiveType.Cube, "BufferLeg", root, new Vector3(k * g, 0.1f, bz + s * 0.06f), new Vector3(0.1f, 0.2f, 0.1f), _timber, false);
                }
            }
        }

        private void BuildDockSignals()
        {
            for (int s = -1; s <= 1; s += 2)
            {
                var root = Group(s < 0 ? "S46_DockSignal_W" : "S46_DockSignal_E", transform,
                    new Vector3(s * 1.76f, 0f, Story46Geometry.RailZ + 0.58f));
                Prim(PrimitiveType.Cylinder, "Base", root, new Vector3(0f, 0.04f, 0f), new Vector3(0.18f, 0.04f, 0.18f), _iron, false);
                Prim(PrimitiveType.Cylinder, "Pole", root, new Vector3(0f, 0.5f, 0f), new Vector3(0.05f, 0.48f, 0.05f), _timber, true);
                Prim(PrimitiveType.Cube, "Head", root, new Vector3(0f, 1.04f, 0f), new Vector3(0.18f, 0.2f, 0.14f), _iron, true);
                var visor = Prim(PrimitiveType.Cube, "Visor", root, new Vector3(0f, 1.15f, -0.1f), new Vector3(0.2f, 0.02f, 0.1f), _iron, false);
                visor.localRotation = Quaternion.Euler(-14f, 0f, 0f);
                var lamp = Prim(PrimitiveType.Sphere, "Lamp", root, new Vector3(0f, 1.04f, -0.075f), new Vector3(0.13f, 0.13f, 0.08f), _lampOff, false);
                var light = AddPointLight(root, "DockGlow", new Vector3(0f, 1.0f, -0.4f), RedLamp, 0.55f, 1.9f);
                if (s < 0) { _westLamp = lamp.GetComponent<Renderer>(); _westLight = light; }
                else { _eastLamp = lamp.GetComponent<Renderer>(); _eastLight = light; }
            }
        }

        private void BuildCart()
        {
            var body = Group("S46_CartBody", _cartPivot, new Vector3(Story46Geometry.CartWestDockX, 0f, Story46Geometry.RailZ));
            float g = Story46Geometry.RailHalfGauge;
            float r = Story46Geometry.WheelRadius;

            // Wheels sit on the rails (axles along Z); a brass cross on each hub makes the roll readable.
            for (int ax = -1; ax <= 1; ax += 2)
            {
                Prim(PrimitiveType.Cylinder, "Axle", body, new Vector3(ax * 0.27f, r, 0f), new Vector3(0.04f, g, 0.04f), _iron, false)
                    .localRotation = Quaternion.Euler(90f, 0f, 0f);
                for (int s = -1; s <= 1; s += 2)
                {
                    var wheel = Prim(PrimitiveType.Cylinder, "Wheel", body, new Vector3(ax * 0.27f, r, s * g), new Vector3(r * 2f, 0.035f, r * 2f), _iron, true);
                    Prim(PrimitiveType.Cube, "Spoke", wheel, Vector3.zero, new Vector3(0.86f, 2.3f, 0.2f), _brass, false);
                    Prim(PrimitiveType.Cube, "Spoke", wheel, Vector3.zero, new Vector3(0.2f, 2.3f, 0.86f), _brass, false);
                    _cartWheels.Add(wheel);
                }
            }
            BuildTub(body, 0.84f, 0.84f, "Cart");
            for (int s = -1; s <= 1; s += 2)
            {
                Prim(PrimitiveType.Cube, "Bumper", body, new Vector3(s * 0.45f, 0.2f, 0f), new Vector3(0.06f, 0.09f, 0.34f), _iron, false);
            }
        }

        private void BuildSupplyTrain()
        {
            float r = Story46Geometry.WheelRadius;
            float hw = Story46Geometry.SupplyWagonHalfWidth;
            float[] lens = { Story46Geometry.SupplyWagonLength, Story46Geometry.SupplyWagonBLength };
            float[] centres = { Story46Geometry.SupplyWagonAZ, Story46Geometry.SupplyWagonBZ };
            for (int w = 0; w < 2; w++)
            {
                var body = Group(w == 0 ? "S46_WagonA" : "S46_WagonB", _supplyPivot, new Vector3(Story46Geometry.SupplyRailX, 0f, centres[w]));
                for (int ax = -1; ax <= 1; ax += 2)
                {
                    Prim(PrimitiveType.Cylinder, "Axle", body, new Vector3(0f, r, ax * 0.5f), new Vector3(0.04f, Story46Geometry.RailHalfGauge, 0.04f), _iron, false)
                        .localRotation = Quaternion.Euler(0f, 0f, 90f);
                    for (int s = -1; s <= 1; s += 2)
                    {
                        var wheel = Prim(PrimitiveType.Cylinder, "Wheel", body, new Vector3(s * Story46Geometry.RailHalfGauge, r, ax * 0.5f), new Vector3(r * 2f, 0.035f, r * 2f), _iron, true);
                        Prim(PrimitiveType.Cube, "Spoke", wheel, Vector3.zero, new Vector3(0.86f, 2.3f, 0.2f), _brass, false);
                        Prim(PrimitiveType.Cube, "Spoke", wheel, Vector3.zero, new Vector3(0.2f, 2.3f, 0.86f), _brass, false);
                        _supplyWheels.Add(wheel);
                    }
                }
                BuildTub(body, hw * 2f, lens[w], w == 0 ? "WagonA" : "WagonB");

                // Lamp post at the outer end of each wagon (north end of A, south end of B).
                float endZ = (w == 0 ? 1f : -1f) * (lens[w] * 0.5f + 0.05f);
                Prim(PrimitiveType.Cylinder, "LampPost", body, new Vector3(0.3f, 0.55f, endZ), new Vector3(0.04f, 0.3f, 0.04f), _iron, false);
                Prim(PrimitiveType.Cube, "LampCage", body, new Vector3(0.3f, 0.9f, endZ), new Vector3(0.13f, 0.16f, 0.13f), _brass, false);
                var lamp = Prim(PrimitiveType.Sphere, "Lamp", body, new Vector3(0.3f, 0.9f, endZ), new Vector3(0.15f, 0.12f, 0.15f), _lampOff, false);
                _wagonLamps[w] = lamp.GetComponent<Renderer>();
                if (w == 0) _wagonLight = AddPointLight(body, "WagonGlow", new Vector3(0.45f, 1.0f, endZ), GreenLamp, 0.6f, 2.2f);
            }
            // Coupling bar between the two wagons.
            float gapMid = (Story46Geometry.SupplyWagonAZ - lens[0] * 0.5f + Story46Geometry.SupplyWagonBZ + lens[1] * 0.5f) * 0.5f;
            float gap = Story46Geometry.SupplyWagonAZ - lens[0] * 0.5f - (Story46Geometry.SupplyWagonBZ + lens[1] * 0.5f) + 0.16f;
            Prim(PrimitiveType.Cube, "Coupler", _supplyPivot, new Vector3(Story46Geometry.SupplyRailX, 0.24f, gapMid), new Vector3(0.07f, 0.06f, gap), _iron, false);
        }

        /// <summary>Open wooden tub with steel bands and brass corner posts around the station(s) riding on a chassis.</summary>
        private void BuildTub(Transform body, float width, float length, string label)
        {
            float hx = width * 0.5f;
            float hz = length * 0.5f;
            const float t = 0.04f;
            Prim(PrimitiveType.Cube, label + "Chassis", body, new Vector3(0f, 0.2f, 0f), new Vector3(width - 0.06f, 0.06f, length - 0.2f), _iron, true);
            Prim(PrimitiveType.Cube, label + "PanelN", body, new Vector3(0f, 0.42f, hz), new Vector3(width, 0.36f, t), _tub, true);
            Prim(PrimitiveType.Cube, label + "PanelS", body, new Vector3(0f, 0.42f, -hz), new Vector3(width, 0.36f, t), _tub, true);
            Prim(PrimitiveType.Cube, label + "PanelE", body, new Vector3(hx, 0.42f, 0f), new Vector3(t, 0.36f, length), _tub, true);
            Prim(PrimitiveType.Cube, label + "PanelW", body, new Vector3(-hx, 0.42f, 0f), new Vector3(t, 0.36f, length), _tub, true);
            for (int b = 0; b < 2; b++)
            {
                float y = b == 0 ? 0.3f : 0.56f;
                Prim(PrimitiveType.Cube, "Band", body, new Vector3(0f, y, hz + 0.022f), new Vector3(width + 0.02f, 0.04f, 0.012f), _steel, false);
                Prim(PrimitiveType.Cube, "Band", body, new Vector3(0f, y, -hz - 0.022f), new Vector3(width + 0.02f, 0.04f, 0.012f), _steel, false);
                Prim(PrimitiveType.Cube, "Band", body, new Vector3(hx + 0.022f, y, 0f), new Vector3(0.012f, 0.04f, length + 0.02f), _steel, false);
                Prim(PrimitiveType.Cube, "Band", body, new Vector3(-hx - 0.022f, y, 0f), new Vector3(0.012f, 0.04f, length + 0.02f), _steel, false);
            }
            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    Prim(PrimitiveType.Cube, "CornerPost", body, new Vector3(sx * (hx + 0.005f), 0.42f, sz * (hz + 0.005f)), new Vector3(0.06f, 0.42f, 0.06f), _brass, false);
                }
            }
        }

        private static Transform Group(string name, Transform parent, Vector3 localPos)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = localPos;
            return t;
        }

        private Transform Prim(PrimitiveType type, string name, Transform parent, Vector3 localPos, Vector3 localScale, Material mat, bool castShadows)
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
            if (r != null)
            {
                r.shadowCastingMode = castShadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
                if (mat != null) r.sharedMaterial = mat;
            }
            return go.transform;
        }

        private static Light AddPointLight(Transform parent, string name, Vector3 localPos, Color color, float intensity, float range)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = range;
            l.shadows = LightShadows.None;
            return l;
        }

        private Material Plain(Color c, float smoothness = 0.3f)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S46Rig_Plain" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", smoothness);
            _ownedMaterials.Add(m);
            return m;
        }

        private Material Emissive(Color c, float intensity)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S46Rig_Lamp" };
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
