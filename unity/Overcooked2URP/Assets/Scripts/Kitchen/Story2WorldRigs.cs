using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    internal static class Oc2RigMath
    {
        public static readonly Quaternion ZUpToYUp180 = Quaternion.Euler(0f, 180f, 0f) * Quaternion.Euler(-90f, 0f, 0f);

        public static float SampleSteppedCycle(float t, float minVal, float maxVal, float travelSec, float holdSec)
        {
            float half = travelSec + holdSec;
            float period = half * 2f;
            float u = Mathf.Repeat(t, period);
            if (u < travelSec) return Mathf.SmoothStep(minVal, maxVal, u / travelSec);
            if (u < half) return maxVal;
            if (u < half + travelSec) return Mathf.SmoothStep(maxVal, minVal, (u - half) / travelSec);
            return minVal;
        }

        public static void StripCollidersAndEnsureUrp(GameObject root, Material fallback)
        {
            if (root == null) return;
            Shader urpLit = Shader.Find("Universal Render Pipeline/Lit");
            foreach (var c in root.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool chg = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null)
                    {
                        if (fallback != null) { mats[i] = fallback; chg = true; }
                    }
                    else if (m.shader == null || !m.shader.name.Contains("Universal Render Pipeline"))
                    {
                        if (urpLit != null)
                        {
                            var instMat = new Material(urpLit) { name = m.name + "_URP" };
                            if (m.HasProperty("_Color")) instMat.SetColor("_BaseColor", m.GetColor("_Color"));
                            if (m.HasProperty("_MainTex") && m.GetTexture("_MainTex") != null) instMat.SetTexture("_BaseMap", m.GetTexture("_MainTex"));
                            instMat.SetFloat("_Smoothness", 0.35f);
                            mats[i] = instMat;
                            chg = true;
                        }
                        else if (fallback != null)
                        {
                            mats[i] = fallback;
                            chg = true;
                        }
                    }
                }
                if (chg) r.sharedMaterials = mats;
            }
        }

        public static GameObject CreateSlab(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            if (mat != null) go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }
    }

    /// <summary>
    /// Story 2-1 drifting upper Prep Raft + fixed lower Cook Raft using Story21RiverRafts.fbx.
    /// </summary>
    public sealed class Story21RiverRaftRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform PrepRaftPivot { get; private set; }
        public Transform CookRaftPivot { get; private set; }
        public float PrepRaftX { get; private set; }
        public float PrepRaftZ { get; private set; } = 2.05f;

        private float _elapsed;
        private bool _frozenForTest;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            PrepRaftPivot = new GameObject("S21_PrepRaftPivot").transform;
            PrepRaftPivot.SetParent(transform, false);
            CookRaftPivot = new GameObject("S21_CookRaftPivot").transform;
            CookRaftPivot.SetParent(transform, false);

            if (catalog != null && catalog.story21RiverRaftsFbx != null)
            {
                var inst = Instantiate(catalog.story21RiverRaftsFbx, transform);
                inst.name = "Story21RaftsInstance";
                inst.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                Oc2RigMath.StripCollidersAndEnsureUrp(inst, catalog.bistroOakFloorMat);

                var prep = inst.transform.Find("S21_PrepRaft");
                if (prep != null) prep.SetParent(PrepRaftPivot, true);
                var cook = inst.transform.Find("S21_CookRaft");
                if (cook != null) cook.SetParent(CookRaftPivot, true);
                Destroy(inst);
            }
            else
            {
                Oc2RigMath.CreateSlab(PrepRaftPivot, "FallbackPrepRaft", new Vector3(0f, -0.08f, 2.05f), new Vector3(5.6f, 0.16f, 2.1f), catalog?.bistroOakFloorMat);
                Oc2RigMath.CreateSlab(CookRaftPivot, "FallbackCookRaft", new Vector3(0f, -0.08f, -1.55f), new Vector3(6.3f, 0.16f, 2.8f), catalog?.bistroOakFloorMat);
            }

            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    bool onPrep = id.StartsWith("s21_prep_") || id.StartsWith("s21_board_");
                    st.transform.SetParent(onPrep ? PrepRaftPivot : CookRaftPivot, true);
                }
            }

            _elapsed = 0f;
            EvaluatePose(0f, out float x, out float z);
            PrepRaftX = x;
            PrepRaftZ = z;
            ApplyPivot();
        }

        public void SetFrozenPosesForTest(float x, float z)
        {
            _frozenForTest = true;
            PrepRaftX = x;
            PrepRaftZ = z;
            ApplyPivot();
        }

        public void ResumeMotion() => _frozenForTest = false;

        private static void EvaluatePose(float t, out float x, out float z)
        {
            x = Oc2RigMath.SampleSteppedCycle(t + 4.0f, -1.35f, 1.35f, 6.5f, 1.5f);
            z = Oc2RigMath.SampleSteppedCycle(t + 1.0f, 1.95f, 2.55f, 4.0f, 1.2f);
        }

        private void ApplyPivot()
        {
            if (PrepRaftPivot != null)
                PrepRaftPivot.localPosition = new Vector3(PrepRaftX, 0f, PrepRaftZ - 2.05f);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_frozenForTest) return;
            float prevX = PrepRaftX;
            float prevZ = PrepRaftZ;
            _elapsed += dt;
            EvaluatePose(_elapsed, out float nx, out float nz);
            float dx = nx - prevX;
            float dz = nz - prevZ;
            PrepRaftX = nx;
            PrepRaftZ = nz;
            ApplyPivot();

            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var c = chefs[i];
                if (c == null) continue;
                Vector3 p = c.transform.position;
                if (p.z > 0.2f)
                {
                    p.x += dx;
                    p.z += dz;
                    c.transform.position = p;
                }
            }
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (prevPos.z > 0.2f)
            {
                nextPos.x = Mathf.Clamp(nextPos.x, PrepRaftX - 2.48f, PrepRaftX + 2.48f);
                nextPos.z = Mathf.Clamp(nextPos.z, PrepRaftZ - 0.85f, PrepRaftZ + 0.85f);
            }
            else
            {
                nextPos.x = Mathf.Clamp(nextPos.x, -2.92f, 2.92f);
                nextPos.z = Mathf.Clamp(nextPos.z, -2.70f, -0.35f);
            }
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos) =>
            Oc2CourseData.IsStory21RaftWalkable(worldPos.x, worldPos.z, PrepRaftX, PrepRaftZ);

        public Transform GetSurfaceParent(Vector3 worldPos) =>
            worldPos.z > 0.2f ? PrepRaftPivot : CookRaftPivot;
    }

    /// <summary>
    /// Story 2-2 3-Deck Sky Gondolas (ServeDeck fixed, PrepDeck Z-oscillating, CookDeck fixed).
    /// </summary>
    public sealed class Story22SkyGondolaRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform ServeDeckPivot { get; private set; }
        public Transform PrepDeckPivot { get; private set; }
        public Transform CookDeckPivot { get; private set; }
        public float PrepDeckZ { get; private set; } = -0.70f;

        private float _elapsed;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            ServeDeckPivot = new GameObject("S22_ServeDeckPivot").transform;
            ServeDeckPivot.SetParent(transform, false);
            PrepDeckPivot = new GameObject("S22_PrepDeckPivot").transform;
            PrepDeckPivot.SetParent(transform, false);
            CookDeckPivot = new GameObject("S22_CookDeckPivot").transform;
            CookDeckPivot.SetParent(transform, false);

            if (catalog != null && catalog.story22SkyGondolasFbx != null)
            {
                var inst = Instantiate(catalog.story22SkyGondolasFbx, transform);
                inst.name = "Story22GondolasInstance";
                inst.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                Oc2RigMath.StripCollidersAndEnsureUrp(inst, catalog.balloonDeckMat);

                inst.transform.Find("S22_ServeDeck")?.SetParent(ServeDeckPivot, true);
                inst.transform.Find("S22_PrepDeck")?.SetParent(PrepDeckPivot, true);
                inst.transform.Find("S22_CookDeck")?.SetParent(CookDeckPivot, true);
                Destroy(inst);
            }
            else
            {
                Oc2RigMath.CreateSlab(ServeDeckPivot, "FallbackS22Serve", new Vector3(-4.20f, -0.08f, -0.70f), new Vector3(2.8f, 0.16f, 2.8f), catalog?.balloonDeckMat);
                Oc2RigMath.CreateSlab(PrepDeckPivot, "FallbackS22Prep", new Vector3(-1.40f, -0.08f, -0.70f), new Vector3(2.8f, 0.16f, 2.8f), catalog?.balloonDeckMat);
                Oc2RigMath.CreateSlab(CookDeckPivot, "FallbackS22Cook", new Vector3(2.45f, -0.08f, 0.35f), new Vector3(4.9f, 0.16f, 4.9f), catalog?.balloonDeckMat);
            }

            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    if (id.StartsWith("s22_serve_") || id == "s22_serving" || id == "s22_crate_beef" || id == "s22_crate_pasta")
                        st.transform.SetParent(ServeDeckPivot, true);
                    else if (id.StartsWith("s22_prep_"))
                        st.transform.SetParent(PrepDeckPivot, true);
                    else
                        st.transform.SetParent(CookDeckPivot, true);
                }
            }

            _elapsed = 0f;
            PrepDeckZ = EvaluatePrepZ(0f);
            ApplyPivot();
        }

        private static float EvaluatePrepZ(float t) =>
            Oc2RigMath.SampleSteppedCycle(t + 3.5f, -0.70f, 0.70f, 5.2f, 2.2f);

        private void ApplyPivot()
        {
            if (PrepDeckPivot != null)
                PrepDeckPivot.localPosition = new Vector3(0f, 0f, PrepDeckZ + 0.70f);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            float prevZ = PrepDeckZ;
            _elapsed += dt;
            float nz = EvaluatePrepZ(_elapsed);
            float dz = nz - prevZ;
            PrepDeckZ = nz;
            ApplyPivot();

            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var c = chefs[i];
                if (c == null) continue;
                Vector3 p = c.transform.position;
                if (p.x >= -2.76f && p.x <= 0.02f)
                {
                    p.z += dz;
                    c.transform.position = p;
                }
            }
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (!IsWalkable(nextPos))
            {
                if (prevPos.x < -2.78f && nextPos.x >= -2.78f) nextPos.x = -2.82f;
                else if (prevPos.x > -0.02f && nextPos.x <= -0.02f) nextPos.x = 0.02f;
                else if (prevPos.x >= -2.78f && prevPos.x <= -0.02f)
                {
                    nextPos.x = Mathf.Clamp(nextPos.x, -2.74f, -0.06f);
                    nextPos.z = Mathf.Clamp(nextPos.z, PrepDeckZ - 1.18f, PrepDeckZ + 1.18f);
                    return nextPos;
                }
                if (nextPos.x < -2.78f)
                {
                    nextPos.x = Mathf.Clamp(nextPos.x, -5.36f, -2.84f);
                    nextPos.z = Mathf.Clamp(nextPos.z, -1.88f, 0.48f);
                }
                else
                {
                    nextPos.x = Mathf.Clamp(nextPos.x, 0.04f, 4.66f);
                    nextPos.z = Mathf.Clamp(nextPos.z, -1.88f, 2.58f);
                }
            }
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            float x = worldPos.x, z = worldPos.z;
            if (x >= -5.38f && x <= -2.82f && z >= -1.90f && z <= 0.50f) return true;
            if (x >= -2.76f && x <= -0.04f && Mathf.Abs(z - PrepDeckZ) <= 1.20f) return true;
            if (x >= 0.02f && x <= 4.68f && z >= -1.90f && z <= 2.60f) return true;
            // Seam crossing overlaps
            if (x > -2.82f && x < -2.76f) return z >= -1.90f && z <= 0.50f && Mathf.Abs(z - PrepDeckZ) <= 1.15f;
            if (x > -0.04f && x < 0.02f) return Mathf.Abs(z - PrepDeckZ) <= 1.15f && z >= -1.90f && z <= 2.60f;
            return false;
        }

        public Transform GetSurfaceParent(Vector3 worldPos)
        {
            if (worldPos.x < -2.78f) return ServeDeckPivot;
            if (worldPos.x <= 0.02f) return PrepDeckPivot;
            return CookDeckPivot;
        }
    }

    /// <summary>
    /// Story 2-3 Left & Right Fixed Balloons + Bottom Horizontal Shuttle Service Basket.
    /// </summary>
    public sealed class Story23ShuttleRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform LeftDeckPivot { get; private set; }
        public Transform RightDeckPivot { get; private set; }
        public Transform ShuttlePivot { get; private set; }
        public float ShuttleX { get; private set; }

        private float _elapsed;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            LeftDeckPivot = new GameObject("S23_LeftDeckPivot").transform;
            LeftDeckPivot.SetParent(transform, false);
            RightDeckPivot = new GameObject("S23_RightDeckPivot").transform;
            RightDeckPivot.SetParent(transform, false);
            ShuttlePivot = new GameObject("S23_ShuttlePivot").transform;
            ShuttlePivot.SetParent(transform, false);

            BuildBalloonDeck(LeftDeckPivot, "S23_LeftDeck", new Vector3(-3.50f, 0f, 0.35f), new Vector2(4.2f, 4.2f), catalog);
            BuildBalloonDeck(RightDeckPivot, "S23_RightDeck", new Vector3(3.15f, 0f, 0.70f), new Vector2(4.9f, 4.9f), catalog);

            if (catalog != null && catalog.story23ShuttleBasketFbx != null)
            {
                var sh = Instantiate(catalog.story23ShuttleBasketFbx, ShuttlePivot);
                sh.name = "S23_ShuttleBasketVisual";
                sh.transform.localPosition = new Vector3(0f, 0.05f, -3.05f);
                sh.transform.localRotation = Oc2RigMath.ZUpToYUp180;
                Oc2RigMath.StripCollidersAndEnsureUrp(sh, catalog.balloonDeckMat);
            }
            else
            {
                Oc2RigMath.CreateSlab(ShuttlePivot, "FallbackShuttle", new Vector3(0f, -0.10f, -3.05f), new Vector3(4.1f, 0.24f, 2.68f), catalog?.balloonDeckMat);
            }

            // Add checkered outdoor dining set & caramel diner on the moving shuttle terrace
            if (catalog != null && catalog.story23DiningCheckeredFbx != null)
            {
                var din = Instantiate(catalog.story23DiningCheckeredFbx, ShuttlePivot);
                din.name = "S23_DiningSet";
                din.transform.localPosition = new Vector3(0.35f, 0.01f, -3.45f);
                din.transform.localRotation = Oc2RigMath.ZUpToYUp180;
                din.transform.localScale = Vector3.one * 0.85f;
                Oc2RigMath.StripCollidersAndEnsureUrp(din, catalog.royalRunnerMat);
            }
            if (catalog != null && catalog.seatedCaramelVisitorFbx != null)
            {
                var vis = Instantiate(catalog.seatedCaramelVisitorFbx, ShuttlePivot);
                vis.name = "S23_ShuttleVisitor";
                vis.transform.localPosition = new Vector3(-0.78f, 0.01f, -3.45f);
                vis.transform.localRotation = Quaternion.Euler(0f, 90f, 0f);
                vis.transform.localScale = Vector3.one * 0.84f;
                Oc2RigMath.StripCollidersAndEnsureUrp(vis, catalog.crispPlateMat);
                foreach (var a in vis.GetComponentsInChildren<Animator>(true))
                {
                    if (catalog.dinerAnimatorController != null) a.runtimeAnimatorController = catalog.dinerAnimatorController;
                }
                Oc2DinerLifeController.Attach(vis, catalog.dinerAnimatorController, 0.15f);
            }

            // Kid visitor rides the same shuttle terrace, standing across the
            // dining set from the seated caramel guest (kid rig idles at Speed 0,
            // so the terrace motion carries it between the two decks).
            if (catalog != null && catalog.kidVisitorFbx != null)
            {
                var kid = Instantiate(catalog.kidVisitorFbx, ShuttlePivot);
                kid.name = "S23_ShuttleKidVisitor";
                kid.transform.localPosition = new Vector3(1.30f, 0.01f, -3.45f);
                kid.transform.localRotation = Quaternion.Euler(0f, -90f, 0f);
                Oc2RigMath.StripCollidersAndEnsureUrp(kid, catalog.crispPlateMat);
                foreach (var a in kid.GetComponentsInChildren<Animator>(true))
                {
                    if (catalog.kidVisitorAnimatorController != null) a.runtimeAnimatorController = catalog.kidVisitorAnimatorController;
                }
                Oc2DinerLifeController.Attach(kid, catalog.kidVisitorAnimatorController, 0.55f);
            }

            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    if (id.StartsWith("s23_shuttle_")) st.transform.SetParent(ShuttlePivot, true);
                    else if (st.Spec.position.x < 0f) st.transform.SetParent(LeftDeckPivot, true);
                    else st.transform.SetParent(RightDeckPivot, true);
                }
            }

            _elapsed = 0f;
            ShuttleX = EvaluateShuttleX(0f);
            ApplyPivot();
        }

        private static void BuildBalloonDeck(Transform parent, string name, Vector3 center, Vector2 size, Oc2AssetCatalog catalog)
        {
            Oc2RigMath.CreateSlab(parent, name, center + new Vector3(0f, -0.08f, 0f), new Vector3(size.x, 0.16f, size.y), catalog?.balloonDeckMat);
            Oc2RigMath.CreateSlab(parent, $"{name}_Skirt", center + new Vector3(0f, -0.34f, 0f), new Vector3(size.x - 0.12f, 0.38f, size.y - 0.12f), catalog?.counterTimberMat);
            float hx = size.x * 0.5f + 0.08f;
            float hz = size.y * 0.5f + 0.08f;
            Oc2RigMath.CreateSlab(parent, $"{name}_RimN", center + new Vector3(0f, 0.42f, hz), new Vector3(size.x + 0.2f, 0.08f, 0.10f), catalog?.brassGoldMat);
            Oc2RigMath.CreateSlab(parent, $"{name}_RimW", center + new Vector3(-hx, 0.42f, 0f), new Vector3(0.10f, 0.08f, size.y + 0.2f), catalog?.brassGoldMat);
            Oc2RigMath.CreateSlab(parent, $"{name}_RimE", center + new Vector3(hx, 0.42f, 0f), new Vector3(0.10f, 0.08f, size.y + 0.2f), catalog?.brassGoldMat);
        }

        private static float EvaluateShuttleX(float t) =>
            Oc2RigMath.SampleSteppedCycle(t + 3.0f, -2.90f, 2.55f, 5.5f, 2.5f);

        private void ApplyPivot()
        {
            if (ShuttlePivot != null)
                ShuttlePivot.localPosition = new Vector3(ShuttleX, 0f, 0f);
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            ShuttleX = EvaluateShuttleX(_elapsed);
            ApplyPivot();
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (prevPos.x < 0f)
            {
                nextPos.x = Mathf.Clamp(nextPos.x, -5.32f, -1.68f);
                nextPos.z = Mathf.Clamp(nextPos.z, -1.52f, 2.18f);
            }
            else
            {
                nextPos.x = Mathf.Clamp(nextPos.x, 0.96f, 5.32f);
                nextPos.z = Mathf.Clamp(nextPos.z, -1.52f, 2.88f);
            }
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            bool left = worldPos.x >= -5.35f && worldPos.x <= -1.65f && worldPos.z >= -1.55f && worldPos.z <= 2.20f;
            bool right = worldPos.x >= 0.94f && worldPos.x <= 5.35f && worldPos.z >= -1.55f && worldPos.z <= 2.90f;
            return left || right;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) =>
            worldPos.x < 0f ? LeftDeckPivot : RightDeckPivot;
    }

    /// <summary>
    /// Story 2-4 Mine Chasm walkability guard (Left Ledge + Right Ledge + South Timber Bridge).
    /// </summary>
    public sealed class Story24MineChasmRig : MonoBehaviour, IKitchenDynamicRig
    {
        public void Step(float dt, IList<ChefController> chefs) { }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (IsWalkable(nextPos)) return nextPos;
            bool inChasmX = nextPos.x > -1.05f && nextPos.x < 1.05f;
            if (inChasmX && nextPos.z > -2.42f)
            {
                if (prevPos.z <= -2.42f && Mathf.Abs(prevPos.x) <= 1.05f)
                    nextPos.z = -2.44f;
                else if (prevPos.x <= -1.05f)
                    nextPos.x = -1.07f;
                else
                    nextPos.x = 1.07f;
            }
            nextPos.x = Mathf.Clamp(nextPos.x, -4.28f, 4.28f);
            nextPos.z = Mathf.Clamp(nextPos.z, -2.92f, 2.92f);
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos) =>
            Oc2CourseData.IsStory24MineWalkable(worldPos.x, worldPos.z);

        public Transform GetSurfaceParent(Vector3 worldPos) => transform;
    }

    /// <summary>
    /// Story 2-5 Crystal Mine sliding dual-row rail carts across Z = +0.35.
    /// </summary>
    public sealed class Story25MineCartRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform CartLeftPivot { get; private set; }
        public Transform CartRightPivot { get; private set; }
        public float TrainOffset { get; private set; }

        private float _elapsed;
        private bool _frozenForTest;
        private readonly List<KitchenStation> _cartStations = new List<KitchenStation>();
        private GameObject _leftChassis;
        private GameObject _rightChassis;
        private const float CartShift = 4.20f;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            CartLeftPivot = new GameObject("S25_CartLeftPivot").transform;
            CartLeftPivot.SetParent(transform, false);
            CartRightPivot = new GameObject("S25_CartRightPivot").transform;
            CartRightPivot.SetParent(transform, false);

            // Rail sleepers across the track at Z = +0.35
            Oc2RigMath.CreateSlab(transform, "RailBeamN", new Vector3(0f, 0.012f, 0.56f), new Vector3(11.6f, 0.03f, 0.06f), catalog?.brushedSteelMat);
            Oc2RigMath.CreateSlab(transform, "RailBeamS", new Vector3(0f, 0.012f, 0.14f), new Vector3(11.6f, 0.03f, 0.06f), catalog?.brushedSteelMat);
            for (float rx = -5.4f; rx <= 5.45f; rx += 0.45f)
            {
                Oc2RigMath.CreateSlab(transform, $"Tie_{rx:0.0}", new Vector3(rx, 0.005f, 0.35f), new Vector3(0.14f, 0.02f, 0.62f), catalog?.counterTimberMat);
            }

            // Undercarriages for the 2 sliding 5-cell carts
            _leftChassis = Oc2RigMath.CreateSlab(CartLeftPivot, "CartLeftChassis", new Vector3(-3.15f, 0.04f, 0.35f), new Vector3(3.48f, 0.08f, 0.66f), catalog?.brushedSteelMat);
            _rightChassis = Oc2RigMath.CreateSlab(CartRightPivot, "CartRightChassis", new Vector3(3.15f, 0.04f, 0.35f), new Vector3(3.48f, 0.08f, 0.66f), catalog?.brushedSteelMat);

            _cartStations.Clear();
            _cartShown = null;
            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    if (id.StartsWith("s25_cart_l_"))
                    {
                        st.transform.SetParent(CartLeftPivot, true);
                        _cartStations.Add(st);
                    }
                    else if (id.StartsWith("s25_cart_r_"))
                    {
                        st.transform.SetParent(CartRightPivot, true);
                        _cartStations.Add(st);
                    }
                }
            }

            _elapsed = 15.8f;
            TrainOffset = EvaluateOffset(_elapsed);
            ApplyPivots();
        }

        public void SetTrainOffsetForTest(float offset)
        {
            _frozenForTest = true;
            _elapsed = Mathf.Abs(offset) < 0.01f ? 14.0f : 4.5f;
            TrainOffset = Mathf.Clamp(offset, -CartShift, 0f);
            ApplyPivots();
        }

        public void ResumeMotion() => _frozenForTest = false;

        private static float EvaluateOffset(float t) =>
            Oc2RigMath.SampleSteppedCycle(t, 0f, -CartShift, 2.8f, 6.5f);

        private void ApplyPivots()
        {
            if (CartLeftPivot != null) CartLeftPivot.localPosition = new Vector3(TrainOffset, 0f, 0f);
            if (CartRightPivot != null) CartRightPivot.localPosition = new Vector3(CartShift + TrainOffset, 0f, 0f);
            if (_leftChassis != null && CartLeftPivot != null)
                _leftChassis.SetActive(CartLeftPivot.localPosition.x > -3.5f);
            if (_rightChassis != null && CartRightPivot != null)
                _rightChassis.SetActive(CartRightPivot.localPosition.x < 3.5f);
            if (_cartShown == null || _cartShown.Length != _cartStations.Count)
            {
                _cartShown = new bool[_cartStations.Count];
                _cartShownView = new KitchenItemView[_cartStations.Count];
                _cartShownValid = new bool[_cartStations.Count];
            }
            for (int i = 0; i < _cartStations.Count; i++)
            {
                var st = _cartStations[i];
                if (st == null) continue;
                bool onStage = Mathf.Abs(st.transform.position.x) <= 5.28f;
                // A cart that stays on stage with the same item needs no rescan;
                // off-stage carts keep rescanning so anything placed there stays
                // hidden. List overloads: no per-frame array allocation (this
                // used to be 20 GetComponentsInChildren arrays every frame).
                var view = st.ItemView;
                if (onStage && _cartShownValid[i] && _cartShown[i] && _cartShownView[i] == view) continue;
                st.GetComponentsInChildren(true, s_cartRenderers);
                for (int k = 0; k < s_cartRenderers.Count; k++) s_cartRenderers[k].enabled = onStage;
                st.GetComponentsInChildren(true, s_cartCanvases);
                for (int k = 0; k < s_cartCanvases.Count; k++) s_cartCanvases[k].enabled = onStage;
                _cartShown[i] = onStage;
                _cartShownView[i] = view;
                _cartShownValid[i] = true;
            }
        }

        private bool[] _cartShown;
        private bool[] _cartShownValid;
        private KitchenItemView[] _cartShownView;
        private static readonly List<Renderer> s_cartRenderers = new List<Renderer>(64);
        private static readonly List<Canvas> s_cartCanvases = new List<Canvas>(8);

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_frozenForTest) return;
            _elapsed += dt;
            TrainOffset = EvaluateOffset(_elapsed);
            ApplyPivots();
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (IsWalkable(nextPos)) return nextPos;
            bool inChasmX = nextPos.x > -0.96f && nextPos.x < 0.96f;
            if (inChasmX)
            {
                if (prevPos.x <= -0.96f) nextPos.x = -0.98f;
                else if (prevPos.x >= 0.96f) nextPos.x = 0.98f;
                else nextPos.z = Mathf.Clamp(nextPos.z, -0.35f, 0.88f);
            }
            nextPos.x = Mathf.Clamp(nextPos.x, -5.35f, 5.35f);
            nextPos.z = Mathf.Clamp(nextPos.z, -2.55f, 2.55f);
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            float x = worldPos.x, z = worldPos.z;
            if (x >= -5.40f && x <= -0.96f && Mathf.Abs(z) <= 2.60f) return true;
            if (x >= 0.96f && x <= 5.40f && Mathf.Abs(z) <= 2.60f) return true;
            if (Mathf.Abs(x) <= 1.05f && z >= -0.38f && z <= 0.92f) return true;
            return false;
        }

        public Transform GetSurfaceParent(Vector3 worldPos)
        {
            // Floor items dropped on a cart must parent to the moving cart
            // pivot, not the static rig root, or they stay behind as it slides.
            Transform best = null;
            float bestDistance = float.MaxValue;
            if (CartLeftPivot != null)
            {
                float d = Mathf.Abs(worldPos.x - CartLeftPivot.position.x);
                if (d < bestDistance) { bestDistance = d; best = CartLeftPivot; }
            }
            if (CartRightPivot != null)
            {
                float d = Mathf.Abs(worldPos.x - CartRightPivot.position.x);
                if (d < bestDistance) { bestDistance = d; best = CartRightPivot; }
            }
            return bestDistance <= 1.74f ? best : null;
        }
    }

    /// <summary>
    /// Story 2-6 Rotating 90-deg stepped Turntable Disc at (0,0) with rider rotation.
    /// </summary>
    public sealed class Story26TurntableRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform TurntablePivot { get; private set; }
        public float YawDeg { get; private set; }

        private float _elapsed;
        private bool _frozenForTest;

        private const float HoldSec = 7.5f;
        private const float TurnSec = 2.8f;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            TurntablePivot = new GameObject("S26_TurntablePivot").transform;
            TurntablePivot.SetParent(transform, false);

            var disc = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            disc.name = "S26_TurntableDisc";
            Object.DestroyImmediate(disc.GetComponent<Collider>());
            disc.transform.SetParent(TurntablePivot, false);
            disc.transform.localPosition = new Vector3(0f, -0.08f, 0f);
            disc.transform.localScale = new Vector3(4.76f, 0.055f, 4.76f);
            if (catalog?.bistroOakFloorMat != null) disc.GetComponent<Renderer>().sharedMaterial = catalog.bistroOakFloorMat;

            if (catalog != null && catalog.story26TurntableTrimFbx != null)
            {
                var trim = Instantiate(catalog.story26TurntableTrimFbx, TurntablePivot);
                trim.name = "S26_TurntableTrimVisual";
                trim.transform.localPosition = new Vector3(0f, 0.004f, 0f);
                trim.transform.localRotation = Oc2RigMath.ZUpToYUp180;
                Oc2RigMath.StripCollidersAndEnsureUrp(trim, catalog.counterTimberMat);
            }

            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    if (id.StartsWith("s26_rot_")) st.transform.SetParent(TurntablePivot, true);
                }
            }

            _elapsed = 0f;
            YawDeg = 0f;
            ApplyPivot();
        }

        public void SetYawForTest(float yawDeg, IList<ChefController> chefs = null)
        {
            _frozenForTest = true;
            float delta = yawDeg - YawDeg;
            YawDeg = yawDeg;
            ApplyPivot();
            RotateRiders(delta, chefs);
        }

        public void ResumeMotion() => _frozenForTest = false;

        private static float EvaluateYawDeg(float t)
        {
            float cycle = HoldSec + TurnSec;
            int idx = Mathf.FloorToInt(t / cycle);
            float inC = t - idx * cycle;
            float baseYaw = idx * 90f;
            if (inC < HoldSec) return baseYaw;
            return baseYaw + Mathf.SmoothStep(0f, 90f, (inC - HoldSec) / TurnSec);
        }

        private void ApplyPivot()
        {
            if (TurntablePivot != null) TurntablePivot.localRotation = Quaternion.Euler(0f, YawDeg, 0f);
        }

        private static void RotateRiders(float deltaYawDeg, IList<ChefController> chefs)
        {
            if (chefs == null || Mathf.Abs(deltaYawDeg) < 1e-4f) return;
            Quaternion rot = Quaternion.Euler(0f, deltaYawDeg, 0f);
            for (int i = 0; i < chefs.Count; i++)
            {
                var c = chefs[i];
                if (c == null) continue;
                Vector3 p = c.transform.position;
                if (new Vector2(p.x, p.z).magnitude <= 2.42f)
                {
                    Vector3 rotated = rot * new Vector3(p.x, 0f, p.z);
                    rotated.y = p.y;
                    c.transform.position = rotated;
                }
            }
        }

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_frozenForTest) return;
            float prev = YawDeg;
            _elapsed += dt;
            float next = EvaluateYawDeg(_elapsed);
            YawDeg = next;
            ApplyPivot();
            RotateRiders(next - prev, chefs);
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            if (!IsWalkable(nextPos))
            {
                if (nextPos.z < -2.42f && nextPos.x < 2.30f) nextPos.z = -2.40f;
            }
            nextPos.x = Mathf.Clamp(nextPos.x, -5.32f, 5.32f);
            nextPos.z = Mathf.Clamp(nextPos.z, -2.85f, 2.85f);
            return nextPos;
        }

        public bool IsWalkable(Vector3 worldPos)
        {
            float x = worldPos.x, z = worldPos.z;
            if (x < -5.35f || x > 5.35f || z > 2.90f || z < -2.90f) return false;
            if (z < -2.45f && x < 2.25f) return false;
            return true;
        }

        public Transform GetSurfaceParent(Vector3 worldPos) =>
            new Vector2(worldPos.x, worldPos.z).magnitude <= 2.42f ? TurntablePivot : transform;
    }
}
