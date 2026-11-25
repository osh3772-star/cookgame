using NUnit.Framework;
using UnityEditor;
using UnityEngine;

namespace Overcooked.Tests
{
    public sealed class SharedIngredientCrateTests
    {
        [Test]
        public void IngredientCrateLoadsTheSharedFbxAndUsesItsThreeProjectMaterials()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null);
            Assert.That(AssetDatabase.GetAssetPath(catalog.ingredientCrateFbx),
                Is.EqualTo("Assets/Art/Models/KitchenSet/SharedIngredientCrate.fbx"));

            var authoredMesh = catalog.ingredientCrateFbx.GetComponentInChildren<MeshFilter>().sharedMesh;
            var parent = new GameObject("Test Station");
            try
            {
                const float cellWidth = 0.90f;
                var factory = new KitchenModelFactory(catalog);
                var crate = factory.SpawnStationVisual(StationKind.Crate, KitchenTheme.Bistro, cellWidth, parent.transform);
                Assert.That(crate.GetComponentsInChildren<MeshFilter>(), Has.Length.EqualTo(1));
                Assert.That(crate.GetComponentInChildren<MeshFilter>().sharedMesh, Is.SameAs(authoredMesh));
                var renderer = crate.GetComponentInChildren<MeshRenderer>();
                Assert.That(renderer.sharedMaterials,
                    Is.EquivalentTo(new[] { catalog.counterSageMat, catalog.butcherBlockMat, catalog.brassGoldMat }));
                Assert.That(renderer.bounds.min.y, Is.EqualTo(0f).Within(0.01f));
                Assert.That(renderer.bounds.size.x, Is.EqualTo(cellWidth * 0.96f).Within(0.01f));
                Assert.That(renderer.bounds.size.y, Is.InRange(0.73f, 0.83f));
                Assert.That(crate.GetComponentsInChildren<Collider>(), Is.Empty);
            }
            finally
            {
                Object.DestroyImmediate(parent);
            }
        }
    }
}
