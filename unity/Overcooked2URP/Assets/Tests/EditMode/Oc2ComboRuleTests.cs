using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    /// <summary>
    /// Combo and order-matching rule (2026-12-16 clean-up): a dish goes to the
    /// oldest matching order; the combo grows on the oldest order or any green
    /// card, holds on a later yellow/red card, and resets on expiry or a wrong
    /// dish.
    /// </summary>
    public sealed class Oc2ComboRuleTests
    {
        private static Oc2RecipeEngine EngineWith(params (string recipeId, float ratio)[] tickets)
        {
            var course = Oc2CourseData.GetCourse("tutorial");
            var engine = new Oc2RecipeEngine(course);
            engine.ActiveOrders.Clear();
            int id = 1000;
            foreach (var (recipeId, ratio) in tickets)
            {
                CourseRecipeSpec spec = null;
                foreach (var r in course.recipes)
                    if (r.recipeId == recipeId) spec = r;
                Assert.IsNotNull(spec, recipeId);
                engine.ActiveOrders.Add(new ActiveOrderTicket
                {
                    ticketId = id++,
                    recipe = spec,
                    maxSeconds = 60f,
                    remainingSeconds = 60f * ratio
                });
            }
            return engine;
        }

        private static string[] Tokens(Oc2RecipeEngine engine, string recipeId)
        {
            foreach (var o in engine.ActiveOrders)
                if (o.recipe.recipeId == recipeId) return o.recipe.requiredTokens;
            Assert.Fail(recipeId);
            return null;
        }

        [Test]
        public void DuplicateDishGoesToTheOldestMatchingOrder()
        {
            var engine = EngineWith(("salad_lettuce", 0.3f), ("salad_tomato", 0.8f), ("salad_lettuce", 0.95f));
            var outcome = engine.DeliverPlate(Tokens(engine, "salad_lettuce"));

            Assert.IsTrue(outcome.accepted);
            Assert.IsFalse(engine.ActiveOrders.Exists(o => o.ticketId == 1000), "the older lettuce order was served");
            Assert.IsTrue(engine.ActiveOrders.Exists(o => o.ticketId == 1002), "the newer lettuce order stays");
            Assert.AreEqual(Oc2RecipeEngine.TipMidPoints, outcome.tipPoints, "tip follows the served (older, yellow) card");
            Assert.AreEqual(2, engine.TipMultiplier, "serving the oldest order grows the combo");
        }

        [Test]
        public void LaterYellowServeHoldsTheComboAndGreenServeGrowsIt()
        {
            var engine = EngineWith(("salad_lettuce", 0.9f), ("salad_tomato", 0.4f), ("salad_trio", 0.8f));

            Assert.IsTrue(engine.DeliverPlate(Tokens(engine, "salad_tomato")).accepted);
            Assert.AreEqual(1, engine.TipMultiplier, "a later yellow card neither grows nor breaks the combo");

            Assert.IsTrue(engine.DeliverPlate(Tokens(engine, "salad_trio")).accepted);
            Assert.AreEqual(2, engine.TipMultiplier, "a later green card grows the combo");

            Assert.IsTrue(engine.DeliverPlate(Tokens(engine, "salad_lettuce")).accepted);
            Assert.AreEqual(3, engine.TipMultiplier, "the oldest order always grows the combo");
        }

        [Test]
        public void ExpiryAndWrongDishResetTheCombo()
        {
            var engine = EngineWith(("salad_lettuce", 0.9f), ("salad_tomato", 0.9f), ("salad_trio", 0.01f));
            Assert.IsTrue(engine.DeliverPlate(Tokens(engine, "salad_lettuce")).accepted);
            Assert.AreEqual(2, engine.TipMultiplier);

            engine.Tick(1f, out _, out bool expired);
            Assert.IsTrue(expired);
            Assert.AreEqual(1, engine.TipMultiplier, "an expired order resets the combo");

            Assert.IsTrue(engine.DeliverPlate(Tokens(engine, "salad_tomato")).accepted);
            Assert.AreEqual(2, engine.TipMultiplier);
            Assert.IsFalse(engine.DeliverPlate(new[] { "fish:chopped" }).accepted);
            Assert.AreEqual(1, engine.TipMultiplier, "a wrong dish resets the combo");
        }
    }
}
