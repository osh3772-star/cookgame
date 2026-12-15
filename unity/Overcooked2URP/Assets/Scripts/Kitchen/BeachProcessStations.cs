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
        private float _blendAnimTime;
        private bool _wobbleActive;

        public const float BlendSeconds = 4.0f;

        public static BeachBlenderStation Attach(KitchenStation station, KitchenMatchDirector director)
        {
            var tick = station.gameObject.AddComponent<BeachBlenderStation>();
            tick.Station = station;
            tick._director = director;
            return tick;
        }

        // The recipe match builds token lists for every smoothie recipe; jug
        // The answer is reused until the jug or its contents change; the
        // same fruit count with different fruit must not reuse the answer.
        private KitchenItemData _readyJug;
        private int _readySignature = -1;
        private bool _readyResult;

        private bool IsBlendReadyCached(KitchenItemData jug)
        {
            int signature = ContentSignature(jug);
            if (!ReferenceEquals(jug, _readyJug) || signature != _readySignature)
            {
                _readyJug = jug;
                _readySignature = signature;
                _readyResult = BeachProcessRules.IsBlendReady(_director.Course, jug);
            }
            return _readyResult;
        }

        private static int ContentSignature(KitchenItemData jug)
        {
            unchecked
            {
                int hash = 17;
                if (jug.contentTokens != null)
                    foreach (string token in jug.contentTokens)
                        hash = hash * 31 + (token == null ? 0 : token.GetHashCode());
                return hash;
            }
        }

        private void StopBlending()
        {
            IsBlending = false;
            if (_loopActive)
            {
                _loopActive = false;
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.StopLoop(BlendLoopId);
            }
            if (_wobbleActive)
            {
                _wobbleActive = false;
                _blendAnimTime = 0f;
                ResetJugWobble();
            }
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing || Station == null)
            {
                StopBlending();
                return;
            }
            var jug = Station.Item;
            bool ready = jug != null && jug.kind == HeldItemKind.BlenderJug && !jug.HasBlendedDrink
                && IsBlendReadyCached(jug);
            if (!ready)
            {
                StopBlending();
                return;
            }

            if (!_loopActive)
            {
                _loopActive = true;
                IsBlending = true;
                Oc2AudioDirector.Instance.PlaySfx("station_mixer_start_01", 0.45f);
                Oc2AudioDirector.Instance.PlayLoop(BlendLoopId, "station_mixer_loop_01", 0.5f);
            }

            // The jug visibly shakes while it blends; it used to sit
            // perfectly still under the borrowed mixer loop.
            _blendAnimTime += Time.deltaTime;
            _wobbleActive = true;
            ApplyJugWobble();

            // The host owns progress; the guest's progress01 arrives via
            // station-progress replication (Oc2OnlineDynamics).
            if (!_director.IsOnlinePrototypeClient)
                jug.progress01 += Time.deltaTime / BlendSeconds;
            if (jug.progress01 >= 1f)
            {
                var recipe = BeachProcessRules.BlendedDrinkRecipe(_director.Course, jug);
                if (recipe == null)
                {
                    // Ready said yes but no drink matches: keep the fruit
                    // instead of clearing it, and drop the cached answer.
                    _readyJug = null;
                    _readyResult = false;
                    StopBlending();
                    return;
                }
                jug.contentTokens.Clear();
                jug.ingredientId = recipe.recipeId;
                jug.prepState = IngredientPrepState.Blended;
                jug.progress01 = 0f;
                IsBlending = false;
                _loopActive = false;
                Oc2AudioDirector.Instance.StopLoop(BlendLoopId);
                Oc2AudioDirector.Instance.PlaySfx("station_mix_complete_01");
                _wobbleActive = false;
                _blendAnimTime = 0f;
                ResetJugWobble();
                Station.ItemView.Rebuild();
                StartCoroutine(Oc2Ease.PopTransform(Station.ItemView.transform, Vector3.one, 1.22f, 0.18f));
            }
        }

        private void ApplyJugWobble()
        {
            var view = Station != null ? Station.ItemView : null;
            if (view == null) return;
            var t = view.transform;
            t.localRotation = Quaternion.Euler(
                Mathf.Sin(_blendAnimTime * 29f) * 4.2f, 0f, Mathf.Cos(_blendAnimTime * 25f) * 4.2f);
            t.localPosition = new Vector3(0f, Mathf.Abs(Mathf.Sin(_blendAnimTime * 34f)) * 0.016f, 0f);
        }

        private void ResetJugWobble()
        {
            var view = Station != null ? Station.ItemView : null;
            if (view == null) return;
            view.transform.localRotation = Quaternion.identity;
            view.transform.localPosition = Vector3.zero;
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
        private float _lastPumpFxTime = -10f;
        private float _pumpFlare;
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

            // Pump feedback at the point of the act itself (feedback pass):
            // a bellows stroke used to be pure numbers - no sound, no effect,
            // only the flame slowly growing as an indirect hint. Throttled to
            // one stroke cue per ~0.26 s of pumping: an air whoosh (the dash
            // family is the closest air-push clip in the library), a dust puff
            // at the grate, and a flame flare that Update decays.
            if (Time.time - _lastPumpFxTime >= 0.26f)
            {
                _lastPumpFxTime = Time.time;
                _pumpFlare = 1f;
                Oc2AudioDirector.Instance.PlaySfxVariant("player_dash", 0.38f, 0.12f);
                if (Station != null)
                    Oc2VfxDirector.Instance?.SpawnBurst(Oc2VfxKind.StepDust,
                        Station.transform.position + Vector3.up * 0.95f, Oc2Palette.AccentOrange);
            }
        }

        private void BuildGrillAccent()
        {
            // A dark grate slab + a heat flame that breathes with Heat01, so
            // the grill reads as a grill (and its heat is visible) even though
            // the station body reuses the counter visual.
            //
            // Batch B2 (2026-11-26): when KitchenModelFactory wired the real
            // Appliances grill model (anchor_station_grill), the model brings
            // its own grate, so the procedural slab is skipped and the flame
            // is seated just above the model's top instead of the counter
            // height. The flame stays procedural in both cases: Update
            // animates its scale/emission with Heat01.
            float flameY = 0.90f;
            var grillModel = FindStationVisual("Model_anchor_station_grill_surface");
            if (grillModel == null)
            {
                var grate = GameObject.CreatePrimitive(PrimitiveType.Cube);
                DestroyImmediate(grate.GetComponent<Collider>());
                grate.name = "BbqGrate";
                grate.transform.SetParent(transform, false);
                grate.transform.localPosition = new Vector3(0f, 0.83f, 0f);
                grate.transform.localScale = new Vector3(0.62f, 0.03f, 0.62f);
                var grateRen = grate.GetComponent<Renderer>();
                if (grateRen != null) grateRen.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#2E2A26") };
            }
            else if (TryGetVisualTopY(grillModel, out float grillTopY))
            {
                flameY = grillTopY + 0.07f;
            }

            var flame = GameObject.CreatePrimitive(PrimitiveType.Cube);
            DestroyImmediate(flame.GetComponent<Collider>());
            flame.name = "BbqFlame";
            flame.transform.SetParent(transform, false);
            flame.transform.localPosition = new Vector3(0f, flameY, 0f);
            flame.transform.localScale = new Vector3(0.3f, 0.1f, 0.3f);
            _flame = flame.transform;
            _flameRenderer = flame.GetComponent<Renderer>();
            if (_flameRenderer != null)
            {
                _flameRenderer.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.StatusDanger };
                _mpb = new MaterialPropertyBlock();
            }
        }

        private Transform FindStationVisual(string wrapperName)
        {
            foreach (var t in GetComponentsInChildren<Transform>(true))
            {
                if (t.name == wrapperName) return t;
            }
            return null;
        }

        private bool TryGetVisualTopY(Transform visual, out float localTopY)
        {
            localTopY = 0f;
            float top = float.NegativeInfinity;
            bool has = false;
            foreach (var r in visual.GetComponentsInChildren<Renderer>(true))
            {
                if (r.bounds.max.y > top) top = r.bounds.max.y;
                has = true;
            }
            if (!has) return false;
            localTopY = top - transform.position.y;
            return true;
        }

        private void Update()
        {
            if (_director == null || _director.State != KitchenMatchState.Playing || Station == null) return;
            float dt = Time.deltaTime;

            Heat01 = Mathf.Max(0f, Heat01 - HeatDecayPerSecond * dt);

            var item = Station.Item;
            IsCooking = item != null && BeachProcessRules.IsSkewerRaw(item);
            if (IsCooking && !_director.IsOnlinePrototypeClient)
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

            _pumpFlare = Mathf.Max(0f, _pumpFlare - dt * 3.2f);
            if (_flame != null)
            {
                float flare = 1f + 0.5f * _pumpFlare;
                float s = (0.12f + Heat01 * 0.38f) * flare;
                _flame.localScale = new Vector3(s, (0.06f + Heat01 * 0.12f) * flare, s);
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
