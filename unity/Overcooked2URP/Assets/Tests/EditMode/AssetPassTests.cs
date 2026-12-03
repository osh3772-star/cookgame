using System.Linq;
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
        public void RegisteredKitchensHaveWidescreenTravelPhotographs()
        {
            var stages = WorldMapTerrainSampler.LoadFromResources().Data.stages
                .Where(stage => !stage.id.StartsWith("minigame", System.StringComparison.OrdinalIgnoreCase))
                .Select(stage => stage.id)
                .Concat(Enumerable.Range(1, 6).Select(i => $"city-market-3-{i}")).Distinct();
            foreach (string id in stages)
            {
                var photo = Resources.Load<Texture2D>("StagePostcards/" + id);
                Assert.That(photo, Is.Not.Null, id);
                try
                {
                    Assert.That(photo.width, Is.GreaterThanOrEqualTo(640), id);
                    Assert.That(photo.width * 9, Is.EqualTo(photo.height * 16), id);
                }
                finally { Resources.UnloadAsset(photo); }
            }
        }

        [Test]
        public void EveryKitchenRecipeHasItsPlatedIllustration()
        {
            var sprites = Resources.LoadAll<Sprite>("Sprites/service_menu").ToDictionary(s => s.name);
            var stageIds = WorldMapTerrainSampler.LoadFromResources().Data.stages
                .Where(s => !s.id.StartsWith("minigame", System.StringComparison.OrdinalIgnoreCase))
                .Select(s => s.id).Concat(Enumerable.Range(1, 6).Select(i => $"city-market-3-{i}"));
            foreach (string stage in stageIds.Distinct())
            {
                foreach (var recipe in Oc2CourseData.GetCourse(stage).recipes)
                {
                    var tokens = recipe.requiredTokens.OrderBy(t => t, System.StringComparer.Ordinal);
                    string key = string.Join("_", tokens).Replace(':', '-');
                    Assert.That(sprites.ContainsKey(key), Is.True, $"{stage}: {recipe.recipeId}");
                    foreach (var ingredient in recipe.iconIds)
                        Assert.That(sprites.ContainsKey("raw_" + ingredient), Is.True, $"{stage}: {ingredient}");
                }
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
