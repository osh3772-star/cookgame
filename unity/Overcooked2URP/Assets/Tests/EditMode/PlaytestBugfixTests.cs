using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Regression tests for the 2026-11-25 playtest bug batch:
    /// (1) the order board decayed to a one-at-a-time trickle after the opening
    /// hand, (5) returned plates vanished when the return station was occupied,
    /// (2) the character-select carousel showed names but no chef model.
    /// </summary>
    public sealed class PlaytestBugfixTests
    {
        // ---- Bug 1: orders must keep refilling to the cap ----
        [Test]
        public void OrderBoardRefillsToCapAfterServesAndOverTime()
        {
            var course = Oc2CourseData.GetCourse("tutorial");
            var engine = new Oc2RecipeEngine(course);
            Assert.That(engine.ActiveOrders.Count, Is.EqualTo(3), "opening hand is three tickets");

            // Serve the front order four times in a row: every serve must be
            // replaced, so the board never drops into a one-at-a-time trickle.
            for (int i = 0; i < 4; i++)
            {
                var tokens = new List<string>(engine.ActiveOrders[0].recipe.requiredTokens);
                var outcome = engine.DeliverPlate(tokens);
                Assert.That(outcome.accepted, Is.True, $"serve {i} accepted");
                Assert.That(engine.ActiveOrders.Count, Is.GreaterThanOrEqualTo(3),
                    $"board refilled after serve {i}");
            }

            // Over time the fixed-interval spawner tops the board up to the cap (4).
            for (int i = 0; i < 40 && engine.ActiveOrders.Count < 4; i++)
            {
                engine.Tick(0.5f, out _, out _);
            }
            Assert.That(engine.ActiveOrders.Count, Is.EqualTo(4), "board tops up to the cap over time");
        }

        // ---- Bug 5: returned plates are never lost ----
        [Test]
        public void ReturnedPlatesStackAndCirculateWithoutLoss()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null);
            var factory = new KitchenModelFactory(catalog);
            var go = new GameObject("TestPlateReturn");
            try
            {
                var station = go.AddComponent<KitchenStation>();
                var spec = new CourseStationSpec
                {
                    stationId = "test_return",
                    labelKo = "test",
                    kind = StationKind.PlateReturn,
                    position = Vector3.zero,
                    yawDeg = 0f
                };
                station.Initialize(spec, factory, catalog, null);

                // Five dirty returns arrive while nobody takes a plate: all five
                // must be held (one visible + four stacked), none dropped.
                for (int i = 0; i < 5; i++)
                {
                    Assert.That(station.AddReturnedPlate(true), Is.True, $"return {i} accepted");
                }
                Assert.That(station.PlateStackTotal, Is.EqualTo(5), "no returned plate lost");

                // Taking plates one by one surfaces the next stacked plate each time.
                for (int i = 0; i < 5; i++)
                {
                    var view = station.TakeItemView();
                    Assert.That(view, Is.Not.Null, $"take {i} returns a plate");
                    Assert.That(view.Data.kind, Is.EqualTo(HeldItemKind.Plate), $"take {i} is a plate");
                    Assert.That(view.Data.isDirty, Is.True, $"take {i} is dirty");
                    Object.DestroyImmediate(view.gameObject);
                    Assert.That(station.PlateStackTotal, Is.EqualTo(4 - i), $"total after take {i}");
                }
                Assert.That(station.Item, Is.Null, "station empty after the stack drains");

                // Mixed stack keeps each plate's own dirty flag (FIFO).
                Assert.That(station.AddReturnedPlate(false), Is.True);
                Assert.That(station.AddReturnedPlate(true), Is.True);
                var first = station.TakeItemView();
                Assert.That(first.Data.isDirty, Is.False, "first stacked plate is the clean one");
                Object.DestroyImmediate(first.gameObject);
                var second = station.TakeItemView();
                Assert.That(second.Data.isDirty, Is.True, "second stacked plate is the dirty one");
                Object.DestroyImmediate(second.gameObject);

                // A station blocked by a non-plate refuses the return instead of
                // consuming it, so the caller can keep the plate owed.
                station.SetItemData(KitchenItemData.CreateIngredient("lettuce", IngredientPrepState.Whole));
                Assert.That(station.AddReturnedPlate(false), Is.False, "blocked return stays owed, not lost");
            }
            finally
            {
                Object.DestroyImmediate(go);
            }
        }

        // ---- Bug 2: the carousel preview builds the picked chef's actual model ----
        [Test]
        public void ChefPreviewModelBuildsForRosterIndices()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null);
            var parent = new GameObject("PreviewPivot");
            try
            {
                foreach (int idx in new[] { 0, 3, 7 })
                {
                    var inst = WorldMapHudView.BuildChefModelInstance(catalog, idx, parent.transform);
                    Assert.That(inst, Is.Not.Null, $"roster {idx} builds a model");
                    var renderers = inst.GetComponentsInChildren<Renderer>(true);
                    Assert.That(renderers, Is.Not.Empty, $"roster {idx} has renderers");

                    Bounds b = default;
                    bool has = false;
                    foreach (var r in renderers)
                    {
                        if (!has) { b = r.bounds; has = true; }
                        else b.Encapsulate(r.bounds);
                    }
                    Assert.That(b.size.y, Is.EqualTo(1.5f).Within(0.05f), $"roster {idx} normalized to display height");
                    Object.DestroyImmediate(inst);
                }
            }
            finally
            {
                Object.DestroyImmediate(parent);
            }
        }
    }
}
