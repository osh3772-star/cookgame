using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Verification for the 2026-11-25 Fubuki common-asset pass:
    /// (A) the chopping-board + knife GLB (converted to FBX) is wired into the
    ///     asset catalog,
    /// (B) the shared factory's chopping station now spawns the real knife
    ///     meshes from that assembly instead of the temporary procedural knife,
    /// (C) the world-map selection caret sprite resolves through the catalog.
    /// </summary>
    public sealed class AssetPassTests
    {
        [Test]
        public void ChoppingBoardKnifeAssetIsWired()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            Assert.That(catalog.choppingBoardKnifeFbx, Is.Not.Null,
                "chopping board+knife FBX is wired in the catalog");
        }

        [Test]
        public void ChoppingStationSpawnsRealKnifeMesh()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            var factory = new KitchenModelFactory(catalog);
            var parent = new GameObject("StationParent");
            try
            {
                var visual = factory.SpawnStationVisual(
                    StationKind.ChoppingBoard, KitchenTheme.Bistro, 1.0f, parent.transform);
                Assert.That(visual, Is.Not.Null, "chopping station visual spawns");
                bool hasBoard = false, hasBlade = false, hasProceduralKnife = false;
                foreach (var t in visual.GetComponentsInChildren<Transform>(true))
                {
                    if (t.name == "anchor_station_chopping_board_surface") hasBoard = true;
                    if (t.name == "board_knife_blade") hasBlade = true;
                    if (t.name == "ChoppingKnife") hasProceduralKnife = true;
                }
                Assert.That(hasBoard, Is.True, "board surface mesh present");
                Assert.That(hasBlade, Is.True,
                    "real knife blade mesh from the Fubuki assembly is present");
                Assert.That(hasProceduralKnife, Is.False,
                    "temporary procedural knife is no longer spawned");
            }
            finally
            {
                Object.DestroyImmediate(parent);
            }
        }

        [Test]
        public void WorldmapSelectionCaretResolves()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            Assert.That(catalog.GetSprite("worldmap_selection_caret"), Is.Not.Null,
                "worldmap selection caret sprite resolves");
        }
    }
}
