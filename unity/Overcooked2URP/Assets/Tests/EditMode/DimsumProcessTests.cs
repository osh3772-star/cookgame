using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    /// <summary>
    /// Dimsum process rules (mixer + steamer) from reference R2.11:
    /// chopped fish steams directly; dumplings are chopped filling + flour
    /// mixed into dough first, then steamed.
    /// </summary>
    public sealed class DimsumProcessTests
    {
        private static KitchenItemData Ingredient(string id, IngredientPrepState state)
            => KitchenItemData.CreateIngredient(id, state);

        [Test]
        public void ChoppedFishSteamsDirectlyWithoutMixer()
        {
            Assert.IsTrue(Oc2RecipeEngine.NeedsSteaming("fish", IngredientPrepState.Chopped));
            Assert.IsFalse(Oc2RecipeEngine.NeedsSteaming("fish", IngredientPrepState.Whole));
            Assert.IsFalse(Oc2RecipeEngine.NeedsSteaming("fish", IngredientPrepState.Cooked));
        }

        [Test]
        public void ChoppedFillingAloneCannotSteam()
        {
            Assert.IsFalse(Oc2RecipeEngine.NeedsSteaming("beef", IngredientPrepState.Chopped));
            Assert.IsFalse(Oc2RecipeEngine.NeedsSteaming("carrot", IngredientPrepState.Chopped));
            Assert.IsFalse(Oc2RecipeEngine.NeedsSteaming("shrimp", IngredientPrepState.Chopped));
        }

        [Test]
        public void MixingBowlCompletesWithFlourAndFillingInAnyOrder()
        {
            var bowlA = KitchenItemData.CreateMixingBowl();
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowlA, Ingredient("flour", IngredientPrepState.Whole)));
            Assert.IsFalse(Oc2RecipeEngine.IsMixComplete(bowlA));
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowlA, Ingredient("beef", IngredientPrepState.Chopped)));
            Assert.IsTrue(Oc2RecipeEngine.IsMixComplete(bowlA));
            Assert.AreEqual("dumpling_beef", Oc2RecipeEngine.MixedDoughIngredientId(bowlA));

            var bowlB = KitchenItemData.CreateMixingBowl();
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowlB, Ingredient("shrimp", IngredientPrepState.Chopped)));
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowlB, Ingredient("flour", IngredientPrepState.Whole)));
            Assert.AreEqual("dumpling_shrimp", Oc2RecipeEngine.MixedDoughIngredientId(bowlB));
        }

        [Test]
        public void FishAndFlourCombinationIsRejected()
        {
            // Reference R2.11: fish + flour is a "wrong combination" validation case.
            // Chopped fish is a steamer input on its own, never a dumpling filling.
            Assert.IsFalse(Oc2RecipeEngine.IsMixerFilling("fish", IngredientPrepState.Chopped));

            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("flour", IngredientPrepState.Whole)));
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("fish", IngredientPrepState.Chopped)));
            Assert.IsFalse(Oc2RecipeEngine.IsMixComplete(bowl));
            Assert.IsNull(Oc2RecipeEngine.MixedDoughIngredientId(bowl));

            var fishFirst = KitchenItemData.CreateMixingBowl();
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(fishFirst, Ingredient("fish", IngredientPrepState.Chopped)));

            // The three valid fillings still mix into dough.
            foreach (string filling in new[] { "beef", "carrot", "shrimp" })
            {
                var valid = KitchenItemData.CreateMixingBowl();
                Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(valid, Ingredient("flour", IngredientPrepState.Whole)));
                Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(valid, Ingredient(filling, IngredientPrepState.Chopped)));
                Assert.AreEqual($"dumpling_{filling}", Oc2RecipeEngine.MixedDoughIngredientId(valid));
            }
        }

        [Test]
        public void MixingBowlRejectsDuplicatesSecondFillingAndRawFilling()
        {
            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("flour", IngredientPrepState.Whole)));
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("flour", IngredientPrepState.Whole)));
            Assert.IsTrue(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("beef", IngredientPrepState.Chopped)));
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(bowl, Ingredient("shrimp", IngredientPrepState.Chopped)));

            var fresh = KitchenItemData.CreateMixingBowl();
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(fresh, Ingredient("beef", IngredientPrepState.Whole)));
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(fresh, Ingredient("lettuce", IngredientPrepState.Chopped)));
            Assert.IsFalse(Oc2RecipeEngine.TryAddToMixingBowl(fresh, Ingredient("flour", IngredientPrepState.Chopped)));
        }

        [Test]
        public void MixedDoughSteamsAndCanonicalTokensMatchProcessStages()
        {
            var dough = Ingredient("dumpling_beef", IngredientPrepState.Mixed);
            Assert.AreEqual("dumpling_beef:mixed", dough.CanonicalToken());
            Assert.IsTrue(Oc2RecipeEngine.NeedsSteaming(dough.ingredientId, dough.prepState));

            var steamedDumpling = Ingredient("dumpling_beef", IngredientPrepState.Steamed);
            Assert.AreEqual("dumpling_beef:steamed", steamedDumpling.CanonicalToken());
            Assert.IsTrue(Oc2RecipeEngine.IsPlatableCookedState(steamedDumpling.prepState));

            var steamedFish = Ingredient("fish", IngredientPrepState.Steamed);
            Assert.AreEqual("fish:steamed", steamedFish.CanonicalToken());
        }

        [Test]
        public void CarrotIsChoppableForDimsumFillings()
        {
            Assert.IsTrue(Oc2RecipeEngine.CanChop("carrot", IngredientPrepState.Whole));
            Assert.IsFalse(Oc2RecipeEngine.CanChop("flour", IngredientPrepState.Whole));
        }

        [Test]
        public void DimsumRecipePlatesSteamedDumplingButRejectsUnsteamedDough()
        {
            var course = new KitchenCourseSpec
            {
                stageId = "kevin-test",
                courseId = "kevin-test",
                titleKo = "딤섬 테스트",
                theme = KitchenTheme.Castle,
                roundDurationSeconds = 180f,
                halfX = 5f,
                halfZ = 4f,
                gridStep = 0.85f,
                star1Threshold = 100,
                star2Threshold = 200,
                star3Threshold = 300,
                star4Threshold = 400,
                recipes = new[]
                {
                    new CourseRecipeSpec
                    {
                        recipeId = "dumpling_beef",
                        titleKo = "소고기 만두",
                        requiredTokens = new[] { "dumpling_beef:steamed" },
                        iconIds = new[] { "dumpling_beef" },
                        basePoints = 80,
                        orderDuration = 70f
                    }
                },
                stations = new CourseStationSpec[0]
            };

            var engine = new Oc2RecipeEngine(course);
            var plate = KitchenItemData.CreatePlate();

            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, Ingredient("dumpling_beef", IngredientPrepState.Mixed)));
            Assert.AreEqual(0, plate.platedTokens.Count);

            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, Ingredient("dumpling_beef", IngredientPrepState.Steamed)));
            Assert.AreEqual(1, plate.platedTokens.Count);
            Assert.AreEqual("dumpling_beef:steamed", plate.platedTokens[0]);
        }
    }
}
