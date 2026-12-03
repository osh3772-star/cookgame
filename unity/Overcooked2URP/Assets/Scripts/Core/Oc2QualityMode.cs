using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

namespace Overcooked
{
    /// <summary>
    /// Low-spec graphics mode (user request 2026-12-03): one switch that
    /// drops the active URP pipeline to render scale 0.7, disables shadow
    /// rendering (shadowDistance 0 — URP's UniversalRenderer skips shadow
    /// casting entirely when the max shadow distance is 0), drops MSAA to
    /// 1x and HDR off, turns camera post-processing off (bloom etc.), and
    /// lowers the texture mipmap limit and particle raycast budget.
    ///
    /// Every original value is captured before the first change and
    /// restored exactly when the mode is switched off, so the toggle is
    /// fully reversible and never rewrites the authored pipeline asset on
    /// disk (runtime values only). The mode is persisted on
    /// Oc2GameSession.LowSpecMode and re-applied at game start by the
    /// bootstrap below; cameras in scenes loaded later get the current
    /// mode through the sceneLoaded hook.
    ///
    /// The per-stage brightness lift (KitchenMatchDirector's
    /// ApplyGlobalBrightnessLift) works on scene lights/ambient only, not
    /// on post-processing, so it keeps applying unchanged in this mode.
    /// </summary>
    public static class Oc2QualityMode
    {
        public const float LowRenderScale = 0.7f;
        public const int LowMipmapLimit = 1;
        public const int LowParticleRaycastBudget = 64;

        public static bool IsLowSpec { get; private set; }

        private struct PipelineSnapshot
        {
            public float renderScale;
            public int msaa;
            public bool hdr;
            public float shadowDistance;
            public int shadowCascades;
            public int mainShadowRes;
            public int additionalShadowRes;
        }

        private struct QualitySnapshot
        {
            public int mipmapLimit;
            public AnisotropicFiltering anisotropic;
            public int particleRaycastBudget;
            public UnityEngine.ShadowQuality shadows;
        }

        private static PipelineSnapshot? _pipelineOriginal;
        private static QualitySnapshot? _qualityOriginal;
        private static readonly Dictionary<int, bool> _cameraPostOriginal = new Dictionary<int, bool>();
        private static bool _hooked;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Bootstrap()
        {
            HookSceneLoaded();
            Oc2GameSession.EnsureLoaded();
            Apply(Oc2GameSession.LowSpecMode);
        }

        private static void HookSceneLoaded()
        {
            if (_hooked) return;
            _hooked = true;
            SceneManager.sceneLoaded += OnSceneLoaded;
        }

        private static void OnSceneLoaded(Scene scene, LoadSceneMode mode)
        {
            ApplyToLoadedCameras();
        }

        /// <summary>
        /// Applies (or fully reverts) the low-spec quality set. Idempotent:
        /// calling it with the current state simply re-asserts the values.
        /// </summary>
        public static void Apply(bool low)
        {
            IsLowSpec = low;
            HookSceneLoaded();

            var asset = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset
                        ?? GraphicsSettings.defaultRenderPipeline as UniversalRenderPipelineAsset;
            if (asset != null)
            {
                if (_pipelineOriginal == null)
                {
                    _pipelineOriginal = new PipelineSnapshot
                    {
                        renderScale = asset.renderScale,
                        msaa = asset.msaaSampleCount,
                        hdr = asset.supportsHDR,
                        shadowDistance = asset.shadowDistance,
                        shadowCascades = asset.shadowCascadeCount,
                        mainShadowRes = asset.mainLightShadowmapResolution,
                        additionalShadowRes = asset.additionalLightsShadowmapResolution,
                    };
                }

                if (low)
                {
                    asset.renderScale = LowRenderScale;
                    asset.msaaSampleCount = 1;
                    asset.supportsHDR = false;
                    asset.shadowDistance = 0f;
                    asset.shadowCascadeCount = 1;
                    asset.mainLightShadowmapResolution = 512;
                    asset.additionalLightsShadowmapResolution = 512;
                }
                else
                {
                    var s = _pipelineOriginal.Value;
                    asset.renderScale = s.renderScale;
                    asset.msaaSampleCount = s.msaa;
                    asset.supportsHDR = s.hdr;
                    asset.shadowDistance = s.shadowDistance;
                    asset.shadowCascadeCount = s.shadowCascades;
                    asset.mainLightShadowmapResolution = s.mainShadowRes;
                    asset.additionalLightsShadowmapResolution = s.additionalShadowRes;
                }
            }

            if (_qualityOriginal == null)
            {
                _qualityOriginal = new QualitySnapshot
                {
                    mipmapLimit = QualitySettings.globalTextureMipmapLimit,
                    anisotropic = QualitySettings.anisotropicFiltering,
                    particleRaycastBudget = QualitySettings.particleRaycastBudget,
                    shadows = QualitySettings.shadows,
                };
            }

            if (low)
            {
                QualitySettings.globalTextureMipmapLimit = LowMipmapLimit;
                QualitySettings.anisotropicFiltering = AnisotropicFiltering.Disable;
                QualitySettings.particleRaycastBudget = LowParticleRaycastBudget;
                QualitySettings.shadows = UnityEngine.ShadowQuality.Disable;
            }
            else
            {
                var q = _qualityOriginal.Value;
                QualitySettings.globalTextureMipmapLimit = q.mipmapLimit;
                QualitySettings.anisotropicFiltering = q.anisotropic;
                QualitySettings.particleRaycastBudget = q.particleRaycastBudget;
                QualitySettings.shadows = q.shadows;
            }

            ApplyToLoadedCameras();

            Debug.Log($"[Oc2QualityMode] lowSpec={low}" +
                      $" renderScale={(asset != null ? asset.renderScale.ToString("0.00") : "n/a")}" +
                      $" shadowDistance={(asset != null ? asset.shadowDistance.ToString("0") : "n/a")}" +
                      $" msaa={(asset != null ? asset.msaaSampleCount : -1)}" +
                      $" hdr={(asset != null && asset.supportsHDR)}" +
                      $" mipmapLimit={QualitySettings.globalTextureMipmapLimit}" +
                      $" particleRaycastBudget={QualitySettings.particleRaycastBudget}");
        }

        private static void ApplyToLoadedCameras()
        {
            for (int i = 0; i < SceneManager.sceneCount; i++)
            {
                var scene = SceneManager.GetSceneAt(i);
                if (!scene.IsValid() || !scene.isLoaded) continue;
                var roots = scene.GetRootGameObjects();
                for (int r = 0; r < roots.Length; r++)
                {
                    var cameras = roots[r].GetComponentsInChildren<Camera>(true);
                    for (int c = 0; c < cameras.Length; c++) ApplyToCamera(cameras[c]);
                }
            }
        }

        private static void ApplyToCamera(Camera cam)
        {
            if (cam == null) return;
            var data = cam.GetComponent<UniversalAdditionalCameraData>();
            if (data == null) data = cam.gameObject.AddComponent<UniversalAdditionalCameraData>();
            int id = cam.GetInstanceID();
            if (!_cameraPostOriginal.TryGetValue(id, out bool authored))
            {
                authored = data.renderPostProcessing;
                _cameraPostOriginal[id] = authored;
            }
            data.renderPostProcessing = IsLowSpec ? false : authored;
        }
    }
}
