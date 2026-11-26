using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Story 4-3 conveyor gimmick. The 38 belt counters (s43_belt_00..37) form one closed clockwise loop around the
    /// kitchen; every <see cref="Story43Geometry.TickInterval"/> seconds the rig computes one train step with
    /// <see cref="Story43Geometry.ComputeMoves"/> and applies exactly those moves with <see cref="World4RigUtil.TryShiftItem"/>
    /// (head of each run first, so nothing is overwritten), then glides each moved item view from its old cell to
    /// its new one. Items held by chefs are not on a station, so they are never touched. A burning or inactive belt
    /// cell is frozen (it neither moves nor accepts). The floor is static (belt cells are stations), so walkability
    /// is always <see cref="Story43Geometry.IsWalkableAtRest"/>.
    /// Owns the moving belt visuals: a rubber belt slab and two scrolling chevron decals per cell that step with the
    /// items (<see cref="Story43Geometry.BeltTravel"/>) and turn the corner on the four corner cells.
    /// Works with director / catalog / stations all null (EditMode tests): unbound cells then carry integer test
    /// tokens (<see cref="SetVirtualItemForTest"/>) through the same move list.
    /// </summary>
    public sealed class Story43Rig : MonoBehaviour, IKitchenDynamicRig
    {
        public const int ChevronsPerCell = 2;
        private const int N = Story43Geometry.BeltCount;
        private const int MaxTicksPerStep = 6;
        private const float SlabTopY = 0.818f;
        private const float SlabSize = 0.70f;
        private const float ChevronSpan = 0.62f;

        public float Elapsed { get; private set; }
        public int TickCount { get; private set; }
        public int LastMoveCount { get; private set; }
        public int TotalMoves { get; private set; }
        public int BoundBeltStations { get; private set; }
        public int ChevronCount => _chevronCount;
        public int ActiveGlides { get; private set; }

        private KitchenMatchDirector _director;
        private Oc2AssetCatalog _catalog;
        private Func<float, float, bool> _walkable;
        private bool _built;

        private readonly KitchenStation[] _belt = new KitchenStation[N];
        private readonly bool[] _occupied = new bool[N];
        private readonly bool[] _frozen = new bool[N];
        private readonly int[] _moves = new int[N];
        private readonly int[] _virtual = new int[N];
        // Mirrored scratch for reversed-direction ticks (Final QA step 3).
        private readonly bool[] _occRev = new bool[N];
        private readonly bool[] _frozenRev = new bool[N];
        private readonly int[] _movesRev = new int[N];
        private float _lastRawTravel;
        private float _chevronTravel;

        // Item glides, indexed by destination cell.
        private readonly KitchenItemView[] _glideView = new KitchenItemView[N];
        private readonly Vector3[] _glideOffset = new Vector3[N];
        private readonly Quaternion[] _glideRot = new Quaternion[N];
        private readonly float[] _glideStart = new float[N];

        private readonly Transform[] _chevrons = new Transform[N * ChevronsPerCell];
        private readonly Vector3[] _cellCentre = new Vector3[N];
        private readonly Vector3[] _inDir = new Vector3[N];
        private readonly Vector3[] _outDir = new Vector3[N];
        private readonly Quaternion[] _inRot = new Quaternion[N];
        private readonly Quaternion[] _outRot = new Quaternion[N];
        private int _chevronCount;
        private float _lastTravel = -1f;

        private readonly List<Material> _ownedMaterials = new List<Material>();
        private Transform _visualRoot;

        private Func<float, float, bool> Walkable => _walkable ??= Story43Geometry.IsWalkableAtRest;

        public void Initialize(KitchenMatchDirector director, Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            _director = director;
            _catalog = catalog;
            _ = Walkable;

            Array.Clear(_belt, 0, N);
            BoundBeltStations = 0;
            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    int idx = Story43Geometry.BeltIndexFromId(st.Spec.stationId);
                    if (idx < 0 || _belt[idx] != null) continue;
                    _belt[idx] = st;
                    BoundBeltStations++;
                }
            }

            for (int i = 0; i < N; i++)
            {
                Vector2 c = Story43Geometry.BeltCell(i);
                Vector2 o = Story43Geometry.FlowDirection(i);
                Vector2 n = Story43Geometry.FlowDirection(Story43Geometry.PrevIndex(i));
                _cellCentre[i] = new Vector3(c.x, 0f, c.y);
                _outDir[i] = new Vector3(o.x, 0f, o.y);
                _inDir[i] = new Vector3(n.x, 0f, n.y);
                _outRot[i] = Quaternion.LookRotation(_outDir[i], Vector3.up);
                _inRot[i] = Quaternion.LookRotation(_inDir[i], Vector3.up);
            }

            if (!_built)
            {
                BuildBeltVisuals();
                _built = true;
            }

            Elapsed = 0f;
            TickCount = 0;
            LastMoveCount = 0;
            TotalMoves = 0;
            Array.Clear(_virtual, 0, N);
            Array.Clear(_glideView, 0, N);
            _lastTravel = -1f;
            _lastRawTravel = 0f;
            _chevronTravel = 0f;
            UpdateChevrons();
        }

        // ------------------------------------------------------------------ IKitchenDynamicRig

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (dt > 0f) Elapsed += dt;

            int target = Story43Geometry.TicksCompletedAt(Elapsed);
            int guard = 0;
            while (TickCount < target && guard < MaxTicksPerStep)
            {
                TickCount++;
                guard++;
                AdvanceBelt(Story43Geometry.TickTime(TickCount));
            }
            if (TickCount < target) TickCount = target; // drop ticks lost to a long hitch

            // Chevron flow follows the signed travel: when the belt reverses, the
            // decals run backwards from exactly where they were.
            float rawTravel = Story43Geometry.BeltTravel(Elapsed);
            _chevronTravel += (rawTravel - _lastRawTravel) * Story43Geometry.DirectionAt(Elapsed);
            _lastRawTravel = rawTravel;

            UpdateGlides();
            UpdateChevrons();
            KeepChefsOnFloor(chefs);
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius) =>
            World4RigUtil.SlideClamp(prevPos, nextPos, Walkable);

        public bool IsWalkable(Vector3 worldPos) => Story43Geometry.IsWalkableAtRest(worldPos.x, worldPos.z);

        public Transform GetSurfaceParent(Vector3 worldPos) => null;

        // ------------------------------------------------------------------ test seams

        /// <summary>Token on an unbound belt cell (0 = empty). Only cells without a station carry tokens.</summary>
        public int VirtualItemAt(int beltIndex) => _virtual[((beltIndex % N) + N) % N];

        public void SetVirtualItemForTest(int beltIndex, int token)
        {
            int i = ((beltIndex % N) + N) % N;
            if (_belt[i] == null) _virtual[i] = Mathf.Max(0, token);
        }

        public bool IsBeltCellBound(int beltIndex) => _belt[((beltIndex % N) + N) % N] != null;

        public Transform GetChevron(int index) => index >= 0 && index < _chevronCount ? _chevrons[index] : null;

        // ------------------------------------------------------------------ belt

        private void AdvanceBelt(float tickTime)
        {
            for (int i = 0; i < N; i++)
            {
                var st = _belt[i];
                if (st != null)
                {
                    _occupied[i] = st.ItemView != null;
                    _frozen[i] = st.IsOnFire || !st.isActiveAndEnabled;
                }
                else
                {
                    _occupied[i] = _virtual[i] != 0;
                    _frozen[i] = false;
                }
            }

            int applied = 0;
            if (Story43Geometry.DirectionAt(tickTime) > 0)
            {
                int count = Story43Geometry.ComputeMoves(_occupied, _frozen, _moves);
                for (int m = 0; m < count; m++)
                {
                    int from = _moves[m];
                    if (ApplyMove(from, Story43Geometry.NextIndex(from), tickTime)) applied++;
                }
            }
            else
            {
                // Reversed (Final QA step 3): mirror the loop, compute the forward
                // train step in mirrored space, then map each move back — mirrored
                // index r is cell N-1-r, so a mirrored step r → r+1 is the real
                // step (N-1-r) → (N-2-r).
                for (int i = 0; i < N; i++)
                {
                    _occRev[i] = _occupied[N - 1 - i];
                    _frozenRev[i] = _frozen[N - 1 - i];
                }
                int count = Story43Geometry.ComputeMoves(_occRev, _frozenRev, _movesRev);
                for (int m = 0; m < count; m++)
                {
                    int rFrom = _movesRev[m];
                    int from = N - 1 - rFrom;
                    int to = N - 1 - Story43Geometry.NextIndex(rFrom);
                    if (ApplyMove(from, to, tickTime)) applied++;
                }
            }

            LastMoveCount = applied;
            TotalMoves += applied;
        }

        /// <summary>Applies one belt step from cell <paramref name="from"/> to cell
        /// <paramref name="to"/>; false when the pair cannot exchange (bound/unbound
        /// mix or a failed shift) — the cell behind then finds its destination
        /// occupied, so nothing is ever overwritten.</summary>
        private bool ApplyMove(int from, int to, float tickTime)
        {
            var a = _belt[from];
            var b = _belt[to];
            if (a != null && b != null)
            {
                var view = a.ItemView;
                Vector3 startPos = view != null ? view.transform.position : Vector3.zero;
                Quaternion startRot = view != null ? view.transform.rotation : Quaternion.identity;
                if (!World4RigUtil.TryShiftItem(a, b)) return false;
                BeginGlide(from, to, view, startPos, startRot, tickTime);
                return true;
            }
            if (a == null && b == null)
            {
                if (_virtual[from] == 0 || _virtual[to] != 0) return false;
                _virtual[to] = _virtual[from];
                _virtual[from] = 0;
                return true;
            }
            return false;
        }

        private void BeginGlide(int from, int to, KitchenItemView view, Vector3 startPos, Quaternion startRot, float tickTime)
        {
            if (_glideView[from] == view) _glideView[from] = null;
            if (view == null) return;
            Transform t = view.transform;
            Transform parent = t.parent;
            if (parent == null) return;

            _glideView[to] = view;
            _glideOffset[to] = parent.InverseTransformPoint(startPos);
            _glideRot[to] = Quaternion.Inverse(parent.rotation) * startRot;
            _glideStart[to] = tickTime;
            ApplyGlide(to);
        }

        private void UpdateGlides()
        {
            int active = 0;
            for (int i = 0; i < N; i++)
            {
                if (_glideView[i] == null) continue;
                var st = _belt[i];
                if (st == null || st.ItemView != _glideView[i])
                {
                    _glideView[i] = null; // picked up, replaced or destroyed
                    continue;
                }
                if (ApplyGlide(i)) active++;
            }
            ActiveGlides = active;
        }

        /// <summary>Positions the gliding view on cell <paramref name="i"/>; returns false once it has landed.</summary>
        private bool ApplyGlide(int i)
        {
            var view = _glideView[i];
            if (view == null) return false;
            Transform t = view.transform;
            float k = Story43Geometry.SlideProgress(Elapsed - _glideStart[i]);
            if (k >= 1f)
            {
                t.localPosition = Vector3.zero;
                t.localRotation = Quaternion.identity;
                _glideView[i] = null;
                return false;
            }
            t.localPosition = _glideOffset[i] * (1f - k);
            t.localRotation = Quaternion.Slerp(_glideRot[i], Quaternion.identity, k);
            return true;
        }

        private void KeepChefsOnFloor(IList<ChefController> chefs)
        {
            if (chefs == null) return;
            var walkable = Walkable;
            for (int i = 0; i < chefs.Count; i++)
            {
                var c = chefs[i];
                if (c == null) continue;
                Vector3 p = c.transform.position;
                if (walkable(p.x, p.z)) continue;
                Vector3 q = World4RigUtil.NearestWalkable(p, walkable);
                c.transform.position = new Vector3(q.x, p.y, q.z);
            }
        }

        // ------------------------------------------------------------------ visuals

        private void BuildBeltVisuals()
        {
            _visualRoot = new GameObject("S43_BeltVisuals").transform;
            _visualRoot.SetParent(transform, false);
            _visualRoot.position = Vector3.zero;
            _visualRoot.rotation = Quaternion.identity;

            Material slabMat = _catalog != null && _catalog.conveyorBeltMat != null
                ? _catalog.conveyorBeltMat
                : OwnedMaterial(new Color(0.17f, 0.19f, 0.20f), 0.18f, Color.black);
            Material seamMat = OwnedMaterial(new Color(0.10f, 0.11f, 0.12f), 0.1f, Color.black);
            Material chevronMat = OwnedMaterial(new Color(0.95f, 0.76f, 0.30f), 0.35f, new Color(0.55f, 0.38f, 0.08f));

            for (int i = 0; i < N; i++)
            {
                Vector3 c = _cellCentre[i];
                var cell = new GameObject($"S43_BeltCell_{i:00}").transform;
                cell.SetParent(_visualRoot, false);
                cell.localPosition = new Vector3(c.x, 0f, c.z);

                Prim("BeltSlab", cell, new Vector3(0f, SlabTopY - 0.006f, 0f), new Vector3(SlabSize, 0.012f, SlabSize), Quaternion.identity, slabMat);
                // Dark seam on the edge an item enters from, so the cell boundaries read as belt segments.
                Vector3 seamPos = -_inDir[i] * (SlabSize * 0.5f - 0.015f);
                Prim("BeltSeam", cell, new Vector3(seamPos.x, SlabTopY + 0.0005f, seamPos.z), new Vector3(SlabSize, 0.002f, 0.03f), _inRot[i], seamMat);

                for (int j = 0; j < ChevronsPerCell; j++)
                {
                    var root = new GameObject($"Chevron_{j}").transform;
                    root.SetParent(_visualRoot, false);
                    BuildChevron(root, chevronMat);
                    _chevrons[_chevronCount++] = root;
                }
            }
        }

        /// <summary>A flat "&gt;" decal pointing along local +Z (two thin arms meeting at the tip).</summary>
        private void BuildChevron(Transform root, Material mat)
        {
            const float arm = 0.19f;
            const float tipZ = 0.06f;
            float h = arm * 0.5f * 0.7071f;
            Prim("ArmL", root, new Vector3(-h, 0f, tipZ - h), new Vector3(0.05f, 0.003f, arm), Quaternion.Euler(0f, 45f, 0f), mat);
            Prim("ArmR", root, new Vector3(h, 0f, tipZ - h), new Vector3(0.05f, 0.003f, arm), Quaternion.Euler(0f, -45f, 0f), mat);
        }

        /// <summary>Places every chevron from <see cref="Story43Geometry.BeltTravel"/> (no-op while the belt holds still).</summary>
        private void UpdateChevrons()
        {
            if (_chevronCount == 0) return;
            float travel = _chevronTravel;
            if (Mathf.Abs(travel - _lastTravel) < 1e-5f) return;
            _lastTravel = travel;
            bool reversed = Story43Geometry.DirectionAt(Elapsed) < 0;

            float y = SlabTopY + 0.003f;
            for (int i = 0; i < N; i++)
            {
                for (int j = 0; j < ChevronsPerCell; j++)
                {
                    var t = _chevrons[i * ChevronsPerCell + j];
                    if (t == null) continue;
                    float s = Mathf.Repeat(travel + (float)j / ChevronsPerCell, 1f) - 0.5f; // -0.5 .. 0.5 across the cell
                    bool outgoing = s >= 0f;
                    Vector3 dir = outgoing ? _outDir[i] : _inDir[i];
                    Vector3 p = _cellCentre[i] + dir * (s * ChevronSpan);
                    t.localPosition = new Vector3(p.x, y, p.z);
                    t.localRotation = (outgoing != reversed) ? _outRot[i] : _inRot[i];
                    float fade = Mathf.Clamp01((0.5f - Mathf.Abs(s)) / 0.14f);
                    t.localScale = new Vector3(fade, 1f, fade);
                }
            }
        }

        private Transform Prim(string name, Transform parent, Vector3 localPos, Vector3 localScale, Quaternion localRot, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            var col = go.GetComponent<Collider>();
            if (col != null)
            {
                col.enabled = false;
                if (Application.isPlaying) Destroy(col); else DestroyImmediate(col);
            }
            var t = go.transform;
            t.SetParent(parent, false);
            t.localPosition = localPos;
            t.localRotation = localRot;
            t.localScale = localScale;
            var r = go.GetComponent<Renderer>();
            if (r != null)
            {
                if (mat != null) r.sharedMaterial = mat;
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            }
            return t;
        }

        private Material OwnedMaterial(Color color, float smoothness, Color emission)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            if (shader == null) return null;
            var m = new Material(shader) { name = "S43_BeltMat" };
            m.SetColor("_BaseColor", color);
            m.SetColor("_Color", color);
            m.SetFloat("_Smoothness", smoothness);
            if (emission.maxColorComponent > 0f)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", emission);
            }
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
