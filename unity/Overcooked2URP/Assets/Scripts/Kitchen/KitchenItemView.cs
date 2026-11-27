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
                    // B3 (2026-11-27): there is no "steamer_basket_surface"
                    // node in the staged libraries, so this always fell back
                    // to the flat cylinder. The Equipment library's bamboo
                    // steamer tier (bamboo_steamer_surface - the tier authored
                    // on the steamer station anchor in the same set) is the
                    // matching basket vessel; spawn it under its real name.
                    BuildCookwareVisual("bamboo_steamer_surface", 0.58f, true);
                    break;

                case HeldItemKind.FireExtinguisher:
                    // Height-fit instead of the old width-fit: the authored
                    // mesh is tall and narrow (0.35 x 0.60), so fitting its
                    // width to 0.42m and upscaling 1.15x produced a ~0.84m
                    // column on the 0.58m carry mount - taller than the
                    // chef's head and hiding the whole body behind it.
                    // Fit to 0.48m tall and lean it slightly forward so it
                    // reads as a carried tool, not a standing totem.
                    var ext = _factory.SpawnCenteredSubmeshByHeight("fire_extinguisher_surface", _visualRoot, 0.48f);
                    if (ext != null) ext.transform.localRotation = Quaternion.Euler(9f, 0f, 0f);
                    break;

                case HeldItemKind.Cup:
                    BuildCupVisual();
                    break;

                case HeldItemKind.BlenderJug:
                    BuildBlenderJugVisual();
                    break;

                case HeldItemKind.Skewer:
                    BuildSkewerVisual();
                    break;

                case HeldItemKind.WaterGun:
                    BuildToolVisual(Oc2Palette.Hex("#3FA7D6"), 0.34f);
                    break;

                case HeldItemKind.Bellows:
                    BuildBellowsVisual();
                    break;
            }
        }

        private void BuildToolVisual(Color bodyColor, float width)
        {
            var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
            DestroyImmediate(body.GetComponent<Collider>());
            body.transform.SetParent(_visualRoot, false);
            body.transform.localScale = new Vector3(width, width * 0.45f, width * 0.6f);
            body.transform.localPosition = new Vector3(0f, width * 0.3f, 0f);
            var ren = body.GetComponent<Renderer>();
            ren.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = bodyColor };

            var nozzle = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(nozzle.GetComponent<Collider>());
            nozzle.transform.SetParent(_visualRoot, false);
            nozzle.transform.localScale = new Vector3(0.07f, width * 0.4f, 0.07f);
            nozzle.transform.localPosition = new Vector3(0f, width * 0.3f, width * 0.45f);
            nozzle.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            var nRen = nozzle.GetComponent<Renderer>();
            if (_catalog != null && _catalog.brushedSteelMat != null) nRen.sharedMaterial = _catalog.brushedSteelMat;
        }

        private void BuildBellowsVisual()
        {
            // B3 (2026-11-27): real bellows model from the staged Appliances
            // library (bellows_surface) first; the shared procedural tool
            // block stays as fallback. Visual only - pumping, the whoosh and
            // the BBQ flame flare all key off HeldData, never the mesh, and
            // the BBQ station's own accent logic is untouched.
            var model = _factory.SpawnCenteredSubmesh("bellows_surface", _visualRoot, 0.55f);
            if (model == null) BuildToolVisual(Oc2Palette.Hex("#B5651D"), 0.4f);
        }

        private void BuildCupVisual()
        {
            // B3 (2026-11-27): real cup model from the staged Equipment
            // library (cup_surface) first; the plain glass cylinder stays as
            // fallback. A dirty cup takes the dirty-plate material override -
            // the same treatment dirty plates get in BuildPlateVisual.
            Material cupOverride = Data.isDirty && _catalog != null ? _catalog.dirtyPlateMat : null;
            var model = _factory.SpawnCenteredSubmesh("cup_surface", _visualRoot, 0.28f, cupOverride);
            if (model == null)
            {
                var cup = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(cup.GetComponent<Collider>());
                cup.transform.SetParent(_visualRoot, false);
                cup.transform.localScale = new Vector3(0.26f, 0.16f, 0.26f);
                cup.transform.localPosition = new Vector3(0f, 0.09f, 0f);
                var ren = cup.GetComponent<Renderer>();
                Color glass = Data.isDirty ? Oc2Palette.Hex("#8A7F70") : Oc2Palette.Hex("#DFF3F7");
                ren.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = glass };
            }

            if (!Data.HasDrinkInCup) return;
            string drinkId = Data.platedTokens[0].Split(':')[0];
            var liquid = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(liquid.GetComponent<Collider>());
            liquid.transform.SetParent(_visualRoot, false);
            liquid.transform.localScale = new Vector3(0.2f, 0.07f, 0.2f);
            liquid.transform.localPosition = new Vector3(0f, 0.105f, 0f);
            var lRen = liquid.GetComponent<Renderer>();
            lRen.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit"))
            {
                color = KitchenModelFactory.ColorForIngredient(
                    drinkId == "smoothie_watermelon" ? "watermelon"
                    : drinkId == "smoothie_banana" ? "banana"
                    : drinkId == "smoothie_pineapple" ? "pineapple" : "strawberry",
                    IngredientPrepState.Chopped)
            };
            BuildMiniPlateIcons();
        }

        private void BuildBlenderJugVisual()
        {
            // B3 (2026-11-27): real blender pitcher from the staged Appliances
            // library (blender_pitcher_surface) first; the plain cylinder
            // stays as fallback. Contents and the blended drink keep their
            // procedural meshes, re-seated for the pitcher's taller body so
            // they stay visible at its rim. The blend wobble in
            // BeachProcessStations rotates the whole view, not the mesh, so
            // it is unaffected.
            var model = _factory.SpawnCenteredSubmesh("blender_pitcher_surface", _visualRoot, 0.40f);
            if (model == null)
            {
                var jug = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(jug.GetComponent<Collider>());
                jug.transform.SetParent(_visualRoot, false);
                jug.transform.localScale = new Vector3(0.34f, 0.3f, 0.34f);
                jug.transform.localPosition = new Vector3(0f, 0.17f, 0f);
                var ren = jug.GetComponent<Renderer>();
                ren.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#C9D6DD") };
            }

            if (Data.HasBlendedDrink)
            {
                var drink = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(drink.GetComponent<Collider>());
                drink.transform.SetParent(_visualRoot, false);
                drink.transform.localScale = new Vector3(0.27f, 0.2f, 0.27f);
                drink.transform.localPosition = new Vector3(0f, 0.19f, 0f);
                drink.GetComponent<Renderer>().sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit"))
                {
                    color = KitchenModelFactory.ColorForIngredient("strawberry", IngredientPrepState.Chopped)
                };
                return;
            }

            int count = Data.contentTokens.Count;
            for (int i = 0; i < count; i++)
            {
                string ing = Data.contentTokens[i].Split(':')[0];
                var slot = new GameObject($"JugContent_{ing}").transform;
                slot.SetParent(_visualRoot, false);
                float angle = (i / (float)Mathf.Max(1, count)) * Mathf.PI * 2f;
                float radius = count == 1 ? 0f : 0.07f;
                slot.localPosition = new Vector3(Mathf.Cos(angle) * radius, 0.25f + (i % 3) * 0.045f, Mathf.Sin(angle) * radius);
                _factory.SpawnIngredientMesh(ing, IngredientPrepState.Chopped, slot);
                slot.localScale = Vector3.one * 0.55f;
            }
        }

        private void BuildSkewerVisual()
        {
            var stick = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            DestroyImmediate(stick.GetComponent<Collider>());
            stick.transform.SetParent(_visualRoot, false);
            stick.transform.localScale = new Vector3(0.035f, 0.3f, 0.035f);
            stick.transform.localPosition = new Vector3(0f, 0.16f, 0f);
            stick.transform.localRotation = Quaternion.Euler(0f, 0f, 62f);
            var sRen = stick.GetComponent<Renderer>();
            sRen.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#C89B6A") };

            int count = Data.platedTokens.Count;
            for (int i = 0; i < count; i++)
            {
                string[] parts = Data.platedTokens[i].Split(':');
                string ing = parts.Length > 0 ? parts[0] : "beef";
                string stateStr = parts.Length > 1 ? parts[1] : "chopped";
                IngredientPrepState st = stateStr == "cooked" ? IngredientPrepState.Cooked : IngredientPrepState.Chopped;
                var slot = new GameObject($"SkewerPiece_{ing}").transform;
                slot.SetParent(_visualRoot, false);
                float t = count == 1 ? 0f : (i - (count - 1) / 2f) * 0.11f;
                slot.localPosition = new Vector3(t * 0.88f, 0.16f + t * 0.47f, 0f);
                _factory.SpawnIngredientMesh(ing, st, slot);
                slot.localScale = Vector3.one * 0.62f;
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

            // B4: seat the toppings on the spawned base's real top surface -
            // the staged pizza_dough models are not the procedural crust's
            // height (the rolled base is thinner, the baking base thicker).
            float toppingY = _factory.MeasureTopY(pizza.transform) + 0.004f;

            foreach (string token in Data.platedTokens)
            {
                string topping = token.Split(':')[0];
                if (topping is "tomato" or "dough") continue;
                for (int i = 0; i < 4; i++)
                {
                    var slot = new GameObject($"PizzaTopping_{topping}").transform;
                    slot.SetParent(pizza.transform, false);
                    float angle = (i + (topping == "cheese" ? 0f : 0.5f)) * Mathf.PI / 2f;
                    slot.localPosition = new Vector3(Mathf.Cos(angle) * 0.086f, toppingY, Mathf.Sin(angle) * 0.086f);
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
                // A smoothie cup's token is the drink id ("smoothie_banana_
                // pineapple:blended"), which has no sprite of its own: badge
                // it with the drink's first fruit instead of the plate
                // fallback.
                if (ing.StartsWith("smoothie_", System.StringComparison.Ordinal))
                {
                    string rest = ing.Substring("smoothie_".Length);
                    ing = rest == "four_fruit" ? "strawberry" : rest.Split('_')[0];
                }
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
