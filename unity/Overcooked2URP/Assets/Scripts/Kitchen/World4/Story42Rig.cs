using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-2 raft gimmick. Two log rafts (A north, B south) run the 26 s JOIN / SPLIT cycle from
    /// <see cref="Story42Geometry"/>: the stage starts apart, the rafts glide together, stay coupled for 10 s
    /// (the seam corridor is walkable and the seam counters can be worked from both sides), the couplers blink,
    /// and the rafts drift apart again. Stations "s42_a_*" / "s42_b_*" ride the raft pivots, chefs are carried with
    /// the raft they stand on (seam standers go with the nearer raft), loose floor items are parented to the raft
    /// deck they lie on, and <see cref="ClampPosition"/> never lets a chef step (or dash) across an open gap.
    /// One portal pad per raft sends a chef who stays on it for <see cref="Story42Geometry.PortalDwellSeconds"/>
    /// to the other raft's pad exit (per-chef cooldown), merged or apart.
    /// Owns every moving visual: log decks with rope lashings, rims and corner posts, seam couplers with status
    /// lamps, a lantern gallows per raft and the two glowing portal pads. Works with director / catalog /
    /// stations all null (EditMode tests).
    /// </summary>
    public sealed class Story42Rig : MonoBehaviour, IKitchenDynamicRig
    {
        public const int MaxChefs = 4;
        private const int MaxBannersPerKind = 2;
        private const int SparksPerPad = 6;

        public float Elapsed { get; private set; }
        public float Separation { get; private set; }
        public Story42RaftPhase Phase { get; private set; }
        public bool IsMerged => Story42Geometry.IsMerged(Separation);
        public Transform RaftPivotA { get; private set; }
        public Transform RaftPivotB { get; private set; }
        public int StationsOnA { get; private set; }
        public int StationsOnB { get; private set; }
        /// <summary>Chefs sent through a portal (telemetry / tests).</summary>
        public int TeleportCount { get; private set; }
        /// <summary>Chefs pushed back onto their raft because the seam edge moved under them.</summary>
        public int RelocatedChefCount { get; private set; }
        /// <summary>Completed joins (apart → merged).</summary>
        public int MergeCount { get; private set; }
        /// <summary>Items the raft-B L-belt carried one cell (Final QA step 3).</summary>
        public int BeltMoveCount { get; private set; }
        /// <summary>Loose ingredients swept away at the L-belt's end cell.</summary>
        public int BeltDisposedCount { get; private set; }

        /// <summary>The raft-B L-belt in flow order: along the seam, around the west
        /// column, ending beside the trash bin (s42_b_trash).</summary>
        private static readonly string[] BeltChainIds =
        {
            "s42_b_seam4", "s42_b_seam3", "s42_b_seam2", "s42_b_seam1",
            "s42_b_counter_w1", "s42_b_counter_w2"
        };
        private KitchenStation[] _beltChain;
        private float _beltTimer;

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Func<float, float, bool> _walkAny, _walkA, _walkB;

        private Func<float, float, bool> WalkAny => _walkAny ??= (x, z) => Story42Geometry.IsWalkable(x, z, Separation);
        private Func<float, float, bool> WalkA => _walkA ??= (x, z) => Story42Geometry.IsOnRaftA(x, z, Separation);
        private Func<float, float, bool> WalkB => _walkB ??= (x, z) => Story42Geometry.IsOnRaftB(x, z, Separation);

        private readonly float[] _dwell = new float[MaxChefs];
        private readonly float[] _cooldown = new float[MaxChefs];
        private readonly int[] _padOf = { -1, -1, -1, -1 };
        private readonly float[] _padFlash = new float[2];
        private readonly float[] _padCharge = new float[2];

        private readonly Transform[] _padRoots = new Transform[2];
        private readonly Transform[] _sparks = new Transform[2 * SparksPerPad];
        private readonly Light[] _padLights = new Light[2];
        private readonly Material[] _padGlow = new Material[2];
        private readonly Transform[] _lanternSwing = new Transform[2];
        private readonly Light[] _lanternLights = new Light[2];
        private readonly List<Renderer> _couplerLamps = new List<Renderer>();
        private readonly List<Material> _ownedMaterials = new List<Material>();

        private Material _lampOff, _lampGreen, _lampAmber;
        private Shader _shader;
        private int _lampKey = -1;
        private bool _warning;
        private int _joinBanners, _warnBanners;

        private static readonly int EmissionColorId = Shader.PropertyToID("_EmissionColor");
        private static readonly Color PortalColor = new Color(0.24f, 1f, 0.66f);
        private static readonly Color LanternColor = new Color(1f, 0.72f, 0.38f);
        private static readonly Color CouplerGreen = new Color(0.25f, 0.95f, 0.45f);
        private static readonly Color CouplerAmber = new Color(1f, 0.66f, 0.12f);

        // ------------------------------------------------------------------ setup

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _ = WalkAny;
            _ = WalkA;
            _ = WalkB;
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            if (_shader == null) _shader = Shader.Find("Standard");

            RaftPivotA = new GameObject("S42_RaftA_Pivot").transform;
            RaftPivotA.SetParent(transform, false);
            RaftPivotB = new GameObject("S42_RaftB_Pivot").transform;
            RaftPivotB.SetParent(transform, false);

            // Stations are authored in the merged rest pose: attach while the pivots are still at rest.
            StationsOnA = World4RigUtil.AttachStations(stations, id => id.StartsWith("s42_a_", StringComparison.Ordinal), RaftPivotA).Count;
            StationsOnB = World4RigUtil.AttachStations(stations, id => id.StartsWith("s42_b_", StringComparison.Ordinal), RaftPivotB).Count;

            if (stations != null)
            {
                _beltChain = new KitchenStation[BeltChainIds.Length];
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    int idx = Array.IndexOf(BeltChainIds, st.Spec.stationId);
                    if (idx >= 0) _beltChain[idx] = st;
                }
            }

            BuildMaterials();
            BuildRaft(Story42Geometry.RaftA, RaftPivotA);
            BuildRaft(Story42Geometry.RaftB, RaftPivotB);
            BuildPortal(Story42Geometry.RaftA, RaftPivotA);
            BuildPortal(Story42Geometry.RaftB, RaftPivotB);

            Elapsed = 0f;
            Separation = Story42Geometry.SeparationAt(0f);
            Phase = Story42Geometry.PhaseAt(0f);
            _warning = false;
            ApplyPivots();

            // Chef spawns are authored in rest coordinates too: open them with their raft.
            if (director != null) CarryChefs(director.Chefs, 0f, Separation);

            _lampKey = -1;
            UpdateVisuals(0f);
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (!(dt > 0f)) dt = 0f;
            float prevS = Separation;
            Elapsed += dt;
            Separation = Story42Geometry.SeparationAt(Elapsed);
            ApplyPivots();
            CarryChefs(chefs, prevS, Separation);
            AdoptFloorItems();

            var phase = Story42Geometry.PhaseAt(Elapsed);
            if (phase != Phase)
            {
                var previous = Phase;
                Phase = phase;
                OnPhaseChanged(previous, phase);
            }
            bool warning = Story42Geometry.IsSplitWarning(Elapsed);
            if (warning && !_warning) OnSplitWarning();
            _warning = warning;

            StepPortals(dt, chefs);
            StepBelt(dt);
            UpdateVisuals(dt);
        }

        /// <summary>
        /// The raft-B L-belt (Final QA step 3): every tick, items advance one cell
        /// along the seam → west-column chain. A loose ingredient sitting on the end
        /// cell (beside the trash bin) is swept away; plates, cookware and plated
        /// dishes are never disposed, so the plate circulation cannot leak.
        /// </summary>
        private void StepBelt(float dt)
        {
            if (_beltChain == null || dt <= 0f) return;
            _beltTimer += dt;
            if (_beltTimer < Story42Geometry.BeltTickSeconds) return;
            _beltTimer = 0f;

            var end = _beltChain[_beltChain.Length - 1];
            if (end != null && end.Item != null && end.Item.kind == HeldItemKind.Ingredient)
            {
                end.SetItemData(null);
                BeltDisposedCount++;
            }
            for (int i = _beltChain.Length - 2; i >= 0; i--)
            {
                var from = _beltChain[i];
                var to = _beltChain[i + 1];
                if (from == null || to == null) continue;
                if (World4RigUtil.TryShiftItem(from, to)) BeltMoveCount++;
            }
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (Story42Geometry.IsMerged(Separation)) return World4RigUtil.SlideClamp(prevPos, nextPos, WalkAny);
            // Rafts not coupled: a chef can only move on the raft it stands on (no hopping over a narrow gap).
            return World4RigUtil.SlideClamp(prevPos, nextPos,
                Story42Geometry.RaftIndexOf(prevPos.z) == Story42Geometry.RaftA ? WalkA : WalkB);
        }

        public bool IsWalkable(Vector3 worldPos) => Story42Geometry.IsWalkable(worldPos.x, worldPos.z, Separation);

        public Transform GetSurfaceParent(Vector3 worldPos)
        {
            if (Story42Geometry.IsOnDeckA(worldPos.x, worldPos.z, Separation)) return RaftPivotA;
            if (Story42Geometry.IsOnDeckB(worldPos.x, worldPos.z, Separation)) return RaftPivotB;
            return null;
        }

        // ------------------------------------------------------------------ gimmick

        private void ApplyPivots()
        {
            if (RaftPivotA != null) RaftPivotA.localPosition = new Vector3(0f, 0f, Story42Geometry.RaftOffsetZ(Story42Geometry.RaftA, Separation));
            if (RaftPivotB != null) RaftPivotB.localPosition = new Vector3(0f, 0f, Story42Geometry.RaftOffsetZ(Story42Geometry.RaftB, Separation));
        }

        private void CarryChefs(IList<ChefController> chefs, float fromS, float toS)
        {
            if (chefs == null) return;
            float ds = toS - fromS;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;
                Vector3 q = Story42Geometry.CarryWithRaft(p, fromS, toS);
                if (!WalkAny(q.x, q.z)) q = World4RigUtil.NearestWalkable(q, WalkAny);

                float carriedZ = p.z + (Story42Geometry.RaftIndexOf(p.z) == Story42Geometry.RaftA ? ds : -ds);
                if (Mathf.Abs(q.z - carriedZ) > 1e-4f || Mathf.Abs(q.x - p.x) > 1e-4f) RelocatedChefCount++;
                if ((q - p).sqrMagnitude > 1e-12f) chef.transform.position = q;
            }
        }

        /// <summary>Loose items that landed on a deck but are not parented to it yet ride their raft from now on.</summary>
        private void AdoptFloorItems()
        {
            if (_director == null) return;
            var items = _director.FloorItems;
            for (int i = 0; i < items.Count; i++)
            {
                var fi = items[i];
                if (fi == null) continue;
                var t = fi.transform;
                if (t.parent == RaftPivotA || t.parent == RaftPivotB) continue;
                var surface = GetSurfaceParent(t.position);
                if (surface != null) t.SetParent(surface, true);
            }
        }

        private void StepPortals(float dt, IList<ChefController> chefs)
        {
            _padCharge[0] = 0f;
            _padCharge[1] = 0f;
            if (chefs == null) return;
            int n = Mathf.Min(chefs.Count, MaxChefs);
            for (int i = 0; i < n; i++)
            {
                if (_cooldown[i] > 0f) _cooldown[i] = Mathf.Max(0f, _cooldown[i] - dt);
                var chef = chefs[i];
                if (chef == null) { _dwell[i] = 0f; _padOf[i] = -1; continue; }

                Vector3 p = chef.transform.position;
                int pad = Story42Geometry.PortalPadAt(p.x, p.z, Separation);
                if (pad < 0 || _cooldown[i] > 0f)
                {
                    _dwell[i] = 0f;
                    _padOf[i] = -1;
                    continue;
                }
                if (_padOf[i] != pad)
                {
                    _padOf[i] = pad;
                    _dwell[i] = 0f;
                }
                _dwell[i] += dt;
                _padCharge[pad] = Mathf.Max(_padCharge[pad], Mathf.Clamp01(_dwell[i] / Story42Geometry.PortalDwellSeconds));
                if (Story42Geometry.ShouldTeleport(_dwell[i], _cooldown[i])) Teleport(chef, i, pad, p);
            }
        }

        private void Teleport(ChefController chef, int index, int pad, Vector3 from)
        {
            Vector3 dest = Story42Geometry.PortalDestination(pad, Separation);
            dest.y = from.y;
            if (!WalkAny(dest.x, dest.z)) dest = World4RigUtil.NearestWalkable(dest, WalkAny);
            chef.transform.position = dest;

            _cooldown[index] = Story42Geometry.PortalCooldownSeconds;
            _dwell[index] = 0f;
            _padOf[index] = -1;
            _padFlash[0] = 1f;
            _padFlash[1] = 1f;
            TeleportCount++;

            if (_director == null) return;
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.CookReadySpark, from + Vector3.up * 0.5f, PortalColor);
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.CookReadySpark, dest + Vector3.up * 0.5f, PortalColor);
            Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust, dest + Vector3.up * 0.08f, Oc2Palette.CloudPuffWhite);
            Oc2AudioDirector.Instance.PlaySfx("ui_confirm_01", 0.55f, 0.1f);
        }

        private void OnPhaseChanged(Story42RaftPhase from, Story42RaftPhase to)
        {
            if (to == Story42RaftPhase.Merged) MergeCount++;
            if (_director == null) return;

            switch (to)
            {
                case Story42RaftPhase.Joining:
                    Oc2AudioDirector.Instance.PlaySfx("ui_hover_01", 0.6f, 0f);
                    if (_joinBanners < MaxBannersPerKind && _director.hudView != null)
                    {
                        _joinBanners++;
                        _director.hudView.ShowBanner(Oc2Loc.T("뗏목이 붙어요! 가운데 통로로 건너가요"), Oc2Palette.StatusEmerald, 1.2f);
                    }
                    break;
                case Story42RaftPhase.Merged:
                    Oc2AudioDirector.Instance.PlaySfx("plate_place_01", 0.85f, 0f);
                    for (int side = -1; side <= 1; side++)
                    {
                        Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust,
                            new Vector3(side * (Story42Geometry.DeckHalfX - 0.2f), 0.1f, 0f), Oc2Palette.CloudPuffWhite);
                    }
                    break;
                case Story42RaftPhase.Splitting:
                    Oc2AudioDirector.Instance.PlaySfx("ui_back_01", 0.6f, 0f);
                    for (int k = -2; k <= 2; k++)
                    {
                        Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.WashBubbles,
                            new Vector3(k * 1.9f, -0.1f, 0f), Oc2Palette.StylizedWaterShallow);
                    }
                    break;
            }
        }

        private void OnSplitWarning()
        {
            if (_director == null) return;
            Oc2AudioDirector.Instance.PlaySfx("cook_warning_01", 0.55f, 0f);
            if (_warnBanners < MaxBannersPerKind && _director.hudView != null)
            {
                _warnBanners++;
                _director.hudView.ShowBanner(Oc2Loc.T("곧 뗏목이 갈라져요!"), Oc2Palette.StatusAmber, 1.1f);
            }
        }

        // ------------------------------------------------------------------ per-frame visuals (no allocations)

        private void UpdateVisuals(float dt)
        {
            float t = Elapsed;
            for (int r = 0; r < 2; r++)
            {
                _padFlash[r] = Mathf.Max(0f, _padFlash[r] - dt * 2.2f);
                float pulse = 0.72f + 0.28f * Mathf.Sin(t * 3.1f + r * 1.7f);
                float glow = pulse + 1.6f * _padFlash[r] + 0.9f * _padCharge[r];
                if (_padGlow[r] != null) _padGlow[r].SetColor(EmissionColorId, PortalColor * (1.6f * glow));
                if (_padLights[r] != null) _padLights[r].intensity = 0.75f * glow;

                float spin = 2.2f + 3.5f * _padCharge[r] + 4f * _padFlash[r];
                for (int k = 0; k < SparksPerPad; k++)
                {
                    var spark = _sparks[r * SparksPerPad + k];
                    if (spark == null) continue;
                    float rise = Mathf.Repeat(t * 0.55f + k / (float)SparksPerPad + r * 0.37f, 1f);
                    float ang = t * spin + k * (Mathf.PI * 2f / SparksPerPad);
                    float rad = 0.3f * (1f - 0.45f * rise);
                    spark.localPosition = new Vector3(Mathf.Cos(ang) * rad, 0.05f + rise * 0.95f, Mathf.Sin(ang) * rad);
                    float sz = 0.06f * (1f - rise) + 0.015f;
                    spark.localScale = new Vector3(sz, sz, sz);
                }

                var swing = _lanternSwing[r];
                if (swing != null)
                    swing.localRotation = Quaternion.Euler(Mathf.Sin(t * 1.25f + r * 2.1f) * 4f, 0f, Mathf.Sin(t * 0.9f + r) * 6f);
                var lantern = _lanternLights[r];
                if (lantern != null)
                    lantern.intensity = 1.45f + 0.12f * Mathf.Sin(t * 7.3f + r * 3f) + 0.06f * Mathf.Sin(t * 13.1f + r);
            }

            // Coupler lamps: green = locked, amber blink = about to split, amber = moving, dim = apart.
            int key;
            if (Phase == Story42RaftPhase.Merged) key = _warning ? (Story42Geometry.WarningBlinkOn(t) ? 2 : 0) : 1;
            else if (Phase == Story42RaftPhase.Joining || Phase == Story42RaftPhase.Splitting) key = 2;
            else key = 0;
            if (key != _lampKey)
            {
                _lampKey = key;
                var mat = key == 1 ? _lampGreen : key == 2 ? _lampAmber : _lampOff;
                if (mat != null)
                {
                    for (int i = 0; i < _couplerLamps.Count; i++)
                    {
                        if (_couplerLamps[i] != null) _couplerLamps[i].sharedMaterial = mat;
                    }
                }
            }
        }

        // ------------------------------------------------------------------ construction

        private Material _logA, _logB, _logC, _deckBase, _rope, _rim, _postCap, _iron, _gallowsWood, _lanternGlass, _padFrame, _padDark;

        private void BuildMaterials()
        {
            _logA = Plain(Oc2Palette.Hex("#5F5336"));
            _logB = Plain(Oc2Palette.Hex("#6B5E3D"));
            _logC = Plain(Oc2Palette.Hex("#54492F"));
            _deckBase = Plain(Oc2Palette.Hex("#231C12"));
            _rope = Plain(Oc2Palette.Hex("#D8CB9E"), 0.15f);
            _rim = Plain(Oc2Palette.Hex("#4A3F2A"));
            _postCap = Plain(Oc2Palette.Hex("#8B7A52"));
            _iron = Plain(Oc2Palette.Hex("#35393D"), 0.5f);
            // Gallows timber: the project's counter timber material when the catalog has it (shared, not owned).
            _gallowsWood = _catalog != null && _catalog.counterTimberMat != null ? _catalog.counterTimberMat : Plain(Oc2Palette.Hex("#4B3A26"));
            _lanternGlass = Emissive(Oc2Palette.Hex("#FFC86E"), 2.2f);
            _padFrame = Plain(Oc2Palette.Hex("#2F5D3A"), 0.4f);
            _padDark = Plain(Oc2Palette.Hex("#13241A"), 0.6f);
            _lampOff = Plain(Oc2Palette.Hex("#3B3A2E"));
            _lampGreen = Emissive(CouplerGreen, 2.2f);
            _lampAmber = Emissive(CouplerAmber, 2.4f);
        }

        /// <summary>Log deck, rope lashings, rims, posts, seam couplers and the lantern gallows of one raft.</summary>
        private void BuildRaft(int raft, Transform pivot)
        {
            float dir = raft == Story42Geometry.RaftA ? 1f : -1f;          // outward (+z for A, -z for B)
            float depth = Story42Geometry.DeckDepth;
            float hx = Story42Geometry.DeckHalfX;
            var deck = new GameObject(raft == Story42Geometry.RaftA ? "S42_DeckA" : "S42_DeckB").transform;
            deck.SetParent(pivot, false);

            // Dark underlay so the V-grooves between logs never show water.
            Prim(PrimitiveType.Cube, "DeckUnderlay", deck, new Vector3(0f, -0.25f, dir * depth * 0.5f),
                new Vector3(hx * 2f, 0.12f, depth), _deckBase);

            // Logs run north-south (along z) like the reference rafts; the seam ends are flush, outer ends staggered.
            const int logCount = 24;
            float logD = hx * 2f / logCount;
            var logMats = new[] { _logA, _logB, _logC };
            for (int k = 0; k < logCount; k++)
            {
                float x = -hx + logD * (k + 0.5f);
                float extra = ((k * 7 + raft * 3) % 4) * 0.045f;
                float len = depth + extra;
                var log = Prim(PrimitiveType.Cylinder, "Log", deck, new Vector3(x, -logD * 0.5f, dir * len * 0.5f),
                    new Vector3(logD * 0.97f, len * 0.5f, logD * 0.97f), logMats[(k * 5 + raft) % 3]);
                log.localRotation = Quaternion.Euler(90f, 0f, 0f);
                // pale cut end on the outer side
                var cut = Prim(PrimitiveType.Cylinder, "LogEnd", deck, new Vector3(x, -logD * 0.5f, dir * (len + 0.005f)),
                    new Vector3(logD * 0.8f, 0.01f, logD * 0.8f), _postCap);
                cut.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }

            // Rope bands across the deck near both ends + scattered stitch ties (flat, under 2 cm).
            float[] bandZ = { 0.16f, depth - 0.2f };
            for (int b = 0; b < bandZ.Length; b++)
            {
                Prim(PrimitiveType.Cube, "RopeBand", deck, new Vector3(0f, 0.004f, dir * bandZ[b]), new Vector3(hx * 2f, 0.022f, 0.06f), _rope);
            }
            for (int k = 1; k < logCount - 1; k++)
            {
                if ((k * 7 + raft) % 4 != 0) continue;
                float x = -hx + logD * k;
                for (int row = 0; row < 3; row++)
                {
                    float lz = 0.75f + row * 0.8f + ((k + row) % 2) * 0.22f;
                    Prim(PrimitiveType.Cube, "RopeTie", deck, new Vector3(x - 0.03f, 0.006f, dir * lz), new Vector3(0.05f, 0.024f, 0.2f), _rope);
                    Prim(PrimitiveType.Cube, "RopeTie", deck, new Vector3(x + 0.05f, 0.006f, dir * (lz + 0.05f)), new Vector3(0.05f, 0.024f, 0.2f), _rope);
                }
            }

            // Raised rim logs: outer edge (along x) and both sides (along z). The seam edge stays flush.
            var outer = Prim(PrimitiveType.Cylinder, "RimOuter", deck, new Vector3(0f, -0.04f, dir * (depth + 0.12f)),
                new Vector3(0.28f, hx + 0.18f, 0.28f), _rim);
            outer.localRotation = Quaternion.Euler(0f, 0f, 90f);
            for (int side = -1; side <= 1; side += 2)
            {
                var rim = Prim(PrimitiveType.Cylinder, "RimSide", deck, new Vector3(side * (hx + 0.1f), -0.05f, dir * depth * 0.5f),
                    new Vector3(0.24f, depth * 0.5f, 0.24f), _rim);
                rim.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }

            // Corner and rim posts (short, so the south edge never hides the kitchen) with a low rope rail.
            float[] postX = { -hx - 0.1f, -hx * 0.5f, 0f, hx * 0.5f, hx + 0.1f };
            for (int i = 0; i < postX.Length; i++)
            {
                Post(deck, new Vector3(postX[i], 0f, dir * (depth + 0.12f)), 0.42f);
            }
            Post(deck, new Vector3(-hx - 0.1f, 0f, dir * (depth * 0.5f)), 0.36f);
            Post(deck, new Vector3(hx + 0.1f, 0f, dir * (depth * 0.5f)), 0.36f);
            var rail = Prim(PrimitiveType.Cylinder, "RopeRail", deck, new Vector3(0f, 0.27f, dir * (depth + 0.12f)),
                new Vector3(0.035f, hx + 0.1f, 0.035f), _rope);
            rail.localRotation = Quaternion.Euler(0f, 0f, 90f);

            // Seam couplers: iron brackets with a status lamp at both seam corners (outside the walkable deck).
            for (int side = -1; side <= 1; side += 2)
            {
                Prim(PrimitiveType.Cube, "Coupler", deck, new Vector3(side * (hx + 0.12f), 0.04f, dir * 0.17f),
                    new Vector3(0.22f, 0.2f, 0.26f), _iron, true);
                Prim(PrimitiveType.Cube, "CouplerLip", deck, new Vector3(side * (hx + 0.12f), 0.145f, dir * 0.08f),
                    new Vector3(0.26f, 0.025f, 0.12f), _iron);
                var lamp = Prim(PrimitiveType.Sphere, "CouplerLamp", deck, new Vector3(side * (hx + 0.12f), 0.22f, dir * 0.2f),
                    new Vector3(0.14f, 0.14f, 0.14f), _lampOff);
                var r = lamp.GetComponent<Renderer>();
                if (r != null) _couplerLamps.Add(r);
            }

            BuildLanternGallows(raft, deck, dir);
        }

        private void Post(Transform parent, Vector3 basePos, float height)
        {
            Prim(PrimitiveType.Cylinder, "Post", parent, basePos + new Vector3(0f, height * 0.5f - 0.12f, 0f),
                new Vector3(0.24f, height * 0.5f + 0.12f, 0.24f), _rim, true);
            Prim(PrimitiveType.Cylinder, "PostCap", parent, basePos + new Vector3(0f, height + 0.005f, 0f), new Vector3(0.2f, 0.012f, 0.2f), _postCap);
            Prim(PrimitiveType.Cylinder, "PostRope", parent, basePos + new Vector3(0f, height * 0.62f, 0f), new Vector3(0.27f, 0.03f, 0.27f), _rope);
        }

        /// <summary>Wooden gallows on the raft's east side with a swinging lantern (warm point light) like the refs.</summary>
        private void BuildLanternGallows(int raft, Transform deck, float dir)
        {
            float hx = Story42Geometry.DeckHalfX;
            float lz = raft == Story42Geometry.RaftA ? Story42Geometry.DeckDepth - 0.45f : 1.55f;
            var root = new GameObject("LanternGallows").transform;
            root.SetParent(deck, false);
            root.localPosition = new Vector3(hx + 0.26f, 0f, dir * lz);

            Prim(PrimitiveType.Cylinder, "GallowsPost", root, new Vector3(0f, 0.85f, 0f), new Vector3(0.14f, 1.0f, 0.14f), _gallowsWood, true);
            Prim(PrimitiveType.Cube, "GallowsArm", root, new Vector3(0.3f, 1.78f, 0f), new Vector3(0.7f, 0.1f, 0.1f), _gallowsWood, true);
            var brace = Prim(PrimitiveType.Cube, "GallowsBrace", root, new Vector3(0.16f, 1.55f, 0f), new Vector3(0.42f, 0.07f, 0.07f), _gallowsWood);
            brace.localRotation = Quaternion.Euler(0f, 0f, 45f);
            Prim(PrimitiveType.Cylinder, "GallowsFoot", root, new Vector3(0f, 0.03f, 0f), new Vector3(0.26f, 0.05f, 0.26f), _iron);

            var swing = new GameObject("LanternSwing").transform;
            swing.SetParent(root, false);
            swing.localPosition = new Vector3(0.58f, 1.74f, 0f);
            _lanternSwing[raft] = swing;
            Prim(PrimitiveType.Cylinder, "LanternRope", swing, new Vector3(0f, -0.14f, 0f), new Vector3(0.02f, 0.14f, 0.02f), _rope);
            Prim(PrimitiveType.Cube, "LanternCap", swing, new Vector3(0f, -0.3f, 0f), new Vector3(0.2f, 0.05f, 0.2f), _iron);
            Prim(PrimitiveType.Cube, "LanternGlass", swing, new Vector3(0f, -0.44f, 0f), new Vector3(0.15f, 0.22f, 0.15f), _lanternGlass);
            Prim(PrimitiveType.Cube, "LanternBase", swing, new Vector3(0f, -0.57f, 0f), new Vector3(0.19f, 0.04f, 0.19f), _iron);

            var lightGo = new GameObject("LanternLight");
            lightGo.transform.SetParent(swing, false);
            lightGo.transform.localPosition = new Vector3(0f, -0.45f, 0f);
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = LanternColor;
            light.range = 4.6f;
            light.intensity = 1.45f;
            light.shadows = LightShadows.None;
            _lanternLights[raft] = light;
        }

        /// <summary>Glowing portal pad (frame, emissive inset, corner light rods, rising sparks, point light).</summary>
        private void BuildPortal(int raft, Transform pivot)
        {
            Vector2 local = raft == Story42Geometry.RaftA ? Story42Geometry.PortalPadLocalA : Story42Geometry.PortalPadLocalB;
            var root = new GameObject(raft == Story42Geometry.RaftA ? "S42_PortalA" : "S42_PortalB").transform;
            root.SetParent(pivot, false);
            root.localPosition = new Vector3(local.x, 0f, local.y);
            _padRoots[raft] = root;

            _padGlow[raft] = Emissive(PortalColor, 1.6f);
            const float size = 0.74f, bar = 0.08f;
            Prim(PrimitiveType.Cube, "PadBase", root, new Vector3(0f, -0.01f, 0f), new Vector3(size, 0.04f, size), _padDark);
            Prim(PrimitiveType.Cube, "PadFrameN", root, new Vector3(0f, 0.004f, (size - bar) * 0.5f), new Vector3(size, 0.04f, bar), _padFrame);
            Prim(PrimitiveType.Cube, "PadFrameS", root, new Vector3(0f, 0.004f, -(size - bar) * 0.5f), new Vector3(size, 0.04f, bar), _padFrame);
            Prim(PrimitiveType.Cube, "PadFrameE", root, new Vector3((size - bar) * 0.5f, 0.004f, 0f), new Vector3(bar, 0.04f, size), _padFrame);
            Prim(PrimitiveType.Cube, "PadFrameW", root, new Vector3(-(size - bar) * 0.5f, 0.004f, 0f), new Vector3(bar, 0.04f, size), _padFrame);
            Prim(PrimitiveType.Cube, "PadGlow", root, new Vector3(0f, 0.008f, 0f), new Vector3(size - bar * 2.4f, 0.02f, size - bar * 2.4f), _padGlow[raft]);
            var glyph = Prim(PrimitiveType.Cube, "PadGlyph", root, new Vector3(0f, 0.014f, 0f), new Vector3(0.24f, 0.02f, 0.24f), _padDark);
            glyph.localRotation = Quaternion.Euler(0f, 45f, 0f);
            Prim(PrimitiveType.Cube, "PadGlyphCore", root, new Vector3(0f, 0.02f, 0f), new Vector3(0.1f, 0.02f, 0.1f), _padGlow[raft])
                .localRotation = Quaternion.Euler(0f, 45f, 0f);

            for (int cx = -1; cx <= 1; cx += 2)
            {
                for (int cz = -1; cz <= 1; cz += 2)
                {
                    Prim(PrimitiveType.Cylinder, "LightRod", root, new Vector3(cx * (size * 0.5f - 0.05f), 0.24f, cz * (size * 0.5f - 0.05f)),
                        new Vector3(0.04f, 0.24f, 0.04f), _padGlow[raft]);
                }
            }
            for (int k = 0; k < SparksPerPad; k++)
            {
                var spark = Prim(PrimitiveType.Cube, "Spark", root, new Vector3(0f, 0.1f, 0f), new Vector3(0.05f, 0.05f, 0.05f), _padGlow[raft]);
                spark.localRotation = Quaternion.Euler(45f, k * 30f, 45f);
                _sparks[raft * SparksPerPad + k] = spark;
            }

            var lightGo = new GameObject("PortalLight");
            lightGo.transform.SetParent(root, false);
            lightGo.transform.localPosition = new Vector3(0f, 0.55f, 0f);
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = PortalColor;
            light.range = 2.2f;
            light.intensity = 0.75f;
            light.shadows = LightShadows.None;
            _padLights[raft] = light;
        }

        /// <summary>Visual root of a portal pad (tests / debugging).</summary>
        public Transform PortalVisual(int raft) => raft == Story42Geometry.RaftA ? _padRoots[0] : _padRoots[1];

        private Transform Prim(PrimitiveType type, string name, Transform parent, Vector3 localPos, Vector3 localScale, Material mat, bool castShadows = false)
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
                r.shadowCastingMode = castShadows ? UnityEngine.Rendering.ShadowCastingMode.On : UnityEngine.Rendering.ShadowCastingMode.Off;
                if (mat != null) r.sharedMaterial = mat;
            }
            return go.transform;
        }

        private Material Plain(Color c, float smoothness = 0.25f)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S42Rig_Plain" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", smoothness);
            _ownedMaterials.Add(m);
            return m;
        }

        private Material Emissive(Color c, float intensity)
        {
            if (_shader == null) return null;
            var m = new Material(_shader) { name = "S42Rig_Glow" };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", 0.55f);
            m.EnableKeyword("_EMISSION");
            m.SetColor(EmissionColorId, c * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _ownedMaterials.Add(m);
            return m;
        }

        /// <summary>Destroys the materials this rig created (called from OnDestroy; EditMode tests call it directly).</summary>
        public void ReleaseMaterials()
        {
            for (int i = 0; i < _ownedMaterials.Count; i++)
            {
                var m = _ownedMaterials[i];
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _ownedMaterials.Clear();
        }

        private void OnDestroy() => ReleaseMaterials();
    }
}
