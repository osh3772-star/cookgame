using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    public sealed class WinterCourseTests
    {
        [Test]
        public void AllEightWinterStagesMatchLockedDesignSpecTable()
        {
            var expected = new[]
            {
                ("xmas-01", KitchenTheme.WinterMarket,     210f, 380,  520,  660,  880, 3, 0, 2),
                ("xmas-02", KitchenTheme.WinterMarket,     270f, 780, 1040, 1300, 2000, 4, 2, 3),
                ("xmas-03", KitchenTheme.WinterMarket,     210f, 440,  600,  760,  950, 5, 2, 5),
                ("xmas-04", KitchenTheme.WinterMarket,     270f, 760, 1020, 1280, 1900, 6, 3, 6),
                ("xmas-05", KitchenTheme.WinterMarket,     270f, 620,  820, 1040, 1500, 6, 4, 6),
                ("xmas-06", KitchenTheme.WinterWonderland, 210f, 300,  680, 1060, 1660, 5, 0, 4),
                ("xmas-08", KitchenTheme.WinterWonderland, 240f, 440,  960, 1500, 2320, 6, 2, 6),
                ("xmas-10", KitchenTheme.WinterWonderland, 240f, 500,  760, 1100, 1600, 6, 3, 6),
            };

            Assert.That(WinterCourses.AllStageIds.Length, Is.EqualTo(8));
            Assert.That(WinterCourses.IsWinterStageId("xmas-07"), Is.False, "Horde stage xmas-07 must be excluded.");
            Assert.That(WinterCourses.IsWinterStageId("xmas-09"), Is.False, "Horde stage xmas-09 must be excluded.");

            foreach (var (id, theme, dur, s1, s2, s3, s4, cups, bowls, recipeCount) in expected)
            {
                var c = Oc2CourseData.GetCourse(id);
                var reference = Oc2CourseData.GetReferenceCourse(id);
                Assert.That(c.stageId, Is.EqualTo(id));
                Assert.That(c.theme, Is.EqualTo(theme), id);
                Assert.That(c.roundDurationSeconds, Is.EqualTo(dur), id);

                // Single-table thresholds apply identically to 1P and 2P (§2-2)
                // (captured reference table; gameplay uses the derived 1P/2P
                // sets from Oc2StarTargets, see Oc2StarTargetsTests)
                var t1 = reference.GetStarThresholds(1);
                var t2 = reference.GetStarThresholds(2);
                Assert.That((t1.star1, t1.star2, t1.star3, t1.star4), Is.EqualTo((s1, s2, s3, s4)), $"{id} 1P thresholds");
                Assert.That((t2.star1, t2.star2, t2.star3, t2.star4), Is.EqualTo((s1, s2, s3, s4)), $"{id} 2P thresholds");

                int actualCups = c.stations.Count(s => s.startsWithCup);
                int actualBowls = c.stations.Count(s => s.startsWithMixingBowl);
                int actualMixers = c.stations.Count(s => s.kind == StationKind.Mixer);
                Assert.That(actualCups, Is.EqualTo(cups), $"{id} cup count");
                Assert.That(actualBowls, Is.EqualTo(bowls), $"{id} bowl count");
                if (actualMixers > 0)
                    Assert.That(actualBowls, Is.GreaterThanOrEqualTo(actualMixers + 1), $"{id} must have at least mixer+1 bowls");

                Assert.That(c.recipes.Length, Is.EqualTo(recipeCount), $"{id} recipe count");
                Assert.That(c.recipes.Any(r => r.recipeId.Contains("roast") || r.recipeId.Contains("turkey")), Is.False,
                    $"{id} must exclude Roast Dinner recipes");
            }

            // Aliases resolve cleanly
            Assert.That(Oc2CourseData.GetCourse("holly-01").courseId, Is.EqualTo("xmas-01"));
            Assert.That(Oc2CourseData.GetCourse("glacier-05").courseId, Is.EqualTo("xmas-10"));
        }

        [Test]
        public void Xmas08SuppliesOrangeAndDriedFruitExclusivelyViaBackpacks()
        {
            var c = Oc2CourseData.GetCourse("xmas-08");
            Assert.That(c.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == "orange"), Is.False);
            Assert.That(c.stations.Any(s => s.kind == StationKind.Crate && s.crateIngredient == "dried_fruit"), Is.False);
            Assert.That(c.stations.Any(s => s.kind == StationKind.BackpackStand && s.crateIngredient == "orange" && s.position.y > 0.5f), Is.True);
            Assert.That(c.stations.Any(s => s.kind == StationKind.BackpackStand && s.crateIngredient == "dried_fruit" && s.position.y < 0.2f), Is.True);
        }

        [Test]
        public void HotChocolateFourCombinationProcessWorksDeterministically()
        {
            var c1 = Oc2CourseData.GetCourse("xmas-01"); // plain + cream only (no marshmallow)
            var c3 = Oc2CourseData.GetCourse("xmas-03"); // all 4 hot choco combos

            var pot = KitchenItemData.CreatePot();
            Assert.That(pot.IsEmptyPot, Is.True);

            // Whole chocolate is rejected (must be chopped first)
            var wholeChoc = KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Whole);
            Assert.That(WinterProcessRules.TryAddToHotChocolatePot(pot, wholeChoc, out _), Is.False);

            // Load milk (whole) then chopped chocolate -> promotes to boiling hot_chocolate
            var milk = KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole);
            var choc = KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped);
            Assert.That(WinterProcessRules.TryAddToHotChocolatePot(pot, milk, out bool boil1), Is.True);
            Assert.That(boil1, Is.False);
            Assert.That(pot.IsEmptyPot, Is.False);
            Assert.That(WinterProcessRules.TryAddToHotChocolatePot(pot, choc, out bool boil2), Is.True);
            Assert.That(boil2, Is.True);
            Assert.That(pot.ingredientId, Is.EqualTo("hot_chocolate"));

            // Finish boiling -> pour into empty cup
            pot.prepState = IngredientPrepState.Cooked;
            var cup = KitchenItemData.CreateCup();
            Assert.That(WinterProcessRules.TryPourHotChocolateToCup(pot, cup), Is.True);
            Assert.That(pot.IsEmptyPot, Is.True);
            Assert.That(WinterProcessRules.HasHotChocolateInCup(cup), Is.True);
            Assert.That(BeachProcessRules.IsServableVessel(cup), Is.True);

            // xmas-01 rejects marshmallow, accepts whipped_cream
            Assert.That(WinterProcessRules.TryAddToppingToCup(c1, cup, "marshmallow"), Is.False);
            Assert.That(WinterProcessRules.TryAddToppingToCup(c1, cup, "whipped_cream"), Is.True);
            // Duplicate topping rejected
            Assert.That(WinterProcessRules.TryAddToppingToCup(c1, cup, "whipped_cream"), Is.False);

            // xmas-03 accepts marshmallow on top of cream -> Deluxe Hot Chocolate!
            Assert.That(WinterProcessRules.TryAddToppingToCup(c3, cup, "marshmallow"), Is.True);
            Assert.That(cup.platedTokens, Is.EquivalentTo(new[] { "hot_chocolate:cooked", "marshmallow:prepared", "whipped_cream:prepared" }));
        }

        [Test]
        public void ChristmasCookieAndPuddingMixingAndUpgradeWorks()
        {
            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("egg", IngredientPrepState.Whole)), Is.True);
            // Whole dried fruit rejected -> must be chopped
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("dried_fruit", IngredientPrepState.Whole)), Is.False);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("dried_fruit", IngredientPrepState.Chopped)), Is.True);
            Assert.That(Oc2RecipeEngine.IsMixComplete(bowl), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo("batter_xmas_cookie"));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter("batter_xmas_cookie"), Is.EqualTo("xmas_cookie"));

            // Add chopped orange -> upgrades to Pudding batter!
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("orange", IngredientPrepState.Chopped)), Is.True);
            Assert.That(Oc2RecipeEngine.IsMixComplete(bowl), Is.True);
            Assert.That(Oc2RecipeEngine.MixedResultIngredientId(bowl), Is.EqualTo("batter_xmas_pudding"));
            Assert.That(Oc2RecipeEngine.OvenResultForBatter("batter_xmas_pudding"), Is.EqualTo("xmas_pudding"));
            Assert.That(Oc2RecipeEngine.IsBakedOvenDessert("xmas_cookie"), Is.True);
            Assert.That(Oc2RecipeEngine.IsBakedOvenDessert("xmas_pudding"), Is.True);
        }

        [Test]
        public void WinterCatalogAssetsAndBgmMappingAreComplete()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null);
            Assert.That(catalog.winterSantaHatFbx, Is.Not.Null, "winterSantaHatFbx");
            Assert.That(catalog.winterIceBlockFbx, Is.Not.Null, "winterIceBlockFbx");
            Assert.That(catalog.winterMarketStallFbx, Is.Not.Null, "winterMarketStallFbx");
            Assert.That(catalog.winterCabinSmallFbx, Is.Not.Null, "winterCabinSmallFbx");
            Assert.That(catalog.winterDecoratedTreeFbx, Is.Not.Null, "winterDecoratedTreeFbx");
            Assert.That(catalog.winterCannonFbx, Is.Not.Null, "winterCannonFbx");
            Assert.That(catalog.winterPortalArchFbx, Is.Not.Null, "winterPortalArchFbx");
            Assert.That(catalog.winterBackpackFbx, Is.Not.Null, "winterBackpackFbx");
            Assert.That(catalog.winterButtonPedestalFbx, Is.Not.Null, "winterButtonPedestalFbx");
            Assert.That(catalog.winterMugFbx, Is.Not.Null, "winterMugFbx");
            Assert.That(catalog.winterFoodPackFbx, Is.Not.Null, "winterFoodPackFbx");

            foreach (string spId in new[] { "milk", "whipped_cream", "marshmallow", "dried_fruit", "orange", "xmas_cookie", "xmas_pudding", "hot_chocolate", "mug" })
                Assert.That(catalog.GetSprite(spId), Is.Not.Null, $"Missing winter sprite: {spId}");

            Oc2AudioDirector.BgmKeysForCourse(Oc2CourseData.GetCourse("xmas-01"), out var mBase, out var mUrg);
            Assert.That(mBase, Is.EqualTo("bgm_xmas_market"));
            Assert.That(mUrg, Is.EqualTo("bgm_winter_urgent_01"));

            Oc2AudioDirector.BgmKeysForCourse(Oc2CourseData.GetCourse("xmas-06"), out var wBase, out var wUrg);
            Assert.That(wBase, Is.EqualTo("bgm_xmas_wonderland"));
            Assert.That(wUrg, Is.EqualTo("bgm_winter_urgent_01"));

            Oc2AudioDirector.BgmKeysForCourse(Oc2CourseData.GetCourse("xmas-10"), out var fBase, out var fUrg);
            Assert.That(fBase, Is.EqualTo("bgm_xmas_finale"));
            Assert.That(fUrg, Is.EqualTo("bgm_winter_urgent_01"));
        }
    }
}
