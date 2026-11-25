using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    /// <summary>
    /// 3D visual representation for any carried or counter-mounted KitchenItemData
    /// (raw/chopped/cooked ingredients, clean/dirty/plated plates, boiling/burnt pots, extinguisher).
    /// Also renders crisp mini ingredient badge pills above plated dishes for instant readability.
    /// </summary>
    public sealed class KitchenItemView : MonoBehaviour
    {
        public KitchenItemData Data { get; private set; }

        private KitchenModelFactory _factory;
        private Oc2AssetCatalog _catalog;
        private Transform _visualRoot;
        private ParticleSystem _steamOrSmoke;
        private Transform _miniBadgeCanvas;

        public void Initialize(KitchenItemData data, KitchenModelFactory factory, Oc2AssetCatalog catalog)
        {
            Data = data;
            _factory = factory;
            _catalog = catalog;
            Rebuild();
        }

        public void Rebuild()
        {
            if (_visualRoot != null)
            {
                Destroy(_visualRoot.gameObject);
                _visualRoot = null;
            }
            if (_steamOrSmoke != null)
            {
                Destroy(_steamOrSmoke.gameObject);
                _steamOrSmoke = null;
            }
            if (_miniBadgeCanvas != null)
            {
                Destroy(_miniBadgeCanvas.gameObject);
                _miniBadgeCanvas = null;
            }
            if (Data == null || _factory == null) return;

            _visualRoot = new GameObject("ItemVisual").transform;
            _visualRoot.SetParent(transform, false);

            switch (Data.kind)
            {
                case HeldItemKind.Ingredient:
                    _factory.SpawnIngredientMesh(Data.ingredientId, Data.prepState, _visualRoot);
                    break;

                case HeldItemKind.Plate:
                    BuildPlateVisual();
                    break;

                case HeldItemKind.Pot:
                    BuildCookwareVisual("pot_surface", 0.54f, false);
                    break;

                case HeldItemKind.Pan:
                    BuildCookwareVisual("pan_surface", 0.56f, true);
                    break;

                case HeldItemKind.FryBasket:
                    BuildCookwareVisual("fry_basket_surface", 0.56f, true);
                    break;

                case HeldItemKind.MixingBowl:
                    BuildMixingBowlVisual();
                    break;

                case HeldItemKind.SteamerBasket:
                    BuildCookwareVisual("steamer_basket_surface", 0.58f, true);
                    break;

                case HeldItemKind.FireExtinguisher:
                    var ext = _factory.SpawnCenteredSubmesh("fire_extinguisher_surface", _visualRoot, 0.42f);
                    if (ext != null) ext.transform.localScale *= 1.15f;
                    break;
            }
        }

        private void BuildMixingBowlVisual()
        {
            var vessel = _factory.SpawnCenteredSubmesh("mixing_bowl_surface", _visualRoot, 0.5f);
            if (vessel == null)
            {
                var cyl = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(cyl.GetComponent<Collider>());
                cyl.transform.SetParent(_visualRoot, false);
                cyl.transform.localScale = new Vector3(0.46f, 0.13f, 0.46f);
                cyl.transform.localPosition = new Vector3(0f, 0.1f, 0f);
                if (_catalog != null && _catalog.brushedSteelMat != null) cyl.GetComponent<Renderer>().sharedMaterial = _catalog.brushedSteelMat;
            }

            if (Data.HasMixedDough)
            {
                var doughNode = new GameObject("MixedDough").transform;
                doughNode.SetParent(_visualRoot, false);
                doughNode.localPosition = new Vector3(0f, 0.17f, 0f);
                _factory.SpawnIngredientMesh(Data.ingredientId, IngredientPrepState.Mixed, doughNode);
                doughNode.localScale = Vector3.one * 0.9f;
                return;
            }

            int count = Data.contentTokens.Count;
            for (int i = 0; i < count; i++)
            {
                string[] parts = Data.contentTokens[i].Split(':');
                string ing = parts.Length > 0 ? parts[0] : "flour";
                string stateStr = parts.Length > 1 ? parts[1] : "whole";
                IngredientPrepState st = stateStr == "chopped" ? IngredientPrepState.Chopped : IngredientPrepState.Whole;
                var slot = new GameObject($"BowlContent_{ing}").transform;
                slot.SetParent(_visualRoot, false);
                float offsetX = count == 1 ? 0f : (i == 0 ? -0.09f : 0.09f);
                slot.localPosition = new Vector3(offsetX, 0.16f, 0f);
                _factory.SpawnIngredientMesh(ing, st, slot);
                slot.localScale = Vector3.one * 0.7f;
            }
        }

        private void BuildPlateVisual()
        {
            Material matOverride = Data.isDirty
                ? (_catalog != null ? _catalog.dirtyPlateMat : null)
                : (_catalog != null ? _catalog.crispPlateMat : null);
            var plate = _factory.SpawnCenteredSubmesh("plate_surface", _visualRoot, 0.44f, matOverride);
            if (plate == null)
            {
                var cyl = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(cyl.GetComponent<Collider>());
                cyl.transform.SetParent(_visualRoot, false);
                cyl.transform.localScale = new Vector3(0.42f, 0.03f, 0.42f);
                cyl.transform.localPosition = new Vector3(0f, 0.03f, 0f);
                if (matOverride != null) cyl.GetComponent<Renderer>().sharedMaterial = matOverride;
            }

            if (Data.isDirty || Data.platedTokens.Count == 0) return;

            string cakeBase = Data.platedTokens.Find(token => token.StartsWith("flour:", System.StringComparison.Ordinal));
            if (cakeBase != null)
            {
                var state = cakeBase switch
                {
                    Oc2RecipeEngine.BakedCakeBase => IngredientPrepState.Cooked,
                    "flour:burnt" => IngredientPrepState.Burnt,
                    _ => IngredientPrepState.Whole
                };
                var cake = World5BakingModels.SpawnCake(_visualRoot, state, Data.platedTokens.Contains("chocolate:chopped"), _catalog);
                cake.transform.localPosition = Vector3.up * 0.043f;
                BuildMiniPlateIcons();
                return;
            }

            string dough = Data.platedTokens.Find(token => token.StartsWith("dough:", System.StringComparison.Ordinal));
            if (dough != null)
            {
                BuildPizzaToppings(dough);
                BuildMiniPlateIcons();
                return;
            }

            int count = Data.platedTokens.Count;
            for (int i = 0; i < count; i++)
            {
                string[] parts = Data.platedTokens[i].Split(':');
                string ing = parts.Length > 0 ? parts[0] : "lettuce";
                string stateStr = parts.Length > 1 ? parts[1] : "prepared";
                IngredientPrepState st = stateStr == "cooked"
                    ? IngredientPrepState.Cooked
                    : (stateStr == "chopped" ? IngredientPrepState.Chopped : IngredientPrepState.Prepared);

                var slot = new GameObject($"Plated_{ing}").transform;
                slot.SetParent(_visualRoot, false);
                float angle = (i / (float)Mathf.Max(1, count)) * Mathf.PI * 2f;
                float radius = count == 1 ? 0f : 0.11f;
                slot.localPosition = new Vector3(Mathf.Cos(angle) * radius, 0.055f + i * 0.012f, Mathf.Sin(angle) * radius);
                _factory.SpawnIngredientMesh(ing, st, slot);
                slot.localScale = Vector3.one * 0.85f;
            }

            BuildMiniPlateIcons();
        }

        private void BuildPizzaToppings(string dough)
        {
            IngredientPrepState state = dough switch
            {
                Oc2RecipeEngine.BakedPizzaBase => IngredientPrepState.Cooked,
                "dough:burnt" => IngredientPrepState.Burnt,
                _ => IngredientPrepState.Whole
            };
            var pizza = _factory.SpawnPizzaBase(_visualRoot, state, Data.platedTokens.Contains("tomato:chopped"));
            pizza.transform.localPosition = Vector3.up * 0.045f;
            if (state == IngredientPrepState.Burnt) return;

            foreach (string token in Data.platedTokens)
            {
                string topping = token.Split(':')[0];
                if (topping is "tomato" or "dough") continue;
                for (int i = 0; i < 4; i++)
                {
                    var slot = new GameObject($"PizzaTopping_{topping}").transform;
                    slot.SetParent(pizza.transform, false);
                    float angle = (i + (topping == "cheese" ? 0f : 0.5f)) * Mathf.PI / 2f;
                    slot.localPosition = new Vector3(Mathf.Cos(angle) * 0.086f, 0.055f, Mathf.Sin(angle) * 0.086f);
                    slot.localScale = Vector3.one * 0.24f;
                    _factory.SpawnIngredientMesh(topping, IngredientPrepState.Chopped, slot);
                }
            }
        }

        private void BuildMiniPlateIcons()
        {
            if (_catalog == null || Data.platedTokens.Count == 0) return;

            var holder = new GameObject("PlateIconStrip");
            holder.transform.SetParent(transform, false);
            holder.transform.localPosition = new Vector3(0f, 0.42f, 0f);
            holder.transform.localRotation = Quaternion.Euler(46f, 0f, 0f);
            _miniBadgeCanvas = holder.transform;

            var canvas = holder.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            var rt = canvas.GetComponent<RectTransform>();
            int n = Data.platedTokens.Count;
            rt.sizeDelta = new Vector2(n * 34f + 12f, 38f);
            holder.transform.localScale = Vector3.one * 0.0085f;

            var bg = holder.AddComponent<Image>();
            bg.sprite = _catalog.GetSprite("ui_card");
            bg.type = Image.Type.Sliced;
            bg.color = Oc2Palette.HudPanelNavy;

            var hlg = holder.AddComponent<HorizontalLayoutGroup>();
            hlg.padding = new RectOffset(6, 6, 4, 4);
            hlg.spacing = 4f;
            hlg.childAlignment = TextAnchor.MiddleCenter;
            hlg.childControlWidth = true;
            hlg.childControlHeight = true;

            for (int i = 0; i < n; i++)
            {
                string[] parts = Data.platedTokens[i].Split(':');
                string ing = parts[0];
                string st = parts.Length > 1 ? parts[1] : string.Empty;
                string spriteId = (st == "cooked" && ing is "rice" or "beef" or "chicken") ? $"cooked_{ing}" : ing;

                var iconGo = new GameObject($"Badge_{spriteId}");
                iconGo.transform.SetParent(holder.transform, false);
                var img = iconGo.AddComponent<Image>();
                img.sprite = _catalog.GetSprite(spriteId) ?? _catalog.GetSprite("plate");
                img.color = Color.white;
                img.preserveAspect = true;
                var le = iconGo.AddComponent<LayoutElement>();
                le.preferredWidth = 28f;
                le.preferredHeight = 28f;
            }
        }

        private void BuildCookwareVisual(string meshNodeName, float targetWidth, bool isPan)
        {
            var vessel = _factory.SpawnCenteredSubmesh(meshNodeName, _visualRoot, targetWidth);
            if (vessel == null)
            {
                var cyl = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(cyl.GetComponent<Collider>());
                cyl.transform.SetParent(_visualRoot, false);
                cyl.transform.localScale = isPan ? new Vector3(0.42f, 0.05f, 0.42f) : new Vector3(0.45f, 0.14f, 0.45f);
                cyl.transform.localPosition = new Vector3(0f, isPan ? 0.05f : 0.14f, 0f);
                if (_catalog != null && _catalog.brushedSteelMat != null) cyl.GetComponent<Renderer>().sharedMaterial = _catalog.brushedSteelMat;
            }

            if (string.IsNullOrEmpty(Data.ingredientId)) return;

            var foodNode = new GameObject("CookwareContents").transform;
            foodNode.SetParent(_visualRoot, false);
            foodNode.localPosition = new Vector3(0f, isPan ? 0.09f : 0.17f, 0f);
            _factory.SpawnIngredientMesh(Data.ingredientId, Data.prepState, foodNode);
            foodNode.localScale = Vector3.one * 0.85f;

            var vfx = Oc2VfxDirector.Instance;
            if (vfx != null && (Data.progress01 > 0.05f || Data.isBurning))
            {
                Color c = Data.prepState == IngredientPrepState.Burnt
                    ? Oc2Palette.StatusDanger
                    : (Data.prepState == IngredientPrepState.Cooked ? Oc2Palette.StatusEmerald : Oc2Palette.CloudPuffWhite);
                _steamOrSmoke = vfx.AttachLoopEffect(_visualRoot, new Vector3(0f, isPan ? 0.18f : 0.28f, 0f), c, 0.22f, Data.isBurning ? 14f : 7f, true);
            }
        }
    }
}
