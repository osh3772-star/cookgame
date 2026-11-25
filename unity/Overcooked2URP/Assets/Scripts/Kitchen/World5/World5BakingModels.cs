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
            Vector3 point, Vector3 size, string color)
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
            renderer.SetPropertyBlock(properties);
        }
    }
}
