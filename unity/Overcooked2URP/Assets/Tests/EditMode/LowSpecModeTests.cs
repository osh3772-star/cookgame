using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Overcooked.Tests
{
    /// <summary>
    /// Low-spec mode (2026-12-03): the save payload must carry the toggle
    /// without breaking old saves, the session property must round-trip,
    /// and Oc2QualityMode.Apply must actually move the active URP pipeline
    /// + QualitySettings to the low set and restore the originals exactly.
    /// </summary>
    public sealed class LowSpecModeTests
    {
        private bool _originalMode;

        [SetUp]
        public void SetUp()
        {
            _originalMode = Oc2GameSession.LowSpecMode;
        }

        [TearDown]
        public void TearDown()
        {
            Oc2GameSession.LowSpecMode = _originalMode;
            Oc2QualityMode.Apply(_originalMode);
        }

        private static UniversalRenderPipelineAsset ActiveAsset()
        {
            return GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset
                   ?? GraphicsSettings.defaultRenderPipeline as UniversalRenderPipelineAsset;
        }

        [Test]
        public void OldSaveWithoutLowSpecFieldLoadsAsOff()
        {
            // A pre-feature save has no lowSpecMode field at all.
            var payload = JsonUtility.FromJson<Oc2SavePayload>("{\"language\":1,\"partnerAiEnabled\":false}");
            Assert.That(payload, Is.Not.Null);
            Assert.That(payload.lowSpecMode, Is.False, "missing field must default to full quality");
            Assert.That(payload.language, Is.EqualTo(1), "other fields still parse");
        }

        [Test]
        public void PayloadRoundTripsLowSpecMode()
        {
            var payload = new Oc2SavePayload { lowSpecMode = true };
            string json = JsonUtility.ToJson(payload);
            StringAssert.Contains("lowSpecMode", json);
            var back = JsonUtility.FromJson<Oc2SavePayload>(json);
            Assert.That(back.lowSpecMode, Is.True);

            payload.lowSpecMode = false;
            back = JsonUtility.FromJson<Oc2SavePayload>(JsonUtility.ToJson(payload));
            Assert.That(back.lowSpecMode, Is.False);
        }

        [Test]
        public void SessionPropertyRoundTrips()
        {
            Oc2GameSession.LowSpecMode = true;
            Assert.That(Oc2GameSession.LowSpecMode, Is.True);
            Assert.That(Oc2QualityMode.IsLowSpec, Is.True);
            Oc2GameSession.LowSpecMode = false;
            Assert.That(Oc2GameSession.LowSpecMode, Is.False);
            Assert.That(Oc2QualityMode.IsLowSpec, Is.False);
        }

        [Test]
        public void ApplyLowSpecChangesPipelineAndQualityThenRestoresExactly()
        {
            var asset = ActiveAsset();
            Assert.That(asset, Is.Not.Null, "an active URP pipeline asset is required");

            float renderScale = asset.renderScale;
            int msaa = asset.msaaSampleCount;
            bool hdr = asset.supportsHDR;
            float shadowDistance = asset.shadowDistance;
            int shadowCascades = asset.shadowCascadeCount;
            int mainShadowRes = asset.mainLightShadowmapResolution;
            int additionalShadowRes = asset.additionalLightsShadowmapResolution;
            int mipmapLimit = QualitySettings.globalTextureMipmapLimit;
            int particleBudget = QualitySettings.particleRaycastBudget;

            Oc2QualityMode.Apply(true);
            Assert.That(Oc2QualityMode.IsLowSpec, Is.True);
            Assert.That(asset.renderScale, Is.EqualTo(Oc2QualityMode.LowRenderScale).Within(0.001f), "render scale 0.7");
            Assert.That(asset.msaaSampleCount, Is.EqualTo(1), "MSAA off");
            Assert.That(asset.supportsHDR, Is.False, "HDR off");
            Assert.That(asset.shadowDistance, Is.EqualTo(0f), "shadow distance 0 disables shadow rendering in URP");
            Assert.That(QualitySettings.globalTextureMipmapLimit, Is.EqualTo(Oc2QualityMode.LowMipmapLimit), "texture mipmap limit lowered");
            Assert.That(QualitySettings.particleRaycastBudget, Is.EqualTo(Oc2QualityMode.LowParticleRaycastBudget), "particle raycast budget lowered");
            Assert.That(QualitySettings.anisotropicFiltering, Is.EqualTo(AnisotropicFiltering.Disable));
            Assert.That(QualitySettings.shadows, Is.EqualTo(UnityEngine.ShadowQuality.Disable));

            Oc2QualityMode.Apply(false);
            Assert.That(Oc2QualityMode.IsLowSpec, Is.False);
            Assert.That(asset.renderScale, Is.EqualTo(renderScale), "render scale restored");
            Assert.That(asset.msaaSampleCount, Is.EqualTo(msaa), "MSAA restored");
            Assert.That(asset.supportsHDR, Is.EqualTo(hdr), "HDR restored");
            Assert.That(asset.shadowDistance, Is.EqualTo(shadowDistance), "shadow distance restored");
            Assert.That(asset.shadowCascadeCount, Is.EqualTo(shadowCascades), "shadow cascades restored");
            Assert.That(asset.mainLightShadowmapResolution, Is.EqualTo(mainShadowRes), "main shadow res restored");
            Assert.That(asset.additionalLightsShadowmapResolution, Is.EqualTo(additionalShadowRes), "additional shadow res restored");
            Assert.That(QualitySettings.globalTextureMipmapLimit, Is.EqualTo(mipmapLimit), "mipmap limit restored");
            Assert.That(QualitySettings.particleRaycastBudget, Is.EqualTo(particleBudget), "particle budget restored");
        }
    }
}
