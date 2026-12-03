using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace Overcooked.Tests
{
    /// <summary>
    /// Feedback pass probes (2026-11-26): the interaction-feedback audit found
    /// clips and motion that shipped unconnected - the throw/catch clips, the
    /// sink water loop, the chop soft/wet families, bellows feedback, order
    /// ticket animation, and mixer/blender body motion. These tests drive the
    /// real interaction path (same FaceStation + Trigger harness as the step
    /// 2/6 suites) and assert the feedback actually fires: a clip playing in
    /// the audio pool, a loop registered under its id, a ticket observed
    /// mid-animation, a station view measurably tilting while it works.
    /// </summary>
    public sealed class FeedbackPlayModeTests
    {
        [UnityTest]
        public IEnumerator AllPlacedStagesPlayTheirBaseAndUrgentClips()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            var audio = Oc2AudioDirector.Instance;
            var bank = Resources.LoadAll<AudioClip>("Audio");
            Assert.That(bank, Is.Not.Empty);
            int nonStageCount = bank.Count(c => !Oc2AudioDirector.IsStageBgmKey(c.name));
            Assert.That(audio.LoadedClipCount, Is.EqualTo(nonStageCount));
            foreach (var clip in bank)
            {
                Assert.That(clip.samples, Is.GreaterThan(0), clip.name);
                Assert.That(audio.HasClip(clip.name), Is.True, clip.name);
            }

            foreach (var stage in WorldMapTerrainSampler.LoadFromResources().Data.stages)
            {
                var course = Oc2CourseData.GetCourse(stage.id);
                Oc2AudioDirector.BgmKeysForCourse(course, out string baseKey, out string urgentKey);
                // Per-stage BGM (2026-11-28): PlayCourseBgm prefers the
                // stage's own dedicated track as the base and only falls
                // back to the theme pair; the hurry switch still goes to
                // the theme urgent track.
                string stageKey = Oc2AudioDirector.StageBgmKeyForCourse(course);
                string expectedBase = stageKey != null && audio.HasClip(stageKey) ? stageKey : baseKey;
                audio.PlayCourseBgm(course);
                yield return AwaitMusicPlaying(audio, expectedBase, $"{stage.id} base");
                audio.SetKitchenHurry(true);
                yield return AwaitMusicPlaying(audio, urgentKey, $"{stage.id} urgent");
            }
            audio.PlayFrontendBgm(Oc2AudioDirector.MenuBgmKey);
        }

        [UnityTest]
        public IEnumerator FloorFireLoopStopsAfterTheLastZoneIsExtinguished()
        {
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;

            var parent = new GameObject("TestFloorFire");
            string loopId = $"environment-fire:{parent.transform.GetInstanceID()}";
            var fire = new EnvironmentFireField(parent.transform, new[] { Vector3.zero, Vector3.right * 3f },
                0.6f, 1f, 30f, null, null);
            try
            {
                fire.Step(1f, Array.Empty<ChefController>());
                Assert.That(LoopIsPlaying(loopId), Is.True);
                Assert.That(fire.TryExtinguishNear(Vector3.zero, 1f), Is.True);
                Assert.That(LoopIsPlaying(loopId), Is.True, "Another zone is still burning.");
                Assert.That(fire.TryExtinguishNear(Vector3.right * 3f, 1f), Is.True);
                Assert.That(LoopIsPlaying(loopId), Is.False);
            }
            finally
            {
                Oc2AudioDirector.Instance.StopLoop(loopId);
                UnityEngine.Object.Destroy(parent);
            }
        }

        [UnityTest]
        public IEnumerator StageSelectionAndReturnReplaceMusicDuringLoading()
        {
            yield return LaunchStage("story-1-2");
            var audio = Oc2AudioDirector.Instance;
            yield return AwaitMusic(audio, "bgm_stage_story-1-2");
            audio.SetKitchenHurry(true);
            yield return AwaitMusic(audio, "bgm_water_urgent_01");

            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(audio.PlayLoop("test:wash", "wash_water_loop_01"), Is.True);
            yield return AwaitLoadingFinished();
            match.ReturnToWorldMap();
            Assert.That(IsMusicPlaying(audio, "bgm_worldmap_01"), Is.True, "Map music should start as soon as the return load begins.");
            Assert.That(LoopIsPlaying("test:wash"), Is.False, "Kitchen loops should stop when leaving the kitchen.");

            audio.SetKitchenHurry(true);
            Assert.That(audio.IsKitchenHurry, Is.False, "A stale kitchen event must not replace frontend music.");
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
            yield return AwaitMusic(audio, "bgm_worldmap_01");
            yield return AwaitLoadingFinished();

            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            map.LaunchStage("story-4-3");
            Assert.That(IsMusicPlaying(audio, "bgm_stage_story-4-3"), Is.True, "The selected stage's base track should start during its load.");
            yield return AwaitSceneRealtime("KitchenStageScene", "The second stage did not load");
            yield return AwaitMusic(audio, "bgm_stage_story-4-3");
            audio.SetKitchenHurry(true);
            yield return AwaitMusic(audio, "bgm_camp_urgent_01");
            Assert.That(IsMusicPlaying(audio, "bgm_water_urgent_01"), Is.False);
            yield return AwaitLoadingFinished();
        }

        [UnityTest]
        public IEnumerator RestartStartsTheBaseTrackDuringLoading()
        {
            yield return LaunchStage("story-1-2");
            var audio = Oc2AudioDirector.Instance;
            yield return AwaitMusic(audio, "bgm_stage_story-1-2");
            audio.SetKitchenHurry(true);
            yield return AwaitMusic(audio, "bgm_water_urgent_01");
            yield return AwaitLoadingFinished();

            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            match.RestartRound();
            Assert.That(IsMusicPlaying(audio, "bgm_stage_story-1-2"), Is.True, "Restart should replace the urgent track during the load.");
            yield return AwaitMusic(audio, "bgm_stage_story-1-2");
            Assert.That(audio.IsKitchenHurry, Is.False);
            yield return AwaitLoadingFinished();
        }

        private static bool IsMusicPlaying(Oc2AudioDirector audio, string clipName) =>
            audio.GetComponents<AudioSource>().Any(source => source.loop && source.isPlaying && source.clip?.name == clipName);

        private static IEnumerator AwaitMusic(Oc2AudioDirector audio, string clipName)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 8d;
            while (audio.BgmSource.clip?.name != clipName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(audio.BgmSource.clip?.name, Is.EqualTo(clipName));
            Assert.That(audio.BgmSource.isPlaying, Is.True);
        }

        private static IEnumerator AwaitMusicPlaying(Oc2AudioDirector audio, string clipName, string because)
        {
            // IsMusicPlaying scans every BGM source, so it also sees the
            // incoming clip while a crossfade is still in flight. The wait
            // is on real time: batch frames can take ~1 ms, so a frame
            // budget is not a time budget.
            double deadline = Time.realtimeSinceStartupAsDouble + 8d;
            while (!IsMusicPlaying(audio, clipName) && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(IsMusicPlaying(audio, clipName), Is.True, because);
        }

        private static IEnumerator AwaitLoadingFinished()
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (Oc2LoadingScreen.IsTransitioning && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(Oc2LoadingScreen.IsTransitioning, Is.False);
        }

        [UnityTest]
        public IEnumerator PickingUpAndPlacingAnItemPreservesItsVisiblePath()
        {
            yield return LaunchStage("story-1-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var crate = FindCrate(match, "fish");
            FaceStation(match, chef, crate);
            chef.TriggerInteract();
            var item = chef.HeldView;
            Assert.That(item, Is.Not.Null);
            var art = item.transform.Find("ItemPresentation");
            Assert.That(Vector3.Distance(art.position, crate.transform.TransformPoint(crate.SurfaceLocalPos)),
                Is.LessThan(.015f), "The fish starts in the crate.");
            Assert.That(art.localPosition.sqrMagnitude, Is.GreaterThan(.001f));
            yield return new WaitForSeconds(.23f);
            Assert.That(art.localPosition.sqrMagnitude, Is.LessThan(.0001f));

            var counter = match.Stations.First(st => st.Spec.kind == StationKind.Counter && st.Item == null);
            FaceStation(match, chef, counter);
            var from = art.position;
            chef.TriggerInteract();
            Assert.That(counter.ItemView, Is.SameAs(item));
            Assert.That(chef.HeldView, Is.Null);
            Assert.That(Vector3.Distance(art.position, from), Is.LessThan(.015f));
            // Re-grab during the handoff: the old arrival must not move the new holder.
            from = art.position;
            chef.TriggerInteract();
            Assert.That(chef.HeldView, Is.SameAs(item));
            Assert.That(Vector3.Distance(art.position, from), Is.LessThan(.015f));
            yield return new WaitForSeconds(.24f);
            Assert.That(art.localPosition.sqrMagnitude, Is.LessThan(.0001f));
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return from item transfer failed");
        }

        [UnityTest]
        public IEnumerator BistroWalkingPlaysPlankFootfalls()
        {
            yield return LaunchStage("story-1-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            chef.IsActivePlayerControlled = true;
            bool heard = false;
            foreach (var direction in new[] { Vector3.right, Vector3.back, Vector3.left, Vector3.forward })
            {
                var destination = chef.transform.position + direction * 2f;
                for (int frame = 0; frame < 35 && !heard; frame++)
                {
                    chef.StepMoveToward(destination, .02f);
                    heard = SfxPoolHasClipPrefix("player_step_plank");
                }
                if (heard) break;
            }
            Assert.That(heard, Is.True, "A moving chef must audibly contact the wooden bistro floor.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return from footstep test failed");
        }

        [UnityTest]
        public IEnumerator ThrowAndCatchPlayTheirClips()
        {
            yield return LaunchStage("story-1-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var partner = match.Chefs[1];
            partner.SetExternalControl(true);

            var crate = FindCrate(match, "fish");
            FaceStation(match, chef, crate);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.ingredientId, Is.EqualTo("fish"), "Crate hands over the fish.");
            Assert.That(SfxPoolHasClipPrefix("ingredient_take_source"), Is.True, "A crate uses the source-specific cue.");

            // Park the partner right beside the thrower, hands empty.
            partner.transform.SetPositionAndRotation(
                chef.transform.position + Vector3.right * 0.9f, Quaternion.identity);
            chef.TriggerThrow(partner.transform.position + Vector3.up * 0.4f);
            Assert.That(SfxPoolHasClipPrefix("ingredient_throw"), Is.True,
                "Throwing must play an ingredient_throw clip (it shipped unconnected).");

            yield return AwaitCondition(() => partner.HeldData != null, 150,
                "The partner never caught the thrown fish.");
            Assert.That(SfxPoolHasClipPrefix("ingredient_catch"), Is.True,
                "Catching must play an ingredient_catch clip (it shipped unconnected).");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [Test]
        public void FkWashBringsBothHandsForwardOnEveryChef()
        {
            foreach (var prefab in Oc2AssetCatalog.LoadDefault().fkChefRosterFbxs)
            {
                if (prefab == null) continue;
                var pivot = new GameObject(prefab.name);
                try
                {
                    var rig = UnityEngine.Object.Instantiate(prefab, pivot.transform);
                    var joints = rig.GetComponentsInChildren<Transform>(true);
                    var hands = new[] { "hand_L", "hand_R" }.Select(name => joints.First(t => t.name == name)).ToArray();
                    var elbows = new[] { "forearm_L", "forearm_R" }.Select(name => joints.First(t => t.name == name)).ToArray();
                    var rest = elbows.Select(e => e.localRotation).ToArray();
                    var motion = pivot.AddComponent<ChefProceduralMotion>();
                    motion.Bind(pivot.transform, null);
                    var start = hands.Select(h => pivot.transform.InverseTransformPoint(h.position)).ToArray();

                    motion.UpdateMotion(0f, Vector3.zero, false, true, false, 0.2f, isWashing: true);
                    for (int i = 0; i < hands.Length; i++)
                    {
                        var hand = pivot.transform.InverseTransformPoint(hands[i].position);
                        Assert.Greater(hand.z, start[i].z + 0.04f, prefab.name);
                        Assert.Less(Mathf.Abs(hand.x), Mathf.Abs(start[i].x), prefab.name);
                        Assert.Greater(Quaternion.Angle(rest[i], elbows[i].localRotation), 10f, prefab.name);
                    }
                    motion.UpdateMotion(0f, Vector3.zero, false, false, false, 0.2f);
                    for (int i = 0; i < elbows.Length; i++)
                        Assert.Less(Quaternion.Angle(rest[i], elbows[i].localRotation), 0.1f, prefab.name);
                }
                finally { UnityEngine.Object.DestroyImmediate(pivot); }
            }
        }

        [UnityTest]
        public IEnumerator PedalBinOpensOnDiscardAndClosesAgain()
        {
            float previous = Time.captureDeltaTime;
            Time.captureDeltaTime = 1f / 30f;
            try
            {
                yield return LaunchStage("story-1-1");
                var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
                var chef = match.Chefs[0];
                chef.SetExternalControl(true);
                var bin = FindStation(match, StationKind.TrashBin);
                var lid = bin.GetComponentsInChildren<Transform>().First(t => t.name == "BinLid");
                var surface = lid.GetComponent<Renderer>();
                var closed = lid.localRotation;
                float closedTop = surface.bounds.max.y;
                FaceStation(match, chef, bin);
                chef.TriggerInteract();
                yield return null;
                Assert.Less(Quaternion.Angle(closed, lid.localRotation), 0.1f);

                chef.SpawnAndHoldExternal(KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole));
                chef.TriggerInteract();
                Assert.IsNull(chef.HeldData);
                yield return new WaitForSeconds(0.13f);
                Assert.Greater(surface.bounds.max.y, closedTop + 0.12f);
                var open = lid.localRotation;
                chef.SpawnAndHoldExternal(KitchenItemData.CreateIngredient("fish", IngredientPrepState.Whole));
                chef.TriggerInteract();
                Assert.IsNull(chef.HeldData);
                Assert.Less(Quaternion.Angle(open, lid.localRotation), 0.1f, "A second discard must not snap the lid shut.");
                yield return new WaitForSeconds(0.55f);
                Assert.Less(Quaternion.Angle(closed, lid.localRotation), 0.1f);
            }
            finally { Time.captureDeltaTime = previous; }
        }

        [UnityTest]
        public IEnumerator SinkWashRunsTheWaterLoop()
        {
            yield return LaunchStage("story-1-3");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var sink = FindStation(match, StationKind.Sink);
            sink.SetItemData(KitchenItemData.CreatePlate(dirty: true));

            FaceStation(match, chef, sink);
            chef.TriggerWork(0.3f);
            Assert.That(LoopIsPlaying("chef0:wash"), Is.True,
                "Washing at the sink must run the wash_water_loop_01 loop (it shipped unconnected).");
            Assert.That(SfxPoolHasClipPrefix("wash_start"), Is.True);
            Assert.That(SfxPoolHasClipPrefix("wash_scrub"), Is.True);

            for (int i = 0; i < 14 && sink.Item is { isDirty: true }; i++)
            {
                FaceStation(match, chef, sink);
                chef.TriggerWork(0.5f);
            }
            Assert.That(sink.Item?.isDirty, Is.False, "The plate never came clean.");

            // One more work step with nothing left to wash: the loop stops.
            FaceStation(match, chef, sink);
            chef.TriggerWork(0.3f);
            Assert.That(LoopIsPlaying("chef0:wash"), Is.False,
                "The water loop must stop when washing stops progressing.");
            Assert.That(SfxPoolHasClipPrefix("wash_stop"), Is.True);
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator WashMeterAndPooledBurstsReflectTheCurrentAction()
        {
            yield return LaunchStage("story-1-3");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var sink = match.Stations.First(st => st.Spec.kind == StationKind.Sink);
            sink.SetItemData(KitchenItemData.CreatePlate(true));
            Assert.IsTrue(sink.StepWork(.65f, true));
            var meter = sink.transform.Find("StationWorldCanvas/ProgressPanel");
            Assert.IsTrue(meter.gameObject.activeInHierarchy);
            Assert.AreEqual("plate", meter.Find("OperationBadge/Operation").GetComponent<UnityEngine.UI.Image>().sprite.name);
            Assert.IsTrue(sink.StepWork(1f, true));
            Assert.IsFalse(meter.gameObject.activeSelf);

            var vfx = Oc2VfxDirector.Instance;
            var marks = new MaterialPropertyBlock();
            var wash = vfx.SpawnBurst(Oc2VfxKind.WashBubbles, sink.transform.position);
            var renderer = wash.GetComponent<ParticleSystemRenderer>();
            Assert.AreEqual("Overcooked/ServiceBurst", renderer.sharedMaterial.shader.name);
            renderer.GetPropertyBlock(marks);
            Assert.AreEqual((float)Oc2VfxKind.WashBubbles, marks.GetFloat("_Shape"));
            yield return AwaitConditionRealtime(() => !wash.gameObject.activeSelf, 8d, "Wash effect was not returned to the pool.");

            var spark = vfx.SpawnBurst(Oc2VfxKind.CookReadySpark, sink.transform.position);
            spark.GetComponent<ParticleSystemRenderer>().GetPropertyBlock(marks);
            Assert.AreEqual((float)Oc2VfxKind.CookReadySpark, marks.GetFloat("_Shape"));
            Assert.IsTrue(spark.isPlaying);
            Assert.That(spark.particleCount, Is.GreaterThan(0));
        }

        [UnityTest]
        public IEnumerator BurritoPlatingSwitchesAtCompletionAndSurvivesPickupAndDelivery()
        {
            yield return LaunchStage("story-2-4");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            var table = match.Stations.First(s => s.Spec.stationId == "s24_left_wc");
            var order = match.RecipeEngine.ActiveOrders[0];
            var recipe = order.recipe;
            table.SetItemData(KitchenItemData.CreatePlate(false));
            foreach (var token in recipe.requiredTokens)
            {
                var parts = token.Split(':');
                var state = parts[1] == "prepared" ? IngredientPrepState.Prepared : IngredientPrepState.Cooked;
                Assert.IsTrue(table.TryAcceptThrownIngredient(KitchenItemData.CreateIngredient(parts[0], state)));
                yield return null;
                bool complete = table.Item.platedTokens.Count == recipe.requiredTokens.Length;
                var mesh = table.ItemView.GetComponentsInChildren<MeshFilter>().SingleOrDefault(f => f.name == "ServingFood");
                Assert.AreEqual(complete, mesh != null, token);
                if (complete)
                {
                    var dishIcon = table.ItemView.GetComponentsInChildren<UnityEngine.UI.Image>().Single(i => i.name == "Dish");
                    string key = string.Join("_", recipe.requiredTokens.OrderBy(t => t, StringComparer.Ordinal)).Replace(':', '-');
                    Assert.AreEqual(key, dishIcon.sprite.name);
                    var renderer = mesh.GetComponent<MeshRenderer>();
                    Assert.AreEqual("ServingPalette", renderer.sharedMaterial.name);
                    Assert.That(renderer.bounds.size.x, Is.InRange(.28f, .60f));
                    var cameraUp = Camera.main.transform.up;
                    var rect = dishIcon.GetComponentInParent<Canvas>().GetComponent<RectTransform>();
                    var corners = new Vector3[4];
                    rect.GetWorldCorners(corners);
                    var extents = renderer.bounds.extents;
                    float top = Vector3.Dot(renderer.bounds.center, cameraUp) + Mathf.Abs(cameraUp.x) * extents.x
                        + Mathf.Abs(cameraUp.y) * extents.y + Mathf.Abs(cameraUp.z) * extents.z;
                    Assert.Greater(corners.Min(pt => Vector3.Dot(pt, cameraUp)), top);

                }
            }

            FaceStation(match, chef, table);
            chef.TriggerInteract();
            yield return null;
            Assert.IsNotNull(chef.HeldView);
            Assert.IsTrue(chef.HeldView.GetComponentsInChildren<MeshFilter>().Any(m => m.name == "ServingFood"));
            for (int frame = 0; frame < 15; frame++) yield return null;
            var badge = chef.HeldView.GetComponentsInChildren<Canvas>().Single(c => c.name == "PlateIconStrip");
            var camera = Camera.main;
            Assert.Less(Quaternion.Angle(badge.transform.rotation, camera.transform.rotation), 2f);
            Assert.That(Vector3.Dot(badge.transform.position - chef.HeldView.transform.position, camera.transform.right),
                Is.GreaterThan(.24f));

            int served = match.RecipeEngine.DeliveredCount;
            FaceStation(match, chef, match.Stations.First(s => s.Spec.kind == StationKind.ServingPass));
            chef.TriggerInteract();
            yield return null;
            Assert.AreEqual(served + 1, match.RecipeEngine.DeliveredCount);
            Assert.IsNull(chef.HeldView);
        }

        [UnityTest]
        public IEnumerator SushiTicketsDistinguishMakiFromNigiriWithTheSameIngredients()
        {
            yield return LaunchStage("story-4-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var hud = UnityEngine.Object.FindAnyObjectByType<KitchenHudView>();
            int ticketId = 8300;
            foreach (var (stage, recipeId, dish) in new[]
            {
                ("story-1-2", "sushi_fish", "fish-chopped_nori-prepared_rice-cooked"),
                ("story-4-1", "s41_maki_fish", "fish_maki")
            })
            {
                var recipe = Oc2CourseData.GetCourse(stage).recipes.First(r => r.recipeId == recipeId);
                var order = new ActiveOrderTicket
                {
                    ticketId = ticketId++, recipe = recipe, maxSeconds = 100f, remainingSeconds = 80f
                };
                match.RecipeEngine.ActiveOrders.Add(order);
                yield return AwaitCondition(() => GetCardsByTicket(hud).ContainsKey(order.ticketId), 200,
                    "No order card appeared for " + recipeId);
                var card = GetCardsByTicket(hud)[order.ticketId].transform;
                Assert.AreEqual(dish, card.Find("DishPlate").GetComponent<UnityEngine.UI.Image>().sprite.name);
                var steps = card.Find("CellRow").GetComponentsInChildren<UnityEngine.UI.Image>()
                    .Where(image => image.name == "StepIcon").Select(image => image.sprite.name);
                CollectionAssert.AreEquivalent(new[] { "op_pot", "op_serve", "op_chop" }, steps);
            }
        }

        [UnityTest]
        public IEnumerator OrderTicketsAnimateInAndOut()
        {
            yield return LaunchStage("story-1-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var hud = UnityEngine.Object.FindAnyObjectByType<KitchenHudView>();
            Assert.That(hud, Is.Not.Null);

            // Wait for the opening ticket to settle, then force a fresh
            // order through the engine: its card must be caught mid-enter on
            // the frames right after it is created. Tickets used to pop in
            // instantly with the whole board rebuilt on every change.
            yield return AwaitCondition(() => GetOrderCards(hud).Count > 0, 200,
                "No opening ticket appeared.");
            var opening = GetOrderCards(hud)[0];
            yield return AwaitConditionRealtime(
                () => opening == null
                    || (opening.GetComponent<CanvasGroup>().alpha > 0.99f
                        && opening.transform.localScale.x > 0.99f),
                5d, "The opening ticket never settled to rest.");
            var knownIds = new HashSet<int>(GetCardsByTicket(hud).Keys);
            Assert.That(match.RecipeEngine.SpawnNextOrder(), Is.Not.Null,
                "Setup: the engine must spawn a fresh order on demand.");
            GameObject enteringCard = null;
            for (int i = 0; i < 120 && enteringCard == null; i++)
            {
                foreach (var kv in GetCardsByTicket(hud))
                {
                    if (knownIds.Contains(kv.Key) || kv.Value == null) continue;
                    var group = kv.Value.GetComponent<CanvasGroup>();
                    if (group != null && (group.alpha < 0.99f || kv.Value.transform.localScale.x < 0.99f))
                        enteringCard = kv.Value;
                }
                if (enteringCard == null) yield return null;
            }
            Assert.That(enteringCard, Is.Not.Null,
                "A newly spawned ticket must animate in (alpha/scale below rest on its first frames), not pop in instantly.");
            yield return AwaitConditionRealtime(
                () => enteringCard == null
                    || (enteringCard.GetComponent<CanvasGroup>().alpha > 0.99f
                        && enteringCard.transform.localScale.x > 0.99f),
                5d, "The ticket enter animation never settled to rest.");

            // Deliver the first order: its card must leave through the exit
            // animation - gone from the live map at once, but the card object
            // itself survives briefly instead of vanishing the same frame.
            int ticketId = match.RecipeEngine.ActiveOrders[0].ticketId;
            Assert.That(GetCardsByTicket(hud).TryGetValue(ticketId, out var exitCard), Is.True,
                "The first order's card must be tracked.");
            var serve = FindStation(match, StationKind.ServingPass);
            match.DeliverPlate(match.RecipeEngine.ActiveOrders[0].recipe.requiredTokens, serve.transform.position);
            yield return null;
            Assert.That(GetCardsByTicket(hud).ContainsKey(ticketId), Is.False,
                "The delivered ticket must leave the live ticket map at once.");
            Assert.That(exitCard, Is.Not.Null,
                "The delivered ticket must still exist briefly for its exit animation.");
            yield return AwaitConditionRealtime(() => exitCard == null, 5d,
                "The exiting ticket was never destroyed.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator BellowsPumpPlaysWhooshAndFlaresFlame()
        {
            yield return LaunchStage("beach-05");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var bbq = FindStation(match, StationKind.Barbecue);
            var bbqHeat = bbq.GetComponent<BeachBarbecueStation>();
            Assert.That(bbqHeat, Is.Not.Null, "The rig attached the BBQ heat model.");
            var bellowsCounter = match.Stations.First(s => s.Spec.startsWithBellows);

            FaceStation(match, chef, bellowsCounter);
            chef.TriggerInteract();
            Assert.That(chef.HeldData?.kind, Is.EqualTo(HeldItemKind.Bellows));

            FaceStation(match, chef, bbq);
            float heatBefore = bbqHeat.Heat01;
            chef.TriggerWork(0.3f);
            Assert.That(SfxPoolHasClipPrefix("player_dash"), Is.True,
                "A bellows pump must play a whoosh (pumping used to be silent numbers).");
            float flare = (float)PumpFlareField.GetValue(bbqHeat);
            Assert.That(flare, Is.GreaterThan(0.2f),
                "A bellows pump must flare the BBQ flame.");

            for (int i = 0; i < 7; i++)
            {
                FaceStation(match, chef, bbq);
                chef.TriggerWork(0.3f);
            }
            Assert.That(bbqHeat.Heat01, Is.GreaterThan(heatBefore + 0.2f),
                "Pumping still raises the heat (behavior unchanged).");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator BlenderJugWobblesWhileBlending()
        {
            yield return LaunchStage("beach-01");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var chef = match.Chefs[0];
            chef.SetExternalControl(true);
            var recipe = match.RecipeEngine.ActiveOrders[0].recipe;
            string fruit = recipe.ingredientCounts[0].ingredientId;
            int fruitCount = recipe.ingredientCounts.Sum(line => line.count);

            var crate = FindCrate(match, fruit);
            var board = FindStation(match, StationKind.ChoppingBoard);
            var blender = FindStation(match, StationKind.Blender);

            for (int i = 0; i < fruitCount; i++)
            {
                FaceStation(match, chef, crate);
                chef.TriggerInteract();
                ChopHeldIngredient(match, chef, board);
                FaceStation(match, chef, board);
                chef.TriggerInteract();
                FaceStation(match, chef, blender);
                chef.TriggerInteract();
                Assert.That(chef.HeldData, Is.Null, "Chopped fruit went into the blender jug.");
            }

            var jug = blender.Item;
            Assert.That(jug, Is.Not.Null);
            float maxAngle = 0f;
            yield return AwaitCondition(() =>
            {
                maxAngle = Mathf.Max(maxAngle, ViewTiltDegrees(blender.ItemView.transform));
                return jug.HasBlendedDrink;
            }, 200, "The blender never finished the drink.");
            Assert.That(maxAngle, Is.GreaterThan(0.5f),
                "The blender jug must visibly wobble while it blends (it used to sit perfectly still).");

            var rest = blender.ItemView.transform.localRotation.eulerAngles;
            Assert.That(Mathf.Abs(Mathf.DeltaAngle(0f, rest.x)), Is.LessThan(0.01f),
                "The jug view must return to its rest pose after blending.");
            Assert.That(Mathf.Abs(Mathf.DeltaAngle(0f, rest.z)), Is.LessThan(0.01f),
                "The jug view must return to its rest pose after blending.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        [UnityTest]
        public IEnumerator MixerBowlWobblesWhileMixing()
        {
            yield return LaunchStage("kevin-1");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            var mixer = FindStation(match, StationKind.Mixer);
            var bowl = KitchenItemData.CreateMixingBowl();
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("flour", IngredientPrepState.Whole)), Is.True);
            Assert.That(Oc2RecipeEngine.TryAddToMixingBowl(bowl,
                KitchenItemData.CreateIngredient("carrot", IngredientPrepState.Chopped)), Is.True);
            Assert.That(Oc2RecipeEngine.IsMixComplete(bowl), Is.True);
            mixer.SetItemData(bowl);

            float maxAngle = 0f;
            yield return AwaitCondition(() =>
            {
                maxAngle = Mathf.Max(maxAngle, ViewTiltDegrees(mixer.ItemView.transform));
                return bowl.HasMixedDough;
            }, 200, "The mixer never finished the dough.");
            Assert.That(maxAngle, Is.GreaterThan(0.5f),
                "The mixing bowl must visibly wobble while the mixer runs (it used to sit perfectly still).");

            var rest = mixer.ItemView.transform.localRotation.eulerAngles;
            Assert.That(Mathf.Abs(Mathf.DeltaAngle(0f, rest.x)), Is.LessThan(0.01f),
                "The bowl view must return to its rest pose after mixing.");
            Assert.That(Mathf.Abs(Mathf.DeltaAngle(0f, rest.z)), Is.LessThan(0.01f),
                "The bowl view must return to its rest pose after mixing.");
            match.ReturnToWorldMap();
            yield return AwaitSceneRealtime("WorldMapScene", "Return to the world map failed");
        }

        // ---- Audio / HUD state probes (the feedback itself is the assert) ----

        private static readonly FieldInfo SfxPoolField =
            typeof(Oc2AudioDirector).GetField("_sfxPool", BindingFlags.NonPublic | BindingFlags.Instance);
        private static readonly FieldInfo LoopSourcesField =
            typeof(Oc2AudioDirector).GetField("_loopSources", BindingFlags.NonPublic | BindingFlags.Instance);
        private static readonly FieldInfo OrderCardsField =
            typeof(KitchenHudView).GetField("_orderCards", BindingFlags.NonPublic | BindingFlags.Instance);
        private static readonly FieldInfo CardsByTicketField =
            typeof(KitchenHudView).GetField("_cardsByTicket", BindingFlags.NonPublic | BindingFlags.Instance);
        private static readonly FieldInfo PumpFlareField =
            typeof(BeachBarbecueStation).GetField("_pumpFlare", BindingFlags.NonPublic | BindingFlags.Instance);

        private static bool SfxPoolHasClipPrefix(string prefix)
        {
            var pool = (List<AudioSource>)SfxPoolField.GetValue(Oc2AudioDirector.Instance);
            foreach (var src in pool)
                if (src != null && src.isPlaying && src.clip != null && src.clip.name.StartsWith(prefix))
                    return true;
            return false;
        }

        private static bool LoopIsPlaying(string loopId)
        {
            var loops = (Dictionary<string, AudioSource>)LoopSourcesField.GetValue(Oc2AudioDirector.Instance);
            return loops.TryGetValue(loopId, out var src) && src != null && src.isPlaying;
        }

        private static List<GameObject> GetOrderCards(KitchenHudView hud) =>
            (List<GameObject>)OrderCardsField.GetValue(hud);

        private static Dictionary<int, GameObject> GetCardsByTicket(KitchenHudView hud) =>
            (Dictionary<int, GameObject>)CardsByTicketField.GetValue(hud);

        private static float ViewTiltDegrees(Transform view)
        {
            var e = view.localRotation.eulerAngles;
            return Mathf.Max(Mathf.Abs(Mathf.DeltaAngle(0f, e.x)), Mathf.Abs(Mathf.DeltaAngle(0f, e.z)));
        }

        // ---- Driving helpers (step 2/6 PlayMode harness pattern) ----

        private static KitchenStation FindStation(KitchenMatchDirector match, StationKind kind) =>
            match.Stations.First(s => s.Spec.kind == kind);

        private static KitchenStation FindCrate(KitchenMatchDirector match, string ingredient) =>
            match.Stations.First(s => s.Spec.kind == StationKind.Crate && s.Spec.crateIngredient == ingredient);

        private static void ChopHeldIngredient(KitchenMatchDirector match, ChefController chef, KitchenStation board)
        {
            FaceStation(match, chef, board);
            chef.TriggerInteract();
            Assert.That(board.Item, Is.Not.Null, "The ingredient was not placed on the board.");
            for (int i = 0; i < 10 && board.Item.prepState != IngredientPrepState.Chopped; i++)
            {
                FaceStation(match, chef, board);
                chef.TriggerWork(0.5f);
            }
            Assert.That(board.Item.prepState, Is.EqualTo(IngredientPrepState.Chopped),
                "The ingredient never finished chopping.");
        }

        private static void FaceStation(KitchenMatchDirector match, ChefController chef, KitchenStation station)
        {
            Vector3 center = station.transform.position;
            foreach (float radius in new[] { 0.94f, 1.12f, 0.76f })
            {
                for (int direction = 0; direction < 16; direction++)
                {
                    Vector3 outward = Quaternion.Euler(0f, direction * 22.5f, 0f) * Vector3.forward;
                    Vector3 approach = center + outward * radius;
                    if (!match.IsPositionWalkable(approach))
                        continue;

                    float halfStation = match.Course.gridStep * 0.44f;
                    bool overlapsStation = match.Stations.Any(other =>
                    {
                        Vector3 delta = approach - other.transform.position;
                        float dx = Mathf.Max(0f, Mathf.Abs(delta.x) - halfStation);
                        float dz = Mathf.Max(0f, Mathf.Abs(delta.z) - halfStation);
                        return Mathf.Abs(delta.y) < 0.5f && dx * dx + dz * dz < 0.28f * 0.28f;
                    });
                    if (overlapsStation)
                        continue;

                    chef.transform.SetPositionAndRotation(approach, Quaternion.LookRotation(-outward));
                    chef.StepMoveToward(approach, 0f);
                    if (chef.TargetStation == station)
                        return;
                }
            }
            Assert.Fail($"No playable interaction position around {station.Spec.stationId} at {center}.");
        }

        // ---- Stage launch (same world-map path as BeachPlayModeTests) ----

        private IEnumerator LaunchStage(string stageId)
        {
            // The save has to outlive the whole test; a using-scope inside
            // this helper iterator cannot do that, so it is held on the
            // fixture and restored by the TearDown below.
            _saveHolder = new ProcessIsolatedSave(stageId);
            Time.timeScale = 1f;
            Time.captureDeltaTime = 0.04f;
            yield return SceneManager.LoadSceneAsync("WorldMapScene");
            yield return null;
            var map = UnityEngine.Object.FindAnyObjectByType<WorldMapDirector>();
            Assert.That(map, Is.Not.Null);
            map.EnterExploreState(instant: true);
            map.JumpToStage(stageId);
            Assert.That(map.NearestBeacon?.StageId, Is.EqualTo(stageId));
            Assert.That(map.IsStageLocked(stageId), Is.False);
            map.TryLaunchStage(stageId);
            yield return AwaitSceneRealtime("KitchenStageScene", "Map stage selection did not open the kitchen");
            var match = UnityEngine.Object.FindAnyObjectByType<KitchenMatchDirector>();
            Assert.That(match, Is.Not.Null);
            yield return AwaitCondition(() => match.State == KitchenMatchState.Playing, 150,
                "The ready countdown did not start the round.");
            Assert.That(match.Course.stageId, Is.EqualTo(stageId));
        }

        private ProcessIsolatedSave _saveHolder;

        [TearDown]
        public void RestoreSave()
        {
            _saveHolder?.Dispose();
            _saveHolder = null;
        }

        private static IEnumerator AwaitCondition(Func<bool> condition, int frames, string failure)
        {
            while (!condition() && frames-- > 0)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitConditionRealtime(Func<bool> condition, double seconds, string failure)
        {
            // For conditions driven by unscaled (real) time - e.g. the
            // ticket exit tween - a frame budget can expire before the
            // animation does in a warm batch editor, so wait on the
            // wall clock instead.
            double deadline = Time.realtimeSinceStartupAsDouble + seconds;
            while (!condition() && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(condition(), Is.True, failure);
        }

        private static IEnumerator AwaitSceneRealtime(string sceneName, string failure)
        {
            double deadline = Time.realtimeSinceStartupAsDouble + 15d;
            while (SceneManager.GetActiveScene().name != sceneName && Time.realtimeSinceStartupAsDouble < deadline)
                yield return null;
            Assert.That(SceneManager.GetActiveScene().name, Is.EqualTo(sceneName), failure);
        }

        private sealed class ProcessIsolatedSave : IDisposable
        {
            private const string SaveKey = "oc2_urp_save_v1";
            private const BindingFlags PrivateStatic = BindingFlags.NonPublic | BindingFlags.Static;
            private readonly bool _hadSave = PlayerPrefs.HasKey(SaveKey);
            private readonly string _localSave = PlayerPrefs.GetString(SaveKey);
            private readonly string _selectedStage = Oc2GameSession.SelectedStageId;
            private readonly string _titleOverride = Oc2GameSession.SelectedStageTitleOverride;
            private readonly bool _skipTitle = Oc2GameSession.SkipTitleOnWorldMapLoad;
            private readonly FieldInfo _saveField = typeof(Oc2GameSession).GetField("_data", PrivateStatic);
            private readonly FieldInfo _authField;
            private readonly object _previousSave;
            private readonly object _previousAuth;

            internal ProcessIsolatedSave(string stageId)
            {
                var auth = AppDomain.CurrentDomain.GetAssemblies().Select(assembly => assembly.GetType("PlayerAuthentication"))
                    .First(type => type != null);
                _authField = auth.GetField("signedIn", PrivateStatic);
                Assert.That(_authField, Is.Not.Null);
                Assert.That(_saveField, Is.Not.Null);
                Oc2GameSession.EnsureLoaded();
                _previousSave = _saveField.GetValue(null);
                _previousAuth = _authField.GetValue(null);

                var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages;
                int index = Array.FindIndex(stages, stage => stage.id == stageId);
                Assert.That(index, Is.GreaterThan(0), $"Missing {stageId} map stage.");
                var save = new Oc2SavePayload { partnerAiEnabled = false };
                save.records.Add(new StageRecord { stageId = stages[index - 1].id, bestStars = 1 });
                var offline = new TaskCompletionSource<bool>();
                offline.SetResult(false);
                _authField.SetValue(null, offline);
                _saveField.SetValue(null, save);
                Oc2GameSession.SkipTitleOnWorldMapLoad = false;
            }

            public void Dispose()
            {
                _authField.SetValue(null, _previousAuth);
                _saveField.SetValue(null, _previousSave);
                if (_hadSave)
                    PlayerPrefs.SetString(SaveKey, _localSave);
                else
                    PlayerPrefs.DeleteKey(SaveKey);
                PlayerPrefs.Save();
                Oc2GameSession.SelectedStageId = _selectedStage;
                Oc2GameSession.SelectedStageTitleOverride = _titleOverride;
                Oc2GameSession.SkipTitleOnWorldMapLoad = _skipTitle;
            }
        }
    }
}
