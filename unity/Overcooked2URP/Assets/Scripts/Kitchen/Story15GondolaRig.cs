using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Drives Story 1-5 Sky Gondola runtime kinematics:
    /// - Instantiates Story15Gondola.fbx rotated 180 deg around Y (GLB +Z -> Unity -Z South)
    ///   inside world-aligned pivots (MainDeck fixed, ServingDeck oscillating, PrepBench oscillating).
    /// - Parents moving s15_prep_* and s15_srv_* stations onto their moving deck transforms.
    /// - Advects chefs standing on ServingDeck smoothly without sliding, nudges chefs clear of
    ///   the sweeping PrepBench, and enforces seam bridge walkability across x in [1.05, 1.15].
    /// </summary>
    public sealed class Story15GondolaRig : MonoBehaviour, IKitchenDynamicRig
    {
        public Transform MainDeckPivot { get; private set; }
        public Transform ServingDeckPivot { get; private set; }
        public Transform PrepBenchPivot { get; private set; }

        public float PrepBenchZ { get; private set; }
        public float ServingDeckZ { get; private set; }
        public float LastDeltaServingZ { get; private set; }

        private float _elapsed;
        private bool _frozenForTest;

        private const float PrepMinZ = -2.05f;
        private const float PrepMaxZ = 2.05f;
        private const float PrepTravelSec = 5.4f;
        private const float PrepHoldSec = 2.6f;

        private const float ServingMinZ = -1.38f;
        private const float ServingMaxZ = 1.38f;
        private const float ServingTravelSec = 4.2f;
        private const float ServingHoldSec = 2.4f;

        public void Initialize(Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            MainDeckPivot = new GameObject("S15_MainDeckPivot").transform;
            MainDeckPivot.SetParent(transform, false);

            ServingDeckPivot = new GameObject("S15_ServingDeckPivot").transform;
            ServingDeckPivot.SetParent(transform, false);

            PrepBenchPivot = new GameObject("S15_PrepBenchPivot").transform;
            PrepBenchPivot.SetParent(transform, false);

            if (catalog != null && catalog.story15GondolaFbx != null)
            {
                var inst = Instantiate(catalog.story15GondolaFbx, transform);
                inst.name = "Story15GondolaInstance";
                inst.transform.localPosition = Vector3.zero;
                inst.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                inst.transform.localScale = Vector3.one;

                foreach (var c in inst.GetComponentsInChildren<Collider>(true)) DestroyImmediate(c);
                EnsureUrpMaterials(inst, catalog);

                ReparentSubtree(inst.transform, "S15_MainDeck", MainDeckPivot);
                ReparentSubtree(inst.transform, "S15_ServingDeck", ServingDeckPivot);
                ReparentSubtree(inst.transform, "S15_PrepBench", PrepBenchPivot);

                // Shrink S15_PrepBench along world Y via wrapper carrier so s15_prep_trash & boards sit clearly on top
                var prepMesh = PrepBenchPivot.Find("S15_PrepBench");
                if (prepMesh != null)
                {
                    var prepCarrier = new GameObject("PrepVisualCarrier").transform;
                    prepCarrier.SetParent(PrepBenchPivot, false);
                    prepMesh.SetParent(prepCarrier, true);
                    prepCarrier.localScale = new Vector3(1f, 0.22f, 1f);
                }

                Destroy(inst);
            }
            else
            {
                BuildFallbackDeck(MainDeckPivot, "FallbackMain", new Vector3(-1.42f, -0.08f, 0f), new Vector3(4.95f, 0.16f, 6.80f), catalog);
                BuildFallbackDeck(ServingDeckPivot, "FallbackServing", new Vector3(2.50f, -0.08f, 0f), new Vector3(2.70f, 0.16f, 3.16f), catalog);
                BuildFallbackDeck(PrepBenchPivot, "FallbackPrep", new Vector3(-2.64f, 0.35f, 0f), new Vector3(2.16f, 0.70f, 0.54f), catalog);
            }

            // Re-parent moving prep bench & serving gondola stations so visuals & world colliders track together
            if (stations != null)
            {
                for (int i = 0; i < stations.Count; i++)
                {
                    var st = stations[i];
                    if (st == null || st.Spec == null) continue;
                    string id = st.Spec.stationId ?? string.Empty;
                    if (id.StartsWith("s15_prep_"))
                    {
                        st.transform.SetParent(PrepBenchPivot, true);
                    }
                    else if (id.StartsWith("s15_srv_"))
                    {
                        st.transform.SetParent(ServingDeckPivot, true);
                    }
                    else
                    {
                        st.transform.SetParent(MainDeckPivot, true);
                    }
                }
            }

            // Start halfway through first transition so ServingDeck begins centered (z=0, crossing open!)
            _elapsed = 0f;
            EvaluatePoses(0f, out float prepZ, out float servZ);
            PrepBenchZ = prepZ;
            ServingDeckZ = servZ;
            ApplyPivotPositions();
        }

        public void SetFrozenPosesForTest(float prepZ, float servingZ)
        {
            _frozenForTest = true;
            LastDeltaServingZ = servingZ - ServingDeckZ;
            PrepBenchZ = prepZ;
            ServingDeckZ = servingZ;
            ApplyPivotPositions();
        }

        public void ResumeMotion() => _frozenForTest = false;

        public void Step(float dt, IList<ChefController> chefs)
        {
            if (_frozenForTest) return;
            if (!float.IsFinite(dt) || dt < 0f) dt = 0f;

            float prevPrepZ = PrepBenchZ;
            float prevServZ = ServingDeckZ;
            _elapsed += dt;
            // Combined motion period: prep 2*(5.4+2.6)=16s, serving 2*(4.2+2.4)=13.2s;
            // lcm is 528s, so wrapping here preserves both motions exactly.
            _elapsed = Mathf.Repeat(_elapsed, 528f);

            EvaluatePoses(_elapsed, out float nextPrepZ, out float nextServZ);
            LastDeltaServingZ = nextServZ - prevServZ;
            PrepBenchZ = nextPrepZ;
            ServingDeckZ = nextServZ;
            ApplyPivotPositions();

            if (chefs == null) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var chef = chefs[i];
                if (chef == null) continue;
                Vector3 p = chef.transform.position;

                // Carry any chef standing on the right ServingDeck smoothly along Z
                if (p.x >= 1.10f)
                {
                    p.z += LastDeltaServingZ;
                }
                else if (p.x >= -3.80f && p.x <= -1.48f)
                {
                    // Gently nudge chef clear north or south when the horizontal PrepBench sweeps into them
                    float halfGap = 0.27f + 0.30f;
                    if (Mathf.Abs(p.z - PrepBenchZ) < halfGap)
                    {
                        bool pushNorth = Mathf.Abs(nextPrepZ - prevPrepZ) > 1e-5f
                            ? (nextPrepZ > prevPrepZ)
                            : (p.z >= PrepBenchZ);
                        p.z = PrepBenchZ + (pushNorth ? halfGap : -halfGap);
                        p.z = Mathf.Clamp(p.z, -3.15f, 3.15f);
                    }
                }
                chef.transform.position = p;
            }
        }

        public Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius) =>
            ClampSeamCrossing(prevPos, nextPos, chefRadius);

        public bool IsWalkable(Vector3 worldPos) =>
            Oc2CourseData.IsStory15GondolaWalkable(worldPos.x, worldPos.z, ServingDeckZ);

        public Transform GetSurfaceParent(Vector3 worldPos) =>
            worldPos.x >= 1.10f ? ServingDeckPivot : MainDeckPivot;

        public Vector3 ClampSeamCrossing(Vector3 prevPos, Vector3 nextPos, float chefRadius)
        {
            const float mainMax = 1.05f;
            const float srvMin = 1.15f;

            // Check seam boundaries (prevent walking onto void over sky when ServingDeck moved away)
            bool prevOnMain = prevPos.x <= mainMax;
            bool prevOnSrv = prevPos.x >= srvMin;

            if (!Oc2CourseData.IsStory15GondolaWalkable(nextPos.x, nextPos.z, ServingDeckZ))
            {
                if (prevOnMain && nextPos.x > mainMax)
                {
                    nextPos.x = mainMax - 0.02f;
                }
                else if (prevOnSrv && nextPos.x < srvMin)
                {
                    nextPos.x = srvMin + 0.02f;
                }
                else if (nextPos.x >= srvMin)
                {
                    nextPos.z = Mathf.Clamp(nextPos.z, ServingDeckZ - 1.38f, ServingDeckZ + 1.38f);
                    nextPos.x = Mathf.Clamp(nextPos.x, srvMin, 3.66f);
                }
                else
                {
                    nextPos.x = Mathf.Clamp(nextPos.x, -3.72f, mainMax);
                    nextPos.z = Mathf.Clamp(nextPos.z, -3.18f, 3.18f);
                }
            }
            return nextPos;
        }

        private void ApplyPivotPositions()
        {
            if (PrepBenchPivot != null) PrepBenchPivot.localPosition = new Vector3(0f, 0f, PrepBenchZ);
            if (ServingDeckPivot != null) ServingDeckPivot.localPosition = new Vector3(0f, 0f, ServingDeckZ);
        }

        private static void EvaluatePoses(float t, out float prepZ, out float servingZ)
        {
            // Phase-shifted smoothstep cycles starting centered near Z=0 at round start (t=0)
            float pHalf = PrepTravelSec + PrepHoldSec;
            prepZ = SampleSmoothPingPong(t + pHalf * 0.5f, PrepMinZ, PrepMaxZ, PrepTravelSec, PrepHoldSec);

            float sHalf = ServingTravelSec + ServingHoldSec;
            servingZ = SampleSmoothPingPong(t + sHalf * 0.5f, ServingMinZ, ServingMaxZ, ServingTravelSec, ServingHoldSec);
        }

        private static float SampleSmoothPingPong(float t, float from, float to, float travelSec, float holdSec)
        {
            float half = travelSec + holdSec;
            float period = half * 2f;
            float u = Mathf.Repeat(t, period);
            if (u < travelSec)
            {
                return Mathf.SmoothStep(from, to, u / travelSec);
            }
            if (u < half) return to;
            if (u < half + travelSec)
            {
                return Mathf.SmoothStep(to, from, (u - half) / travelSec);
            }
            return from;
        }

        private static void ReparentSubtree(Transform root, string childName, Transform worldPivot)
        {
            var found = root.Find(childName);
            if (found != null)
            {
                found.SetParent(worldPivot, true);
            }
        }

        private static void EnsureUrpMaterials(GameObject root, Oc2AssetCatalog catalog)
        {
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < mats.Length; i++)
                {
                    if (mats[i] == null || mats[i].shader == null || !mats[i].shader.name.Contains("Universal Render Pipeline"))
                    {
                        mats[i] = catalog != null && catalog.balloonDeckMat != null ? catalog.balloonDeckMat : mats[i];
                        changed = true;
                    }
                }
                if (changed) r.sharedMaterials = mats;
            }
        }

        private static void BuildFallbackDeck(Transform parent, string name, Vector3 pos, Vector3 scale, Oc2AssetCatalog catalog)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            if (catalog != null && catalog.balloonDeckMat != null)
            {
                go.GetComponent<Renderer>().sharedMaterial = catalog.balloonDeckMat;
            }
        }
    }
}
