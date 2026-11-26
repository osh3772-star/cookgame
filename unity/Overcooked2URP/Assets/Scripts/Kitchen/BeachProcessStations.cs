using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Blender station tick (final QA step 6, reference R3.1). The jug sits on
    /// the blender like the mixing bowl sits on the mixer: chopped fruit is
    /// loaded under BeachProcessRules, and once the contents exactly match a
    /// smoothie recipe the blend runs (4.0 s) and the jug holds the finished
    /// drink until a chef pours it into a cup. Blending policy: a partial mix
    /// never starts, and a complete mix accepts no more fruit, so progress is
    /// never diluted or reset by a late addition.
    /// </summary>
    public sealed class BeachBlenderStation : MonoBehaviour
    {
        public KitchenStation Station { get; private set; }
        public bool IsBlending { get; private set; }

        private KitchenMatchDirector _director;
        private bool _loopActive;

        public const float BlendSeconds = 4.0f;

        public static BeachBlenderStation Attach(KitchenStation station, KitchenMatchDirector director)
        {
            var tick = station.gameObject.AddComponent<BeachBlenderStation>();
            tick.Station = station;
            tick._director = director;
            return tick;
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing || Station == null) return;
            var jug = Station.Item;
            bool ready = jug != null && jug.kind == HeldItemKind.BlenderJug && !jug.HasBlendedDrink
                && BeachProcessRules.IsBlendReady(_director.Course, jug);
            if (!ready)
            {
                IsBlending = false;
                if (_loopActive)
                {
                    _loopActive = false;
                    Oc2AudioDirector.Instance.StopLoop(BlendLoopId);
                }
                return;
            }

            if (!_loopActive)
            {
                _loopActive = true;
                IsBlending = true;
                Oc2AudioDirector.Instance.PlayLoop(BlendLoopId, "station_mixer_loop_01", 0.5f);
            }

            jug.progress01 += Time.deltaTime / BlendSeconds;
            if (jug.progress01 >= 1f)
            {
                var recipe = BeachProcessRules.BlendedDrinkRecipe(_director.Course, jug);
                jug.contentTokens.Clear();
                jug.ingredientId = recipe.recipeId;
                jug.prepState = IngredientPrepState.Blended;
                jug.progress01 = 0f;
                IsBlending = false;
                _loopActive = false;
                Oc2AudioDirector.Instance.StopLoop(BlendLoopId);
                Oc2AudioDirector.Instance.PlaySfx("station_mix_complete_01");
                Station.ItemView.Rebuild();
                StartCoroutine(Oc2Ease.PopTransform(Station.ItemView.transform, Vector3.one, 1.22f, 0.18f));
            }
        }

        private string BlendLoopId => $"blender{GetInstanceID()}:blend";

        private void OnDestroy()
        {
            if (_loopActive && Oc2AudioDirector.HasInstance)
                Oc2AudioDirector.Instance.StopLoop(BlendLoopId);
        }
    }

    /// <summary>
    /// Barbecue station tick (final QA step 6, reference R3.2). Heat and cook
    /// progress are separate state, as the reference prescribes: heat decays
    /// over time, the bellows push it back up, and the skewer's cook rate
    /// scales with the current heat. At zero heat the skewer still cooks at
    /// the floor rate (slow-cook default - whether the original stops or
    /// crawls at minimum heat is unmeasured, so the crawl is the documented
    /// house choice, not a confirmed value). A finished skewer does not burn:
    /// the reference lists post-cook fire as an open check, not a rule.
    /// </summary>
    public sealed class BeachBarbecueStation : MonoBehaviour
    {
        public KitchenStation Station { get; private set; }
        public float Heat01 { get; private set; } = 0.55f;
        public bool IsCooking { get; private set; }

        private KitchenMatchDirector _director;
        private Transform _flame;
        private Renderer _flameRenderer;
        private MaterialPropertyBlock _mpb;

        public const float CookSecondsAtFullRate = 6.0f;
        public const float MinRateFactor = 0.3f;
        public const float HeatDecayPerSecond = 0.022f;
        public const float BellowsPumpPerSecond = 0.55f;

        public float CookRateFactor => MinRateFactor + (1f - MinRateFactor) * Heat01;

        public static BeachBarbecueStation Attach(KitchenStation station, KitchenMatchDirector director)
        {
            var tick = station.gameObject.AddComponent<BeachBarbecueStation>();
            tick.Station = station;
            tick._director = director;
            tick.BuildGrillAccent();
            return tick;
        }

        /// <summary>Bellows work: one second of pumping adds BellowsPumpPerSecond heat.</summary>
        public void AddHeat(float amount)
        {
            Heat01 = Mathf.Clamp01(Heat01 + amount);
        }

        private void BuildGrillAccent()
        {
            // A dark grate slab + a heat flame that breathes with Heat01, so
            // the grill reads as a grill (and its heat is visible) even though
            // the station body reuses the counter visual.
            var grate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            DestroyImmediate(grate.GetComponent<Collider>());
            grate.name = "BbqGrate";
            grate.transform.SetParent(transform, false);
            grate.transform.localPosition = new Vector3(0f, 0.83f, 0f);
            grate.transform.localScale = new Vector3(0.62f, 0.03f, 0.62f);
            var grateRen = grate.GetComponent<Renderer>();
            if (grateRen != null) grateRen.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#2E2A26") };

            var flame = GameObject.CreatePrimitive(PrimitiveType.Cube);
            DestroyImmediate(flame.GetComponent<Collider>());
            flame.name = "BbqFlame";
            flame.transform.SetParent(transform, false);
            flame.transform.localPosition = new Vector3(0f, 0.90f, 0f);
            flame.transform.localScale = new Vector3(0.3f, 0.1f, 0.3f);
            _flame = flame.transform;
            _flameRenderer = flame.GetComponent<Renderer>();
            if (_flameRenderer != null)
            {
                _flameRenderer.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.StatusDanger };
                _mpb = new MaterialPropertyBlock();
            }
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing || Station == null) return;
            float dt = Time.deltaTime;

            Heat01 = Mathf.Max(0f, Heat01 - HeatDecayPerSecond * dt);

            var item = Station.Item;
            IsCooking = item != null && BeachProcessRules.IsSkewerRaw(item);
            if (IsCooking)
            {
                item.progress01 += dt * CookRateFactor / CookSecondsAtFullRate;
                if (item.progress01 >= 1f)
                {
                    item.progress01 = 0f;
                    BeachProcessRules.CookSkewerContents(item);
                    Station.ItemView.Rebuild();
                    Oc2AudioDirector.Instance.PlaySfx("cook_ready_01");
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.CookReadySpark, Station.transform.position + Vector3.up * 0.95f);
                }
            }

            if (_flame != null)
            {
                float s = 0.12f + Heat01 * 0.38f;
                _flame.localScale = new Vector3(s, 0.06f + Heat01 * 0.12f, s);
                if (_flameRenderer != null && _mpb != null)
                {
                    _flameRenderer.GetPropertyBlock(_mpb);
                    _mpb.SetColor("_EmissionColor", Oc2Palette.StatusDanger * (0.25f + Heat01 * 0.9f));
                    _flameRenderer.SetPropertyBlock(_mpb);
                    if (_flameRenderer.sharedMaterial != null) _flameRenderer.sharedMaterial.EnableKeyword("_EMISSION");
                }
            }
        }
    }
}
