using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 6 process rules: blender quantities (R3.1), skewer
    /// threading + BBQ cooking (R3.2), servable vessels, and the shared batter
    /// rules the beach cakes/pancakes ride on (with the dumpling family kept
    /// intact as a regression guard).
    /// </summary>
    public sealed class BeachProcessTests
    {
        private static CourseRecipeSpec Smoothie(string id, params (string ingredient, int count)[] counts)
        {
            var lines = new RecipeIngredientCount[counts.Length];
            for (int i = 0; i < counts.Length; i++)
                lines[i] = new RecipeIngredientCount { ingredientId = counts[i].ingredient, count = counts[i].count };
            return new CourseRecipeSpec
            {
                recipeId = id,
                titleKo = id,
                requiredTokens = new[] { id + BeachProcessRules.DrinkTokenSuffix },
                ingredientCounts = lines
            };
        }

        private static CourseRecipeSpec Kebab(string id, params string[] cookedTokens) => new CourseRecipeSpec
        {
            recipeId = id,
            titleKo = id,
            requiredTokens = cookedTokens
        };

        private static KitchenItemData Chopped(string ingredient) =>
            KitchenItemData.CreateIngredient(ingredient, IngredientPrepState.Chopped);

        private static KitchenCourseSpec CourseWith(params CourseRecipeSpec[] recipes) =>
            new KitchenCourseSpec { recipes = recipes };

        [Test]
        public void BlenderAcceptsChoppedFruitUpToTheRecipeQuantity()
        {
            var recipe = Smoothie("smoothie_strawberry", ("strawberry", 3));
            var course = CourseWith(recipe);
            var jug = KitchenItemData.CreateBlenderJug();
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("strawberry")), Is.True);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("strawberry")), Is.True);
            Assert.That(BeachProcessRules.IsBlendReady(course, jug), Is.False, "Two of three is not a drink yet.");
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("strawberry")), Is.True);
            Assert.That(BeachProcessRules.IsBlendReady(course, jug), Is.True);
            Assert.That(BeachProcessRules.BlendedDrinkRecipe(course, jug), Is.SameAs(recipe));
            Assert.That(BeachProcessRules.DrinkToken(recipe), Is.EqualTo("smoothie_strawberry:blended"));
        }

        [Test]
        public void BlenderRejectsWholeFruitOffRecipeFruitAndQuantityOverrun()
        {
            var recipe = Smoothie("smoothie_strawberry", ("strawberry", 3));
            var course = CourseWith(recipe);
            var jug = KitchenItemData.CreateBlenderJug();
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug,
                KitchenItemData.CreateIngredient("strawberry", IngredientPrepState.Whole)), Is.False, "Fruit goes in chopped.");
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("banana")), Is.False, "Off-recipe fruit.");
            for (int i = 0; i < 3; i++)
                Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("strawberry")), Is.True);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("strawberry")), Is.False, "A fourth strawberry overruns the recipe.");
            Assert.That(jug.contentTokens, Has.Count.EqualTo(3));
        }

        [Test]
        public void BlenderMixedQuantitiesMustMatchExactly()
        {
            var recipe = Smoothie("smoothie_banana_pineapple", ("banana", 2), ("pineapple", 2));
            var course = CourseWith(recipe);
            var jug = KitchenItemData.CreateBlenderJug();
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("banana")), Is.True);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("banana")), Is.True);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("banana")), Is.False, "Third banana exceeds its line.");
            Assert.That(BeachProcessRules.IsBlendReady(course, jug), Is.False);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("pineapple")), Is.True);
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course, jug, Chopped("pineapple")), Is.True);
            Assert.That(BeachProcessRules.IsBlendReady(course, jug), Is.True);

            var fourFruit = Smoothie("smoothie_four_fruit",
                ("strawberry", 1), ("banana", 1), ("watermelon", 1), ("pineapple", 1));
            var course2 = CourseWith(fourFruit);
            var jug2 = KitchenItemData.CreateBlenderJug();
            foreach (string fruit in new[] { "strawberry", "banana", "watermelon" })
                Assert.That(BeachProcessRules.TryAddToBlenderJug(course2, jug2, Chopped(fruit)), Is.True);
            Assert.That(BeachProcessRules.IsBlendReady(course2, jug2), Is.False, "Missing the pineapple.");
            Assert.That(BeachProcessRules.TryAddToBlenderJug(course2, jug2, Chopped("pineapple")), Is.True);
            Assert.That(BeachProcessRules.BlendedDrinkRecipe(course2, jug2), Is.SameAs(fourFruit));
        }

        [Test]
        public void SkewerThreadsChoppedIngredientsUpToTheRecipe()
        {
            var recipe = Kebab("kebab_tomato_chicken_beef", "tomato:cooked", "chicken:cooked", "beef:cooked");
            var course = CourseWith(recipe);
            var skewer = KitchenItemData.CreateSkewer();
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped("tomato")), Is.True);
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped("tomato")), Is.False, "Only one tomato on this skewer.");
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer,
                KitchenItemData.CreateIngredient("chicken", IngredientPrepState.Whole)), Is.False, "Ingredients go on chopped.");
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer,
                KitchenItemData.CreateIngredient("chicken", IngredientPrepState.Cooked)), Is.False, "Cooked food does not thread.");
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped("mushroom")), Is.False, "Off-recipe ingredient.");
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped("chicken")), Is.True);
            Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped("beef")), Is.True);
            Assert.That(BeachProcessRules.IsSkewerRaw(skewer), Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(skewer), Is.False, "A raw skewer is not servable.");
        }

        [Test]
        public void BarbecueCooksTheWholeSkewerInPlace()
        {
            var recipe = Kebab("kebab_pineapple_mushroom_tomato",
                "pineapple:cooked", "mushroom:cooked", "tomato:cooked");
            var course = CourseWith(recipe);
            var skewer = KitchenItemData.CreateSkewer();
            foreach (string ingredient in new[] { "pineapple", "mushroom", "tomato" })
                Assert.That(BeachProcessRules.TryAddToSkewer(course, skewer, Chopped(ingredient)), Is.True);
            BeachProcessRules.CookSkewerContents(skewer);
            Assert.That(skewer.platedTokens, Is.EquivalentTo(new[] { "pineapple:cooked", "mushroom:cooked", "tomato:cooked" }));
            Assert.That(BeachProcessRules.IsSkewerCooked(skewer), Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(skewer), Is.True);
        }

        [Test]
        public void CupIsServableOnlyWithADrinkAndEmptyVesselsAreNot()
        {
            var cup = KitchenItemData.CreateCup();
            Assert.That(cup.IsEmptyCup, Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(cup), Is.False);
            cup.platedTokens.Add("smoothie_banana" + BeachProcessRules.DrinkTokenSuffix);
            Assert.That(cup.HasDrinkInCup, Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(cup), Is.True);

            var jug = KitchenItemData.CreateBlenderJug();
            Assert.That(jug.IsEmptyBlenderJug, Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(jug), Is.False, "The jug never leaves its blender.");
            Assert.That(BeachProcessRules.IsServableVessel(KitchenItemData.CreatePlate()), Is.False,
                "Plates still serve through the plate path, not the vessel path.");
        }

        [Test]
        public void BatterRulesCoverCakesPancakesAndKeepDumplings()
        {
            // Honey cake batter: flour + egg + chopped honey.
            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("egg", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Chopped("honey")), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo("batter_honey"));
            Assert.That(Oc2RecipeEngine.IsOvenBatter("batter_honey", IngredientPrepState.Mixed), Is.True);
            Assert.That(Oc2RecipeEngine.OvenResultForBatter("batter_honey"), Is.EqualTo("cake_honey"));
            Assert.That(Oc2RecipeEngine.IsPanBatter("batter_honey", IngredientPrepState.Mixed), Is.False);

            // Plain batter fries as a pancake; chocolate batter does both.
            var plain = KitchenItemData.CreateMixingBowl();
            Oc2RecipeEngine.TryAddToMixingBowl(plain, KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole));
            Oc2RecipeEngine.TryAddToMixingBowl(plain, KitchenItemData.CreateIngredient("egg", IngredientPrepState.Whole));
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(plain), Is.EqualTo("batter"));
            Assert.That(Oc2RecipeEngine.PanResultForBatter("batter"), Is.EqualTo("pancake"));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter("batter_chocolate"), Is.EqualTo("cake_chocolate"));
            Assert.That(Oc2RecipeEngine.PanResultForBatter("batter_chocolate"), Is.EqualTo("pancake_chocolate"));
            Assert.That(Oc2RecipeEngine.OvenBatterForResult("cake_carrot"), Is.EqualTo("batter_carrot"));
            Assert.That(Oc2RecipeEngine.PanBatterForResult("pancake"), Is.EqualTo("batter"));

            // Dumpling family regression: flour + chopped filling still mixes,
            // and fish is still rejected (R2.11).
            var dumpling = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(dumpling,
                KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(dumpling, Chopped("beef")), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(dumpling), Is.EqualTo("dumpling_beef"));
            Assert.That(Oc2RecipeEngine.IsBatterId("dumpling_beef"), Is.False);
            var fish = KitchenItemData.CreateMixingBowl();
            Oc2RecipeEngine.TryAddToMixingBowl(fish, KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole));
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(fish, Chopped("fish")), Is.False);

            // Honey is a chopped ingredient now (cake extra).
            Assert.That(Oc2RecipeEngine.CanChop("honey", IngredientPrepState.Whole), Is.True);
        }
    }
}
