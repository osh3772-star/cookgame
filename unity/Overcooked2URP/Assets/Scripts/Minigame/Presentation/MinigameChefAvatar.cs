using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// A roster chef driven purely by frame data (host and guest alike):
    /// position/yaw, the kitchen's procedural walk motion, and per-game
    /// attachments (snowball in hand, parasol, raft, minecart, crane cab)
    /// plus status effects (ice block, stun stars, respawn blink).
    /// </summary>
    public sealed class MinigameChefAvatar : MonoBehaviour
    {
        public int Slot { get; private set; }
        private MinigameFamily _family;
        private Transform _pivot;
        // Ride height / lean / tumble live on this parent: ChefProceduralMotion
        // rewrites the pivot's local position every frame, which used to drop
        // the chef to floor level inside the raft and the mine cart.
        private Transform _seat;
        private ChefProceduralMotion _motion;
        private GameObject _ring, _ice, _stars, _held, _parasolOpen, _parasolClosed, _ride, _claw, _rope, _shell;
        private readonly Transform[] _prongs = new Transform[4];
        private float _clawOpen = 1f;
        private Renderer[] _chefRenderers;
        private Vector3 _lastPos;
        private MgDust _dust;
        private float _dustAcc;
        private bool _hasLast;
        private float _maxSpeed = 4.5f;

        public static MinigameChefAvatar Create(Transform parent, int slot, int rosterIdx, MinigameFamily family, Oc2AssetCatalog catalog)
        {
            var go = new GameObject($"MgChef_P{slot + 1}");
            go.transform.SetParent(parent, false);
            var a = go.AddComponent<MinigameChefAvatar>();
            a.Build(slot, rosterIdx, family, catalog);
            return a;
        }

        private void Build(int slot, int rosterIdx, MinigameFamily family, Oc2AssetCatalog catalog)
        {
            Slot = slot;
            _family = family;
            Color slotColor = MgVisuals.SlotColors[Mathf.Clamp(slot, 0, MgVisuals.SlotColors.Length - 1)];
            _seat = new GameObject("Seat").transform;
            _seat.SetParent(transform, false);
            _pivot = new GameObject("ChefVisualPivot").transform;
            _pivot.SetParent(_seat, false);
            ChefRosterVisual.Build(_pivot, rosterIdx, catalog, out var anim);
            _motion = gameObject.AddComponent<ChefProceduralMotion>();
            _motion.Bind(_pivot, anim);
            _chefRenderers = _pivot.GetComponentsInChildren<Renderer>(true);

            // Rune tiles rise ~0.1 m (rings and studs): the marker must clear them.
            _ring = MgFx.SlotDecal(transform, slotColor, 1.25f, family == MinigameFamily.RuneFloor ? 0.12f : 0.06f);
            _ice = MgVisuals.Prim(PrimitiveType.Cube, transform, new Vector3(0f, 0.7f, 0f), new Vector3(0.95f, 1.45f, 0.95f), new Color(0.62f, 0.86f, 1f, 0.55f), 0.9f, 0f, 0.15f, "Ice");
            _stars = new GameObject("Stars");
            _stars.transform.SetParent(transform, false);
            _stars.transform.localPosition = new Vector3(0f, 1.45f, 0f);
            for (int i = 0; i < 3; i++)
            {
                float a = i * Mathf.PI * 2f / 3f;
                var starPos = new Vector3(Mathf.Cos(a) * 0.32f, 0f, Mathf.Sin(a) * 0.32f);
                if (MgArt.Spawn("MgGoldenStar", _stars.transform, starPos, 0.3f, i * 120f) == null)
                    MgVisuals.Prim(PrimitiveType.Sphere, _stars.transform, starPos, Vector3.one * 0.12f, MgVisuals.Gold, 0.5f, 0f, 1.2f);
            }
            _ice.SetActive(false);
            _stars.SetActive(false);
            var dust = MgEnvironment.DustColor(family);
            if (dust.HasValue) _dust = new MgDust(transform, dust.Value);

            switch (family)
            {
                case MinigameFamily.Snowball:
                    _held = MgArt.Spawn("MgSnowball", _pivot, new Vector3(0f, 0.55f, 0.42f), 0.25f);
                    if (_held == null)
                        _held = MgVisuals.Prim(PrimitiveType.Sphere, _pivot, new Vector3(0f, 0.55f, 0.42f), Vector3.one * 0.25f, new Color(0.96f, 0.98f, 1f), 0.15f, 0f, 0f, "Snowball");
                    break;
                case MinigameFamily.CastleShove:
                    // Bumper ball: a clear shell around the chef with a slot-coloured grip pad.
                    _shell = MgArt.Spawn("MgBumperBall", transform, new Vector3(0f, 0.6f, 0f), 0.8f, 0f, slotColor);
                    break;
                case MinigameFamily.SkyDive:
                    _parasolOpen = new GameObject("ParasolOpen");
                    _parasolOpen.transform.SetParent(transform, false);
                    var canopy = MgArt.Spawn("MgParasolOpen", _parasolOpen.transform, new Vector3(0f, 0.95f, 0f), 1f, 0f, slotColor);
                    if (canopy == null)
                    {
                        MgVisuals.Prim(PrimitiveType.Sphere, _parasolOpen.transform, new Vector3(0f, 2.0f, 0f), new Vector3(1.5f, 0.35f, 1.5f), slotColor);
                        MgVisuals.Prim(PrimitiveType.Cylinder, _parasolOpen.transform, new Vector3(0f, 1.55f, 0f), new Vector3(0.04f, 0.45f, 0.04f), new Color(0.35f, 0.25f, 0.18f));
                    }
                    _parasolClosed = MgArt.Spawn("MgParasolClosed", transform, new Vector3(0.3f, 0.3f, 0.05f), 1f, 0f, slotColor);
                    if (_parasolClosed != null) _parasolClosed.transform.localRotation = Quaternion.Euler(0f, 0f, -12f);
                    else _parasolClosed = MgVisuals.Prim(PrimitiveType.Cylinder, transform, new Vector3(0.25f, 1.25f, 0f), new Vector3(0.12f, 0.4f, 0.12f), slotColor, 0.3f, 0f, 0f, "ParasolClosed");
                    _maxSpeed = 4.2f;
                    break;
                case MinigameFamily.RaftKeepAway:
                    _ride = new GameObject("Raft");
                    _ride.transform.SetParent(transform, false);
                    if (MgArt.Spawn("MgRaft", _ride.transform, Vector3.zero, 0.9f, 180f, slotColor) == null)
                    {
                        for (int i = -2; i <= 2; i++)
                            MgVisuals.Prim(PrimitiveType.Cylinder, _ride.transform, new Vector3(i * 0.3f, 0.06f, 0f), new Vector3(0.28f, 0.75f, 0.28f), new Color(0.55f, 0.38f, 0.22f), 0.2f).transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                        MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0f, 0.24f, 0.62f), new Vector3(1.5f, 0.08f, 0.1f), slotColor);
                    }
                    _seat.localPosition = new Vector3(0f, 0.18f, 0f);
                    break;
                case MinigameFamily.MineCartRace:
                    _ride = new GameObject("Cart");
                    _ride.transform.SetParent(transform, false);
                    if (MgArt.Spawn("MgMineCart", _ride.transform, Vector3.zero, 0.95f) != null)
                    {
                        // Slot pennant so the two carts read apart at a glance.
                        MgVisuals.Prim(PrimitiveType.Cylinder, _ride.transform, new Vector3(0.38f, 1.15f, -0.55f), new Vector3(0.04f, 0.45f, 0.04f), new Color(0.3f, 0.22f, 0.16f), 0.3f);
                        MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0.38f, 1.45f, -0.72f), new Vector3(0.03f, 0.24f, 0.34f), slotColor, 0.3f, 0f, 0.2f, "Pennant");
                    }
                    else
                    {
                        MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0f, 0.45f, 0f), new Vector3(0.95f, 0.55f, 1.3f), new Color(0.42f, 0.33f, 0.27f), 0.25f, 0.4f);
                        MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0f, 0.74f, 0f), new Vector3(1.0f, 0.06f, 1.35f), slotColor);
                        for (int i = 0; i < 4; i++)
                            MgVisuals.Prim(PrimitiveType.Cylinder, _ride.transform, new Vector3(i < 2 ? -0.48f : 0.48f, 0.16f, i % 2 == 0 ? -0.42f : 0.42f), new Vector3(0.26f, 0.05f, 0.26f), new Color(0.2f, 0.2f, 0.22f), 0.5f, 0.6f)
                                .transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                    }
                    MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0f, 0.95f, 0.45f), new Vector3(0.1f, 0.5f, 0.1f), new Color(0.3f, 0.3f, 0.32f), 0.4f, 0.6f).name = "Lever";
                    _seat.localPosition = new Vector3(0f, 0.32f, -0.15f);
                    _maxSpeed = 7f;
                    break;
                case MinigameFamily.MarketCrane:
                    _ride = new GameObject("Cab");
                    _ride.transform.SetParent(transform, false);
                    if (MgArt.Spawn("MgCraneTrolley", _ride.transform, Vector3.zero, 1f, 0f, slotColor) == null)
                        MgVisuals.Prim(PrimitiveType.Cube, _ride.transform, new Vector3(0f, -0.15f, 0f), new Vector3(1.1f, 0.3f, 1.1f), slotColor, 0.3f, 0.3f);
                    _rope = MgVisuals.Prim(PrimitiveType.Cylinder, transform, Vector3.zero, new Vector3(0.05f, 1f, 0.05f), new Color(0.2f, 0.2f, 0.2f), 0.3f, 0.5f, 0f, "Rope");
                    _claw = new GameObject("Claw");
                    _claw.transform.SetParent(transform, false);
                    var clawArt = MgArt.Spawn("MgCraneClaw", _claw.transform, new Vector3(0f, 0.12f, 0f), 1.1f);
                    if (clawArt != null)
                    {
                        for (int i = 0; i < 4; i++) _prongs[i] = clawArt.transform.Find("Prong" + i);
                    }
                    else
                    {
                        MgVisuals.Prim(PrimitiveType.Cube, _claw.transform, Vector3.zero, new Vector3(0.5f, 0.12f, 0.5f), new Color(0.45f, 0.45f, 0.48f), 0.5f, 0.7f);
                        for (int i = 0; i < 4; i++)
                        {
                            float a = i * 90f;
                            var prong = MgVisuals.Prim(PrimitiveType.Cube, _claw.transform, Quaternion.Euler(0f, a, 0f) * new Vector3(0f, -0.18f, 0.24f), new Vector3(0.06f, 0.3f, 0.06f), new Color(0.35f, 0.35f, 0.38f), 0.5f, 0.7f);
                            prong.transform.localRotation = Quaternion.Euler(0f, a, 0f);
                        }
                    }
                    _ring.SetActive(false);
                    _maxSpeed = 3.6f;
                    break;
            }
        }

        public void Apply(in MgBodyView b, MgGame game, float dt, bool chopping)
        {
            bool fallen = b.Has(MgBodyFlags.Fallen);
            Vector3 pos = game.ToWorld(b.Pos, _family == MinigameFamily.MarketCrane ? 3.6f : b.y);
            if (_family == MinigameFamily.MarketCrane)
            {
                transform.position = pos;
                float clawY = b.y;
                _claw.transform.position = new Vector3(pos.x, clawY, pos.z);
                float top = pos.y - 0.3f;
                _rope.transform.position = new Vector3(pos.x, (top + clawY) * 0.5f, pos.z);
                _rope.transform.localScale = new Vector3(0.05f, Mathf.Max(0.01f, (top - clawY) * 0.5f), 0.05f);
                _rope.transform.rotation = Quaternion.identity;
                // Claw prongs close while carrying, open otherwise.
                _clawOpen = Mathf.MoveTowards(_clawOpen, b.Has(MgBodyFlags.Holding) ? 0f : 1f, dt * 4f);
                for (int i = 0; i < 4; i++)
                {
                    var prong = _prongs[i];
                    if (prong == null) continue;
                    Vector3 outward = new Vector3(prong.localPosition.x, 0f, prong.localPosition.z);
                    if (outward.sqrMagnitude < 1e-6f) continue;
                    Vector3 tangent = Vector3.Cross(Vector3.up, outward.normalized);
                    prong.localRotation = Quaternion.AngleAxis(-28f * _clawOpen + 6f, tangent);
                }
            }
            else transform.position = pos;
            transform.rotation = Quaternion.Euler(0f, game.ViewYaw(b), 0f);

            Vector3 vel = _hasLast && dt > 0f ? (pos - _lastPos) / dt : Vector3.zero;
            if (_dust != null && _hasLast && !fallen && pos.y < 0.4f)
            {
                Vector3 step = pos - _lastPos;
                step.y = 0f;
                float d = step.magnitude;
                if (d < 1.5f)   // a respawn or reset jump leaves no dust trail
                {
                    bool dashing = b.Has(MgBodyFlags.Dashing);
                    _dustAcc += d * (dashing ? 2.2f : 1f);
                    while (_dustAcc > 0.55f)
                    {
                        _dustAcc -= 0.55f;
                        _dust.Puff(new Vector3(pos.x, pos.y, pos.z), vel, dashing ? 1.6f : 1f);
                    }
                }
            }
            _lastPos = pos;
            _hasLast = true;
            float speedNorm = Mathf.Clamp01(b.speed / Mathf.Max(0.1f, _maxSpeed));
            if (_family == MinigameFamily.MineCartRace || _family == MinigameFamily.MarketCrane || _family == MinigameFamily.RaftKeepAway)
                speedNorm = 0f;   // seated / standing on a ride
            bool acting = b.Has(MgBodyFlags.Acting);
            _motion.UpdateMotion(speedNorm, vel, b.Has(MgBodyFlags.Holding) || b.aux0 > 0 && _family == MinigameFamily.Snowball,
                chopping || (acting && (_family == MinigameFamily.MineCartRace || _family == MinigameFamily.Snowball)),
                b.Has(MgBodyFlags.Dashing), dt);

            bool hidden = fallen && b.y < -2.4f;
            bool blink = b.Has(MgBodyFlags.Invulnerable) && !b.Has(MgBodyFlags.Frozen) && !b.Has(MgBodyFlags.Stunned) && (Time.frameCount / 4) % 2 == 0;
            SetChefVisible(!hidden && !blink);
            _ring.SetActive(!fallen && _family != MinigameFamily.MarketCrane && _family != MinigameFamily.SkyDive);
            if (_shell != null)
            {
                _shell.SetActive(!hidden);
                // squash a little while dashing or bracing so hits read
                float squash = b.Has(MgBodyFlags.Dashing) ? 0.9f : b.Has(MgBodyFlags.Braced) ? 1.06f : 1f;
                _shell.transform.localScale = new Vector3(0.8f / Mathf.Sqrt(squash), 0.8f * squash, 0.8f / Mathf.Sqrt(squash));
            }
            _ice.SetActive(b.Has(MgBodyFlags.Frozen));
            bool stunned = b.Has(MgBodyFlags.Stunned) && !b.Has(MgBodyFlags.Frozen);
            _stars.SetActive(stunned);
            if (stunned) _stars.transform.Rotate(0f, 360f * dt, 0f, Space.World);

            if (_held != null)
            {
                int size = b.aux0;
                _held.SetActive(size > 0);
                if (size > 0) _held.transform.localScale = Vector3.one * (0.18f + size * 0.12f);
            }
            if (_parasolOpen != null)
            {
                bool open = b.Has(MgBodyFlags.Parasol);
                _parasolOpen.SetActive(open);
                _parasolClosed.SetActive(!open);
                _seat.localRotation = stunned ? Quaternion.Euler(0f, 0f, Time.time * 720f % 360f) : Quaternion.identity;
            }
            if (_family == MinigameFamily.MineCartRace && _ride != null)
            {
                float lean = b.aux1 == 1 ? 12f : b.aux1 == 2 ? -12f : 0f;
                _ride.transform.localRotation = Quaternion.Euler(0f, 0f, lean);
                _seat.localRotation = Quaternion.Euler(0f, 0f, lean);
            }
            if (_family == MinigameFamily.RaftKeepAway && _ride != null)
                _ride.transform.localPosition = new Vector3(0f, Mathf.Sin(Time.time * 2.2f + Slot) * 0.04f, 0f);
        }

        private GameObject _trophy;

        /// <summary>Winner's trophy floating over the chef (result screen); spins in place.</summary>
        public void ShowTrophy(bool on)
        {
            if (on && _trophy == null)
            {
                _trophy = MgArt.Spawn("MgTrophy", transform, new Vector3(0f, 1.75f, 0f), 1.1f);
                if (_trophy == null) _trophy = MgVisuals.Prim(PrimitiveType.Cylinder, transform, new Vector3(0f, 2f, 0f), new Vector3(0.3f, 0.2f, 0.3f), MgVisuals.Gold, 0.7f, 0.8f, 0.6f, "Trophy");
            }
            if (_trophy != null) _trophy.SetActive(on);
        }

        private void Update()
        {
            if (_ring != null && _ring.activeSelf)
            {
                float pulse = 1f + Mathf.Sin(Time.unscaledTime * 3.2f + Slot * 1.7f) * 0.04f;
                _ring.transform.localScale = new Vector3(pulse, 1f, pulse);
            }
            if (_trophy != null && _trophy.activeSelf)
            {
                _trophy.transform.Rotate(0f, 120f * Time.unscaledDeltaTime, 0f, Space.World);
                _trophy.transform.localPosition = new Vector3(0f, 1.75f + Mathf.Sin(Time.unscaledTime * 3f) * 0.06f, 0f);
            }
        }

        private void SetChefVisible(bool visible)
        {
            if (_chefRenderers == null) return;
            foreach (var r in _chefRenderers) if (r != null && r.enabled != visible) r.enabled = visible;
        }
    }
}
