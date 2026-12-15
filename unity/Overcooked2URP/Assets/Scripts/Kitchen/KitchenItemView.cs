using System.Collections;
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
        private Transform _presentation;
        private Coroutine _transfer;
        internal Vector3 VisiblePosition => _presentation != null ? _presentation.position : transform.position;
        private ParticleSystem _steamOrSmoke;
        private Transform _miniBadgeCanvas;
        private string _servedArt;
        private Camera _badgeCamera;
        private ChefController _carrier;
        private MeshRenderer _servedMesh;

        public void Initialize(KitchenItemData data, KitchenModelFactory factory, Oc2AssetCatalog catalog)
        {
            Data = data;
            _factory = factory;
            _catalog = catalog;
            if (_presentation == null)
            {
                _presentation = new GameObject("ItemPresentation").transform;
                _presentation.SetParent(transform, false);
            }
            Rebuild();
        }

        internal void ArriveFrom(Vector3? from)
        {
            if (_presentation == null) return;
            if (_transfer != null) StopCoroutine(_transfer);
            _transfer = null;
            _presentation.localPosition = Vector3.zero;
            if (!from.HasValue || !isActiveAndEnabled) return;
            var start = transform.InverseTransformPoint(from.Value);
            if (start.sqrMagnitude < .0001f || start.sqrMagnitude > 4f) return;
            _transfer = StartCoroutine(Travel(start));
        }

        private IEnumerator Travel(Vector3 start)
        {
            float rise = Mathf.Min(.14f, start.magnitude * .19f);
            for (float elapsed = 0; elapsed < .17f; elapsed += Time.deltaTime)
            {
                float t = elapsed / .17f;
                float eased = t * t * (3f - 2f * t);
                _presentation.localPosition = start * (1f - eased) + Vector3.up * (4f * rise * t * (1f - t));
                yield return null;
            }
            _presentation.localPosition = Vector3.zero;
            _transfer = null;
        }

        public void Rebuild()
        {
            bool hadVisual = _visualRoot != null;
            string previousDish = _servedArt;
            _servedArt = null;
            _servedMesh = null;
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
            _visualRoot.SetParent(_presentation, false);

            if (_factory.ServingMenu.TryPlace(Data, _visualRoot, out var artKey))
            {
                _servedArt = artKey;
                _servedMesh = _visualRoot.GetComponentInChildren<MeshRenderer>();
                if (Data.kind == HeldItemKind.Cup && Data.platedTokens.Contains("hot_chocolate:cooked")
                    && Oc2VfxDirector.Instance != null)
                    _steamOrSmoke = Oc2VfxDirector.Instance.AttachLoopEffect(_visualRoot,
                        Vector3.up * .285f, Oc2Palette.CloudPuffWhite, .12f, 4f, true);
                BuildMiniPlateIcons();
                if (hadVisual && previousDish != artKey && _miniBadgeCanvas != null && isActiveAndEnabled)
                    StartCoroutine(Oc2Ease.PopTransform(_miniBadgeCanvas, _miniBadgeCanvas.localScale, 1.14f, .18f));
                return;
            }

            switch (Data.kind)
            {
                case HeldItemKind.Ingredient:
                    _factory.SpawnIngredientMesh(Data.ingredientId, Data.prepState, _visualRoot);
                    if (_onPrepBoard) SetOnPrepBoard(true);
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
            // Winter holiday mug (§7-7: 0.22m mug with handle, 3 readable states: empty / filled+toppings / dirty)
            // falls back to Beach's cup_surface on non-winter themes or if WinterMug is not yet wired.
            bool isWinter = KitchenMatchDirector.Instance?.Course != null
                && WinterCourses.IsWinterTheme(KitchenMatchDirector.Instance.Course.theme);
            Material cupOverride = Data.isDirty && _catalog != null ? _catalog.dirtyPlateMat : null;
            GameObject model = isWinter
                ? _factory.SpawnCenteredSubmeshByHeight("winter_mug_surface", _visualRoot, 0.24f, cupOverride)
                : null;
            if (model == null)
                model = _factory.SpawnCenteredSubmesh("cup_surface", _visualRoot, 0.28f, cupOverride);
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

            // Dirty winter mug residue disc (§7-7: turbid cocoa residue ring inside dirty mug)
            if (Data.isDirty && isWinter)
            {
                var residue = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                residue.name = "MugDirtyResidue";
                DestroyImmediate(residue.GetComponent<Collider>());
                residue.transform.SetParent(_visualRoot, false);
                residue.transform.localScale = new Vector3(0.16f, 0.015f, 0.16f);
                residue.transform.localPosition = new Vector3(0f, 0.22f, 0f);
                var rRen = residue.GetComponent<Renderer>();
                rRen.sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#4A3428") };
                return;
            }

            if (!Data.HasDrinkInCup) return;

            bool isHotChoco = WinterProcessRules.HasHotChocolateInCup(Data);
            if (isHotChoco)
            {
                // Glossy hot cocoa surface disc seated at mug top rim
                var cocoa = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                cocoa.name = "HotChocoLiquid";
                DestroyImmediate(cocoa.GetComponent<Collider>());
                cocoa.transform.SetParent(_visualRoot, false);
                cocoa.transform.localScale = new Vector3(0.175f, 0.022f, 0.175f);
                cocoa.transform.localPosition = new Vector3(0f, 0.224f, 0f);
                var cMat = new Material(Shader.Find("Universal Render Pipeline/Lit")) { color = Oc2Palette.Hex("#5B2E18") };
                cMat.SetFloat("_Smoothness", 0.78f);
                cocoa.GetComponent<Renderer>().sharedMaterial = cMat;

                bool hasCream = Data.platedTokens.Contains(WinterProcessRules.WhippedCreamToken);
                bool hasMallow = Data.platedTokens.Contains(WinterProcessRules.MarshmallowToken);
                if (hasCream)
                {
                    var creamSlot = new GameObject("CupTopping_Cream").transform;
                    creamSlot.SetParent(_visualRoot, false);
                    creamSlot.localPosition = new Vector3(0f, 0.232f, 0f);
                    creamSlot.localScale = Vector3.one * 0.56f;
                    _factory.SpawnIngredientMesh("whipped_cream", IngredientPrepState.Prepared, creamSlot);
                }
                if (hasMallow)
                {
                    // §7-7: cute mini marshmallow cylinders floating atop cocoa/cream
                    float baseY = hasCream ? 0.295f : 0.245f;
                    Vector3[] mOffsets = { new Vector3(-0.045f, baseY, 0.03f), new Vector3(0.045f, baseY, 0.025f), new Vector3(0f, baseY + 0.012f, -0.04f) };
                    for (int m = 0; m < mOffsets.Length; m++)
                    {
                        var mp = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                        mp.name = $"MarshmallowBit_{m}";
                        DestroyImmediate(mp.GetComponent<Collider>());
                        mp.transform.SetParent(_visualRoot, false);
                        mp.transform.localPosition = mOffsets[m];
                        mp.transform.localRotation = Quaternion.Euler(14f * (m - 1), m * 55f, 18f);
                        mp.transform.localScale = new Vector3(0.044f, 0.028f, 0.044f);
                        mp.GetComponent<Renderer>().sharedMaterial = new Material(Shader.Find("Universal Render Pipeline/Lit"))
                        {
                            color = m == 1 ? Oc2Palette.Hex("#FFC0DC") : Oc2Palette.Hex("#FFF9FC")
                        };
                    }
                }
                // Warm rising cocoa steam wisp
                var vfx = Oc2VfxDirector.Instance;
                if (vfx != null)
                {
                    _steamOrSmoke = vfx.AttachLoopEffect(_visualRoot, new Vector3(0f, 0.30f, 0f), Oc2Palette.CloudPuffWhite, 0.12f, 4f, true);
                }
                BuildMiniPlateIcons();
                return;
            }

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

        private bool _onPrepBoard;
        private Transform _sauceMarks;

        internal void SetOnPrepBoard(bool onBoard)
        {
            _onPrepBoard = onBoard;
            if (_visualRoot == null || Data.kind != HeldItemKind.Ingredient ||
                Data.ingredientId != "fish" || Data.prepState != IngredientPrepState.Whole) return;
            _visualRoot.localPosition = Vector3.zero;
            _visualRoot.localRotation = onBoard ? Quaternion.Euler(90f, 0, 0) : Quaternion.identity;
            _visualRoot.localScale = onBoard ? Vector3.one * 0.71f : Vector3.one;
            if (!onBoard) return;
            var filter = _visualRoot.GetComponentInChildren<MeshFilter>();
            if (filter == null || filter.sharedMesh == null) return;
            Bounds b = filter.sharedMesh.bounds;
            var toItem = _presentation.worldToLocalMatrix * filter.transform.localToWorldMatrix;
            var center = toItem.MultiplyPoint3x4(b.center);
            float halfHeight = Mathf.Abs(toItem.m10) * b.extents.x + Mathf.Abs(toItem.m11) * b.extents.y +
                               Mathf.Abs(toItem.m12) * b.extents.z;
            _visualRoot.localPosition = new Vector3(-center.x, halfHeight - center.y, -center.z);
        }

        internal void SetWashProgress(float progress)
        {
            if (_sauceMarks != null)
                _sauceMarks.localScale = Vector3.one * Mathf.Lerp(1f, 0.12f, Mathf.Clamp01(progress));
        }

        private void BuildPlateVisual()
        {
            if (Data.isDirty)
            {
                var dish = StageWorkshop.Spawn(StageWorkshop.Load("SculleryPlate"), _visualRoot, Vector3.zero, Vector3.one);
                if (dish != null)
                {
                    _sauceMarks = dish.transform.Find("SauceMarks");
                    SetWashProgress(Data.progress01);
                    return;
                }
            }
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
                if (cake != null) cake.transform.localPosition = Vector3.up * 0.043f;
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
            if (pizza == null) return;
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
            holder.transform.SetParent(_presentation, false);
            var canvas = holder.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            var rt = canvas.GetComponent<RectTransform>();
            _miniBadgeCanvas = rt;
            rt.localScale = Vector3.one * .0054f;
            FaceBadgeToCamera();
            int n = Data.platedTokens.Count;
            bool complete = _servedArt != null;
            rt.sizeDelta = complete ? new Vector2(71f, 33f) : new Vector2(n * 30f + 12f, 32f);

            var bg = holder.AddComponent<Image>();
            bg.sprite = _catalog.GetSprite("ui_card");
            bg.type = Image.Type.Sliced;
            bg.raycastTarget = false;
            bg.color = complete ? new Color32(34, 79, 71, 255) : Oc2Palette.HudPanelNavy;

            if (complete)
            {
                var art = _factory.ServingMenu.Art;
                if (art.TryGetValue(_servedArt, out var dish))
                    AddBadgeIcon(rt, "Dish", dish, new Vector2(.06f, .07f), new Vector2(.59f, .93f));
                if (art.TryGetValue("op_serve", out var cloche))
                    AddBadgeIcon(rt, "Ready", cloche, new Vector2(.61f, .16f), new Vector2(.94f, .84f));
                return;
            }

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
                img.sprite = _factory.ServingMenu.Art.TryGetValue("raw_" + spriteId, out var food)
                    ? food : _catalog.GetSprite(spriteId) ?? _catalog.GetSprite("plate");
                img.raycastTarget = false;
                img.color = Color.white;
                img.preserveAspect = true;
                var le = iconGo.AddComponent<LayoutElement>();
                le.preferredWidth = 28f;
                le.preferredHeight = 28f;
            }
        }

        private static void AddBadgeIcon(RectTransform parent, string name, Sprite sprite, Vector2 min, Vector2 max)
        {
            var icon = Oc2UiFactory.CreatePanel(name, parent, null, Color.white, Vector2.zero,
                min, max, Vector2.zero).GetComponent<Image>();
            icon.sprite = sprite;
            icon.preserveAspect = true;
            icon.raycastTarget = false;
        }

        private void OnTransformParentChanged()
        {
            _carrier = GetComponentInParent<ChefController>();
        }

        private void LateUpdate()
        {
            if (_miniBadgeCanvas != null) FaceBadgeToCamera();
        }

        private void FaceBadgeToCamera()
        {
            if (_badgeCamera == null || !_badgeCamera.isActiveAndEnabled) _badgeCamera = Camera.main;
            if (_badgeCamera == null) return;
            var cameraTransform = _badgeCamera.transform;
            // Keep the ticket beside a carried dish and above a dish resting on the counter.
            Vector3 position;
            if (_carrier != null)
            {
                position = _presentation.position + cameraTransform.right * .40f + Vector3.up * .18f;
            }
            else if (_servedMesh != null)
            {
                // The stage cameras pitch differently. Clear the projected top of this particular dish.
                Bounds dish = _servedMesh.bounds;
                var up = cameraTransform.up;
                var e = dish.extents;
                float top = Mathf.Abs(up.x) * e.x + Mathf.Abs(up.y) * e.y + Mathf.Abs(up.z) * e.z;
                var badge = (RectTransform)_miniBadgeCanvas;
                float badgeHalfHeight = badge.rect.height * Mathf.Abs(badge.lossyScale.y) * .5f;
                position = dish.center + up * (top + badgeHalfHeight + .018f) - cameraTransform.forward * .07f;
            }
            else
            {
                position = _presentation.position + Vector3.up * .35f;
            }
            _miniBadgeCanvas.SetPositionAndRotation(position, cameraTransform.rotation);
        }

        private void BuildCookwareVisual(string meshNodeName, float targetWidth, bool isPan)
        {
            string model = Data.kind switch
            {
                HeldItemKind.Pot => "CopperStockpot",
                HeldItemKind.Pan => "IronSkillet",
                HeldItemKind.FryBasket => "WireFryBasket",
                _ => null
            };
            var vessel = model == null ? null : StageWorkshop.Spawn(StageWorkshop.Load(model),
                _visualRoot, Vector3.zero, Vector3.one);
            if (vessel == null) vessel = _factory.SpawnCenteredSubmesh(meshNodeName, _visualRoot, targetWidth);
            if (vessel == null)
            {
                var cyl = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                DestroyImmediate(cyl.GetComponent<Collider>());
                cyl.transform.SetParent(_visualRoot, false);
                cyl.transform.localScale = isPan ? new Vector3(0.42f, 0.05f, 0.42f) : new Vector3(0.45f, 0.14f, 0.45f);
                cyl.transform.localPosition = new Vector3(0f, isPan ? 0.05f : 0.14f, 0f);
                if (_catalog != null && _catalog.brushedSteelMat != null) cyl.GetComponent<Renderer>().sharedMaterial = _catalog.brushedSteelMat;
            }

            if (string.IsNullOrEmpty(Data.ingredientId))
            {
                // Multi-ingredient pot (Hot Chocolate waiting for 2nd ingredient: milk or chopped chocolate)
                if (Data.contentTokens != null && Data.contentTokens.Count > 0)
                {
                    for (int i = 0; i < Data.contentTokens.Count; i++)
                    {
                        string[] parts = Data.contentTokens[i].Split(':');
                        string ing = parts[0];
                        var st = parts.Length > 1 && parts[1] == "chopped" ? IngredientPrepState.Chopped : IngredientPrepState.Whole;
                        var slot = new GameObject($"PotPending_{ing}").transform;
                        slot.SetParent(_visualRoot, false);
                        slot.localPosition = new Vector3((i - (Data.contentTokens.Count - 1) * 0.5f) * 0.10f, 0.18f, 0f);
                        slot.localScale = Vector3.one * 0.72f;
                        _factory.SpawnIngredientMesh(ing, st, slot);
                    }
                }
                return;
            }

            if (Data.kind == HeldItemKind.Pot && string.Equals(Data.ingredientId, WinterProcessRules.HotChocoId, System.StringComparison.OrdinalIgnoreCase))
            {
                var cocoaPool = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                cocoaPool.name = "PotHotChocoSurface";
                DestroyImmediate(cocoaPool.GetComponent<Collider>());
                cocoaPool.transform.SetParent(_visualRoot, false);
                cocoaPool.transform.localScale = new Vector3(0.335f, 0.012f, 0.335f);
                cocoaPool.transform.localPosition = new Vector3(0f, 0.154f, 0f);
                var mat = new Material(Shader.Find("Universal Render Pipeline/Lit"))
                {
                    color = Data.prepState == IngredientPrepState.Burnt ? Oc2Palette.Hex("#261B17") : Oc2Palette.Hex("#633219")
                };
                mat.SetFloat("_Smoothness", 0.75f);
                cocoaPool.GetComponent<Renderer>().sharedMaterial = mat;
            }
            else
            {
                var foodNode = new GameObject("CookwareContents").transform;
                foodNode.SetParent(_visualRoot, false);
                bool riceInPot = Data.kind == HeldItemKind.Pot && Data.ingredientId == "rice"
                    && Data.prepState != IngredientPrepState.Burnt;
                var grains = riceInPot ? StageWorkshop.Load("PotRiceGrains") : null;
                if (grains != null)
                {
                    float height = Data.prepState == IngredientPrepState.Cooked ? 0.142f : 0.10f;
                    StageWorkshop.Spawn(grains, foodNode, Vector3.up * height, Vector3.one);
                }
                else
                {
                    _factory.SpawnIngredientMesh(Data.ingredientId, Data.prepState, foodNode);
                    if (KitchenModelFactory.TryComputeLocalBoundsInWrapper(foodNode, out var bounds))
                    {
                        float span = Data.kind == HeldItemKind.FryBasket ? 0.205f : isPan ? 0.245f : 0.275f;
                        float seat = Data.kind == HeldItemKind.Pot ? 0.115f : 0.038f;
                        float fit = Mathf.Min(1f, span / Mathf.Max(.001f, bounds.size.x, bounds.size.z),
                            .10f / Mathf.Max(.001f, bounds.size.y));
                        foodNode.localScale = Vector3.one * fit;
                        foodNode.localPosition = Vector3.up * seat -
                            new Vector3(bounds.center.x, bounds.min.y, bounds.center.z) * fit;
                    }
                }
            }

            var vfx = Oc2VfxDirector.Instance;
            if (vfx != null && (Data.progress01 > 0.05f || Data.isBurning))
            {
                // Steam keeps the cooking white through Cooked; only an
                // actually burning item smokes red. (Cooked used to tint the
                // steam StatusEmerald green, which read as a broken effect.)
                Color c = Data.prepState == IngredientPrepState.Burnt
                    ? Oc2Palette.StatusDanger
                    : Oc2Palette.CloudPuffWhite;
                _steamOrSmoke = vfx.AttachLoopEffect(_visualRoot, new Vector3(0f, isPan ? 0.18f : 0.28f, 0f), c, 0.22f, Data.isBurning ? 14f : 7f, true);
            }
        }
    }
}
