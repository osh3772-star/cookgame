using System.Linq;
using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// Closing-QA follow-up for 6-4 / 8-4: the captured order tickets show a
    /// pepperoni pizza (dough / tomato / cheese / pepperoni) that the menu
    /// never served, a chicken pizza WITH tomato, and a lettuce + tomato
    /// burger WITH beef. The pepperoni crate rides the moving crate deck
    /// next to the dough / bun crates. A full sweep of the captured tickets
    /// also shows the lettuce burger only ever WITH cheese, never without.
    /// </summary>
    public sealed class World6PepperoniTests
    {
        private static KitchenCourseSpec Course(string stageId) => Oc2CourseData.GetCourse(stageId);

        private static CourseRecipeSpec Recipe(KitchenCourseSpec course, string recipeId) =>
            course.recipes.First(r => r.recipeId == recipeId);

        private static bool HasCrate(KitchenCourseSpec course, string ingredient) =>
            course.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == ingredient);

        [TestCase("story-6-4")]
        [TestCase("story-8-4")]
        public void PepperoniPizzaIsServedAndItsCrateRidesTheDeck(string stageId)
        {
            var course = Course(stageId);
            var recipe = Recipe(course, "sky_pepperoni_pizza");
            Assert.That(recipe.requiredTokens, Is.EqualTo(new[]
            {
                "dough:cooked", "tomato:chopped", "cheese:chopped", "pepperoni:chopped"
            }));
            // Points follow the 3-3 pepperoni pizza (110); the duration uses
            // the diner's own pizza duration (both other pizzas run 103 s).
            Assert.That(recipe.basePoints, Is.EqualTo(110));
            Assert.That(recipe.orderDuration, Is.EqualTo(103f));

            Assert.That(HasCrate(course, "pepperoni"), Is.True);
            var crate = course.stations.First(s => s.stationId == "sky_pepperoni");
            Assert.That(crate.crateIngredient, Is.EqualTo("pepperoni"));
            // The crate deck's home footprint is centre (4.65, -1.73) with
            // half size (1.13, 1.45) — World6Air.CrateDeckHome / CrateDeckHalf.
            // The pepperoni crate must sit inside it so the rig can parent it
            // to the deck, on the free north row (dough / bun sit south).
            Assert.That(crate.position.x, Is.InRange(3.52f, 5.78f));
            Assert.That(crate.position.z, Is.InRange(-3.18f, -0.28f));
            Assert.That(crate.position.z, Is.GreaterThan(-1.73f), "north row of the deck");
        }

        [TestCase("story-6-4")]
        [TestCase("story-8-4")]
        public void CapturedTicketTokensMatchTheChickenPizzaAndGardenBurger(string stageId)
        {
            var course = Course(stageId);
            Assert.That(Recipe(course, "sky_chicken_pizza").requiredTokens, Is.EqualTo(new[]
            {
                "dough:cooked", "tomato:chopped", "cheese:chopped", "chicken:chopped"
            }), "the captured chicken pizza ticket carries a tomato icon");
            Assert.That(Recipe(course, "sky_garden_burger").requiredTokens, Is.EqualTo(new[]
            {
                "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "tomato:chopped"
            }), "the captured lettuce + tomato burger ticket carries a beef icon");
        }

        [TestCase("story-6-4")]
        [TestCase("story-8-4")]
        public void LettuceBurgerCarriesCheeseAsCaptured(string stageId)
        {
            var course = Course(stageId);
            var recipe = Recipe(course, "sky_lettuce_burger");
            // Every captured 6-4 ticket sweep: the lettuce burger appears
            // once, WITH cheese (bun / lettuce / beef / cheese); a
            // cheese-less lettuce burger ticket appears in no capture, so
            // the cheese belongs to this recipe, not a separate variant.
            Assert.That(recipe.requiredTokens, Is.EqualTo(new[]
            {
                "burger_bun:prepared", "beef:cooked", "lettuce:chopped", "cheese:chopped"
            }), "the captured lettuce burger ticket carries a cheese icon");
            Assert.That(recipe.basePoints, Is.EqualTo(87));
            Assert.That(recipe.orderDuration, Is.EqualTo(101f));
            Assert.That(HasCrate(course, "cheese"), Is.True);
        }
    }
}
