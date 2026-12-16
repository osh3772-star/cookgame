using System.Linq;
using NUnit.Framework;
using Overcooked;
using UnityEditor;
using UnityEngine;

namespace Overcooked.Tests
{
    public sealed class OvercookedCoreTests
    {
        [Test]
        public void TutorialCourseHasExpectedRecipesAndStations()
        {
            var spec = Oc2CourseData.GetCourse("tutorial");
            Assert.AreEqual(KitchenTheme.Castle, spec.theme);
            // Final QA step 2: the guided sequence ends on the trio salad, so
            // the tutorial menu carries all three salads.
            Assert.AreEqual(3, spec.recipes.Length);
            Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ServingPass));
            Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.Sink));
            Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ChoppingBoard));
        }

        [Test]
        public void Story11CourseIsSashimiOnly()
        {
            // Final QA step 2: 1-1 is a sashimi-only bistro - the rice pots,
            // rice/nori crates and sushi recipes are out of its scope.
            var spec = Oc2CourseData.GetCourse("story-1-1");
            Assert.AreEqual(KitchenTheme.Bistro, spec.theme);
            Assert.AreEqual(2, spec.recipes.Length);
            Assert.IsTrue(spec.recipes.All(r => r.recipeId.StartsWith("sashimi_")));
            Assert.IsFalse(spec.stations.Any(s => s.kind == StationKind.StovePot));
            Assert.IsFalse(spec.stations.Any(s => s.crateIngredient == "rice" || s.crateIngredient == "nori"));
            Assert.IsTrue(spec.stations.Count(s => s.startsWithPlate) == 4);
        }

        [Test]
        public void Story16CourseIncludesTrioSaladOnSkyBalloon()
        {
            var spec = Oc2CourseData.GetCourse("story-1-6");
            Assert.AreEqual(KitchenTheme.SkyBalloon, spec.theme);
            Assert.IsTrue(spec.recipes.Any(r => r.requiredTokens.Length == 3));
        }

        [Test]
        public void PlatingRejectsWholeAndBurntIngredients()
        {
            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("tutorial"));
            var plate = KitchenItemData.CreatePlate();
            var rawLettuce = KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Whole);
            var burntTomato = KitchenItemData.CreateIngredient("tomato", IngredientPrepState.Burnt);

            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, rawLettuce));
            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, burntTomato));
            Assert.AreEqual(0, plate.platedTokens.Count);
        }

        [Test]
        public void PlatingAcceptsValidSaladCombinationAndRejectsDuplicates()
        {
            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("tutorial"));
            var plate = KitchenItemData.CreatePlate();
            var l1 = KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Chopped);
            var l2 = KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Chopped);
            var tom = KitchenItemData.CreateIngredient("tomato", IngredientPrepState.Chopped);

            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, l1));
            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, l2));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, tom));
            Assert.AreEqual(2, plate.platedTokens.Count);
        }

        [Test]
        public void SushiPlatingCombinesCookedRiceNoriAndChoppedFish()
        {
            // Sushi starts at 1-2 after the step-2 scope fix removed it from 1-1.
            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("story-1-2"));
            var plate = KitchenItemData.CreatePlate();
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("rice", IngredientPrepState.Cooked)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("nori", IngredientPrepState.Prepared)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("fish", IngredientPrepState.Chopped)));

            var outcome = engine.DeliverPlate(plate.platedTokens);
            Assert.IsTrue(outcome.accepted);
            Assert.Greater(outcome.pointsAwarded, 100);
        }

        [Test]
        public void DeliveringMatchingOrdersInOrderEscalatesTipMultiplierTo4xAndResetsOnWrongDish()
        {
            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("tutorial"));
            Assert.AreEqual(1, engine.TipMultiplier);

            var firstTokens = engine.ActiveOrders[0].recipe.requiredTokens;
            var res1 = engine.DeliverPlate(firstTokens);
            Assert.IsTrue(res1.accepted);
            Assert.AreEqual(2, engine.TipMultiplier);

            var wrongRes = engine.DeliverPlate(new[] { "fish:chopped" });
            Assert.IsFalse(wrongRes.accepted);
            Assert.AreEqual(1, engine.TipMultiplier);
        }

        [Test]
        public void TipBaseFollowsOrderCardColourBands()
        {
            Assert.AreEqual(Oc2RecipeEngine.TipFreshPoints, Oc2RecipeEngine.TipBaseForRatio(1f));
            Assert.AreEqual(Oc2RecipeEngine.TipFreshPoints, Oc2RecipeEngine.TipBaseForRatio(0.51f));
            Assert.AreEqual(Oc2RecipeEngine.TipMidPoints, Oc2RecipeEngine.TipBaseForRatio(0.5f));
            Assert.AreEqual(Oc2RecipeEngine.TipMidPoints, Oc2RecipeEngine.TipBaseForRatio(0.26f));
            Assert.AreEqual(Oc2RecipeEngine.TipLatePoints, Oc2RecipeEngine.TipBaseForRatio(0.25f));
            Assert.AreEqual(Oc2RecipeEngine.TipLatePoints, Oc2RecipeEngine.TipBaseForRatio(0f));
            Assert.Greater(Oc2RecipeEngine.TipFreshPoints, Oc2RecipeEngine.TipMidPoints);
            Assert.Greater(Oc2RecipeEngine.TipMidPoints, Oc2RecipeEngine.TipLatePoints);
        }

        [Test]
        public void ServingSoonerEarnsALargerTipThanServingLate()
        {
            // Same course, same first order, same x1 multiplier: only the
            // order's remaining time differs between the two engines.
            var spec = Oc2CourseData.GetCourse("tutorial");
            var fast = new Oc2RecipeEngine(spec);
            var slow = new Oc2RecipeEngine(spec);
            var fastOrder = fast.ActiveOrders[0];
            var slowOrder = slow.ActiveOrders[0];
            Assert.AreEqual(fastOrder.recipe.recipeId, slowOrder.recipe.recipeId);
            slowOrder.remainingSeconds = slowOrder.maxSeconds * 0.1f;

            var fastRes = fast.DeliverPlate(fastOrder.recipe.requiredTokens);
            var slowRes = slow.DeliverPlate(slowOrder.recipe.requiredTokens);

            Assert.IsTrue(fastRes.accepted);
            Assert.IsTrue(slowRes.accepted);
            Assert.AreEqual(Oc2RecipeEngine.TipFreshPoints, fastRes.tipPoints);
            Assert.AreEqual(Oc2RecipeEngine.TipLatePoints, slowRes.tipPoints);
            Assert.Greater(fastRes.pointsAwarded, slowRes.pointsAwarded);
        }

        [Test]
        public void StarCalculationMatchesThresholds()
        {
            var spec = Oc2CourseData.GetCourse("tutorial");
            var engine = new Oc2RecipeEngine(spec);
            Assert.AreEqual(0, engine.ComputeStars());

            for (int i = 0; i < 6; i++)
            {
                var t = engine.ActiveOrders[0].recipe.requiredTokens;
                engine.DeliverPlate(t);
            }
            Assert.GreaterOrEqual(engine.ComputeStars(), 2);
        }

        [Test]
        public void WorldMapSamplerLoadsOriginalAndReviewedStagesAndDetectsWaterLanes()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            Assert.AreEqual(78, sampler.Data.stages.Length);

            var g = sampler.Data.terrainGrid;
            Assert.IsNotNull(g);
            int waterCount = g.kindCodes.Count(k => k == 3);
            Assert.Greater(waterCount, 50, "Connected world map should include navigable water pontoon lanes.");

            var tut = sampler.Data.stages.First(s => s.id == "tutorial");
            Vector3 unityTut = WorldMapTerrainSampler.JsonPosToUnity(tut.pos);
            Assert.Less(unityTut.x, 0f);
            Assert.Greater(unityTut.z, 0f); // JSON z=-2.22 maps to Unity North +2.22
        }

        [Test]
        public void AssetCatalogAndBuildScenesAreComplete()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.IsNotNull(catalog);
            Assert.IsNotNull(catalog.malgunFont);
            Assert.IsNotNull(catalog.globalVolumeProfile);
            Assert.IsNotNull(catalog.chefAnimatedFbx);
            Assert.IsNotNull(catalog.worldMapConnectedFbx);
            Assert.IsNotNull(catalog.castleNorthWallFbx);
            Assert.IsNotNull(catalog.bistroNorthWallFbx);
            Assert.IsNotNull(catalog.bistroStoolFbx);
            Assert.IsNotNull(catalog.story12WatersideLanternFbx);
            Assert.IsNotNull(catalog.story15GondolaFbx);
            Assert.IsNotNull(catalog.story21RiverRaftsFbx);
            Assert.IsNotNull(catalog.story22SkyGondolasFbx);
            Assert.IsNotNull(catalog.story23ShuttleBasketFbx);
            Assert.IsNotNull(catalog.story24MineShellFbx);
            Assert.IsNotNull(catalog.story26MineFloorFbx);
            Assert.IsNotNull(catalog.story26TurntableTrimFbx);
            Assert.IsNotNull(catalog.dlcIngredientsFbx);
            Assert.IsNotNull(catalog.flotationTubeVisitorFbx);
            Assert.IsNotNull(catalog.minerVisitorFbx);
            Assert.IsNotNull(catalog.fkChefRosterFbxs);
            Assert.AreEqual(11, catalog.fkChefRosterFbxs.Length);
            for (int i = 0; i < 11; i++) Assert.IsNotNull(catalog.fkChefRosterFbxs[i], $"Missing FK chef {i}");
            Assert.IsNotNull(catalog.tripoChefFbx);
            Assert.IsNotNull(catalog.tripoChefAnimatorController);
            Assert.IsNotNull(catalog.chefKnifeFbx);
            Assert.IsNotNull(catalog.kidVisitorFbx);
            Assert.IsNotNull(catalog.GetSprite("lettuce"));
            Assert.IsNotNull(catalog.GetSprite("fish"));
            Assert.IsNotNull(catalog.GetSprite("pasta"));
            Assert.IsNotNull(catalog.GetSprite("burger_bun"));
            Assert.IsNotNull(catalog.GetSprite("cheese"));
            Assert.IsNotNull(catalog.GetSprite("chicken"));
            Assert.IsNotNull(catalog.GetSprite("potato"));
            Assert.IsNotNull(catalog.GetSprite("mushroom"));
            Assert.IsNotNull(catalog.GetSprite("tortilla"));
            Assert.IsNotNull(catalog.GetSprite("step_fryer"));

            var enabledScenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();
            // World map, kitchen, and the minigame arena (design v3.1, 2026-12-02).
            Assert.AreEqual(3, enabledScenes.Length);
            Assert.IsTrue(enabledScenes[0].EndsWith("WorldMapScene.unity"));
            Assert.IsTrue(enabledScenes[2].EndsWith("MinigameArenaScene.unity"));
            Assert.IsTrue(enabledScenes[1].EndsWith("KitchenStageScene.unity"));
        }

        [Test]
        public void World1AllSevenCoursesLoadDistinctThemesAndValidRecipes()
        {
            var cases = new[]
            {
                ("tutorial", KitchenTheme.Castle),
                ("story-1-1", KitchenTheme.Bistro),
                ("story-1-2", KitchenTheme.WatersidePier),
                ("story-1-3", KitchenTheme.NightSushiMarket),
                ("story-1-4", KitchenTheme.ConveyorBistro),
                ("story-1-5", KitchenTheme.SkyGondola),
                ("story-1-6", KitchenTheme.SkyBalloon)
            };
            foreach (var (id, expectedTheme) in cases)
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.AreEqual(expectedTheme, spec.theme, id);
                Assert.Greater(spec.recipes.Length, 0, id);
                Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ServingPass), $"{id} missing ServingPass");
                Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ChoppingBoard), $"{id} missing ChoppingBoard");
            }
        }

        [Test]
        public void Story15PastaBoilingAndPanSauteingPlatingFlow()
        {
            Assert.IsTrue(Oc2RecipeEngine.NeedsPotCooking("pasta", IngredientPrepState.Whole));
            Assert.IsTrue(Oc2RecipeEngine.NeedsPanCooking("tomato", IngredientPrepState.Chopped));

            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("story-1-5"));
            var plate = KitchenItemData.CreatePlate();

            // Raw chopped tomato is rejected on plate in 1-5; only cooked tomato is allowed
            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("tomato", IngredientPrepState.Chopped)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("pasta", IngredientPrepState.Cooked)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("tomato", IngredientPrepState.Cooked)));

            var outcome = engine.DeliverPlate(plate.platedTokens);
            Assert.IsTrue(outcome.accepted);
            Assert.GreaterOrEqual(outcome.pointsAwarded, 125);
        }

        [Test]
        public void Story14FloorConveyorsPushEastOnNorthLaneAndWestOnSouthLane()
        {
            var spec = Oc2CourseData.GetCourse("story-1-4");
            Vector2 northVel = Oc2CourseData.EvaluateBeltVelocityAt(spec, 0f, 1.65f);
            Vector2 southVel = Oc2CourseData.EvaluateBeltVelocityAt(spec, 0f, -1.65f);
            Vector2 centerVel = Oc2CourseData.EvaluateBeltVelocityAt(spec, 0f, 0f);

            Assert.Greater(northVel.x, 0.5f);
            Assert.Less(southVel.x, -0.5f);
            Assert.AreEqual(Vector2.zero, centerVel);
        }

        [Test]
        public void Story15GondolaSeamBlocksMisalignedCrossing()
        {
            Assert.IsTrue(Oc2CourseData.IsStory15GondolaWalkable(1.10f, 0f, 0f));
            Assert.IsFalse(Oc2CourseData.IsStory15GondolaWalkable(1.10f, 0f, 1.45f));
            Assert.IsTrue(Oc2CourseData.IsStory15GondolaWalkable(2.50f, 1.45f, 1.45f));
        }

        [Test]
        public void ChefRosterDefaultsIncludeCanonicalTenFkChefs()
        {
            Assert.AreEqual(12, Oc2GameSession.ChefRosterNamesKo.Length);
            Assert.AreEqual(12, Oc2GameSession.DedicatedChefModelCount);
            Assert.IsFalse(Oc2GameSession.IsFallbackChefIndex(Oc2GameSession.ClassicChefRosterIndex));
            Assert.IsFalse(Oc2GameSession.IsFallbackChefIndex(Oc2GameSession.TripoChefRosterIndex));
            Assert.IsTrue(Oc2GameSession.IsFallbackChefIndex(Oc2GameSession.DedicatedChefModelCount));
            Assert.AreEqual(0, Oc2GameSession.GetChefRosterIndex(0) >= 0 ? Oc2GameSession.GetChefRosterIndex(0) : -1);
            int before = Oc2GameSession.GetChefRosterIndex(0);
            int next = Oc2GameSession.CycleChefRoster(0, 1);
            Assert.AreNotEqual(before, next);
            Oc2GameSession.SetChefRosterIndex(0, before);
        }

        [Test]
        public void World2AllSixCoursesLoadDistinctThemesAndValidRecipes()
        {
            var cases = new[]
            {
                ("story-2-1", KitchenTheme.RiverRafts),
                ("story-2-2", KitchenTheme.SkyGondola22),
                ("story-2-3", KitchenTheme.SkyShuttle23),
                ("story-2-4", KitchenTheme.MineChasm),
                ("story-2-5", KitchenTheme.CrystalMine),
                ("story-2-6", KitchenTheme.MineTurntable)
            };
            foreach (var (id, expectedTheme) in cases)
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.AreEqual(expectedTheme, spec.theme, id);
                Assert.Greater(spec.recipes.Length, 0, id);
                Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ServingPass), $"{id} missing ServingPass");
                Assert.IsTrue(spec.stations.Any(s => s.kind == StationKind.ChoppingBoard), $"{id} missing ChoppingBoard");
            }
        }

        [Test]
        public void Story21DeepFryerChickenAndChipsPlatingFlow()
        {
            Assert.IsTrue(Oc2RecipeEngine.CanChop("chicken", IngredientPrepState.Whole));
            Assert.IsTrue(Oc2RecipeEngine.NeedsFryerCooking("potato", IngredientPrepState.Chopped));
            Assert.IsTrue(Oc2RecipeEngine.NeedsFryerCooking("chicken", IngredientPrepState.Chopped));

            var engine = new Oc2RecipeEngine(Oc2CourseData.GetCourse("story-2-1"));
            var plate = KitchenItemData.CreatePlate();
            Assert.IsFalse(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("potato", IngredientPrepState.Chopped)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("chicken", IngredientPrepState.Cooked)));
            Assert.IsTrue(engine.TryAddIngredientToPlate(plate, KitchenItemData.CreateIngredient("potato", IngredientPrepState.Cooked)));

            var outcome = engine.DeliverPlate(plate.platedTokens);
            Assert.IsTrue(outcome.accepted);
            Assert.Greater(outcome.pointsAwarded, 100);
        }

        [Test]
        public void Story24BurritoAndStory26CheeseburgerPlatingFlow()
        {
            Assert.AreEqual(IngredientPrepState.Prepared, Oc2RecipeEngine.DefaultCrateState("tortilla"));
            Assert.AreEqual(IngredientPrepState.Prepared, Oc2RecipeEngine.DefaultCrateState("burger_bun"));
            Assert.IsTrue(Oc2RecipeEngine.CanChop("cheese", IngredientPrepState.Whole));

            var eng24 = new Oc2RecipeEngine(Oc2CourseData.GetCourse("story-2-4"));
            var p24 = KitchenItemData.CreatePlate();
            Assert.IsTrue(eng24.TryAddIngredientToPlate(p24, KitchenItemData.CreateIngredient("tortilla", IngredientPrepState.Prepared)));
            Assert.IsTrue(eng24.TryAddIngredientToPlate(p24, KitchenItemData.CreateIngredient("rice", IngredientPrepState.Cooked)));
            Assert.IsTrue(eng24.TryAddIngredientToPlate(p24, KitchenItemData.CreateIngredient("beef", IngredientPrepState.Cooked)));
            Assert.IsTrue(eng24.DeliverPlate(p24.platedTokens).accepted);

            var eng26 = new Oc2RecipeEngine(Oc2CourseData.GetCourse("story-2-6"));
            var p26 = KitchenItemData.CreatePlate();
            Assert.IsTrue(eng26.TryAddIngredientToPlate(p26, KitchenItemData.CreateIngredient("burger_bun", IngredientPrepState.Prepared)));
            Assert.IsTrue(eng26.TryAddIngredientToPlate(p26, KitchenItemData.CreateIngredient("beef", IngredientPrepState.Cooked)));
            Assert.IsTrue(eng26.TryAddIngredientToPlate(p26, KitchenItemData.CreateIngredient("cheese", IngredientPrepState.Chopped)));
            var out26 = eng26.DeliverPlate(p26.platedTokens);
            Assert.IsTrue(out26.accepted);
            Assert.Greater(out26.pointsAwarded, 120);
        }

        [Test]
        public void World2WalkabilityAndTurntableMathMatchGeometry()
        {
            Assert.IsTrue(Oc2CourseData.IsStory21RaftWalkable(0f, 2.0f, 0f, 2.05f));
            Assert.IsFalse(Oc2CourseData.IsStory21RaftWalkable(0f, 0.2f, 0f, 2.05f));

            Assert.IsTrue(Oc2CourseData.IsStory24MineWalkable(-2.8f, 0f));
            Assert.IsFalse(Oc2CourseData.IsStory24MineWalkable(0f, 0f));
            Assert.IsTrue(Oc2CourseData.IsStory24MineWalkable(0f, -2.8f));

            Vector2 rot = Oc2CourseData.RotateStory26PointXZ(0f, 2.1f, 90f);
            Assert.AreEqual(2.1f, rot.x, 0.02f);
            Assert.AreEqual(0f, rot.y, 0.02f);
        }
    }
}
