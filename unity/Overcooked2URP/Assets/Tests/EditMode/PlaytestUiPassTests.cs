using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Verification for the 2026-11-25 second playtest pass:
    /// (A) the [PLAYTEST] unlock-all-stages flag opens every world-map stage while
    ///     the underlying sequential rule stays intact when the flag is off,
    /// (B) the Fubuki production UI sprites imported for the title/ticket/tab/
    ///     compass pass actually resolve through the asset catalog.
    /// </summary>
    public sealed class PlaytestUiPassTests
    {
        [Test]
        public void PlaytestFlagOpensEveryStage()
        {
            bool prev = Oc2GameSession.PlaytestUnlockAllStages;
            try
            {
                Oc2GameSession.PlaytestUnlockAllStages = true;
                Assert.That(Oc2GameSession.IsStageLockedByProgression(0, null), Is.False);
                Assert.That(Oc2GameSession.IsStageLockedByProgression(1, "tutorial"), Is.False);
                Assert.That(Oc2GameSession.IsStageLockedByProgression(44, "story-6-6"), Is.False);
            }
            finally
            {
                Oc2GameSession.PlaytestUnlockAllStages = prev;
            }
        }

        [Test]
        public void SequentialRuleIntactWhenPlaytestFlagOff()
        {
            bool prev = Oc2GameSession.PlaytestUnlockAllStages;
            try
            {
                Oc2GameSession.PlaytestUnlockAllStages = false;
                Assert.That(Oc2GameSession.IsStageLockedByProgression(0, null), Is.False,
                    "the first stage is always open");
                Assert.That(Oc2GameSession.IsStageLockedByProgression(1, "stage-that-was-never-cleared-xyz"), Is.True,
                    "a later stage stays locked until the previous one is cleared");
            }
            finally
            {
                Oc2GameSession.PlaytestUnlockAllStages = prev;
            }
        }

        [Test]
        public void FubukiUiSpritesResolveThroughCatalog()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            string[] ids =
            {
                // "title_logo" is intentionally absent: the pasted reference
                // title image was retired in favour of the physical title
                // sign (TitleSignBuilder). TitleSignPassTests locks that in.
                "title_continue_strip",
                "ui_tab_default", "ui_tab_focused", "ui_tab_pressed",
                "ticket_paper", "map_compass_base", "map_compass_needle",
                "chef_arrow_next", "chef_arrow_prev", "chef_arrow_red_next", "chef_arrow_red_prev",
                "oc2-hud-order-pot-step-icon-v01", "oc2-hud-order-oven-step-icon-v01", "oc2-hud-order-skillet-step-icon-v01"
            };
            foreach (var id in ids)
            {
                Assert.That(catalog.GetSprite(id), Is.Not.Null, $"sprite '{id}' resolves");
            }
        }
    }
}
