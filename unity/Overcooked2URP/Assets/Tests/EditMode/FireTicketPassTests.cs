using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Fire / extinguisher presentation + order-ticket icon pass
    /// (2026-11-27 user playtest report):
    /// (A) the four beach fruit sprites, the honey sprite and the blender
    ///     step glyph exist - smoothie and honey-cake tickets used to fall
    ///     back to the pale plate sprite in every cell because strawberry /
    ///     banana / watermelon / pineapple / honey had no artwork at all;
    /// (B) every recipe icon of every beach and Kevin course resolves to a
    ///     real sprite, never the plate fallback;
    /// (C) the held extinguisher visual is height-fitted (about 0.48 m)
    ///     instead of the ~0.84 m column the old width-fit produced on the
    ///     carry mount, which hid the chef's whole body;
    /// (D) the dedicated fire effect builds its flame + smoke layers;
    /// (E) the chef animator controller carries the IsUsingTool parameter
    ///     and a UseTool state fed by it.
    /// (F) the reviewed World 5/6 batter stages (7-4, 8-1, 8-2, 8-3) get the
    ///     same guarantee: their pancake / cake recipes originally derived
    ///     ticket icons from the served dish ids (pancake, cake_honey, ...),
    ///     which have no sprite artwork, so every ticket cell fell back to
    ///     the pale plate sprite (2026-11-29 user playtest photos of 8-2).
    /// </summary>
    public sealed class FireTicketPassTests
    {
        [Test]
        public void BeachFruitHoneyAndBlenderSpritesResolve()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            var plate = catalog.GetSprite("plate");
            Assert.That(plate, Is.Not.Null, "plate sprite resolves");
            foreach (string id in new[] { "strawberry", "banana", "watermelon", "pineapple", "honey", "step_blender" })
            {
                var sp = catalog.GetSprite(id);
                Assert.That(sp, Is.Not.Null, $"sprite '{id}' must resolve");
                Assert.That(sp, Is.Not.EqualTo(plate), $"sprite '{id}' must not be the plate fallback");
            }
        }

        [Test]
        public void BeachAndKevinRecipeIconsAllResolve()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            var plate = catalog.GetSprite("plate");

            var ids = new System.Collections.Generic.List<string>();
            for (int i = 1; i <= 13; i++) ids.Add($"beach-{i:00}");
            for (int i = 1; i <= 8; i++) ids.Add($"kevin-{i}");

            foreach (string id in ids)
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.That(spec, Is.Not.Null, id);
                Assert.That(spec.recipes, Is.Not.Null.And.Not.Empty, id);
                foreach (var recipe in spec.recipes)
                {
                    Assert.That(recipe.iconIds, Is.Not.Null.And.Not.Empty, $"{id}/{recipe.recipeId}");
                    foreach (string iconId in recipe.iconIds)
                    {
                        var sp = catalog.GetSprite(iconId);
                        Assert.That(sp, Is.Not.Null,
                            $"{id}/{recipe.recipeId}: icon '{iconId}' does not resolve");
                        Assert.That(sp, Is.Not.EqualTo(plate),
                            $"{id}/{recipe.recipeId}: icon '{iconId}' fell back to the plate sprite");
                    }
                }
            }
        }

        [Test]
        public void ReviewedBatterRecipeIconsAllResolve()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            var plate = catalog.GetSprite("plate");

            foreach (string id in new[] { "story-7-4", "story-8-1", "story-8-2", "story-8-3" })
            {
                var spec = Oc2CourseData.GetCourse(id);
                Assert.That(spec, Is.Not.Null, id);
                Assert.That(spec.recipes, Is.Not.Null.And.Not.Empty, id);
                foreach (var recipe in spec.recipes)
                {
                    Assert.That(recipe.iconIds, Is.Not.Null.And.Not.Empty, $"{id}/{recipe.recipeId}");
                    foreach (string iconId in recipe.iconIds)
                    {
                        var sp = catalog.GetSprite(iconId);
                        Assert.That(sp, Is.Not.Null,
                            $"{id}/{recipe.recipeId}: icon '{iconId}' does not resolve");
                        Assert.That(sp, Is.Not.EqualTo(plate),
                            $"{id}/{recipe.recipeId}: icon '{iconId}' fell back to the plate sprite");
                    }
                }
            }
        }

        [Test]
        public void ExtinguisherHeldVisualIsChefSized()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            var factory = new KitchenModelFactory(catalog);
            var go = new GameObject("ExtinguisherViewTest");
            try
            {
                var view = go.AddComponent<KitchenItemView>();
                view.Initialize(KitchenItemData.CreateExtinguisher(), factory, catalog);
                var renderers = go.GetComponentsInChildren<Renderer>();
                Assert.That(renderers.Length, Is.GreaterThan(0), "extinguisher visual has renderers");
                Bounds b = renderers[0].bounds;
                for (int i = 1; i < renderers.Length; i++) b.Encapsulate(renderers[i].bounds);
                Assert.That(b.size.y, Is.InRange(0.30f, 0.60f),
                    $"extinguisher visual height {b.size.y:F2} m must stay chef-sized (was ~0.84 m)");
            }
            finally
            {
                Object.DestroyImmediate(go);
            }
        }

        [Test]
        public void FireEffectBuildsFlameAndSmokeLayers()
        {
            var directorGo = new GameObject("VfxDirectorTest");
            var parent = new GameObject("FireParentTest");
            try
            {
                var director = directorGo.AddComponent<Oc2VfxDirector>();
                var fx = director.AttachFireEffect(parent.transform, new Vector3(0f, 0.05f, 0f), 0.55f);
                Assert.That(fx, Is.Not.Null, "fire effect root is created");
                var systems = fx.GetComponentsInChildren<ParticleSystem>();
                Assert.That(systems.Length, Is.EqualTo(2), "fire effect has flame + smoke layers");
                foreach (var ps in systems)
                {
                    Assert.That(ps.main.loop, Is.True, "fire layers loop while burning");
                }
            }
            finally
            {
                Object.DestroyImmediate(parent);
                Object.DestroyImmediate(directorGo);
            }
        }

        [Test]
        public void ChefAnimatorHasToolParameterAndState()
        {
            var ctrl = UnityEditor.AssetDatabase.LoadAssetAtPath<UnityEditor.Animations.AnimatorController>(
                "Assets/Art/Animations/ChefAnimator.controller");
            Assert.That(ctrl, Is.Not.Null, "chef animator controller loads");

            bool hasParam = false;
            foreach (var p in ctrl.parameters)
            {
                if (p.name == "IsUsingTool" && p.type == UnityEngine.AnimatorControllerParameterType.Bool)
                    hasParam = true;
            }
            Assert.That(hasParam, Is.True, "IsUsingTool bool parameter exists");

            bool hasState = false;
            foreach (var child in ctrl.layers[0].stateMachine.states)
            {
                if (child.state.name == "UseTool") hasState = true;
            }
            Assert.That(hasState, Is.True, "UseTool state exists");
        }
    }
}
