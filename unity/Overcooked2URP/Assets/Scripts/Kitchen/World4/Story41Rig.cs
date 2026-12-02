using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-1 traffic gimmick. Runs the 16 s traffic-light cycle from <see cref="Story41Geometry"/>:
    /// WALK (green) → WARNING (blinking amber) → CARS (red). Final QA step 3 replaced the
    /// old all-or-nothing road closure with per-car collision: the road is always walkable,
    /// the signals only warn, and a chef actually touched by a car is knocked to the nearer
    /// curb and drops whatever they were carrying onto the road. The west counter column
    /// (s41_counter_w1 → s41_counter_w2) is a short conveyor that carries items south.
    /// Owns every moving / phase-driven visual: cars (box body + cabin + 4 cylinder wheels), the two signal poles
    /// north of the floor, two low status bollards south of it, the glowing curb strips along both road edges and
    /// a soft glow light over the road.
    /// Works with director / catalog / stations all null (EditMode tests).
    /// </summary>
    public sealed class Story41Rig : MonoBehaviour, IKitchenDynamicRig
    {
        private const int CarCount = Story41Geometry.LaneCount * Story41Geometry.CarsPerLane;
        private const int WarningBanners = 2;

        public float Elapsed { get; private set; }
        public Story41Geometry.TrafficPhase Phase { get; private set; } = Story41Geometry.TrafficPhase.Walk;
        /// <summary>True while the signal phase has cars scheduled (red). The road itself
        /// never closes since step 3 — this only describes the lights.</summary>
        public bool CarsRunning => Phase == Story41Geometry.TrafficPhase.Cars;
        /// <summary>How many times a car knocked a chef to the curb (telemetry / tests).</summary>
        public int ChefShoveCount { get; private set; }
        /// <summary>Car-chef collisions (same events as <see cref="ChefShoveCount"/>).</summary>
        public int CarHitCount { get; private set; }
        /// <summary>Items the west conveyor carried one cell south (telemetry / tests).</summary>
        public int BeltMoveCount { get; private set; }
        /// <summary>Number of car models currently driving (visible).</summary>
        public int ActiveCarCount { get; private set; }
        /// <summary>Lamp colour currently lit on the signal poles (black while the amber blink is off).</summary>
        public Color LitSignalColor { get; private set; }
        /// <summary>Completed WALK → WARNING transitions (one per cycle).</summary>
        public int WarningCount => _warningCount;

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Func<float, float, bool> _walkable;
        private int _warningCount;
        private int _visualKey = -1;
        private KitchenStation _beltFrom;
        private KitchenStation _beltTo;
        private float _beltTimer;
        private readonly Dictionary<ChefController, float> _hitImmunity = new Dictionary<ChefController, float>();

        private const float BeltTickSeconds = 0.9f;

        private readonly Transform[] _cars = new Transform[CarCount];
        private readonly Transform[] _carBodies = new Transform[CarCount];
        private readonly Transform[] _wheels = new Transform[CarCount * 4];
        private readonly bool[] _carInBand = new bool[CarCount];

        private readonly List<Renderer> _redLamps = new List<Renderer>();
        private readonly List<Renderer> _amberLamps = new List<Renderer>();
        private readonly List<Renderer> _greenLamps = new List<Renderer>();
        private readonly List<Renderer> _statusLamps = new List<Renderer>();
        private readonly List<Renderer> _curbStrips = new List<Renderer>();
        private readonly List<Light> _signalLights = new List<Light>();
        private readonly List<Material> _ownedMaterials = new List<Material>();
        private Light _roadGlow;

        private Material _redOn, _redOff, _amberOn, _amberOff, _greenOn, _greenOff, _stripOff;
        private Shader _shader;

        private static readonly Color RedLamp = new Color(1f, 0.16f, 0.12f);
        private static readonly Color AmberLamp = new Color(1f, 0.66f, 0.10f);
        private static readonly Color GreenLamp = new Color(0.20f, 0.95f, 0.42f);

        private Func<float, float, bool> Walkable =>
            _walkable ??= (x, z) => Story41Geometry.IsWalkable(x, z, true);

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _ = Walkable;
            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    if (st.Spec.stationId == "s41_counter_w1") _beltFrom = st;
                    else if (st.Spec.stationId == "s41_counter_w2") _beltTo = st;
                }
            }
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            if (_shader == null) _shader = Shader.Find("Standard");

            BuildLampMaterials();
            BuildSignalPole("SignalPole_W", Story41Geometry.SignalPoleWest);
            BuildSignalPole("SignalPole_E", Story41Geometry.SignalPoleEast);
            BuildBollard("StatusBollard_W", Story41Geometry.BollardWest);
            BuildBollard("StatusBollard_E", Story41Geometry.BollardEast);
            BuildCurbStrip("CurbGlow_W", -Story41Geometry.RoadHalfWidth + 0.05f);
            BuildCurbStrip("CurbGlow_E", Story41Geometry.RoadHalfWidth - 0.05f);
            BuildRoadGlow();
            BuildCars();

            Elapsed = 0f;
            Phase = Story41Geometry.PhaseAt(0f);
            _warningCount = 0;
            _visualKey = -1;
            UpdateCars();
            UpdateSignals();
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (dt > 0f) Elapsed += dt;
            var phase = Story41Geometry.PhaseAt(Elapsed);
            if (phase != Phase)
            {
                var previous = Phase;
                Phase = phase;
                OnPhaseChanged(previous, phase);
            }

            CheckCarCollisions(chefs);
            StepWestBelt(dt);

            UpdateCars();
            UpdateSignals();
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius) =>
            World4RigUtil.SlideClamp(prevPos, nextPos, Walkable);

        public bool IsWalkable(Vector3 worldPos) => Story41Geometry.IsWalkable(worldPos.x, worldPos.z, true);

        /// <summary>The road and sidewalks never move.</summary>
        public Transform GetSurfaceParent(Vector3 worldPos) => null;

        // ------------------------------------------------------------------ gimmick

        private void OnPhaseChanged(Story41Geometry.TrafficPhase from, Story41Geometry.TrafficPhase to)
        {
            if (to == Story41Geometry.TrafficPhase.Warning) _warningCount++;
            if (_director == null) return;

            switch (to)
            {
                case Story41Geometry.TrafficPhase.Warning:
                    Oc2AudioDirector.Instance.PlaySfx("cook_warning_01", 0.55f, 0f);
                    if (_warningCount <= WarningBanners && _director.hudView != null)
                        _director.hudView.ShowBanner(Oc2Loc.T("곧 차가 지나가요! 닿으면 재료를 떨어뜨려요"), Oc2Palette.StatusAmber, 1.1f);
                    break;
                case Story41Geometry.TrafficPhase.Cars:
                    Oc2AudioDirector.Instance.PlaySfx("ui_back_01", 0.5f, 0f);
                    break;
                case Story41Geometry.TrafficPhase.Walk:
                    Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.45f, 0f);
                    break;
            }
        }

        /// <summary>
        /// Per-car collision (step 3): a chef whose body overlaps a car that is inside
        /// the play band is knocked to the nearer curb and drops their held item on the
        /// road where they stood. A short immunity keeps one pass from hitting twice.
        /// </summary>
        private void CheckCarCollisions(IList<ChefController> chefs)
        {
            if (chefs == null) return;
            for (int lane = 0; lane < Story41Geometry.LaneCount; lane++)
            {
                for (int car = 0; car < Story41Geometry.CarsPerLane; car++)
                {
                    if (!Story41Geometry.TryCarZ(Elapsed, lane, car, out float carZ)) continue;
                    if (!Story41Geometry.IsCarInPlayBand(carZ)) continue;
                    float carX = Story41Geometry.LaneCenterX(lane);
                    for (int i = 0; i < chefs.Count; i++)
                    {
                        var chef = chefs[i];
                        if (chef == null || chef.ExternalControl) continue;
                        if (_hitImmunity.TryGetValue(chef, out float until) && Elapsed < until) continue;
                        Vector3 p = chef.transform.position;
                        if (Mathf.Abs(p.x - carX) > Story41Geometry.CarHalfWidth + 0.28f) continue;
                        if (Mathf.Abs(p.z - carZ) > Story41Geometry.CarHalfLength + 0.28f) continue;
                        HitChefByCar(chef, p);
                    }
                }
            }
        }

        private void HitChefByCar(ChefController chef, Vector3 at)
        {
            _hitImmunity[chef] = Elapsed + 1.0f;
            CarHitCount++;
            ChefShoveCount++;

            var dropped = chef.ForceDropHeld();
            Vector3 target = Story41Geometry.ShoveTarget(at);
            if (!Walkable(target.x, target.z)) target = World4RigUtil.NearestWalkable(target, Walkable);
            chef.transform.position = target;

            if (_director != null)
            {
                if (dropped != null) _director.SpawnFloorItem(dropped, at);
                Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, at + Vector3.up * 0.1f, Oc2Palette.StatusDanger);
                Oc2AudioDirector.Instance.PlaySfx("player_dash_01", 0.7f);
            }
        }

        /// <summary>West side conveyor: items on s41_counter_w1 ride one cell south
        /// onto s41_counter_w2 every tick (the captures show items riding this column).</summary>
        private void StepWestBelt(float dt)
        {
            if (_beltFrom == null || _beltTo == null || dt <= 0f) return;
            _beltTimer += dt;
            if (_beltTimer < BeltTickSeconds) return;
            _beltTimer = 0f;
            if (World4RigUtil.TryShiftItem(_beltFrom, _beltTo)) BeltMoveCount++;
        }

        // ------------------------------------------------------------------ per-frame visuals (no allocations)

        private void UpdateCars()
        {
            int active = 0;
            for (int lane = 0; lane < Story41Geometry.LaneCount; lane++)
            {
                for (int car = 0; car < Story41Geometry.CarsPerLane; car++)
                {
                    int idx = lane * Story41Geometry.CarsPerLane + car;
                    bool driving = Story41Geometry.TryCarZ(Elapsed, lane, car, out float z);
                    if (driving) active++;

                    bool inBand = driving && Story41Geometry.IsCarInPlayBand(z);
                    if (inBand && !_carInBand[idx] && _director != null)
                        Oc2AudioDirector.Instance.PlaySfx("player_dash_01", 0.55f, 0.12f);
                    _carInBand[idx] = inBand;

                    var root = _cars[idx];
                    if (root == null) continue;
                    if (root.gameObject.activeSelf != driving) root.gameObject.SetActive(driving);
                    if (!driving) continue;

                    root.localPosition = new Vector3(Story41Geometry.LaneCenterX(lane), 0f, z);
                    float travelled = Story41Geometry.CarTravelled(Elapsed, lane, car);
                    float spin = travelled / Story41Geometry.WheelRadius * Mathf.Rad2Deg;
                    var wheelRot = Quaternion.Euler(spin, 0f, 90f);
                    for (int w = 0; w < 4; w++)
                    {
                        var wheel = _wheels[idx * 4 + w];
                        if (wheel != null) wheel.localRotation = wheelRot;
                    }
                    var body = _carBodies[idx];
                    if (body != null) body.localPosition = new Vector3(0f, Mathf.Sin(travelled * 2.3f + idx) * 0.012f, 0f);
                }
            }
            ActiveCarCount = active;
        }

        private void UpdateSignals()
        {
            bool blink = Story41Geometry.WarningBlinkOn(Elapsed);
            int key = (int)Phase * 2 + (blink ? 1 : 0);
            if (key == _visualKey) return;
            _visualKey = key;

            bool red = Phase == Story41Geometry.TrafficPhase.Cars;
            bool amber = Phase == Story41Geometry.TrafficPhase.Warning && blink;
            bool green = Phase == Story41Geometry.TrafficPhase.Walk;

            SetLamps(_redLamps, red ? _redOn : _redOff);
            SetLamps(_amberLamps, amber ? _amberOn : _amberOff);
            SetLamps(_greenLamps, green ? _greenOn : _greenOff);
            SetLamps(_statusLamps, red ? _redOn : amber ? _amberOn : green ? _greenOn : _amberOff);
            SetLamps(_curbStrips, red ? _redOn : amber ? _amberOn : _stripOff);

            LitSignalColor = red ? RedLamp : amber ? AmberLamp : green ? GreenLamp : Color.black;
            for (int i = 0; i < _signalLights.Count; i++)
            {
                var l = _signalLights[i];
                if (l == null) continue;
                l.enabled = red || amber || green;
                l.color = LitSignalColor;
                l.intensity = red ? 1.6f : 1.1f;
            }
            if (_roadGlow != null)
            {
                _roadGlow.enabled = red || amber;
                _roadGlow.color = red ? RedLamp : AmberLamp;
                _roadGlow.intensity = red ? 1.25f : 0.7f;
            }
        }

        private static void SetLamps(List<Renderer> renderers, Material mat)
        {
            if (mat == null) return;
            for (int i = 0; i < renderers.Count; i++)
            {
                if (renderers[i] != null) renderers[i].sharedMaterial = mat;
            }
        }

        // ------------------------------------------------------------------ construction

        private void BuildLampMaterials()
        {
            _redOn = Emissive(RedLamp, 2.4f);
            _redOff = Plain(new Color(0.30f, 0.08f, 0.08f));
            _amberOn = Emissive(AmberLamp, 2.2f);
            _amberOff = Plain(new Color(0.30f, 0.22f, 0.07f));
            _greenOn = Emissive(GreenLamp, 2.2f);
            _greenOff = Plain(new Color(0.07f, 0.24f, 0.13f));
            _stripOff = Plain(new Color(0.33f, 0.34f, 0.37f));
        }

        private Material SteelOr(Color fallback) =>
            _catalog != null && _catalog.brushedSteelMat != null ? _catalog.brushedSteelMat : Plain(fallback);

        private void BuildSignalPole(string name, Vector3 basePos)
        {
            var root = new GameObject(name).transform;
            root.SetParent(transform, false);
            root.localPosition = basePos;

            var steel = SteelOr(new Color(0.55f, 0.58f, 0.62f));
            var housing = Plain(new Color(0.16f, 0.17f, 0.20f));
            var yellow = Plain(new Color(0.96f, 0.78f, 0.18f));

            Prim(PrimitiveType.Cylinder, "Base", root, new Vector3(0f, 0.06f, 0f), new Vector3(0.24f, 0.06f, 0.24f), housing);
            Prim(PrimitiveType.Cylinder, "Pole", root, new Vector3(0f, 0.85f, 0f), new Vector3(0.09f, 0.85f, 0.09f), steel);
            Prim(PrimitiveType.Cylinder, "PoleBand", root, new Vector3(0f, 0.55f, 0f), new Vector3(0.1f, 0.1f, 0.1f), yellow);
            Prim(PrimitiveType.Cube, "Housing", root, new Vector3(0f, 1.98f, 0f), new Vector3(0.30f, 0.80f, 0.22f), housing);
            Prim(PrimitiveType.Cube, "Backplate", root, new Vector3(0f, 1.98f, 0.12f), new Vector3(0.40f, 0.92f, 0.03f), yellow);

            float[] heights = { 2.24f, 1.98f, 1.72f };
            var lists = new[] { _redLamps, _amberLamps, _greenLamps };
            for (int i = 0; i < 3; i++)
            {
                var lamp = Prim(PrimitiveType.Sphere, i == 0 ? "LampRed" : i == 1 ? "LampAmber" : "LampGreen", root,
                    new Vector3(0f, heights[i], -0.11f), new Vector3(0.19f, 0.19f, 0.12f), null);
                var r = lamp.GetComponent<Renderer>();
                if (r != null) lists[i].Add(r);
                var visor = Prim(PrimitiveType.Cube, "Visor", root, new Vector3(0f, heights[i] + 0.11f, -0.17f), new Vector3(0.24f, 0.025f, 0.12f), housing);
                visor.localRotation = Quaternion.Euler(-12f, 0f, 0f);
            }

            var lightGo = new GameObject("SignalGlow");
            lightGo.transform.SetParent(root, false);
            lightGo.transform.localPosition = new Vector3(0f, 1.55f, -0.7f);
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Point;
            light.range = 3.2f;
            light.intensity = 1.1f;
            light.shadows = LightShadows.None;
            _signalLights.Add(light);
        }

        /// <summary>Knee-high striped bollard with a status lamp dome (kept low: it stands south of the floor, in front of the camera).</summary>
        private void BuildBollard(string name, Vector3 basePos)
        {
            var root = new GameObject(name).transform;
            root.SetParent(transform, false);
            root.localPosition = basePos;

            var body = Plain(new Color(0.18f, 0.19f, 0.22f));
            var band = Plain(new Color(0.96f, 0.78f, 0.18f));
            Prim(PrimitiveType.Cylinder, "Body", root, new Vector3(0f, 0.27f, 0f), new Vector3(0.20f, 0.27f, 0.20f), body);
            Prim(PrimitiveType.Cylinder, "Band", root, new Vector3(0f, 0.36f, 0f), new Vector3(0.21f, 0.04f, 0.21f), band);
            Prim(PrimitiveType.Cylinder, "Collar", root, new Vector3(0f, 0.55f, 0f), new Vector3(0.23f, 0.02f, 0.23f), body);
            var lamp = Prim(PrimitiveType.Sphere, "StatusLamp", root, new Vector3(0f, 0.58f, 0f), new Vector3(0.18f, 0.14f, 0.18f), null);
            var r = lamp.GetComponent<Renderer>();
            if (r != null) _statusLamps.Add(r);
        }

        private void BuildCurbStrip(string name, float x)
        {
            var strip = Prim(PrimitiveType.Cube, name, transform, new Vector3(x, 0.006f, 0f),
                new Vector3(0.07f, 0.012f, Story41Geometry.HalfZ * 2f), _stripOff);
            var r = strip.GetComponent<Renderer>();
            if (r != null) _curbStrips.Add(r);
        }

        private void BuildRoadGlow()
        {
            var go = new GameObject("RoadGlow");
            go.transform.SetParent(transform, false);
            go.transform.localPosition = new Vector3(0f, 1.1f, 0.6f);
            _roadGlow = go.AddComponent<Light>();
            _roadGlow.type = LightType.Point;
            _roadGlow.range = 4.2f;
            _roadGlow.intensity = 0f;
            _roadGlow.shadows = LightShadows.None;
            _roadGlow.enabled = false;
        }

        private void BuildCars()
        {
            string[] bodyHex = { "#E04538", "#F2C230", "#3B8FD9", "#F4F1EA" };
            var glass = Plain(new Color(0.16f, 0.22f, 0.30f), 0.85f);
            var tyre = Plain(new Color(0.11f, 0.11f, 0.12f));
            var hub = SteelOr(new Color(0.72f, 0.74f, 0.78f));
            var bumper = Plain(new Color(0.24f, 0.25f, 0.28f));
            var headlight = Emissive(new Color(1f, 0.96f, 0.82f), 1.6f);
            var taillight = Emissive(new Color(0.95f, 0.14f, 0.12f), 1.4f);

            for (int lane = 0; lane < Story41Geometry.LaneCount; lane++)
            {
                for (int car = 0; car < Story41Geometry.CarsPerLane; car++)
                {
                    int idx = lane * Story41Geometry.CarsPerLane + car;
                    var root = new GameObject($"Car_L{lane}_{car}").transform;
                    root.SetParent(transform, false);
                    // Lane 0 drives south (-Z): turn the car so its bumper/headlights lead.
                    root.localRotation = Quaternion.Euler(0f, lane == 0 ? 180f : 0f, 0f);
                    _cars[idx] = root;

                    var paint = Plain(Oc2Palette.Hex(bodyHex[(idx + lane) % bodyHex.Length]), 0.55f);
                    var body = new GameObject("Body").transform;
                    body.SetParent(root, false);
                    _carBodies[idx] = body;

                    float hl = Story41Geometry.CarHalfLength;
                    float hw = Story41Geometry.CarHalfWidth;
                    Prim(PrimitiveType.Cube, "Chassis", body, new Vector3(0f, 0.30f, 0f), new Vector3(hw * 2f, 0.30f, hl * 2f - 0.06f), paint);
                    Prim(PrimitiveType.Cube, "Cabin", body, new Vector3(0f, 0.57f, -0.10f), new Vector3(hw * 2f - 0.10f, 0.26f, 0.82f), glass);
                    Prim(PrimitiveType.Cube, "Roof", body, new Vector3(0f, 0.715f, -0.10f), new Vector3(hw * 2f - 0.08f, 0.05f, 0.78f), paint);
                    Prim(PrimitiveType.Cube, "BumperF", body, new Vector3(0f, 0.20f, hl - 0.02f), new Vector3(hw * 2f + 0.02f, 0.09f, 0.06f), bumper);
                    Prim(PrimitiveType.Cube, "BumperR", body, new Vector3(0f, 0.20f, -hl + 0.02f), new Vector3(hw * 2f + 0.02f, 0.09f, 0.06f), bumper);
                    for (int side = -1; side <= 1; side += 2)
                    {
                        Prim(PrimitiveType.Cube, "Headlight", body, new Vector3(side * (hw - 0.09f), 0.34f, hl - 0.02f), new Vector3(0.13f, 0.07f, 0.03f), headlight);
                        Prim(PrimitiveType.Cube, "Taillight", body, new Vector3(side * (hw - 0.08f), 0.34f, -hl + 0.02f), new Vector3(0.12f, 0.06f, 0.03f), taillight);
                    }
                    if (idx % 2 == 1)
                    {
                        // taxi-style roof lamp on every other car
                        Prim(PrimitiveType.Cube, "RoofLamp", body, new Vector3(0f, 0.78f, -0.08f), new Vector3(0.26f, 0.08f, 0.12f), _amberOn);
                    }

                    int wi = 0;
                    for (int ax = -1; ax <= 1; ax += 2)
                    {
                        for (int side = -1; side <= 1; side += 2)
                        {
                            var wheel = Prim(PrimitiveType.Cylinder, "Wheel", root,
                                new Vector3(side * (hw - 0.02f), Story41Geometry.WheelRadius, ax * (hl - 0.28f)),
                                new Vector3(Story41Geometry.WheelRadius * 2f, 0.06f, Story41Geometry.WheelRadius * 2f), tyre);
                            wheel.localRotation = Quaternion.Euler(0f, 0f, 90f);
                            // Hub bar pokes just out of both tyre faces so the spin reads from above.
                            Prim(PrimitiveType.Cube, "Hub", wheel, Vector3.zero, new Vector3(0.5f, 2.15f, 0.14f), hub);
                            _wheels[idx * 4 + wi++] = wheel;
                        }
                    }
                    root.gameObject.SetActive(false);
                }
            }
        }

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
            if (r != null)
            {
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                if (mat != null) r.sharedMaterial = mat;
            }
            return go.transform;
        }

        private Material Plain(Color c, float smoothness = 0.3f)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S41Rig_Plain" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", smoothness);
            _ownedMaterials.Add(m);
            return m;
        }

        private Material Emissive(Color c, float intensity)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S41Rig_Lamp" };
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
