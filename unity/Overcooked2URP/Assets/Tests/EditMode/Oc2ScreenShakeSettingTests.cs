using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Kitchen feel setting (2026-12-16): screen shake and pad rumble are on
    /// by default, old saves load as on, the toggle round-trips, and with it
    /// off no rumble starts.
    /// </summary>
    public sealed class Oc2ScreenShakeSettingTests
    {
        private bool _original;

        [SetUp]
        public void SetUp() => _original = Oc2GameSession.ScreenShakeEnabled;

        [TearDown]
        public void TearDown()
        {
            Oc2GameSession.ScreenShakeEnabled = _original;
            Oc2Haptics.StopAll();
        }

        [Test]
        public void OldSaveWithoutTheFieldLoadsAsOn()
        {
            var payload = JsonUtility.FromJson<Oc2SavePayload>("{\"language\":1,\"lowSpecMode\":true}");
            Assert.That(payload.screenShake, Is.True);
            Assert.That(new Oc2SavePayload().screenShake, Is.True);
        }

        [Test]
        public void PayloadRoundTripsTheSetting()
        {
            var payload = new Oc2SavePayload { screenShake = false };
            var back = JsonUtility.FromJson<Oc2SavePayload>(JsonUtility.ToJson(payload));
            Assert.That(back.screenShake, Is.False);
        }

        [Test]
        public void SessionPropertyRoundTripsAndOffBlocksRumble()
        {
            Oc2GameSession.ScreenShakeEnabled = false;
            Assert.That(Oc2GameSession.ScreenShakeEnabled, Is.False);
            Oc2Haptics.Pulse(1f, 1f, 0.5f);
            Assert.That(Oc2Haptics.IsRumbling, Is.False);

            Oc2GameSession.ScreenShakeEnabled = true;
            Assert.That(Oc2GameSession.ScreenShakeEnabled, Is.True);
        }

        [Test]
        public void StopAllClearsTheRumbleState()
        {
            Oc2Haptics.StopAll();
            Assert.That(Oc2Haptics.IsRumbling, Is.False);
            Oc2Haptics.Tick();
            Assert.That(Oc2Haptics.IsRumbling, Is.False);
        }
    }
}
