using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Dynamic gameplay rig for all 8 Winter / Christmas seasonal stages:
    ///   xmas-01: Split L/R banks + central clockwise counter conveyor loop around ice axis
    ///   xmas-02: Top/Bottom alternating sinking snow bridges (~36s period; always 1 walkable; safe dip/rise)
    ///   xmas-03: Moving vertical 2-pot table (~34s cycle, preserves cook state) + 2 water puddles
    ///   xmas-04: Moving vertical divider wall (Right -> Center -> Left cycle)
    ///   xmas-05: Symmetrical banks + alternating table sets (~30s) + 4s pre-swap bridge wind gust + river fall
    ///   xmas-06: Central push-button swapping Top (Sink+Trash <-> 3 Pots) & Bottom (3 Boards <-> Serve+Return)
    ///   xmas-08: 2-tier snow chalet (IWorld5Elevation) + 2 stairs + corner pit falls + 2 Wearable Backpacks (5s respawn)
    ///   xmas-10: Frozen river + Chef Cannon (partner button OR 3.0s solo auto-fire) + Moving Ice-Floe + Return Portal + Toy Train
    /// </summary>
    public sealed class WinterRig : MonoBehaviour, IKitchenDynamicRig, IWinterInteractRig, IWorld5Elevation
    {
        private const float ChefRadius = 0.28f;
        private const float CannonAutoFireSeconds = 3.0f;
        private const float CannonFlightSeconds = 0.72f;
        private const float BackpackRespawnSeconds = 5.0f;

        private KitchenMatchDirector _match;
        private Oc2AssetCatalog _catalog;
        private string _stageId;
        private float _elapsed;

        // ---- xmas-01: Counter conveyor loop ----
        private KitchenStation[] _beltLoop;
        private float _beltTimer;
        private readonly List<(KitchenStation dst, KitchenItemView view, Vector3 from, Vector3 to, float t)> _beltGlides = new List<(KitchenStation, KitchenItemView, Vector3, Vector3, float)>();
        private readonly List<(Transform chevron, int lane, float phase)> _beltChevrons = new List<(Transform, int, float)>();
        public int BeltTransferCount { get; private set; }

        // ---- xmas-02: Alternating sinking snow bridges ----
        private Transform _topBridgeVisual;
        private Transform _botBridgeVisual;
        private Renderer _topBridgeWarnMat;
        private Renderer _botBridgeWarnMat;
        private float _topBridgeY;
        private float _botBridgeY;
        public bool TopBridgeUp => _topBridgeY > -0.22f;
        public bool BottomBridgeUp => _botBridgeY > -0.22f;
        public float BridgePhaseTime => _elapsed % 36f;

        // ---- xmas-03: Moving pot table + 2 water puddles ----
        private Transform _potTablePivot;
        private static readonly Vector2[] PuddleCenters = { new Vector2(-2.35f, 0.35f), new Vector2(2.35f, -0.35f) };
        private const float PuddleRadius = 0.64f;
        public float PotTableX { get; private set; }
        public int PuddleFallCount { get; private set; }

        // ---- xmas-04: Moving divider wall ----
        private Transform _dividerPivot;
        public float DividerX { get; private set; }
        public int DividerStopIndex { get; private set; }

        // ---- xmas-05: Symmetrical alternating tables + 4s bridge wind gust ----
        private const float Xmas05CycleSeconds = 30f;
        private const float Xmas05WindLeadSeconds = 4f;
        private const float Xmas05WindSpeed = 2.7f; // 60% of 4.5 m/s chef speed
        private readonly List<(KitchenStation a, KitchenStation b, Vector3 posA, Vector3 posB, float yawA, float yawB)> _swapPairs = new List<(KitchenStation, KitchenStation, Vector3, Vector3, float, float)>();
        private bool _x05Swapped;
        private float _x05CycleTimer;
        private bool _x05WindWarned;
        private ParticleSystem _windGustParticles;
        public bool IsWindGustActive { get; private set; }
        public int TableSwapCount { get; private set; }

        // ---- xmas-06: Push-button table swap ----
        private KitchenStation _x06Button;
        private Transform _x06ButtonCap;
        private float _x06CapAnim;
        private float _x06SwapBlend; // 0 = Set A active, 1 = Set B active
        private bool _x06TargetSwapped;
        private float _x06Debounce;
        private readonly List<(KitchenStation st, Vector3 activePos, Vector3 reservePos)> _x06SetA = new List<(KitchenStation, Vector3, Vector3)>();
        private readonly List<(KitchenStation st, Vector3 activePos, Vector3 reservePos)> _x06SetB = new List<(KitchenStation, Vector3, Vector3)>();
        public bool ButtonSwapState => _x06TargetSwapped;
        public int ButtonPressCount { get; private set; }

        // ---- xmas-08: 2-tier elevation + 2 wearable backpacks + corner pits ----
        private sealed class BackpackSlot
        {
            public string IngredientId;
            public KitchenStation Stand;
            public GameObject StandVisual;
            public GameObject RespawnRing;
            public ChefController Wearer;
            public float RespawnTimer;
        }
        private BackpackSlot _orangePack;
        private BackpackSlot _fruitPack;
        public ChefController OrangeBackpackWearer => _orangePack?.Wearer;
        public ChefController DriedFruitBackpackWearer => _fruitPack?.Wearer;
        public float OrangeBackpackRespawnRemaining => _orangePack != null ? Mathf.Max(0f, _orangePack.RespawnTimer) : 0f;
        public float DriedFruitBackpackRespawnRemaining => _fruitPack != null ? Mathf.Max(0f, _fruitPack.RespawnTimer) : 0f;
        public int PitFallCount { get; private set; }

        // ---- xmas-10: Chef Cannon + Moving Ice-Floe + Return Portal + Toy Train ----
        private KitchenStation _x10Cannon;
        private KitchenStation _x10FireBtn;
        private Transform _x10FireBtnCap;
        private float _x10FireBtnAnim;
        private Transform _iceFloePivot;
        private Transform _landingReticle;
        private Transform _portalSpin;
        private Transform _toyTrain;
        private float _iceFloeZ;
        private float _prevIceFloeZ;
        private ChefController _cannonChef;
        private float _cannonHoldTimer;
        private bool _cannonInFlight;
        private float _cannonFlightT;
        private Vector3 _cannonStartPos;
        private readonly Vector3 _cannonTargetPos = new Vector3(0.15f, 0f, 1.30f);
        private readonly Vector3 _portalEntryPos = new Vector3(2.45f, 0f, -2.85f);
        private readonly Vector3 _portalExitPos = new Vector3(-2.75f, 0f, -2.85f);
        private readonly Dictionary<ChefController, float> _portalCooldowns = new Dictionary<ChefController, float>();
        private readonly Dictionary<ChefController, float> _hazardCooldowns = new Dictionary<ChefController, float>();
        public ChefController CannonLoadedChef => _cannonChef;
        public float CannonAutoFireTimer => _cannonChef != null && !_cannonInFlight ? Mathf.Max(0f, CannonAutoFireSeconds - _cannonHoldTimer) : 0f;
        public int CannonLaunchCount { get; private set; }
        public int CannonSafeLandCount { get; private set; }
        public int CannonMissCount { get; private set; }
        public int PortalUseCount { get; private set; }
        public float IceFloeZ => _iceFloeZ;

        public static WinterRig Attach(KitchenMatchDirector match, Transform root, Oc2AssetCatalog catalog)
        {
            if (match?.Course == null || root == null) return null;
            var go = new GameObject($"WinterRig_{match.Course.stageId}");
            go.transform.SetParent(root, false);
            var rig = go.AddComponent<WinterRig>();
            rig.Initialize(match, catalog);
            return rig;
        }

        private void Initialize(KitchenMatchDirector match, Oc2AssetCatalog catalog)
        {
            _match = match;
            _catalog = catalog;
            _stageId = match.Course.stageId;
            WinterEnvironment.BindCatalog(catalog);

            switch (_stageId)
            {
                case "xmas-01": SetupXmas01(); break;
                case "xmas-02": SetupXmas02(); break;
                case "xmas-03": SetupXmas03(); break;
                case "xmas-04": SetupXmas04(); break;
                case "xmas-05": SetupXmas05(); break;
                case "xmas-06": SetupXmas06(); break;
                case "xmas-08": SetupXmas08(); break;
                case "xmas-10": SetupXmas10(); break;
            }
        }

        private KitchenStation FindStation(string id)
        {
            if (_match?.Stations == null) return null;
            foreach (var st in _match.Stations)
                if (st != null && st.Spec != null && st.Spec.stationId == id) return st;
            return null;
        }

        // ==================================================================
        // SETUP PER STAGE
        // ==================================================================

        private void SetupXmas01()
        {
            string[] ids =
            {
                "x01_belt_w1", "x01_belt_w2", "x01_belt_w3", "x01_belt_w4",
                "x01_belt_e1", "x01_belt_e2", "x01_belt_e3", "x01_belt_e4"
            };
            var list = new List<KitchenStation>();
            foreach (var id in ids)
            {
                var st = FindStation(id);
                if (st != null) list.Add(st);
            }
            _beltLoop = list.ToArray();

            // Glowing directional chevrons running along the two conveyor rails so flow direction is unmistakable
            var chevronMat = WinterEnvironment.SolidMat("#4EE4FF", 0.3f, 0f, "#2FD9FF", 1.8f);
            for (int lane = 0; lane < 2; lane++)
            {
                for (int i = 0; i < 4; i++)
                {
                    var arrow = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    arrow.name = $"BeltChevron_{lane}_{i}";
                    DestroyImmediate(arrow.GetComponent<Collider>());
                    arrow.transform.SetParent(transform, false);
                    arrow.transform.localScale = new Vector3(0.28f, 0.02f, 0.14f);
                    arrow.transform.localRotation = Quaternion.Euler(0f, 45f, 0f);
                    arrow.GetComponent<Renderer>().sharedMaterial = chevronMat;
                    _beltChevrons.Add((arrow.transform, lane, i * 0.25f));
                }
            }
        }

        private void SetupXmas02()
        {
            _topBridgeVisual = BuildSnowBridgeVisual("SnowBridge_Top", 1.60f, out _topBridgeWarnMat);
            _botBridgeVisual = BuildSnowBridgeVisual("SnowBridge_Bot", -1.60f, out _botBridgeWarnMat);
            _topBridgeY = 0f;
            _botBridgeY = -0.68f;
            _topBridgeVisual.localPosition = new Vector3(0f, _topBridgeY, 1.60f);
            _botBridgeVisual.localPosition = new Vector3(0f, _botBridgeY, -1.60f);
        }

        private Transform BuildSnowBridgeVisual(string name, float zPos, out Renderer warnLamp)
        {
            var pivot = new GameObject(name).transform;
            pivot.SetParent(transform, false);
            pivot.localPosition = new Vector3(0f, 0f, zPos);

            var deck = GameObject.CreatePrimitive(PrimitiveType.Cube);
            deck.name = "BridgeDeck";
            DestroyImmediate(deck.GetComponent<Collider>());
            deck.transform.SetParent(pivot, false);
            deck.transform.localPosition = new Vector3(0f, -0.06f, 0f);
            deck.transform.localScale = new Vector3(3.35f, 0.16f, 1.32f);
            deck.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.TimberPlankMat("#8E5D3B", 1.8f, 0.9f, 0.30f);

            var snowTop = GameObject.CreatePrimitive(PrimitiveType.Cube);
            snowTop.name = "BridgeSnowTop";
            DestroyImmediate(snowTop.GetComponent<Collider>());
            snowTop.transform.SetParent(pivot, false);
            snowTop.transform.localPosition = new Vector3(0f, 0.025f, 0f);
            snowTop.transform.localScale = new Vector3(3.28f, 0.03f, 1.24f);
            snowTop.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SnowMat("#E2EFFB", 2.0f, 0.9f, 0.44f);

            var beacon = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            beacon.name = "BridgeStatusLamp";
            DestroyImmediate(beacon.GetComponent<Collider>());
            beacon.transform.SetParent(pivot, false);
            beacon.transform.localPosition = new Vector3(0f, 0.16f, 0.60f);
            beacon.transform.localScale = Vector3.one * 0.22f;
            warnLamp = beacon.GetComponent<Renderer>();
            warnLamp.sharedMaterial = new Material(WinterEnvironment.SolidMat("#3AE374", 0.2f, 0f, "#3AE374", 1.6f));
            return pivot;
        }

        private void SetupXmas03()
        {
            _potTablePivot = new GameObject("MovingPotTableSled").transform;
            _potTablePivot.SetParent(transform, false);
            _potTablePivot.localPosition = new Vector3(-1.35f, 0f, 0f);
            PotTableX = -1.35f;

            // Cozy snow-trimmed timber sled deck carrying the 2 pots + prep counter
            var sled = GameObject.CreatePrimitive(PrimitiveType.Cube);
            sled.name = "PotSledBase";
            DestroyImmediate(sled.GetComponent<Collider>());
            sled.transform.SetParent(_potTablePivot, false);
            sled.transform.localPosition = new Vector3(0f, 0.04f, -0.15f);
            sled.transform.localScale = new Vector3(1.12f, 0.08f, 4.15f);
            sled.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#6E4528", 0.35f);

            foreach (string id in new[] { "x03_pot1", "x03_pot2", "x03_pot_counter" })
            {
                var st = FindStation(id);
                if (st != null)
                {
                    st.transform.position = new Vector3(-1.35f, 0f, st.Spec.position.z);
                    st.transform.SetParent(_potTablePivot, true);
                }
            }
        }

        private void SetupXmas04()
        {
            _dividerPivot = new GameObject("MovingDividerWall").transform;
            _dividerPivot.SetParent(transform, false);
            _dividerPivot.localPosition = new Vector3(1.9f, 0f, 0f);
            DividerX = 1.9f;
            DividerStopIndex = 0;

            // Festive translucent ice-block arch pillars at top & bottom ends of the divider spine
            WinterEnvironment.SpawnIceBlock(_dividerPivot, _catalog, "DividerIce_N", new Vector3(0f, 0f, 1.55f), new Vector3(0.72f, 1.05f, 0.38f));
            WinterEnvironment.SpawnIceBlock(_dividerPivot, _catalog, "DividerIce_S", new Vector3(0f, 0f, -1.55f), new Vector3(0.72f, 1.05f, 0.38f));

            foreach (string id in new[] { "x04_div_1", "x04_div_2", "x04_div_3" })
            {
                var st = FindStation(id);
                if (st != null) st.transform.SetParent(_dividerPivot, true);
            }
        }

        private void SetupXmas05()
        {
            void AddPair(string idA, string idB)
            {
                var a = FindStation(idA);
                var b = FindStation(idB);
                if (a != null && b != null)
                    _swapPairs.Add((a, b, a.transform.position, b.transform.position, a.Spec.yawDeg, b.Spec.yawDeg));
            }
            AddPair("x05_crate_fruit", "x05_top_cream");
            AddPair("x05_crate_orange", "x05_top_mallow");
            AddPair("x05_sink", "x05_trash");

            // Bridge wind-gust horizontal snow-streak particles (enabled during the 4s gust window)
            var go = new GameObject("BridgeWindGustVfx");
            go.transform.SetParent(transform, false);
            go.transform.localPosition = new Vector3(0f, 0.75f, 1.45f);
            _windGustParticles = go.AddComponent<ParticleSystem>();
            var main = _windGustParticles.main;
            main.loop = true;
            main.playOnAwake = false;
            main.startLifetime = 0.65f;
            main.startSpeed = 5.4f;
            main.startSize = new ParticleSystem.MinMaxCurve(0.08f, 0.16f);
            main.startColor = new Color(0.84f, 0.94f, 1f, 0.85f);
            var em = _windGustParticles.emission;
            em.rateOverTime = 95f;
            var sh = _windGustParticles.shape;
            sh.shapeType = ParticleSystemShapeType.Box;
            sh.scale = new Vector3(3.1f, 0.9f, 0.25f);
            go.transform.localRotation = Quaternion.Euler(0f, 180f, 0f); // blows along -Z across bridge
            var ren = go.GetComponent<ParticleSystemRenderer>();
            Shader pShader = Shader.Find("Universal Render Pipeline/Particles/Unlit") ?? Shader.Find("Particles/Standard Unlit");
            if (pShader != null)
            {
                var mat = new Material(pShader);
                mat.SetFloat("_Surface", 1f);
                mat.SetColor("_BaseColor", new Color(0.86f, 0.96f, 1f, 0.88f));
                ren.sharedMaterial = mat;
            }
            _windGustParticles.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        }

        private void SetupXmas06()
        {
            _x06Button = FindStation("x06_button");
            if (_x06Button != null)
            {
                _x06ButtonCap = FindChildRecursive(_x06Button.transform, "ButtonCap");
                _x06Button.AnyHandInteractHook = chef =>
                {
                    TriggerSwapButton();
                    return true;
                };
            }

            void AddA(string id, float reserveZ)
            {
                var st = FindStation(id);
                if (st != null) _x06SetA.Add((st, st.Spec.position, new Vector3(st.Spec.position.x, 0f, reserveZ)));
            }
            void AddB(string id, float reserveZ)
            {
                var st = FindStation(id);
                if (st != null)
                {
                    var resPos = new Vector3(st.Spec.position.x, 0f, reserveZ);
                    _x06SetB.Add((st, st.Spec.position, resPos));
                    st.transform.position = resPos; // starts parked cleanly inside snow bunker
                }
            }

            // Set A (default active): Top = Sink + Trash, Bottom = 3 ChoppingBoards
            AddA("x06_top_sink", 5.35f);
            AddA("x06_top_trash", 5.35f);
            AddA("x06_bot_board1", -5.35f);
            AddA("x06_bot_board2", -5.35f);
            AddA("x06_bot_board3", -5.35f);

            // Set B (reserve -> sits neatly enclosed inside wide snow bunkers until button press!)
            AddB("x06_top_pot1", 5.35f);
            AddB("x06_top_pot2", 5.35f);
            AddB("x06_top_pot3", 5.35f);
            AddB("x06_bot_serve", -5.35f);
            AddB("x06_bot_return", -5.35f);
        }

        public void TriggerSwapButton()
        {
            if (_x06Debounce > 0f) return;
            _x06Debounce = 0.45f;
            _x06TargetSwapped = !_x06TargetSwapped;
            ButtonPressCount++;
            _x06CapAnim = 1f;
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.85f);
            if (_x06Button != null)
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, _x06Button.transform.position + Vector3.up * 0.95f, Oc2Palette.AccentGold);
            _match?.hudView?.ShowBanner(
                _x06TargetSwapped ? Oc2Loc.T("테이블 교체: 냄비 · 배식대 활성화!") : Oc2Loc.T("테이블 교체: 도마 · 싱크대 활성화!"),
                Oc2Palette.Chef1RingCyan, 1.35f);
        }

        private void SetupXmas08()
        {
            _orangePack = CreateBackpackSlot("x08_bp_orange", "orange");
            _fruitPack = CreateBackpackSlot("x08_bp_fruit", "dried_fruit");
        }

        private BackpackSlot CreateBackpackSlot(string stationId, string ingredientId)
        {
            var st = FindStation(stationId);
            if (st == null) return null;

            var slot = new BackpackSlot { IngredientId = ingredientId, Stand = st };

            // Visual backpack resting flush on the waist-high wooden BackpackStand pedestal
            var vis = new GameObject($"StandBackpack_{ingredientId}");
            vis.transform.SetParent(st.transform, false);
            vis.transform.localPosition = new Vector3(0f, 0.78f, 0f);
            if (_catalog != null && _catalog.winterBackpackFbx != null)
            {
                var model = Instantiate(_catalog.winterBackpackFbx, vis.transform);
                foreach (var c in model.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                WinterEnvironment.EnsureUrpLitPreservingMaterials(model);
                model.transform.localPosition = Vector3.zero;
                model.transform.localScale = Vector3.one * 0.92f;
            }
            else
            {
                var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
                DestroyImmediate(box.GetComponent<Collider>());
                box.transform.SetParent(vis.transform, false);
                box.transform.localPosition = new Vector3(0f, 0.22f, 0f);
                box.transform.localScale = new Vector3(0.42f, 0.44f, 0.24f);
                box.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#B58746");
            }
            // Ingredient icon crest above stand backpack
            var factory = new KitchenModelFactory(_catalog);
            var peek = new GameObject("StandIngredientPeek");
            peek.transform.SetParent(vis.transform, false);
            peek.transform.localPosition = new Vector3(0f, 0.50f, 0f);
            var mesh = factory.SpawnIngredientMesh(ingredientId, IngredientPrepState.Whole, peek.transform);
            if (mesh != null) mesh.transform.localScale *= 0.92f;
            slot.StandVisual = vis;

            // Respawn countdown halo ring (visible during 5s respawn after pit fall)
            var ring = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            ring.name = $"BackpackRespawnRing_{ingredientId}";
            DestroyImmediate(ring.GetComponent<Collider>());
            ring.transform.SetParent(st.transform, false);
            ring.transform.localPosition = new Vector3(0f, 0.88f, 0f);
            ring.transform.localScale = new Vector3(0.55f, 0.04f, 0.55f);
            ring.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#FFD24A", 0.2f, 0f, "#FFB800", 1.8f);
            ring.SetActive(false);
            slot.RespawnRing = ring;

            st.AnyHandInteractHook = chef => HandleBackpackStandInteract(chef, slot);
            return slot;
        }

        private bool HandleBackpackStandInteract(ChefController chef, BackpackSlot slot)
        {
            if (chef == null || slot == null) return false;
            if (slot.RespawnTimer > 0f)
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.65f);
                _match?.hudView?.ShowBanner(Oc2Loc.T("백팩 복귀 중... ({0:0.0}초)", slot.RespawnTimer), Oc2Palette.StatusAmber, 0.9f);
                return true;
            }

            // Wearing THIS slot's backpack -> hang it back on the stand
            if (slot.Wearer == chef)
            {
                slot.Wearer = null;
                chef.SetWearableBackpack(null, null);
                if (slot.StandVisual != null) slot.StandVisual.SetActive(true);
                Oc2AudioDirector.Instance.PlaySfx("plate_place_01", 0.8f);
                return true;
            }

            // Stand has backpack available -> equip onto chef (returning any other worn pack to its own stand)
            if (slot.Wearer == null)
            {
                BackpackSlot other = slot == _orangePack ? _fruitPack : _orangePack;
                if (other != null && other.Wearer == chef)
                {
                    other.Wearer = null;
                    if (other.StandVisual != null) other.StandVisual.SetActive(true);
                }
                slot.Wearer = chef;
                chef.SetWearableBackpack(_catalog?.winterBackpackFbx, slot.IngredientId);
                if (slot.StandVisual != null) slot.StandVisual.SetActive(false);
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01", 0.85f);
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, chef.transform.position + Vector3.up * 0.95f, Oc2Palette.AccentGold);
                string labelKo = Oc2CourseData.IngredientLabelsKo.TryGetValue(slot.IngredientId, out var l) ? l : slot.IngredientId;
                _match?.hudView?.ShowBanner(Oc2Loc.T("{0} 백팩 착용! 작업키/파트너로 꺼내세요", labelKo), Oc2Palette.StatusEmerald, 1.5f);
                return true;
            }

            Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.6f);
            return true;
        }

        private void SetupXmas10()
        {
            if (_match?.Course == null) return;
            _x10Cannon = FindStation("x10_cannon");
            if (_x10Cannon != null)
            {
                _x10Cannon.AnyHandInteractHook = chef => TryLoadChefIntoCannon(chef);
            }
            _x10FireBtn = FindStation("x10_fire_btn");
            if (_x10FireBtn != null)
            {
                _x10FireBtnCap = FindChildRecursive(_x10FireBtn.transform, "ButtonCap");
                _x10FireBtn.AnyHandInteractHook = chef =>
                {
                    _x10FireBtnAnim = 1f;
                    if (_cannonChef != null && !_cannonInFlight)
                    {
                        FireCannonNow();
                    }
                    else
                    {
                        Oc2AudioDirector.Instance.PlaySfx("ui_click_01", 0.7f);
                    }
                    return true;
                };
            }

            // Moving Ice-Floe Platform oscillating along Z in the frozen river
            _iceFloePivot = new GameObject("MovingIceFloe").transform;
            _iceFloePivot.SetParent(transform, false);
            _iceFloeZ = 1.30f; // starts aligned with cannon target for welcoming first shot!
            _prevIceFloeZ = _iceFloeZ;
            _iceFloePivot.localPosition = new Vector3(0.15f, 0f, _iceFloeZ);

            var floeDeck = GameObject.CreatePrimitive(PrimitiveType.Cube);
            floeDeck.name = "IceFloeDeck";
            DestroyImmediate(floeDeck.GetComponent<Collider>());
            floeDeck.transform.SetParent(_iceFloePivot, false);
            floeDeck.transform.localPosition = new Vector3(0f, -0.07f, 0f);
            floeDeck.transform.localScale = new Vector3(3.55f, 0.18f, 2.75f);
            floeDeck.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SnowMat("#D2EAFC", 1.8f, 1.4f, 0.48f);

            // Cozy snow-dusted timber slats across the ice-floe center so target bullseye & chefs pop cleanly!
            var floeWoodA = WinterEnvironment.TimberPlankMat("#8C6344", 1.6f, 0.35f, 0.30f);
            var floeWoodB = WinterEnvironment.TimberPlankMat("#7A5437", 1.6f, 0.35f, 0.28f);
            for (int p = -2; p <= 2; p++)
            {
                var plank = GameObject.CreatePrimitive(PrimitiveType.Cube);
                plank.name = $"IceFloePlank_{p}";
                DestroyImmediate(plank.GetComponent<Collider>());
                plank.transform.SetParent(_iceFloePivot, false);
                plank.transform.localPosition = new Vector3(0f, 0.025f, p * 0.48f);
                plank.transform.localScale = new Vector3(3.25f, 0.02f, 0.36f);
                plank.GetComponent<Renderer>().sharedMaterial = p % 2 == 0 ? floeWoodA : floeWoodB;
            }

            var floeRim = WinterEnvironment.SpawnIceBlock(_iceFloePivot, _catalog, "IceFloeCrystalEdge",
                new Vector3(0f, -0.24f, 0f), new Vector3(3.75f, 0.24f, 2.95f));
            floeRim.transform.localPosition = new Vector3(0f, -0.22f, 0f);

            // Crisp 3-ring crimson/white/gold cannon landing bullseye reticle at (0.15, 0.055, 1.30)
            var retGo = new GameObject("CannonLandingReticle");
            retGo.transform.SetParent(transform, false);
            retGo.transform.localPosition = new Vector3(_cannonTargetPos.x, 0.055f, _cannonTargetPos.z);
            var outerRing = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(outerRing.GetComponent<Collider>());
            outerRing.transform.SetParent(retGo.transform, false);
            outerRing.transform.localScale = new Vector3(1.24f, 0.015f, 1.24f);
            outerRing.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#E01E2E", 0.2f, 0f, "#D41626", 1.2f);
            var midRing = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(midRing.GetComponent<Collider>());
            midRing.transform.SetParent(retGo.transform, false);
            midRing.transform.localPosition = new Vector3(0f, 0.008f, 0f);
            midRing.transform.localScale = new Vector3(0.82f, 0.015f, 0.82f);
            midRing.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#FAF6EE", 0.25f);
            var innerDot = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(innerDot.GetComponent<Collider>());
            innerDot.transform.SetParent(retGo.transform, false);
            innerDot.transform.localPosition = new Vector3(0f, 0.016f, 0f);
            innerDot.transform.localScale = new Vector3(0.42f, 0.015f, 0.42f);
            innerDot.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#E01E2E", 0.2f, 0f, "#FF2636", 1.4f);
            _landingReticle = retGo.transform;

            // One-way Return Portal on Right Bank angled heroically toward camera & chef so glowing cyan oval shines!
            var portalGo = WinterEnvironment.SpawnProp(transform, _catalog?.winterPortalArchFbx, "ReturnPortal_Entry",
                _portalEntryPos + new Vector3(0.10f, 0f, 0.25f), -28f, 0.96f);
            if (portalGo == null)
            {
                portalGo = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                portalGo.name = "ReturnPortal_Entry";
                DestroyImmediate(portalGo.GetComponent<Collider>());
                portalGo.transform.SetParent(transform, false);
                portalGo.transform.localPosition = _portalEntryPos + Vector3.up * 0.9f;
                portalGo.transform.localScale = new Vector3(0.95f, 0.9f, 0.25f);
                portalGo.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#2FE8FF", 0.2f, 0f, "#1AE0FF", 2.4f);
            }
            // Glowing entry swirl pad + exit arrival pad
            var entryPad = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            entryPad.name = "PortalEntryPad";
            DestroyImmediate(entryPad.GetComponent<Collider>());
            entryPad.transform.SetParent(transform, false);
            entryPad.transform.localPosition = _portalEntryPos + Vector3.up * 0.025f;
            entryPad.transform.localScale = new Vector3(1.15f, 0.02f, 1.15f);
            entryPad.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#28E6FF", 0.2f, 0f, "#1EDDFF", 2.0f);
            _portalSpin = entryPad.transform;

            var exitPad = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            exitPad.name = "PortalExitPad";
            DestroyImmediate(exitPad.GetComponent<Collider>());
            exitPad.transform.SetParent(transform, false);
            exitPad.transform.localPosition = _portalExitPos + Vector3.up * 0.025f;
            exitPad.transform.localScale = new Vector3(1.05f, 0.02f, 1.05f);
            exitPad.GetComponent<Renderer>().sharedMaterial = WinterEnvironment.SolidMat("#93F4FF", 0.3f, 0f, "#3AE5FF", 1.2f);

            // Animated Festive Toy Train circling the northern snow ridge
            var trainGo = WinterEnvironment.SpawnProp(transform, _catalog?.winterToyTrainFbx, "WinterToyTrain",
                new Vector3(-7.5f, -0.10f, _match.Course.halfZ + 3.65f), 90f, 0.95f);
            if (trainGo != null) _toyTrain = trainGo.transform;
        }

        private bool TryLoadChefIntoCannon(ChefController chef)
        {
            if (chef == null || _cannonChef != null || _cannonInFlight) return false;
            _cannonChef = chef;
            _cannonHoldTimer = 0f;
            _cannonInFlight = false;
            chef.SetCannonLocked(true);
            Vector3 muzzle = _x10Cannon != null
                ? _x10Cannon.transform.position + new Vector3(0.45f, 0.58f, 0f)
                : new Vector3(-5.35f, 0.58f, 1.30f);
            chef.transform.position = muzzle;
            chef.transform.rotation = Quaternion.Euler(0f, 90f, 0f);
            Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01", 0.85f);
            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, muzzle, Oc2Palette.AccentGold);
            _match?.hudView?.ShowBanner(Oc2Loc.T("대포 장전! 버튼 발사 또는 3초 자동 발사!"), Oc2Palette.AccentGold, 1.8f);
            return true;
        }

        public void FireCannonNow()
        {
            if (_cannonChef == null || _cannonInFlight) return;
            _cannonInFlight = true;
            _cannonFlightT = 0f;
            _cannonStartPos = _cannonChef.transform.position;
            CannonLaunchCount++;
            Oc2AudioDirector.Instance.PlaySfx("deliver_success_01", 0.95f);
            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.DeliveryBurst, _cannonStartPos, Oc2Palette.CloudPuffWhite);
            if (_match?.impulseSource != null) _match.impulseSource.GenerateImpulse(0.22f);
        }

        // ==================================================================
        // PER-FRAME STEP
        // ==================================================================

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            TickCooldowns(_portalCooldowns, dt);
            TickCooldowns(_hazardCooldowns, dt);

            switch (_stageId)
            {
                case "xmas-01": StepXmas01(dt); break;
                case "xmas-02": StepXmas02(dt, chefs); break;
                case "xmas-03": StepXmas03(dt, chefs); break;
                case "xmas-04": StepXmas04(dt, chefs); break;
                case "xmas-05": StepXmas05(dt, chefs); break;
                case "xmas-06": StepXmas06(dt); break;
                case "xmas-08": StepXmas08(dt, chefs); break;
                case "xmas-10": StepXmas10(dt, chefs); break;
            }
        }

        private static void TickCooldowns(Dictionary<ChefController, float> map, float dt)
        {
            if (map.Count == 0) return;
            var keys = new List<ChefController>(map.Keys);
            for (int i = 0; i < keys.Count; i++)
            {
                float rem = map[keys[i]] - dt;
                if (rem <= 0f) map.Remove(keys[i]);
                else map[keys[i]] = rem;
            }
        }

        private void StepXmas01(float dt)
        {
            // Animate directional chevrons along the two belt tracks
            for (int i = 0; i < _beltChevrons.Count; i++)
            {
                var c = _beltChevrons[i];
                if (c.chevron == null) continue;
                float p = (c.phase + _elapsed * 0.34f) % 1f;
                float x = c.lane == 0 ? -0.82f : 0.82f;
                float z = c.lane == 0 ? Mathf.Lerp(-2.1f, 2.1f, p) : Mathf.Lerp(2.1f, -2.1f, p);
                c.chevron.localPosition = new Vector3(x, 0.06f, z);
            }

            // Smooth visual glides (immediately cancel if a chef picked up or moved the item mid-glide!)
            for (int i = _beltGlides.Count - 1; i >= 0; i--)
            {
                var g = _beltGlides[i];
                if (g.view == null || g.dst == null || g.dst.ItemView != g.view)
                {
                    _beltGlides.RemoveAt(i);
                    continue;
                }
                g.t += dt / 0.42f;
                if (g.t >= 1f)
                {
                    g.view.transform.localPosition = Vector3.zero;
                    _beltGlides.RemoveAt(i);
                }
                else
                {
                    float e = 1f - (1f - g.t) * (1f - g.t);
                    g.view.transform.position = Vector3.Lerp(g.from, g.to, e);
                    _beltGlides[i] = g;
                }
            }

            if (_beltLoop == null || _beltLoop.Length < 2) return;
            _beltTimer += dt;
            if (_beltTimer < 1.65f) return;
            _beltTimer = 0f;

            // Snap any unfinished glides still sitting on their destination slot before advancing
            for (int i = 0; i < _beltGlides.Count; i++)
            {
                var g = _beltGlides[i];
                if (g.view != null && g.dst != null && g.dst.ItemView == g.view)
                    g.view.transform.localPosition = Vector3.zero;
            }
            _beltGlides.Clear();

            // Advance items clockwise around the 8-station loop into any open target slot
            int n = _beltLoop.Length;
            int emptyIdx = -1;
            for (int i = 0; i < n; i++)
            {
                if (_beltLoop[i].ItemView == null) { emptyIdx = i; break; }
            }
            if (emptyIdx < 0) return; // loop completely full -> pause cleanly without overwriting

            for (int step = 0; step < n - 1; step++)
            {
                int dstIdx = (emptyIdx - step + n) % n;
                int srcIdx = (dstIdx - 1 + n) % n;
                var src = _beltLoop[srcIdx];
                var dst = _beltLoop[dstIdx];
                if (src.ItemView != null && dst.ItemView == null)
                {
                    Vector3 fromPos = src.ItemView.transform.position;
                    var moved = src.TakeItemView();
                    dst.PlaceItemView(moved);
                    Vector3 toPos = moved.transform.position;
                    moved.transform.position = fromPos;
                    _beltGlides.Add((dst, moved, fromPos, toPos, 0f));
                    BeltTransferCount++;
                }
            }
        }

        private void StepXmas02(float dt, IList<ChefController> chefs)
        {
            // 36s cycle: 0..14s Top up / Bot sunk; 14..18s Bot rises while Top warns & dips; 18..32s Bot up / Top sunk; 32..36s Top rises while Bot warns & dips.
            // Both bridges overlap above water during transitions so 1 bridge is ALWAYS walkable!
            float t = _elapsed % 36f;
            float targetTop, targetBot;
            bool warnTop = false, warnBot = false;

            if (t < 13f) { targetTop = 0f; targetBot = -0.68f; }
            else if (t < 15.5f) { targetTop = 0f; targetBot = Mathf.Lerp(-0.68f, 0f, (t - 13f) / 2.5f); warnTop = true; }
            else if (t < 18f) { targetTop = Mathf.Lerp(0f, -0.68f, (t - 15.5f) / 2.5f); targetBot = 0f; warnTop = true; }
            else if (t < 31f) { targetTop = -0.68f; targetBot = 0f; }
            else if (t < 33.5f) { targetTop = Mathf.Lerp(-0.68f, 0f, (t - 31f) / 2.5f); targetBot = 0f; warnBot = true; }
            else { targetTop = 0f; targetBot = Mathf.Lerp(0f, -0.68f, (t - 33.5f) / 2.5f); warnBot = true; }

            _topBridgeY = targetTop;
            _botBridgeY = targetBot;
            float jitterTop = warnTop && _topBridgeY > -0.15f ? Mathf.Sin(_elapsed * 32f) * 0.03f : 0f;
            float jitterBot = warnBot && _botBridgeY > -0.15f ? Mathf.Sin(_elapsed * 32f) * 0.03f : 0f;
            if (_topBridgeVisual != null) _topBridgeVisual.localPosition = new Vector3(jitterTop, _topBridgeY, 1.60f);
            if (_botBridgeVisual != null) _botBridgeVisual.localPosition = new Vector3(jitterBot, _botBridgeY, -1.60f);

            UpdateBridgeLamp(_topBridgeWarnMat, TopBridgeUp, warnTop);
            UpdateBridgeLamp(_botBridgeWarnMat, BottomBridgeUp, warnBot);

            // Safe sink & rise for any chef currently standing on a bridge (NO death, NO item loss!)
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                if (Mathf.Abs(p.x) < 1.52f)
                {
                    if (p.z > 0.85f && p.z < 2.35f)
                        chef.transform.position = new Vector3(p.x, Mathf.Max(-0.42f, _topBridgeY * 0.65f), p.z);
                    else if (p.z < -0.85f && p.z > -2.35f)
                        chef.transform.position = new Vector3(p.x, Mathf.Max(-0.42f, _botBridgeY * 0.65f), p.z);
                }
                else if (Mathf.Abs(p.y) > 0.005f)
                {
                    chef.transform.position = new Vector3(p.x, 0f, p.z);
                }
            }
        }

        private static void UpdateBridgeLamp(Renderer ren, bool up, bool warn)
        {
            if (ren == null || ren.sharedMaterial == null) return;
            Color c = warn ? Oc2Palette.StatusAmber : (up ? Oc2Palette.StatusEmerald : Oc2Palette.StatusDanger);
            ren.sharedMaterial.SetColor("_BaseColor", c);
            ren.sharedMaterial.SetColor("_EmissionColor", c * 1.6f);
        }

        private void StepXmas03(float dt, IList<ChefController> chefs)
        {
            // 34s cycle: 13s at Left (-1.35), 4s glide to Right (+1.35), 13s at Right, 4s glide back to Left
            float t = _elapsed % 34f;
            float x;
            if (t < 13f) x = -1.35f;
            else if (t < 17f) x = Mathf.Lerp(-1.35f, 1.35f, SmoothStep01((t - 13f) / 4f));
            else if (t < 30f) x = 1.35f;
            else x = Mathf.Lerp(1.35f, -1.35f, SmoothStep01((t - 30f) / 4f));

            PotTableX = x;
            if (_potTablePivot != null) _potTablePivot.localPosition = new Vector3(x, 0f, 0f);

            // Check 2 Water Puddles -> icy splash, respawn, lose held item!
            foreach (var chef in chefs)
            {
                if (chef == null || _hazardCooldowns.ContainsKey(chef)) continue;
                Vector3 p = chef.transform.position;
                // Push chef gently clear of moving pot sled if overlapped
                if (Mathf.Abs(p.x - x) < 0.72f && p.z > -2.2f && p.z < 1.95f)
                {
                    float side = p.x >= x ? 1f : -1f;
                    chef.transform.position = new Vector3(x + side * 0.76f, 0f, p.z);
                    p = chef.transform.position;
                }
                for (int i = 0; i < PuddleCenters.Length; i++)
                {
                    float dist = Vector2.Distance(new Vector2(p.x, p.z), PuddleCenters[i]);
                    if (dist < PuddleRadius)
                    {
                        PuddleFallCount++;
                        TriggerWaterRespawn(chef, p.x < 0f ? new Vector3(-3.8f, 0f, 2.0f) : new Vector3(3.8f, 0f, -2.0f),
                            Oc2Loc.T("물 웅덩이에 빠졌습니다!"));
                        break;
                    }
                }
            }
        }

        private void StepXmas04(float dt, IList<ChefController> chefs)
        {
            // Right (+1.9) -> Center (0.0) -> Left (-1.9) -> Center (0.0)
            const float seg = 11f;
            float t = _elapsed % (seg * 4f);
            int idx = Mathf.FloorToInt(t / seg);
            float localT = t - idx * seg;
            float[] stops = { 1.9f, 0f, -1.9f, 0f };
            float fromX = stops[idx];
            float toX = stops[(idx + 1) % 4];
            float x = localT < seg - 2.2f ? fromX : Mathf.Lerp(fromX, toX, SmoothStep01((localT - (seg - 2.2f)) / 2.2f));
            DividerX = x;
            DividerStopIndex = idx;
            if (_dividerPivot != null) _dividerPivot.localPosition = new Vector3(x, 0f, 0f);

            // Gently nudge any chef overlapped by the sliding divider wall
            foreach (var chef in chefs)
            {
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                if (Mathf.Abs(p.x - x) < 0.72f && Mathf.Abs(p.z) < 1.75f)
                {
                    float side = p.x >= x ? 1f : -1f;
                    chef.transform.position = new Vector3(x + side * 0.76f, 0f, p.z);
                }
            }
        }

        private void StepXmas05(float dt, IList<ChefController> chefs)
        {
            _x05CycleTimer += dt;
            bool windNow = _x05CycleTimer >= (Xmas05CycleSeconds - Xmas05WindLeadSeconds);
            if (windNow != IsWindGustActive)
            {
                IsWindGustActive = windNow;
                if (windNow)
                {
                    if (_windGustParticles != null) _windGustParticles.Play();
                    if (!_x05WindWarned)
                    {
                        _x05WindWarned = true;
                        Oc2AudioDirector.Instance.PlaySfx("round_time_warning_01", 0.7f);
                        _match?.hudView?.ShowBanner(Oc2Loc.T("돌풍 경보! 다리 위에서 대시로 버티세요!"), Oc2Palette.Chef1RingCyan, 2.2f);
                    }
                }
                else
                {
                    if (_windGustParticles != null) _windGustParticles.Stop(true, ParticleSystemStopBehavior.StopEmitting);
                }
            }

            if (_x05CycleTimer >= Xmas05CycleSeconds)
            {
                _x05CycleTimer -= Xmas05CycleSeconds;
                _x05WindWarned = false;
                _x05Swapped = !_x05Swapped;
                TableSwapCount++;
                foreach (var pair in _swapPairs)
                {
                    pair.a.transform.position = _x05Swapped ? pair.posB : pair.posA;
                    pair.b.transform.position = _x05Swapped ? pair.posA : pair.posB;
                    pair.a.transform.rotation = Quaternion.Euler(0f, _x05Swapped ? pair.yawB : pair.yawA, 0f);
                    pair.b.transform.rotation = Quaternion.Euler(0f, _x05Swapped ? pair.yawA : pair.yawB, 0f);
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.StepDust, pair.a.transform.position + Vector3.up * 0.8f, Oc2Palette.CloudPuffWhite);
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.StepDust, pair.b.transform.position + Vector3.up * 0.8f, Oc2Palette.CloudPuffWhite);
                }
                Oc2AudioDirector.Instance.PlaySfx("cook_ready_01", 0.8f);
                _match?.hudView?.ShowBanner(Oc2Loc.T("좌·우 조리대가 교대되었습니다!"), Oc2Palette.AccentGold, 1.5f);
            }

            // River fall hazard if pushed off the bridge edge!
            foreach (var chef in chefs)
            {
                if (chef == null || _hazardCooldowns.ContainsKey(chef)) continue;
                Vector3 p = chef.transform.position;
                // Fall line sits just past the deck's visible edge (|z| = 0.96) and just
                // inside the bank edge (1.36), so the fall line matches what the player sees.
                if (Mathf.Abs(p.x) < 1.32f && Mathf.Abs(p.z) > 0.97f)
                {
                    TriggerWaterRespawn(chef, p.x <= 0f ? new Vector3(-3.4f, 0f, 0f) : new Vector3(3.4f, 0f, 0f),
                        Oc2Loc.T("얼음 강에 빠졌습니다!"));
                }
            }
        }

        private void StepXmas06(float dt)
        {
            if (_x06Debounce > 0f) _x06Debounce -= dt;

            if (_x06ButtonCap != null && _x06CapAnim > 0f)
            {
                _x06CapAnim = Mathf.Max(0f, _x06CapAnim - dt * 4.5f);
                float pressDepth = Mathf.Sin(_x06CapAnim * Mathf.PI) * 0.085f;
                _x06ButtonCap.localPosition = new Vector3(0f, 0.85f - pressDepth, 0f);
            }

            float target = _x06TargetSwapped ? 1f : 0f;
            if (!Mathf.Approximately(_x06SwapBlend, target))
            {
                _x06SwapBlend = Mathf.MoveTowards(_x06SwapBlend, target, dt / 0.55f);
                float e = SmoothStep01(_x06SwapBlend);
                foreach (var entry in _x06SetA)
                    entry.st.transform.position = Vector3.Lerp(entry.activePos, entry.reservePos, e);
                foreach (var entry in _x06SetB)
                    entry.st.transform.position = Vector3.Lerp(entry.reservePos, entry.activePos, e);
            }
        }

        private void StepXmas08(float dt, IList<ChefController> chefs)
        {
            StepBackpackRespawn(_orangePack, dt);
            StepBackpackRespawn(_fruitPack, dt);

            foreach (var chef in chefs)
            {
                if (chef == null || _hazardCooldowns.ContainsKey(chef)) continue;
                Vector3 p = chef.transform.position;
                // NW / NE corner pit chasm fall
                if (Mathf.Abs(p.x) > 4.66f && p.z > 0.52f)
                {
                    PitFallCount++;
                    DetachBackpackOnPitFall(chef, _orangePack);
                    DetachBackpackOnPitFall(chef, _fruitPack);
                    Vector3 safeSpawn = p.x < 0f ? new Vector3(-3.8f, 0f, -1.4f) : new Vector3(3.8f, 0f, -1.4f);
                    TriggerWaterRespawn(chef, safeSpawn, Oc2Loc.T("설산 구덩이에 빠졌습니다! (백팩 5초 후 복귀)"));
                }
            }
        }

        private void StepBackpackRespawn(BackpackSlot slot, float dt)
        {
            if (slot == null || slot.RespawnTimer <= 0f) return;
            slot.RespawnTimer -= dt;
            if (slot.RespawnRing != null)
            {
                slot.RespawnRing.SetActive(true);
                float pulse = 0.85f + 0.25f * Mathf.Sin(_elapsed * 10f);
                slot.RespawnRing.transform.localScale = new Vector3(0.55f * pulse, 0.04f, 0.55f * pulse);
            }
            if (slot.RespawnTimer <= 0f)
            {
                slot.RespawnTimer = 0f;
                if (slot.StandVisual != null) slot.StandVisual.SetActive(true);
                if (slot.RespawnRing != null) slot.RespawnRing.SetActive(false);
                Oc2AudioDirector.Instance.PlaySfx("cook_ready_01", 0.75f);
                if (slot.Stand != null)
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, slot.Stand.transform.position + Vector3.up * 1.0f, Oc2Palette.AccentGold);
            }
        }

        private void DetachBackpackOnPitFall(ChefController chef, BackpackSlot slot)
        {
            if (slot == null || slot.Wearer != chef) return;
            slot.Wearer = null;
            slot.RespawnTimer = BackpackRespawnSeconds;
            chef.SetWearableBackpack(null, null);
            if (slot.StandVisual != null) slot.StandVisual.SetActive(false);
            if (slot.RespawnRing != null) slot.RespawnRing.SetActive(true);
        }

        private void StepXmas10(float dt, IList<ChefController> chefs)
        {
            if (_match?.Course == null) return;
            // Oscillate moving ice-floe platform smoothly along Z (dwells nicely near cannon landing z=+1.30!)
            _prevIceFloeZ = _iceFloeZ;
            _iceFloeZ = Mathf.Cos(_elapsed * 0.72f) * 2.15f;
            // Shift cosine phase so at t=0 floe starts at z = +1.30 (aligned with cannon)
            _iceFloeZ = Mathf.Cos(_elapsed * 0.72f - 0.92f) * 2.15f;
            float floeDeltaZ = _iceFloeZ - _prevIceFloeZ;
            if (_iceFloePivot != null) _iceFloePivot.localPosition = new Vector3(0.15f, 0f, _iceFloeZ);

            // Pulse target reticle & rotate return portal shimmer
            if (_landingReticle != null)
            {
                float s = 1f + 0.12f * Mathf.Sin(_elapsed * 6f);
                _landingReticle.localScale = new Vector3(s, 1f, s);
            }
            if (_portalSpin != null) _portalSpin.Rotate(0f, 65f * dt, 0f, Space.Self);

            if (_x10FireBtnCap != null && _x10FireBtnAnim > 0f)
            {
                _x10FireBtnAnim = Mathf.Max(0f, _x10FireBtnAnim - dt * 4.5f);
                float d = Mathf.Sin(_x10FireBtnAnim * Mathf.PI) * 0.085f;
                _x10FireBtnCap.localPosition = new Vector3(0f, 0.85f - d, 0f);
            }

            // Animate Toy Train chugging smoothly along the northern track
            if (_toyTrain != null)
            {
                float span = _match.Course.halfX + 3.0f;
                float tx = Mathf.PingPong(_elapsed * 2.2f, span * 2f) - span;
                bool goingEast = Mathf.FloorToInt(_elapsed * 2.2f / (span * 2f)) % 2 == 0;
                _toyTrain.localPosition = new Vector3(tx, -0.10f, _match.Course.halfZ + 3.65f);
                _toyTrain.localRotation = Quaternion.Euler(0f, goingEast ? 90f : -90f, 0f);
            }

            // Chef Cannon Countdown (Solo 3.0s auto-fire) & Parabolic Flight
            if (_cannonChef != null)
            {
                if (!_cannonInFlight)
                {
                    _cannonHoldTimer += dt;
                    if (_cannonHoldTimer >= CannonAutoFireSeconds)
                    {
                        FireCannonNow();
                    }
                }
                else
                {
                    _cannonFlightT += dt / CannonFlightSeconds;
                    if (_cannonFlightT < 1f)
                    {
                        Vector3 pos = Vector3.Lerp(_cannonStartPos, _cannonTargetPos, _cannonFlightT);
                        pos.y += Mathf.Sin(_cannonFlightT * Mathf.PI) * 3.1f;
                        _cannonChef.transform.position = pos;
                    }
                    else
                    {
                        var landedChef = _cannonChef;
                        _cannonChef = null;
                        _cannonInFlight = false;
                        landedChef.SetCannonLocked(false);

                        bool hitFloe = Mathf.Abs(_iceFloeZ - _cannonTargetPos.z) <= 1.55f;
                        if (hitFloe)
                        {
                            CannonSafeLandCount++;
                            landedChef.transform.position = new Vector3(_cannonTargetPos.x, 0f, _cannonTargetPos.z);
                            Oc2AudioDirector.Instance.PlaySfx("cook_ready_01", 0.9f);
                            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.StepDust, _cannonTargetPos + Vector3.up * 0.2f, Oc2Palette.CloudPuffWhite);
                        }
                        else
                        {
                            CannonMissCount++;
                            TriggerWaterRespawn(landedChef, new Vector3(-4.0f, 0f, 0.6f), Oc2Loc.T("얼음 발판을 놓쳤어요! 물에 빠졌습니다!"));
                        }
                    }
                }
            }

            // Carry chefs standing on the moving ice floe + check one-way Return Portal
            foreach (var chef in chefs)
            {
                if (chef == null || chef == _cannonChef) continue;
                Vector3 p = chef.transform.position;

                // Carry along Z if riding the ice floe
                if (Mathf.Abs(p.x) < 1.88f)
                {
                    if (Mathf.Abs(p.z - _prevIceFloeZ) <= 1.55f)
                    {
                        chef.transform.position = new Vector3(p.x, 0f, p.z + floeDeltaZ);
                    }
                    else if (!_hazardCooldowns.ContainsKey(chef))
                    {
                        TriggerWaterRespawn(chef, p.x <= 0f ? new Vector3(-4.0f, 0f, 0.6f) : new Vector3(4.0f, 0f, 0.2f),
                            Oc2Loc.T("얼음 강에 빠졌습니다!"));
                    }
                    continue;
                }

                // One-way Return Portal on Right Bank -> Left Bank exit pad (preserves held item!)
                if (!_portalCooldowns.ContainsKey(chef) &&
                    Vector2.Distance(new Vector2(p.x, p.z), new Vector2(_portalEntryPos.x, _portalEntryPos.z)) <= 0.72f)
                {
                    PortalUseCount++;
                    _portalCooldowns[chef] = 1.25f;
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.DeliveryBurst, _portalEntryPos + Vector3.up * 0.8f, Oc2Palette.Chef1RingCyan);
                    chef.transform.position = _portalExitPos;
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.DeliveryBurst, _portalExitPos + Vector3.up * 0.8f, Oc2Palette.Chef1RingCyan);
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01", 0.9f);
                }
            }
        }

        private void TriggerWaterRespawn(ChefController chef, Vector3 safePos, string bannerMsg)
        {
            _hazardCooldowns[chef] = 1.15f;
            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.WashBubbles, chef.transform.position + Vector3.up * 0.35f, Oc2Palette.Chef1RingCyan);
            Oc2AudioDirector.Instance.PlaySfx("wash_start_01", 0.95f);
            chef.DropHeldItemIntoVoid();
            chef.transform.position = safePos;
            _match?.hudView?.ShowBanner(bannerMsg, Oc2Palette.StatusDanger, 1.35f);
        }

        // ==================================================================
        // IWinterInteractRig (xmas-08 Backpacks + xmas-05 Bridge Wind Gust)
        // ==================================================================

        public bool TryPullFromPartnerBackpack(ChefController pullingChef)
        {
            if (_stageId != "xmas-08" || pullingChef == null || pullingChef.HeldData != null) return false;
            foreach (var slot in new[] { _orangePack, _fruitPack })
            {
                if (slot?.Wearer == null || slot.Wearer == pullingChef) continue;
                float dist = Vector3.Distance(pullingChef.transform.position, slot.Wearer.transform.position);
                if (dist <= 1.55f)
                {
                    var item = KitchenItemData.CreateIngredient(slot.IngredientId, IngredientPrepState.Whole);
                    pullingChef.SpawnAndHoldExternal(item);
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, slot.Wearer.transform.position + Vector3.up * 0.85f, Oc2Palette.AccentGold);
                    return true;
                }
            }
            return false;
        }

        public bool TryExtractOwnBackpack(ChefController wearingChef)
        {
            if (_stageId != "xmas-08" || wearingChef == null || wearingChef.HeldData != null) return false;
            if (string.IsNullOrEmpty(wearingChef.EquippedBackpackIngredient)) return false;
            var item = KitchenItemData.CreateIngredient(wearingChef.EquippedBackpackIngredient, IngredientPrepState.Whole);
            wearingChef.SpawnAndHoldExternal(item);
            Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, wearingChef.transform.position + Vector3.up * 0.85f, Oc2Palette.AccentGold);
            return true;
        }

        public Vector3 GetWindVelocityAt(Vector3 position)
        {
            if (_stageId != "xmas-05" || !IsWindGustActive) return Vector3.zero;
            if (Mathf.Abs(position.x) <= 1.55f && Mathf.Abs(position.z) <= 1.05f)
            {
                return new Vector3(0f, 0f, -Xmas05WindSpeed);
            }
            return Vector3.zero;
        }

        // ==================================================================
        // IWorld5Elevation (xmas-08 2-Tier Stairs & Balconies)
        // ==================================================================

        public float HeightAt(Vector3 pos)
        {
            if (_stageId != "xmas-08") return 0f;
            if (pos.z <= -0.55f) return 0f;
            if (pos.z >= 1.35f && Mathf.Abs(pos.x) <= 4.60f) return 1.15f;
            // Stairs ramp on West (x in [-4.58, -3.28]) and East (x in [3.28, 4.58])
            if (Mathf.Abs(pos.x) >= 3.25f && Mathf.Abs(pos.x) <= 4.60f && pos.z > -0.55f && pos.z < 1.35f)
            {
                float t = Mathf.Clamp01((pos.z - (-0.55f)) / (1.35f - (-0.55f)));
                return t * 1.15f;
            }
            return pos.z >= 0.90f ? 1.15f : 0f;
        }

        // ==================================================================
        // IKitchenDynamicRig (Walkability & Position Clamping)
        // ==================================================================

        public bool IsWalkable(Vector3 p)
        {
            var c = _match?.Course;
            if (c == null) return false;
            if (Mathf.Abs(p.x) > c.halfX - 0.12f || Mathf.Abs(p.z) > c.halfZ - 0.12f) return false;

            switch (_stageId)
            {
                case "xmas-01":
                    // Split L & R by central ice axis & conveyor spine
                    return p.x <= -1.25f || p.x >= 1.25f;

                case "xmas-02":
                    if (p.x <= -1.55f || p.x >= 1.55f) return true;
                    if (p.z >= 0.95f && p.z <= 2.25f && TopBridgeUp) return true;
                    if (p.z >= -2.25f && p.z <= -0.95f && BottomBridgeUp) return true;
                    return false;

                case "xmas-05":
                    // Bank edge at |x| = 1.36 (river trimmed 3.00m -> 2.72m so a 3.1m throw
                    // from the bank edge lands with margin on the far bank - 8-2 precedent).
                    if (p.x <= -1.36f || p.x >= 1.36f) return true;
                    // Allow entering the bridge AND allow wind to push slightly past south edge into river hazard!
                    return Mathf.Abs(p.z) <= (IsWindGustActive ? 1.18f : 0.92f);

                case "xmas-08":
                    // Lower tier
                    if (p.z <= -0.50f) return true;
                    // Upper tier
                    if (p.z >= 0.95f && Mathf.Abs(p.x) <= 3.45f) return true;
                    // Twin staircases + upper stair landings
                    if (Mathf.Abs(p.x) >= 3.28f && Mathf.Abs(p.x) <= 4.62f && p.z >= -0.55f && p.z <= 2.38f) return true;
                    // Allow stepping into the NW / NE pit fall triggers so pit hazard fires reliably
                    if (Mathf.Abs(p.x) > 4.62f && p.z > 0.45f) return true;
                    return false;

                case "xmas-10":
                    if (p.x <= -1.95f || p.x >= 1.95f) return true;
                    // Moving ice-floe surface inside the river (wide enough to walk smoothly off East onto Right Bank!)
                    // The west edge meets the west bank: a 0.30m gap here left chefs unable to step onto the floe.
                    return p.x >= -1.95f && p.x <= 1.95f && Mathf.Abs(p.z - _iceFloeZ) <= 1.38f;

                default:
                    return true;
            }
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            // xmas-02: if chef is currently standing on a sinking bridge, allow them to safely wade back onto an island bank!
            if (_stageId == "xmas-02" && Mathf.Abs(prevPos.x) < 1.55f && !IsWalkable(prevPos))
            {
                if (IsWalkable(nextPos))
                {
                    if (Mathf.Abs(nextPos.x) >= 1.55f) nextPos.y = 0f;
                    return nextPos;
                }
                // Keep them inside their bridge band until they reach a bank or it rises
                float zBand = prevPos.z >= 0f ? Mathf.Clamp(nextPos.z, 1.0f, 2.2f) : Mathf.Clamp(nextPos.z, -2.2f, -1.0f);
                return new Vector3(nextPos.x, prevPos.y, zBand);
            }

            if (IsWalkable(nextPos))
            {
                if (_stageId == "xmas-08") nextPos.y = HeightAt(nextPos);
                else if (_stageId == "xmas-02" && Mathf.Abs(nextPos.x) >= 1.55f) nextPos.y = 0f;
                return nextPos;
            }
            var tryX = new Vector3(nextPos.x, prevPos.y, prevPos.z);
            if (IsWalkable(tryX))
            {
                if (_stageId == "xmas-08") tryX.y = HeightAt(tryX);
                else if (_stageId == "xmas-02" && Mathf.Abs(tryX.x) >= 1.55f) tryX.y = 0f;
                return tryX;
            }
            var tryZ = new Vector3(prevPos.x, prevPos.y, nextPos.z);
            if (IsWalkable(tryZ))
            {
                if (_stageId == "xmas-08") tryZ.y = HeightAt(tryZ);
                else if (_stageId == "xmas-02" && Mathf.Abs(tryZ.x) >= 1.55f) tryZ.y = 0f;
                return tryZ;
            }
            return prevPos;
        }

        public Transform GetSurfaceParent(Vector3 worldPos)
        {
            if (_stageId == "xmas-10" && _iceFloePivot != null && Mathf.Abs(worldPos.x) < 1.85f && Mathf.Abs(worldPos.z - _iceFloeZ) <= 1.45f)
                return _iceFloePivot;
            return transform;
        }

        private static float SmoothStep01(float x)
        {
            x = Mathf.Clamp01(x);
            return x * x * (3f - 2f * x);
        }

        private static Transform FindChildRecursive(Transform root, string name)
        {
            if (root == null) return null;
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
                if (t.name == name) return t;
            return null;
        }
    }
}
