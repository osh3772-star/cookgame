using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Overcooked
{
    /// <summary>
    /// Which hand tool a chef is actively working with. Splits the old
    /// single IsUsingTool pose so the Animator layer can pick the matching
    /// clip per held tool (extinguisher spray / water-gun spray / bellows
    /// pump) instead of one shared pose for all three.
    /// </summary>
    public enum ChefToolPose
    {
        None = 0,
        Extinguisher = 1,
        WaterGun = 2,
        Bellows = 3,
    }

    /// <summary>
    /// Playable Overcooked! 2 chef controller supporting all 10 canonical FK chefs + Classic rig,
    /// Item carrying/combining (Pot & Pan cooking), Chopping/Washing/Extinguishing, Dash burst,
    /// Story 1-4 floor conveyor belt traction, Story 1-5 gondola bridge clamping, Partner AI, and E2E hooks.
    /// </summary>
    public sealed class ChefController : MonoBehaviour
    {
        private const float OnlineInputTimeoutSeconds = 0.5f;

        public int ChefIndex { get; private set; } // 0 = P1 (Cyan Ring), 1 = P2 (Gold Ring)
        public bool IsActivePlayerControlled { get; set; }
        /// <summary>
        /// Latched the first time this chef is driven by direct player-2 keyboard
        /// input (not by the partner AI and not by P1's chef-swap control). Used
        /// by KitchenMatchDirector.CurrentPlayerCount for per-player-count star
        /// thresholds. Chef controllers are rebuilt per match, so this resets
        /// with every LoadCourse.
        /// </summary>
        public bool WasHumanDriven { get; private set; }
        public bool ExternalControl { get; private set; }
        public bool IsChopping { get; private set; }

        /// <summary>
        /// True while a hand tool is actively working: extinguisher or
        /// water-gun spray landing, bellows pumping at a barbecue. Kept
        /// separate from IsChopping so the motion layer can strike a
        /// two-handed tool pose instead of the chop cycle (and, before this
        /// existed, instead of just standing there holding the tool).
        /// </summary>
        public bool IsUsingTool { get; private set; }

        /// <summary>
        /// The specific tool behind IsUsingTool (None whenever IsUsingTool
        /// is false). Driven through SetToolPose so the two never disagree.
        /// </summary>
        public ChefToolPose ActiveToolPose { get; private set; }

        /// <summary>
        /// True while scrubbing a dirty item at a sink. Kept separate from
        /// IsChopping (which still reports sink work for the procedural FK
        /// layer) so the Animator can play the wash clip instead of the
        /// chop cycle at the sink.
        /// </summary>
        public bool IsWashing { get; private set; }
        internal ChefProceduralMotion WorkMotion => _motion;
        public bool IsDashing => _dashTimer > 0f;
        public KitchenItemView HeldView { get; private set; }
        public KitchenItemData HeldData => HeldView != null ? HeldView.Data : null;
        public KitchenStation TargetStation { get; private set; }

        /// <summary>
        /// The joystick lever this chef is currently operating, or null.
        /// Joystick control is an explicit work-key toggle (grab at the
        /// lever, work key again to let go) - never a proximity trap; see
        /// the drive block in Update.
        /// </summary>
        public KitchenStation OperatingJoystickStation => _joystickStation;
        public bool IsOperatingJoystick => _joystickStation != null;
        public bool IsCannonLocked { get; private set; }
        public bool HasSantaHat { get; private set; }
        public string EquippedBackpackIngredient { get; private set; }

        private KitchenMatchDirector _director;
        private KitchenModelFactory _factory;
        private Oc2AssetCatalog _catalog;
        private ChefProceduralMotion _motion;
        private Transform _visualPivot;
        private Transform _carryMount;
        private Transform _knifeSocket;
        private KitchenStation _boardKnifeStation;
        private KitchenStation _joystickStation;
        private GameObject _focusRing;
        private GameObject _santaHatInstance;
        private GameObject _backpackInstance;
        private GameObject _activeBackpackPrefab;

        private float _dashTimer;
        private float _dashCooldown;
        private string _footstepFamily;
        private float _chopAudioCooldown;
        private bool _extinguisherLoopActive;
        private float _sprayFxCooldown;
        private bool _washLoopActive;
        private Vector3 _velocity;
        private float _yawDeg = 180f;
        private bool _onlineRemoteInputEnabled;
        private ChefPadState _onlineRemoteInput;
        private float _onlineInputExpiresAt;

        public void Initialize(int chefIndex, Vector3 spawnPos, KitchenMatchDirector director, KitchenModelFactory factory, Oc2AssetCatalog catalog)
        {
            ChefIndex = chefIndex;
            _director = director;
            var course = director.Course;
            bool planks = course.theme is KitchenTheme.Bistro or KitchenTheme.RiverRafts
                or KitchenTheme.SkyBalloon or KitchenTheme.SkyGondola or KitchenTheme.SkyGondola22
                or KitchenTheme.SkyShuttle23 or KitchenTheme.SwampRafts or KitchenTheme.Beach
                || course.stageId is "story-5-2" or "story-7-2" or "story-6-1"
                    or "story-8-1" or "story-6-4" or "story-8-4";
            _footstepFamily = planks ? "player_step_plank" : "player_step_tile";
            _factory = factory;
            _catalog = catalog;
            transform.position = spawnPos;
            _yawDeg = 180f;
            transform.rotation = Quaternion.Euler(0f, _yawDeg, 0f);

            var col = gameObject.AddComponent<CapsuleCollider>();
            col.radius = 0.28f;
            col.height = 1.15f;
            col.center = new Vector3(0f, 0.58f, 0f);

            _motion = gameObject.AddComponent<ChefProceduralMotion>();
            _motion.stepFreq = 1.85f;
            RebuildChefVisual();
            BuildFloorFocusRing();
        }

        public void RebuildChefVisual()
        {
            if (_visualPivot != null)
            {
                if (_carryMount != null && HeldView != null)
                {
                    HeldView.transform.SetParent(transform, false);
                }
                Destroy(_visualPivot.gameObject);
                _visualPivot = null;
                _carryMount = null;
            }

            _visualPivot = new GameObject("ChefVisualPivot").transform;
            _visualPivot.SetParent(transform, false);
            _knifeSocket = null;
            _santaHatInstance = null;
            _backpackInstance = null;
            HasSantaHat = false;
            ReleaseBoardKnifeHide();

            int rosterIdx = _director?.IsOnlinePrototype == true
                ? _director.GetOnlineChefRosterIndex(ChefIndex)
                : Oc2GameSession.GetChefRosterIndex(ChefIndex);
            // Roster slot 11 is the dedicated Tripo slot: it is wired
            // explicitly to the Tripo prefab/controller below and must never
            // be claimed by the FK array or reached only via the fallback.
            bool isTripoSlot = rosterIdx == Oc2GameSession.TripoChefRosterIndex;
            bool useFkChef = !isTripoSlot && _catalog != null
                && _catalog.fkChefRosterFbxs != null
                && rosterIdx >= 0
                && rosterIdx < _catalog.fkChefRosterFbxs.Length
                && _catalog.fkChefRosterFbxs[rosterIdx] != null;
            GameObject animatedPrefab = null;
            RuntimeAnimatorController animatedController = null;
            if (_catalog != null)
            {
                if (isTripoSlot)
                {
                    animatedPrefab = _catalog.tripoChefFbx != null ? _catalog.tripoChefFbx : _catalog.chefAnimatedFbx;
                    animatedController = _catalog.tripoChefAnimatorController != null ? _catalog.tripoChefAnimatorController : _catalog.chefAnimatorController;
                }
                else
                {
                    animatedPrefab = _catalog.chefAnimatedFbx;
                    animatedController = _catalog.chefAnimatorController;
                }
            }

            Animator anim = null;
            if (useFkChef)
            {
                var inst = Instantiate(_catalog.fkChefRosterFbxs[rosterIdx], _visualPivot);
                inst.name = $"ChefFkRig_{rosterIdx}";
                foreach (var c in inst.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                EnsureUrpMaterialsPreservingColors(inst);

                // Normalize FK chef cleanly onto ground plane (y = 0) centered on FocusRing
                if (TryComputeRendererBounds(inst, out var b) && b.size.y > 0.1f)
                {
                    float scale = 1.24f / b.size.y;
                    float localMinY = _visualPivot.InverseTransformPoint(b.min).y;
                    inst.transform.localScale = Vector3.one * scale;
                    inst.transform.localPosition = new Vector3(0f, -localMinY * scale, 0f);
                }
                if (rosterIdx == 0)
                {
                    // The pin is fitted to the glasses chef's apron. The cloth follows the pelvis.
                    var hip = System.Array.Find(inst.GetComponentsInChildren<Transform>(true), bone => bone.name == "pelvis");
                    if (hip != null)
                    {
                        var towel = StageWorkshop.Spawn(StageWorkshop.Load("ServiceTowel"), _visualPivot,
                            new Vector3(-0.115f, 0.41f, 0.142f), Vector3.one * 0.82f, -30f);
                        if (towel != null) towel.transform.SetParent(hip, true);
                    }
                }
                AttachKnifeSocket(inst);
                // Intentionally leave Animator unbound on FK chefs so ChefProceduralMotion drives clean swing without skeleton squash
            }
            else if (animatedPrefab != null)
            {
                var inst = Instantiate(animatedPrefab, _visualPivot);
                inst.name = "ChefRigRoot";
                foreach (var t in inst.GetComponentsInChildren<Transform>(true))
                {
                    if (t.name.Contains("forward_arrow_gizmo")) t.gameObject.SetActive(false);
                }

                // The legacy ChefAnimated model is flat-tinted per player
                // through its ChefJacketTint renderers. The rigged Tripo
                // chef (the current chefAnimatedFbx) carries baked
                // textures instead, so tinting it would wash the model
                // out; it is normalized like an FK roster chef instead.
                bool legacyTint = false;
                foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
                {
                    if (r.name.Contains("ChefJacketTint")) { legacyTint = true; break; }
                }
                if (legacyTint)
                {
                    _visualPivot.localScale = Vector3.one * 0.96f;
                    Color coatColor = ChefIndex == 0 ? Oc2Palette.Chef1Blue : Oc2Palette.Chef2Coral;
                    Color hatWarmTint = Oc2Palette.Hex("#F4E6D6");
                    foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
                    {
                        var mpb = new MaterialPropertyBlock();
                        r.GetPropertyBlock(mpb);
                        mpb.SetColor("_BaseColor", r.name.Contains("ChefJacketTint") ? coatColor : hatWarmTint);
                        r.SetPropertyBlock(mpb);
                    }
                }
                else if (TryComputeRendererBounds(inst, out var b) && b.size.y > 0.1f)
                {
                    float scale = 1.24f / b.size.y;
                    float localMinY = _visualPivot.InverseTransformPoint(b.min).y;
                    inst.transform.localScale = Vector3.one * scale;
                    inst.transform.localPosition = new Vector3(0f, -localMinY * scale, 0f);
                }

                // The rigged chef's knife lives in its right-hand socket;
                // it is only drawn while actually chopping (toggled in
                // StepMovement), not carried around all match.
                foreach (var t in inst.GetComponentsInChildren<Transform>(true))
                {
                    if (t.name == "KnifeSocket_R") { _knifeSocket = t; break; }
                }
                if (_knifeSocket != null) _knifeSocket.gameObject.SetActive(false);

                anim = inst.GetComponentInChildren<Animator>(true);
                if (anim != null && animatedController != null)
                {
                    anim.runtimeAnimatorController = animatedController;
                    anim.applyRootMotion = false;
                }
            }

            _carryMount = new GameObject("CarryMount").transform;
            _carryMount.SetParent(_visualPivot, false);
            _carryMount.localPosition = new Vector3(0f, 0.58f, 0.44f);
            if (HeldView != null)
            {
                AttachHeldView(HeldView);
            }

            if (_director?.Course != null && WinterCourses.IsWinterTheme(_director.Course.theme))
            {
                AttachWinterSantaHat();
            }
            if (!string.IsNullOrEmpty(EquippedBackpackIngredient))
            {
                RebuildBackpackVisual();
            }

            if (_motion != null)
            {
                _motion.Bind(_visualPivot, anim);
            }
        }

        // FK roster rigs all share the FK01 bone layout (the classic chef's
        // rig was transplanted from it), so one grip calibration covers every
        // FK chef and the classic chef: the socket hangs off the right hand
        // bone with the knife's grip origin seated in the palm. Constants are
        // tuned against editor renders of the procedural chop pose.
        // The offset is expressed in world meters and divided by the hand
        // bone's lossy scale at attach time: FK bone chains carry the FBX
        // centimeter scale (~x59 world), so raw local values would explode.
        private static readonly Vector3 FkKnifeSocketWorldOffset = new Vector3(0f, 0f, 0f);
        private static readonly Vector3 FkKnifeSocketLocalEuler = new Vector3(0f, 0f, 0f);
        private const float FkKnifeSocketScale = 1f;

        /// <summary>
        /// Gives an FK roster chef the same chopping knife the Tripo chef
        /// carries in its baked KnifeSocket_R: a socket on the right hand bone
        /// holding the shared ChefKnife model, toggled by IsChopping in
        /// StepMovement exactly like the Tripo chef's socket (hidden whenever
        /// the chef is not chopping).
        /// </summary>
        private void AttachKnifeSocket(GameObject inst)
        {
            if (_catalog == null || _catalog.chefKnifeFbx == null) return;
            Transform hand = null;
            foreach (var t in inst.GetComponentsInChildren<Transform>(true))
            {
                string n = t.name.ToLowerInvariant();
                if (n == "hand_r" || n == "hand.r" || n == "r_hand" || n == "handr") { hand = t; break; }
            }
            if (hand == null) return;

            var socket = new GameObject("KnifeSocket_R");
            socket.transform.SetParent(hand, false);
            float boneScale = Mathf.Max(0.0001f, hand.lossyScale.x);
            socket.transform.localPosition = FkKnifeSocketWorldOffset / boneScale;
            socket.transform.localRotation = Quaternion.Euler(FkKnifeSocketLocalEuler);
            socket.transform.localScale = Vector3.one * (FkKnifeSocketScale / boneScale);
            var knife = Instantiate(_catalog.chefKnifeFbx, socket.transform);
            knife.name = "ChefKnife";
            foreach (var c in knife.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
            _knifeSocket = socket.transform;
            socket.SetActive(false);
        }

        /// <summary>
        /// Winter expansion (§2-3): equips every chef with a festive Santa hat
        /// anchored to hat_pivot / hat_bone / head, replacing any default chef toque
        /// so the brim hugs the crown cleanly without clipping face or eyes.
        /// </summary>
        private void AttachWinterSantaHat()
        {
            if (_visualPivot == null) return;
            Transform hatBone = null;
            Transform headBone = null;
            foreach (var t in _visualPivot.GetComponentsInChildren<Transform>(true))
            {
                string n = t.name.ToLowerInvariant();
                if (n == "hat_pivot" || n == "hat_bone") hatBone = t;
                else if (n == "head" && headBone == null) headBone = t;
            }

            // Hide default tall chef toque meshes on FK chefs so the Santa hat replaces them cleanly
            bool hidToque = false;
            foreach (var r in _visualPivot.GetComponentsInChildren<Renderer>(true))
            {
                string rn = r.name.ToLowerInvariant();
                if (rn.Contains("toque") || (rn.Contains("chefhat") && !rn.Contains("santa")))
                {
                    r.enabled = false;
                    hidToque = true;
                }
            }

            Bounds bodyBounds = default;
            bool hasBounds = false;
            foreach (var r in _visualPivot.GetComponentsInChildren<Renderer>(true))
            {
                if (!r.enabled) continue;
                if (!hasBounds) { bodyBounds = r.bounds; hasBounds = true; }
                else bodyBounds.Encapsulate(r.bounds);
            }

            Transform anchor = hatBone != null ? hatBone : (headBone != null ? headBone : _visualPivot);
            float crownY = hasBounds
                ? (hidToque ? bodyBounds.max.y - 0.068f : bodyBounds.max.y - 0.115f)
                : transform.position.y + 1.00f;
            Vector3 anchorWorldCenter = hasBounds
                ? new Vector3(bodyBounds.center.x, crownY, bodyBounds.center.z)
                : transform.position + Vector3.up * 1.04f;

            // WinterSantaHat.fbx brim diameter is ~0.56m at scale 1.0 -> target ~0.46m (~1.12x chef head width)
            float targetScale = 0.84f;
            var mount = new GameObject("WinterSantaHatMount");
            mount.transform.SetParent(anchor, true);
            mount.transform.position = anchorWorldCenter;
            mount.transform.rotation = transform.rotation;
            float parentScale = Mathf.Max(0.0001f, anchor.lossyScale.x);
            mount.transform.localScale = Vector3.one * (targetScale / parentScale);

            if (_catalog != null && _catalog.winterSantaHatFbx != null)
            {
                var hat = Instantiate(_catalog.winterSantaHatFbx, mount.transform);
                hat.name = "WinterSantaHat";
                foreach (var c in hat.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                WinterEnvironment.EnsureUrpLitPreservingMaterials(hat, _catalog);
                hat.transform.localPosition = Vector3.zero;
                hat.transform.localRotation = Quaternion.identity;
            }
            else
            {
                // Procedural fallback so tests and uncataloged runs still render a crisp Santa hat
                var brim = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                brim.name = "SantaHatBrim";
                DestroyImmediate(brim.GetComponent<Collider>());
                brim.transform.SetParent(mount.transform, false);
                brim.transform.localPosition = new Vector3(0f, 0.04f, 0f);
                brim.transform.localScale = new Vector3(0.46f, 0.055f, 0.46f);
                var cone = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                cone.name = "SantaHatCone";
                DestroyImmediate(cone.GetComponent<Collider>());
                cone.transform.SetParent(mount.transform, false);
                cone.transform.localPosition = new Vector3(0.04f, 0.19f, 0f);
                cone.transform.localRotation = Quaternion.Euler(0f, 0f, -18f);
                cone.transform.localScale = new Vector3(0.28f, 0.20f, 0.28f);
                var pom = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                pom.name = "SantaHatPom";
                DestroyImmediate(pom.GetComponent<Collider>());
                pom.transform.SetParent(mount.transform, false);
                pom.transform.localPosition = new Vector3(0.16f, 0.26f, 0f);
                pom.transform.localScale = Vector3.one * 0.12f;
                var urp = Shader.Find("Universal Render Pipeline/Lit");
                if (urp != null)
                {
                    var whiteMat = new Material(urp); whiteMat.SetColor("_BaseColor", Oc2Palette.Hex("#F6F9FC"));
                    var redMat = new Material(urp); redMat.SetColor("_BaseColor", Oc2Palette.Hex("#D91E2A"));
                    brim.GetComponent<Renderer>().sharedMaterial = whiteMat;
                    pom.GetComponent<Renderer>().sharedMaterial = whiteMat;
                    cone.GetComponent<Renderer>().sharedMaterial = redMat;
                }
            }

            _santaHatInstance = mount;
            HasSantaHat = true;
        }

        public void SetCannonLocked(bool locked)
        {
            IsCannonLocked = locked;
            if (locked)
            {
                _velocity = Vector3.zero;
                ResetWorkPoses();
                StopExtinguisherLoop(playStopCue: false);
                SetWashLoopActive(false);
            }
        }

        public void SetWearableBackpack(GameObject prefab, string ingredientId)
        {
            EquippedBackpackIngredient = ingredientId;
            _activeBackpackPrefab = prefab;
            RebuildBackpackVisual();
        }

        private void RebuildBackpackVisual()
        {
            if (_backpackInstance != null)
            {
                Destroy(_backpackInstance);
                _backpackInstance = null;
            }
            if (string.IsNullOrEmpty(EquippedBackpackIngredient) || _visualPivot == null) return;

            var mount = new GameObject($"WearableBackpack_{EquippedBackpackIngredient}");
            mount.transform.SetParent(_visualPivot, false);
            mount.transform.localPosition = new Vector3(0f, 0.42f, -0.28f);
            mount.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);

            GameObject prefab = _activeBackpackPrefab != null ? _activeBackpackPrefab : _catalog?.winterBackpackFbx;
            if (prefab != null)
            {
                var pack = Instantiate(prefab, mount.transform);
                pack.name = "BackpackModel";
                foreach (var c in pack.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                WinterEnvironment.EnsureUrpLitPreservingMaterials(pack, _catalog);
                pack.transform.localPosition = Vector3.zero;
                pack.transform.localRotation = Quaternion.identity;
                pack.transform.localScale = Vector3.one * 0.88f;
            }
            else
            {
                var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
                DestroyImmediate(box.GetComponent<Collider>());
                box.transform.SetParent(mount.transform, false);
                box.transform.localPosition = new Vector3(0f, 0.22f, 0f);
                box.transform.localScale = new Vector3(0.38f, 0.42f, 0.22f);
                var urp = Shader.Find("Universal Render Pipeline/Lit");
                if (urp != null)
                {
                    var m = new Material(urp);
                    m.SetColor("_BaseColor", Oc2Palette.Hex("#B58746"));
                    box.GetComponent<Renderer>().sharedMaterial = m;
                }
            }

            // Show the carried ingredient peeking cleanly above the pack flap for instant readability
            if (_factory != null)
            {
                var badge = new GameObject("BackpackIngredientPeek");
                badge.transform.SetParent(mount.transform, false);
                badge.transform.localPosition = new Vector3(0f, 0.46f, 0f);
                var mesh = _factory.SpawnIngredientMesh(EquippedBackpackIngredient, IngredientPrepState.Whole, badge.transform);
                if (mesh != null) mesh.transform.localScale *= 0.82f;
            }

            _backpackInstance = mount;
        }

        public void SpawnAndHoldExternal(KitchenItemData data)
        {
            if (data == null || HeldData != null) return;
            SpawnAndHold(data);
            _motion?.TriggerClip("Pickup");
            Oc2AudioDirector.Instance.PlayItemPickup(data);
        }

        /// <summary>
        /// While this chef is actually chopping at a chopping board, the
        /// board's own resting knife is hidden (the chef is holding it); it
        /// comes back the moment the chop ends or the target changes.
        /// Washing at a sink never hides a board knife.
        /// </summary>
        private void SyncBoardKnifeHide()
        {
            KitchenStation want = IsChopping && !IsWashing && TargetStation != null
                && TargetStation.Spec != null && TargetStation.Spec.kind == StationKind.ChoppingBoard
                ? TargetStation : null;
            if (ReferenceEquals(want, _boardKnifeStation)) return;
            ReleaseBoardKnifeHide();
            _boardKnifeStation = want;
            if (_boardKnifeStation != null) _boardKnifeStation.AcquireBoardKnifeHide();
        }

        private void ReleaseBoardKnifeHide()
        {
            if (_boardKnifeStation == null) return;
            _boardKnifeStation.ReleaseBoardKnifeHide();
            _boardKnifeStation = null;
        }

        private void ReleaseBoardKnifeHideSilent()
        {
            if (_boardKnifeStation == null) return;
            _boardKnifeStation.ReleaseBoardKnifeHideSilent();
            _boardKnifeStation = null;
        }

        private void EnsureUrpMaterialsPreservingColors(GameObject root)
        {
            Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
            if (urpLit == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null)
                    {
                        mats[i] = _catalog != null && _catalog.crispPlateMat != null ? _catalog.crispPlateMat : m;
                        changed = true;
                    }
                    else if (m.shader != null && !m.shader.name.Contains("Universal Render Pipeline"))
                    {
                        Color prev = m.HasProperty("_Color") ? m.GetColor("_Color") : Oc2Palette.HudParchment;
                        var instMat = new Material(urpLit) { name = m.name + "_URP" };
                        instMat.SetColor("_BaseColor", prev);
                        instMat.SetFloat("_Smoothness", 0.35f);
                        mats[i] = instMat;
                        changed = true;
                    }
                }
                if (changed) r.sharedMaterials = mats;
            }
        }

        private static bool TryComputeRendererBounds(GameObject root, out Bounds bounds)
        {
            bounds = default;
            bool has = false;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                if (!has) { bounds = r.bounds; has = true; }
                else bounds.Encapsulate(r.bounds);
            }
            return has;
        }

        private void LateUpdate()
        {
            if (_focusRing != null && _motion != null)
                _focusRing.transform.localPosition = Vector3.up * 0.025f + _motion.WorkStanceOffset;
        }

        private void BuildFloorFocusRing()
        {
            _focusRing = StageWorkshop.Spawn(StageWorkshop.Load("ChefFocusRing"), transform,
                Vector3.zero, Vector3.one);
            if (_focusRing == null)
            {
                _focusRing = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(_focusRing.GetComponent<Collider>());
                _focusRing.transform.SetParent(transform, false);
            }
            _focusRing.name = "FocusRing";
            _focusRing.transform.localPosition = new Vector3(0f, 0.025f, 0f);
            _focusRing.transform.localScale = new Vector3(0.76f, 0.018f, 0.76f);
            var ren = _focusRing.GetComponent<Renderer>();
            if (_catalog != null)
            {
                ren.sharedMaterial = ChefIndex == 0 ? _catalog.ringChef1Mat : _catalog.ringChef2Mat;
            }
        }

        public void SetFocusedVisual(bool active)
        {
            IsActivePlayerControlled = active;
            if (_focusRing != null)
            {
                _focusRing.transform.localScale = active
                    ? new Vector3(0.84f, 0.022f, 0.84f)
                    : new Vector3(0.56f, 0.015f, 0.56f);
            }
        }

        public void SetExternalControl(bool enabled) => ExternalControl = enabled;

        public void SetOnlineRemoteInputEnabled(bool enabled)
        {
            _onlineRemoteInputEnabled = enabled;
            _onlineRemoteInput = default;
            _onlineInputExpiresAt = 0f;
        }

        public void PushOnlineRemoteInput(ChefPadState state)
        {
            if (!_onlineRemoteInputEnabled || _director == null || _director.State != KitchenMatchState.Playing) return;
            if (!float.IsFinite(state.move.x) || !float.IsFinite(state.move.y)) return;

            _onlineRemoteInput.move = Vector2.ClampMagnitude(state.move, 1f);
            _onlineRemoteInput.workHeld = state.workHeld;
            _onlineRemoteInput.dashPressed |= state.dashPressed;
            _onlineRemoteInput.interactPressed |= state.interactPressed;
            _onlineRemoteInput.workPressed |= state.workPressed;
            _onlineInputExpiresAt = Time.unscaledTime + OnlineInputTimeoutSeconds;
        }

        private ChefPadState ConsumeOnlineRemoteInput()
        {
            if (!_onlineRemoteInputEnabled || Time.unscaledTime >= _onlineInputExpiresAt)
            {
                _onlineRemoteInput = default;
                return default;
            }

            ChefPadState state = _onlineRemoteInput;
            _onlineRemoteInput.dashPressed = false;
            _onlineRemoteInput.interactPressed = false;
            _onlineRemoteInput.workPressed = false;
            return state;
        }

        public void ApplyOnlinePose(Vector3 position, float yaw)
        {
            if (!ExternalControl) return;

            float dt = Time.unscaledDeltaTime;
            Vector3 velocity = (position - transform.position) / Mathf.Max(dt, 0.001f);
            transform.SetPositionAndRotation(position, Quaternion.Euler(0f, yaw, 0f));
            _motion?.UpdateMotion(Mathf.Clamp01(velocity.magnitude / 4.5f), velocity, HeldData != null, false, false, dt);
            UpdateTargetStation();
        }

        public void ApplyOnlineHeldItem(KitchenItemData data)
        {
            if (!ExternalControl) return;

            bool hadItem = HeldView != null;
            if (hadItem)
            {
                HeldView.gameObject.SetActive(false);
                Destroy(HeldView.gameObject);
                HeldView = null;
            }
            if (data != null) SpawnAndHold(data);
            if (hadItem != (data != null)) _motion?.TriggerClip(hadItem ? "Putdown" : "Pickup");
        }

        public void StepMoveToward(Vector3 targetPos, float dt)
        {
            Vector3 diff = targetPos - transform.position;
            diff.y = 0f;
            Vector2 move = diff.magnitude > 0.08f ? new Vector2(diff.x, diff.z).normalized : Vector2.zero;
            StepMovement(move, false, dt);
            UpdateTargetStation();
        }

        public void StepConveyorTick(float dt) => StepMovement(Vector2.zero, false, dt);

        public void TriggerInteract() => HandleInteractOrPlace();
        public void TriggerWork(float dt = 0.25f) => HandleChopOrUse(dt, true);

        private void Update()
        {
            if (_director == null || ExternalControl) return;
            if (_director.State != KitchenMatchState.Playing)
            {
                // Paused or round over: no tool/wash loop may keep hissing.
                IsUsingTool = false;
                ActiveToolPose = ChefToolPose.None;
                IsWashing = false;
                StopExtinguisherLoop(playStopCue: false);
                SetWashLoopActive(false);
                return;
            }

            float dt = Time.deltaTime;
            if (IsCannonLocked)
            {
                _joystickStation = null;
                _motion?.UpdateMotion(0f, Vector3.zero, HeldData != null, false, false, dt);
                return;
            }
            if (_dashTimer > 0f) _dashTimer -= dt;
            if (_dashCooldown > 0f) _dashCooldown -= dt;

            bool online = _director.IsOnlinePrototype;
            // Keyboard routing (2026-12-01 re-diagnosis): the scheme follows
            // the PLAYER, not the chef. The focused chef always reads the
            // primary scheme (Oc2GameSession.PrimaryKeyboardScheme, default
            // WASD); the partner chef can only be woken by the secondary
            // scheme or pad slot 1. Before this, the sets were welded to the
            // chef index (chef 0 = arrows, chef 1 = WASD), so a WASD solo
            // player's own keys drove chef 1 through the human branch while
            // they held them — and the moment they let go at a board, chef 1
            // fell into the partner-AI branch and chopped on its own, while
            // the designated active chef (chef 0, arrows-only) could never
            // be reached by the AI at all.
            var primaryScheme = Oc2GameSession.PrimaryKeyboardScheme;
            var secondaryScheme = Oc2GameSession.SecondaryKeyboardScheme;
            bool usePartnerKeys = !online && ChefIndex == 1 && !IsActivePlayerControlled && HasPartnerInput(secondaryScheme);
            if (online || IsActivePlayerControlled || usePartnerKeys)
            {
                if (usePartnerKeys) WasHumanDriven = true;
                ChefPadState input;
                if (online)
                {
                    input = ChefIndex == 0 ? _director.ReadOnlineHostInput() : ConsumeOnlineRemoteInput();
                }
                else
                {
                    input = ReadChefInput(usePartnerKeys ? secondaryScheme : primaryScheme, usePartnerKeys ? 1 : 0);
                }
                Vector2 move = input.move;

                if (input.dashPressed && _dashCooldown <= 0f)
                {
                    _dashTimer = 0.16f;
                    _dashCooldown = 0.45f;
                    Oc2AudioDirector.Instance.PlaySfxVariant("player_dash", 0.75f);
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.StepDust, transform.position + Vector3.up * 0.08f, Oc2Palette.CloudPuffWhite);
                }

                // Joystick levers (user report 2026-12-01, release
                // v2026.12.01-b430a48): control is an explicit work-key
                // toggle, never a proximity trap. The previous code routed
                // movement input to the rig whenever the chef merely stood
                // at a lever with a direction held, and forced the chef to
                // face the lever, so TargetStation never changed and the
                // chef could never walk away - a softlock with no exit key.
                // Now the work key grabs the lever, movement drives the
                // linked platform while grabbed, and the work key again
                // lets go and restores movement at once. The toggle rides
                // the regular work edge (input.workPressed), so the 1P/2P
                // keyboard schemes, pad slots and the online input merge
                // (host + remote) all share the same gesture.
                var joystickRig = _director.ActiveRig as IJoystickRig;
                bool joystickTargeted = joystickRig != null && TargetStation != null
                    && TargetStation.Spec != null && TargetStation.Spec.kind == StationKind.Joystick;
                if (_joystickStation != null && (joystickRig == null || TargetStation != _joystickStation))
                {
                    // The grabbed lever left target range (or the rig
                    // changed): drop the grip instead of driving blind.
                    _joystickStation = null;
                }
                bool workConsumedByJoystick = false;
                if (_joystickStation != null && input.workPressed)
                {
                    _joystickStation = null;
                    workConsumedByJoystick = true;
                }
                else if (_joystickStation == null && joystickTargeted && input.workPressed)
                {
                    _joystickStation = TargetStation;
                    workConsumedByJoystick = true;
                }

                if (_joystickStation != null)
                {
                    joystickRig.DriveJoystick(this, _joystickStation, move, dt);
                    // Visual only: tilt the lever model/fallback with the
                    // drive input (JoystickLeverAnimator, B5 follow-up).
                    _joystickStation.GetComponent<JoystickLeverAnimator>()?.SetDrive(move);
                    Vector3 toStation = _joystickStation.transform.position - transform.position;
                    if (toStation.sqrMagnitude > 0.001f)
                    {
                        _yawDeg = Mathf.Atan2(toStation.x, toStation.z) * Mathf.Rad2Deg;
                        transform.rotation = Quaternion.Euler(0f, _yawDeg, 0f);
                    }
                    _velocity = Vector3.zero;
                    _motion?.UpdateMotion(0f, Vector3.zero, HeldData != null, false, false, dt);
                }
                else
                {
                    StepMovement(move, _dashTimer > 0f, dt);
                }
                UpdateTargetStation();

                if (input.interactPressed) HandleInteractOrPlace();
                if (workConsumedByJoystick)
                {
                    ResetWorkPoses();
                    StopExtinguisherLoop(playStopCue: true);
                    SetWashLoopActive(false);
                }
                else if (input.workPressed || input.workHeld) HandleChopOrUse(dt, input.workPressed);
                else
                {
                    ResetWorkPoses();
                    StopExtinguisherLoop(playStopCue: true);
                    SetWashLoopActive(false);
                }
            }
            else if (Oc2GameSession.PartnerAiEnabled)
            {
                _joystickStation = null;
                StepGentlePartnerAi(dt);
            }
            else
            {
                _joystickStation = null;
                ResetWorkPoses();
                StopExtinguisherLoop(playStopCue: true);
                SetWashLoopActive(false);
                StepMovement(Vector2.zero, false, dt);
                UpdateTargetStation();
            }
        }

        private void StepMovement(Vector2 move, bool dash, float dt)
        {
            float baseSpeed = 4.5f;
            float speed = dash ? 9.2f : (move.magnitude * baseSpeed);
            Vector3 desiredVel = move.sqrMagnitude > 0.01f
                ? new Vector3(move.x, 0f, move.y).normalized * speed
                : Vector3.zero;

            _velocity = Vector3.Lerp(_velocity, desiredVel, 1f - Mathf.Exp(-18f * dt));

            if (move.sqrMagnitude > 0.01f)
            {
                float targetYaw = Mathf.Atan2(move.x, move.y) * Mathf.Rad2Deg;
                _yawDeg = Mathf.MoveTowardsAngle(_yawDeg, targetYaw, 840f * dt);
                transform.rotation = Quaternion.Euler(0f, _yawDeg, 0f);
            }

            Vector2 belt = Oc2CourseData.EvaluateBeltVelocityAt(_director.Course, transform.position.x, transform.position.z);
            Vector3 wind = _director.ActiveRig is IWinterInteractRig winterRig
                ? winterRig.GetWindVelocityAt(transform.position)
                : Vector3.zero;
            Vector3 previous = transform.position;
            Vector3 drift = new Vector3(belt.x, 0f, belt.y) + wind;
            Vector3 next = ResolveRoomAndStationCollisions(previous, previous + (_velocity + drift) * dt);
            transform.position = next;

            if (_motion != null)
            {
                // A blocked chef or a passenger carried by a belt does not make walking sounds.
                Vector3 travel = next - previous;
                Vector3 direction = _velocity.normalized;
                float stride = Mathf.Clamp(Vector3.Dot(travel - drift * dt, direction), 0f, travel.magnitude);
                float stepSpeed = Mathf.Min(_velocity.magnitude, stride / Mathf.Max(.0001f, dt));
                int previousFoot = _motion.SupportFoot;
                _motion.UpdateMotion(Mathf.Min(stepSpeed / baseSpeed, 1.5f), direction * stepSpeed,
                    HeldData != null, IsChopping, dash, dt, IsUsingTool, ActiveToolPose, IsWashing);
                if (IsActivePlayerControlled && stepSpeed > .45f && _motion.SupportFoot != previousFoot)
                    Oc2AudioDirector.Instance.PlaySfxVariant(_footstepFamily, dash ? .42f : .35f, .065f);
            }

            bool showKnife = IsChopping && !IsWashing;
            if (_knifeSocket != null && _knifeSocket.gameObject.activeSelf != showKnife)
                _knifeSocket.gameObject.SetActive(showKnife);

            SyncBoardKnifeHide();
        }

        private Vector3 ResolveRoomAndStationCollisions(Vector3 prev, Vector3 next)
        {
            var c = _director.Course;
            const float radius = 0.28f;
            float minX = -c.halfX + radius;
            float maxX = c.halfX - radius;
            float minZ = -c.halfZ + radius;
            float maxZ = c.halfZ - radius;
            float halfCell = c.gridStep * 0.44f;

            Vector3 p = new Vector3(Mathf.Clamp(next.x, minX, maxX), 0f, Mathf.Clamp(next.z, minZ, maxZ));

            if (_director.ActiveRig != null)
            {
                p = _director.ActiveRig.ClampPosition(prev, p, radius);
            }

            var stations = _director.Stations;
            for (int i = 0; i < stations.Count; i++)
            {
                Vector3 sp = stations[i].transform.position;
                if (!_director.SameWorkLevel(p, sp)) continue;
                if (Mathf.Abs(sp.x) > c.halfX + 0.25f || Mathf.Abs(sp.z) > c.halfZ + 0.25f) continue;
                p = PushOutOfBox(prev, p, sp.x, sp.z, halfCell, radius);
            }

            if (c.planterPositions != null)
            {
                for (int i = 0; i < c.planterPositions.Length; i++)
                {
                    Vector3 pp = c.planterPositions[i];
                    p = PushOutOfBox(prev, p, pp.x, pp.z, 0.24f, radius);
                }
            }

            // Story 1-4 ring interior colliders keep chefs outside the hollow brazier courtyards
            if (c.theme == KitchenTheme.ConveyorBistro)
            {
                p = PushOutOfBox(prev, p, -1.70f, 0f, 0.66f, radius);
                p = PushOutOfBox(prev, p, 1.70f, 0f, 0.66f, radius);
            }

            p.x = Mathf.Clamp(p.x, minX, maxX);
            p.z = Mathf.Clamp(p.z, minZ, maxZ);
            if (_director.ActiveRig is KevinKitchenRig kevinRig)
                return kevinRig.ClampPosition(prev, p, radius);
            if ((c.theme is KitchenTheme.World5 or KitchenTheme.World6 or KitchenTheme.WinterMarket or KitchenTheme.WinterWonderland) &&
                _director.ActiveRig != null && !_director.ActiveRig.IsWalkable(p))
                return _director.ActiveRig.ClampPosition(prev, p, radius);
            if (_director.ActiveRig is IWorld5Elevation elev)
                p.y = elev.HeightAt(p);
            return p;
        }

        private static Vector3 PushOutOfBox(Vector3 prev, Vector3 p, float bx, float bz, float halfExtent, float radius)
        {
            float cx = Mathf.Clamp(p.x, bx - halfExtent, bx + halfExtent);
            float cz = Mathf.Clamp(p.z, bz - halfExtent, bz + halfExtent);
            float dx = p.x - cx;
            float dz = p.z - cz;
            float distSq = dx * dx + dz * dz;
            if (distSq < radius * radius)
            {
                float dist = Mathf.Sqrt(Mathf.Max(1e-6f, distSq));
                if (distSq < 1e-5f)
                {
                    dx = prev.x - bx;
                    dz = prev.z - bz;
                    dist = Mathf.Sqrt(Mathf.Max(1e-6f, dx * dx + dz * dz));
                }
                float push = radius - dist;
                p.x += (dx / dist) * push;
                p.z += (dz / dist) * push;
            }
            return p;
        }

        private void UpdateTargetStation()
        {
            Vector3 probe = transform.position + transform.forward * 0.42f;
            KitchenStation best = null;
            float bestScore = float.MaxValue;
            var stations = _director.Stations;

            for (int i = 0; i < stations.Count; i++)
            {
                var st = stations[i];
                if (!_director.SameWorkLevel(transform.position, st.transform.position)) continue;
                if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanReachStation(transform.position, st)) continue;
                if (Mathf.Abs(st.transform.position.x) > _director.Course.halfX + 0.25f ||
                    Mathf.Abs(st.transform.position.z) > _director.Course.halfZ + 0.25f) continue;
                float d = Vector2.Distance(new Vector2(st.transform.position.x, st.transform.position.z), new Vector2(probe.x, probe.z));
                float bodyDist = Vector2.Distance(new Vector2(st.transform.position.x, st.transform.position.z), new Vector2(transform.position.x, transform.position.z));
                if (d <= 0.92f && bodyDist <= 1.25f && d < bestScore)
                {
                    bestScore = d;
                    best = st;
                }
            }

            if (TargetStation != best)
            {
                if (TargetStation != null && IsActivePlayerControlled) TargetStation.SetHighlighted(false);
                TargetStation = best;
                if (TargetStation != null && IsActivePlayerControlled) TargetStation.SetHighlighted(true);
            }
            else if (TargetStation != null && IsActivePlayerControlled)
            {
                TargetStation.SetHighlighted(true);
            }
        }

        private void HandleInteractOrPlace()
        {
            if (TargetStation == null)
            {
                if (HeldData == null)
                {
                    if (_director?.ActiveRig is IWinterInteractRig winterRig && winterRig.TryPullFromPartnerBackpack(this))
                        return;
                    TryPickupNearestFloorItem();
                }
                return;
            }
            var st = TargetStation;
            var spec = st.Spec;
            if (st.AnyHandInteractHook != null && st.AnyHandInteractHook(this))
            {
                _motion?.TriggerClip("Pickup");
                return;
            }
            if (st.IsHazardFire || (spec.kind == StationKind.PizzaOven && (st.IsOnFire || (st.Item != null && HeldData != null))))
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.6f);
                return;
            }

            // 1. Hands Empty -> Pick up or Pull from Crate (or Floor Item fallback)
            if (HeldData == null)
            {
                // Rig-hooked stations (the 6-3 belt direction button) consume
                // an empty-handed interaction while they hold nothing.
                if (st.Item == null && st.InteractHook != null)
                {
                    st.InteractHook(this);
                    _motion?.TriggerClip("Pickup");
                    return;
                }

                // Finished mixer dough is taken out of the bowl by hand; the bowl stays on the station.
                if (st.Item != null && st.Item.HasMixedDough)
                {
                    var dough = KitchenItemData.CreateIngredient(st.Item.ingredientId, IngredientPrepState.Mixed);
                    st.Item.ingredientId = null;
                    st.Item.prepState = IngredientPrepState.Whole;
                    st.Item.progress01 = 0f;
                    st.ItemView.Rebuild();
                    SpawnAndHold(dough, st.ExchangePosition);
                    _motion?.TriggerClip("Pickup");
                    Oc2AudioDirector.Instance.PlayItemPickup(dough);
                    return;
                }

                if (st.Item != null)
                {
                    var picked = st.TakeItemView();
                    AttachHeldView(picked);
                    _motion?.TriggerClip("Pickup");
                    Oc2AudioDirector.Instance.PlayItemPickup(picked.Data);
                    return;
                }

                if (TryPickupNearestFloorItem()) return;

                if (_director?.ActiveRig is IWinterInteractRig winterEmptyRig && winterEmptyRig.TryPullFromPartnerBackpack(this))
                    return;

                if ((spec.kind == StationKind.Crate || spec.kind == StationKind.ToppingStation) && !string.IsNullOrEmpty(spec.crateIngredient))
                {
                    var fresh = KitchenItemData.CreateIngredient(spec.crateIngredient, Oc2RecipeEngine.DefaultCrateState(spec.crateIngredient));
                    SpawnAndHold(fresh, st.ExchangePosition);
                    _motion?.TriggerClip("Pickup");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_take_source_01");
                    st.PlayExchangeFeedback();
                    return;
                }
                // The skewer stand hands out empty skewers like a crate (step 6).
                if (spec.kind == StationKind.SkewerStand)
                {
                    var skewer = KitchenItemData.CreateSkewer();
                    SpawnAndHold(skewer, st.ExchangePosition);
                    _motion?.TriggerClip("Pickup");
                    Oc2AudioDirector.Instance.PlayItemPickup(skewer);
                    return;
                }
                return;
            }

            // 2. Hands Full -> Serving Pass
            if (spec.kind == StationKind.ServingPass)
            {
                // Beach vessels (step 6): a filled cup or a cooked skewer
                // serves directly, routed apart from the plate cycle.
                if (BeachProcessRules.IsServableVessel(HeldData) && _director.IsServingStationReady(st))
                {
                    _director.DeliverVessel(HeldData, st.transform.position);
                    st.PlayExchangeFeedback();
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    _motion?.TriggerClip("Putdown");
                    return;
                }
                if (HeldData.HasFoodOnPlate && !Oc2RecipeEngine.HasUnservableOvenBase(HeldData) &&
                    _director.IsServingStationReady(st))
                {
                    _director.DeliverPlate(HeldData.platedTokens, st.transform.position);
                    st.PlayExchangeFeedback();
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    _motion?.TriggerClip("Putdown");
                    return;
                }
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.7f);
                return;
            }

            // 2b. Hands Full (Hot Chocolate Cup) -> ToppingStation (instant topping application!)
            if (spec.kind == StationKind.ToppingStation && !string.IsNullOrEmpty(spec.crateIngredient) &&
                WinterProcessRules.TryAddToppingToCup(_director.Course, HeldData, spec.crateIngredient))
            {
                HeldView.Rebuild();
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, st.transform.position + Vector3.up * 0.95f, Oc2Palette.CloudPuffWhite);
                StartCoroutine(Oc2Ease.PopTransform(HeldView.transform, Vector3.one, 1.22f, 0.16f));
                return;
            }

            // 3. Hands Full -> Trash Bin
            if (spec.kind == StationKind.TrashBin)
            {
                if (HeldData.kind == HeldItemKind.Ingredient)
                {
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                if (HeldData.kind == HeldItemKind.Plate && HeldData.platedTokens.Count > 0)
                {
                    HeldData.platedTokens.Clear();
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                if (HeldData.IsCookware && (!string.IsNullOrEmpty(HeldData.ingredientId) || HeldData.contentTokens.Count > 0))
                {
                    HeldData.contentTokens.Clear();
                    HeldData.ingredientId = null;
                    HeldData.prepState = IngredientPrepState.Whole;
                    HeldData.progress01 = 0f;
                    HeldData.isBurning = false;
                    HeldView.Rebuild();
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                if (HeldData.kind == HeldItemKind.MixingBowl && (HeldData.contentTokens.Count > 0 || !string.IsNullOrEmpty(HeldData.ingredientId)))
                {
                    HeldData.contentTokens.Clear();
                    HeldData.ingredientId = null;
                    HeldData.prepState = IngredientPrepState.Whole;
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                // Beach vessels (step 6): a cup or skewer is emptied, not
                // thrown away; the blender jug can be emptied the same way.
                if ((HeldData.kind == HeldItemKind.Cup || HeldData.kind == HeldItemKind.Skewer) && HeldData.platedTokens.Count > 0)
                {
                    HeldData.platedTokens.Clear();
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                if (HeldData.kind == HeldItemKind.BlenderJug && (HeldData.contentTokens.Count > 0 || HeldData.HasBlendedDrink))
                {
                    HeldData.contentTokens.Clear();
                    HeldData.ingredientId = null;
                    HeldData.prepState = IngredientPrepState.Whole;
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.PlayExchangeFeedback();
                    Oc2AudioDirector.Instance.PlaySfxVariant("trash_food");
                    return;
                }
                return;
            }

            // 4. Hands Full -> Station Empty
            if (st.Item == null)
            {
                // Convenience: holding a MixingBowl with finished oven batter -> pour directly into an empty PizzaOven!
                if (spec.kind == StationKind.PizzaOven && HeldData.HasMixedDough &&
                    Oc2RecipeEngine.IsOvenBatter(HeldData.ingredientId, HeldData.prepState))
                {
                    var batter = KitchenItemData.CreateIngredient(HeldData.ingredientId, IngredientPrepState.Mixed);
                    HeldData.ingredientId = null;
                    HeldData.prepState = IngredientPrepState.Whole;
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.SetItemData(batter);
                    _motion?.TriggerClip("Putdown");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                    return;
                }

                // Station acceptance matrix (case-10 audit, 2026-11-29): an
                // empty station only accepts the items that belong on it.
                // This branch used to place ANY held item on ANY empty
                // station, so cookware and hand tools could be parked on a
                // chopping board. Counters are the generic surface; the
                // oven keeps its batter/bakeable-plate rule and the sink
                // its dirty-vessel rule (both predate this matrix).
                // Cake batter loads into the oven as a loose ingredient,
                // not on a plate; every other oven load must be a
                // bakeable plate.
                bool ovenBatterLoad = HeldData.kind == HeldItemKind.Ingredient
                    && Oc2RecipeEngine.IsOvenBatter(HeldData.ingredientId, HeldData.prepState);
                bool placeOk;
                switch (spec.kind)
                {
                    case StationKind.Counter:
                        placeOk = true;
                        break;
                    case StationKind.ChoppingBoard:
                        placeOk = HeldData.kind == HeldItemKind.Ingredient;
                        break;
                    case StationKind.StovePot:
                    case StationKind.StovePan:
                        placeOk = HeldData.kind == HeldItemKind.Pot || HeldData.kind == HeldItemKind.Pan;
                        break;
                    case StationKind.Fryer:
                        placeOk = HeldData.kind == HeldItemKind.FryBasket;
                        break;
                    case StationKind.Mixer:
                        placeOk = HeldData.kind == HeldItemKind.MixingBowl;
                        break;
                    case StationKind.Steamer:
                        placeOk = HeldData.kind == HeldItemKind.SteamerBasket;
                        break;
                    case StationKind.Blender:
                        placeOk = HeldData.kind == HeldItemKind.BlenderJug;
                        break;
                    case StationKind.Barbecue:
                        placeOk = HeldData.kind == HeldItemKind.Skewer;
                        break;
                    case StationKind.PizzaOven:
                        placeOk = ovenBatterLoad || _director.RecipeEngine.CanBakePlate(HeldData);
                        break;
                    case StationKind.Sink:
                        placeOk = (HeldData.kind == HeldItemKind.Plate || HeldData.kind == HeldItemKind.Cup) && HeldData.isDirty;
                        break;
                    default:
                        // Crate, ServingPass, PlateReturn, TrashBin,
                        // Joystick, SkewerStand: no placement.
                        placeOk = false;
                        break;
                }
                if (!placeOk)
                {
                    Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.6f);
                    return;
                }
                var drop = HeldView;
                HeldView = null;
                st.PlaceItemView(drop);
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlayItemPlacement(drop.Data);
                return;
            }

            // 5a: Holding ingredient -> place onto clean plate on counter
            if (HeldData.kind == HeldItemKind.Ingredient && st.Item.kind == HeldItemKind.Plate)
            {
                if (_director.RecipeEngine.TryAddIngredientToPlate(st.Item, HeldData))
                {
                    st.ItemView.Rebuild();
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    _motion?.TriggerClip("Putdown");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                    StartCoroutine(Oc2Ease.PopTransform(st.ItemView.transform, Vector3.one, 1.22f, 0.16f));
                    return;
                }
            }

            // 5-blender (step 6): Holding chopped fruit -> load the blender jug.
            if (HeldData.kind == HeldItemKind.Ingredient && st.Item.kind == HeldItemKind.BlenderJug)
            {
                if (BeachProcessRules.TryAddToBlenderJug(_director.Course, st.Item, HeldData))
                {
                    st.ItemView.Rebuild();
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    _motion?.TriggerClip("Putdown");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_insert_wet_01");
                    return;
                }
            }

            // 5-skewer-a (step 6): Holding a chopped ingredient -> thread it
            // onto the skewer resting on the station.
            if (HeldData.kind == HeldItemKind.Ingredient && st.Item.kind == HeldItemKind.Skewer)
            {
                if (BeachProcessRules.TryAddToSkewer(_director.Course, st.Item, HeldData))
                {
                    st.ItemView.Rebuild();
                    Destroy(HeldView.gameObject);
                    HeldView = null;
                    _motion?.TriggerClip("Putdown");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                    return;
                }
            }

            // 5-skewer-b (step 6): Holding the skewer -> thread the chopped
            // ingredient resting on the station.
            if (HeldData.kind == HeldItemKind.Skewer && st.Item.kind == HeldItemKind.Ingredient)
            {
                if (BeachProcessRules.TryAddToSkewer(_director.Course, HeldData, st.Item))
                {
                    Destroy(st.TakeItemView().gameObject);
                    HeldView.Rebuild();
                    _motion?.TriggerClip("Putdown");
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                    return;
                }
            }

            // 5-cup (step 6): Holding an empty cup at a blender whose jug
            // holds a finished drink -> fill the cup; the jug resets.
            if (HeldData.kind == HeldItemKind.Cup && HeldData.IsEmptyCup
                && st.Item != null && st.Item.kind == HeldItemKind.BlenderJug && st.Item.HasBlendedDrink)
            {
                HeldData.platedTokens.Add(st.Item.ingredientId + BeachProcessRules.DrinkTokenSuffix);
                st.Item.ingredientId = null;
                st.Item.prepState = IngredientPrepState.Whole;
                st.Item.progress01 = 0f;
                st.Item.contentTokens.Clear();
                st.ItemView.Rebuild();
                HeldView.Rebuild();
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                return;
            }

            // 5-winter-a: Holding milk or chopped chocolate -> load Hot Chocolate Pot!
            if (HeldData.kind == HeldItemKind.Ingredient && st.Item.kind == HeldItemKind.Pot &&
                WinterProcessRules.TryAddToHotChocolatePot(st.Item, HeldData, out bool readyToBoil))
            {
                if (readyToBoil) st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_insert_wet_01");
                StartCoroutine(Oc2Ease.PopTransform(st.ItemView.transform, Vector3.one, 1.18f, 0.16f));
                return;
            }

            // 5-winter-b: Holding empty Cup at cooked Hot Chocolate Pot -> pour into Cup!
            if (WinterProcessRules.TryPourHotChocolateToCup(st.Item, HeldData))
            {
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                HeldView.Rebuild();
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                StartCoroutine(Oc2Ease.PopTransform(HeldView.transform, Vector3.one, 1.20f, 0.16f));
                return;
            }

            // 5-winter-c: Holding cooked Hot Chocolate Pot at empty Cup on station -> pour into Cup!
            if (WinterProcessRules.TryPourHotChocolateToCup(HeldData, st.Item))
            {
                HeldView.Rebuild();
                st.ItemView.Rebuild();
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                StartCoroutine(Oc2Ease.PopTransform(st.ItemView.transform, Vector3.one, 1.20f, 0.16f));
                return;
            }

            // 5-winter-d: Holding whipped_cream or marshmallow at Hot Chocolate Cup on station -> apply topping!
            if (HeldData.kind == HeldItemKind.Ingredient && st.Item.kind == HeldItemKind.Cup &&
                WinterProcessRules.TryAddToppingToCup(_director.Course, st.Item, HeldData.ingredientId))
            {
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                StartCoroutine(Oc2Ease.PopTransform(st.ItemView.transform, Vector3.one, 1.22f, 0.16f));
                return;
            }

            // 5-winter-e: Holding Hot Chocolate Cup at topping sitting on counter -> scoop topping onto Cup!
            if (HeldData.kind == HeldItemKind.Cup && st.Item.kind == HeldItemKind.Ingredient &&
                WinterProcessRules.TryAddToppingToCup(_director.Course, HeldData, st.Item.ingredientId))
            {
                Destroy(st.TakeItemView().gameObject);
                HeldView.Rebuild();
                _motion?.TriggerClip("Putdown");
                Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                StartCoroutine(Oc2Ease.PopTransform(HeldView.transform, Vector3.one, 1.22f, 0.16f));
                return;
            }

            // 5b: Holding clean plate -> scoop prepared ingredient or cooked contents from Pot/Pan!
            if (HeldData.kind == HeldItemKind.Plate && !HeldData.isDirty)
            {
                if (st.Item.kind == HeldItemKind.Ingredient)
                {
                    if (_director.RecipeEngine.TryAddIngredientToPlate(HeldData, st.Item))
                    {
                        Destroy(st.TakeItemView().gameObject);
                        HeldView.Rebuild();
                        Oc2AudioDirector.Instance.PlaySfx("ingredient_combine_01");
                        return;
                    }
                }
                else if (st.Item.IsCookware && Oc2RecipeEngine.IsPlatableCookedState(st.Item.prepState) && !string.IsNullOrEmpty(st.Item.ingredientId))
                {
                    var cooked = KitchenItemData.CreateIngredient(st.Item.ingredientId, st.Item.prepState);
                    if (_director.RecipeEngine.TryAddIngredientToPlate(HeldData, cooked))
                    {
                        st.Item.ingredientId = null;
                        st.Item.prepState = IngredientPrepState.Whole;
                        st.Item.progress01 = 0f;
                        st.ResetCookAlerts();
                        st.ItemView.Rebuild();
                        HeldView.Rebuild();
                        Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                        return;
                    }
                }
            }

            // 5c: Holding boilable raw ingredient -> put into empty Pot!
            if (HeldData.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.NeedsPotCooking(HeldData.ingredientId, HeldData.prepState) &&
                st.Item.IsEmptyPot)
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = IngredientPrepState.Whole;
                st.Item.progress01 = 0.05f;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                Oc2AudioDirector.Instance.PlayIngredientInsert(st.Item.ingredientId);
                return;
            }

            // 5c-pan: Holding chopped pan-cookable ingredient -> put into empty Pan!
            if (HeldData.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.NeedsPanCooking(HeldData.ingredientId, HeldData.prepState) &&
                st.Item.IsEmptyPan)
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = IngredientPrepState.Chopped;
                st.Item.progress01 = 0.05f;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return;
            }

            // 5c-pan-batter: Holding mixed pancake batter -> pour into empty Pan!
            // (Honey / carrot cake batter is refused here — FOOD-014 — because
            // IsPanBatter only accepts the plain and chocolate batters.)
            if (HeldData.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.IsPanBatter(HeldData.ingredientId, HeldData.prepState) &&
                st.Item.IsEmptyPan)
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = IngredientPrepState.Mixed;
                st.Item.progress01 = 0.05f;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return;
            }

            // 5c-fryer: Holding chopped fryable ingredient -> put into empty FryBasket!
            if (HeldData.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.NeedsFryerCooking(HeldData.ingredientId, HeldData.prepState) &&
                st.Item.IsEmptyFryBasket)
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = IngredientPrepState.Chopped;
                st.Item.progress01 = 0.05f;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                Oc2AudioDirector.Instance.PlaySfx("cook_sizzle_contact_01");
                return;
            }

            // 5e-mixer: Holding flour or chopped filling -> add into Mixing Bowl!
            if (HeldData.kind == HeldItemKind.Ingredient &&
                st.Item.kind == HeldItemKind.MixingBowl &&
                _director.RecipeEngine != null &&
                Oc2RecipeEngine.TryAddToMixingBowl(st.Item, HeldData))
            {
                Oc2AudioDirector.Instance.PlayIngredientInsert(HeldData.ingredientId);
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                _motion?.TriggerClip("Putdown");
                StartCoroutine(Oc2Ease.PopTransform(st.ItemView.transform, Vector3.one, 1.22f, 0.16f));
                return;
            }

            // 5f-steamer: Holding steamable ingredient (chopped fish or mixed dumpling dough) -> load Steamer Basket!
            if (HeldData.kind == HeldItemKind.Ingredient &&
                Oc2RecipeEngine.NeedsSteaming(HeldData.ingredientId, HeldData.prepState) &&
                st.Item.IsEmptySteamerBasket)
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = HeldData.prepState;
                st.Item.progress01 = st.InitialSteamProgress;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                Destroy(HeldView.gameObject);
                HeldView = null;
                Oc2AudioDirector.Instance.PlayIngredientInsert(st.Item.ingredientId);
                return;
            }

            // 5g: Holding Mixing Bowl with finished dough -> tip the dough into an empty Steamer Basket!
            // (Batter is also "mixed" but never steams — NeedsSteaming keeps it out.)
            if (HeldData.HasMixedDough && st.Item.IsEmptySteamerBasket
                && Oc2RecipeEngine.NeedsSteaming(HeldData.ingredientId, HeldData.prepState))
            {
                st.Item.ingredientId = HeldData.ingredientId;
                st.Item.prepState = IngredientPrepState.Mixed;
                st.Item.progress01 = st.InitialSteamProgress;
                st.ResetCookAlerts();
                st.ItemView.Rebuild();
                HeldData.ingredientId = null;
                HeldData.prepState = IngredientPrepState.Whole;
                HeldData.progress01 = 0f;
                HeldView.Rebuild();
                Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                return;
            }

            // 5d: Holding Pot or Pan with cooked food -> pour onto clean Plate on counter!
            if (HeldData.IsCookware && Oc2RecipeEngine.IsPlatableCookedState(HeldData.prepState) && !string.IsNullOrEmpty(HeldData.ingredientId) && st.Item.kind == HeldItemKind.Plate)
            {
                var cooked = KitchenItemData.CreateIngredient(HeldData.ingredientId, HeldData.prepState);
                if (_director.RecipeEngine.TryAddIngredientToPlate(st.Item, cooked))
                {
                    HeldData.ingredientId = null;
                    HeldData.prepState = IngredientPrepState.Whole;
                    HeldData.progress01 = 0f;
                    HeldView.Rebuild();
                    st.ItemView.Rebuild();
                    Oc2AudioDirector.Instance.PlaySfx("ingredient_transfer_01");
                    return;
                }
            }

            Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.55f);
        }

        private string WashLoopId => $"chef{ChefIndex}:wash";

        /// <summary>
        /// Sink water loop (wash_water_loop_01): runs only while a wash step
        /// is actually progressing at the sink. The clip shipped unused; the
        /// scrub one-shots alone made washing sound like dry rubbing.
        /// </summary>
        private void SetWashLoopActive(bool on)
        {
            if (on == _washLoopActive) return;
            _washLoopActive = on;
            var audio = Oc2AudioDirector.Instance;
            if (on)
            {
                audio.PlaySfx("wash_start_01", 0.65f);
                audio.PlayLoop(WashLoopId, "wash_water_loop_01", 0.5f);
            }
            else
            {
                audio.StopLoop(WashLoopId);
                audio.PlaySfx("wash_stop_01", 0.65f);
            }
        }

        private void OnDestroy()
        {
            ReleaseBoardKnifeHideSilent();
            if (_washLoopActive && Oc2AudioDirector.HasInstance)
            {
                _washLoopActive = false;
                Oc2AudioDirector.Instance.StopLoop(WashLoopId);
            }
            if (_extinguisherLoopActive && Oc2AudioDirector.HasInstance)
            {
                _extinguisherLoopActive = false;
                Oc2AudioDirector.Instance.StopLoop(ExtinguisherLoopId);
            }
        }

        /// <summary>
        /// Chop timbre by ingredient: juicy produce and seafood use the wet
        /// family, soft goods the soft family, everything else keeps the
        /// original crisp family. The soft/wet clip sets shipped unused.
        /// </summary>
        private static string ChopSoundFamily(string ingredientId)
        {
            switch (ingredientId)
            {
                case "tomato": case "cucumber": case "strawberry": case "pineapple":
                case "watermelon": case "orange": case "fish": case "shrimp":
                    return "chop_wet";
                case "cheese": case "mushroom": case "banana": case "chocolate":
                case "honey": case "pepperoni": case "dried_fruit":
                    return "chop_soft";
                default:
                    return "chop_crisp";
            }
        }

        /// <summary>
        /// Visible stream for a held spray tool, re-emitted on a short
        /// cadence while the spray lands. Foam white for the extinguisher,
        /// ring cyan for the water gun (same tint as its wash bubbles).
        /// </summary>
        private void EmitToolSprayJet(float dt, bool water)
        {
            _sprayFxCooldown -= dt;
            if (_sprayFxCooldown > 0f) return;
            _sprayFxCooldown = 0.05f;
            var vfx = Oc2VfxDirector.Instance;
            if (vfx == null) return;
            Vector3 origin = transform.position + Vector3.up * 0.66f + transform.forward * 0.45f;
            vfx.SpawnSprayJet(origin, transform.forward,
                water ? Oc2Palette.Chef1RingCyan : Oc2Palette.CloudPuffWhite);
        }

        private string ExtinguisherLoopId => $"chef{ChefIndex}:extinguisher";

        private void StopExtinguisherLoop(bool playStopCue)
        {
            if (!_extinguisherLoopActive) return;
            _extinguisherLoopActive = false;
            Oc2AudioDirector.Instance.StopLoop(ExtinguisherLoopId);
            if (playStopCue) Oc2AudioDirector.Instance.PlaySfx("extinguisher_stop_01", 0.6f);
        }

        private const float WaterGunWashSeconds = 1.0f;
        private const float WaterGunRangeMeters = 3.4f;
        private const float WaterGunConeMinDot = 0.3f;

        /// <summary>
        /// The nearest dirty plate or cup within water-gun range in the
        /// facing cone (step 6) - the gun washes dishes where they sit,
        /// including the return station's stack top.
        /// </summary>
        private KitchenStation FindWaterGunTarget()
        {
            if (_director == null) return null;
            KitchenStation best = null;
            float bestDist = WaterGunRangeMeters;
            foreach (var st in _director.Stations)
            {
                var item = st.Item;
                if (item == null || !item.isDirty) continue;
                if (item.kind != HeldItemKind.Plate && item.kind != HeldItemKind.Cup) continue;
                Vector3 to = st.transform.position - transform.position;
                to.y = 0f;
                float dist = to.magnitude;
                if (dist > WaterGunRangeMeters || dist < 0.01f) continue;
                if (Vector3.Dot(transform.forward, to / dist) < WaterGunConeMinDot) continue;
                if (dist < bestDist)
                {
                    bestDist = dist;
                    best = st;
                }
            }
            return best;
        }

        private void SetToolPose(ChefToolPose pose)
        {
            ActiveToolPose = pose;
            IsUsingTool = pose != ChefToolPose.None;
        }

        private void ResetWorkPoses()
        {
            IsChopping = false;
            IsUsingTool = false;
            ActiveToolPose = ChefToolPose.None;
            IsWashing = false;
        }

        private void HandleChopOrUse(float dt, bool justPressed)
        {
            // Tool branches below re-raise this while their spray/pump is
            // actually landing; every other path leaves the chef unposed.
            IsUsingTool = false;
            ActiveToolPose = ChefToolPose.None;
            IsWashing = false;

            // The sink water loop belongs to the StepWork wash path at the
            // bottom of this method; every other branch (tools, held items,
            // no target) leaves it off.
            if (HeldData != null || TargetStation == null) SetWashLoopActive(false);

            // Bellows (step 6): pumping at the BBQ feeds its heat model.
            if (HeldData != null && HeldData.kind == HeldItemKind.Bellows)
            {
                IsChopping = false;
                if (TargetStation != null && TargetStation.Spec.kind == StationKind.Barbecue)
                {
                    var bbq = TargetStation.GetComponent<BeachBarbecueStation>();
                    if (bbq != null)
                    {
                        // Pump feedback (whoosh + dust + flame flare) lives
                        // on the BBQ station itself, at the AddHeat point.
                        bbq.AddHeat(BeachBarbecueStation.BellowsPumpPerSecond * dt);
                        SetToolPose(ChefToolPose.Bellows);
                    }
                }
                return;
            }

            // Water gun (step 6): spraying washes a dirty plate or cup in
            // place, at range, in the facing cone - no sink trip needed.
            if (HeldData != null && HeldData.kind == HeldItemKind.WaterGun)
            {
                IsChopping = false;
                bool spraying = false;
                var target = FindWaterGunTarget();
                if (target != null)
                {
                    spraying = true;
                    var item = target.Item;
                    item.progress01 += dt / WaterGunWashSeconds;
                    if (item.progress01 >= 1f)
                    {
                        item.progress01 = 0f;
                        item.isDirty = false;
                        target.ItemView.Rebuild();
                        Oc2AudioDirector.Instance.PlaySfx("wash_complete_01");
                        Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.WashBubbles, target.transform.position + Vector3.up * 0.9f);
                    }
                    else if (justPressed)
                    {
                        Oc2AudioDirector.Instance.PlaySfxVariant("wash_scrub", 0.6f);
                    }
                }
                // The same cone of water also douses environment floor
                // fires (beach-10). The wash search and the fire field
                // each pick their own nearest target inside the cone and
                // progress independently, so one spray works both and a
                // dirty dish in the cone never shields a burning zone -
                // unlike the extinguisher's single-point cascade, the
                // gun's spray covers the whole cone at once.
                bool coneHit = _director != null && _director.ActiveRig is IFloorFireRig gunFires
                    && gunFires.TryExtinguishInCone(transform.position, transform.forward,
                        WaterGunRangeMeters, WaterGunConeMinDot, dt);
                if (coneHit)
                {
                    spraying = true;
                    if (target == null && justPressed)
                    {
                        Oc2AudioDirector.Instance.PlaySfxVariant("wash_scrub", 0.6f);
                    }
                }
                if (spraying)
                {
                    SetToolPose(ChefToolPose.WaterGun);
                    EmitToolSprayJet(dt, water: true);
                }
                return;
            }

            if (HeldData != null && HeldData.kind == HeldItemKind.FireExtinguisher)
            {
                IsChopping = false;
                if (TargetStation != null && TargetStation.IsOnFire)
                {
                    TargetStation.ExtinguishStep(dt);
                    SetToolPose(ChefToolPose.Extinguisher);
                    EmitToolSprayJet(dt, water: false);
                    if (justPressed) Oc2AudioDirector.Instance.PlaySfx("extinguisher_start_01", 0.7f);
                    if (!_extinguisherLoopActive)
                    {
                        _extinguisherLoopActive = true;
                        Oc2AudioDirector.Instance.PlayLoop(ExtinguisherLoopId, "extinguisher_loop_01", 0.7f);
                    }
                }
                else if (_director != null && _director.ActiveRig is IHazardExtinguishRig hazardRig
                    && hazardRig.TryExtinguishHazard(transform.position, transform.forward, dt))
                {
                    SetToolPose(ChefToolPose.Extinguisher);
                    EmitToolSprayJet(dt, water: false);
                    if (justPressed) Oc2AudioDirector.Instance.PlaySfx("extinguisher_start_01", 0.7f);
                    if (!_extinguisherLoopActive)
                    {
                        _extinguisherLoopActive = true;
                        Oc2AudioDirector.Instance.PlayLoop(ExtinguisherLoopId, "extinguisher_loop_01", 0.7f);
                    }
                }
                else if (_director.ActiveRig is IFloorFireRig floorFires &&
                         floorFires.TryExtinguishNear(transform.position + transform.forward * 0.85f, dt))
                {
                    // Environment floor fires (5-2 / 7-2) are sprayed the same
                    // way; the spray point is where the chef is aiming.
                    SetToolPose(ChefToolPose.Extinguisher);
                    EmitToolSprayJet(dt, water: false);
                    if (justPressed) Oc2AudioDirector.Instance.PlaySfx("extinguisher_start_01", 0.7f);
                    if (!_extinguisherLoopActive)
                    {
                        _extinguisherLoopActive = true;
                        Oc2AudioDirector.Instance.PlayLoop(ExtinguisherLoopId, "extinguisher_loop_01", 0.7f);
                    }
                }
                else
                {
                    StopExtinguisherLoop(playStopCue: true);
                }
                return;
            }

            if (HeldData != null)
            {
                IsChopping = false;
                if (justPressed && HeldData.kind == HeldItemKind.Ingredient && HeldData.prepState != IngredientPrepState.Burnt)
                {
                    TriggerThrow();
                }
                return;
            }

            if (TargetStation == null)
            {
                IsChopping = false;
                if (justPressed && _director?.ActiveRig is IWinterInteractRig winterSelfRig)
                {
                    winterSelfRig.TryExtractOwnBackpack(this);
                }
                return;
            }

            bool didWork = TargetStation.StepWork(dt, true);
            if (!didWork && justPressed && _director?.ActiveRig is IWinterInteractRig winterFallbackRig)
            {
                if (winterFallbackRig.TryExtractOwnBackpack(this))
                {
                    IsChopping = false;
                    return;
                }
            }
            IsChopping = didWork;
            IsWashing = didWork && TargetStation.Spec.kind == StationKind.Sink;
            SetWashLoopActive(didWork && TargetStation.Spec.kind == StationKind.Sink);
            if (didWork)
            {
                _chopAudioCooldown -= dt;
                if (_chopAudioCooldown <= 0f)
                {
                    _chopAudioCooldown = 0.28f;
                    if (TargetStation.Spec.kind == StationKind.Sink)
                    {
                        Oc2AudioDirector.Instance.PlaySfxVariant("wash_scrub", 0.7f);
                    }
                    else
                    {
                        Oc2AudioDirector.Instance.PlaySfxVariant(ChopSoundFamily(TargetStation.Item != null ? TargetStation.Item.ingredientId : null), 0.75f);
                        Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.ChopSlice, TargetStation.transform.position + Vector3.up * 0.9f, Oc2Palette.AccentGold);
                    }
                }
            }
        }

        private void StepGentlePartnerAi(float dt)
        {
            // Partner assist: the partner walks to a nearby board or sink
            // that needs work and works it. This branch is only reached by
            // a chef no human is driving. The 2026-12-01 re-diagnosis
            // (player-build repro with input logging) found the real cause
            // of the "auto-chop / dead partner" reports: the keyboard sets
            // were welded to the chef index, so the solo player's WASD keys
            // drove THIS chef through the human branch while held, and the
            // moment they were released at a board this AI took over the
            // player's own chef and chopped unasked — while the designated
            // active chef, the one this AI should have been assisting as,
            // sat in the human branch forever. The routing fix (scheme
            // follows the player; partner wakes only on the secondary set
            // or pad slot 1) is in Update above; this AI itself was never
            // the defect. Human chefs still chop ONLY while their own work
            // input is held.
            if (TargetStation != null && HeldData == null &&
                TargetStation.Spec.kind == StationKind.ChoppingBoard &&
                TargetStation.Item != null && Oc2RecipeEngine.CanChop(TargetStation.Item.ingredientId, TargetStation.Item.prepState))
            {
                HandleChopOrUse(dt, false);
                return;
            }
            if (TargetStation != null && HeldData == null &&
                TargetStation.Spec.kind == StationKind.Sink &&
                TargetStation.Item != null && (TargetStation.Item.kind == HeldItemKind.Plate || TargetStation.Item.kind == HeldItemKind.Cup) && TargetStation.Item.isDirty)
            {
                HandleChopOrUse(dt, false);
                return;
            }

            IsChopping = false;
            SetWashLoopActive(false);

            // Pick the NEAREST station that needs work (same gates as
            // before). The old loop took the first match in list order and
            // rejected anything past a 4.2 m radius — the 2026-12-01
            // evening re-diagnosis (real-graphics repro, scan logged per
            // second) showed both parts breaking the assist in real
            // layouts: in story-1-1 the left boards' work spots sit 4.55 m
            // from the partner spawn, so the partner never even started,
            // and for the right boards (2.96 m) it walked a straight line
            // into the centre-island counter row and wedged there forever
            // (17+ s at speed 0 with work pending) because the steering
            // had no way around furniture. The radius cap is gone; the
            // walk itself now routes around blockers (StepPartnerToward).
            KitchenStation bestStation = null;
            Vector3 bestSpot = Vector3.zero;
            float bestDistSq = float.MaxValue;
            var stations = _director.Stations;
            for (int i = 0; i < stations.Count; i++)
            {
                var st = stations[i];
                if (Mathf.Abs(st.transform.position.x) > _director.Course.halfX + 0.25f) continue;
                if (!_director.SameWorkLevel(transform.position, st.transform.position)) continue;
                if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanReachStation(transform.position, st)) continue;
                bool needsWork =
                    (st.Spec.kind == StationKind.ChoppingBoard && st.Item != null && Oc2RecipeEngine.CanChop(st.Item.ingredientId, st.Item.prepState)) ||
                    (st.Spec.kind == StationKind.Sink && st.Item != null && (st.Item.kind == HeldItemKind.Plate || st.Item.kind == HeldItemKind.Cup) && st.Item.isDirty);
                if (!needsWork) continue;

                Vector3 workSpot = st.transform.position + st.transform.forward * 0.72f;
                if (_director.ActiveRig != null && !_director.ActiveRig.IsWalkable(workSpot)) continue;
                Vector3 to = workSpot - transform.position;
                to.y = 0f;
                float distSq = to.sqrMagnitude;
                if (distSq < bestDistSq)
                {
                    bestDistSq = distSq;
                    bestStation = st;
                    bestSpot = workSpot;
                }
            }

            if (bestStation == null)
            {
                _aiPathStation = null;
                _aiHasPath = false;
                StepMovement(Vector2.zero, false, dt);
                UpdateTargetStation();
                return;
            }

            Vector3 toBest = bestSpot - transform.position;
            toBest.y = 0f;
            if (toBest.magnitude > 0.25f)
            {
                StepPartnerToward(bestStation, bestSpot, dt);
                UpdateTargetStation();
            }
            else
            {
                _aiPathStation = null;
                _aiHasPath = false;
                Vector3 face = bestStation.transform.position - transform.position;
                _yawDeg = Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg;
                transform.rotation = Quaternion.Euler(0f, _yawDeg, 0f);
                UpdateTargetStation();
                StepMovement(Vector2.zero, false, dt);
            }
        }

        // ------------------------------------------------------------------
        // Partner-assist navigation. The partner steers straight at the
        // work spot while the line is clear; when furniture blocks the
        // line it follows a grid A* path whose walkability test mirrors
        // ResolveRoomAndStationCollisions (station boxes + chef radius,
        // room bounds, planters, the 1-4 ring boxes, rig walkability), so
        // the route it plans is the route the collision step will allow.
        // ------------------------------------------------------------------

        private readonly List<Vector3> _aiPath = new List<Vector3>();
        private KitchenStation _aiPathStation;
        private Vector3 _aiPathGoal;
        private int _aiPathIndex;
        private bool _aiHasPath;
        private Vector3 _aiLastPos;
        private float _aiStuckSeconds;
        private float _aiRepathBlockedUntil;

        private void StepPartnerToward(KitchenStation station, Vector3 goal, float dt)
        {
            Vector3 pos = transform.position;

            // Stuck detection: commanded to move but barely displaced.
            float moved = Vector2.Distance(new Vector2(pos.x, pos.z), new Vector2(_aiLastPos.x, _aiLastPos.z));
            if (dt > 0f && moved / dt < 0.12f) _aiStuckSeconds += dt;
            else _aiStuckSeconds = 0f;
            _aiLastPos = pos;

            bool lineClear = AiLineClear(pos, goal);
            bool pathStale = !_aiHasPath || _aiPathStation != station || _aiPathIndex >= _aiPath.Count
                || (goal - _aiPathGoal).sqrMagnitude > 0.09f || _aiStuckSeconds > 0.8f;
            if (!lineClear && pathStale && Time.time >= _aiRepathBlockedUntil)
            {
                if (BuildAiPath(pos, goal))
                {
                    _aiPathStation = station;
                    _aiPathGoal = goal;
                    _aiPathIndex = 0;
                    _aiHasPath = true;
                    _aiStuckSeconds = 0f;
                }
                else
                {
                    // No route exists (fully boxed work spot): fall back to
                    // direct steering and don't re-plan every frame.
                    _aiHasPath = false;
                    _aiRepathBlockedUntil = Time.time + 1f;
                }
            }
            if (lineClear)
            {
                _aiHasPath = false;
                _aiPathStation = station;
                _aiPathGoal = goal;
            }

            Vector3 aim = goal;
            if (_aiHasPath && _aiPathIndex < _aiPath.Count)
            {
                aim = _aiPath[_aiPathIndex];
                Vector3 toWp = aim - pos;
                toWp.y = 0f;
                if (toWp.magnitude < 0.30f && _aiPathIndex < _aiPath.Count - 1)
                {
                    _aiPathIndex++;
                    aim = _aiPath[_aiPathIndex];
                }
            }

            Vector3 to = aim - pos;
            to.y = 0f;
            if (to.magnitude > 0.05f)
                StepMovement(new Vector2(to.x, to.z).normalized * 0.72f, false, dt);
            else
                StepMovement(Vector2.zero, false, dt);
        }

        private bool AiLineClear(Vector3 from, Vector3 to)
        {
            Vector2 a = new Vector2(from.x, from.z);
            Vector2 b = new Vector2(to.x, to.z);
            float dist = Vector2.Distance(a, b);
            int steps = Mathf.Max(1, Mathf.CeilToInt(dist / 0.12f));
            for (int i = 1; i < steps; i++)
            {
                Vector2 p = Vector2.Lerp(a, b, i / (float)steps);
                if (AiPointBlocked(new Vector3(p.x, 0f, p.y))) return false;
            }
            return true;
        }

        // Mirrors the blocking half of ResolveRoomAndStationCollisions:
        // true when a chef centre at p would be pushed out / clamped.
        private bool AiPointBlocked(Vector3 p)
        {
            var c = _director.Course;
            const float radius = 0.28f;
            if (p.x < -c.halfX + radius || p.x > c.halfX - radius ||
                p.z < -c.halfZ + radius || p.z > c.halfZ - radius) return true;
            float halfCell = c.gridStep * 0.44f;
            var stations = _director.Stations;
            for (int i = 0; i < stations.Count; i++)
            {
                Vector3 sp = stations[i].transform.position;
                if (!_director.SameWorkLevel(p, sp)) continue;
                if (Mathf.Abs(sp.x) > c.halfX + 0.25f || Mathf.Abs(sp.z) > c.halfZ + 0.25f) continue;
                if (AiCircleHitsBox(p, sp.x, sp.z, halfCell, radius)) return true;
            }
            if (c.planterPositions != null)
            {
                for (int i = 0; i < c.planterPositions.Length; i++)
                {
                    Vector3 pp = c.planterPositions[i];
                    if (AiCircleHitsBox(p, pp.x, pp.z, 0.24f, radius)) return true;
                }
            }
            if (c.theme == KitchenTheme.ConveyorBistro)
            {
                if (AiCircleHitsBox(p, -1.70f, 0f, 0.66f, radius)) return true;
                if (AiCircleHitsBox(p, 1.70f, 0f, 0.66f, radius)) return true;
            }
            if (_director.ActiveRig != null && !_director.ActiveRig.IsWalkable(p)) return true;
            return false;
        }

        private static bool AiCircleHitsBox(Vector3 p, float bx, float bz, float halfExtent, float radius)
        {
            float cx = Mathf.Clamp(p.x, bx - halfExtent, bx + halfExtent);
            float cz = Mathf.Clamp(p.z, bz - halfExtent, bz + halfExtent);
            float dx = p.x - cx;
            float dz = p.z - cz;
            return dx * dx + dz * dz < radius * radius;
        }

        private bool BuildAiPath(Vector3 start, Vector3 goal)
        {
            _aiPath.Clear();
            var c = _director.Course;
            const float cell = 0.25f;
            int w = Mathf.Max(2, Mathf.CeilToInt((c.halfX * 2f) / cell));
            int h = Mathf.Max(2, Mathf.CeilToInt((c.halfZ * 2f) / cell));
            float originX = -c.halfX;
            float originZ = -c.halfZ;

            int CellIndex(float v, float origin, int count) =>
                Mathf.Clamp(Mathf.FloorToInt((v - origin) / cell), 0, count - 1);
            Vector3 CellCenter(int ix, int iz) =>
                new Vector3(originX + (ix + 0.5f) * cell, 0f, originZ + (iz + 0.5f) * cell);

            int sx = CellIndex(start.x, originX, w), sz = CellIndex(start.z, originZ, h);
            int gx = CellIndex(goal.x, originX, w), gz = CellIndex(goal.z, originZ, h);

            // The goal cell can sit inside a blocker's margin (work spots
            // are 0.72 m in front of a station, normally clear); snap to
            // the nearest free cell so the plan can still end next to it.
            if (AiPointBlocked(CellCenter(gx, gz)))
            {
                bool found = false;
                for (int r = 1; r <= 3 && !found; r++)
                {
                    for (int dx = -r; dx <= r && !found; dx++)
                    {
                        for (int dz = -r; dz <= r && !found; dz++)
                        {
                            int nx = gx + dx, nz = gz + dz;
                            if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
                            if (!AiPointBlocked(CellCenter(nx, nz))) { gx = nx; gz = nz; found = true; }
                        }
                    }
                }
                if (!found) return false;
            }

            int total = w * h;
            var gScore = new float[total];
            var cameFrom = new int[total];
            var closed = new bool[total];
            for (int i = 0; i < total; i++) { gScore[i] = float.MaxValue; cameFrom[i] = -1; }
            var open = new List<int>();
            int startIdx = sz * w + sx;
            int goalIdx = gz * w + gx;
            gScore[startIdx] = 0f;
            open.Add(startIdx);

            float Heuristic(int idx)
            {
                int ix = idx % w, iz = idx / w;
                int dx = Mathf.Abs(ix - gx), dz = Mathf.Abs(iz - gz);
                return (Mathf.Max(dx, dz) + 0.4142f * Mathf.Min(dx, dz)) * cell;
            }

            var dirs = new[] { (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1) };
            bool reached = false;
            while (open.Count > 0)
            {
                int bestOpen = 0;
                float bestF = float.MaxValue;
                for (int i = 0; i < open.Count; i++)
                {
                    float f = gScore[open[i]] + Heuristic(open[i]);
                    if (f < bestF) { bestF = f; bestOpen = i; }
                }
                int current = open[bestOpen];
                open.RemoveAt(bestOpen);
                if (current == goalIdx) { reached = true; break; }
                if (closed[current]) continue;
                closed[current] = true;
                int cx = current % w, cz = current / w;
                foreach (var (dx, dz) in dirs)
                {
                    int nx = cx + dx, nz = cz + dz;
                    if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
                    int nIdx = nz * w + nx;
                    if (closed[nIdx]) continue;
                    Vector3 center = CellCenter(nx, nz);
                    if (AiPointBlocked(center)) continue;
                    // No corner cutting: a diagonal step needs both
                    // orthogonal neighbours free as well.
                    if (dx != 0 && dz != 0)
                    {
                        if (AiPointBlocked(CellCenter(cx + dx, cz)) || AiPointBlocked(CellCenter(cx, cz + dz))) continue;
                    }
                    float stepCost = (dx != 0 && dz != 0) ? cell * 1.4142f : cell;
                    float tentative = gScore[current] + stepCost;
                    if (tentative < gScore[nIdx])
                    {
                        gScore[nIdx] = tentative;
                        cameFrom[nIdx] = current;
                        open.Add(nIdx);
                    }
                }
            }
            if (!reached) return false;

            var cells = new List<Vector3>();
            int cursor = goalIdx;
            while (cursor != -1 && cursor != startIdx)
            {
                cells.Add(CellCenter(cursor % w, cursor / w));
                cursor = cameFrom[cursor];
            }
            cells.Reverse();
            if (cells.Count == 0) cells.Add(goal);

            // String pulling: keep only the farthest visible waypoint.
            Vector3 anchor = start;
            int i2 = 0;
            while (i2 < cells.Count)
            {
                int farthest = i2;
                for (int j = cells.Count - 1; j > i2; j--)
                {
                    if (AiLineClear(anchor, cells[j])) { farthest = j; break; }
                }
                _aiPath.Add(cells[farthest]);
                anchor = cells[farthest];
                i2 = farthest + 1;
            }
            // End exactly on the work spot when the final leg is clear.
            if (_aiPath.Count == 0 || (_aiPath[_aiPath.Count - 1] - goal).sqrMagnitude > 0.0001f)
            {
                if (AiLineClear(anchor, goal)) _aiPath.Add(goal);
                else _aiPath.Add(cells[cells.Count - 1]);
            }
            return _aiPath.Count > 0;
        }
        public bool TryPickupNearestFloorItem()
        {
            if (HeldData != null || _director == null || _director.FloorItems == null) return false;
            KitchenFloorItem best = null;
            float bestDist = 0.98f;
            for (int i = 0; i < _director.FloorItems.Count; i++)
            {
                var fi = _director.FloorItems[i];
                if (fi == null) continue;
                if (!_director.SameWorkLevel(transform.position, fi.transform.position)) continue;
                if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanThrowAcross(transform.position, fi.transform.position)) continue;
                float d = Vector2.Distance(
                    new Vector2(fi.transform.position.x, fi.transform.position.z),
                    new Vector2(transform.position.x, transform.position.z));
                if (d <= bestDist)
                {
                    bestDist = d;
                    best = fi;
                }
            }
            if (best == null) return false;
            Vector3 from = best.transform.position;
            var view = best.TakeViewAndDestroy();
            AttachHeldView(view, from);
            _motion?.TriggerClip("Pickup");
            Oc2AudioDirector.Instance.PlayItemPickup(view.Data);
            return true;
        }

        public void CatchThrownData(KitchenItemData data)
        {
            if (HeldData != null || data == null) return;
            SpawnAndHold(data);
            _motion?.TriggerClip("Pickup");
            Oc2AudioDirector.Instance.PlaySfxVariant("ingredient_catch", 0.9f);
        }

        /// <summary>
        /// Drops the held item as loose data and returns it (null when hands are
        /// empty). Used by the Story 4-1 car knockback: the caller respawns the data
        /// as a floor item where the chef was hit.
        /// </summary>
        public KitchenItemData ForceDropHeld()
        {
            if (HeldView == null) return null;
            var data = HeldData;
            Destroy(HeldView.gameObject);
            HeldView = null;
            return data;
        }

        /// <summary>
        /// Lose whatever is held to the environment (final QA step 4: a chef
        /// caught on a sinking 6-2 / 8-2 causeway falls and the item is lost
        /// to the water).
        /// </summary>
        public void DropHeldItemIntoVoid()
        {
            if (HeldView == null) return;
            var kind = HeldData != null ? HeldData.kind : HeldItemKind.Ingredient;
            switch (kind)
            {
                case HeldItemKind.Ingredient:
                case HeldItemKind.Skewer:
                    break; // food is lost to the water, as before
                case HeldItemKind.Plate:
                case HeldItemKind.Cup:
                    // Comes back through the normal dirty-return cycle so the
                    // stage cannot run out of plates/cups.
                    if (_director != null) _director.ScheduleVesselReturn(kind);
                    break;
                default:
                    // Cookware and tools (pot, pan, bowl, extinguisher, ...)
                    // have no respawn: keep them in hand instead of destroying
                    // the stage's only copy, which used to soft-lock the round.
                    return;
            }
            Destroy(HeldView.gameObject);
            HeldView = null;
        }

        public KitchenThrownItem TriggerThrow(Vector3? explicitTargetWorldPos = null)
        {
            if (HeldData == null || HeldData.kind != HeldItemKind.Ingredient || _director == null) return null;
            if (_director.IsOnlinePrototype) return null;
            Vector3 origin = _carryMount != null ? _carryMount.position : (transform.position + Vector3.up * 0.65f);
            Vector3 target = explicitTargetWorldPos ?? (transform.position + transform.forward * 3.1f);
            Vector3 delta = target - transform.position;
            delta.y = 0f;
            if (delta.magnitude > 4.5f)
            {
                target = transform.position + delta.normalized * 4.5f;
            }
            if (_director.ActiveRig is KevinKitchenRig kevin && !kevin.CanThrowAcross(transform.position, target))
            {
                Oc2AudioDirector.Instance.PlaySfx("ui_invalid_01", 0.55f);
                return null;
            }
            KitchenItemData data = HeldData;
            Destroy(HeldView.gameObject);
            HeldView = null;
            _motion?.TriggerClip("Throw");
            Oc2AudioDirector.Instance.PlaySfxVariant("ingredient_throw", 0.85f);
            return _director.SpawnThrownItem(data, origin, target);
        }

        private void SpawnAndHold(KitchenItemData data, Vector3? source = null)
        {
            var go = new GameObject($"Held_{data.kind}");
            var view = go.AddComponent<KitchenItemView>();
            view.Initialize(data, _factory, _catalog);
            AttachHeldView(view, source);
        }

        private void AttachHeldView(KitchenItemView view, Vector3? source = null)
        {
            HeldView = view;
            if (view != null)
            {
                var from = source ?? (view.transform.parent != null ? view.VisiblePosition : (Vector3?)null);
                view.transform.SetParent(_carryMount, false);
                view.transform.localPosition = Vector3.zero;
                view.transform.localRotation = Quaternion.identity;
                view.transform.localScale = Vector3.one;
                view.ArriveFrom(from);
            }
        }

        private static bool HasSchemeInput(Oc2KeyboardScheme scheme)
        {
            // Held keys count for the wake (movement, dash, work); the
            // interact key is an edge, mirroring the pre-scheme P2 wake set.
            // The two schemes share no key, so the primary player's input
            // can never satisfy the partner's wake check.
            var kb = Keyboard.current;
            if (kb == null) return false;
            if (scheme == Oc2KeyboardScheme.Wasd)
            {
                return kb.wKey.isPressed || kb.aKey.isPressed || kb.sKey.isPressed || kb.dKey.isPressed ||
                    kb.spaceKey.wasPressedThisFrame || kb.eKey.wasPressedThisFrame ||
                    kb.fKey.isPressed || kb.cKey.isPressed || kb.leftCtrlKey.isPressed || kb.leftShiftKey.isPressed;
            }
            return kb.upArrowKey.isPressed || kb.downArrowKey.isPressed || kb.leftArrowKey.isPressed || kb.rightArrowKey.isPressed ||
                kb.enterKey.wasPressedThisFrame ||
                kb.rightCtrlKey.isPressed || kb.slashKey.isPressed || kb.rightShiftKey.isPressed;
        }

        private static bool HasPartnerInput(Oc2KeyboardScheme secondaryScheme)
        {
            if (HasSchemeInput(secondaryScheme)) return true;
            // Gamepad press-to-join (Phase A): input on the pad assigned to
            // slot 1 wakes the second chef exactly like the secondary
            // keyboard set, and the driven branch above latches
            // WasHumanDriven so the match counts two human players.
            return Oc2PadInput.TryReadChef(1, out var pad) && pad.anyInput;
        }

        public static ChefPadState ReadLocalOnlineInput() => ReadChefInput(Oc2GameSession.PrimaryKeyboardScheme, 0, onlineControls: true);

        /// <summary>One keyboard set + one pad slot, exactly as the kitchen reads them (minigame local 2P).</summary>
        public static ChefPadState ReadSchemeInput(Oc2KeyboardScheme scheme, int padSlot) => ReadChefInput(scheme, padSlot);

        private static ChefPadState ReadChefInput(Oc2KeyboardScheme scheme, int padSlot, bool onlineControls = false)
        {
            var input = new ChefPadState();
            input.move = ReadKeyboardInput(scheme, onlineControls, out input.dashPressed, out input.interactPressed,
                out input.workHeld, out input.workPressed);
            input.anyInput = input.move != Vector2.zero || input.dashPressed ||
                input.interactPressed || input.workHeld || input.workPressed;

            // The focused chef reads pad slot 0; the unfocused local chef reads slot 1.
            if (Oc2PadInput.TryReadChef(padSlot, out var pad)) input = ChefPadState.Merge(pad, input);
            input.move = Vector2.ClampMagnitude(input.move, 1f);
            return input;
        }

        private static Vector2 ReadKeyboardInput(Oc2KeyboardScheme scheme, bool onlineControls, out bool dash, out bool interact, out bool workHeld, out bool workPressed)
        {
            Vector2 move = Vector2.zero;
            dash = false;
            interact = false;
            workHeld = false;
            workPressed = false;
            var kb = Keyboard.current;
            if (kb != null)
            {
                if (scheme == Oc2KeyboardScheme.Wasd)
                {
                    // The WASD set never reads the arrow keys, so a single key
                    // press can never drive both chefs (web reference
                    // KeyboardInput split bindings: two bindings never share
                    // a move key). Online controls additionally accept the
                    // arrow set: online peers use their own keyboards and can
                    // use either movement set.
                    if (kb.aKey.isPressed || (onlineControls && kb.leftArrowKey.isPressed)) move.x -= 1f;
                    if (kb.dKey.isPressed || (onlineControls && kb.rightArrowKey.isPressed)) move.x += 1f;
                    if (kb.wKey.isPressed || (onlineControls && kb.upArrowKey.isPressed)) move.y += 1f;
                    if (kb.sKey.isPressed || (onlineControls && kb.downArrowKey.isPressed)) move.y -= 1f;
                    dash = kb.leftShiftKey.wasPressedThisFrame ||
                        (onlineControls && kb.rightShiftKey.wasPressedThisFrame);
                    interact = kb.spaceKey.wasPressedThisFrame || kb.eKey.wasPressedThisFrame ||
                        (onlineControls && kb.enterKey.wasPressedThisFrame);
                    workHeld = kb.fKey.isPressed || kb.leftCtrlKey.isPressed || kb.cKey.isPressed ||
                        (onlineControls && (kb.rightCtrlKey.isPressed || kb.slashKey.isPressed));
                    workPressed = kb.fKey.wasPressedThisFrame || kb.leftCtrlKey.wasPressedThisFrame || kb.cKey.wasPressedThisFrame ||
                        (onlineControls && (kb.rightCtrlKey.wasPressedThisFrame || kb.slashKey.wasPressedThisFrame));
                }
                else
                {
                    if (kb.leftArrowKey.isPressed || (onlineControls && kb.aKey.isPressed)) move.x -= 1f;
                    if (kb.rightArrowKey.isPressed || (onlineControls && kb.dKey.isPressed)) move.x += 1f;
                    if (kb.upArrowKey.isPressed || (onlineControls && kb.wKey.isPressed)) move.y += 1f;
                    if (kb.downArrowKey.isPressed || (onlineControls && kb.sKey.isPressed)) move.y -= 1f;
                    dash = kb.rightShiftKey.wasPressedThisFrame ||
                        (onlineControls && kb.leftShiftKey.wasPressedThisFrame);
                    interact = kb.enterKey.wasPressedThisFrame ||
                        (onlineControls && (kb.eKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame));
                    workHeld = kb.rightCtrlKey.isPressed || kb.slashKey.isPressed ||
                        (onlineControls && (kb.fKey.isPressed || kb.leftCtrlKey.isPressed || kb.cKey.isPressed));
                    workPressed = kb.rightCtrlKey.wasPressedThisFrame || kb.slashKey.wasPressedThisFrame ||
                        (onlineControls && (kb.fKey.wasPressedThisFrame || kb.leftCtrlKey.wasPressedThisFrame || kb.cKey.wasPressedThisFrame));
                }
            }
            return move;
        }
    }
}
