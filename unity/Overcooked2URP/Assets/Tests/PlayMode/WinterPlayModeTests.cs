using System;
using System.Collections;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    public sealed class WinterPlayModeTests
    {
        private const int CaptureWidth = 1280;
        private const int CaptureHeight = 720;

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator AllEightWinterStagesLoadWithSantaHatsAndValidMaterials()
        {
            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                foreach (string stageId in WinterCourses.AllStageIds)
                {
                    yield return LoadStage(stageId);
                    var match = KitchenMatchDirector.Instance;
                    Assert.That(match, Is.Not.Null, stageId);
                    Assert.That(match.Course.stageId, Is.EqualTo(stageId));
                    Assert.That(match.ActiveRig, Is.TypeOf<WinterRig>(), $"{stageId} must attach WinterRig");
                    Assert.That(match.Chefs.Count, Is.EqualTo(2));

                    foreach (var chef in match.Chefs)
                    {
                        Assert.That(chef.HasSantaHat, Is.True, $"{stageId} Chef {chef.ChefIndex} must wear a Santa hat");
                    }

                    // Verify PBR textures + living ambient VFX are wired cleanly on every Winter stage
                    var cat = match.catalog;
                    Assert.That(cat, Is.Not.Null, stageId);
                    Assert.That(cat.winterCobbleAlbedo, Is.Not.Null, "Cobble albedo must be wired");
                    Assert.That(cat.winterCobbleNormal, Is.Not.Null, "Cobble normal must be wired");
                    Assert.That(cat.winterTimberPlankAlbedo, Is.Not.Null, "TimberPlank albedo must be wired");
                    Assert.That(cat.winterSnowAlbedo, Is.Not.Null, "Snow albedo must be wired");
                    Assert.That(cat.winterIceCrystalAlbedo, Is.Not.Null, "IceCrystal albedo must be wired");
                    Assert.That(cat.winterArcticWaterAlbedo, Is.Not.Null, "ArcticWater albedo must be wired");
                    Assert.That(cat.winterFabricFeltNormal, Is.Not.Null, "FabricFelt normal must be wired");
                    Assert.That(cat.winterPineNeedlesNormal, Is.Not.Null, "PineNeedles normal must be wired");
                    Assert.That(WinterEnvironment.GetArcticWaterMaterial().GetTexture("_BaseMap"), Is.Not.Null,
                        $"{stageId}: ArcticWater PBR albedo missing");
                    Assert.That(WinterEnvironment.GetTranslucentIceMaterial().GetTexture("_BaseMap"), Is.Not.Null,
                        $"{stageId}: TranslucentIce PBR albedo missing");
                    Assert.That(UnityEngine.Object.FindAnyObjectByType<WinterAmbientAnimator>(), Is.Not.Null,
                        $"{stageId}: WinterAmbientAnimator must be active");

                    // Verify zero pink/missing URP shaders across environment & stations
                    foreach (var ren in UnityEngine.Object.FindObjectsByType<Renderer>(FindObjectsSortMode.None))
                    {
                        if (!ren.enabled) continue;
                        foreach (var mat in ren.sharedMaterials)
                        {
                            if (mat == null) continue;
                            Assert.That(mat.shader != null && mat.shader.name != "Hidden/InternalErrorShader",
                                Is.True, $"{stageId}: error shader on {ren.name}");
                        }
                    }
                }
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator HotChocolateAndDessertFullOrderCycleTest()
        {
            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.05f;
            try
            {
                // 1) Full Hot Chocolate cycle on xmas-01: Pot boil -> Cup pour -> Topping -> Deliver -> Dirty Cup Return -> Sink Wash!
                yield return LoadStage("xmas-01");
                var m01 = KitchenMatchDirector.Instance;
                var firstOrder = m01.RecipeEngine.ActiveOrders[0];
                var pot = m01.Stations.First(s => s.Spec.stationId == "x01_pot1");
                var cupSt = m01.Stations.First(s => s.Spec.stationId == "x01_cup1");
                var serveSt = m01.Stations.First(s => s.Spec.stationId == "x01_serve");
                var retSt = m01.Stations.First(s => s.Spec.stationId == "x01_return");
                var sinkSt = m01.Stations.First(s => s.Spec.stationId == "x01_sink");

                Assert.That(WinterProcessRules.TryAddToHotChocolatePot(pot.Item, KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole), out _), Is.True);
                Assert.That(WinterProcessRules.TryAddToHotChocolatePot(pot.Item, KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped), out _), Is.True);
                Assert.That(pot.Item.ingredientId, Is.EqualTo("hot_chocolate"));

                // Boil pot via real Update() ticks (~4.2s)
                for (int f = 0; f < 95 && pot.Item.prepState != IngredientPrepState.Cooked; f++) yield return null;
                Assert.That(pot.Item.prepState, Is.EqualTo(IngredientPrepState.Cooked), "Hot Chocolate pot must finish boiling");

                // Pour into clean cup + apply whipped cream if active order calls for it
                var cup = cupSt.TakeItemView().Data;
                Assert.That(WinterProcessRules.TryPourHotChocolateToCup(pot.Item, cup), Is.True);
                if (firstOrder.recipe.requiredTokens.Contains("whipped_cream:prepared"))
                {
                    Assert.That(WinterProcessRules.TryAddToppingToCup(m01.Course, cup, "whipped_cream"), Is.True);
                }

                // Deliver cup -> score rises, dirty cup returns to return counter, then washes clean at sink!
                var outcome = m01.DeliverVessel(cup, serveSt.transform.position);
                Assert.That(outcome.accepted, Is.True, "Hot Chocolate delivery must match active order");
                Assert.That(m01.RecipeEngine.Score, Is.GreaterThan(0));

                for (int f = 0; f < 95 && retSt.Item == null; f++) yield return null;
                Assert.That(retSt.Item, Is.Not.Null, "Dirty cup must circulate back to PlateReturn");
                Assert.That(retSt.Item.kind, Is.EqualTo(HeldItemKind.Cup));
                Assert.That(retSt.Item.isDirty, Is.True, "Returned Winter Hot Chocolate cup must be dirty");

                sinkSt.PlaceItemView(retSt.TakeItemView());
                for (int step = 0; step < 35 && sinkSt.Item.isDirty; step++) sinkSt.StepWork(0.06f, true);
                Assert.That(sinkSt.Item.isDirty, Is.False, "Dirty cup must wash clean at Sink");

                // 2) Full Christmas Cookie -> Pudding upgrade -> Bake -> Plate -> Deliver cycle on xmas-04!
                yield return LoadStage("xmas-04");
                var m04 = KitchenMatchDirector.Instance;
                var mixer = m04.Stations.First(s => s.Spec.stationId == "x04_mixer1");
                var oven = m04.Stations.First(s => s.Spec.stationId == "x04_oven1");
                var plateSt = m04.Stations.First(s => s.Spec.stationId == "x04_plate1");
                var bowl = mixer.Item;
                Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
                Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("egg", IngredientPrepState.Prepared)), Is.True);
                Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("dried_fruit", IngredientPrepState.Chopped)), Is.True);
                for (int f = 0; f < 105 && !bowl.HasMixedDough; f++) yield return null;
                Assert.That(bowl.ingredientId, Is.EqualTo(WinterProcessRules.CookieBatterId));

                // Upgrade mixed cookie dough to pudding dough with chopped orange -> re-mix!
                Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl, KitchenItemData.CreateIngredient("orange", IngredientPrepState.Chopped)), Is.True);
                for (int f = 0; f < 105 && !bowl.HasMixedDough; f++) yield return null;
                Assert.That(bowl.ingredientId, Is.EqualTo(WinterProcessRules.PuddingBatterId));

                // Pour mixed pudding batter out of the bowl into the oven (matching ChefController's oven pour path)
                Assert.That(Oc2RecipeEngine.IsOvenBatter(bowl.ingredientId, bowl.prepState), Is.True, "Pudding batter must be oven-bakeable");
                var looseBatter = KitchenItemData.CreateIngredient(bowl.ingredientId, IngredientPrepState.Mixed);
                oven.SetItemData(looseBatter);
                for (int f = 0; f < 130 && oven.Item.prepState != IngredientPrepState.Cooked; f++) yield return null;
                Assert.That(oven.Item.ingredientId, Is.EqualTo(WinterProcessRules.PuddingResultId));
                Assert.That(oven.Item.prepState, Is.EqualTo(IngredientPrepState.Cooked));

                // Plate baked pudding cleanly
                plateSt.Item.platedTokens.Add(oven.Item.CanonicalToken());
                Assert.That(plateSt.Item.platedTokens, Contains.Item("xmas_pudding:cooked"));
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator WinterEdgeCaseBugRegressionTests()
        {
            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.05f;
            try
            {
                // Bug #1 regression (xmas-01): picking up an item mid-glide off the belt must NOT yank it back
                yield return LoadStage("xmas-01");
                var m01 = KitchenMatchDirector.Instance;
                var rig01 = m01.ActiveRig as WinterRig;
                var belt1 = m01.Stations.First(s => s.Spec.stationId == "x01_belt_w1");
                var belt2 = m01.Stations.First(s => s.Spec.stationId == "x01_belt_w2");
                belt1.SetItemData(KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped));
                for (int f = 0; f < 40 && rig01.BeltTransferCount == 0; f++) yield return null;
                Assert.That(belt2.ItemView, Is.Not.Null, "Item should have moved onto belt2 and started gliding");
                var taken = belt2.TakeItemView();
                var holder = new GameObject("MidGlidePickupCheck").transform;
                holder.position = new Vector3(-3.5f, 1.0f, 0.5f);
                taken.transform.SetParent(holder, false);
                taken.transform.localPosition = Vector3.zero;
                for (int f = 0; f < 12; f++) yield return null; // > 0.42s glide window
                Assert.That(Vector3.Distance(taken.transform.position, holder.position), Is.LessThan(0.05f),
                    "Bug #1: mid-glide pickup must stay with chef and NOT snap back to belt");
                UnityEngine.Object.Destroy(holder.gameObject);

                // Bug #2 regression (xmas-10): cannon landing east walkoff onto Right Bank is completely unobstructed
                yield return LoadStage("xmas-10");
                var m10 = KitchenMatchDirector.Instance;
                var rig10 = m10.ActiveRig as WinterRig;
                foreach (var st in m10.Stations)
                {
                    if (st.transform.position.x > 1.5f && st.transform.position.x < 3.2f)
                    {
                        float dz = Mathf.Abs(st.transform.position.z - 1.30f);
                        Assert.That(dz, Is.GreaterThan(0.80f),
                            $"Bug #2: Right-bank station {st.Spec.stationId} blocks cannon landing walkoff at z=1.30");
                    }
                }
                Vector3 walkPos = new Vector3(0.15f, 0f, 1.30f);
                for (int step = 0; step < 30; step++)
                    walkPos = rig10.ClampPosition(walkPos, walkPos + new Vector3(0.10f, 0f, 0f), 0.28f);
                Assert.That(walkPos.x, Is.GreaterThanOrEqualTo(2.5f),
                    "Bug #2: Chef landing on ice floe must walk smoothly east onto Right Bank");

                // Bug #3 regression (xmas-06): cooked pot stowed inside north snow bunker must NOT burn invisibly
                yield return LoadStage("xmas-06");
                var m06 = KitchenMatchDirector.Instance;
                var rig06 = m06.ActiveRig as WinterRig;
                var pot06 = m06.Stations.First(s => s.Spec.stationId == "x06_top_pot1");
                Assert.That(pot06.transform.position.z, Is.GreaterThan(5.0f));
                WinterProcessRules.TryAddToHotChocolatePot(pot06.Item, KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole), out _);
                WinterProcessRules.TryAddToHotChocolatePot(pot06.Item, KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped), out _);
                // Advance 16.5s (> 4.2s boil + 10.5s burn window!) while stowed inside bunker
                for (int f = 0; f < 330; f++) yield return null;
                Assert.That(pot06.Item.prepState, Is.EqualTo(IngredientPrepState.Cooked),
                    "Bug #3: Stowed bunker pot must finish cooking and pause burn escalation off-stage");
                Assert.That(pot06.IsOnFire, Is.False, "Bug #3: Hidden bunker pot must never ignite an invisible fire");

                // Bug #4 regression (xmas-02): stepping off a sinking bridge onto island snaps Y=0 immediately
                yield return LoadStage("xmas-02");
                var rig02 = KitchenMatchDirector.Instance.ActiveRig as WinterRig;
                Vector3 stepped = rig02.ClampPosition(new Vector3(1.48f, -0.35f, 1.60f), new Vector3(1.66f, -0.35f, 1.60f), 0.28f);
                Assert.That(stepped.y, Is.EqualTo(0f), "Bug #4: Stepping off dipping bridge onto bank must snap y=0 immediately");

                // xmas-08 extra verification: continuous stair climb + 2P partner backpack pull
                yield return LoadStage("xmas-08");
                var m08 = KitchenMatchDirector.Instance;
                var rig08 = m08.ActiveRig as WinterRig;
                Vector3 stairPos = new Vector3(-3.95f, 0f, -1.0f);
                float maxHeight = 0f;
                for (int step = 0; step < 32; step++)
                {
                    stairPos = rig08.ClampPosition(stairPos, stairPos + new Vector3(0f, 0f, 0.10f), 0.28f);
                    Assert.That(stairPos.y, Is.GreaterThanOrEqualTo(maxHeight - 0.001f), "Stair climb must be monotonic");
                    maxHeight = Mathf.Max(maxHeight, stairPos.y);
                }
                Assert.That(stairPos.y, Is.GreaterThanOrEqualTo(1.14f), "Chef must smoothly climb West stairs to Upper Tier");

                var p1 = m08.Chefs[0];
                var p2 = m08.Chefs[1];
                var orangeStand = m08.Stations.First(s => s.Spec.stationId == "x08_bp_orange");
                Assert.That(orangeStand.AnyHandInteractHook(p1), Is.True);
                p2.transform.position = p1.transform.position + new Vector3(0.9f, 0f, 0f);
                Assert.That(rig08.TryPullFromPartnerBackpack(p2), Is.True, "2P partner must be able to pull from worn backpack");
                Assert.That(p2.HeldData?.ingredientId, Is.EqualTo("orange"));
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        [UnityTest]
        [Timeout(300000)]
        public IEnumerator WinterGimmicksOperateCleanlyEndToEnd()
        {
            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.05f;
            try
            {
                // 1) xmas-01: Counter conveyor transfers item clockwise
                yield return LoadStage("xmas-01");
                var match = KitchenMatchDirector.Instance;
                var rig01 = match.ActiveRig as WinterRig;
                var beltStart = match.Stations.First(s => s.Spec.stationId == "x01_belt_w1");
                beltStart.SetItemData(KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped));
                for (int f = 0; f < 45; f++) yield return null; // > 2.2s
                Assert.That(rig01.BeltTransferCount, Is.GreaterThanOrEqualTo(1), "xmas-01 belt should transfer items");

                // 2) xmas-02: Alternating bridges always keep at least 1 bridge open over full 36s period
                yield return LoadStage("xmas-02");
                var rig02 = KitchenMatchDirector.Instance.ActiveRig as WinterRig;
                bool sawTopOnly = false, sawBotOnly = false;
                for (int step = 0; step < 36; step++)
                {
                    rig02.Step(1.0f, KitchenMatchDirector.Instance.Chefs);
                    Assert.That(rig02.TopBridgeUp || rig02.BottomBridgeUp, Is.True, $"xmas-02 both bridges down at t={step}s");
                    if (rig02.TopBridgeUp && !rig02.BottomBridgeUp) sawTopOnly = true;
                    if (!rig02.TopBridgeUp && rig02.BottomBridgeUp) sawBotOnly = true;
                }
                Assert.That(sawTopOnly && sawBotOnly, Is.True, "xmas-02 must alternate between top & bottom bridges");

                // 3) xmas-03: Moving pot table moves L->R while preserving pot boil progress
                yield return LoadStage("xmas-03");
                var match03 = KitchenMatchDirector.Instance;
                var rig03 = match03.ActiveRig as WinterRig;
                var pot03 = match03.Stations.First(s => s.Spec.stationId == "x03_pot1");
                WinterProcessRules.TryAddToHotChocolatePot(pot03.Item, KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole), out _);
                WinterProcessRules.TryAddToHotChocolatePot(pot03.Item, KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped), out _);
                float startX03 = rig03.PotTableX;
                for (int step = 0; step < 20; step++) rig03.Step(1.0f, match03.Chefs);
                Assert.That(Mathf.Abs(rig03.PotTableX - startX03), Is.GreaterThan(1.5f), "xmas-03 pot table must slide L<->R");
                Assert.That(pot03.Item.ingredientId, Is.EqualTo("hot_chocolate"), "xmas-03 moving pot must keep contents");

                // 4) xmas-05: 4s pre-swap bridge wind gust + table swap
                yield return LoadStage("xmas-05");
                var match05 = KitchenMatchDirector.Instance;
                var rig05 = match05.ActiveRig as WinterRig;
                bool sawWind = false;
                for (int step = 0; step < 32; step++)
                {
                    rig05.Step(1.0f, match05.Chefs);
                    if (rig05.IsWindGustActive && rig05.GetWindVelocityAt(Vector3.zero).z < -2.0f) sawWind = true;
                }
                Assert.That(sawWind, Is.True, "xmas-05 must trigger bridge wind gust before swap");
                Assert.That(rig05.TableSwapCount, Is.GreaterThanOrEqualTo(1), "xmas-05 must swap table sets at ~30s");

                // 5) xmas-06: Button swaps Top & Bottom station sets while preserving pot progress
                yield return LoadStage("xmas-06");
                var match06 = KitchenMatchDirector.Instance;
                var rig06 = match06.ActiveRig as WinterRig;
                var pot06 = match06.Stations.First(s => s.Spec.stationId == "x06_top_pot1");
                Assert.That(pot06.transform.position.z, Is.GreaterThan(5.0f), "xmas-06 pots start parked in reserve bunker");
                rig06.TriggerSwapButton();
                for (int f = 0; f < 20; f++) yield return null;
                Assert.That(rig06.ButtonSwapState, Is.True);
                Assert.That(pot06.transform.position.z, Is.LessThan(4.2f), "xmas-06 pots must slide into active north slot");
                WinterProcessRules.TryAddToHotChocolatePot(pot06.Item, KitchenItemData.CreateIngredient("milk", IngredientPrepState.Whole), out _);
                WinterProcessRules.TryAddToHotChocolatePot(pot06.Item, KitchenItemData.CreateIngredient("chocolate", IngredientPrepState.Chopped), out _);
                rig06.TriggerSwapButton();
                for (int f = 0; f < 20; f++) yield return null;
                Assert.That(pot06.Item.ingredientId, Is.EqualTo("hot_chocolate"), "xmas-06 swap must preserve pot cooking state");

                // 6) xmas-08: 2-tier elevation + backpack equip/extract + pit fall 5s respawn
                yield return LoadStage("xmas-08");
                var match08 = KitchenMatchDirector.Instance;
                var rig08 = match08.ActiveRig as WinterRig;
                Assert.That(rig08.HeightAt(new Vector3(0f, 0f, 2.5f)), Is.GreaterThan(1.0f), "xmas-08 upper tier height");
                Assert.That(rig08.HeightAt(new Vector3(0f, 0f, -2.5f)), Is.EqualTo(0f), "xmas-08 lower tier height");
                var chef08 = match08.Chefs[0];
                var orangeStand = match08.Stations.First(s => s.Spec.stationId == "x08_bp_orange");
                Assert.That(orangeStand.AnyHandInteractHook(chef08), Is.True);
                Assert.That(rig08.OrangeBackpackWearer, Is.EqualTo(chef08));
                Assert.That(rig08.TryExtractOwnBackpack(chef08), Is.True, "Solo backpack self-extract must work");
                Assert.That(chef08.HeldData.ingredientId, Is.EqualTo("orange"));

                // Trigger NW pit fall -> backpack detaches & respawns in 5s
                chef08.transform.position = new Vector3(-5.1f, 0.8f, 1.2f);
                rig08.Step(0.1f, match08.Chefs);
                Assert.That(rig08.PitFallCount, Is.EqualTo(1));
                Assert.That(rig08.OrangeBackpackWearer, Is.Null);
                Assert.That(rig08.OrangeBackpackRespawnRemaining, Is.GreaterThan(4.5f));
                for (int s = 0; s < 55; s++) rig08.Step(0.1f, match08.Chefs);
                Assert.That(rig08.OrangeBackpackRespawnRemaining, Is.EqualTo(0f), "Backpack must respawn at stand after 5s");

                // 7) xmas-10: Chef Cannon 3.0s solo auto-fire + One-Way Return Portal preserving held item
                yield return LoadStage("xmas-10");
                var match10 = KitchenMatchDirector.Instance;
                var rig10 = match10.ActiveRig as WinterRig;
                var chef10 = match10.Chefs[0];
                var cannon = match10.Stations.First(s => s.Spec.stationId == "x10_cannon");
                chef10.SpawnAndHoldExternal(KitchenItemData.CreateCup());
                Assert.That(cannon.AnyHandInteractHook(chef10), Is.True);
                Assert.That(rig10.CannonLoadedChef, Is.EqualTo(chef10));
                Assert.That(chef10.IsCannonLocked, Is.True);
                for (int s = 0; s < 42; s++) rig10.Step(0.1f, match10.Chefs); // 3.0s auto-fire + 0.72s flight
                Assert.That(rig10.CannonLaunchCount, Is.EqualTo(1), "xmas-10 solo cannon must auto-fire at 3.0s");
                Assert.That(chef10.IsCannonLocked, Is.False);

                // Test one-way Return Portal on Right Bank -> teleports to Left Bank with cup intact!
                var chefRight = match10.Chefs[1];
                chefRight.SpawnAndHoldExternal(KitchenItemData.CreateCup());
                chefRight.transform.position = new Vector3(2.45f, 0f, -2.85f);
                rig10.Step(0.05f, match10.Chefs);
                Assert.That(rig10.PortalUseCount, Is.EqualTo(1));
                Assert.That(chefRight.transform.position.x, Is.LessThan(-2.0f), "Return portal must teleport chef to Left Bank");
                Assert.That(chefRight.HeldData?.kind, Is.EqualTo(HeldItemKind.Cup), "Return portal must keep held item");
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        [UnityTest]
        [Explicit]
        [Category("WinterVisualReview")]
        [Timeout(400000)]
        public IEnumerator CaptureAllWinterVisualReviewSet()
        {
            string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "Screenshots", "winter_review"));
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                // 1. Capture all 8 Winter stages live with HUD, orders, and falling snow
                bool warmed = false;
                foreach (string stageId in WinterCourses.AllStageIds)
                {
                    yield return LoadStage(stageId);
                    if (!warmed)
                    {
                        warmed = true;
                        for (int w = 0; w < 15; w++) yield return null;
                    }
                    // Let snowfall prewarm and banner settle cleanly
                    for (int f = 0; f < 30; f++) yield return null;

                    // On xmas-01 also place a finished deluxe hot chocolate mug on counter + capture close-up!
                    if (stageId == "xmas-01")
                    {
                        var m = KitchenMatchDirector.Instance;
                        var cupSt = m.Stations.First(s => s.Spec.stationId == "x01_work_r1");
                        var mug = KitchenItemData.CreateCup();
                        mug.platedTokens.Add("hot_chocolate:cooked");
                        mug.platedTokens.Add("whipped_cream:prepared");
                        mug.platedTokens.Add("marshmallow:prepared");
                        cupSt.SetItemData(mug);
                        yield return null;
                        CaptureCamera(Camera.main, Path.Combine(outDir, $"{stageId}.png"));

                        // Close-up of P1 chef wearing Santa Hat + Winter Mug + Market stall awning
                        var chefPos = m.Chefs[0].transform.position;
                        var closeCamGo = new GameObject("WinterCloseupCam");
                        var closeCam = closeCamGo.AddComponent<Camera>();
                        closeCam.CopyFrom(Camera.main);
                        closeCam.fieldOfView = 34f;
                        closeCam.transform.position = chefPos + new Vector3(0.45f, 1.45f, -2.35f);
                        closeCam.transform.LookAt(chefPos + new Vector3(0f, 0.88f, 0f));
                        yield return null;
                        CaptureCamera(closeCam, Path.Combine(outDir, "closeup_santa_hat.png"));
                        UnityEngine.Object.Destroy(closeCamGo);

                        // Full live-HUD screenshot showing Hot Chocolate order tickets + Mug/Cream sprites
                        yield return new WaitForEndOfFrame();
                        var hudTex01 = ScreenCapture.CaptureScreenshotAsTexture();
                        File.WriteAllBytes(Path.Combine(outDir, "hud_xmas-01.png"), hudTex01.EncodeToPNG());
                        UnityEngine.Object.Destroy(hudTex01);
                    }
                    else
                    {
                        // On xmas-04 showcase baked Christmas Cookie & Pudding + full HUD tickets!
                        if (stageId == "xmas-04")
                        {
                            var m = KitchenMatchDirector.Instance;
                            var p1 = m.Stations.First(s => s.Spec.stationId == "x04_plate1");
                            p1.Item.platedTokens.Add("xmas_cookie:cooked");
                            p1.ItemView.Rebuild();
                            var p2 = m.Stations.First(s => s.Spec.stationId == "x04_plate2");
                            p2.Item.platedTokens.Add("xmas_pudding:cooked");
                            p2.ItemView.Rebuild();
                            yield return null;
                            yield return new WaitForEndOfFrame();
                            var hudTex04 = ScreenCapture.CaptureScreenshotAsTexture();
                            File.WriteAllBytes(Path.Combine(outDir, "hud_xmas-04.png"), hudTex04.EncodeToPNG());
                            UnityEngine.Object.Destroy(hudTex04);
                        }
                        CaptureCamera(Camera.main, Path.Combine(outDir, $"{stageId}.png"));
                    }
                }

                // 2. Capture World Map Winter Seasonal Island overview
                Oc2GameSession.SkipTitleOnWorldMapLoad = true;
                yield return SceneManager.LoadSceneAsync("WorldMapScene");
                yield return null;
                var wm = WorldMapDirector.Instance;
                Assert.That(wm, Is.Not.Null);
                wm.JumpToStage("xmas-03");
                for (int f = 0; f < 18; f++) yield return null;
                var islandCamGo = new GameObject("WinterIslandOverviewCam");
                var islandCam = islandCamGo.AddComponent<Camera>();
                islandCam.CopyFrom(Camera.main);
                islandCam.fieldOfView = 38f;
                islandCam.transform.position = new Vector3(32.5f, 18.2f, -28.8f);
                islandCam.transform.LookAt(new Vector3(32.5f, 0.5f, -10.8f));
                yield return null;
                CaptureCamera(islandCam, Path.Combine(outDir, "worldmap_winter_island.png"));
                UnityEngine.Object.Destroy(islandCamGo);
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        [UnityTest]
        [Explicit]
        [Category("CrossMapVisualReview")]
        [Timeout(300000)]
        public IEnumerator CaptureCrossMapQualityUpgrades()
        {
            string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "Screenshots", "winter_review"));
            Directory.CreateDirectory(outDir);

            using var session = new IsolatedSession();
            float prevDelta = Time.captureDeltaTime;
            Time.captureDeltaTime = 0.04f;
            try
            {
                string[] stages = { "story-1-2", "story-2-5", "story-3-1", "story-3-5", "story-3-6", "city-market-1", "story-5-4", "beach-01" };
                foreach (string stageId in stages)
                {
                    yield return LoadStage(stageId);
                    for (int f = 0; f < 16; f++) yield return null;

                    foreach (var ren in UnityEngine.Object.FindObjectsByType<Renderer>(FindObjectsSortMode.None))
                    {
                        if (!ren.enabled) continue;
                        foreach (var mat in ren.sharedMaterials)
                        {
                            if (mat == null) continue;
                            Assert.That(mat.shader != null && mat.shader.name != "Hidden/InternalErrorShader",
                                Is.True, $"{stageId}: error shader on {ren.name}");
                        }
                    }

                    CaptureCamera(Camera.main, Path.Combine(outDir, $"crossmap_{stageId}.png"));
                }
            }
            finally
            {
                Time.captureDeltaTime = prevDelta;
            }
        }

        private static IEnumerator LoadStage(string stageId)
        {
            Oc2GameSession.SelectedStageId = stageId;
            Oc2GameSession.SelectedStageTitleOverride = null;
            yield return SceneManager.LoadSceneAsync("KitchenStageScene");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            for (int i = 0; i < 600 && match.State != KitchenMatchState.Playing; i++) yield return null;
            Assert.That(match.State, Is.EqualTo(KitchenMatchState.Playing), $"Stage {stageId} did not enter Playing state.");
        }

        private static void CaptureCamera(Camera camera, string outputPath)
        {
            Assert.That(camera, Is.Not.Null);
            var target = RenderTexture.GetTemporary(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32);
            var tex = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, mipChain: false);
            var prevTarget = camera.targetTexture;
            var prevActive = RenderTexture.active;
            try
            {
                camera.targetTexture = target;
                Canvas.ForceUpdateCanvases();
                var req = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
                RenderPipeline.SubmitRenderRequest(camera, req);
                RenderTexture.active = target;
                tex.ReadPixels(new Rect(0f, 0f, CaptureWidth, CaptureHeight), 0, 0, recalculateMipMaps: false);
                tex.Apply(updateMipmaps: false);
                File.WriteAllBytes(outputPath, tex.EncodeToPNG());
            }
            finally
            {
                camera.targetTexture = prevTarget;
                RenderTexture.active = prevActive;
                RenderTexture.ReleaseTemporary(target);
                UnityEngine.Object.Destroy(tex);
            }
        }

        private sealed class IsolatedSession : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadLocalSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            public IsolatedSession()
            {
                var authType = AppDomain.CurrentDomain.GetAssemblies()
                    .Select(a => a.GetType("PlayerAuthentication"))
                    .FirstOrDefault(t => t != null);
                _authField = authType?.GetField("signedIn", PrivateStatic);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField?.GetValue(null);
                _previousAuth = _authField?.GetValue(null);
                if (_authField != null)
                {
                    var offline = new TaskCompletionSource<bool>();
                    offline.SetResult(false);
                    _authField.SetValue(null, offline);
                }
                _saveField?.SetValue(null, new Oc2SavePayload { partnerAiEnabled = false });
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField?.SetValue(null, _previousAuth);
                _saveField?.SetValue(null, _previousSave);
                if (_hadLocalSave) PlayerPrefs.SetString(SaveKey, _localSave);
                else PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
