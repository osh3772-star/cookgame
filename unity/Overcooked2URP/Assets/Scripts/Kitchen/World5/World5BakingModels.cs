using UnityEngine;

namespace Overcooked
{
    internal static class World5BakingModels
    {
        internal static GameObject SpawnCake(Transform parent, IngredientPrepState state, bool chocolate, Oc2AssetCatalog catalog)
        {
            if (catalog == null || catalog.crispPlateMat == null) return null;
            var cake = new GameObject("Cake");
            Transform root = cake.transform;
            root.SetParent(parent, false);
            Material material = catalog.crispPlateMat;
            bool burnt = state == IngredientPrepState.Burnt;
            bool cooked = state == IngredientPrepState.Cooked;
            string sponge = burnt ? "#382826" : !cooked ? "#DBAF83" : chocolate ? "#7E4B38" : "#B77441";
            Part(root, material, "Baking mold", PrimitiveType.Cylinder,
                new Vector3(0f, 0.023f, 0f), new Vector3(0.33f, 0.018f, 0.33f), "#C8B2A3");
            Part(root, material, "Cake sponge", PrimitiveType.Cylinder,
                new Vector3(0f, 0.074f, 0f), new Vector3(0.297f, 0.046f, 0.297f), sponge);
            if (!cooked) return cake;

            string icing = chocolate ? "#8E5D50" : "#FFE3AF";
            Part(root, material, "Glaze", PrimitiveType.Cylinder,
                new Vector3(0f, 0.119f, 0f), new Vector3(0.311f, 0.014f, 0.311f), icing);
            for (int i = 0; i < 6; i++)
            {
                float angle = i * Mathf.PI / 3f;
                Part(root, material, "Piped rosette", PrimitiveType.Sphere,
                    new Vector3(Mathf.Cos(angle) * 0.098f, 0.135f, Mathf.Sin(angle) * 0.098f),
                    new Vector3(0.046f, 0.037f, 0.046f), chocolate ? "#D9AB8D" : "#FFF2CF");
            }
            return cake;
        }

        // B4 (2026-11-27): finished pancakes had no visual at all - the
        // generic ingredient lookup found no pancake_* node and fell back to
        // a tinted sphere. Two stacked discs in the same crisp-plate material
        // family as SpawnCake read as a pancake stack at gameplay distance.
        internal static GameObject SpawnPancake(Transform parent, IngredientPrepState state, bool chocolate, Oc2AssetCatalog catalog)
        {
            if (catalog == null || catalog.crispPlateMat == null) return null;
            var pancake = new GameObject("Pancake");
            Transform root = pancake.transform;
            root.SetParent(parent, false);
            Material material = catalog.crispPlateMat;
            bool burnt = state == IngredientPrepState.Burnt;
            string lower = burnt ? "#382826" : chocolate ? "#9A6238" : "#E0A458";
            string upper = burnt ? "#2E2320" : chocolate ? "#A96F3E" : "#EAB677";
            Part(root, material, "Pancake lower", PrimitiveType.Cylinder,
                new Vector3(0f, 0.021f, 0f), new Vector3(0.30f, 0.042f, 0.30f), lower);
            Part(root, material, "Pancake upper", PrimitiveType.Cylinder,
                new Vector3(0.012f, 0.058f, 0.006f), new Vector3(0.27f, 0.036f, 0.27f), upper);
            if (chocolate && !burnt)
                Part(root, material, "Chocolate drizzle", PrimitiveType.Cylinder,
                    new Vector3(0.012f, 0.079f, 0.006f), new Vector3(0.19f, 0.008f, 0.19f), "#503132");
            return pancake;
        }

        // Residual cleanup 3 (2026-11-27): the mixed batters have no staged
        // model either (no batter_* node exists in any staged library), and
        // the generic ingredient fallback rendered all four variants as one
        // pale-cream sphere - indistinguishable from each other and reading
        // as a whole egg sitting in the bowl / floating over the pan. A
        // squat two-tone dome in the same crisp-plate material family reads
        // as a mound of thick batter in all three contexts it appears in
        // (loose ingredient, mixing-bowl MixedDough, pan CookwareContents),
        // tinted per variant toward the dish it becomes.
        internal static GameObject SpawnBatter(Transform parent, IngredientPrepState state, string ingredientId, Oc2AssetCatalog catalog)
        {
            if (catalog == null || catalog.crispPlateMat == null) return null;
            var batter = new GameObject("Batter");
            Transform root = batter.transform;
            root.SetParent(parent, false);
            Material material = catalog.crispPlateMat;
            bool burnt = state == IngredientPrepState.Burnt;
            string mound, swirl;
            if (burnt) { mound = "#382826"; swirl = "#2E2320"; }
            else if (ingredientId == "batter_chocolate") { mound = "#7E4B38"; swirl = "#8E5D50"; }
            else if (ingredientId == "batter_honey") { mound = "#E3A83B"; swirl = "#EFC25E"; }
            else if (ingredientId == "batter_carrot") { mound = "#E58A3C"; swirl = "#F09E57"; }
            else if (ingredientId == WinterProcessRules.CookieBatterId) { mound = "#D99F59"; swirl = "#EAD0A2"; }
            else if (ingredientId == WinterProcessRules.PuddingBatterId) { mound = "#7D4428"; swirl = "#C87D3A"; }
            else { mound = "#F7E3B0"; swirl = "#FBEFD2"; }
            Part(root, material, "Batter mound", PrimitiveType.Sphere,
                new Vector3(0f, 0.045f, 0f), new Vector3(0.35f, 0.15f, 0.35f), mound, 0.5f);
            Part(root, material, "Batter swirl", PrimitiveType.Sphere,
                new Vector3(0.035f, 0.105f, 0.02f), new Vector3(0.21f, 0.08f, 0.21f), swirl, 0.5f);
            return batter;
        }

        internal static bool TrySpawn(string ingredient, IngredientPrepState state, Transform parent,
            Oc2AssetCatalog catalog, out GameObject model)
        {
            model = null;
            if (catalog == null || catalog.crispPlateMat == null || ingredient is not ("flour" or "egg" or "chocolate")) return false;

            model = new GameObject($"Baking ingredient {ingredient}");
            Transform root = model.transform;
            root.SetParent(parent, false);
            Material material = catalog.crispPlateMat;
            switch (ingredient)
            {
                case "flour" when state is IngredientPrepState.Cooked or IngredientPrepState.Burnt:
                    bool burnt = state == IngredientPrepState.Burnt;
                    Part(root, material, "Baked sponge", PrimitiveType.Cylinder, new Vector3(0, 0.054f, 0),
                        new Vector3(0.31f, 0.053f, 0.31f), burnt ? "#382826" : "#B86D40");
                    Part(root, material, "Icing", PrimitiveType.Cylinder, new Vector3(0, 0.115f, 0),
                        new Vector3(0.315f, 0.014f, 0.315f), burnt ? "#281F1C" : "#FFDCB0");
                    break;
                case "flour":
                    Part(root, material, "Canvas flour sack", PrimitiveType.Cube, new Vector3(0, 0.105f, 0),
                        new Vector3(0.21f, 0.20f, 0.16f), "#E9CE9F");
                    Part(root, material, "Rolled paper top", PrimitiveType.Cube, new Vector3(0, 0.202f, 0),
                        new Vector3(0.22f, 0.038f, 0.145f), "#B48E63");
                    Part(root, material, "Mill emblem", PrimitiveType.Cube, new Vector3(0, 0.106f, -0.083f),
                        new Vector3(0.11f, 0.094f, 0.014f), "#C67652");
                    break;
                case "egg":
                    Part(root, material, "Speckled eggshell", PrimitiveType.Sphere, new Vector3(0, 0.118f, 0),
                        new Vector3(0.167f, 0.229f, 0.16f), "#D69D71");
                    Part(root, material, "Light shell", PrimitiveType.Sphere, new Vector3(-0.067f, 0.075f, 0.075f),
                        new Vector3(0.124f, 0.15f, 0.125f), "#F9DAB6");
                    break;
                case "chocolate":
                    Part(root, material, "Chocolate backing", PrimitiveType.Cube, new Vector3(0, 0.027f, 0),
                        new Vector3(0.24f, 0.053f, 0.177f), "#503132");
                    for (int i = 0; i < 6; i++)
                    {
                        float x = ((i % 3) - 1) * 0.079f;
                        float z = (i / 3 - 0.5f) * 0.087f;
                        if (state == IngredientPrepState.Chopped) x += (i % 2 == 0 ? 1f : -1f) * 0.02f;
                        Part(root, material, "Chocolate segment", PrimitiveType.Cube, new Vector3(x, 0.055f, z),
                            new Vector3(0.070f, 0.056f, 0.076f), i % 2 == 0 ? "#815145" : "#6C433A");
                    }
                    break;
            }
            return true;
        }

        private static void Part(Transform parent, Material material, string name, PrimitiveType primitive,
            Vector3 point, Vector3 size, string color, float smoothness = -1f)
        {
            var go = GameObject.CreatePrimitive(primitive);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = point;
            go.transform.localScale = size;
            var renderer = go.GetComponent<Renderer>();
            renderer.sharedMaterial = material;
            var properties = new MaterialPropertyBlock();
            properties.SetColor("_BaseColor", Oc2Palette.Hex(color));
            if (smoothness >= 0f) properties.SetFloat("_Smoothness", smoothness);
            renderer.SetPropertyBlock(properties);
        }
    }
}
