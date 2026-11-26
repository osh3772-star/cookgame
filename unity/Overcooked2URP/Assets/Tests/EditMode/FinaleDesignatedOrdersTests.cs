using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// The World 6 finale pass condition (stage step 1 of the final-QA fix
    /// plan): serving every designated order inside the time limit, with the
    /// judgment kept separate from the score. These tests pin the counting
    /// rules of FinaleDesignatedOrders, which both finale rigs (story 6-6
    /// and story 8-6) share.
    /// </summary>
    public sealed class FinaleDesignatedOrdersTests
    {
        [Test]
        public void FinaleSetTotalsSixteenAcrossTheThreeWaves()
        {
            var orders = FinaleDesignatedOrders.CreateFinaleSet();
            Assert.That(orders.Total, Is.EqualTo(16));
            Assert.That(orders.RemainingInWave(0), Is.EqualTo(5));
            Assert.That(orders.RemainingInWave(1), Is.EqualTo(4));
            Assert.That(orders.RemainingInWave(2), Is.EqualTo(7));
            Assert.That(orders.Completed, Is.Zero);
            Assert.That(orders.IsComplete, Is.False);
        }

        [Test]
        public void ServesCountOnlyAgainstTheirOwnWaveQuota()
        {
            var orders = FinaleDesignatedOrders.CreateFinaleSet();
            orders.RecordServe("finale_fry_potato");
            orders.RecordServe("finale_fry_combo");
            orders.RecordServe("finale_cake_plain");
            Assert.That(orders.Completed, Is.EqualTo(3));
            Assert.That(orders.RemainingInWave(0), Is.EqualTo(3));
            Assert.That(orders.RemainingInWave(1), Is.EqualTo(4));
            Assert.That(orders.RemainingInWave(2), Is.EqualTo(6));
        }

        [Test]
        public void ServesBeyondAQuotaDoNotCountAndNeverGoNegative()
        {
            var orders = new FinaleDesignatedOrders(new[] { 2, 1 });
            orders.RecordServe("finale_fry_potato");
            orders.RecordServe("finale_fry_chicken");
            orders.RecordServe("finale_fry_combo");
            orders.RecordServe("finale_fry_potato");
            Assert.That(orders.RemainingInWave(0), Is.Zero);
            Assert.That(orders.Completed, Is.EqualTo(2));
            Assert.That(orders.IsComplete, Is.False);
        }

        [Test]
        public void NonFinaleRecipesAreIgnored()
        {
            var orders = FinaleDesignatedOrders.CreateFinaleSet();
            orders.RecordServe("burger_basic");
            orders.RecordServe(null);
            orders.RecordServe("");
            Assert.That(orders.Completed, Is.Zero);
        }

        [Test]
        public void WaveOfRecipeMapsTheFinalePrefixes()
        {
            Assert.That(FinaleDesignatedOrders.WaveOfRecipe("finale_fry_chicken"), Is.EqualTo(0));
            Assert.That(FinaleDesignatedOrders.WaveOfRecipe("finale_wrap_beef"), Is.EqualTo(1));
            Assert.That(FinaleDesignatedOrders.WaveOfRecipe("finale_cake_cocoa"), Is.EqualTo(2));
            Assert.That(FinaleDesignatedOrders.WaveOfRecipe("finale_unknown"), Is.EqualTo(-1));
            Assert.That(FinaleDesignatedOrders.WaveOfRecipe(null), Is.EqualTo(-1));
        }

        [Test]
        public void RollForwardKeepsTheTotalReachableAndUnchanged()
        {
            var orders = FinaleDesignatedOrders.CreateFinaleSet();
            orders.RecordServe("finale_fry_potato");
            orders.RecordServe("finale_fry_chicken");
            // Wave 0 still owes 3 when the kitchen rotates: they roll into wave 1.
            orders.RollForwardInto(1);
            Assert.That(orders.RemainingInWave(0), Is.Zero);
            Assert.That(orders.RemainingInWave(1), Is.EqualTo(7));
            Assert.That(orders.RemainingInWave(2), Is.EqualTo(7));
            Assert.That(orders.Completed, Is.EqualTo(2));
            Assert.That(orders.Total, Is.EqualTo(16));

            // Rolling into the last wave collects everything still owed.
            orders.RollForwardInto(2);
            Assert.That(orders.RemainingInWave(1), Is.Zero);
            Assert.That(orders.RemainingInWave(2), Is.EqualTo(14));
            Assert.That(orders.Completed, Is.EqualTo(2));
        }

        [Test]
        public void CompletionRequiresTheFullDesignatedSet()
        {
            var orders = new FinaleDesignatedOrders(new[] { 1, 1, 1 });
            orders.RecordServe("finale_fry_potato");
            orders.RecordServe("finale_wrap_beef");
            Assert.That(orders.IsComplete, Is.False);
            orders.RecordServe("finale_cake_plain");
            Assert.That(orders.IsComplete, Is.True);
            Assert.That(orders.Completed, Is.EqualTo(3));
        }
    }
}
