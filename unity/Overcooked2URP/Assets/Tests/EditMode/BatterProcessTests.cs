using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 4: the pancake / cake mixing process. Flour + egg in the
    /// mixing bowl makes a batter; the batter id decides which equipment may
    /// take it (reference FOOD-013: plain batter never enters the oven,
    /// FOOD-014: honey / carrot batter never enters the pan). The dimsum
    /// family (flour + one chopped filling, no egg) must stay intact.
    /// </summary>
    public sealed class BatterProcessTests
    {
        private static KitchenItemData BowlWith(params (string id, IngredientPrepState state)[] contents)
        {
            var bowl = KitchenItemData.CreateMixingBowl();
            foreach (var (id, state) in contents)
                Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient(id, state)),
                    Is.True, $"bowl should accept {id}:{state}");
            return bowl;
        }

        [Test]
        public void PlainBatterFriesButNeverBakes()
        {
            var bowl = BowlWith(("flour", IngredientPrepState.Whole), ("egg", IngredientPrepState.Prepared));
            Assert.That(Oc2RecipeEngine.IsMixComplete(bowl), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo(Oc2RecipeEngine.PlainBatterId));
            Assert.That(Oc2RecipeEngine.IsPanBatter(Oc2RecipeEngine.PlainBatterId, IngredientPrepState.Mixed), Is.True);
            Assert.That(Oc2RecipeEngine.IsOvenBatter(Oc2RecipeEngine.PlainBatterId, IngredientPrepState.Mixed), Is.False);
            Assert.That(Oc2RecipeEngine.PanResultForBatter(Oc2RecipeEngine.PlainBatterId), Is.EqualTo("pancake"));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter(Oc2RecipeEngine.PlainBatterId), Is.Null);
        }

        [Test]
        public void ChocolateBatterWorksInPanAndOven()
        {
            var bowl = BowlWith(("flour", IngredientPrepState.Whole), ("egg", IngredientPrepState.Prepared),
                ("chocolate", IngredientPrepState.Chopped));
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo(Oc2RecipeEngine.ChocolateBatterId));
            Assert.That(Oc2RecipeEngine.PanResultForBatter(Oc2RecipeEngine.ChocolateBatterId), Is.EqualTo("pancake_chocolate"));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter(Oc2RecipeEngine.ChocolateBatterId), Is.EqualTo("cake_chocolate"));
        }

        [Test]
        public void HoneyMustBeChoppedAndItsBatterBakesOnly()
        {
            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("honey", IngredientPrepState.Whole)), Is.False,
                "honey goes through the chopping board like everything else");
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("egg", IngredientPrepState.Prepared)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("honey", IngredientPrepState.Chopped)), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo(Oc2RecipeEngine.HoneyBatterId));
            Assert.That(Oc2RecipeEngine.IsPanBatter(Oc2RecipeEngine.HoneyBatterId, IngredientPrepState.Mixed), Is.False);
            Assert.That(Oc2RecipeEngine.IsOvenBatter(Oc2RecipeEngine.HoneyBatterId, IngredientPrepState.Mixed), Is.True);
            Assert.That(Oc2RecipeEngine.OvenResultForBatter(Oc2RecipeEngine.HoneyBatterId), Is.EqualTo("cake_honey"));
        }

        [Test]
        public void CarrotWithEggIsCakeBatterWithoutEggIsDumpling()
        {
            var cake = BowlWith(("flour", IngredientPrepState.Whole), ("egg", IngredientPrepState.Prepared),
                ("carrot", IngredientPrepState.Chopped));
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(cake), Is.EqualTo(Oc2RecipeEngine.CarrotBatterId));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter(Oc2RecipeEngine.CarrotBatterId), Is.EqualTo("cake_carrot"));

            var dumpling = BowlWith(("flour", IngredientPrepState.Whole), ("carrot", IngredientPrepState.Chopped));
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(dumpling), Is.EqualTo("dumpling_carrot"));
        }

        [Test]
        public void DimsumFamilyAndFishRejectionStayIntact()
        {
            var dumpling = BowlWith(("flour", IngredientPrepState.Whole), ("beef", IngredientPrepState.Chopped));
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(dumpling), Is.EqualTo("dumpling_beef"));

            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("fish", IngredientPrepState.Chopped)), Is.False);
        }

        [Test]
        public void ExtraWithoutEggNeverSetsAndFillingConflictsWithEgg()
        {
            var bowl = BowlWith(("flour", IngredientPrepState.Whole), ("honey", IngredientPrepState.Chopped));
            Assert.That(Oc2RecipeEngine.IsMixComplete(bowl), Is.False);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.Null);

            var batter = BowlWith(("flour", IngredientPrepState.Whole), ("egg", IngredientPrepState.Prepared));
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(batter,
                KitchenItemData.CreateIngredient("beef", IngredientPrepState.Chopped)), Is.False);
        }
    }
}
